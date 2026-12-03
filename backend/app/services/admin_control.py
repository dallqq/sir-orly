"""Unified ISP & Network Admin Control Service — Disconnect, Bandwidth QoS, ACL, DNS, DHCP, Schedules, WoL & Audit."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import ipaddress
import re
from typing import Any
from fastapi import HTTPException, status
from sqlmodel import Session, select
from app.models.admin import (
    AdminAuditLog,
    DeviceAdminPolicy,
    DnsBlockRule,
    RouterGatewayConfig,
)
from app.models.device import DiscoveredDevice
from app.models.security import EmailAlertLog
from app.services.admin_auth import encrypt_secret, ensure_default_admin_and_gateway
from app.services.enforcement.drivers import EnforcementResult, get_enforcement_driver
from app.services.interface_detector import get_network_interfaces
from app.services.oui_lookup import normalize_mac
from app.services.wol_service import send_wake_on_lan
from app.services.ws_manager import ws_manager

VALID_DRIVERS = ("MIKROTIK_REST", "OPENWRT_UBUS", "LOCAL_FIREWALL")
VALID_ACL_MODES = ("BLACKLIST", "WHITELIST")
VALID_ACL_STATUSES = ("NONE", "WHITELISTED", "BLACKLISTED", "QUARANTINED")
VALID_DNS_CATEGORIES = ("CUSTOM", "MALWARE", "ADS", "SOCIAL", "GAMING")
VALID_DAYS = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")
DAY_INDEX_TO_KEY = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")

MIN_BANDWIDTH_KBPS = 64
MAX_BANDWIDTH_KBPS = 10_000_000  # 10 Gbps
MAX_DISCONNECT_MINUTES = 10_080  # 7 days

_HOST_REGEX = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9.\-]{0,252}$")
_DOMAIN_REGEX = re.compile(
    r"^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9\-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$"
)
_MAC_VALID_REGEX = re.compile(r"^([0-9A-F]{2}:){5}[0-9A-F]{2}$")


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def validate_ipv4(ip_str: str) -> str:
    """Strictly validate an IPv4 string and return its canonical representation."""
    cleaned = (ip_str or "").strip()
    try:
        return str(ipaddress.IPv4Address(cleaned))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid IPv4 address: '{ip_str}'.",
        ) from exc


def validate_host_or_ip(host: str) -> str:
    """Validate router host (IPv4 or RFC hostname) without shell/URL injection chars."""
    cleaned = (host or "").strip()
    if not cleaned or any(ch in cleaned for ch in (" ", "/", "@", ":", ";", "|", "&", "$", "`")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Gateway host must be a valid IPv4 address or hostname without protocol/port.",
        )
    try:
        addr = ipaddress.IPv4Address(cleaned)
        if addr.is_unspecified or addr.is_multicast:
            raise HTTPException(status_code=400, detail=f"Invalid gateway IP address: {cleaned}")
        return str(addr)
    except ValueError:
        if not _HOST_REGEX.match(cleaned):
            raise HTTPException(status_code=400, detail=f"Invalid gateway hostname: '{cleaned}'.")
        return cleaned


def validate_and_normalize_domain(raw_domain: str) -> str:
    """Normalize and strictly validate a domain name for DNS sinkhole blocking."""
    cleaned = (raw_domain or "").strip().lower()
    for prefix in ("https://", "http://", "*."):
        if cleaned.startswith(prefix):
            cleaned = cleaned[len(prefix) :]
    cleaned = cleaned.split("/", 1)[0].split("?", 1)[0].split(":", 1)[0].strip(".")
    if cleaned in ("localhost", "local", "lan", "home.arpa") or not _DOMAIN_REGEX.match(cleaned):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid or protected domain name: '{raw_domain}'. Provide a domain like 'tiktok.com'.",
        )
    return cleaned


def is_randomized_mac(mac: str) -> bool:
    """Detect locally administered (randomized) unicast MAC addresses (2nd hex char in 2, 6, A, E)."""
    norm = normalize_mac(mac)
    if norm in ("00:00:00:00:00:00", "FF:FF:FF:FF:FF:FF"):
        return False
    return len(norm) >= 2 and norm[1] in ("2", "6", "A", "E")


def _get_protected_ips(session: Session, gw_config: RouterGatewayConfig) -> set[str]:
    """Return all infrastructure IPs that must NEVER be blocked, kicked, or throttled (self-lockout guard)."""
    protected: set[str] = {"127.0.0.1", "0.0.0.0", "255.255.255.255"}
    try:
        nic_info = get_network_interfaces()["active_interface"]
        for key in ("local_ip", "gateway_ip", "broadcast_address", "network_address"):
            val = nic_info.get(key)
            if val and val != "--":
                protected.add(str(val))
    except Exception:  # noqa: BLE001
        pass

    if gw_config.host:
        protected.add(gw_config.host.strip())

    infra_devices = session.exec(
        select(DiscoveredDevice).where(
            (DiscoveredDevice.is_gateway == True) | (DiscoveredDevice.is_local_host == True)  # noqa: E712
        )
    ).all()
    for dev in infra_devices:
        protected.add(dev.ip_address)

    return protected


def _assert_not_protected_infra(session: Session, gw_config: RouterGatewayConfig, ip_str: str, action: str) -> None:
    """Prevent self-lockout and illegal broadcast/multicast/loopback enforcement."""
    addr = ipaddress.IPv4Address(ip_str)
    if addr.is_loopback or addr.is_unspecified or addr.is_multicast or str(addr) == "255.255.255.255":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Self-lockout protection: cannot {action} reserved/loopback/multicast address {ip_str}.",
        )
    protected = _get_protected_ips(session, gw_config)
    if ip_str in protected:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Self-lockout protection: {ip_str} is a protected infrastructure node "
                f"(Local NetPulse Host or Default Gateway) and cannot be subjected to '{action}'."
            ),
        )


def _record_audit(
    session: Session,
    *,
    actor: str,
    action: str,
    target_ip: str = "--",
    target_mac: str = "--",
    driver_used: str = "MIKROTIK_REST",
    enforcement_mode: str = "LIVE",
    success: bool = True,
    command_preview: str = "",
    details: str = "",
) -> AdminAuditLog:
    entry = AdminAuditLog(
        actor=actor or "admin",
        action=action,
        target_ip=target_ip or "--",
        target_mac=target_mac or "--",
        driver_used=driver_used,
        enforcement_mode=enforcement_mode,
        success=success,
        command_preview=command_preview[:600],
        details=details[:800],
        created_at=_utc_now(),
    )
    session.add(entry)
    return entry


def _get_or_create_policy(session: Session, ip_str: str, mac_hint: str | None = None) -> DeviceAdminPolicy:
    policy = session.exec(select(DeviceAdminPolicy).where(DeviceAdminPolicy.ip_address == ip_str)).first()
    discovered = session.exec(select(DiscoveredDevice).where(DiscoveredDevice.ip_address == ip_str)).first()
    resolved_mac = normalize_mac(mac_hint or (discovered.mac_address if discovered else "00:00:00:00:00:00"))

    if policy is None:
        policy = DeviceAdminPolicy(
            ip_address=ip_str,
            mac_address=resolved_mac,
            updated_at=_utc_now(),
        )
        session.add(policy)
    elif resolved_mac != "00:00:00:00:00:00" and policy.mac_address == "00:00:00:00:00:00":
        policy.mac_address = resolved_mac
    return policy


def reconcile_expired_disconnects(session: Session) -> int:
    """Automatically clear expired temporary disconnects so timed cooldowns self-heal."""
    now = _utc_now()
    expired_count = 0
    rows = session.exec(
        select(DeviceAdminPolicy).where(DeviceAdminPolicy.is_disconnected == True)  # noqa: E712
    ).all()
    for pol in rows:
        until = _as_utc(pol.disconnected_until)
        if until is not None and until <= now:
            pol.is_disconnected = False
            pol.disconnected_until = None
            pol.disconnect_reason = ""
            pol.updated_at = now
            session.add(pol)
            _record_audit(
                session,
                actor="system",
                action="DISCONNECT_EXPIRED",
                target_ip=pol.ip_address,
                target_mac=pol.mac_address,
                driver_used=pol.last_enforced_driver,
                enforcement_mode="LIVE",
                success=True,
                details=f"Temporary disconnect cooldown expired automatically for {pol.ip_address}.",
            )
            expired_count += 1
    if expired_count > 0:
        session.commit()
    return expired_count


def is_within_access_schedule(policy: DeviceAdminPolicy, now: datetime | None = None) -> bool:
    """Return True if current UTC/local hour and weekday fall within the device's allowed schedule."""
    if not policy.schedule_enabled:
        return True
    if policy.allowed_start_hour is None or policy.allowed_end_hour is None:
        return True
    ref = now or datetime.now()
    day_key = DAY_INDEX_TO_KEY[ref.weekday()]
    allowed_days = {d.strip().lower() for d in (policy.allowed_days or "").split(",") if d.strip()}
    if allowed_days and day_key not in allowed_days:
        return False

    start_h = int(policy.allowed_start_hour)
    end_h = int(policy.allowed_end_hour)
    cur_h = ref.hour
    if start_h == end_h:
        return True
    if start_h < end_h:
        return start_h <= cur_h < end_h
    # Overnight window (e.g., 22:00 -> 06:00)
    return cur_h >= start_h or cur_h < end_h


def compute_effective_access(
    policy: DeviceAdminPolicy | None,
    acl_mode: str,
    *,
    is_gateway: bool = False,
    is_local_host: bool = False,
    now: datetime | None = None,
) -> str:
    """Compute canonical effective access status for UI badges and enforcement consistency."""
    if is_gateway or is_local_host:
        return "EXEMPT_INFRA"

    if policy is not None:
        if policy.is_disconnected:
            until = _as_utc(policy.disconnected_until)
            if until is None or until > _utc_now():
                return "DISCONNECTED"
        if policy.acl_status == "QUARANTINED":
            return "QUARANTINED"
        if policy.acl_status == "BLACKLISTED":
            return "BLACKLISTED"
        if not is_within_access_schedule(policy, now=now):
            return "SCHEDULE_BLOCKED"
        if acl_mode == "WHITELIST":
            return "ALLOWED" if policy.acl_status == "WHITELISTED" else "WHITELIST_DENIED"
        return "ALLOWED"

    if acl_mode == "WHITELIST":
        return "WHITELIST_DENIED"
    return "ALLOWED"


def serialize_gateway_config(cfg: RouterGatewayConfig) -> dict[str, Any]:
    """Serialize gateway config safely without ever leaking plaintext or encrypted password."""
    return {
        "driver_type": cfg.driver_type,
        "host": cfg.host,
        "port": cfg.port,
        "use_https": cfg.use_https,
        "verify_ssl": cfg.verify_ssl,
        "username": cfg.username,
        "has_password": bool(cfg.encrypted_password),
        "acl_mode": cfg.acl_mode,
        "auto_quarantine_rogue": cfg.auto_quarantine_rogue,
        "default_disconnect_minutes": cfg.default_disconnect_minutes,
        "last_tested_at": cfg.last_tested_at.isoformat() if cfg.last_tested_at else None,
        "last_test_ok": cfg.last_test_ok,
        "last_test_message": cfg.last_test_message,
        "updated_at": cfg.updated_at.isoformat() if cfg.updated_at else None,
    }


def serialize_policy(
    policy: DeviceAdminPolicy,
    acl_mode: str,
    *,
    is_gateway: bool = False,
    is_local_host: bool = False,
) -> dict[str, Any]:
    data = policy.model_dump(mode="json")
    data["effective_access"] = compute_effective_access(
        policy, acl_mode, is_gateway=is_gateway, is_local_host=is_local_host
    )
    data["is_randomized_mac"] = is_randomized_mac(policy.mac_address)
    return data


def attach_admin_policies_to_devices(
    session: Session, device_dicts: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """Enrich serialized DiscoveredDevice payloads with active admin policy state (IP or MAC match)."""
    _, gw = ensure_default_admin_and_gateway(session)
    reconcile_expired_disconnects(session)
    policies = session.exec(select(DeviceAdminPolicy)).all()
    by_ip = {p.ip_address: p for p in policies}
    by_mac = {
        normalize_mac(p.mac_address): p
        for p in policies
        if p.mac_address and normalize_mac(p.mac_address) != "00:00:00:00:00:00"
    }

    enriched: list[dict[str, Any]] = []
    for d in device_dicts:
        item = dict(d)
        ip = str(item.get("ip_address", ""))
        mac = normalize_mac(str(item.get("mac_address", "")))
        pol = by_ip.get(ip) or (by_mac.get(mac) if mac != "00:00:00:00:00:00" else None)
        is_gw = bool(item.get("is_gateway", False))
        is_local = bool(item.get("is_local_host", False))
        if pol is not None:
            item["admin_policy"] = serialize_policy(pol, gw.acl_mode, is_gateway=is_gw, is_local_host=is_local)
        else:
            item["admin_policy"] = {
                "ip_address": ip,
                "mac_address": mac,
                "custom_alias": "",
                "owner_name": "",
                "notes": "",
                "acl_status": "NONE",
                "acl_reason": "",
                "is_disconnected": False,
                "disconnect_reason": "",
                "disconnected_until": None,
                "download_limit_kbps": None,
                "upload_limit_kbps": None,
                "burst_limit_kbps": None,
                "data_cap_mb": None,
                "static_dhcp_ip": None,
                "schedule_enabled": False,
                "allowed_start_hour": None,
                "allowed_end_hour": None,
                "allowed_days": "mon,tue,wed,thu,fri,sat,sun",
                "last_enforced_driver": gw.driver_type,
                "last_command_preview": "",
                "effective_access": compute_effective_access(None, gw.acl_mode, is_gateway=is_gw, is_local_host=is_local),
                "is_randomized_mac": is_randomized_mac(mac),
            }
        enriched.append(item)
    return enriched


async def _broadcast_policy_change(event_action: str, target_ip: str = "--") -> None:
    try:
        await ws_manager.broadcast(
            "admin_policy_updated",
            {"action": event_action, "target_ip": target_ip},
        )
    except Exception:  # noqa: BLE001
        pass


def get_admin_overview(session: Session) -> dict[str, Any]:
    """Return full non-sensitive ISP/Network Admin Control snapshot for UI synchronization."""
    admin_acc, gw = ensure_default_admin_and_gateway(session)
    reconcile_expired_disconnects(session)

    devices = session.exec(select(DiscoveredDevice)).all()
    dev_by_ip = {d.ip_address: d for d in devices}
    policies = session.exec(select(DeviceAdminPolicy).order_by(DeviceAdminPolicy.updated_at.desc())).all()  # type: ignore[arg-type]
    dns_rules = session.exec(select(DnsBlockRule).order_by(DnsBlockRule.created_at.desc())).all()  # type: ignore[arg-type]
    audit_logs = session.exec(select(AdminAuditLog).order_by(AdminAuditLog.id.desc()).limit(50)).all()  # type: ignore[arg-type]

    serialized_policies = [
        serialize_policy(
            p,
            gw.acl_mode,
            is_gateway=bool(dev_by_ip[p.ip_address].is_gateway) if p.ip_address in dev_by_ip else False,
            is_local_host=bool(dev_by_ip[p.ip_address].is_local_host) if p.ip_address in dev_by_ip else False,
        )
        for p in policies
    ]

    summary = {
        "total_policies": len(serialized_policies),
        "disconnected_count": sum(1 for p in serialized_policies if p["is_disconnected"]),
        "blacklisted_count": sum(1 for p in serialized_policies if p["acl_status"] == "BLACKLISTED"),
        "quarantined_count": sum(1 for p in serialized_policies if p["acl_status"] == "QUARANTINED"),
        "whitelisted_count": sum(1 for p in serialized_policies if p["acl_status"] == "WHITELISTED"),
        "throttled_count": sum(
            1
            for p in serialized_policies
            if (p["download_limit_kbps"] or 0) > 0 or (p["upload_limit_kbps"] or 0) > 0
        ),
        "scheduled_count": sum(1 for p in serialized_policies if p["schedule_enabled"]),
        "static_dhcp_count": sum(1 for p in serialized_policies if p["static_dhcp_ip"]),
        "dns_blocked_count": sum(1 for r in dns_rules if r.is_active),
    }

    return {
        "auth_info": {
            "username": admin_acc.username,
            "role": admin_acc.role,
            "is_default_password": admin_acc.is_default_password,
        },
        "gateway": serialize_gateway_config(gw),
        "summary": summary,
        "policies": serialized_policies,
        "dns_rules": [r.model_dump(mode="json") for r in dns_rules],
        "audit_logs": [a.model_dump(mode="json") for a in audit_logs],
    }


async def update_gateway_config(
    session: Session,
    *,
    actor: str,
    driver_type: str | None = None,
    host: str | None = None,
    port: int | None = None,
    use_https: bool | None = None,
    verify_ssl: bool | None = None,
    username: str | None = None,
    password: str | None = None,
    acl_mode: str | None = None,
    auto_quarantine_rogue: bool | None = None,
    default_disconnect_minutes: int | None = None,
    auto_whitelist_online: bool = False,
) -> dict[str, Any]:
    """Update gateway enforcement driver, credentials (encrypted at rest), and global ACL mode."""
    _, gw = ensure_default_admin_and_gateway(session)
    warnings: list[str] = []
    cmd_preview = ""

    conn_changed = False
    if driver_type is not None:
        norm_driver = driver_type.strip().upper()
        if norm_driver not in VALID_DRIVERS:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported driver_type '{driver_type}'. Only real drivers are supported: {', '.join(VALID_DRIVERS)}.",
            )
        if norm_driver != gw.driver_type:
            gw.driver_type = norm_driver
            conn_changed = True

    if host is not None:
        valid_host = validate_host_or_ip(host)
        if valid_host != gw.host:
            gw.host = valid_host
            conn_changed = True
    if port is not None:
        if not (1 <= int(port) <= 65535):
            raise HTTPException(status_code=400, detail="Gateway port must be between 1 and 65535.")
        if int(port) != gw.port:
            gw.port = int(port)
            conn_changed = True
    if use_https is not None and bool(use_https) != gw.use_https:
        gw.use_https = bool(use_https)
        conn_changed = True
    if verify_ssl is not None:
        gw.verify_ssl = bool(verify_ssl)
    if username is not None:
        new_user = username.strip() or "admin"
        if new_user != gw.username:
            gw.username = new_user
            conn_changed = True
    if password is not None and password != "":
        gw.encrypted_password = encrypt_secret(password)
        conn_changed = True
    if conn_changed:
        gw.last_test_ok = False
        gw.last_test_message = "Gateway settings updated — click Test Connection to verify live connectivity."
    if auto_quarantine_rogue is not None:
        gw.auto_quarantine_rogue = bool(auto_quarantine_rogue)
    if default_disconnect_minutes is not None:
        if not (0 <= int(default_disconnect_minutes) <= MAX_DISCONNECT_MINUTES):
            raise HTTPException(
                status_code=400,
                detail=f"default_disconnect_minutes must be between 0 and {MAX_DISCONNECT_MINUTES}.",
            )
        gw.default_disconnect_minutes = int(default_disconnect_minutes)

    acl_changed = False
    target_acl_mode: str | None = None
    if acl_mode is not None:
        norm_acl = acl_mode.strip().upper()
        if norm_acl not in VALID_ACL_MODES:
            raise HTTPException(status_code=400, detail="acl_mode must be 'BLACKLIST' or 'WHITELIST'.")
        if norm_acl != gw.acl_mode:
            acl_changed = True
            target_acl_mode = norm_acl

    driver = get_enforcement_driver(gw)
    if acl_changed and target_acl_mode is not None:
        res = await driver.set_acl_mode(target_acl_mode)
        cmd_preview = res.command_preview
        warnings.extend(res.warnings)
        if not res.success:
            _record_audit(
                session,
                actor=actor,
                action="SET_ACL_MODE",
                driver_used=gw.driver_type,
                enforcement_mode="FAILED",
                success=False,
                command_preview=res.command_preview,
                details=res.message,
            )
            session.commit()
            raise HTTPException(status_code=502, detail=res.message)

        gw.acl_mode = target_acl_mode
        # Edge-case safety: optionally auto-whitelist currently online trusted hosts when switching to WHITELIST
        if target_acl_mode == "WHITELIST" and auto_whitelist_online:
            online_devs = session.exec(
                select(DiscoveredDevice).where(
                    (DiscoveredDevice.is_online == True)  # noqa: E712
                    & (DiscoveredDevice.is_gateway == False)  # noqa: E712
                    & (DiscoveredDevice.is_local_host == False)  # noqa: E712
                )
            ).all()
            wl_added = 0
            for dev in online_devs:
                pol = _get_or_create_policy(session, dev.ip_address, dev.mac_address)
                if pol.acl_status == "NONE":
                    wl_res = await driver.apply_acl_rule(
                        dev.ip_address,
                        pol.mac_address,
                        "WHITELISTED",
                        "Auto-whitelisted during Whitelist Mode activation",
                    )
                    if wl_res.success:
                        pol.acl_status = "WHITELISTED"
                        pol.acl_reason = "Auto-whitelisted during Whitelist Mode activation"
                        pol.last_enforced_driver = wl_res.driver
                        pol.last_command_preview = wl_res.command_preview
                        pol.updated_at = _utc_now()
                        session.add(pol)
                        wl_added += 1
            if wl_added > 0:
                warnings.append(f"Auto-whitelisted {wl_added} currently online device(s) on gateway to prevent accidental lockout.")

    gw.updated_at = _utc_now()
    session.add(gw)
    _record_audit(
        session,
        actor=actor,
        action="SET_ACL_MODE" if acl_changed else "GATEWAY_CONFIG_UPDATE",
        driver_used=gw.driver_type,
        enforcement_mode="LIVE" if acl_changed else "CONFIG",
        success=True,
        command_preview=cmd_preview,
        details=f"Driver={gw.driver_type}, Host={gw.host}:{gw.port}, ACL={gw.acl_mode}, RogueAutoQuarantine={gw.auto_quarantine_rogue}",
    )
    session.commit()
    session.refresh(gw)
    await _broadcast_policy_change("GATEWAY_CONFIG_UPDATE")
    return {
        "status": "success",
        "gateway": serialize_gateway_config(gw),
        "warnings": warnings,
        "command_preview": cmd_preview,
    }


async def test_gateway_connection(session: Session, actor: str) -> dict[str, Any]:
    """Test live connectivity against the configured gateway enforcement driver."""
    _, gw = ensure_default_admin_and_gateway(session)
    driver = get_enforcement_driver(gw)
    res = await driver.test_connection()
    gw.last_tested_at = _utc_now()
    gw.last_test_ok = res.success
    gw.last_test_message = res.message
    gw.updated_at = _utc_now()
    session.add(gw)
    _record_audit(
        session,
        actor=actor,
        action="GATEWAY_TEST",
        target_ip=gw.host,
        driver_used=res.driver,
        enforcement_mode=res.enforcement_mode,
        success=res.success,
        command_preview=res.command_preview,
        details=res.message,
    )
    session.commit()
    session.refresh(gw)
    return {
        "success": res.success,
        "driver": res.driver,
        "enforcement_mode": res.enforcement_mode,
        "message": res.message,
        "command_preview": res.command_preview,
        "warnings": res.warnings,
        "details": res.raw_details,
        "gateway": serialize_gateway_config(gw),
    }


async def disconnect_user(
    session: Session,
    *,
    actor: str,
    ip_address: str,
    duration_minutes: int | None = None,
    reason: str = "",
) -> dict[str, Any]:
    """Disconnect a currently connected user/client with optional timed cooldown."""
    _, gw = ensure_default_admin_and_gateway(session)
    ip_str = validate_ipv4(ip_address)
    _assert_not_protected_infra(session, gw, ip_str, action="disconnect")

    mins = gw.default_disconnect_minutes if duration_minutes is None else int(duration_minutes)
    if not (0 <= mins <= MAX_DISCONNECT_MINUTES):
        raise HTTPException(
            status_code=400,
            detail=f"duration_minutes must be between 0 (manual reconnect) and {MAX_DISCONNECT_MINUTES} (7 days).",
        )

    policy = _get_or_create_policy(session, ip_str)
    driver = get_enforcement_driver(gw)
    res: EnforcementResult = await driver.disconnect_client(ip_str, policy.mac_address, mins, reason.strip())

    if not res.success:
        _record_audit(
            session,
            actor=actor,
            action="DISCONNECT_USER",
            target_ip=ip_str,
            target_mac=policy.mac_address,
            driver_used=res.driver,
            enforcement_mode="FAILED",
            success=False,
            command_preview=res.command_preview,
            details=res.message,
        )
        session.commit()
        raise HTTPException(status_code=502, detail=res.message)

    now = _utc_now()
    policy.is_disconnected = True
    policy.disconnect_reason = reason.strip() or "Disconnected by administrator"
    policy.disconnected_until = (now + timedelta(minutes=mins)) if mins > 0 else None
    policy.last_enforced_driver = res.driver
    policy.last_command_preview = res.command_preview
    policy.updated_at = now
    session.add(policy)

    _record_audit(
        session,
        actor=actor,
        action="DISCONNECT_USER",
        target_ip=ip_str,
        target_mac=policy.mac_address,
        driver_used=res.driver,
        enforcement_mode=res.enforcement_mode,
        success=True,
        command_preview=res.command_preview,
        details=f"{res.message} Reason: {policy.disconnect_reason}",
    )
    session.commit()
    session.refresh(policy)
    await _broadcast_policy_change("DISCONNECT_USER", ip_str)
    return {
        "status": "success",
        "enforcement_mode": res.enforcement_mode,
        "message": res.message,
        "command_preview": res.command_preview,
        "warnings": res.warnings,
        "policy": serialize_policy(policy, gw.acl_mode),
    }


async def reconnect_user(session: Session, *, actor: str, ip_address: str) -> dict[str, Any]:
    """Restore connectivity for a previously disconnected user/client."""
    _, gw = ensure_default_admin_and_gateway(session)
    ip_str = validate_ipv4(ip_address)
    policy = _get_or_create_policy(session, ip_str)
    driver = get_enforcement_driver(gw)
    res = await driver.reconnect_client(ip_str, policy.mac_address)

    if not res.success:
        _record_audit(
            session,
            actor=actor,
            action="RECONNECT_USER",
            target_ip=ip_str,
            target_mac=policy.mac_address,
            driver_used=res.driver,
            enforcement_mode="FAILED",
            success=False,
            command_preview=res.command_preview,
            details=res.message,
        )
        session.commit()
        raise HTTPException(status_code=502, detail=res.message)

    policy.is_disconnected = False
    policy.disconnected_until = None
    policy.disconnect_reason = ""
    policy.last_enforced_driver = res.driver
    policy.last_command_preview = res.command_preview
    policy.updated_at = _utc_now()
    session.add(policy)

    _record_audit(
        session,
        actor=actor,
        action="RECONNECT_USER",
        target_ip=ip_str,
        target_mac=policy.mac_address,
        driver_used=res.driver,
        enforcement_mode=res.enforcement_mode,
        success=True,
        command_preview=res.command_preview,
        details=res.message,
    )
    session.commit()
    session.refresh(policy)
    await _broadcast_policy_change("RECONNECT_USER", ip_str)
    return {
        "status": "success",
        "enforcement_mode": res.enforcement_mode,
        "message": res.message,
        "command_preview": res.command_preview,
        "warnings": res.warnings,
        "policy": serialize_policy(policy, gw.acl_mode),
    }


async def set_bandwidth_policy(
    session: Session,
    *,
    actor: str,
    ip_address: str,
    download_limit_kbps: int,
    upload_limit_kbps: int,
    burst_limit_kbps: int | None = None,
    data_cap_mb: int | None = None,
) -> dict[str, Any]:
    """Enforce download/upload bandwidth rate caps (kbps) and optional burst/data cap."""
    _, gw = ensure_default_admin_and_gateway(session)
    ip_str = validate_ipv4(ip_address)
    _assert_not_protected_infra(session, gw, ip_str, action="throttle bandwidth")

    dl = int(download_limit_kbps)
    ul = int(upload_limit_kbps)
    if not (MIN_BANDWIDTH_KBPS <= dl <= MAX_BANDWIDTH_KBPS) or not (MIN_BANDWIDTH_KBPS <= ul <= MAX_BANDWIDTH_KBPS):
        raise HTTPException(
            status_code=400,
            detail=f"Download and upload limits must be between {MIN_BANDWIDTH_KBPS} kbps and {MAX_BANDWIDTH_KBPS} kbps.",
        )

    burst: int | None = None
    if burst_limit_kbps is not None:
        burst = int(burst_limit_kbps)
        if burst < max(dl, ul) or burst > MAX_BANDWIDTH_KBPS:
            raise HTTPException(
                status_code=400,
                detail="burst_limit_kbps must be >= max(download_limit_kbps, upload_limit_kbps) and <= 10,000,000.",
            )

    cap: int | None = None
    if data_cap_mb is not None:
        cap = int(data_cap_mb)
        if cap < 1 or cap > 10_000_000:
            raise HTTPException(status_code=400, detail="data_cap_mb must be between 1 MB and 10,000,000 MB.")

    policy = _get_or_create_policy(session, ip_str)
    driver = get_enforcement_driver(gw)
    res = await driver.set_bandwidth_limit(ip_str, dl, ul, burst)

    if not res.success:
        _record_audit(
            session,
            actor=actor,
            action="SET_BANDWIDTH_LIMIT",
            target_ip=ip_str,
            target_mac=policy.mac_address,
            driver_used=res.driver,
            enforcement_mode="FAILED",
            success=False,
            command_preview=res.command_preview,
            details=res.message,
        )
        session.commit()
        raise HTTPException(status_code=502, detail=res.message)

    policy.download_limit_kbps = dl
    policy.upload_limit_kbps = ul
    policy.burst_limit_kbps = burst
    policy.data_cap_mb = cap
    policy.last_enforced_driver = res.driver
    policy.last_command_preview = res.command_preview
    policy.updated_at = _utc_now()
    session.add(policy)

    _record_audit(
        session,
        actor=actor,
        action="SET_BANDWIDTH_LIMIT",
        target_ip=ip_str,
        target_mac=policy.mac_address,
        driver_used=res.driver,
        enforcement_mode=res.enforcement_mode,
        success=True,
        command_preview=res.command_preview,
        details=f"Down={dl}kbps, Up={ul}kbps" + (f", Burst={burst}kbps" if burst else "") + (f", Cap={cap}MB" if cap else ""),
    )
    session.commit()
    session.refresh(policy)
    await _broadcast_policy_change("SET_BANDWIDTH_LIMIT", ip_str)
    return {
        "status": "success",
        "enforcement_mode": res.enforcement_mode,
        "message": res.message,
        "command_preview": res.command_preview,
        "warnings": res.warnings,
        "policy": serialize_policy(policy, gw.acl_mode),
    }


async def clear_bandwidth_policy(session: Session, *, actor: str, ip_address: str) -> dict[str, Any]:
    """Remove bandwidth shaping queue for a client IP."""
    _, gw = ensure_default_admin_and_gateway(session)
    ip_str = validate_ipv4(ip_address)
    policy = _get_or_create_policy(session, ip_str)
    driver = get_enforcement_driver(gw)
    res = await driver.clear_bandwidth_limit(ip_str)
    if not res.success:
        raise HTTPException(status_code=502, detail=res.message)

    policy.download_limit_kbps = None
    policy.upload_limit_kbps = None
    policy.burst_limit_kbps = None
    policy.data_cap_mb = None
    policy.last_enforced_driver = res.driver
    policy.last_command_preview = res.command_preview
    policy.updated_at = _utc_now()
    session.add(policy)
    _record_audit(
        session,
        actor=actor,
        action="CLEAR_BANDWIDTH_LIMIT",
        target_ip=ip_str,
        target_mac=policy.mac_address,
        driver_used=res.driver,
        enforcement_mode=res.enforcement_mode,
        success=True,
        command_preview=res.command_preview,
        details=res.message,
    )
    session.commit()
    session.refresh(policy)
    await _broadcast_policy_change("CLEAR_BANDWIDTH_LIMIT", ip_str)
    return {
        "status": "success",
        "enforcement_mode": res.enforcement_mode,
        "message": res.message,
        "command_preview": res.command_preview,
        "policy": serialize_policy(policy, gw.acl_mode),
    }


async def set_device_acl(
    session: Session,
    *,
    actor: str,
    ip_address: str,
    acl_status: str,
    reason: str = "",
    mac_address: str | None = None,
) -> dict[str, Any]:
    """Apply WHITELISTED, BLACKLISTED, QUARANTINED, or NONE (clear) ACL rule to a device."""
    _, gw = ensure_default_admin_and_gateway(session)
    ip_str = validate_ipv4(ip_address)
    norm_status = acl_status.strip().upper()
    if norm_status not in VALID_ACL_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"acl_status must be one of: {', '.join(VALID_ACL_STATUSES)}.",
        )

    if norm_status in ("BLACKLISTED", "QUARANTINED"):
        _assert_not_protected_infra(session, gw, ip_str, action=norm_status.lower())

    policy = _get_or_create_policy(session, ip_str, mac_hint=mac_address)
    if mac_address:
        norm_m = normalize_mac(mac_address)
        if _MAC_VALID_REGEX.match(norm_m):
            policy.mac_address = norm_m

    driver = get_enforcement_driver(gw)
    if norm_status == "NONE":
        res = await driver.remove_acl_rule(ip_str, policy.mac_address, policy.acl_status)
        audit_action = "ACL_REMOVE"
    else:
        res = await driver.apply_acl_rule(ip_str, policy.mac_address, norm_status, reason.strip())
        audit_action = f"ACL_{norm_status}"

    if not res.success:
        _record_audit(
            session,
            actor=actor,
            action=audit_action,
            target_ip=ip_str,
            target_mac=policy.mac_address,
            driver_used=res.driver,
            enforcement_mode="FAILED",
            success=False,
            command_preview=res.command_preview,
            details=res.message,
        )
        session.commit()
        raise HTTPException(status_code=502, detail=res.message)

    warnings = list(res.warnings)
    if norm_status in ("BLACKLISTED", "QUARANTINED") and is_randomized_mac(policy.mac_address):
        warnings.append(
            f"Device {ip_str} uses a randomized/private MAC ({policy.mac_address}). "
            "If the client rotates its Wi-Fi MAC, a MAC-only blacklist can be bypassed — consider Strict Whitelist Mode."
        )

    policy.acl_status = norm_status
    policy.acl_reason = "" if norm_status == "NONE" else (reason.strip() or f"Marked {norm_status} by {actor}")
    policy.last_enforced_driver = res.driver
    policy.last_command_preview = res.command_preview
    policy.updated_at = _utc_now()
    session.add(policy)

    _record_audit(
        session,
        actor=actor,
        action=audit_action,
        target_ip=ip_str,
        target_mac=policy.mac_address,
        driver_used=res.driver,
        enforcement_mode=res.enforcement_mode,
        success=True,
        command_preview=res.command_preview,
        details=f"{res.message} {policy.acl_reason}".strip(),
    )
    session.commit()
    session.refresh(policy)
    await _broadcast_policy_change(audit_action, ip_str)
    return {
        "status": "success",
        "enforcement_mode": res.enforcement_mode,
        "message": res.message,
        "command_preview": res.command_preview,
        "warnings": warnings,
        "policy": serialize_policy(policy, gw.acl_mode),
    }


async def update_device_metadata_and_schedule(
    session: Session,
    *,
    actor: str,
    ip_address: str,
    custom_alias: str | None = None,
    owner_name: str | None = None,
    notes: str | None = None,
    static_dhcp_ip: str | None = None,
    bind_static_dhcp_now: bool = False,
    schedule_enabled: bool | None = None,
    allowed_start_hour: int | None = None,
    allowed_end_hour: int | None = None,
    allowed_days: str | None = None,
) -> dict[str, Any]:
    """Update device alias/owner, static DHCP reservation, and allowed access schedule."""
    _, gw = ensure_default_admin_and_gateway(session)
    ip_str = validate_ipv4(ip_address)
    policy = _get_or_create_policy(session, ip_str)
    warnings: list[str] = []
    cmd_preview = policy.last_command_preview

    if custom_alias is not None:
        policy.custom_alias = custom_alias.strip()[:80]
    if owner_name is not None:
        policy.owner_name = owner_name.strip()[:80]
    if notes is not None:
        policy.notes = notes.strip()[:300]

    if schedule_enabled is not None:
        if schedule_enabled:
            _assert_not_protected_infra(session, gw, ip_str, action="schedule access restriction")
        policy.schedule_enabled = bool(schedule_enabled)

    if allowed_start_hour is not None:
        sh = int(allowed_start_hour)
        if not (0 <= sh <= 23):
            raise HTTPException(status_code=400, detail="allowed_start_hour must be between 0 and 23.")
        policy.allowed_start_hour = sh
    if allowed_end_hour is not None:
        eh = int(allowed_end_hour)
        if not (0 <= eh <= 23):
            raise HTTPException(status_code=400, detail="allowed_end_hour must be between 0 and 23.")
        policy.allowed_end_hour = eh
    if allowed_days is not None:
        parsed_days = [d.strip().lower()[:3] for d in allowed_days.split(",") if d.strip()]
        invalid = [d for d in parsed_days if d not in VALID_DAYS]
        if invalid:
            raise HTTPException(status_code=400, detail=f"Invalid weekday(s): {', '.join(invalid)}. Use mon..sun.")
        policy.allowed_days = ",".join(dict.fromkeys(parsed_days)) or "mon,tue,wed,thu,fri,sat,sun"

    if static_dhcp_ip is not None:
        cleaned_dhcp = static_dhcp_ip.strip()
        if cleaned_dhcp == "":
            policy.static_dhcp_ip = None
        else:
            valid_dhcp_ip = validate_ipv4(cleaned_dhcp)
            if bind_static_dhcp_now:
                if policy.mac_address in ("00:00:00:00:00:00", "FF:FF:FF:FF:FF:FF"):
                    raise HTTPException(
                        status_code=400,
                        detail="Cannot bind static DHCP lease: device MAC address is unknown (run an ARP scan first).",
                    )
                if is_randomized_mac(policy.mac_address):
                    warnings.append(
                        f"MAC {policy.mac_address} is randomized/private; static DHCP lease may stop matching if device rotates MAC."
                    )
                driver = get_enforcement_driver(gw)
                dhcp_res = await driver.bind_static_dhcp(
                    valid_dhcp_ip, policy.mac_address, policy.custom_alias or policy.owner_name or ip_str
                )
                if not dhcp_res.success:
                    raise HTTPException(status_code=502, detail=dhcp_res.message)
                cmd_preview = dhcp_res.command_preview
                warnings.extend(dhcp_res.warnings)
            policy.static_dhcp_ip = valid_dhcp_ip

    policy.last_command_preview = cmd_preview
    policy.updated_at = _utc_now()
    session.add(policy)
    _record_audit(
        session,
        actor=actor,
        action="STATIC_DHCP_BIND" if bind_static_dhcp_now else "UPDATE_DEVICE_META",
        target_ip=ip_str,
        target_mac=policy.mac_address,
        driver_used=gw.driver_type if bind_static_dhcp_now else "LOCAL_METADATA",
        enforcement_mode="LIVE" if bind_static_dhcp_now else "CONFIG",
        success=True,
        command_preview=cmd_preview,
        details=(
            f"Alias='{policy.custom_alias}', Owner='{policy.owner_name}', "
            f"StaticDHCP={policy.static_dhcp_ip or 'none'}, "
            f"Schedule={'ON ' + str(policy.allowed_start_hour) + '-' + str(policy.allowed_end_hour) if policy.schedule_enabled else 'OFF'}"
        ),
    )
    session.commit()
    session.refresh(policy)
    await _broadcast_policy_change("UPDATE_DEVICE_META", ip_str)
    return {
        "status": "success",
        "warnings": warnings,
        "command_preview": cmd_preview,
        "policy": serialize_policy(policy, gw.acl_mode),
    }


async def add_dns_block_rule(
    session: Session,
    *,
    actor: str,
    domain: str,
    category: str = "CUSTOM",
    reason: str = "",
) -> dict[str, Any]:
    """Add a domain to the DNS sinkhole blocklist."""
    _, gw = ensure_default_admin_and_gateway(session)
    norm_domain = validate_and_normalize_domain(domain)
    norm_cat = category.strip().upper() if category else "CUSTOM"
    if norm_cat not in VALID_DNS_CATEGORIES:
        norm_cat = "CUSTOM"

    driver = get_enforcement_driver(gw)
    res = await driver.add_dns_block(norm_domain, reason.strip())
    if not res.success:
        _record_audit(
            session,
            actor=actor,
            action="DNS_BLOCK_ADD",
            target_ip=norm_domain,
            driver_used=res.driver,
            enforcement_mode="FAILED",
            success=False,
            command_preview=res.command_preview,
            details=res.message,
        )
        session.commit()
        raise HTTPException(status_code=502, detail=res.message)

    existing = session.exec(select(DnsBlockRule).where(DnsBlockRule.domain == norm_domain)).first()
    if existing:
        existing.category = norm_cat
        existing.reason = reason.strip() or existing.reason
        existing.is_active = True
        rule = existing
    else:
        rule = DnsBlockRule(
            domain=norm_domain,
            category=norm_cat,
            reason=reason.strip() or f"Blocked ({norm_cat})",
            is_active=True,
            created_at=_utc_now(),
        )
    session.add(rule)
    _record_audit(
        session,
        actor=actor,
        action="DNS_BLOCK_ADD",
        target_ip=norm_domain,
        driver_used=res.driver,
        enforcement_mode=res.enforcement_mode,
        success=True,
        command_preview=res.command_preview,
        details=res.message,
    )
    session.commit()
    session.refresh(rule)
    await _broadcast_policy_change("DNS_BLOCK_ADD", norm_domain)
    return {
        "status": "success",
        "enforcement_mode": res.enforcement_mode,
        "message": res.message,
        "command_preview": res.command_preview,
        "rule": rule.model_dump(mode="json"),
    }


async def remove_dns_block_rule(session: Session, *, actor: str, domain: str) -> dict[str, Any]:
    """Remove a domain from the DNS blocklist."""
    _, gw = ensure_default_admin_and_gateway(session)
    norm_domain = validate_and_normalize_domain(domain)
    rule = session.exec(select(DnsBlockRule).where(DnsBlockRule.domain == norm_domain)).first()
    if rule is None:
        raise HTTPException(status_code=404, detail=f"DNS block rule for '{norm_domain}' not found.")

    driver = get_enforcement_driver(gw)
    res = await driver.remove_dns_block(norm_domain)
    if not res.success:
        raise HTTPException(status_code=502, detail=res.message)

    session.delete(rule)
    _record_audit(
        session,
        actor=actor,
        action="DNS_BLOCK_REMOVE",
        target_ip=norm_domain,
        driver_used=res.driver,
        enforcement_mode=res.enforcement_mode,
        success=True,
        command_preview=res.command_preview,
        details=res.message,
    )
    session.commit()
    await _broadcast_policy_change("DNS_BLOCK_REMOVE", norm_domain)
    return {
        "status": "success",
        "message": res.message,
        "domain": norm_domain,
        "command_preview": res.command_preview,
    }


async def trigger_wake_on_lan(
    session: Session,
    *,
    actor: str,
    mac_address: str,
    ip_address: str = "--",
    broadcast_ip: str | None = None,
    port: int = 9,
) -> dict[str, Any]:
    """Send a real UDP Wake-on-LAN Magic Packet and audit-log the dispatch."""
    try:
        wol_res = send_wake_on_lan(mac_address=mac_address, broadcast_ip=broadcast_ip, port=port)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    _record_audit(
        session,
        actor=actor,
        action="WAKE_ON_LAN",
        target_ip=ip_address or "--",
        target_mac=wol_res["mac_address"],
        driver_used="UDP_MAGIC_PACKET",
        enforcement_mode="LIVE" if wol_res["success"] else "FAILED",
        success=bool(wol_res["success"]),
        command_preview=f"wol {wol_res['mac_address']} -> {', '.join(wol_res['sent_to'])}",
        details=(
            f"Sent {wol_res['packet_bytes']}-byte IEEE 802.3 Magic Packet to {', '.join(wol_res['sent_to'])}."
            if wol_res["success"]
            else f"WoL broadcast failed: {', '.join(wol_res['errors'])}"
        ),
    )
    session.commit()
    return wol_res


async def evaluate_rogue_devices_post_scan(
    session: Session, discovered_devices: list[DiscoveredDevice]
) -> list[dict[str, Any]]:
    """Hook run after LAN discovery: auto-quarantine unknown devices when Rogue Auto-Quarantine is enabled."""
    _, gw = ensure_default_admin_and_gateway(session)
    if not gw.auto_quarantine_rogue:
        return []

    quarantined_events: list[dict[str, Any]] = []
    any_logged = False
    protected = _get_protected_ips(session, gw)
    driver = get_enforcement_driver(gw)

    for dev in discovered_devices:
        if dev.is_gateway or dev.is_local_host or dev.ip_address in protected:
            continue
        policy = session.exec(
            select(DeviceAdminPolicy).where(DeviceAdminPolicy.ip_address == dev.ip_address)
        ).first()
        if policy and policy.acl_status in ("WHITELISTED", "BLACKLISTED", "QUARANTINED"):
            continue

        # Also check MAC-based whitelist (handles DHCP IP rotation!)
        norm_mac = normalize_mac(dev.mac_address)
        if norm_mac != "00:00:00:00:00:00":
            mac_match = session.exec(
                select(DeviceAdminPolicy).where(
                    (DeviceAdminPolicy.mac_address == norm_mac)
                    & (DeviceAdminPolicy.acl_status == "WHITELISTED")
                )
            ).first()
            if mac_match:
                continue

        reason = f"Unrecognized device detected during scan ({dev.vendor}, MAC {norm_mac})"
        res = await driver.apply_acl_rule(dev.ip_address, norm_mac, "QUARANTINED", reason)
        if res.success:
            pol = _get_or_create_policy(session, dev.ip_address, norm_mac)
            pol.acl_status = "QUARANTINED"
            pol.acl_reason = reason
            pol.last_enforced_driver = res.driver
            pol.last_command_preview = res.command_preview
            pol.updated_at = _utc_now()
            session.add(pol)

            _record_audit(
                session,
                actor="auto-guard",
                action="AUTO_QUARANTINE_ROGUE",
                target_ip=dev.ip_address,
                target_mac=norm_mac,
                driver_used=res.driver,
                enforcement_mode=res.enforcement_mode,
                success=True,
                command_preview=res.command_preview,
                details=f"Live quarantined: {reason}",
            )
            session.add(
                EmailAlertLog(
                    recipient_email="admin@netpulse.local",
                    subject=f"[NetPulse Rogue Guard] Quarantined Unknown Host {dev.ip_address}",
                    body_preview=f"Auto-quarantined unrecognized host {dev.hostname} ({dev.ip_address}, MAC {norm_mac}, Vendor: {dev.vendor}) via {res.driver}.",
                    alert_category="ROGUE_DEVICE",
                    delivery_mode="LOCAL_OUTBOX_AUTO",
                )
            )
            quarantined_events.append({"ip_address": dev.ip_address, "mac_address": norm_mac, "reason": reason})
            any_logged = True
        else:
            _record_audit(
                session,
                actor="auto-guard",
                action="AUTO_QUARANTINE_ROGUE",
                target_ip=dev.ip_address,
                target_mac=norm_mac,
                driver_used=res.driver,
                enforcement_mode="FAILED",
                success=False,
                command_preview=res.command_preview,
                details=f"Rogue host detected but gateway enforcement failed: {res.message}",
            )
            session.add(
                EmailAlertLog(
                    recipient_email="admin@netpulse.local",
                    subject=f"[NetPulse Rogue Guard] Enforcement Failed for {dev.ip_address}",
                    body_preview=f"Unrecognized host {dev.hostname} ({dev.ip_address}, MAC {norm_mac}) was detected, but live quarantine via {res.driver} failed: {res.message}",
                    alert_category="ROGUE_DEVICE",
                    delivery_mode="LOCAL_OUTBOX_AUTO",
                )
            )
            any_logged = True

    if any_logged:
        session.commit()
    if quarantined_events:
        await _broadcast_policy_change("AUTO_QUARANTINE_ROGUE")

    return quarantined_events
