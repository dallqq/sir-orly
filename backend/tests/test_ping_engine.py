"""Tests for Features 2 & 3: 3-Tier Ping Engine & QoS Statistics Calculation."""
import pytest
from sqlmodel import Session, select
from app.models.telemetry import HostQoSStats
from app.services import ping_engine
from app.services.ping_engine import (
    build_os_ping_args,
    calculate_qos_metrics,
    parse_ping_rtt_ms,
    ping_host,
)


def test_parse_ping_rtt_and_cross_platform_args() -> None:
    assert parse_ping_rtt_ms("Reply from 127.0.0.1: bytes=32 time<1ms TTL=128") == 0.5
    assert parse_ping_rtt_ms("Reply from 192.168.1.1: bytes=32 time=14ms TTL=64") == 14.0
    assert parse_ping_rtt_ms("64 bytes from 8.8.8.8: icmp_seq=1 ttl=57 time=12.4 ms") == 12.4
    assert parse_ping_rtt_ms("Request timed out.") is None

    win_args = build_os_ping_args("192.168.1.1", packet_size=64, timeout_ms=1200, platform_name="win32")
    assert win_args == ["ping", "-n", "1", "-l", "64", "-w", "1200", "192.168.1.1"]

    linux_args = build_os_ping_args("192.168.1.1", packet_size=64, timeout_ms=1200, platform_name="linux")
    assert linux_args == ["ping", "-c", "1", "-s", "64", "-W", "2", "192.168.1.1"]

    mac_args = build_os_ping_args("192.168.1.1", packet_size=64, timeout_ms=1200, platform_name="darwin")
    assert mac_args == ["ping", "-c", "1", "-s", "64", "-W", "1200", "192.168.1.1"]


@pytest.mark.asyncio
async def test_repeated_ping_keeps_sent_recv_consistent_with_loss(
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Run 1: 1 dropped out of 2 (50% loss)
    run1_replies = iter([(10.0, 64), (None, None)])

    async def fake_icmp_run1(_ip: str, _size: int, _timeout: float):
        return next(run1_replies)

    async def fake_none(*_args, **_kwargs):
        return None, None

    monkeypatch.setattr(ping_engine, "_single_icmplib_ping", fake_icmp_run1)
    monkeypatch.setattr(ping_engine, "_single_os_ping", fake_none)
    monkeypatch.setattr(ping_engine, "_single_tcp_ping", fake_none)

    await ping_host(session=db_session, target_ip="10.0.0.5", count=2, protocol="icmp")
    row1 = db_session.exec(select(HostQoSStats).where(HostQoSStats.ip_address == "10.0.0.5")).first()
    assert row1 is not None
    assert row1.packets_sent == 2
    assert row1.packets_received == 1
    assert row1.packet_loss_pct == 50.0

    # Run 2: 2/2 succeeded (0% loss) — Sent/Recv must match latest run (2/2, 0.0%)
    async def fake_icmp_run2(_ip: str, _size: int, _timeout: float):
        return 8.0, 64

    monkeypatch.setattr(ping_engine, "_single_icmplib_ping", fake_icmp_run2)
    await ping_host(session=db_session, target_ip="10.0.0.5", count=2, protocol="icmp")
    row2 = db_session.exec(select(HostQoSStats).where(HostQoSStats.ip_address == "10.0.0.5")).first()
    assert row2 is not None
    assert row2.packets_sent == 2
    assert row2.packets_received == 2
    assert row2.packet_loss_pct == 0.0


def test_calculate_qos_metrics_normal_and_total_loss() -> None:
    # 0% packet loss with 4 RTT samples
    m_ok = calculate_qos_metrics([2.0, 4.0, 6.0, 4.0], sent=4)
    assert m_ok["min_latency_ms"] == 2.0
    assert m_ok["avg_latency_ms"] == 4.0
    assert m_ok["max_latency_ms"] == 6.0
    assert m_ok["jitter_ms"] == 2.0
    assert m_ok["packet_loss_pct"] == 0.0

    # 100% packet loss (zero division guard)
    m_loss = calculate_qos_metrics([], sent=4)
    assert m_loss["min_latency_ms"] == 0.0
    assert m_loss["avg_latency_ms"] == 0.0
    assert m_loss["max_latency_ms"] == 0.0
    assert m_loss["jitter_ms"] == 0.0
    assert m_loss["packet_loss_pct"] == 100.0


@pytest.mark.asyncio
async def test_ping_localhost_and_unreachable_ip(db_session: Session) -> None:
    # Localhost should succeed with 0% loss
    local_res = await ping_host(session=db_session, target_ip="127.0.0.1", count=2, timeout_ms=800)
    assert local_res["ip_address"] == "127.0.0.1"
    assert local_res["packets_sent"] == 2
    assert local_res["packets_received"] >= 1
    assert local_res["packet_loss_pct"] < 100.0

    # TEST-NET-1 unreachable address (192.0.2.254) with short timeout should handle timeouts cleanly
    unreach_res = await ping_host(session=db_session, target_ip="192.0.2.254", count=1, timeout_ms=250, protocol="icmp")
    assert unreach_res["ip_address"] == "192.0.2.254"
    assert unreach_res["packets_sent"] == 1
    assert 0.0 <= unreach_res["packet_loss_pct"] <= 100.0

