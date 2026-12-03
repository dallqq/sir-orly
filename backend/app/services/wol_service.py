"""Pure-Python Wake-on-LAN (WoL) IEEE 802.3 Magic Packet Sender."""
from __future__ import annotations

import ipaddress
import re
import socket
from typing import Any
from app.services.interface_detector import get_network_interfaces

MAC_REGEX = re.compile(r"^([0-9A-Fa-f]{2}[:\-]){5}[0-9A-Fa-f]{2}$")


def normalize_and_validate_mac(raw_mac: str) -> str:
    """Validate and normalize a MAC address to uppercase colon-separated format."""
    cleaned = (raw_mac or "").strip().upper().replace("-", ":")
    if not MAC_REGEX.match(cleaned):
        raise ValueError(f"Invalid MAC address format: '{raw_mac}'. Expected XX:XX:XX:XX:XX:XX.")
    if cleaned in ("00:00:00:00:00:00", "FF:FF:FF:FF:FF:FF"):
        raise ValueError(f"Cannot send Wake-on-LAN to placeholder or broadcast MAC '{cleaned}'.")
    first_octet = int(cleaned.split(":")[0], 16)
    if first_octet & 1:
        raise ValueError(f"Cannot send Wake-on-LAN to multicast MAC address '{cleaned}'.")
    return cleaned


def build_magic_packet(mac_address: str) -> bytes:
    """Build standard 102-byte WoL Magic Packet: 6x 0xFF followed by 16x 6-byte target MAC."""
    norm = normalize_and_validate_mac(mac_address)
    mac_bytes = bytes(int(octet, 16) for octet in norm.split(":"))
    return (b"\xff" * 6) + (mac_bytes * 16)


def send_wake_on_lan(mac_address: str, broadcast_ip: str | None = None, port: int = 9) -> dict[str, Any]:
    """Broadcast a 102-byte UDP Wake-on-LAN magic packet on the active LAN subnet."""
    norm_mac = normalize_and_validate_mac(mac_address)
    if not (1 <= port <= 65535):
        raise ValueError("WoL UDP port must be between 1 and 65535.")

    packet = build_magic_packet(norm_mac)
    targets: list[str] = []

    if broadcast_ip:
        targets.append(str(ipaddress.IPv4Address(broadcast_ip.strip())))
    else:
        try:
            active_nic = get_network_interfaces()["active_interface"]
            nic_bcast = active_nic.get("broadcast_address")
            if nic_bcast and nic_bcast != "--":
                targets.append(str(ipaddress.IPv4Address(nic_bcast)))
        except Exception:  # noqa: BLE001
            pass
        if "255.255.255.255" not in targets:
            targets.append("255.255.255.255")

    sent_targets: list[str] = []
    errors: list[str] = []

    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
        sock.settimeout(1.5)
        for dest in targets:
            try:
                sock.sendto(packet, (dest, port))
                sent_targets.append(f"{dest}:{port}")
            except OSError as exc:
                errors.append(f"{dest}:{port} ({exc})")

    return {
        "success": len(sent_targets) > 0,
        "mac_address": norm_mac,
        "packet_bytes": len(packet),
        "sent_to": sent_targets,
        "errors": errors,
        "magic_hex_preview": packet[:18].hex().upper() + "...",
    }
