"""Canonical SQLModel tables for ISP & Network Admin Control (Access Control, Bandwidth, Gateway & Audit)."""
from datetime import datetime, timezone
from typing import Optional
from sqlmodel import Field, SQLModel


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class AdminAccount(SQLModel, table=True):
    """Local administrator / viewer accounts for protecting destructive network control operations."""

    __tablename__ = "admin_accounts"

    id: Optional[int] = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True)
    password_hash: str
    role: str = Field(default="ADMIN")  # "ADMIN" | "VIEWER"
    is_default_password: bool = Field(default=True)
    token_version: int = Field(default=1)
    failed_attempts: int = Field(default=0)
    locked_until: Optional[datetime] = Field(default=None)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class RouterGatewayConfig(SQLModel, table=True):
    """Singleton configuration for the active real router/gateway enforcement driver and global ACL mode."""

    __tablename__ = "router_gateway_configs"

    id: Optional[int] = Field(default=None, primary_key=True)
    driver_type: str = Field(default="MIKROTIK_REST")  # "MIKROTIK_REST" | "OPENWRT_UBUS" | "LOCAL_FIREWALL"
    host: str = Field(default="192.168.88.1")
    port: int = Field(default=443)
    use_https: bool = Field(default=True)
    verify_ssl: bool = Field(default=False)
    username: str = Field(default="admin")
    encrypted_password: str = Field(default="")
    acl_mode: str = Field(default="BLACKLIST")  # "BLACKLIST" (default allow) | "WHITELIST" (strict NAC)
    auto_quarantine_rogue: bool = Field(default=False)
    default_disconnect_minutes: int = Field(default=15)
    last_tested_at: Optional[datetime] = Field(default=None)
    last_test_ok: bool = Field(default=False)
    last_test_message: str = Field(
        default="Gateway not connected. Configure MikroTik RouterOS, OpenWrt ubus, or Local OS Firewall and click Test Connection."
    )
    updated_at: datetime = Field(default_factory=utc_now)


class DeviceAdminPolicy(SQLModel, table=True):
    """Unified per-host policy record for disconnect, bandwidth shaping, ACL, DHCP lease, schedule, and aliasing."""

    __tablename__ = "device_admin_policies"

    id: Optional[int] = Field(default=None, primary_key=True)
    ip_address: str = Field(index=True, unique=True)
    mac_address: str = Field(default="00:00:00:00:00:00", index=True)
    custom_alias: str = Field(default="")
    owner_name: str = Field(default="")
    notes: str = Field(default="")

    # Access Control (Whitelist / Blacklist / Rogue Quarantine)
    acl_status: str = Field(default="NONE")  # "NONE" | "WHITELISTED" | "BLACKLISTED" | "QUARANTINED"
    acl_reason: str = Field(default="")

    # Active Session Disconnect / Temporary Cooldown
    is_disconnected: bool = Field(default=False)
    disconnect_reason: str = Field(default="")
    disconnected_until: Optional[datetime] = Field(default=None)

    # Bandwidth Shaping & Quota
    download_limit_kbps: Optional[int] = Field(default=None)
    upload_limit_kbps: Optional[int] = Field(default=None)
    burst_limit_kbps: Optional[int] = Field(default=None)
    data_cap_mb: Optional[int] = Field(default=None)

    # DHCP Static Lease & Access Schedule
    static_dhcp_ip: Optional[str] = Field(default=None)
    schedule_enabled: bool = Field(default=False)
    allowed_start_hour: Optional[int] = Field(default=None)  # 0..23
    allowed_end_hour: Optional[int] = Field(default=None)  # 0..23
    allowed_days: str = Field(default="mon,tue,wed,thu,fri,sat,sun")

    # Last Enforcement Metadata
    last_enforced_driver: str = Field(default="MIKROTIK_REST")
    last_command_preview: str = Field(default="")
    updated_at: datetime = Field(default_factory=utc_now)


class DnsBlockRule(SQLModel, table=True):
    """Domain-level DNS filtering blocklist enforced via gateway DNS resolver or simulated policy."""

    __tablename__ = "dns_block_rules"

    id: Optional[int] = Field(default=None, primary_key=True)
    domain: str = Field(index=True, unique=True)
    category: str = Field(default="CUSTOM")  # "CUSTOM" | "MALWARE" | "ADS" | "SOCIAL" | "GAMING"
    reason: str = Field(default="")
    is_active: bool = Field(default=True)
    created_at: datetime = Field(default_factory=utc_now)


class AdminAuditLog(SQLModel, table=True):
    """Immutable audit trail for all ISP / network admin control actions."""

    __tablename__ = "admin_audit_logs"

    id: Optional[int] = Field(default=None, primary_key=True)
    actor: str = Field(default="admin")
    action: str = Field(index=True)
    target_ip: str = Field(default="--")
    target_mac: str = Field(default="--")
    driver_used: str = Field(default="MIKROTIK_REST")
    enforcement_mode: str = Field(default="LIVE")  # "LIVE" | "LOCAL_HOST_ONLY" | "FAILED" | "CONFIG"
    success: bool = Field(default=True)
    command_preview: str = Field(default="")
    details: str = Field(default="")
    created_at: datetime = Field(default_factory=utc_now)
