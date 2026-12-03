"""Feature 1b: 3-Tier Active Network Discovery Engine (Scapy ARP + ICMP + TCP Probe + arp -a)."""
import asyncio
from datetime import datetime, timezone
import ipaddress
import platform
import re
import socket
import subprocess
import time
from typing import Any
from sqlmodel import Session, select
from app.models.device import DiscoveredDevice, ScanSession
from app.models.security import SecurityAlert
from app.models.telemetry import HostQoSStats, PortScanResult
from app.services.interface_detector import get_network_interfaces
from app.services.oui_lookup import lookup_mac_vendor, normalize_mac
from app.services.ping_engine import build_os_ping_args, parse_ping_rtt_ms
from app.services.ws_manager import ws_manager

QUICK_PROBE_PORTS = (80, 443, 135, 445, 22)


def harvest_os_arp_cache() -> dict[str, str]:
    """Parse OS `arp -a` cache table to map IPv4 -> normalized MAC address."""
    arp_map: dict[str, str] = {}
    try:
        proc = subprocess.run(
            ["arp", "-a"],
            capture_output=True,
            text=True,
            timeout=2.5,
            check=False,
        )
        pattern = re.compile(r"(\d+\.\d+\.\d+\.\d+)\s+([0-9a-fA-F]{2}[-:][0-9a-fA-F]{2}[-:][0-9a-fA-F]{2}[-:][0-9a-fA-F]{2}[-:][0-9a-fA-F]{2}[-:][0-9a-fA-F]{2})")
        for line in proc.stdout.splitlines():
            match = pattern.search(line)
            if match:
                ip_str, raw_mac = match.group(1), match.group(2)
                norm = normalize_mac(raw_mac)
                if norm != "FF:FF:FF:FF:FF:FF" and not ip_str.startswith("224.") and not ip_str.endswith(".255"):
                    arp_map[ip_str] = norm
    except Exception:  # noqa: BLE001
        pass
    return arp_map


def try_scapy_arp_sweep(cidr: str, timeout: float = 1.5) -> dict[str, tuple[str, float]]:
    """Tier 1: Attempt Layer 2 Scapy ARP broadcast sweep if Npcap/privileges are available."""
    results: dict[str, tuple[str, float]] = {}
    try:
        from scapy.all import ARP, Ether, srp  # type: ignore[import-untyped]

        t0 = time.perf_counter()
        ans, _ = srp(
            Ether(dst="ff:ff:ff:ff:ff:ff") / ARP(pdst=cidr),
            timeout=timeout,
            verbose=0,
        )
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        for _, rcv in ans:
            ip_addr = getattr(rcv, "psrc", None)
            mac_addr = getattr(rcv, "hwsrc", None)
            if ip_addr and mac_addr:
                results[str(ip_addr)] = (normalize_mac(str(mac_addr)), elapsed_ms)
    except Exception:  # noqa: BLE001
        pass
    return results


async def _probe_single_host_l3_l4(ip_str: str, sem: asyncio.Semaphore) -> dict[str, Any] | None:
    """Tier 2: Probe a single host via fast TCP connect or OS ping."""
    async with sem:
        # Step A: Fast TCP probe on common ports (catches ICMP-blocked Windows hosts)
        for port in (80, 443, 445, 135, 22):
            t0 = time.perf_counter()
            try:
                conn = asyncio.open_connection(ip_str, port)
                reader, writer = await asyncio.wait_for(conn, timeout=0.22)
                rtt = round((time.perf_counter() - t0) * 1000.0, 2)
                writer.close()
                try:
                    await writer.wait_closed()
                except Exception:  # noqa: BLE001
                    pass
                return {"ip": ip_str, "rtt_ms": rtt, "method": "TCP_L4", "open_port": port}
            except ConnectionRefusedError:
                # A TCP RST packet proves the host is online on the LAN!
                rtt = round((time.perf_counter() - t0) * 1000.0, 2)
                return {"ip": ip_str, "rtt_ms": rtt, "method": "TCP_L4", "open_port": None}
            except Exception:  # noqa: BLE001
                continue

        # Step B: Quick 1-packet OS ICMP ping (cross-platform flags & <1ms normalization)
        try:
            ping_args = build_os_ping_args(ip_str, packet_size=32, timeout_ms=280)
            proc = await asyncio.create_subprocess_exec(
                *ping_args,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            stdout_bytes, _ = await asyncio.wait_for(proc.communicate(), timeout=0.8)
            out = stdout_bytes.decode("utf-8", errors="ignore")
            if "ttl=" in out.lower():
                rtt = parse_ping_rtt_ms(out)
                return {"ip": ip_str, "rtt_ms": rtt, "method": "ICMP_L3", "open_port": None}
        except Exception:  # noqa: BLE001
            pass

        return None


async def resolve_hostname_async(ip_str: str, is_local: bool = False, is_gateway: bool = False) -> str:
    """Resolve reverse DNS hostname with a strict 0.8s timeout."""
    if is_local:
        return socket.gethostname()
    loop = asyncio.get_running_loop()
    try:
        res = await asyncio.wait_for(loop.run_in_executor(None, socket.gethostbyaddr, ip_str), timeout=0.8)
        if res and res[0]:
            return res[0]
    except Exception:  # noqa: BLE001
        pass
    if is_gateway:
        return f"Gateway-Router ({ip_str})"
    return f"Host-{ip_str.replace('.', '-')}"


def guess_os_from_context(vendor: str, is_gateway: bool, open_ports: str, is_local: bool) -> str:
    """Heuristic OS classification from real local platform, MAC vendor, gateway role, and open ports."""
    if is_local:
        sys_name = platform.system() or "Local Host"
        rel = platform.release()
        return f"{sys_name} {rel} (Local)".strip()
    if is_gateway or any(k in vendor for k in ("Cisco", "TP-Link", "Ubiquiti", "Netgear", "D-Link", "Huawei", "MikroTik")):
        return "Network Router / Embedded OS"
    if "Apple" in vendor:
        return "macOS / iOS (Darwin)"
    if "Raspberry" in vendor or "Espressif" in vendor:
        return "Embedded Linux / IoT Firmware"
    if "445" in open_ports or "135" in open_ports or "3389" in open_ports or "Intel" in vendor or "Dell" in vendor:
        return "Windows 10/11 / Windows Server"
    if "22" in open_ports:
        return "Linux / Unix Server"
    return "Standard TCP/IP Network Host"


async def run_subnet_discovery(
    session: Session,
    cidr: str | None = None,
    interface_name: str | None = None,
    scan_mode: str = "auto",
) -> dict[str, Any]:
    """Execute 3-tier live subnet host discovery (Scapy ARP + ICMP/TCP + OS ARP cache) and persist results."""
    started_at = datetime.now(timezone.utc)
    iface_data = get_network_interfaces(preferred_interface=interface_name)
    active_nic = iface_data["active_interface"]

    local_ip = active_nic["local_ip"]
    local_mac = active_nic["mac_address"]
    gateway_ip = active_nic["gateway_ip"]
    resolved_iface = active_nic["interface_name"]
    target_cidr = cidr or active_nic["subnet_cidr"]
    normalized_mode = scan_mode.strip().upper()
    if normalized_mode not in ("AUTO", "HYBRID", "ARP", "ICMP"):
        normalized_mode = "AUTO"

    await ws_manager.broadcast(
        "scan_progress",
        {
            "stage": "STARTED",
            "progress_pct": 10,
            "cidr": target_cidr,
            "interface": resolved_iface,
            "scan_mode": normalized_mode,
        },
    )

    discovered_records: list[dict[str, Any]] = []

    try:
        net = ipaddress.IPv4Network(target_cidr, strict=False)
        if net.prefixlen < 24 and not net.network_address.is_loopback:
            net = ipaddress.IPv4Network(f"{local_ip}/24", strict=False)
            target_cidr = str(net)
    except Exception:  # noqa: BLE001
        net = ipaddress.IPv4Network(f"{local_ip}/24", strict=False)
        target_cidr = str(net)

    hosts_to_scan = [str(ip) for ip in net.hosts()][:254]
    total_scanned = len(hosts_to_scan)

    # Tier 1: Layer 2 Scapy ARP Broadcast
    arp_l2_hits: dict[str, tuple[str, float]] = {}
    if normalized_mode in ("AUTO", "HYBRID", "ARP") and not net.network_address.is_loopback:
        loop = asyncio.get_running_loop()
        try:
            arp_l2_hits = await asyncio.wait_for(
                loop.run_in_executor(None, try_scapy_arp_sweep, target_cidr, 1.2),
                timeout=3.5,
            )
        except Exception:  # noqa: BLE001
            arp_l2_hits = {}

    await ws_manager.broadcast(
        "scan_progress",
        {"stage": "L3_L4_SWEEP", "progress_pct": 45, "cidr": target_cidr},
    )

    # Tier 2: Concurrent L3 ICMP + L4 TCP Probe
    l3_l4_hits: dict[str, dict[str, Any]] = {}
    if normalized_mode in ("AUTO", "HYBRID", "ICMP"):
        sem = asyncio.Semaphore(64)
        probe_tasks = [_probe_single_host_l3_l4(ip, sem) for ip in hosts_to_scan]
        probe_results = await asyncio.gather(*probe_tasks, return_exceptions=True)
        for item in probe_results:
            if isinstance(item, dict) and item.get("ip"):
                l3_l4_hits[item["ip"]] = item

    # Tier 3: OS ARP Cache Harvest (`arp -a`)
    arp_cache = harvest_os_arp_cache()

    await ws_manager.broadcast(
        "scan_progress",
        {"stage": "ENRICHING_HOSTS", "progress_pct": 80, "cidr": target_cidr},
    )

    # Merge all discovered IPs across Tiers 1, 2, 3 + local host IP
    candidate_ips: set[str] = {local_ip}
    if gateway_ip and not gateway_ip.startswith("127.") and gateway_ip != "--":
        candidate_ips.add(gateway_ip)
    candidate_ips.update(arp_l2_hits.keys())
    candidate_ips.update(l3_l4_hits.keys())
    for cached_ip in arp_cache:
        try:
            if ipaddress.IPv4Address(cached_ip) in net:
                candidate_ips.add(cached_ip)
        except ValueError:
            pass

    for ip_str in sorted(candidate_ips, key=lambda x: tuple(int(p) for p in x.split("."))):
        is_local = ip_str == local_ip
        is_gw = ip_str == gateway_ip

        mac = "00:00:00:00:00:00"
        rtt_ms: float | None = None
        method = "ARP_CACHE"
        open_ports = ""
        is_online = False

        if is_local:
            mac = normalize_mac(local_mac)
            if ip_str in l3_l4_hits:
                rtt_ms = l3_l4_hits[ip_str]["rtt_ms"]
            method = "LOCAL_NIC"
            is_online = True
        elif ip_str in arp_l2_hits:
            mac, rtt_ms = arp_l2_hits[ip_str]
            method = "ARP_L2"
            is_online = True
        elif ip_str in l3_l4_hits:
            hit = l3_l4_hits[ip_str]
            rtt_ms = hit["rtt_ms"]
            method = hit["method"]
            if hit.get("open_port"):
                open_ports = str(hit["open_port"])
            mac = arp_cache.get(ip_str, "00:00:00:00:00:00")
            is_online = True
        elif ip_str in arp_cache:
            mac = arp_cache[ip_str]
            rtt_ms = None
            method = "ARP_CACHE"
            is_online = True
        elif is_gw:
            mac = arp_cache.get(ip_str, "00:00:00:00:00:00")
            rtt_ms = None
            method = "GATEWAY_ROUTE"
            is_online = False

        vendor = lookup_mac_vendor(mac)
        hostname = await resolve_hostname_async(ip_str, is_local=is_local, is_gateway=is_gw)
        os_guess = guess_os_from_context(vendor, is_gw, open_ports, is_local)

        discovered_records.append(
            {
                "ip_address": ip_str,
                "mac_address": mac,
                "hostname": hostname,
                "vendor": vendor,
                "os_guess": os_guess,
                "interface_name": resolved_iface,
                "subnet_cidr": target_cidr,
                "is_online": is_online,
                "is_gateway": is_gw,
                "is_local_host": is_local,
                "discovery_method": method,
                "last_rtt_ms": rtt_ms,
                "open_ports_summary": open_ports,
            }
        )

    # Persist discovered devices (no fabricated QoS stats or port scan rows)
    now = datetime.now(timezone.utc)
    persisted_devices: list[DiscoveredDevice] = []

    # Purge any leftover simulated records so they never pollute live results
    stale_sims = session.exec(
        select(DiscoveredDevice).where(DiscoveredDevice.discovery_method == "SIMULATED")
    ).all()
    if stale_sims:
        stale_ips = [d.ip_address for d in stale_sims]
        for d in stale_sims:
            session.delete(d)
        for q in session.exec(select(HostQoSStats).where(HostQoSStats.ip_address.in_(stale_ips))).all():
            session.delete(q)
        for p in session.exec(select(PortScanResult).where(PortScanResult.ip_address.in_(stale_ips))).all():
            session.delete(p)
        for a in session.exec(select(SecurityAlert).where(SecurityAlert.target_ip.in_(stale_ips))).all():
            session.delete(a)
        session.commit()

    for rec in discovered_records:
        existing = session.exec(
            select(DiscoveredDevice).where(DiscoveredDevice.ip_address == rec["ip_address"])
        ).first()
        if existing:
            existing.mac_address = rec["mac_address"] if rec["mac_address"] != "00:00:00:00:00:00" else existing.mac_address
            existing.hostname = rec["hostname"]
            existing.vendor = rec["vendor"]
            existing.os_guess = rec["os_guess"]
            existing.interface_name = rec["interface_name"]
            existing.subnet_cidr = rec["subnet_cidr"]
            existing.is_online = rec["is_online"]
            existing.is_gateway = rec["is_gateway"]
            existing.is_local_host = rec["is_local_host"]
            existing.discovery_method = rec["discovery_method"]
            if rec["last_rtt_ms"] is not None:
                existing.last_rtt_ms = rec["last_rtt_ms"]
            if rec["open_ports_summary"]:
                existing.open_ports_summary = rec["open_ports_summary"]
            existing.last_seen = now
            session.add(existing)
            persisted_devices.append(existing)
        else:
            dev = DiscoveredDevice(**rec, first_seen=now, last_seen=now)
            session.add(dev)
            persisted_devices.append(dev)

    scan_session = ScanSession(
        started_at=started_at,
        completed_at=now,
        interface_name=resolved_iface,
        local_ip=local_ip,
        subnet_cidr=target_cidr,
        scan_mode=normalized_mode,
        total_hosts_scanned=total_scanned,
        active_hosts_found=sum(1 for d in discovered_records if d["is_online"]),
    )
    session.add(scan_session)
    session.commit()
    for d in persisted_devices:
        session.refresh(d)
    session.refresh(scan_session)

    # Evaluate Rogue Device Auto-Quarantine hook & attach admin policy badges
    from app.services.admin_control import (
        attach_admin_policies_to_devices,
        evaluate_rogue_devices_post_scan,
    )

    rogue_quarantined = await evaluate_rogue_devices_post_scan(session, persisted_devices)
    # Refresh ORM instances in case rogue guard / default admin seeding committed
    for d in persisted_devices:
        session.refresh(d)
    session.refresh(scan_session)
    enriched_devices = attach_admin_policies_to_devices(
        session, [d.model_dump(mode="json") for d in persisted_devices]
    )

    await ws_manager.broadcast(
        "scan_progress",
        {
            "stage": "COMPLETED",
            "progress_pct": 100,
            "cidr": target_cidr,
            "active_hosts": scan_session.active_hosts_found,
            "rogue_quarantined": len(rogue_quarantined),
        },
    )

    return {
        "scan_session": scan_session.model_dump(),
        "active_interface": active_nic,
        "devices": enriched_devices,
        "rogue_quarantined": rogue_quarantined,
    }

