"""Tests for Feature 4 & Bonus Feature 3: Diagnostic Report & ReportLab PDF Export."""
import base64
import json
from pathlib import Path
import re
import zlib
import httpx
import pytest
from sqlmodel import Session
from app import database
from app.config import REPORTS_DIR
from app.database import get_session
from app.main import app
from app.models.device import DiscoveredDevice
from app.models.security import DiagnosticReport
from app.models.telemetry import HostQoSStats, PortScanResult
from app.services.ping_engine import ping_host
from app.services.report_generator import (
    _classify_latency,
    _classify_packet_loss,
    _classify_safety,
    _generate_simple_pdf_file,
    build_simple_report_view,
    export_report_csv,
    generate_diagnostic_report,
)


def _extract_pdf_text(pdf_bytes: bytes) -> str:
    """Decode ReportLab PDF streams (ASCII85Decode + FlateDecode) and extract visible text strings."""
    chunks: list[str] = []
    for match in re.finditer(rb"stream\r?\n(.*?)\r?\n?endstream", pdf_bytes, flags=re.DOTALL):
        raw_stream = match.group(1)
        decoded_bytes = raw_stream
        # ReportLab encodes content streams with ASCII85Decode followed by FlateDecode
        if b"~>" in decoded_bytes:
            try:
                decoded_bytes = base64.a85decode(decoded_bytes.strip(), adobe=True)
            except Exception:
                pass
        try:
            data = zlib.decompress(decoded_bytes).decode("latin-1", errors="ignore")
        except zlib.error:
            data = decoded_bytes.decode("latin-1", errors="ignore")
        # Extract PDF string literals inside parentheses (...), handling escaped parens
        for lit in re.findall(r"\((?:\\.|[^\\()])*\)", data):
            inner = lit[1:-1]
            unescaped = (
                inner.replace(r"\(", "(")
                .replace(r"\)", ")")
                .replace(r"\\", "\\")
            )
            chunks.append(unescaped)
    return " ".join(chunks)


def test_report_includes_open_ports_in_pdf_and_csv(db_session: Session) -> None:
    db_session.add(
        PortScanResult(
            ip_address="192.168.1.10",
            port=443,
            protocol="TCP",
            state="OPEN",
            service_name="HTTPS",
            banner="nginx",
            osi_layer="Layer 4 (TCP) / Layer 6/7 (TLS/HTTPS)",
            risk_level="LOW",
        )
    )
    db_session.add(
        PortScanResult(
            ip_address="192.168.1.1",
            port=53,
            protocol="UDP",
            state="OPEN",
            service_name="DNS",
            banner="DNS UDP Response (42 bytes)",
            osi_layer="Layer 4 (UDP) / Layer 7 (DNS)",
            risk_level="LOW",
        )
    )
    db_session.commit()

    res = generate_diagnostic_report(session=db_session, title="Open Ports Report Test")
    assert len(res["payload"]["open_ports"]) == 2
    pdf_path = Path(res["report"]["pdf_path"])
    assert pdf_path.exists()
    assert pdf_path.read_bytes().startswith(b"%PDF-1.")

    rep_obj = db_session.get(DiagnosticReport, res["report"]["id"])
    assert rep_obj is not None
    csv_str = export_report_csv(rep_obj)
    assert "[SECTION 4: OPEN TCP/UDP PORTS]" in csv_str
    assert "192.168.1.10,443,TCP,OPEN,HTTPS" in csv_str
    assert "192.168.1.1,53,UDP,OPEN,DNS" in csv_str


@pytest.mark.asyncio
async def test_generate_diagnostic_report_and_pdf_bytes(db_session: Session) -> None:
    await ping_host(session=db_session, target_ip="127.0.0.1", count=2, timeout_ms=800)
    res = generate_diagnostic_report(session=db_session, title="Unit Test Diagnostic Report")

    rep_meta = res["report"]
    pdf_path = Path(rep_meta["pdf_path"])
    assert pdf_path.exists()
    raw_bytes = pdf_path.read_bytes()
    assert raw_bytes.startswith(b"%PDF-1.")

    rep_obj = db_session.get(DiagnosticReport, rep_meta["id"])
    assert rep_obj is not None
    csv_str = export_report_csv(rep_obj)
    assert "[SECTION 1: DEVICES DETECTED]" in csv_str
    assert "[SECTION 2: PING RESULTS & NETWORK STATISTICS]" in csv_str
    assert "[SECTION 3: SECURITY RECOMMENDATIONS]" in csv_str


def test_simple_report_translation_rules_and_jargon_free_pdf(db_session: Session, tmp_path: Path) -> None:
    # Threshold classification rules
    assert _classify_latency(18.5, tested=True) == "Fast"
    assert _classify_latency(75.0, tested=True) == "Moderate"
    assert _classify_latency(145.0, tested=True) == "Slow"
    assert _classify_latency(None, tested=False) == "Not Tested Yet"

    assert _classify_packet_loss(0.0, tested=True) == "Stable (No drops)"
    assert _classify_packet_loss(4.5, tested=True) == "Minor Drops"
    assert _classify_packet_loss(25.0, tested=True) == "Unstable"
    assert _classify_packet_loss(None, tested=False) == "Not Tested Yet"

    assert _classify_safety(85)["label"] == "Healthy / Safe"
    assert _classify_safety(85)["tone"] == "green"
    assert _classify_safety(70)["label"] == "Needs Attention"
    assert _classify_safety(70)["tone"] == "amber"
    assert _classify_safety(45)["label"] == "Action Needed"
    assert _classify_safety(45)["tone"] == "red"

    # Seed realistic subnet devices, QoS stats, and risky ports
    db_session.add_all(
        [
            DiscoveredDevice(
                ip_address="192.168.1.50",
                mac_address="DA:11:22:33:44:55",
                hostname="Unknown Host",
                vendor="Randomized / Private MAC (Mobile/OS)",
                os_guess="Mobile OS",
                is_online=True,
                is_gateway=False,
                is_local_host=False,
                discovery_method="ARP_CACHE",
            ),
            DiscoveredDevice(
                ip_address="192.168.1.1",
                mac_address="14:CC:20:AA:BB:CC",
                hostname="router.local",
                vendor="TP-Link Technologies",
                os_guess="Embedded Linux",
                is_online=True,
                is_gateway=True,
                is_local_host=False,
                discovery_method="GATEWAY_ROUTE",
            ),
            DiscoveredDevice(
                ip_address="192.168.1.25",
                mac_address="34:13:E8:01:02:03",
                hostname="DALLAS-LAPTOP",
                vendor="Intel Corporate",
                os_guess="Windows 11",
                is_online=True,
                is_gateway=False,
                is_local_host=True,
                discovery_method="LOCAL_NIC",
            ),
            DiscoveredDevice(
                ip_address="192.168.1.99",
                mac_address="00:1A:A0:44:55:66",
                hostname="PRINTER-OFFICE",
                vendor="Dell Inc.",
                os_guess="Embedded",
                is_online=False,
                is_gateway=False,
                is_local_host=False,
                discovery_method="TCP_L4",
            ),
        ]
    )
    db_session.add_all(
        [
            HostQoSStats(
                ip_address="192.168.1.25",
                hostname="DALLAS-LAPTOP",
                packets_sent=4,
                packets_received=4,
                packet_loss_pct=0.0,
                min_latency_ms=1.0,
                avg_latency_ms=2.1,
                max_latency_ms=3.5,
                jitter_ms=0.5,
                ping_method="ICMP_L3",
            ),
            HostQoSStats(
                ip_address="192.168.1.1",
                hostname="router.local",
                packets_sent=4,
                packets_received=4,
                packet_loss_pct=0.0,
                min_latency_ms=3.0,
                avg_latency_ms=6.4,
                max_latency_ms=10.2,
                jitter_ms=1.1,
                ping_method="ICMP_L3",
            ),
        ]
    )
    db_session.add_all(
        [
            PortScanResult(
                ip_address="192.168.1.25",
                port=445,
                protocol="TCP",
                state="OPEN",
                service_name="SMB",
                banner="SMBv2",
                osi_layer="Layer 4 (TCP) / Layer 7 (SMB)",
                risk_level="HIGH",
            ),
            PortScanResult(
                ip_address="192.168.1.25",
                port=135,
                protocol="TCP",
                state="OPEN",
                service_name="MS-RPC",
                banner="DCE/RPC",
                osi_layer="Layer 4 (TCP) / Layer 5/7 (MS-RPC)",
                risk_level="HIGH",
            ),
            PortScanResult(
                ip_address="192.168.1.1",
                port=161,
                protocol="UDP",
                state="OPEN",
                service_name="SNMP",
                banner="public",
                osi_layer="Layer 4 (UDP) / Layer 7 (SNMP)",
                risk_level="HIGH",
            ),
            PortScanResult(
                ip_address="192.168.1.50",
                port=21,
                protocol="TCP",
                state="OPEN",
                service_name="FTP",
                banner="vsFTPd",
                osi_layer="Layer 4 (TCP) / Layer 7 (FTP)",
                risk_level="CRITICAL",
            ),
        ]
    )
    db_session.commit()

    res = generate_diagnostic_report(session=db_session, title="Admin CIDR 192.168.1.0/24 Audit")
    rep_obj = db_session.get(DiagnosticReport, res["report"]["id"])
    assert rep_obj is not None
    payload = json.loads(rep_obj.report_payload_json)

    view = build_simple_report_view(rep_obj, payload)
    assert view["title"] == "Your Wi-Fi & Network Health Report"
    assert "Your Computer (DALLAS-LAPTOP)" in view["prepared_for"]

    # Local host and gateway must be listed first in the device table
    assert view["devices"][0]["name"] == "Your Computer (DALLAS-LAPTOP)"
    assert view["devices"][1]["name"] == "Your Wi-Fi Router"
    device_types = [d["type"] for d in view["devices"]]
    assert "Phone / Mobile Device" in device_types

    # Untested device should show Not Tested Yet
    mobile_dev = next(d for d in view["devices"] if d["type"] == "Phone / Mobile Device")
    assert mobile_dev["quality"] == "Not Tested Yet"

    # Build simple PDF and inspect decompressed stream text
    out_pdf = tmp_path / "simple_test.pdf"
    _generate_simple_pdf_file(rep_obj, payload, str(out_pdf))
    raw_bytes = out_pdf.read_bytes()
    assert raw_bytes.startswith(b"%PDF-1.")

    pdf_text = _extract_pdf_text(raw_bytes)
    assert "Your Wi-Fi & Network Health Report" in pdf_text
    assert "Prepared for:" in pdf_text
    assert "Your Computer (DALLAS-LAPTOP)" in pdf_text
    assert "Your Wi-Fi Router" in pdf_text
    assert "Phone / Mobile Device" in pdf_text
    assert "CONNECTED DEVICES" in pdf_text.upper()
    assert "RESPONSIVENESS" in pdf_text.upper()
    assert "CONNECTION STABILITY" in pdf_text.upper()
    assert "SAFETY RATING" in pdf_text.upper()
    assert "Recommended Steps for You" in pdf_text
    assert "On Your Computer" in pdf_text
    assert "On Your Wi-Fi Router" in pdf_text
    assert "Other Devices" in pdf_text
    assert "Turn off File Sharing on your computer" in pdf_text
    assert "Keep Windows Defender Firewall ON" in pdf_text
    assert "Disable outdated unencrypted remote access" in pdf_text
    assert "Disable or password-protect network management sharing" in pdf_text
    assert "factory default admin password" in pdf_text
    assert "did not respond" in pdf_text
    assert "Response Speed (Latency)" in pdf_text
    assert "Connection Drops (Packet Loss)" in pdf_text
    assert "Firewall" in pdf_text
    assert "Open Port" in pdf_text

    # Ensure zero raw admin jargon appears in simple PDF body
    forbidden_jargon = [
        "ARP_CACHE",
        "TCP_L4",
        "OUI",
        "CIDR",
        "MS-RPC",
        "netsh",
        "ufw",
        "OSI Layer",
        "DCE/RPC",
        "SMBv1",
        "nftables",
    ]
    for term in forbidden_jargon:
        assert term.lower() not in pdf_text.lower(), f"Forbidden jargon '{term}' leaked into simple PDF"


@pytest.mark.asyncio
async def test_pdf_endpoint_supports_simple_technical_and_default_modes(
    db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    test_engine = db_session.get_bind()
    monkeypatch.setattr(database, "engine", test_engine)

    def _override_session():
        yield db_session

    app.dependency_overrides[get_session] = _override_session
    transport = httpx.ASGITransport(app=app)
    try:
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            gen = await client.post("/api/v1/reports/generate", json={"title": "Dual Mode PDF Test"})
            assert gen.status_code == 200
            report_id = gen.json()["report"]["id"]

            # Ensure cached simple PDF does not exist before first request
            simple_cache = REPORTS_DIR / f"NetPulse_Simple_Report_{report_id}.pdf"
            assert not simple_cache.exists()

            # 1. mode=simple builds, caches, and returns User Summary filename
            simple_resp = await client.get(f"/api/v1/reports/{report_id}/pdf?mode=simple")
            assert simple_resp.status_code == 200
            assert "application/pdf" in simple_resp.headers["content-type"]
            assert f"NetPulse_User_Summary_Report_{report_id}.pdf" in simple_resp.headers["content-disposition"]
            assert simple_resp.content.startswith(b"%PDF-1.")
            assert simple_cache.exists()

            simple_text = _extract_pdf_text(simple_resp.content)
            assert "Your Wi-Fi & Network Health Report" in simple_text
            for term in ("ARP_CACHE", "TCP_L4", "OUI", "CIDR", "MS-RPC", "netsh", "ufw", "OSI Layer"):
                assert term.lower() not in simple_text.lower()

            # 2. mode=technical returns original full audit PDF
            tech_resp = await client.get(f"/api/v1/reports/{report_id}/pdf?mode=technical")
            assert tech_resp.status_code == 200
            assert "application/pdf" in tech_resp.headers["content-type"]
            assert f"NetPulse_Diagnostic_Report_{report_id}.pdf" in tech_resp.headers["content-disposition"]
            assert tech_resp.content.startswith(b"%PDF-1.")
            tech_text = _extract_pdf_text(tech_resp.content)
            assert "Executive Network Performance Summary" in tech_text

            # 3. Default (no mode param) stays technical
            default_resp = await client.get(f"/api/v1/reports/{report_id}/pdf")
            assert default_resp.status_code == 200
            assert f"NetPulse_Diagnostic_Report_{report_id}.pdf" in default_resp.headers["content-disposition"]
            assert default_resp.content.startswith(b"%PDF-1.")
    finally:
        app.dependency_overrides.clear()


