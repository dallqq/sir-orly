"""Tests for Feature 4 & Bonus Feature 3: Diagnostic Report & ReportLab PDF Export."""
from pathlib import Path
import pytest
from sqlmodel import Session
from app.models.security import DiagnosticReport
from app.models.telemetry import PortScanResult
from app.services.ping_engine import ping_host
from app.services.report_generator import export_report_csv, generate_diagnostic_report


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

