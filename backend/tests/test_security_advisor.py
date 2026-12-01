"""Tests for Feature 5 & Bonus Feature 4: 4-Category Security Rule Engine & Email Outbox."""
import pytest
from sqlmodel import Session, select
from app.models.security import SecurityAlert
from app.models.telemetry import PortScanResult
from app.services.email_notifier import dispatch_alert_email
from app.services.ping_engine import ping_host
from app.services.security_advisor import (
    evaluate_network_security,
    get_persisted_security_recommendations,
)


def test_security_score_can_reach_zero_and_persisted_get_is_readonly(db_session: Session) -> None:
    # Seed 10 critical open ports (10 * 12 = 120 penalty) + UDP SNMP 161
    for i in range(10):
        db_session.add(
            PortScanResult(
                ip_address=f"192.168.1.{10 + i}",
                port=23,
                protocol="TCP",
                state="OPEN",
                service_name="Telnet",
                banner="Telnet",
                risk_level="CRITICAL",
            )
        )
    db_session.add(
        PortScanResult(
            ip_address="192.168.1.50",
            port=161,
            protocol="UDP",
            state="OPEN",
            service_name="SNMP",
            banner="SNMP Agent Reply",
            risk_level="HIGH",
        )
    )
    db_session.commit()

    eval_res = evaluate_network_security(session=db_session)
    assert eval_res["security_score"] == 0
    assert eval_res["security_grade"] == "F"
    assert any(
        "protocol=UDP localport=161" in r["remediation_command"]
        for r in eval_res["recommendations"]
    )

    # Mark one alert resolved and verify GET does NOT delete/recreate rows
    first_alert = db_session.exec(select(SecurityAlert).order_by(SecurityAlert.id)).first()
    assert first_alert is not None
    original_id = first_alert.id
    first_alert.is_resolved = True
    db_session.add(first_alert)
    db_session.commit()

    persisted_res = get_persisted_security_recommendations(session=db_session)
    persisted_first = next(r for r in persisted_res["recommendations"] if r["id"] == original_id)
    assert persisted_first["is_resolved"] is True


@pytest.mark.asyncio
async def test_security_advisor_covers_all_four_pdf_categories_and_email_outbox(db_session: Session) -> None:
    await ping_host(session=db_session, target_ip="127.0.0.1", count=2, timeout_ms=800)
    eval_res = evaluate_network_security(session=db_session)

    assert 0 <= eval_res["security_score"] <= 100
    assert eval_res["security_grade"] in ("A", "B", "C", "D", "F")
    cats = eval_res["category_counts"]
    assert cats["CONNECTIVITY"] >= 1
    assert cats["AVAILABILITY"] >= 1
    assert cats["FIREWALL"] >= 1
    assert cats["AUTHENTICATION"] >= 1

    mail_res = await dispatch_alert_email(
        session=db_session,
        recipient_email="instructor@wvsu.edu.ph",
        subject="Automated Test Alert",
    )
    assert mail_res["status"] == "ok"
    assert mail_res["email_log"]["recipient_email"] == "instructor@wvsu.edu.ph"

