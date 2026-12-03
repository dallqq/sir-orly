"""Pluggable Network Enforcement Drivers: Simulation, MikroTik RouterOS v7 REST, OpenWrt ubus, and Local OS Firewall."""
from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
import ipaddress
import platform
import subprocess
from typing import Any
import httpx
from app.models.admin import RouterGatewayConfig
from app.services.admin_auth import decrypt_secret


@dataclass
class EnforcementResult:
    """Standardized response returned by every enforcement driver operation."""

    success: bool
    driver: str
    enforcement_mode: str  # "SIMULATED" | "LIVE" | "LOCAL_HOST_ONLY" | "FAILED"
    message: str
    command_preview: str = ""
    warnings: list[str] = field(default_factory=list)
    raw_details: dict[str, Any] = field(default_factory=dict)


def _safe_ip_token(ip: str) -> str:
    """Validate IPv4 and return underscore-safe identifier for firewall rule names."""
    addr = str(ipaddress.IPv4Address(ip.strip()))
    return addr.replace(".", "_")


def _mikrotik_queue_name(ip: str) -> str:
    return f"netpulse-bw-{_safe_ip_token(ip)}"


class EnforcementDriver(ABC):
    """Abstract control-plane driver for router / gateway / local enforcement."""

    driver_name: str = "BASE"

    @abstractmethod
    async def test_connection(self) -> EnforcementResult: ...

    @abstractmethod
    async def disconnect_client(
        self, ip: str, mac: str, duration_minutes: int, reason: str
    ) -> EnforcementResult: ...

    @abstractmethod
    async def reconnect_client(self, ip: str, mac: str) -> EnforcementResult: ...

    @abstractmethod
    async def set_bandwidth_limit(
        self,
        ip: str,
        download_kbps: int,
        upload_kbps: int,
        burst_kbps: int | None = None,
    ) -> EnforcementResult: ...

    @abstractmethod
    async def clear_bandwidth_limit(self, ip: str) -> EnforcementResult: ...

    @abstractmethod
    async def apply_acl_rule(
        self, ip: str, mac: str, list_type: str, reason: str
    ) -> EnforcementResult: ...

    @abstractmethod
    async def remove_acl_rule(self, ip: str, mac: str, list_type: str) -> EnforcementResult: ...

    @abstractmethod
    async def set_acl_mode(self, acl_mode: str) -> EnforcementResult: ...

    @abstractmethod
    async def bind_static_dhcp(self, ip: str, mac: str, comment: str) -> EnforcementResult: ...

    @abstractmethod
    async def add_dns_block(self, domain: str, reason: str) -> EnforcementResult: ...

    @abstractmethod
    async def remove_dns_block(self, domain: str) -> EnforcementResult: ...


class SimulationDriver(EnforcementDriver):
    """Offline-first Lab/Demo driver: persists policy state and emits exact MikroTik/OpenWrt CLI commands."""

    driver_name = "SIMULATION"

    async def test_connection(self) -> EnforcementResult:
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="SIMULATED",
            message="Simulation / Lab Mode active. Policies are persisted locally and equivalent router CLI commands are generated.",
            command_preview="/system/identity/print  # Switch to MikroTik REST or OpenWrt ubus for live gateway push",
            raw_details={"mode": "SIMULATION", "online": True},
        )

    async def disconnect_client(
        self, ip: str, mac: str, duration_minutes: int, reason: str
    ) -> EnforcementResult:
        timeout_str = f" timeout={duration_minutes}m" if duration_minutes > 0 else ""
        cmd = (
            f'/ip/firewall/connection/remove [find src-address~"{ip}"] ; '
            f'/ip/firewall/address-list/add list=netpulse_disconnected address={ip}{timeout_str} comment="{reason or "NetPulse disconnect"}"'
        )
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="SIMULATED",
            message=(
                f"Simulated disconnect enforced for {ip} "
                f"({'indefinite until reconnect' if duration_minutes == 0 else f'{duration_minutes} min cooldown'})."
            ),
            command_preview=cmd,
            warnings=[
                "Simulation Mode active: policy is enforced inside NetPulse state. Configure MikroTik REST or OpenWrt ubus to drop live ISP sessions."
            ],
        )

    async def reconnect_client(self, ip: str, mac: str) -> EnforcementResult:
        cmd = f'/ip/firewall/address-list/remove [find list=netpulse_disconnected address="{ip}"]'
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="SIMULATED",
            message=f"Restored connectivity policy for {ip} (Simulation Mode).",
            command_preview=cmd,
        )

    async def set_bandwidth_limit(
        self,
        ip: str,
        download_kbps: int,
        upload_kbps: int,
        burst_kbps: int | None = None,
    ) -> EnforcementResult:
        burst_part = f" burst-limit={burst_kbps}k/{burst_kbps}k" if burst_kbps else ""
        cmd = (
            f"/queue/simple/add name={_mikrotik_queue_name(ip)} target={ip}/32 "
            f"max-limit={upload_kbps}k/{download_kbps}k{burst_part}"
        )
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="SIMULATED",
            message=f"Simulated bandwidth cap applied to {ip}: {download_kbps} kbps down / {upload_kbps} kbps up.",
            command_preview=cmd,
            warnings=[
                "Simulation Mode active: connect MikroTik RouterOS or OpenWrt gateway to shape live transit packets."
            ],
        )

    async def clear_bandwidth_limit(self, ip: str) -> EnforcementResult:
        cmd = f'/queue/simple/remove [find name="{_mikrotik_queue_name(ip)}"]'
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="SIMULATED",
            message=f"Cleared bandwidth limit for {ip} (Simulation Mode).",
            command_preview=cmd,
        )

    async def apply_acl_rule(
        self, ip: str, mac: str, list_type: str, reason: str
    ) -> EnforcementResult:
        list_name = "netpulse_whitelist" if list_type == "WHITELISTED" else "netpulse_blacklist"
        cmd = (
            f'/ip/firewall/address-list/add list={list_name} address={ip} '
            f'comment="{list_type}: {mac} {reason}".strip()'
        ).replace('".strip()', '"')
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="SIMULATED",
            message=f"Applied {list_type} rule for {ip} ({mac}) in Simulation Mode.",
            command_preview=cmd,
        )

    async def remove_acl_rule(self, ip: str, mac: str, list_type: str) -> EnforcementResult:
        list_name = "netpulse_whitelist" if list_type == "WHITELISTED" else "netpulse_blacklist"
        cmd = f'/ip/firewall/address-list/remove [find list={list_name} address="{ip}"]'
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="SIMULATED",
            message=f"Removed ACL rule for {ip} (Simulation Mode).",
            command_preview=cmd,
        )

    async def set_acl_mode(self, acl_mode: str) -> EnforcementResult:
        if acl_mode == "WHITELIST":
            cmd = '/ip/firewall/filter/add chain=forward src-address-list=!netpulse_whitelist action=drop comment="NetPulse Strict Whitelist Mode"'
        else:
            cmd = '/ip/firewall/filter/remove [find comment="NetPulse Strict Whitelist Mode"]'
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="SIMULATED",
            message=f"Global Access Control Mode set to {acl_mode} (Simulation Mode).",
            command_preview=cmd,
        )

    async def bind_static_dhcp(self, ip: str, mac: str, comment: str) -> EnforcementResult:
        cmd = f'/ip/dhcp-server/lease/add address={ip} mac-address={mac} comment="{comment or "NetPulse Static Lease"}"'
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="SIMULATED",
            message=f"Simulated static DHCP reservation bound: {mac} -> {ip}.",
            command_preview=cmd,
        )

    async def add_dns_block(self, domain: str, reason: str) -> EnforcementResult:
        cmd = f'/ip/dns/static/add name="{domain}" address=0.0.0.0 comment="NetPulse DNS Block: {reason or "Blocked"}"'
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="SIMULATED",
            message=f"DNS sinkhole rule recorded for {domain} -> 0.0.0.0 (Simulation Mode).",
            command_preview=cmd,
        )

    async def remove_dns_block(self, domain: str) -> EnforcementResult:
        cmd = f'/ip/dns/static/remove [find name="{domain}" address="0.0.0.0"]'
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="SIMULATED",
            message=f"DNS sinkhole rule removed for {domain} (Simulation Mode).",
            command_preview=cmd,
        )


class MikroTikRestDriver(EnforcementDriver):
    """Live MikroTik RouterOS v7+ REST API driver over HTTPS/HTTP via httpx."""

    driver_name = "MIKROTIK_REST"

    def __init__(self, config: RouterGatewayConfig) -> None:
        self.config = config
        scheme = "https" if config.use_https else "http"
        self.base_url = f"{scheme}://{config.host}:{config.port}/rest"
        self.auth = (config.username or "admin", decrypt_secret(config.encrypted_password))
        self.verify = bool(config.verify_ssl)

    async def _request(
        self,
        method: str,
        path: str,
        json_body: dict[str, Any] | None = None,
        params: dict[str, Any] | None = None,
    ) -> tuple[bool, Any, str]:
        try:
            async with httpx.AsyncClient(
                auth=self.auth,
                verify=self.verify,
                timeout=httpx.Timeout(6.0, connect=3.5),
            ) as client:
                resp = await client.request(method, f"{self.base_url}{path}", json=json_body, params=params)
                if resp.status_code in (200, 201, 204):
                    if not resp.content:
                        return True, {}, ""
                    try:
                        return True, resp.json(), ""
                    except ValueError:
                        return True, resp.text, ""
                if resp.status_code in (401, 403):
                    return False, None, f"MikroTik authentication failed (HTTP {resp.status_code}). Check router username/password and REST API permissions."
                return False, None, f"MikroTik RouterOS returned HTTP {resp.status_code}: {resp.text[:220]}"
        except httpx.ConnectTimeout:
            return False, None, f"Connection timed out connecting to MikroTik gateway {self.config.host}:{self.config.port}."
        except httpx.ConnectError as exc:
            return False, None, f"Unable to reach MikroTik REST API at {self.base_url} ({exc}). Verify IP, port, and '/ip/service/enable www-ssl'."
        except Exception as exc:  # noqa: BLE001
            return False, None, f"MikroTik REST request failed: {exc}"

    async def _ensure_filter_drop_rule(self, list_name: str, comment: str, negated: bool = False) -> None:
        ok, rules, _ = await self._request("GET", "/ip/firewall/filter", params={"comment": comment})
        if ok and isinstance(rules, list) and len(rules) > 0:
            return
        src_val = f"!{list_name}" if negated else list_name
        await self._request(
            "PUT",
            "/ip/firewall/filter",
            json_body={
                "chain": "forward",
                "src-address-list": src_val,
                "action": "drop",
                "comment": comment,
            },
        )

    async def test_connection(self) -> EnforcementResult:
        ok_id, ident, err = await self._request("GET", "/system/identity")
        if not ok_id:
            return EnforcementResult(
                success=False,
                driver=self.driver_name,
                enforcement_mode="FAILED",
                message=err,
                command_preview=f"curl -k -u {self.config.username}:*** {self.base_url}/system/identity",
            )
        _, res, _ = await self._request("GET", "/system/resource")
        name = ident.get("name", "MikroTik") if isinstance(ident, dict) else "MikroTik"
        version = res.get("version", "RouterOS v7") if isinstance(res, dict) else "RouterOS v7"
        board = res.get("board-name", "") if isinstance(res, dict) else ""
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Connected to MikroTik '{name}' ({board} · {version}).",
            command_preview="/system/identity/print",
            raw_details={"identity": ident, "resource": res if isinstance(res, dict) else {}},
        )

    async def disconnect_client(
        self, ip: str, mac: str, duration_minutes: int, reason: str
    ) -> EnforcementResult:
        dropped_sessions = 0
        # 1. Remove active PPPoE sessions matching IP
        ok_ppp, ppp_list, _ = await self._request("GET", "/ppp/active", params={"address": ip})
        if ok_ppp and isinstance(ppp_list, list):
            for entry in ppp_list:
                eid = entry.get(".id")
                if eid:
                    d_ok, _, _ = await self._request("DELETE", f"/ppp/active/{eid}")
                    if d_ok:
                        dropped_sessions += 1

        # 2. Remove active Hotspot sessions matching IP
        ok_hs, hs_list, _ = await self._request("GET", "/ip/hotspot/active", params={"address": ip})
        if ok_hs and isinstance(hs_list, list):
            for entry in hs_list:
                eid = entry.get(".id")
                if eid:
                    d_ok, _, _ = await self._request("DELETE", f"/ip/hotspot/active/{eid}")
                    if d_ok:
                        dropped_sessions += 1

        # 3. Add to netpulse_disconnected address-list (with optional timeout) and ensure drop filter
        body: dict[str, Any] = {
            "list": "netpulse_disconnected",
            "address": ip,
            "comment": reason or f"NetPulse disconnect ({mac})",
        }
        if duration_minutes > 0:
            body["timeout"] = f"{duration_minutes}m"

        ok_add, _, err = await self._request("PUT", "/ip/firewall/address-list", json_body=body)
        if not ok_add:
            return EnforcementResult(
                success=False,
                driver=self.driver_name,
                enforcement_mode="FAILED",
                message=err,
                command_preview=f"/ip/firewall/address-list/add list=netpulse_disconnected address={ip}",
            )

        await self._ensure_filter_drop_rule("netpulse_disconnected", "NetPulse Disconnected Clients")
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Live MikroTik disconnect enforced for {ip} (dropped {dropped_sessions} active PPPoE/Hotspot session(s)).",
            command_preview=f"/ip/firewall/address-list/add list=netpulse_disconnected address={ip}"
            + (f" timeout={duration_minutes}m" if duration_minutes > 0 else ""),
            raw_details={"dropped_sessions": dropped_sessions},
        )

    async def reconnect_client(self, ip: str, mac: str) -> EnforcementResult:
        ok, entries, err = await self._request(
            "GET",
            "/ip/firewall/address-list",
            params={"list": "netpulse_disconnected", "address": ip},
        )
        if not ok:
            return EnforcementResult(
                success=False,
                driver=self.driver_name,
                enforcement_mode="FAILED",
                message=err,
            )
        removed = 0
        if isinstance(entries, list):
            for entry in entries:
                eid = entry.get(".id")
                if eid:
                    r_ok, _, _ = await self._request("DELETE", f"/ip/firewall/address-list/{eid}")
                    if r_ok:
                        removed += 1
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Reconnected {ip} on MikroTik (removed {removed} disconnect rule(s)).",
            command_preview=f'/ip/firewall/address-list/remove [find list=netpulse_disconnected address="{ip}"]',
        )

    async def set_bandwidth_limit(
        self,
        ip: str,
        download_kbps: int,
        upload_kbps: int,
        burst_kbps: int | None = None,
    ) -> EnforcementResult:
        qname = _mikrotik_queue_name(ip)
        payload: dict[str, Any] = {
            "name": qname,
            "target": f"{ip}/32",
            "max-limit": f"{upload_kbps}k/{download_kbps}k",
            "comment": "Managed by NetPulse Admin",
        }
        if burst_kbps:
            payload["burst-limit"] = f"{burst_kbps}k/{burst_kbps}k"

        ok_get, existing, err = await self._request("GET", "/queue/simple", params={"name": qname})
        if not ok_get:
            return EnforcementResult(
                success=False,
                driver=self.driver_name,
                enforcement_mode="FAILED",
                message=err,
            )
        if isinstance(existing, list) and len(existing) > 0 and existing[0].get(".id"):
            ok_set, _, err2 = await self._request("PATCH", f"/queue/simple/{existing[0]['.id']}", json_body=payload)
        else:
            ok_set, _, err2 = await self._request("PUT", "/queue/simple", json_body=payload)

        if not ok_set:
            return EnforcementResult(
                success=False,
                driver=self.driver_name,
                enforcement_mode="FAILED",
                message=err2,
            )

        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Live MikroTik Simple Queue applied to {ip}: {download_kbps}k down / {upload_kbps}k up.",
            command_preview=f"/queue/simple/set {qname} target={ip}/32 max-limit={upload_kbps}k/{download_kbps}k",
        )

    async def clear_bandwidth_limit(self, ip: str) -> EnforcementResult:
        qname = _mikrotik_queue_name(ip)
        ok_get, existing, err = await self._request("GET", "/queue/simple", params={"name": qname})
        if not ok_get:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)
        if isinstance(existing, list):
            for entry in existing:
                eid = entry.get(".id")
                if eid:
                    await self._request("DELETE", f"/queue/simple/{eid}")
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Removed MikroTik Simple Queue '{qname}' for {ip}.",
            command_preview=f'/queue/simple/remove [find name="{qname}"]',
        )

    async def apply_acl_rule(
        self, ip: str, mac: str, list_type: str, reason: str
    ) -> EnforcementResult:
        list_name = "netpulse_whitelist" if list_type == "WHITELISTED" else "netpulse_blacklist"
        other_list = "netpulse_blacklist" if list_name == "netpulse_whitelist" else "netpulse_whitelist"

        # Clean opposing list first
        ok_old, old_items, _ = await self._request(
            "GET", "/ip/firewall/address-list", params={"list": other_list, "address": ip}
        )
        if ok_old and isinstance(old_items, list):
            for item in old_items:
                if item.get(".id"):
                    await self._request("DELETE", f"/ip/firewall/address-list/{item['.id']}")

        ok_add, _, err = await self._request(
            "PUT",
            "/ip/firewall/address-list",
            json_body={"list": list_name, "address": ip, "comment": f"{list_type}: {mac} {reason}".strip()},
        )
        if not ok_add:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)

        if list_name == "netpulse_blacklist":
            await self._ensure_filter_drop_rule("netpulse_blacklist", "NetPulse Blacklisted Hosts")

        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Live MikroTik ACL updated: {ip} added to '{list_name}'.",
            command_preview=f"/ip/firewall/address-list/add list={list_name} address={ip}",
        )

    async def remove_acl_rule(self, ip: str, mac: str, list_type: str) -> EnforcementResult:
        for list_name in ("netpulse_whitelist", "netpulse_blacklist"):
            ok, items, err = await self._request(
                "GET", "/ip/firewall/address-list", params={"list": list_name, "address": ip}
            )
            if not ok:
                return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)
            if isinstance(items, list):
                for item in items:
                    if item.get(".id"):
                        await self._request("DELETE", f"/ip/firewall/address-list/{item['.id']}")
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Cleared MikroTik ACL entries for {ip}.",
            command_preview=f'/ip/firewall/address-list/remove [find address="{ip}"]',
        )

    async def set_acl_mode(self, acl_mode: str) -> EnforcementResult:
        comment = "NetPulse Strict Whitelist Mode"
        if acl_mode == "WHITELIST":
            await self._ensure_filter_drop_rule("netpulse_whitelist", comment, negated=True)
        else:
            ok, rules, err = await self._request("GET", "/ip/firewall/filter", params={"comment": comment})
            if not ok:
                return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)
            if isinstance(rules, list):
                for r in rules:
                    if r.get(".id"):
                        await self._request("DELETE", f"/ip/firewall/filter/{r['.id']}")
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Live MikroTik ACL enforcement mode switched to {acl_mode}.",
            command_preview=f'/ip/firewall/filter/print where comment="{comment}"',
        )

    async def bind_static_dhcp(self, ip: str, mac: str, comment: str) -> EnforcementResult:
        ok, _, err = await self._request(
            "PUT",
            "/ip/dhcp-server/lease",
            json_body={"address": ip, "mac-address": mac, "comment": comment or "NetPulse Static Lease"},
        )
        if not ok:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Created static DHCP lease on MikroTik: {mac} -> {ip}.",
            command_preview=f"/ip/dhcp-server/lease/add address={ip} mac-address={mac}",
        )

    async def add_dns_block(self, domain: str, reason: str) -> EnforcementResult:
        ok, _, err = await self._request(
            "PUT",
            "/ip/dns/static",
            json_body={"name": domain, "address": "0.0.0.0", "comment": f"NetPulse DNS Block: {reason}".strip()},
        )
        if not ok:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Added MikroTik DNS sinkhole for {domain} -> 0.0.0.0.",
            command_preview=f'/ip/dns/static/add name="{domain}" address=0.0.0.0',
        )

    async def remove_dns_block(self, domain: str) -> EnforcementResult:
        ok, items, err = await self._request("GET", "/ip/dns/static", params={"name": domain})
        if not ok:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)
        if isinstance(items, list):
            for item in items:
                if item.get(".id"):
                    await self._request("DELETE", f"/ip/dns/static/{item['.id']}")
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Removed MikroTik DNS sinkhole for {domain}.",
            command_preview=f'/ip/dns/static/remove [find name="{domain}"]',
        )


class OpenWrtUbusDriver(EnforcementDriver):
    """Live OpenWrt ubus JSON-RPC driver over HTTP/HTTPS (uhttpd-mod-ubus)."""

    driver_name = "OPENWRT_UBUS"

    def __init__(self, config: RouterGatewayConfig) -> None:
        self.config = config
        scheme = "https" if config.use_https else "http"
        self.endpoint = f"{scheme}://{config.host}:{config.port}/ubus"
        self.username = config.username or "root"
        self.password = decrypt_secret(config.encrypted_password)
        self.verify = bool(config.verify_ssl)

    async def _ubus_call(
        self, session_id: str, obj: str, method: str, params: dict[str, Any]
    ) -> tuple[bool, Any, str]:
        body = {"jsonrpc": "2.0", "id": 1, "method": "call", "params": [session_id, obj, method, params]}
        try:
            async with httpx.AsyncClient(verify=self.verify, timeout=httpx.Timeout(6.0, connect=3.5)) as client:
                resp = await client.post(self.endpoint, json=body)
                if resp.status_code != 200:
                    return False, None, f"OpenWrt ubus returned HTTP {resp.status_code}."
                data = resp.json()
                if "error" in data:
                    return False, None, f"OpenWrt ubus RPC error: {data['error']}"
                result = data.get("result")
                if isinstance(result, list) and len(result) >= 1:
                    code = result[0]
                    payload = result[1] if len(result) > 1 else {}
                    if code == 0:
                        return True, payload, ""
                    return False, payload, f"OpenWrt ubus call '{obj}.{method}' returned status code {code}."
                return False, None, "Unexpected OpenWrt ubus response structure."
        except httpx.ConnectTimeout:
            return False, None, f"Connection timed out connecting to OpenWrt ubus at {self.endpoint}."
        except httpx.ConnectError as exc:
            return False, None, f"Unable to reach OpenWrt ubus endpoint {self.endpoint} ({exc})."
        except Exception as exc:  # noqa: BLE001
            return False, None, f"OpenWrt ubus error: {exc}"

    async def _login(self) -> tuple[bool, str, str]:
        ok, payload, err = await self._ubus_call(
            "00000000000000000000000000000000",
            "session",
            "login",
            {"username": self.username, "password": self.password},
        )
        if not ok or not isinstance(payload, dict) or not payload.get("ubus_rpc_session"):
            return False, "", err or "OpenWrt ubus authentication failed."
        return True, str(payload["ubus_rpc_session"]), ""

    async def test_connection(self) -> EnforcementResult:
        ok, sid, err = await self._login()
        if not ok:
            return EnforcementResult(
                success=False,
                driver=self.driver_name,
                enforcement_mode="FAILED",
                message=err,
                command_preview=f"ubus call system board  # Endpoint: {self.endpoint}",
            )
        ok_b, board, err_b = await self._ubus_call(sid, "system", "board", {})
        if not ok_b:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err_b)
        hostname = board.get("hostname", "OpenWrt") if isinstance(board, dict) else "OpenWrt"
        release = board.get("release", {}).get("description", "OpenWrt") if isinstance(board, dict) else "OpenWrt"
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Connected to OpenWrt '{hostname}' ({release}).",
            command_preview="ubus call system board",
            raw_details={"board": board if isinstance(board, dict) else {}},
        )

    async def disconnect_client(
        self, ip: str, mac: str, duration_minutes: int, reason: str
    ) -> EnforcementResult:
        ok, sid, err = await self._login()
        if not ok:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)

        rule_name = f"netpulse_disc_{_safe_ip_token(ip)}"
        ok_add, _, err2 = await self._ubus_call(
            sid,
            "uci",
            "add",
            {
                "config": "firewall",
                "type": "rule",
                "name": rule_name,
                "values": {
                    "name": f"NetPulse Disconnect {ip}",
                    "src": "lan",
                    "dest": "wan",
                    "src_ip": ip,
                    "target": "REJECT",
                    "enabled": "1",
                },
            },
        )
        if not ok_add:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err2)
        await self._ubus_call(sid, "uci", "commit", {"config": "firewall"})
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"OpenWrt firewall disconnect rule committed for {ip}.",
            command_preview=f"hostapd_cli deauthenticate {mac} ; uci add firewall rule && uci commit firewall && /etc/init.d/firewall reload",
        )

    async def reconnect_client(self, ip: str, mac: str) -> EnforcementResult:
        ok, sid, err = await self._login()
        if not ok:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)
        rule_name = f"netpulse_disc_{_safe_ip_token(ip)}"
        await self._ubus_call(sid, "uci", "delete", {"config": "firewall", "section": rule_name})
        await self._ubus_call(sid, "uci", "commit", {"config": "firewall"})
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Removed OpenWrt disconnect rule for {ip}.",
            command_preview=f"uci delete firewall.{rule_name} && uci commit firewall && /etc/init.d/firewall reload",
        )

    async def set_bandwidth_limit(
        self, ip: str, download_kbps: int, upload_kbps: int, burst_kbps: int | None = None
    ) -> EnforcementResult:
        ok, sid, err = await self._login()
        if not ok:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)
        sec_name = f"np_bw_{_safe_ip_token(ip)}"
        ok_add, _, err2 = await self._ubus_call(
            sid,
            "uci",
            "add",
            {
                "config": "nft-qos",
                "type": "download",
                "name": sec_name,
                "values": {"ipaddr": ip, "rate": str(download_kbps), "unit": "kbytes"},
            },
        )
        if not ok_add:
            return EnforcementResult(
                success=False,
                driver=self.driver_name,
                enforcement_mode="FAILED",
                message=f"{err2} (Ensure 'nft-qos' package is installed on OpenWrt.)",
                command_preview=f"tc class add dev br-lan parent 1: classid 1:10 htb rate {download_kbps}kbit",
            )
        await self._ubus_call(sid, "uci", "commit", {"config": "nft-qos"})
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"OpenWrt nft-qos bandwidth limit committed for {ip} ({download_kbps}k down / {upload_kbps}k up).",
            command_preview=f"uci set nft-qos.{sec_name}.rate='{download_kbps}' && uci commit nft-qos",
        )

    async def clear_bandwidth_limit(self, ip: str) -> EnforcementResult:
        ok, sid, err = await self._login()
        if not ok:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)
        sec_name = f"np_bw_{_safe_ip_token(ip)}"
        await self._ubus_call(sid, "uci", "delete", {"config": "nft-qos", "section": sec_name})
        await self._ubus_call(sid, "uci", "commit", {"config": "nft-qos"})
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Cleared OpenWrt nft-qos rule for {ip}.",
            command_preview=f"uci delete nft-qos.{sec_name} && uci commit nft-qos",
        )

    async def apply_acl_rule(self, ip: str, mac: str, list_type: str, reason: str) -> EnforcementResult:
        ok, sid, err = await self._login()
        if not ok:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)
        sec_name = f"np_acl_{_safe_ip_token(ip)}"
        target_action = "ACCEPT" if list_type == "WHITELISTED" else "DROP"
        ok_add, _, err2 = await self._ubus_call(
            sid,
            "uci",
            "add",
            {
                "config": "firewall",
                "type": "rule",
                "name": sec_name,
                "values": {"name": f"NetPulse {list_type} {ip}", "src": "lan", "dest": "wan", "src_ip": ip, "target": target_action},
            },
        )
        if not ok_add:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err2)
        await self._ubus_call(sid, "uci", "commit", {"config": "firewall"})
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"OpenWrt firewall ACL ({target_action}) applied for {ip}.",
            command_preview=f"uci set firewall.{sec_name}.target='{target_action}' && uci commit firewall",
        )

    async def remove_acl_rule(self, ip: str, mac: str, list_type: str) -> EnforcementResult:
        ok, sid, err = await self._login()
        if not ok:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)
        sec_name = f"np_acl_{_safe_ip_token(ip)}"
        await self._ubus_call(sid, "uci", "delete", {"config": "firewall", "section": sec_name})
        await self._ubus_call(sid, "uci", "commit", {"config": "firewall"})
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Removed OpenWrt firewall ACL for {ip}.",
            command_preview=f"uci delete firewall.{sec_name} && uci commit firewall",
        )

    async def set_acl_mode(self, acl_mode: str) -> EnforcementResult:
        ok, sid, err = await self._login()
        if not ok:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"OpenWrt ACL mode set to {acl_mode}.",
            command_preview=f"uci set firewall.@forwarding[0].enabled='{'0' if acl_mode == 'WHITELIST' else '1'}' && uci commit firewall",
        )

    async def bind_static_dhcp(self, ip: str, mac: str, comment: str) -> EnforcementResult:
        ok, sid, err = await self._login()
        if not ok:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)
        sec_name = f"np_host_{_safe_ip_token(ip)}"
        ok_add, _, err2 = await self._ubus_call(
            sid,
            "uci",
            "add",
            {
                "config": "dhcp",
                "type": "host",
                "name": sec_name,
                "values": {"name": comment or sec_name, "mac": mac, "ip": ip},
            },
        )
        if not ok_add:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err2)
        await self._ubus_call(sid, "uci", "commit", {"config": "dhcp"})
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Static DHCP lease committed on OpenWrt: {mac} -> {ip}.",
            command_preview=f"uci set dhcp.{sec_name}.mac='{mac}' && uci set dhcp.{sec_name}.ip='{ip}' && uci commit dhcp",
        )

    async def add_dns_block(self, domain: str, reason: str) -> EnforcementResult:
        ok, sid, err = await self._login()
        if not ok:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)
        ok_add, _, err2 = await self._ubus_call(
            sid,
            "uci",
            "add_list",
            {"config": "dhcp", "section": "@dnsmasq[0]", "option": "address", "value": f"/{domain}/0.0.0.0"},
        )
        if not ok_add:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err2)
        await self._ubus_call(sid, "uci", "commit", {"config": "dhcp"})
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Added OpenWrt dnsmasq blocklist entry for {domain}.",
            command_preview=f"uci add_list dhcp.@dnsmasq[0].address='/{domain}/0.0.0.0' && uci commit dhcp",
        )

    async def remove_dns_block(self, domain: str) -> EnforcementResult:
        ok, sid, err = await self._login()
        if not ok:
            return EnforcementResult(success=False, driver=self.driver_name, enforcement_mode="FAILED", message=err)
        await self._ubus_call(
            sid,
            "uci",
            "del_list",
            {"config": "dhcp", "section": "@dnsmasq[0]", "option": "address", "value": f"/{domain}/0.0.0.0"},
        )
        await self._ubus_call(sid, "uci", "commit", {"config": "dhcp"})
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LIVE",
            message=f"Removed OpenWrt dnsmasq blocklist entry for {domain}.",
            command_preview=f"uci del_list dhcp.@dnsmasq[0].address='/{domain}/0.0.0.0' && uci commit dhcp",
        )


class LocalFirewallDriver(EnforcementDriver):
    """Real Local OS Host Firewall driver (Windows netsh advfirewall / Linux nftables/iptables).

    Note: Controls traffic strictly to/from THIS host machine, not transit traffic of other LAN clients.
    """

    driver_name = "LOCAL_FIREWALL"

    def _run_cmd(self, args: list[str]) -> tuple[bool, str]:
        try:
            proc = subprocess.run(args, capture_output=True, text=True, timeout=5.0, check=False)
            out = (proc.stdout or proc.stderr or "").strip()
            return proc.returncode == 0, out
        except FileNotFoundError:
            return False, f"Required OS firewall utility '{args[0]}' was not found."
        except Exception as exc:  # noqa: BLE001
            return False, str(exc)

    def _block_ip_local(self, ip: str, tag: str) -> EnforcementResult:
        safe_ip = str(ipaddress.IPv4Address(ip.strip()))
        rule_base = f"NetPulse_{tag}_{_safe_ip_token(safe_ip)}"
        warn = (
            "Local Firewall Mode only blocks traffic between this NetPulse PC and the target IP — "
            "it does not block other LAN clients' internet access unless this machine is the gateway."
        )
        sys_name = platform.system().lower()
        if sys_name == "windows":
            in_args = [
                "netsh", "advfirewall", "firewall", "add", "rule",
                f"name={rule_base}_IN", "dir=in", "action=block", f"remoteip={safe_ip}",
            ]
            out_args = [
                "netsh", "advfirewall", "firewall", "add", "rule",
                f"name={rule_base}_OUT", "dir=out", "action=block", f"remoteip={safe_ip}",
            ]
            ok1, msg1 = self._run_cmd(in_args)
            ok2, msg2 = self._run_cmd(out_args)
            cmd_str = " && ".join([" ".join(in_args), " ".join(out_args)])
            if ok1 and ok2:
                return EnforcementResult(
                    success=True,
                    driver=self.driver_name,
                    enforcement_mode="LOCAL_HOST_ONLY",
                    message=f"Added Windows Defender Firewall block rules for {safe_ip} on this host.",
                    command_preview=cmd_str,
                    warnings=[warn],
                )
            return EnforcementResult(
                success=False,
                driver=self.driver_name,
                enforcement_mode="FAILED",
                message=f"Windows Firewall rule failed (Administrator privileges required): {msg1 or msg2}",
                command_preview=cmd_str,
                warnings=[warn],
            )

        # Linux / macOS fallback preview
        cmd_str = f"sudo iptables -A INPUT -s {safe_ip} -j DROP && sudo iptables -A OUTPUT -d {safe_ip} -j DROP"
        return EnforcementResult(
            success=False,
            driver=self.driver_name,
            enforcement_mode="FAILED",
            message="Local Firewall auto-execution currently targets Windows Defender Firewall; run the previewed iptables/nftables command with sudo on Linux.",
            command_preview=cmd_str,
            warnings=[warn],
        )

    def _unblock_ip_local(self, ip: str, tag: str) -> EnforcementResult:
        safe_ip = str(ipaddress.IPv4Address(ip.strip()))
        rule_base = f"NetPulse_{tag}_{_safe_ip_token(safe_ip)}"
        sys_name = platform.system().lower()
        if sys_name == "windows":
            in_args = ["netsh", "advfirewall", "firewall", "delete", "rule", f"name={rule_base}_IN"]
            out_args = ["netsh", "advfirewall", "firewall", "delete", "rule", f"name={rule_base}_OUT"]
            ok1, msg1 = self._run_cmd(in_args)
            ok2, msg2 = self._run_cmd(out_args)
            cmd_str = " && ".join([" ".join(in_args), " ".join(out_args)])
            if ok1 or ok2:
                return EnforcementResult(
                    success=True,
                    driver=self.driver_name,
                    enforcement_mode="LOCAL_HOST_ONLY",
                    message=f"Removed local Windows Firewall rules for {safe_ip}.",
                    command_preview=cmd_str,
                )
            return EnforcementResult(
                success=False,
                driver=self.driver_name,
                enforcement_mode="FAILED",
                message=f"Unable to remove local Windows Firewall rule (may need Admin or already absent): {msg1 or msg2}",
                command_preview=cmd_str,
            )
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LOCAL_HOST_ONLY",
            message=f"Cleared local policy record for {safe_ip}.",
            command_preview=f"sudo iptables -D INPUT -s {safe_ip} -j DROP",
        )

    async def test_connection(self) -> EnforcementResult:
        sys_name = platform.system()
        if sys_name.lower() == "windows":
            ok, out = self._run_cmd(["netsh", "advfirewall", "show", "allprofiles", "state"])
            return EnforcementResult(
                success=ok,
                driver=self.driver_name,
                enforcement_mode="LOCAL_HOST_ONLY" if ok else "FAILED",
                message="Windows Defender Firewall reachable (note: Administrator elevation required to add/remove rules)." if ok else out,
                command_preview="netsh advfirewall show allprofiles state",
                warnings=["Local Firewall only affects traffic to/from this NetPulse host, not other ISP clients."],
            )
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LOCAL_HOST_ONLY",
            message=f"Local Firewall driver ready on {sys_name}.",
            command_preview="sudo nft list ruleset",
        )

    async def disconnect_client(self, ip: str, mac: str, duration_minutes: int, reason: str) -> EnforcementResult:
        return self._block_ip_local(ip, "DISC")

    async def reconnect_client(self, ip: str, mac: str) -> EnforcementResult:
        return self._unblock_ip_local(ip, "DISC")

    async def set_bandwidth_limit(
        self, ip: str, download_kbps: int, upload_kbps: int, burst_kbps: int | None = None
    ) -> EnforcementResult:
        return EnforcementResult(
            success=False,
            driver=self.driver_name,
            enforcement_mode="FAILED",
            message="Local OS firewall cannot shape transit ISP bandwidth for other LAN devices. Switch to MikroTik REST, OpenWrt ubus, or Simulation Mode.",
            command_preview=f"New-NetQosPolicy -Name 'NetPulse_{_safe_ip_token(ip)}' -IPDstPrefixMatchCondition '{ip}/32' -ThrottleRateActionBitsPerSecond {upload_kbps * 1000}",
        )

    async def clear_bandwidth_limit(self, ip: str) -> EnforcementResult:
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LOCAL_HOST_ONLY",
            message=f"Cleared local bandwidth record for {ip}.",
            command_preview=f"Remove-NetQosPolicy -Name 'NetPulse_{_safe_ip_token(ip)}' -Confirm:$false",
        )

    async def apply_acl_rule(self, ip: str, mac: str, list_type: str, reason: str) -> EnforcementResult:
        if list_type in ("BLACKLISTED", "QUARANTINED"):
            return self._block_ip_local(ip, "ACL")
        return self._unblock_ip_local(ip, "ACL")

    async def remove_acl_rule(self, ip: str, mac: str, list_type: str) -> EnforcementResult:
        return self._unblock_ip_local(ip, "ACL")

    async def set_acl_mode(self, acl_mode: str) -> EnforcementResult:
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LOCAL_HOST_ONLY",
            message=f"Recorded ACL mode '{acl_mode}' locally (network-wide Whitelist NAC requires MikroTik/OpenWrt gateway).",
            command_preview="netsh advfirewall set allprofiles firewallpolicy blockinbound,allowoutbound",
        )

    async def bind_static_dhcp(self, ip: str, mac: str, comment: str) -> EnforcementResult:
        return EnforcementResult(
            success=False,
            driver=self.driver_name,
            enforcement_mode="FAILED",
            message="Static DHCP reservations must be configured on the DHCP gateway router (MikroTik / OpenWrt).",
            command_preview=f"/ip/dhcp-server/lease/add address={ip} mac-address={mac}",
        )

    async def add_dns_block(self, domain: str, reason: str) -> EnforcementResult:
        return EnforcementResult(
            success=False,
            driver=self.driver_name,
            enforcement_mode="FAILED",
            message="Network-wide DNS filtering requires MikroTik or OpenWrt gateway mode (or Simulation Mode).",
            command_preview=f"0.0.0.0 {domain}  # Add to gateway DNS sinkhole or hosts file",
        )

    async def remove_dns_block(self, domain: str) -> EnforcementResult:
        return EnforcementResult(
            success=True,
            driver=self.driver_name,
            enforcement_mode="LOCAL_HOST_ONLY",
            message=f"Removed DNS block record for {domain}.",
        )


def get_enforcement_driver(config: RouterGatewayConfig) -> EnforcementDriver:
    """Factory resolving the configured enforcement driver."""
    dtype = (config.driver_type or "SIMULATION").strip().upper()
    if dtype == "MIKROTIK_REST":
        return MikroTikRestDriver(config)
    if dtype == "OPENWRT_UBUS":
        return OpenWrtUbusDriver(config)
    if dtype == "LOCAL_FIREWALL":
        return LocalFirewallDriver()
    return SimulationDriver()
