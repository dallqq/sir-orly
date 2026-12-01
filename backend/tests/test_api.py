"""FastAPI REST & WebSocket contract tests using isolated SQLite test sessions."""
import httpx
import pytest
from sqlmodel import Session

from app import database
from app.database import get_session
from app.main import app


@pytest.fixture()
async def api_client(db_session: Session, monkeypatch: pytest.MonkeyPatch):
    """Provide an async httpx client wired to an isolated temporary SQLite DB."""
    test_engine = db_session.get_bind()
    monkeypatch.setattr(database, "engine", test_engine)

    def _override_session():
        yield db_session

    app.dependency_overrides[get_session] = _override_session
    transport = httpx.ASGITransport(app=app)
    try:
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            yield client
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_health_and_cors_policy(api_client: httpx.AsyncClient):
    resp = await api_client.get("/api/v1/health", headers={"Origin": "http://localhost:3000"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "healthy"
    assert "database" in body
    assert "packet_engine" in body
    assert "active_interface" in body
    assert resp.headers.get("access-control-allow-origin") == "http://localhost:3000"

    # Untrusted external origins must not be granted CORS access
    untrusted = await api_client.get("/api/v1/health", headers={"Origin": "https://evil.example"})
    assert untrusted.status_code == 200
    assert untrusted.headers.get("access-control-allow-origin") is None


@pytest.mark.asyncio
async def test_system_bandwidth_and_monitoring_toggle(api_client: httpx.AsyncClient):
    bw = await api_client.get("/api/v1/system/bandwidth")
    assert bw.status_code == 200
    bw_data = bw.json()
    assert "tx_kbps" in bw_data and "rx_kbps" in bw_data

    toggle_off = await api_client.post("/api/v1/system/monitoring-toggle", json={"enabled": False})
    assert toggle_off.status_code == 200
    assert toggle_off.json()["enabled"] is False

    toggle_on = await api_client.post("/api/v1/system/monitoring-toggle", json={"enabled": True})
    assert toggle_on.status_code == 200
    assert toggle_on.json()["enabled"] is True


@pytest.mark.asyncio
async def test_discovery_and_connectivity_endpoints(api_client: httpx.AsyncClient):
    ifaces = await api_client.get("/api/v1/discovery/interfaces")
    assert ifaces.status_code == 200
    assert "active_interface" in ifaces.json()

    devices = await api_client.get("/api/v1/discovery/devices")
    assert devices.status_code == 200
    assert devices.json()["total_devices"] == 0

    stats = await api_client.get("/api/v1/connectivity/stats")
    assert stats.status_code == 200
    assert stats.json()["total_hosts"] == 0

    bad_ping = await api_client.post("/api/v1/connectivity/ping", json={"targets": ""})
    assert bad_ping.status_code == 400


@pytest.mark.asyncio
async def test_security_packets_and_reports_contracts(api_client: httpx.AsyncClient):
    sec = await api_client.post("/api/v1/security/evaluate")
    assert sec.status_code == 200
    assert "security_score" in sec.json()
    assert "recommendations" in sec.json()

    outbox = await api_client.get("/api/v1/security/alerts/outbox")
    assert outbox.status_code == 200
    assert outbox.json()["total"] == 0

    sessions = await api_client.get("/api/v1/packets/sessions")
    assert sessions.status_code == 200
    assert "sessions" in sessions.json()

    gen = await api_client.post("/api/v1/reports/generate", json={"title": "Contract Test Report"})
    assert gen.status_code == 200
    report_id = gen.json()["report"]["id"]

    detail = await api_client.get(f"/api/v1/reports/{report_id}")
    assert detail.status_code == 200
    assert detail.json()["report"]["title"] == "Contract Test Report"

    csv_resp = await api_client.get(f"/api/v1/reports/{report_id}/csv")
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
