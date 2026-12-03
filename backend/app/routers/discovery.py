"""Feature 1 Router: Network Interfaces, Subnet Range & Active Device Discovery."""
from typing import Any, Optional
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlmodel import Session, select
from app.database import get_session
from app.models.device import DiscoveredDevice, ScanSession
from app.models.security import SecurityAlert
from app.models.telemetry import HostQoSStats, PortScanResult
from app.services.admin_control import attach_admin_policies_to_devices
from app.services.interface_detector import get_network_interfaces
from app.services.network_scanner import run_subnet_discovery

router = APIRouter(prefix="/discovery", tags=["Feature 1: Network Discovery"])


class ScanRequest(BaseModel):
    cidr: Optional[str] = None
    interface_name: Optional[str] = None
    scan_mode: str = "auto"  # "auto" | "arp" | "icmp"


@router.get("/interfaces")
@router.get("/interface")
def list_network_interfaces(
    interface_name: Optional[str] = Query(default=None, description="Optional preferred NIC name"),
) -> dict[str, Any]:
    """Return all scored network interfaces and the active Local IP, Subnet Mask, Gateway & CIDR."""
    return get_network_interfaces(preferred_interface=interface_name)


@router.post("/scan")
async def trigger_subnet_scan(
    payload: ScanRequest,
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Run 3-tier live subnet discovery (Scapy ARP + ICMP/TCP + OS ARP cache)."""
    return await run_subnet_discovery(
        session=session,
        cidr=payload.cidr,
        interface_name=payload.interface_name,
        scan_mode=payload.scan_mode,
    )


@router.get("/devices")
def get_discovered_devices(session: Session = Depends(get_session)) -> dict[str, Any]:
    """Return all discovered subnet devices and the latest scan session summary."""
    devices = session.exec(select(DiscoveredDevice).order_by(DiscoveredDevice.id)).all()
    last_scan = session.exec(select(ScanSession).order_by(ScanSession.id.desc())).first()  # type: ignore[arg-type]
    nic_info = get_network_interfaces()["active_interface"]

    last_scan_dump = last_scan.model_dump(mode="json") if last_scan else None
    raw_devices = [d.model_dump(mode="json") for d in devices]
    online_count = sum(1 for d in raw_devices if d.get("is_online"))
    enriched_devices = attach_admin_policies_to_devices(session, raw_devices)

    return {
        "active_interface": nic_info,
        "last_scan": last_scan_dump,
        "total_devices": len(raw_devices),
        "online_devices": online_count,
        "devices": enriched_devices,
    }


@router.delete("/devices")
def clear_discovered_devices(
    only_simulated: bool = Query(
        default=False,
        description="If true, only deletes simulated devices; if false, deletes all discovered devices",
    ),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Purge discovered devices and their associated QoS stats, port scan records, and security alerts."""
    query = select(DiscoveredDevice)
    if only_simulated:
        query = query.where(DiscoveredDevice.discovery_method == "SIMULATED")
    devices_to_delete = session.exec(query).all()
    deleted_ips = [d.ip_address for d in devices_to_delete]

    for d in devices_to_delete:
        session.delete(d)

    if deleted_ips:
        for q in session.exec(select(HostQoSStats).where(HostQoSStats.ip_address.in_(deleted_ips))).all():
            session.delete(q)
        for p in session.exec(select(PortScanResult).where(PortScanResult.ip_address.in_(deleted_ips))).all():
            session.delete(p)
        for a in session.exec(select(SecurityAlert).where(SecurityAlert.target_ip.in_(deleted_ips))).all():
            session.delete(a)

    session.commit()
    remaining = session.exec(select(DiscoveredDevice)).all()
    return {
        "status": "success",
        "deleted_count": len(devices_to_delete),
        "deleted_ips": deleted_ips,
        "remaining_count": len(remaining),
    }

