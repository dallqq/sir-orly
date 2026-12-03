"""Comprehensive tests for 100% Real ISP & Network Admin Control features and edge cases (no simulation mode)."""
from datetime import datetime, timedelta, timezone
import httpx
import pytest
from sqlmodel import Session, select

from app import database
from app.database import get_session
from app.main import app
from app.models.admin import AdminAuditLog, DeviceAdminPolicy, RouterGatewayConfig
from app.models.device import DiscoveredDevice
from app.models.security import EmailAlertLog
from app.services.admin_auth import decrypt_secret, encrypt_secret
from app.services.admin_control import (
    compute_effective_access,
    evaluate_rogue_devices_post_scan,
    is_within_access_schedule,
    reconcile_expired_disconnects,
)
from app.services.enforcement.drivers import MikroTikRestDriver, OpenWrtUbusDriver
from app.services.wol_service import build_magic_packet


@pytest.fixture()
async def admin_client(db_session: Session, monkeypatch: pytest.MonkeyPatch):
    """Provide an isolated async httpx client + mock fast NIC detector for deterministic tests."""
    test_engine = db_session.get_bind()
    monkeypatch.setattr(database, "engine", test_engine)

    fake_nic = {
        "active_interface": {
            "interface_name": "Ethernet",
            "local_ip": "192.168.1.10",
            "netmask": "255.255.255.0",
            "mac_address": "AA:BB:CC:DD:EE:10",
            "gateway_ip": "192.168.1.1",
            "subnet_cidr": "192.168.1.0/24",
            "true_cidr": "192.168.1.0/24",
            "network_address": "192.168.1.0",
            "broadcast_address": "192.168.1.255",
            "first_usable_ip": "192.168.1.1",
            "last_usable_ip": "192.168.1.254",
            "usable_hosts": 254,
            "is_large_subnet_capped": False,
            "is_up": True,
            "is_virtual": False,
            "speed_mbps": 1000,
            "score": 150,
        },
        "interfaces": [],
        "internet_reachable": True,
        "connection_state": "WAN_ONLINE",
        "outbound_ip": "192.168.1.10",
        "hostname": "netpulse-test",
    }
    monkeypatch.setattr("app.services.admin_control.get_network_interfaces", lambda *a, **kw: fake_nic)
    monkeypatch.setattr("app.routers.discovery.get_network_interfaces", lambda *a, **kw: fake_nic)
    monkeypatch.setattr("app.services.report_generator.get_network_interfaces", lambda *a, **kw: fake_nic)
    monkeypatch.setattr("app.services.wol_service.get_network_interfaces", lambda *a, **kw: fake_nic)

    def _override_session():
        yield db_session

    app.dependency_overrides[get_session] = _override_session
    transport = httpx.ASGITransport(app=app)
    try:
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            yield client
    finally:
        app.dependency_overrides.clear()


def _install_mock_mikrotik_transport(monkeypatch: pytest.MonkeyPatch) -> None:
    """Stub live MikroTik REST HTTP transport so end-to-end real-driver paths execute deterministically."""

    async def fake_mt_request(self, method: str, path: str, json_body=None, params=None):
        if path == "/system/identity":
            return True, {"name": "WVSU-Core-RB4011"}, ""
        if path == "/system/resource":
            return True, {"version": "7.15.3", "board-name": "RB4011iGS+"}, ""
        return True, [], ""

    monkeypatch.setattr(MikroTikRestDriver, "_request", fake_mt_request)


def test_secret_encryption_roundtrip_and_tamper_detection():
    secret = "SuperSecretMikroTikP@ss!2026"
    enc = encrypt_secret(secret)
    assert enc.startswith("v1:")
    assert secret not in enc
    assert decrypt_secret(enc) == secret
    tampered = enc[:-2] + ("AA" if not enc.endswith("AA") else "BB")
    assert decrypt_secret(tampered) == ""
    assert encrypt_secret("") == ""


def test_wol_magic_packet_and_validation():
    pkt = build_magic_packet("aa-bb-cc-dd-ee-ff")
    assert len(pkt) == 102
    assert pkt[:6] == b"\xff" * 6
    assert pkt[6:12] == bytes.fromhex("AABBCCDDEEFF")

    with pytest.raises(ValueError):
        build_magic_packet("00:00:00:00:00:00")
    with pytest.raises(ValueError):
        build_magic_packet("FF:FF:FF:FF:FF:FF")
    with pytest.raises(ValueError):
        build_magic_packet("01:00:5E:00:00:01")
    with pytest.raises(ValueError):
        build_magic_packet("not-a-mac")


def test_schedule_evaluation_including_overnight_window():
    pol = DeviceAdminPolicy(
        ip_address="192.168.1.99",
        schedule_enabled=True,
        allowed_start_hour=22,
        allowed_end_hour=6,
        allowed_days="mon,tue,wed,thu,fri,sat,sun",
    )
    assert is_within_access_schedule(pol, now=datetime(2026, 12, 3, 23, 0)) is True
    assert is_within_access_schedule(pol, now=datetime(2026, 12, 3, 3, 0)) is True
    assert is_within_access_schedule(pol, now=datetime(2026, 12, 3, 14, 0)) is False
    assert (
        compute_effective_access(pol, "BLACKLIST", now=datetime(2026, 12, 3, 14, 0))
        == "SCHEDULE_BLOCKED"
    )


@pytest.mark.asyncio
async def test_no_simulation_mode_and_honest_failure_when_gateway_unreachable(
    admin_client: httpx.AsyncClient, db_session: Session
):
    # Default driver is MIKROTIK_REST (not connected yet)
    ov = await admin_client.get("/api/v1/admin/overview")
    assert ov.status_code == 200
    assert ov.json()["gateway"]["driver_type"] == "MIKROTIK_REST"
    assert ov.json()["gateway"]["last_test_ok"] is False

    # Rejects SIMULATION driver explicitly
    bad_drv = await admin_client.put("/api/v1/admin/gateway", json={"driver_type": "SIMULATION"})
    assert bad_drv.status_code == 400
    assert "Only real drivers are supported" in bad_drv.json()["detail"]

    # Point at unreachable localhost port -> must return honest 502 and NOT fake-persist policy
    await admin_client.put(
        "/api/v1/admin/gateway",
        json={"driver_type": "MIKROTIK_REST", "host": "127.0.0.1", "port": 1, "use_https": False},
    )
    disc_fail = await admin_client.post(
        "/api/v1/admin/clients/192.168.1.50/disconnect",
        json={"duration_minutes": 15},
    )
    assert disc_fail.status_code == 502

    # Verify DB did NOT falsely mark device disconnected
    pol = db_session.exec(
        select(DeviceAdminPolicy).where(DeviceAdminPolicy.ip_address == "192.168.1.50")
    ).first()
    assert pol is None or pol.is_disconnected is False

    # Failed attempt MUST be recorded honestly in audit log
    failed_logs = db_session.exec(
        select(AdminAuditLog).where(
            (AdminAuditLog.action == "DISCONNECT_USER") & (AdminAuditLog.success == False)  # noqa: E712
        )
    ).all()
    assert len(failed_logs) >= 1


@pytest.mark.asyncio
async def test_legacy_simulation_db_row_auto_migrates_to_real_driver(
    admin_client: httpx.AsyncClient, db_session: Session
):
    db_session.add(RouterGatewayConfig(driver_type="SIMULATION", host="192.168.88.1", last_test_ok=True))
    db_session.commit()

    ov = await admin_client.get("/api/v1/admin/overview")
    assert ov.status_code == 200
    assert ov.json()["gateway"]["driver_type"] == "MIKROTIK_REST"
    assert ov.json()["gateway"]["last_test_ok"] is False


@pytest.mark.asyncio
async def test_self_lockout_guardrails(
    admin_client: httpx.AsyncClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
):
    _install_mock_mikrotik_transport(monkeypatch)
    db_session.add(
        DiscoveredDevice(
            ip_address="192.168.1.1",
            mac_address="00:11:22:33:44:01",
            hostname="Gateway",
            is_gateway=True,
            is_online=True,
        )
    )
    db_session.add(
        DiscoveredDevice(
            ip_address="192.168.1.10",
            mac_address="AA:BB:CC:DD:EE:10",
            hostname="NetPulse-Local",
            is_local_host=True,
            is_online=True,
        )
    )
    db_session.commit()

    for protected_ip in ("127.0.0.1", "255.255.255.255", "224.0.0.1", "192.168.1.1", "192.168.1.10", "192.168.88.1"):
        r_disc = await admin_client.post(
            f"/api/v1/admin/clients/{protected_ip}/disconnect",
            json={"duration_minutes": 15},
        )
        assert r_disc.status_code == 400, f"Expected self-lockout guard on {protected_ip}"

        r_blk = await admin_client.post(
            "/api/v1/admin/acl",
            json={"ip_address": protected_ip, "acl_status": "BLACKLISTED"},
        )
        assert r_blk.status_code == 400

        r_bw = await admin_client.post(
            f"/api/v1/admin/clients/{protected_ip}/bandwidth",
            json={"download_limit_kbps": 5000, "upload_limit_kbps": 2000},
        )
        assert r_bw.status_code == 400


@pytest.mark.asyncio
async def test_live_disconnect_expiry_bandwidth_acl_dns_meta_and_unification(
    admin_client: httpx.AsyncClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
):
    _install_mock_mikrotik_transport(monkeypatch)

    db_session.add(
        DiscoveredDevice(
            ip_address="192.168.1.50",
            mac_address="02:AA:BB:CC:DD:50",  # randomized MAC to test warning
            hostname="Phone-Guest",
            vendor="Randomized / Private MAC",
            is_online=True,
        )
    )
    db_session.add(
        DiscoveredDevice(
            ip_address="192.168.1.60",
            mac_address="D8:3A:DD:11:22:60",
            hostname="Office-PC",
            vendor="Raspberry Pi",
            is_online=True,
        )
    )
    db_session.commit()

    # 1. Live Disconnect + verify state + auto-expiry
    disc = await admin_client.post(
        "/api/v1/admin/clients/192.168.1.50/disconnect",
        json={"duration_minutes": 15, "reason": "Bandwidth abuse"},
    )
    assert disc.status_code == 200
    assert disc.json()["enforcement_mode"] == "LIVE"
    assert disc.json()["policy"]["is_disconnected"] is True
    assert disc.json()["policy"]["effective_access"] == "DISCONNECTED"

    # Simulate expiry of temporary cooldown
    pol = db_session.exec(
        select(DeviceAdminPolicy).where(DeviceAdminPolicy.ip_address == "192.168.1.50")
    ).first()
    assert pol is not None
    pol.disconnected_until = datetime.now(timezone.utc) - timedelta(minutes=1)
    db_session.add(pol)
    db_session.commit()

    cleared = reconcile_expired_disconnects(db_session)
    assert cleared == 1
    db_session.refresh(pol)
    assert pol.is_disconnected is False

    # Re-disconnect & manually reconnect
    await admin_client.post(
        "/api/v1/admin/clients/192.168.1.50/disconnect",
        json={"duration_minutes": 0},
    )
    reconn = await admin_client.post("/api/v1/admin/clients/192.168.1.50/reconnect")
    assert reconn.status_code == 200
    assert reconn.json()["policy"]["is_disconnected"] is False

    # 2. Bandwidth limit bounds & apply + clear
    bad_bw = await admin_client.post(
        "/api/v1/admin/clients/192.168.1.50/bandwidth",
        json={"download_limit_kbps": 10, "upload_limit_kbps": 10},
    )
    assert bad_bw.status_code == 400

    good_bw = await admin_client.post(
        "/api/v1/admin/clients/192.168.1.50/bandwidth",
        json={
            "download_limit_kbps": 10000,
            "upload_limit_kbps": 5000,
            "burst_limit_kbps": 15000,
            "data_cap_mb": 2048,
        },
    )
    assert good_bw.status_code == 200
    assert good_bw.json()["enforcement_mode"] == "LIVE"
    assert good_bw.json()["policy"]["download_limit_kbps"] == 10000

    # 3. Blacklist with randomized MAC warning + Whitelist Mode switch with auto_whitelist_online
    blk = await admin_client.post(
        "/api/v1/admin/acl",
        json={"ip_address": "192.168.1.50", "acl_status": "BLACKLISTED", "reason": "Unauthorized"},
    )
    assert blk.status_code == 200
    assert any("randomized" in w.lower() for w in blk.json()["warnings"])

    wl_mode = await admin_client.put(
        "/api/v1/admin/gateway",
        json={"acl_mode": "WHITELIST", "auto_whitelist_online": True},
    )
    assert wl_mode.status_code == 200
    assert wl_mode.json()["gateway"]["acl_mode"] == "WHITELIST"

    devs = await admin_client.get("/api/v1/discovery/devices")
    assert devs.status_code == 200
    by_ip = {d["ip_address"]: d for d in devs.json()["devices"]}
    assert by_ip["192.168.1.60"]["admin_policy"]["acl_status"] == "WHITELISTED"
    assert by_ip["192.168.1.50"]["admin_policy"]["effective_access"] == "BLACKLISTED"

    # 4. Alias, Owner, Static DHCP Lease & Access Schedule
    meta = await admin_client.put(
        "/api/v1/admin/clients/192.168.1.60/meta",
        json={
            "custom_alias": "Lab-Workstation",
            "owner_name": "Sir Orly",
            "static_dhcp_ip": "192.168.1.60",
            "bind_static_dhcp_now": True,
            "schedule_enabled": True,
            "allowed_start_hour": 7,
            "allowed_end_hour": 22,
        },
    )
    assert meta.status_code == 200
    assert meta.json()["policy"]["custom_alias"] == "Lab-Workstation"
    assert meta.json()["policy"]["static_dhcp_ip"] == "192.168.1.60"

    # 5. DNS Domain Blocker normalization + invalid rejection + removal
    bad_dns = await admin_client.post("/api/v1/admin/dns-block", json={"domain": "localhost"})
    assert bad_dns.status_code == 400

    add_dns = await admin_client.post(
        "/api/v1/admin/dns-block",
        json={"domain": "https://*.TikTok.com/video", "category": "SOCIAL"},
    )
    assert add_dns.status_code == 200
    assert add_dns.json()["rule"]["domain"] == "tiktok.com"

    del_dns = await admin_client.delete("/api/v1/admin/dns-block/tiktok.com")
    assert del_dns.status_code == 200

    # 6. Clear bandwidth & test gateway password never leaked in overview
    clr_bw = await admin_client.delete("/api/v1/admin/clients/192.168.1.50/bandwidth")
    assert clr_bw.status_code == 200
    assert clr_bw.json()["policy"]["download_limit_kbps"] is None

    await admin_client.put("/api/v1/admin/gateway", json={"password": "TopSecretRouterPassword"})
    ov = await admin_client.get("/api/v1/admin/overview")
    assert ov.status_code == 200
    assert "TopSecretRouterPassword" not in ov.text
    assert ov.json()["gateway"]["has_password"] is True

    # 7. Unification with Security Advisor & Report Generator CSV
    sec = await admin_client.post("/api/v1/security/evaluate")
    assert sec.status_code == 200
    assert "recommendations" in sec.json()

    rep = await admin_client.post("/api/v1/reports/generate", json={"title": "Unified Admin Report"})
    assert rep.status_code == 200
    assert "admin_control" in rep.json()["payload"]
    rid = rep.json()["report"]["id"]
    csv_resp = await admin_client.get(f"/api/v1/reports/{rid}/csv")
    assert csv_resp.status_code == 200
    assert "[SECTION 5: ISP & NETWORK ADMIN POLICIES]" in csv_resp.text


@pytest.mark.asyncio
async def test_rogue_device_auto_quarantine_hook(
    admin_client: httpx.AsyncClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
):
    _install_mock_mikrotik_transport(monkeypatch)
    res = await admin_client.put("/api/v1/admin/gateway", json={"auto_quarantine_rogue": True})
    assert res.status_code == 200

    await admin_client.post(
        "/api/v1/admin/acl",
        json={
            "ip_address": "192.168.1.70",
            "mac_address": "AA:11:22:33:44:70",
            "acl_status": "WHITELISTED",
        },
    )

    known_rotated = DiscoveredDevice(
        ip_address="192.168.1.71",
        mac_address="AA:11:22:33:44:70",
        hostname="Trusted-Laptop",
        is_online=True,
    )
    rogue = DiscoveredDevice(
        ip_address="192.168.1.88",
        mac_address="DE:AD:BE:EF:00:88",
        hostname="Unknown-Rogue",
        vendor="Unknown Vendor",
        is_online=True,
    )
    db_session.add(known_rotated)
    db_session.add(rogue)
    db_session.commit()

    events = await evaluate_rogue_devices_post_scan(db_session, [known_rotated, rogue])
    assert len(events) == 1
    assert events[0]["ip_address"] == "192.168.1.88"

    rogue_pol = db_session.exec(
        select(DeviceAdminPolicy).where(DeviceAdminPolicy.ip_address == "192.168.1.88")
    ).first()
    assert rogue_pol is not None
    assert rogue_pol.acl_status == "QUARANTINED"

    outbox = db_session.exec(
        select(EmailAlertLog).where(EmailAlertLog.alert_category == "ROGUE_DEVICE")
    ).all()
    assert len(outbox) == 1
    audits = db_session.exec(
        select(AdminAuditLog).where(AdminAuditLog.action == "AUTO_QUARANTINE_ROGUE")
    ).all()
    assert len(audits) == 1


@pytest.mark.asyncio
async def test_wol_endpoint_invalid_inputs_and_dhcp_mac_guard(
    admin_client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
):
    _install_mock_mikrotik_transport(monkeypatch)

    bad_ip = await admin_client.post(
        "/api/v1/admin/clients/not-an-ip/disconnect",
        json={"duration_minutes": 5},
    )
    assert bad_ip.status_code == 400

    bad_dhcp = await admin_client.put(
        "/api/v1/admin/clients/192.168.1.91/meta",
        json={"static_dhcp_ip": "192.168.1.91", "bind_static_dhcp_now": True},
    )
    assert bad_dhcp.status_code == 400
    assert "MAC" in bad_dhcp.json()["detail"]

    bad_wol = await admin_client.post("/api/v1/admin/wol", json={"mac_address": "FF:FF:FF:FF:FF:FF"})
    assert bad_wol.status_code == 400

    good_wol = await admin_client.post(
        "/api/v1/admin/wol",
        json={"mac_address": "D8:3A:DD:11:22:60", "ip_address": "192.168.1.60", "broadcast_ip": "127.0.0.1"},
    )
    assert good_wol.status_code == 200
    assert good_wol.json()["success"] is True
    assert good_wol.json()["packet_bytes"] == 102


@pytest.mark.asyncio
async def test_mikrotik_and_openwrt_driver_live_and_failure_paths(
    admin_client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
):
    # 1. Unreachable MikroTik REST -> honest failure
    await admin_client.put(
        "/api/v1/admin/gateway",
        json={
            "driver_type": "MIKROTIK_REST",
            "host": "127.0.0.1",
            "port": 1,
            "use_https": False,
            "username": "admin",
            "password": "router-pass",
        },
    )
    test_fail = await admin_client.post("/api/v1/admin/gateway/test")
    assert test_fail.status_code == 200
    assert test_fail.json()["success"] is False
    assert test_fail.json()["enforcement_mode"] == "FAILED"

    # 2. Live MikroTik REST success path
    _install_mock_mikrotik_transport(monkeypatch)
    test_ok = await admin_client.post("/api/v1/admin/gateway/test")
    assert test_ok.status_code == 200
    assert test_ok.json()["success"] is True
    assert test_ok.json()["enforcement_mode"] == "LIVE"
    assert "WVSU-Core-RB4011" in test_ok.json()["message"]

    bw_ok = await admin_client.post(
        "/api/v1/admin/clients/192.168.1.55/bandwidth",
        json={"download_limit_kbps": 20000, "upload_limit_kbps": 10000},
    )
    assert bw_ok.status_code == 200
    assert bw_ok.json()["enforcement_mode"] == "LIVE"

    # 3. Live OpenWrt ubus JSON-RPC success path
    await admin_client.put(
        "/api/v1/admin/gateway",
        json={"driver_type": "OPENWRT_UBUS", "host": "192.168.1.254", "port": 80, "use_https": False},
    )

    async def fake_ubus_call(self, session_id: str, obj: str, method: str, params: dict):
        if obj == "session" and method == "login":
            return True, {"ubus_rpc_session": "abc123session"}, ""
        if obj == "system" and method == "board":
            return True, {"hostname": "OpenWrt-Lab", "release": {"description": "OpenWrt 23.05"}}, ""
        return True, {}, ""

    monkeypatch.setattr(OpenWrtUbusDriver, "_ubus_call", fake_ubus_call)
    ow_ok = await admin_client.post("/api/v1/admin/gateway/test")
    assert ow_ok.status_code == 200
    assert ow_ok.json()["success"] is True
    assert ow_ok.json()["enforcement_mode"] == "LIVE"
    assert "OpenWrt-Lab" in ow_ok.json()["message"]
