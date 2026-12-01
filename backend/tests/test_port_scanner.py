"""Tests for Bonus Feature 5: Async TCP/UDP Socket Port Scanner & Service Banner Grabbing."""
import asyncio
import socket
import threading
import pytest
from sqlmodel import Session
from app.services.port_scanner import resolve_port_list, scan_host_ports


def test_standard_preset_includes_full_well_known_range() -> None:
    ports = resolve_port_list(preset="standard")
    assert len(ports) >= 1005
    assert 20 in ports
    assert 443 in ports
    assert 445 in ports
    assert 993 in ports
    assert 1024 in ports
    assert resolve_port_list(preset="udp") == []


@pytest.mark.asyncio
async def test_port_scanner_detects_local_ephemeral_tcp_server(db_session: Session) -> None:
    async def handle_client(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:  # noqa: ARG001
        writer.write(b"SSH-2.0-NetPulse_Test_Server\r\n")
        await writer.drain()
        writer.close()
        await writer.wait_closed()

    server = await asyncio.start_server(handle_client, "127.0.0.1", 0)
    port = server.sockets[0].getsockname()[1]

    try:
        res = await scan_host_ports(
            session=db_session,
            target_ip="127.0.0.1",
            preset="custom",
            ports=[port],
            timeout_s=0.6,
        )
        assert res["open_ports_count"] == 1
        finding = res["results"][0]
        assert finding["port"] == port
        assert finding["protocol"] == "TCP"
        assert finding["state"] == "OPEN"
        assert "NetPulse_Test_Server" in finding["banner"]
    finally:
        server.close()
        await server.wait_closed()


@pytest.mark.asyncio
async def test_port_scanner_detects_local_ephemeral_udp_server(db_session: Session) -> None:
    udp_sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    udp_sock.bind(("127.0.0.1", 0))
    udp_sock.settimeout(2.0)
    udp_port = udp_sock.getsockname()[1]

    def _serve_once() -> None:
        try:
            _, addr = udp_sock.recvfrom(512)
            udp_sock.sendto(b"NetPulse-UDP-OK", addr)
        except OSError:
            pass

    thread = threading.Thread(target=_serve_once, daemon=True)
    thread.start()
    try:
        res = await scan_host_ports(
            session=db_session,
            target_ip="127.0.0.1",
            preset="udp",
            udp_ports=[udp_port],
            timeout_s=0.6,
        )
        assert res["udp_ports_scanned"] == 1
        assert res["open_ports_count"] == 1
        finding = res["results"][0]
        assert finding["port"] == udp_port
        assert finding["protocol"] == "UDP"
        assert finding["state"] == "OPEN"
        assert "NetPulse-UDP-OK" in finding["banner"]
    finally:
        udp_sock.close()
        thread.join(timeout=1.0)

