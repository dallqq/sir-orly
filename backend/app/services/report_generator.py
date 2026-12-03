"""Feature 4 & Bonus Feature 3: Network Diagnostic Report Builder & ReportLab PDF / CSV / JSON Exporter."""
import csv
from datetime import datetime, timezone
import io
import json
from pathlib import Path
import re
import socket
from typing import Any
from xml.sax.saxutils import escape as xml_escape
from sqlmodel import Session, select
from app.config import REPORTS_DIR
from app.models.device import DiscoveredDevice
from app.models.security import DiagnosticReport, SecurityAlert
from app.models.telemetry import HostQoSStats, PortScanResult
from app.services.interface_detector import get_network_interfaces
from app.services.security_advisor import evaluate_network_security


_GLOSSARY_ITEMS: list[tuple[str, str]] = [
    (
        "Response Speed (Latency)",
        "How quickly your device and Wi-Fi router reply to each other — lower numbers mean snappier browsing and smoother calls.",
    ),
    (
        "Connection Drops (Packet Loss)",
        "The share of small data pieces that did not arrive, which can cause video buffering, lag, or dropped calls.",
    ),
    (
        "Firewall",
        "Your computer's built-in security shield that blocks unexpected or unwanted connections from other devices on the network.",
    ),
    (
        "Open Port",
        "A digital doorway that lets an app or service accept connections — closing ones you do not need keeps your device safer.",
    ),
]

_PRIORITY_ORDER: dict[str, int] = {
    "Urgent": 0,
    "Recommended": 1,
    "Good to Know": 2,
}

_GROUP_ORDER: list[str] = [
    "On Your Computer",
    "On Your Wi-Fi Router",
    "Other Devices",
]


def _format_friendly_datetime(report_row: DiagnosticReport, payload: dict[str, Any]) -> str:
    """Format report timestamp into a human-friendly readable date and time."""
    dt: datetime | None = None
    raw_iso = payload.get("generated_at")
    if isinstance(raw_iso, str) and raw_iso:
        try:
            dt = datetime.fromisoformat(raw_iso.replace("Z", "+00:00"))
        except ValueError:
            dt = None
    if dt is None and report_row.created_at is not None:
        dt = report_row.created_at
    if dt is None:
        return str(payload.get("generated_at_readable") or "Recently")

    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    else:
        dt = dt.astimezone(timezone.utc)

    hour_12 = dt.hour % 12 or 12
    am_pm = "AM" if dt.hour < 12 else "PM"
    return f"{dt.strftime('%B')} {dt.day}, {dt.year} at {hour_12}:{dt.strftime('%M')} {am_pm} UTC"


def _is_meaningful_hostname(hostname: str | None, ip_address: str | None = None) -> bool:
    """Return True if hostname is human-readable rather than empty, generic, or a raw IP."""
    cleaned = str(hostname or "").strip()
    if not cleaned:
        return False
    lower = cleaned.lower()
    if lower in ("unknown", "unknown host", "n/a", "--", "localhost"):
        return False
    if ip_address and lower == str(ip_address).strip().lower():
        return False
    # Reject raw IPv4 strings as hostnames
    if re.fullmatch(r"\d{1,3}(\.\d{1,3}){3}", cleaned):
        return False
    return True


def _is_randomized_device(mac: str | None, vendor: str | None) -> bool:
    """Detect mobile/OS randomized private addresses without exposing MAC terminology."""
    vendor_lower = str(vendor or "").lower()
    if "randomized" in vendor_lower or "private mac" in vendor_lower:
        return True
    cleaned = re.sub(r"[^0-9A-Fa-f]", "", str(mac or "")).upper()
    if len(cleaned) == 12 and cleaned not in ("000000000000", "FFFFFFFFFFFF", "000000000001"):
        if cleaned[1] in ("2", "6", "A", "E"):
            if not vendor_lower or "unknown" in vendor_lower or "standard" in vendor_lower:
                return True
    return False


def _extract_friendly_brand(vendor: str | None) -> str:
    """Translate raw hardware vendor strings into everyday brand names."""
    v = str(vendor or "").strip()
    vl = v.lower()
    if not vl:
        return ""
    brand_map: list[tuple[tuple[str, ...], str]] = [
        (("apple",), "Apple"),
        (("samsung",), "Samsung"),
        (("xiaomi",), "Xiaomi"),
        (("huawei",), "Huawei"),
        (("dell",), "Dell"),
        (("hewlett packard", "hp "), "HP"),
        (("asus",), "ASUS"),
        (("intel",), "Intel"),
        (("tp-link",), "TP-Link"),
        (("ubiquiti",), "Ubiquiti"),
        (("linksys",), "Linksys"),
        (("cisco",), "Cisco"),
        (("netgear",), "Netgear"),
        (("d-link",), "D-Link"),
        (("tenda",), "Tenda"),
        (("raspberry pi",), "Raspberry Pi"),
        (("espressif",), "Smart Home"),
    ]
    for needles, label in brand_map:
        if any(n in vl for n in needles):
            return label
    return ""


def _friendly_device_type(device: dict[str, Any], is_local: bool, is_gateway: bool) -> str:
    """Return a plain-English device category/brand label."""
    os_lower = str(device.get("os_guess") or "").lower()
    vendor = str(device.get("vendor") or "")
    vendor_lower = vendor.lower()
    mac = str(device.get("mac_address") or "")

    if is_local:
        if "windows" in os_lower:
            return "Your Windows PC"
        if "mac" in os_lower or "darwin" in os_lower:
            return "Your Mac"
        if "linux" in os_lower:
            return "Your Linux PC"
        return "Your Computer"

    if is_gateway:
        brand = _extract_friendly_brand(vendor)
        if brand and brand != "Smart Home":
            return f"Wi-Fi Router ({brand})"
        return "Wi-Fi Router"

    if _is_randomized_device(mac, vendor):
        return "Phone / Mobile Device"

    if any(k in vendor_lower for k in ("vmware", "virtualbox", "hyper-v", "qemu", "kvm")):
        return "Virtual Computer"
    if "espressif" in vendor_lower or "iot" in vendor_lower:
        return "Smart Home Device"
    if "raspberry pi" in vendor_lower:
        return "Mini Computer (Raspberry Pi)"
    if "realtek" in vendor_lower:
        return "Computer / Laptop"
    if any(k in vendor_lower for k in ("local /", "loopback", "software interface")):
        return "This Computer"

    brand = _extract_friendly_brand(vendor)
    if brand:
        if brand in ("Dell", "Intel"):
            return f"{brand} Computer"
        if brand in ("TP-Link", "Ubiquiti", "Linksys", "Cisco", "Netgear", "D-Link", "Tenda"):
            return f"{brand} Network Device"
        return f"{brand} Device"

    if "unknown" in vendor_lower or "standard ieee" in vendor_lower or not vendor.strip():
        return "Connected Device"

    # Strip any residual technical abbreviations before returning
    sanitized = re.sub(r"\b(IEEE|OUI|MAC|NIC)\b", "", vendor, flags=re.IGNORECASE).strip(" -/()")
    return sanitized or "Connected Device"


def _classify_latency(avg_ms: float | None, tested: bool) -> str:
    """Map average latency milliseconds into plain-English responsiveness rating."""
    if not tested or avg_ms is None or avg_ms <= 0:
        return "Not Tested Yet"
    if avg_ms < 50.0:
        return "Fast"
    if avg_ms <= 120.0:
        return "Moderate"
    return "Slow"


def _classify_packet_loss(loss_pct: float | None, tested: bool) -> str:
    """Map packet loss percentage into plain-English stability rating."""
    if not tested or loss_pct is None:
        return "Not Tested Yet"
    if loss_pct <= 0.0:
        return "Stable (No drops)"
    if loss_pct <= 10.0:
        return "Minor Drops"
    return "Unstable"


def _classify_safety(score: int) -> dict[str, str]:
    """Map 0-100 health/security score to traffic-light rating and palette."""
    if score >= 80:
        return {
            "label": "Healthy / Safe",
            "tone": "green",
            "accent_hex": "#15803D",
            "bg_hex": "#ECFDF5",
            "border_hex": "#86EFAC",
            "text_hex": "#166534",
        }
    if score >= 60:
        return {
            "label": "Needs Attention",
            "tone": "amber",
            "accent_hex": "#B45309",
            "bg_hex": "#FFFBEB",
            "border_hex": "#FCD34D",
            "text_hex": "#92400E",
        }
    return {
        "label": "Action Needed",
        "tone": "red",
        "accent_hex": "#B91C1C",
        "bg_hex": "#FEF2F2",
        "border_hex": "#FCA5A5",
        "text_hex": "#991B1B",
    }


def _priority_from_severity(severity: str | None) -> str:
    sev = str(severity or "LOW").upper()
    if sev in ("CRITICAL", "HIGH"):
        return "Urgent"
    if sev == "MEDIUM":
        return "Recommended"
    return "Good to Know"


def _translate_alert_to_step(
    alert: dict[str, Any],
    local_ips: set[str],
    gateway_ips: set[str],
    device_name_by_ip: dict[str, str],
) -> dict[str, str]:
    """Translate a technical SecurityAlert dict into a jargon-free user step."""
    category = str(alert.get("category") or "").upper()
    severity = str(alert.get("severity") or "LOW").upper()
    target_ip = str(alert.get("target_ip") or "").strip()
    raw_title = str(alert.get("title") or "")
    raw_desc = str(alert.get("description") or "")
    raw_host = str(alert.get("hostname") or "")

    priority = _priority_from_severity(severity)

    # Determine target grouping
    is_gateway_alert = (
        target_ip in gateway_ips
        or (category == "AUTHENTICATION" and ("gateway" in raw_title.lower() or "wlan" in raw_title.lower()))
    )
    if target_ip in local_ips:
        group = "On Your Computer"
    elif is_gateway_alert:
        group = "On Your Wi-Fi Router"
    elif target_ip == "Subnet-Wide" or not target_ip:
        if category in ("FIREWALL", "AUTHENTICATION"):
            group = "On Your Computer"
        elif category == "CONNECTIVITY":
            group = "On Your Wi-Fi Router"
        else:
            group = "Other Devices"
    else:
        group = "Other Devices"

    friendly_target = device_name_by_ip.get(target_ip)
    if not friendly_target:
        if _is_meaningful_hostname(raw_host, target_ip):
            friendly_target = raw_host
        elif target_ip in local_ips:
            friendly_target = "Your Computer"
        elif target_ip in gateway_ips:
            friendly_target = "Your Wi-Fi Router"
        else:
            friendly_target = "a device on your network"

    # Extract port number if referenced in title/description
    port_match = re.search(r"Port\s+(\d+)", f"{raw_title} {raw_desc}", flags=re.IGNORECASE)
    port_num = int(port_match.group(1)) if port_match else None

    step_title = "Keep Your Network Safe"
    instruction = "Keep your devices updated and protected with a built-in firewall and strong Wi-Fi password."

    if category == "FIREWALL":
        if port_num == 445 or "smb" in raw_title.lower():
            step_title = "Turn Off File Sharing If Not Needed"
            instruction = (
                "Turn off File Sharing on your computer if not needed so other devices on the same "
                "Wi-Fi cannot access shared folders."
            )
        elif port_num == 135 or "rpc" in raw_title.lower():
            step_title = "Protect Your Computer on Shared Wi-Fi"
            instruction = "Keep Windows Defender Firewall ON and set your Wi-Fi profile to Public/Protected."
        elif port_num in (21, 23, 5900) or any(k in raw_title.lower() for k in ("ftp", "telnet", "vnc")):
            step_title = "Disable Unprotected Remote Access"
            instruction = (
                "Disable outdated unencrypted remote access (FTP/Telnet/VNC) so passwords are not exposed."
            )
        elif port_num == 161 or "snmp" in raw_title.lower():
            step_title = "Lock Down Network Management Sharing"
            instruction = "Disable or password-protect network management sharing on your router/device."
        elif port_num == 139 or "netbios" in raw_title.lower():
            step_title = "Turn Off Older Folder Sharing"
            instruction = (
                "Turn off older network file and printer sharing in your settings so nearby devices cannot see shared folders."
            )
        elif port_num == 3389 or "rdp" in raw_title.lower() or "remote desktop" in raw_title.lower():
            step_title = "Secure Remote Desktop Access"
            instruction = (
                "Turn off Remote Desktop when you are not using it, or require a strong password and sign-in approval."
            )
        elif port_num in (3306, 6379) or any(k in raw_title.lower() for k in ("mysql", "redis")):
            step_title = "Keep Local Databases Private"
            instruction = (
                "Restrict developer database apps to your computer only so other people on the same Wi-Fi cannot connect to them."
            )
        elif port_num == 80 or "http" in raw_title.lower():
            step_title = "Use Secure Padlock Web Pages"
            instruction = (
                "Use secure (HTTPS padlock) pages whenever signing in to device or router settings so passwords stay private."
            )
        else:
            step_title = "Keep Your Built-In Firewall Turned On"
            instruction = (
                "Keep your computer's built-in firewall turned on and choose the Public network setting when using shared Wi-Fi."
            )
    elif category == "AUTHENTICATION":
        if is_gateway_alert:
            step_title = "Update Your Wi-Fi Router Password"
            instruction = (
                "Change your Wi-Fi router's factory default admin password and use a strong Wi-Fi passphrase."
            )
        else:
            step_title = "Use Strong Passwords on Shared Devices"
            instruction = (
                "Ensure devices that allow remote sign-in use a strong, unique password and two-step verification."
            )
    elif category == "AVAILABILITY":
        if severity != "LOW" and target_ip != "Subnet-Wide":
            step_title = "Check Unresponsive Device"
            instruction = (
                f"A tested device ({friendly_target}) did not respond — check if it is powered on and connected to Wi-Fi."
            )
        else:
            step_title = "All Connected Devices Responded"
            instruction = (
                "Every device detected on your network responded normally. Run another check anytime if a device drops offline."
            )
    elif category == "CONNECTIVITY":
        if severity != "LOW" and target_ip != "Subnet-Wide":
            step_title = "Improve Slow or Unstable Connection"
            instruction = (
                f"Your connection to {friendly_target} showed slowdowns or drops — try moving closer to your "
                "Wi-Fi router, switching to the 5 GHz Wi-Fi band, or restarting the router."
            )
        else:
            step_title = "Your Connection Speed Looks Healthy"
            instruction = (
                "Your connection speed is steady right now. Keeping your router in an open central spot helps maintain smooth browsing and video calls."
            )

    return {
        "group": group,
        "priority": priority,
        "title": step_title,
        "instruction": instruction,
    }


def build_simple_report_view(report_row: DiagnosticReport, payload: dict[str, Any]) -> dict[str, Any]:
    """Build a complete, jargon-free, user-specific summary structure from an existing report snapshot."""
    devices = payload.get("devices_detected") or []
    ping_results = payload.get("ping_results") or []
    sec_recs = payload.get("security_recommendations") or []

    local_ip = str(report_row.local_ip or "").strip()
    gateway_ip = str(report_row.gateway_ip or "").strip()
    raw_iface = str(report_row.interface_name or "").strip()
    friendly_interface = raw_iface if raw_iface and raw_iface.lower() not in ("default", "--") else "Your Network"

    ping_by_ip: dict[str, dict[str, Any]] = {}
    for q in ping_results:
        ip = str(q.get("ip_address") or "").strip()
        if ip:
            ping_by_ip[ip] = q

    local_ips: set[str] = set()
    gateway_ips: set[str] = set()
    if local_ip and local_ip != "--":
        local_ips.add(local_ip)
    if gateway_ip and gateway_ip != "--":
        gateway_ips.add(gateway_ip)

    local_hostname = ""
    for d in devices:
        ip = str(d.get("ip_address") or "").strip()
        if d.get("is_local_host") or (local_ip and ip == local_ip):
            if ip:
                local_ips.add(ip)
            h = str(d.get("hostname") or "").strip()
            if _is_meaningful_hostname(h, ip) and not local_hostname:
                local_hostname = h
        if d.get("is_gateway") or (gateway_ip and gateway_ip != "--" and ip == gateway_ip):
            if ip:
                gateway_ips.add(ip)

    if not local_hostname:
        try:
            sys_host = socket.gethostname()
            if _is_meaningful_hostname(sys_host):
                local_hostname = sys_host
        except OSError:
            local_hostname = ""

    prepared_for = (
        f"Your Computer ({local_hostname}) on {friendly_interface}"
        if local_hostname
        else f"Your Computer on {friendly_interface}"
    )

    # Build user-friendly device table rows, sorting Your Computer and Your Wi-Fi Router first
    friendly_devices: list[dict[str, Any]] = []
    device_name_by_ip: dict[str, str] = {}
    other_idx = 0

    for d in devices:
        ip = str(d.get("ip_address") or "").strip()
        is_local = bool(d.get("is_local_host")) or (bool(local_ip) and ip == local_ip)
        is_gateway = (not is_local) and (
            bool(d.get("is_gateway")) or (bool(gateway_ip) and gateway_ip != "--" and ip == gateway_ip)
        )
        dev_type = _friendly_device_type(d, is_local=is_local, is_gateway=is_gateway)
        raw_host = str(d.get("hostname") or "").strip()

        if is_local:
            label = f"Your Computer ({raw_host})" if _is_meaningful_hostname(raw_host, ip) else "Your Computer"
            sort_key = 0
        elif is_gateway:
            label = "Your Wi-Fi Router"
            sort_key = 1
        else:
            if _is_meaningful_hostname(raw_host, ip):
                label = raw_host
            else:
                other_idx += 1
                label = dev_type if dev_type != "Connected Device" else f"Connected Device #{other_idx}"
            sort_key = 2 if d.get("is_online") else 3

        if ip:
            device_name_by_ip[ip] = label

        q = ping_by_ip.get(ip)
        is_online = bool(d.get("is_online"))
        if q is not None:
            loss = float(q.get("packet_loss_pct") or 0.0)
            avg = float(q.get("avg_latency_ms") or 0.0)
            pkts_rx = int(q.get("packets_received") or 0)
            if loss >= 100.0 or (pkts_rx == 0 and avg <= 0.0):
                quality = "Not Responding"
                is_online = False
            else:
                speed_label = _classify_latency(avg, tested=True)
                loss_label = _classify_packet_loss(loss, tested=True)
                if loss > 10.0:
                    quality = f"{speed_label} ({loss_label})"
                elif loss > 0.0:
                    quality = f"{speed_label} ({loss_label})"
                else:
                    quality = f"{speed_label} ({round(avg, 1)} ms)"
        else:
            quality = "Not Tested Yet"

        friendly_devices.append(
            {
                "sort_key": sort_key,
                "name": label,
                "type": dev_type,
                "status": "Connected" if is_online else "Offline",
                "is_online": is_online,
                "quality": quality,
                "is_local": is_local,
                "is_gateway": is_gateway,
            }
        )

    friendly_devices.sort(key=lambda item: (item["sort_key"], item["name"].lower()))

    # Overall metrics
    total_devices = int(report_row.total_devices or len(devices))
    online_devices = int(report_row.online_devices or sum(1 for item in friendly_devices if item["is_online"]))
    has_ping_tests = len(ping_results) > 0
    avg_latency = float(report_row.avg_subnet_latency_ms or 0.0)
    has_active_latency = has_ping_tests and avg_latency > 0.0
    overall_loss = float(report_row.overall_packet_loss_pct or 0.0)

    responsiveness_label = _classify_latency(avg_latency, tested=has_active_latency)
    responsiveness_sub = (
        f"Average reply: {round(avg_latency, 1)} ms" if has_active_latency else "Run a connection test to measure"
    )

    stability_label = _classify_packet_loss(overall_loss, tested=has_ping_tests)
    if not has_ping_tests:
        stability_sub = "No connection test recorded yet"
    elif overall_loss <= 0.0:
        stability_sub = "0% data dropped"
    else:
        stability_sub = f"{round(overall_loss, 1)}% data dropped"

    score = int(report_row.health_score if report_row.health_score is not None else 100)
    safety = _classify_safety(score)

    # Translate and group recommendations
    grouped_steps: dict[str, list[dict[str, str]]] = {g: [] for g in _GROUP_ORDER}
    seen_keys: set[tuple[str, str]] = set()
    for alert in sec_recs:
        step = _translate_alert_to_step(alert, local_ips, gateway_ips, device_name_by_ip)
        dedup_key = (step["group"], step["instruction"])
        if dedup_key in seen_keys:
            continue
        seen_keys.add(dedup_key)
        grouped_steps[step["group"]].append(step)

    for g in _GROUP_ORDER:
        grouped_steps[g].sort(key=lambda s: (_PRIORITY_ORDER.get(s["priority"], 9), s["title"]))

    urgent_count = sum(1 for g in _GROUP_ORDER for s in grouped_steps[g] if s["priority"] == "Urgent")
    recommended_count = sum(1 for g in _GROUP_ORDER for s in grouped_steps[g] if s["priority"] == "Recommended")

    # Tailor 2-sentence plain-English summary
    device_phrase = f"{online_devices} connected device" + ("" if online_devices == 1 else "s")
    if has_active_latency:
        sentence_1 = (
            f"Your {friendly_interface} network currently has {device_phrase}, with "
            f"{responsiveness_label.lower()} response speed and {stability_label.lower()} connection stability."
        )
    elif has_ping_tests:
        sentence_1 = (
            f"Your {friendly_interface} network currently shows {device_phrase}, and your connection stability "
            f"measured as {stability_label.lower()}."
        )
    else:
        sentence_1 = (
            f"Your {friendly_interface} network currently shows {device_phrase}, and individual connection speed "
            "has not been tested yet."
        )

    if safety["tone"] == "green" and urgent_count == 0:
        sentence_2 = (
            "Overall your network looks healthy and safe, with a few simple tips below to keep your computer and Wi-Fi protected."
        )
    elif urgent_count > 0:
        item_word = "item" if urgent_count == 1 else "items"
        sentence_2 = (
            f"We found {urgent_count} urgent {item_word} to review — follow the plain-English checklist below "
            "to keep your computer and Wi-Fi secure."
        )
    elif recommended_count > 0:
        sentence_2 = (
            f"Your network is working, with {recommended_count} recommended setting(s) below worth reviewing "
            "for better safety and reliability."
        )
    else:
        sentence_2 = (
            "Review the simple checklist below to keep your computer, Wi-Fi router, and connected devices running safely."
        )

    return {
        "title": "Your Wi-Fi & Network Health Report",
        "generated_at_friendly": _format_friendly_datetime(report_row, payload),
        "prepared_for": prepared_for,
        "interface_name": friendly_interface,
        "local_hostname": local_hostname,
        "verdict": {
            "label": safety["label"],
            "tone": safety["tone"],
            "accent_hex": safety["accent_hex"],
            "bg_hex": safety["bg_hex"],
            "border_hex": safety["border_hex"],
            "text_hex": safety["text_hex"],
            "score": score,
            "summary": f"{sentence_1} {sentence_2}",
        },
        "cards": [
            {
                "label": "Connected Devices",
                "value": f"{online_devices} Online",
                "subtitle": f"of {total_devices} found" if total_devices > 0 else "No scan recorded yet",
                "tone": "blue",
            },
            {
                "label": "Responsiveness",
                "value": responsiveness_label,
                "subtitle": responsiveness_sub,
                "tone": (
                    "green"
                    if responsiveness_label == "Fast"
                    else "amber"
                    if responsiveness_label == "Moderate"
                    else "red"
                    if responsiveness_label == "Slow"
                    else "slate"
                ),
            },
            {
                "label": "Connection Stability",
                "value": stability_label,
                "subtitle": stability_sub,
                "tone": (
                    "green"
                    if stability_label == "Stable (No drops)"
                    else "amber"
                    if stability_label == "Minor Drops"
                    else "red"
                    if stability_label == "Unstable"
                    else "slate"
                ),
            },
            {
                "label": "Safety Rating",
                "value": safety["label"],
                "subtitle": f"Score: {score}/100",
                "tone": safety["tone"],
            },
        ],
        "devices": friendly_devices,
        "step_groups": [
            {"group": g, "items": grouped_steps[g]}
            for g in _GROUP_ORDER
            if grouped_steps[g]
        ],
        "glossary": [{"term": t, "definition": d} for t, d in _GLOSSARY_ITEMS],
    }


def _generate_simple_pdf_file(report_row: DiagnosticReport, payload: dict[str, Any], output_path: str) -> None:
    """Render a clean 1-2 page plain-English, user-specific PDF summary via ReportLab Platypus."""
    from reportlab.lib import colors  # type: ignore[import-untyped]
    from reportlab.lib.pagesizes import letter  # type: ignore[import-untyped]
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet  # type: ignore[import-untyped]
    from reportlab.lib.units import inch  # type: ignore[import-untyped]
    from reportlab.platypus import (  # type: ignore[import-untyped]
        KeepTogether,
        Paragraph,
        SimpleDocTemplate,
        Spacer,
        Table,
        TableStyle,
    )

    view = build_simple_report_view(report_row, payload)
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)

    doc = SimpleDocTemplate(
        output_path,
        pagesize=letter,
        leftMargin=0.55 * inch,
        rightMargin=0.55 * inch,
        topMargin=0.5 * inch,
        bottomMargin=0.5 * inch,
        title=view["title"],
        author="NetPulse Home & Personal Wi-Fi Check",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "SimpleTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=17,
        leading=21,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=3,
    )
    meta_style = ParagraphStyle(
        "SimpleMeta",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#475569"),
        spaceAfter=2,
    )
    section_style = ParagraphStyle(
        "SimpleSection",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=11.5,
        leading=15,
        textColor=colors.HexColor("#0F172A"),
        spaceBefore=10,
        spaceAfter=5,
    )
    group_style = ParagraphStyle(
        "SimpleGroup",
        parent=styles["Heading3"],
        fontName="Helvetica-Bold",
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor("#1D4ED8"),
        spaceBefore=6,
        spaceAfter=3,
    )
    body_style = ParagraphStyle(
        "SimpleBody",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.2,
        leading=13,
        textColor=colors.HexColor("#1E293B"),
    )
    cell_style = ParagraphStyle(
        "SimpleCell",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.5,
        leading=11.5,
        textColor=colors.HexColor("#1E293B"),
    )
    card_label_style = ParagraphStyle(
        "CardLabel",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=7.5,
        leading=10,
        textColor=colors.HexColor("#64748B"),
    )
    card_sub_style = ParagraphStyle(
        "CardSub",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=7.5,
        leading=10,
        textColor=colors.HexColor("#475569"),
    )
    glossary_style = ParagraphStyle(
        "GlossaryCell",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8,
        leading=11,
        textColor=colors.HexColor("#334155"),
    )

    tone_hex = {
        "green": "#15803D",
        "amber": "#B45309",
        "red": "#B91C1C",
        "blue": "#1D4ED8",
        "slate": "#475569",
    }

    story: list[Any] = []
    usable_width = 7.4 * inch

    # 1. Personalized Header
    story.append(Paragraph(xml_escape(view["title"]), title_style))
    story.append(
        Paragraph(
            f"<b>Date:</b> {xml_escape(view['generated_at_friendly'])}",
            meta_style,
        )
    )
    story.append(
        Paragraph(
            f"<b>Prepared for:</b> {xml_escape(view['prepared_for'])}",
            meta_style,
        )
    )
    story.append(Spacer(1, 8))

    # 2. Overall Health Verdict Banner (Color-Coded Traffic-Light Box)
    verdict = view["verdict"]
    verdict_heading_style = ParagraphStyle(
        "VerdictHead",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=11,
        leading=14,
        textColor=colors.HexColor(verdict["text_hex"]),
        spaceAfter=3,
    )
    verdict_body_style = ParagraphStyle(
        "VerdictBody",
        parent=body_style,
        fontSize=9.2,
        leading=13,
        textColor=colors.HexColor("#1E293B"),
    )
    verdict_content = [
        Paragraph(
            f"OVERALL HEALTH VERDICT: {xml_escape(verdict['label'].upper())}  ({verdict['score']}/100)",
            verdict_heading_style,
        ),
        Paragraph(xml_escape(verdict["summary"]), verdict_body_style),
    ]
    verdict_table = Table([[verdict_content]], colWidths=[usable_width])
    verdict_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(verdict["bg_hex"])),
                ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor(verdict["border_hex"])),
                ("LINEBEFORE", (0, 0), (0, -1), 4.5, colors.HexColor(verdict["accent_hex"])),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (-1, -1), 9),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
            ]
        )
    )
    story.append(verdict_table)
    story.append(Spacer(1, 10))

    # 3. At-a-Glance Health Cards (4 Metrics)
    card_cells: list[Any] = []
    for card in view["cards"]:
        val_color = tone_hex.get(card["tone"], "#0F172A")
        val_style = ParagraphStyle(
            f"CardVal_{card['label']}",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=10.5,
            leading=13.5,
            textColor=colors.HexColor(val_color),
            spaceBefore=2,
            spaceAfter=2,
        )
        card_cells.append(
            [
                Paragraph(xml_escape(card["label"].upper()), card_label_style),
                Paragraph(xml_escape(card["value"]), val_style),
                Paragraph(xml_escape(card["subtitle"]), card_sub_style),
            ]
        )

    cards_table = Table([card_cells], colWidths=[usable_width / 4.0] * 4)
    cards_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
                ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#CBD5E1")),
                ("INNERGRID", (0, 0), (-1, -1), 0.6, colors.HexColor("#CBD5E1")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ]
        )
    )
    story.append(cards_table)
    story.append(Spacer(1, 8))

    # 4. Devices on Your Network (4-column table)
    story.append(Paragraph("Devices on Your Network", section_style))
    dev_rows: list[list[Any]] = [["Device", "Type", "Status", "Connection Quality"]]
    for d in view["devices"]:
        status_color = "#15803D" if d["is_online"] else "#B91C1C"
        name_html = f"<b>{xml_escape(d['name'])}</b>" if (d["is_local"] or d["is_gateway"]) else xml_escape(d["name"])
        dev_rows.append(
            [
                Paragraph(name_html, cell_style),
                Paragraph(xml_escape(d["type"]), cell_style),
                Paragraph(f"<font color='{status_color}'><b>{xml_escape(d['status'])}</b></font>", cell_style),
                Paragraph(xml_escape(d["quality"]), cell_style),
            ]
        )
    if len(dev_rows) == 1:
        dev_rows.append(
            [
                Paragraph("No devices recorded yet", cell_style),
                Paragraph("-", cell_style),
                Paragraph("-", cell_style),
                Paragraph("Not Tested Yet", cell_style),
            ]
        )

    dev_table = Table(
        dev_rows,
        colWidths=[2.35 * inch, 2.05 * inch, 1.05 * inch, 1.95 * inch],
        repeatRows=1,
    )
    dev_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E293B")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 8.5),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(dev_table)
    story.append(Spacer(1, 8))

    # 5. Recommended Steps for You (Prioritized & Grouped)
    story.append(Paragraph("Recommended Steps for You", section_style))
    priority_colors = {
        "Urgent": ("#B91C1C", "#FEE2E2"),
        "Recommended": ("#B45309", "#FEF3C7"),
        "Good to Know": ("#1D4ED8", "#EFF6FF"),
    }

    if not view["step_groups"]:
        story.append(
            Paragraph(
                "Everything looks good right now — no extra steps are needed.",
                body_style,
            )
        )
    else:
        for grp in view["step_groups"]:
            grp_rows: list[list[Any]] = []
            grp_styles: list[tuple[Any, ...]] = [
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#E2E8F0")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
            for idx, item in enumerate(grp["items"]):
                p_fg, p_bg = priority_colors.get(item["priority"], ("#334155", "#F1F5F9"))
                badge = Paragraph(
                    f"<font color='{p_fg}'><b>{xml_escape(item['priority'])}</b></font>",
                    ParagraphStyle(
                        f"Prio_{idx}",
                        parent=cell_style,
                        fontSize=8,
                        leading=10.5,
                    ),
                )
                step_desc = Paragraph(
                    f"<b>{xml_escape(item['title'])}</b> — {xml_escape(item['instruction'])}",
                    cell_style,
                )
                grp_rows.append([badge, step_desc])
                grp_styles.append(("BACKGROUND", (0, idx), (0, idx), colors.HexColor(p_bg)))
                grp_styles.append(("BACKGROUND", (1, idx), (1, idx), colors.white))

            grp_table = Table(grp_rows, colWidths=[1.15 * inch, usable_width - 1.15 * inch])
            grp_table.setStyle(TableStyle(grp_styles))
            story.append(KeepTogether([Paragraph(xml_escape(grp["group"]), group_style), grp_table, Spacer(1, 5)]))

    story.append(Spacer(1, 8))

    # 6. Mini Glossary Footer (4 terms)
    glossary_rows: list[list[Any]] = [
        [
            Paragraph(
                "<b>Quick Terms Guide</b>",
                ParagraphStyle("GlossTitle", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=9, leading=12, textColor=colors.HexColor("#0F172A")),
            )
        ]
    ]
    for item in view["glossary"]:
        glossary_rows.append(
            [
                Paragraph(
                    f"<b>{xml_escape(item['term'])}:</b> {xml_escape(item['definition'])}",
                    glossary_style,
                )
            ]
        )

    glossary_table = Table(glossary_rows, colWidths=[usable_width])
    glossary_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
                ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#CBD5E1")),
                ("LINEBELOW", (0, 0), (-1, 0), 0.5, colors.HexColor("#CBD5E1")),
                ("LEFTPADDING", (0, 0), (-1, -1), 9),
                ("RIGHTPADDING", (0, 0), (-1, -1), 9),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(KeepTogether([glossary_table]))

    doc.build(story)


def _generate_pdf_file(report_row: DiagnosticReport, payload: dict[str, Any], output_path: str) -> None:
    """Render a multi-page styled Diagnostic & Security PDF report using ReportLab Platypus."""
    from reportlab.lib import colors  # type: ignore[import-untyped]
    from reportlab.lib.pagesizes import letter  # type: ignore[import-untyped]
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet  # type: ignore[import-untyped]
    from reportlab.lib.units import inch  # type: ignore[import-untyped]
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle  # type: ignore[import-untyped]

    doc = SimpleDocTemplate(
        output_path,
        pagesize=letter,
        leftMargin=0.55 * inch,
        rightMargin=0.55 * inch,
        topMargin=0.55 * inch,
        bottomMargin=0.55 * inch,
        title=report_row.title,
        author="NetPulse — WVSU CICT CCS 234",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "NocTitle",
        parent=styles["Heading1"],
        fontSize=16,
        leading=20,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "NocSubtitle",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#475569"),
        spaceAfter=12,
    )
    section_style = ParagraphStyle(
        "NocSection",
        parent=styles["Heading2"],
        fontSize=12,
        leading=15,
        textColor=colors.HexColor("#0284C7"),
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "NocBody",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor("#1E293B"),
        spaceAfter=8,
    )

    story: list[Any] = []

    # 1. Header & Metadata
    story.append(Paragraph(report_row.title, title_style))
    story.append(
        Paragraph(
            f"Generated: {payload['generated_at_readable']} | Interface: {report_row.interface_name} | "
            f"Local IP: {report_row.local_ip} | Network Range: {report_row.subnet_cidr} | Gateway: {report_row.gateway_ip}",
            subtitle_style,
        )
    )

    # 2. Executive Network Performance Summary
    story.append(Paragraph("1. Executive Network Performance Summary", section_style))
    story.append(Paragraph(report_row.summary_text, body_style))

    kpi_data = [
        ["Metric", "Value", "Metric", "Value"],
        [
            "Total Detected Devices",
            f"{report_row.total_devices} ({report_row.online_devices} Online)",
            "Average Subnet Latency",
            f"{report_row.avg_subnet_latency_ms} ms",
        ],
        [
            "Maximum Host Latency",
            f"{report_row.max_subnet_latency_ms} ms",
            "Overall Packet Loss",
            f"{report_row.overall_packet_loss_pct}%",
        ],
        [
            "Network Health & Security",
            f"{report_row.health_score}/100 (Grade {report_row.security_grade})",
            "Active CIDR Range",
            report_row.subnet_cidr,
        ],
    ]
    kpi_table = Table(kpi_data, colWidths=[1.8 * inch, 1.85 * inch, 1.8 * inch, 1.85 * inch])
    kpi_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("BACKGROUND", (0, 1), (-1, -1), colors.HexColor("#F8FAFC")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(kpi_table)
    story.append(Spacer(1, 8))

    # 3. Devices Detected Table (Feature 1 & 4)
    story.append(Paragraph("2. Discovered Subnet Devices Inventory", section_style))
    dev_rows = [["IP Address", "Hostname", "MAC Address", "Vendor (OUI)", "Method", "Status"]]
    for d in payload.get("devices_detected", []):
        dev_rows.append(
            [
                str(d.get("ip_address", "")),
                str(d.get("hostname", ""))[:24],
                str(d.get("mac_address", "")),
                str(d.get("vendor", ""))[:22],
                str(d.get("discovery_method", "")),
                "ONLINE" if d.get("is_online") else "OFFLINE",
            ]
        )
    if len(dev_rows) == 1:
        dev_rows.append(["No devices recorded", "-", "-", "-", "-", "-"])

    dev_table = Table(
        dev_rows,
        colWidths=[1.15 * inch, 1.55 * inch, 1.3 * inch, 1.5 * inch, 1.0 * inch, 0.8 * inch],
    )
    dev_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F1F5F9")]),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("PADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(dev_table)
    story.append(Spacer(1, 8))

    # 4. Ping Results & Network Statistics Table (Features 2, 3 & 4)
    story.append(Paragraph("3. Ping Results & Network QoS Statistics", section_style))
    ping_rows = [["Hostname", "IP Address", "Min RTT", "Average Latency", "Maximum Latency", "Jitter", "Packet Loss"]]
    for s in payload.get("ping_results", []):
        ping_rows.append(
            [
                str(s.get("hostname", ""))[:24],
                str(s.get("ip_address", "")),
                f"{s.get('min_latency_ms', 0.0)} ms",
                f"{s.get('avg_latency_ms', 0.0)} ms",
                f"{s.get('max_latency_ms', 0.0)} ms",
                f"{s.get('jitter_ms', 0.0)} ms",
                f"{s.get('packet_loss_pct', 0.0)}%",
            ]
        )
    if len(ping_rows) == 1:
        ping_rows.append(["No ping records", "-", "-", "-", "-", "-", "-"])

    ping_table = Table(
        ping_rows,
        colWidths=[1.55 * inch, 1.15 * inch, 0.85 * inch, 1.05 * inch, 1.05 * inch, 0.8 * inch, 0.85 * inch],
    )
    ping_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0284C7")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("PADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(ping_table)
    story.append(Spacer(1, 8))

    # 5. Open TCP/UDP Ports & Service Banners Table (Bonus Port Scanner)
    story.append(Paragraph("4. Open TCP/UDP Ports & Service Banners", section_style))
    cell_style = ParagraphStyle("PortCell", parent=styles["Normal"], fontSize=7.5, leading=9.5)
    port_rows: list[list[Any]] = [
        ["Host IP", "Port / Proto", "Service", "Banner", "OSI Layer Mapping", "Risk"]
    ]
    for p in payload.get("open_ports", []):
        port_rows.append(
            [
                str(p.get("ip_address", "")),
                f"{p.get('port', '')}/{p.get('protocol', 'TCP')}",
                str(p.get("service_name", ""))[:20],
                Paragraph(str(p.get("banner") or "--")[:120], cell_style),
                Paragraph(str(p.get("osi_layer") or "--")[:120], cell_style),
                str(p.get("risk_level", "LOW")),
            ]
        )
    if len(port_rows) == 1:
        port_rows.append(["No open ports scanned", "-", "-", "-", "-", "-"])

    port_table = Table(
        port_rows,
        colWidths=[1.05 * inch, 0.8 * inch, 1.05 * inch, 1.65 * inch, 1.95 * inch, 0.8 * inch],
    )
    port_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0284C7")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("PADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(port_table)
    story.append(Spacer(1, 8))

    # 6. Security Recommendations Summary (Feature 5)
    story.append(Paragraph("5. Security & Connectivity Recommendations", section_style))
    sec_rows = [["Category", "Severity", "Target", "Finding & Actionable Recommendation"]]
    for a in payload.get("security_recommendations", []):
        cell_p = Paragraph(
            f"<b>{a.get('title', '')}</b><br/>{a.get('recommendation', '')}",
            ParagraphStyle("SecCell", parent=styles["Normal"], fontSize=7.5, leading=10),
        )
        sec_rows.append(
            [
                str(a.get("category", "")),
                str(a.get("severity", "")),
                str(a.get("target_ip", "")),
                cell_p,
            ]
        )

    sec_table = Table(sec_rows, colWidths=[1.1 * inch, 0.8 * inch, 1.1 * inch, 4.3 * inch])
    sec_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F1F5F9")]),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("PADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(sec_table)

    doc.build(story)


def generate_diagnostic_report(session: Session, title: str | None = None) -> dict[str, Any]:
    """Generate a full Feature 4 Diagnostic Report snapshot and build its ReportLab PDF."""
    now = datetime.now(timezone.utc)
    nic_info = get_network_interfaces()["active_interface"]

    # Ensure Security Recommendations & Admin Overview are evaluated BEFORE loading ORM rows
    # (either may commit on fresh DBs, which would otherwise expire previously loaded SQLModel rows)
    from app.services.admin_control import get_admin_overview

    admin_overview = get_admin_overview(session)
    sec_eval = evaluate_network_security(session)

    devices = session.exec(select(DiscoveredDevice)).all()
    qos_stats = session.exec(select(HostQoSStats)).all()
    open_ports = session.exec(select(PortScanResult).where(PortScanResult.state == "OPEN")).all()
    alerts = session.exec(select(SecurityAlert)).all()

    total_devs = len(devices)
    online_devs = sum(1 for d in devices if d.is_online)

    active_rtts = [q.avg_latency_ms for q in qos_stats if q.avg_latency_ms > 0]
    max_rtts = [q.max_latency_ms for q in qos_stats if q.max_latency_ms > 0]
    losses = [q.packet_loss_pct for q in qos_stats]

    avg_subnet_rtt = round(sum(active_rtts) / len(active_rtts), 2) if active_rtts else 0.0
    max_subnet_rtt = round(max(max_rtts), 2) if max_rtts else 0.0
    overall_loss = round(sum(losses) / len(losses), 2) if losses else 0.0

    health_score = sec_eval["security_score"]
    grade = sec_eval["security_grade"]

    summary_text = (
        f"On {now.strftime('%Y-%m-%d %H:%M:%S UTC')}, NetPulse audited interface '{nic_info['interface_name']}' "
        f"(Local IP {nic_info['local_ip']}, Subnet Range {nic_info['subnet_cidr']}, Gateway {nic_info['gateway_ip']}). "
        f"A total of {total_devs} device(s) were cataloged ({online_devs} online, {total_devs - online_devs} unreachable). "
        f"Across {len(qos_stats)} tested host(s), average network latency measured {avg_subnet_rtt} ms "
        f"(maximum {max_subnet_rtt} ms) with {overall_loss}% aggregate packet loss. "
        f"Security posture scored {health_score}/100 (Grade {grade}) with {len(alerts)} actionable recommendation(s)."
    )

    payload = {
        "generated_at": now.isoformat(),
        "generated_at_readable": now.strftime("%Y-%m-%d %H:%M:%S UTC"),
        "network_interface": nic_info,
        "performance_summary": {
            "total_devices": total_devs,
            "online_devices": online_devs,
            "offline_devices": max(0, total_devs - online_devs),
            "avg_subnet_latency_ms": avg_subnet_rtt,
            "max_subnet_latency_ms": max_subnet_rtt,
            "overall_packet_loss_pct": overall_loss,
            "health_score": health_score,
            "security_grade": grade,
            "open_ports_total": len(open_ports),
            "summary_text": summary_text,
        },
        "devices_detected": [d.model_dump(mode="json") for d in devices],
        "ping_results": [q.model_dump(mode="json") for q in qos_stats],
        "open_ports": [p.model_dump(mode="json") for p in open_ports],
        "security_recommendations": [a.model_dump(mode="json") for a in alerts],
        "admin_control": {
            "gateway": admin_overview["gateway"],
            "summary": admin_overview["summary"],
            "policies": admin_overview["policies"],
            "dns_rules": admin_overview["dns_rules"],
        },
    }

    report_row = DiagnosticReport(
        created_at=now,
        title=title or f"NetPulse Diagnostic Report — {nic_info['subnet_cidr']}",
        interface_name=nic_info["interface_name"],
        local_ip=nic_info["local_ip"],
        subnet_cidr=nic_info["subnet_cidr"],
        gateway_ip=nic_info["gateway_ip"],
        total_devices=total_devs,
        online_devices=online_devs,
        avg_subnet_latency_ms=avg_subnet_rtt,
        max_subnet_latency_ms=max_subnet_rtt,
        overall_packet_loss_pct=overall_loss,
        health_score=health_score,
        security_grade=grade,
        summary_text=summary_text,
        report_payload_json=json.dumps(payload),
        pdf_path="",
    )
    session.add(report_row)
    session.commit()
    session.refresh(report_row)

    pdf_file = REPORTS_DIR / f"NetPulse_Report_{report_row.id}.pdf"
    simple_pdf_file = REPORTS_DIR / f"NetPulse_Simple_Report_{report_row.id}.pdf"
    if simple_pdf_file.exists():
        simple_pdf_file.unlink(missing_ok=True)
    _generate_pdf_file(report_row, payload, str(pdf_file))
    report_row.pdf_path = str(pdf_file)
    session.add(report_row)
    session.commit()
    session.refresh(report_row)

    return {
        "report": report_row.model_dump(mode="json"),
        "payload": payload,
    }


def export_report_csv(report_row: DiagnosticReport) -> str:
    """Export report's Detected Devices and Ping Statistics as a unified CSV string."""
    payload = json.loads(report_row.report_payload_json or "{}")
    output = io.StringIO()
    writer = csv.writer(output)

    writer.writerow(["# NetPulse — Network Diagnostic & Performance Report"])
    writer.writerow(["Report Title", report_row.title])
    writer.writerow(["Date & Time", report_row.created_at.isoformat()])
    writer.writerow(["Interface", report_row.interface_name, "Local IP", report_row.local_ip, "CIDR", report_row.subnet_cidr])
    writer.writerow(["Health Score", f"{report_row.health_score}/100 ({report_row.security_grade})", "Summary", report_row.summary_text])
    writer.writerow([])

    writer.writerow(["[SECTION 1: DEVICES DETECTED]"])
    writer.writerow(["IP Address", "Hostname", "MAC Address", "Vendor", "OS Guess", "Method", "Status", "Last RTT (ms)", "Open Ports"])
    for d in payload.get("devices_detected", []):
        writer.writerow(
            [
                d.get("ip_address"),
                d.get("hostname"),
                d.get("mac_address"),
                d.get("vendor"),
                d.get("os_guess"),
                d.get("discovery_method"),
                "ONLINE" if d.get("is_online") else "OFFLINE",
                d.get("last_rtt_ms"),
                d.get("open_ports_summary"),
            ]
        )
    writer.writerow([])

    writer.writerow(["[SECTION 2: PING RESULTS & NETWORK STATISTICS]"])
    writer.writerow(["Hostname", "IP Address", "Min Latency (ms)", "Average Latency (ms)", "Maximum Latency (ms)", "Jitter (ms)", "Packet Loss (%)", "Packets Sent", "Packets Received", "Method"])
    for q in payload.get("ping_results", []):
        writer.writerow(
            [
                q.get("hostname"),
                q.get("ip_address"),
                q.get("min_latency_ms"),
                q.get("avg_latency_ms"),
                q.get("max_latency_ms"),
                q.get("jitter_ms"),
                q.get("packet_loss_pct"),
                q.get("packets_sent"),
                q.get("packets_received"),
                q.get("ping_method"),
            ]
        )
    writer.writerow([])

    writer.writerow(["[SECTION 3: SECURITY RECOMMENDATIONS]"])
    writer.writerow(["Category", "Severity", "Target IP", "Title", "Recommendation", "Remediation Command"])
    for a in payload.get("security_recommendations", []):
        writer.writerow(
            [
                a.get("category"),
                a.get("severity"),
                a.get("target_ip"),
                a.get("title"),
                a.get("recommendation"),
                a.get("remediation_command"),
            ]
        )
    writer.writerow([])

    writer.writerow(["[SECTION 4: OPEN TCP/UDP PORTS]"])
    writer.writerow(["Host IP", "Port", "Protocol", "State", "Service Name", "Banner", "OSI Layer", "Risk Level"])
    for p in payload.get("open_ports", []):
        writer.writerow(
            [
                p.get("ip_address"),
                p.get("port"),
                p.get("protocol"),
                p.get("state"),
                p.get("service_name"),
                p.get("banner"),
                p.get("osi_layer"),
                p.get("risk_level"),
            ]
        )

    writer.writerow([])
    admin_ctl = payload.get("admin_control") or {}
    admin_policies = admin_ctl.get("policies") or []
    if admin_policies:
        writer.writerow(["[SECTION 5: ISP & NETWORK ADMIN POLICIES]"])
        writer.writerow(["IP Address", "MAC Address", "Alias", "ACL Status", "Effective Access", "Disconnected", "Down Cap (kbps)", "Up Cap (kbps)", "Static DHCP", "Schedule"])
        for pol in admin_policies:
            writer.writerow(
                [
                    pol.get("ip_address"),
                    pol.get("mac_address"),
                    pol.get("custom_alias") or "",
                    pol.get("acl_status"),
                    pol.get("effective_access"),
                    "YES" if pol.get("is_disconnected") else "NO",
                    pol.get("download_limit_kbps") or "",
                    pol.get("upload_limit_kbps") or "",
                    pol.get("static_dhcp_ip") or "",
                    f"{pol.get('allowed_start_hour')}:00-{pol.get('allowed_end_hour')}:00" if pol.get("schedule_enabled") else "OFF",
                ]
            )

    return output.getvalue()

