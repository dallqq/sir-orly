"""Bonus Feature 5: Async TCP/UDP Socket Port Scanner & Service Banner Grabber."""
import asyncio
from datetime import datetime, timezone
import socket
from typing import Any
from sqlmodel import Session, select
from app.models.device import DiscoveredDevice
from app.models.telemetry import PortScanResult

# TCP Port -> (Service Name, OSI Layer Mapping, Risk Severity)
PORT_CATALOG: dict[int, tuple[str, str, str]] = {
    20: ("FTP-Data", "Layer 4 (TCP) / Layer 7 (FTP)", "HIGH"),
    21: ("FTP", "Layer 4 (TCP) / Layer 7 (FTP Cleartext)", "CRITICAL"),
    22: ("SSH", "Layer 4 (TCP) / Layer 7 (SSH Encrypted)", "LOW"),
    23: ("Telnet", "Layer 4 (TCP) / Layer 7 (Telnet Cleartext)", "CRITICAL"),
    25: ("SMTP", "Layer 4 (TCP) / Layer 7 (SMTP Mail)", "MEDIUM"),
    53: ("DNS", "Layer 4 (TCP/UDP) / Layer 7 (DNS)", "LOW"),
    80: ("HTTP", "Layer 4 (TCP) / Layer 7 (HTTP Unencrypted)", "MEDIUM"),
    110: ("POP3", "Layer 4 (TCP) / Layer 7 (POP3 Cleartext)", "HIGH"),
    135: ("MS-RPC", "Layer 4 (TCP) / Layer 5/7 (DCE/RPC)", "HIGH"),
    139: ("NetBIOS-SSN", "Layer 4 (TCP) / Layer 5 (NetBIOS Session)", "HIGH"),
    143: ("IMAP", "Layer 4 (TCP) / Layer 7 (IMAP)", "MEDIUM"),
    443: ("HTTPS", "Layer 4 (TCP) / Layer 6/7 (TLS/HTTPS)", "LOW"),
    445: ("Microsoft-DS (SMB)", "Layer 4 (TCP) / Layer 7 (SMB File Share)", "HIGH"),
    993: ("IMAPS", "Layer 4 (TCP) / Layer 6/7 (TLS/IMAPS)", "LOW"),
    995: ("POP3S", "Layer 4 (TCP) / Layer 6/7 (TLS/POP3S)", "LOW"),
    1433: ("MS-SQL", "Layer 4 (TCP) / Layer 7 (TDS Database)", "HIGH"),
    3000: ("Next.js-Web-UI", "Layer 4 (TCP) / Layer 7 (HTTP Web Dashboard)", "LOW"),
    3306: ("MySQL", "Layer 4 (TCP) / Layer 7 (MySQL Database)", "HIGH"),
    3389: ("RDP", "Layer 4 (TCP) / Layer 7 (Remote Desktop)", "HIGH"),
    5432: ("PostgreSQL", "Layer 4 (TCP) / Layer 7 (PostgreSQL DB)", "MEDIUM"),
    5900: ("VNC", "Layer 4 (TCP) / Layer 7 (RFB Remote GUI)", "CRITICAL"),
    6379: ("Redis", "Layer 4 (TCP) / Layer 7 (RESP Cache)", "CRITICAL"),
    8000: ("FastAPI-Engine", "Layer 4 (TCP) / Layer 7 (HTTP REST/WS API)", "LOW"),
    8080: ("HTTP-Proxy/Admin", "Layer 4 (TCP) / Layer 7 (HTTP Alt)", "MEDIUM"),
    8443: ("HTTPS-Admin", "Layer 4 (TCP) / Layer 6/7 (TLS Web Admin)", "LOW"),
}

# UDP Port -> (Service Name, OSI Layer Mapping, Risk Severity, Probe Payload)
UDP_PORT_CATALOG: dict[int, tuple[str, str, str, bytes]] = {
    53: (
        "DNS",
        "Layer 4 (UDP) / Layer 7 (DNS)",
        "LOW",
        # Minimal DNS standard query for root/version.bind
        b"\xaa\xaa\x01\x00\x00\x01\x00\x00\x00\x00\x00\x00\x07version\x04bind\x00\x00\x10\x00\x03",
    ),
    67: (
        "DHCP-Server",
        "Layer 4 (UDP) / Layer 7 (DHCP)",
        "LOW",
        # Minimal BOOTP/DHCP request header
        b"\x01\x01\x06\x00\x39\x03\xf3\x26" + b"\x00" * 228 + b"\x63\x82\x53\x63\x35\x01\x01\xff",
    ),
    123: (
        "NTP",
        "Layer 4 (UDP) / Layer 7 (NTP Time Sync)",
        "LOW",
        # Standard 48-byte NTP v3 client request
        b"\x1b" + b"\x00" * 47,
    ),
    161: (
        "SNMP",
        "Layer 4 (UDP) / Layer 7 (SNMP Management)",
        "HIGH",
        # SNMPv1 GetRequest (community="public", OID=1.3.6.1.2.1.1.1.0 sysDescr)
        bytes.fromhex("302602010004067075626c6963a019020471b4b568020100020100300b300906052b060102010500"),
    ),
    5353: (
        "mDNS",
        "Layer 4 (UDP) / Layer 7 (Multicast DNS / Bonjour)",
        "LOW",
        # mDNS query for _services._dns-sd._udp.local
        b"\x00\x00\x00\x00\x00\x01\x00\x00\x00\x00\x00\x00\x09_services\x07_dns-sd\x04_udp\x05local\x00\x00\x0c\x00\x01",
    ),
}

QUICK_PORTS: list[int] = sorted(PORT_CATALOG.keys())
DEFAULT_UDP_PORTS: list[int] = sorted(UDP_PORT_CATALOG.keys())


def _extract_udp_banner(port: int, raw: bytes) -> str:
    """Build a concise human-readable banner from a UDP datagram response."""
    if not raw:
        return ""
    if port == 53:
        return f"DNS UDP Response ({len(raw)} bytes)"
    if port == 123 and len(raw) >= 48:
        stratum = raw[1]
        return f"NTP Server Reply (Stratum {stratum}, {len(raw)} bytes)"
    if port == 161:
        return f"SNMP Agent Reply ({len(raw)} bytes — check community string)"
    if port == 5353:
        return f"mDNS Service Discovery Reply ({len(raw)} bytes)"
    if port == 67:
        return f"DHCP Server Reply ({len(raw)} bytes)"

    printable = "".join(chr(b) if 32 <= b <= 126 else " " for b in raw).strip()
    compact = " ".join(printable.split())
    return compact[:90] if compact else f"UDP Datagram Reply ({len(raw)} bytes)"


def _probe_single_udp_port_sync(ip_str: str, port: int, timeout_s: float) -> dict[str, Any] | None:
    """Send a protocol-aware UDP datagram using SOCK_DGRAM and report OPEN only on response."""
    catalog_entry = UDP_PORT_CATALOG.get(port)
    if catalog_entry:
        service_name, osi_layer, risk, payload = catalog_entry
    else:
        service_name = f"udp-{port}"
        osi_layer = "Layer 4 (UDP) / Layer 7 (Application)"
        risk = "LOW"
        payload = b"NetPulse-UDP-Probe\r\n"

    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        sock.settimeout(timeout_s)
        try:
            sock.connect((ip_str, port))
            sock.send(payload)
            raw = sock.recv(512)
        except (ConnectionRefusedError, TimeoutError, socket.timeout, OSError):
            return None

    return {
        "ip_address": ip_str,
        "port": port,
        "protocol": "UDP",
        "state": "OPEN",
        "service_name": service_name,
        "banner": _extract_udp_banner(port, raw),
        "osi_layer": osi_layer,
        "risk_level": risk,
    }


async def _scan_single_udp_port(
    ip_str: str,
    port: int,
    timeout_s: float,
    sem: asyncio.Semaphore,
) -> dict[str, Any] | None:
    """Async wrapper around non-blocking UDP socket datagram probe."""
    async with sem:
        loop = asyncio.get_running_loop()
        return await loop.run_in_executor(None, _probe_single_udp_port_sync, ip_str, port, timeout_s)


async def _scan_single_tcp_port(
    ip_str: str,
    port: int,
    timeout_s: float,
    sem: asyncio.Semaphore,
) -> dict[str, Any] | None:
    """Connect to `(ip_str, port)` via async TCP socket and attempt safe service banner grab."""
    async with sem:
        try:
            conn = asyncio.open_connection(ip_str, port)
            reader, writer = await asyncio.wait_for(conn, timeout=timeout_s)
        except Exception:  # noqa: BLE001
            return None

        banner = ""
        try:
            if port in (80, 3000, 8000, 8080):
                writer.write(b"HEAD / HTTP/1.0\r\nHost: localhost\r\n\r\n")
                await writer.drain()
            raw = await asyncio.wait_for(reader.read(256), timeout=0.35)
            if raw:
                text = raw.decode("utf-8", errors="ignore").strip()
                first_lines = [line.strip() for line in text.splitlines() if line.strip()]
                server_hdr = next((ln for ln in first_lines if ln.lower().startswith("server:")), None)
                banner = server_hdr or (first_lines[0][:90] if first_lines else "")
        except Exception:  # noqa: BLE001
            pass
        finally:
            writer.close()
            try:
                await writer.wait_closed()
            except Exception:  # noqa: BLE001
                pass

        service_name, osi_layer, risk = PORT_CATALOG.get(
            port,
            (f"tcp-{port}", "Layer 4 (Transport) / Layer 7 (Application)", "LOW"),
        )

        return {
            "ip_address": ip_str,
            "port": port,
            "protocol": "TCP",
            "state": "OPEN",
            "service_name": service_name,
            "banner": banner,
            "osi_layer": osi_layer,
            "risk_level": risk,
        }


def resolve_port_list(preset: str = "quick", custom_ports: str | list[int] | None = None) -> list[int]:
    """Parse preset or custom port specification into a deduplicated sorted list of TCP ports."""
    if isinstance(custom_ports, list) and custom_ports:
        return sorted({int(p) for p in custom_ports if 1 <= int(p) <= 65535})[:1024]

    if isinstance(custom_ports, str) and custom_ports.strip():
        ports: set[int] = set()
        for part in custom_ports.split(","):
            part = part.strip()
            if not part:
                continue
            if "-" in part:
                a, b = part.split("-", 1)
                start_p, end_p = int(a.strip()), int(b.strip())
                for p in range(min(start_p, end_p), max(start_p, end_p) + 1):
                    if 1 <= p <= 65535:
                        ports.add(p)
            else:
                p = int(part)
                if 1 <= p <= 65535:
                    ports.add(p)
        if ports:
            return sorted(ports)[:1024]

    mode = preset.strip().lower()
    if mode == "udp":
        return []
    if mode == "standard":
        base = set(range(20, 1025))
        base.update(QUICK_PORTS)
        return sorted(base)
    return QUICK_PORTS


async def scan_host_ports(
    session: Session,
    target_ip: str,
    preset: str = "quick",
    ports: str | list[int] | None = None,
    timeout_s: float = 0.65,
    include_udp: bool | None = None,
    udp_ports: list[int] | None = None,
) -> dict[str, Any]:
    """Scan TCP and UDP ports on `target_ip`, grab banners, update DB, and return structured results."""
    clean_ip = target_ip.strip()
    mode = preset.strip().lower()
    target_tcp_ports = resolve_port_list(preset=preset, custom_ports=ports)

    if udp_ports is not None:
        target_udp_ports = sorted({int(p) for p in udp_ports if 1 <= int(p) <= 65535})[:128]
    elif include_udp is True or (include_udp is None and mode in ("quick", "standard", "udp")):
        target_udp_ports = DEFAULT_UDP_PORTS
    else:
        target_udp_ports = []

    concurrency = 200 if len(target_tcp_ports) > 100 else 100
    effective_tcp_timeout = min(timeout_s, 0.45) if len(target_tcp_ports) > 100 else timeout_s
    effective_udp_timeout = min(max(timeout_s, 0.4), 1.0)

    sem = asyncio.Semaphore(concurrency)
    tasks: list[Any] = [
        _scan_single_tcp_port(clean_ip, p, effective_tcp_timeout, sem)
        for p in target_tcp_ports
    ]
    tasks.extend(
        _scan_single_udp_port(clean_ip, p, effective_udp_timeout, sem)
        for p in target_udp_ports
    )
    raw_results = await asyncio.gather(*tasks, return_exceptions=True)

    open_findings: list[dict[str, Any]] = [
        r for r in raw_results if isinstance(r, dict) and r.get("state") == "OPEN"
    ]
    open_findings.sort(key=lambda x: (x["port"], x["protocol"]))

    dev = session.exec(select(DiscoveredDevice).where(DiscoveredDevice.ip_address == clean_ip)).first()

    now = datetime.now(timezone.utc)
    # Remove old port scan rows for this IP and persist fresh findings
    old_rows = session.exec(select(PortScanResult).where(PortScanResult.ip_address == clean_ip)).all()
    for row in old_rows:
        session.delete(row)

    saved_rows: list[PortScanResult] = []
    for item in open_findings:
        row = PortScanResult(**item, scanned_at=now)
        session.add(row)
        saved_rows.append(row)

    if dev:
        dev.open_ports_summary = ", ".join(
            f"{x['port']}/UDP" if x["protocol"] == "UDP" else str(x["port"])
            for x in open_findings
        )
        session.add(dev)

    session.commit()
    for r in saved_rows:
        session.refresh(r)

    return {
        "target_ip": clean_ip,
        "hostname": dev.hostname if dev else clean_ip,
        "ports_scanned": len(target_tcp_ports) + len(target_udp_ports),
        "tcp_ports_scanned": len(target_tcp_ports),
        "udp_ports_scanned": len(target_udp_ports),
        "open_ports_count": len(saved_rows),
        "scanned_at": now.isoformat(),
        "results": [r.model_dump() for r in saved_rows],
    }

