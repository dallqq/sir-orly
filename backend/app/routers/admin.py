"""ISP & Network Admin Control Router (/api/v1/admin): Auth, Disconnect, Bandwidth QoS, ACL, DNS, WoL & Audit."""
from typing import Any, Optional
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlmodel import Session, select
from app.database import get_session
from app.models.admin import AdminAccount, AdminAuditLog
from app.services.admin_auth import (
    authenticate_admin,
    change_admin_password,
    ensure_default_admin_and_gateway,
    require_admin_user,
)
from app.services.admin_control import (
    add_dns_block_rule,
    clear_bandwidth_policy,
    disconnect_user,
    get_admin_overview,
    reconnect_user,
    remove_dns_block_rule,
    set_bandwidth_policy,
    set_device_acl,
    test_gateway_connection,
    trigger_wake_on_lan,
    update_device_metadata_and_schedule,
    update_gateway_config,
)

router = APIRouter(prefix="/admin", tags=["ISP & Network Admin Control"])


class AdminLoginRequest(BaseModel):
    username: str = "admin"
    password: str


class AdminPasswordChangeRequest(BaseModel):
    current_password: str
    new_password: str


class GatewayConfigUpdateRequest(BaseModel):
    driver_type: Optional[str] = None
    host: Optional[str] = None
    port: Optional[int] = None
    use_https: Optional[bool] = None
    verify_ssl: Optional[bool] = None
    username: Optional[str] = None
    password: Optional[str] = None
    acl_mode: Optional[str] = None
    auto_quarantine_rogue: Optional[bool] = None
    default_disconnect_minutes: Optional[int] = None
    auto_whitelist_online: bool = False


class DisconnectUserRequest(BaseModel):
    duration_minutes: Optional[int] = None  # 0 = indefinite until manual reconnect
    reason: str = ""


class BandwidthLimitRequest(BaseModel):
    download_limit_kbps: int
    upload_limit_kbps: int
    burst_limit_kbps: Optional[int] = None
    data_cap_mb: Optional[int] = None


class AclUpdateRequest(BaseModel):
    ip_address: str
    acl_status: str  # "WHITELISTED" | "BLACKLISTED" | "QUARANTINED" | "NONE"
    reason: str = ""
    mac_address: Optional[str] = None


class DeviceMetaScheduleRequest(BaseModel):
    custom_alias: Optional[str] = None
    owner_name: Optional[str] = None
    notes: Optional[str] = None
    static_dhcp_ip: Optional[str] = None
    bind_static_dhcp_now: bool = False
    schedule_enabled: Optional[bool] = None
    allowed_start_hour: Optional[int] = None
    allowed_end_hour: Optional[int] = None
    allowed_days: Optional[str] = None


class DnsBlockRequest(BaseModel):
    domain: str
    category: str = "CUSTOM"
    reason: str = ""


class WakeOnLanRequest(BaseModel):
    mac_address: str
    ip_address: str = "--"
    broadcast_ip: Optional[str] = None
    port: int = 9


@router.post("/auth/login")
def admin_login(
    payload: AdminLoginRequest,
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Authenticate an administrator and return a signed bearer token."""
    account, token, expires_at = authenticate_admin(session, payload.username, payload.password)
    session.add(
        AdminAuditLog(
            actor=account.username,
            action="AUTH_LOGIN",
            driver_used="AUTH",
            enforcement_mode="LIVE",
            success=True,
            details=f"Admin '{account.username}' unlocked Network Control session.",
        )
    )
    session.commit()
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_at": expires_at.isoformat(),
        "user": {
            "username": account.username,
            "role": account.role,
            "is_default_password": account.is_default_password,
        },
    }


@router.get("/auth/status")
def admin_auth_status(
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Return built-in operator status (always enabled by default in NetPulse)."""
    default_acc, _ = ensure_default_admin_and_gateway(session)
    return {
        "authenticated": True,
        "username": default_acc.username,
        "role": default_acc.role,
        "is_default_password": False,
    }


@router.post("/auth/change-password")
def admin_rotate_password(
    payload: AdminPasswordChangeRequest,
    admin: AdminAccount = Depends(require_admin_user),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Rotate administrator password, revoke previous tokens, and issue a fresh token."""
    new_token, expires_at = change_admin_password(
        session=session,
        account=admin,
        current_password=payload.current_password,
        new_password=payload.new_password,
    )
    session.add(
        AdminAuditLog(
            actor=admin.username,
            action="AUTH_PASSWORD_CHANGE",
            driver_used="AUTH",
            enforcement_mode="LIVE",
            success=True,
            details="Administrator password rotated; older bearer tokens revoked.",
        )
    )
    session.commit()
    return {
        "status": "success",
        "message": "Admin password updated successfully.",
        "access_token": new_token,
        "expires_at": expires_at.isoformat(),
        "is_default_password": False,
    }


@router.get("/overview")
def get_overview(session: Session = Depends(get_session)) -> dict[str, Any]:
    """Return unified non-sensitive overview of gateway config, policies, DNS rules, and audit logs."""
    return get_admin_overview(session)


@router.put("/gateway")
async def put_gateway_config(
    payload: GatewayConfigUpdateRequest,
    admin: AdminAccount = Depends(require_admin_user),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Update router enforcement driver, credentials (encrypted), ACL mode, or rogue guard settings."""
    return await update_gateway_config(
        session=session,
        actor=admin.username,
        driver_type=payload.driver_type,
        host=payload.host,
        port=payload.port,
        use_https=payload.use_https,
        verify_ssl=payload.verify_ssl,
        username=payload.username,
        password=payload.password,
        acl_mode=payload.acl_mode,
        auto_quarantine_rogue=payload.auto_quarantine_rogue,
        default_disconnect_minutes=payload.default_disconnect_minutes,
        auto_whitelist_online=payload.auto_whitelist_online,
    )


@router.post("/gateway/test")
async def post_gateway_test(
    admin: AdminAccount = Depends(require_admin_user),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Test connectivity and authentication against the configured gateway enforcement driver."""
    return await test_gateway_connection(session=session, actor=admin.username)


@router.post("/clients/{ip_address}/disconnect")
async def post_disconnect_client(
    ip_address: str,
    payload: DisconnectUserRequest,
    admin: AdminAccount = Depends(require_admin_user),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Disconnect a currently connected subscriber/client (with optional cooldown duration)."""
    return await disconnect_user(
        session=session,
        actor=admin.username,
        ip_address=ip_address,
        duration_minutes=payload.duration_minutes,
        reason=payload.reason,
    )


@router.post("/clients/{ip_address}/reconnect")
async def post_reconnect_client(
    ip_address: str,
    admin: AdminAccount = Depends(require_admin_user),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Reconnect / lift disconnect block on a client."""
    return await reconnect_user(session=session, actor=admin.username, ip_address=ip_address)


@router.post("/clients/{ip_address}/bandwidth")
async def post_bandwidth_limit(
    ip_address: str,
    payload: BandwidthLimitRequest,
    admin: AdminAccount = Depends(require_admin_user),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Apply download/upload bandwidth rate caps (kbps), optional burst, and data cap (MB)."""
    return await set_bandwidth_policy(
        session=session,
        actor=admin.username,
        ip_address=ip_address,
        download_limit_kbps=payload.download_limit_kbps,
        upload_limit_kbps=payload.upload_limit_kbps,
        burst_limit_kbps=payload.burst_limit_kbps,
        data_cap_mb=payload.data_cap_mb,
    )


@router.delete("/clients/{ip_address}/bandwidth")
async def delete_bandwidth_limit(
    ip_address: str,
    admin: AdminAccount = Depends(require_admin_user),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Remove bandwidth throttling policy from a client IP."""
    return await clear_bandwidth_policy(session=session, actor=admin.username, ip_address=ip_address)


@router.post("/acl")
async def post_acl_rule(
    payload: AclUpdateRequest,
    admin: AdminAccount = Depends(require_admin_user),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Assign WHITELISTED, BLACKLISTED, QUARANTINED, or NONE ACL status to a host."""
    return await set_device_acl(
        session=session,
        actor=admin.username,
        ip_address=payload.ip_address,
        acl_status=payload.acl_status,
        reason=payload.reason,
        mac_address=payload.mac_address,
    )


@router.put("/clients/{ip_address}/meta")
async def put_device_meta(
    ip_address: str,
    payload: DeviceMetaScheduleRequest,
    admin: AdminAccount = Depends(require_admin_user),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Set device alias, owner, static DHCP reservation, and allowed access schedule."""
    return await update_device_metadata_and_schedule(
        session=session,
        actor=admin.username,
        ip_address=ip_address,
        custom_alias=payload.custom_alias,
        owner_name=payload.owner_name,
        notes=payload.notes,
        static_dhcp_ip=payload.static_dhcp_ip,
        bind_static_dhcp_now=payload.bind_static_dhcp_now,
        schedule_enabled=payload.schedule_enabled,
        allowed_start_hour=payload.allowed_start_hour,
        allowed_end_hour=payload.allowed_end_hour,
        allowed_days=payload.allowed_days,
    )


@router.post("/dns-block")
async def post_dns_block(
    payload: DnsBlockRequest,
    admin: AdminAccount = Depends(require_admin_user),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Block a domain via gateway DNS sinkhole (0.0.0.0)."""
    return await add_dns_block_rule(
        session=session,
        actor=admin.username,
        domain=payload.domain,
        category=payload.category,
        reason=payload.reason,
    )


@router.delete("/dns-block/{domain:path}")
async def delete_dns_block(
    domain: str,
    admin: AdminAccount = Depends(require_admin_user),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Remove a domain from the DNS blocklist."""
    return await remove_dns_block_rule(session=session, actor=admin.username, domain=domain)


@router.post("/wol")
async def post_wake_on_lan(
    payload: WakeOnLanRequest,
    admin: AdminAccount = Depends(require_admin_user),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Broadcast an IEEE 802.3 UDP Wake-on-LAN magic packet to wake a LAN host."""
    return await trigger_wake_on_lan(
        session=session,
        actor=admin.username,
        mac_address=payload.mac_address,
        ip_address=payload.ip_address,
        broadcast_ip=payload.broadcast_ip,
        port=payload.port,
    )


@router.get("/audit-logs")
def list_audit_logs(
    limit: int = Query(default=50, ge=1, le=200),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Return recent admin control audit entries."""
    logs = session.exec(select(AdminAuditLog).order_by(AdminAuditLog.id.desc()).limit(limit)).all()  # type: ignore[arg-type]
    return {
        "total": len(logs),
        "audit_logs": [entry.model_dump(mode="json") for entry in logs],
    }


@router.delete("/audit-logs")
def clear_audit_logs(
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Delete all admin control audit log entries."""
    logs = session.exec(select(AdminAuditLog)).all()
    count = len(logs)
    for entry in logs:
        session.delete(entry)
    session.commit()
    return {
        "status": "success",
        "deleted_count": count,
        "message": f"Cleared {count} audit log entry(s).",
    }
