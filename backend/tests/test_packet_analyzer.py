"""Tests for Course Topic 7 & Bonus Feature 6: Wireshark .pcap Analyzer & OSI Dissector."""
import json
from pathlib import Path
from scapy.all import ARP, DNS, DNSQR, ICMP, IP, TCP, UDP, Ether, Raw  # type: ignore[import-untyped]
from scapy.utils import wrpcap  # type: ignore[import-untyped]
from sqlmodel import Session
from app.models.packet import PcapCaptureSession
from app.services.packet_analyzer import (
    compute_protocol_breakdown,
    dissect_scapy_packet,
    load_pcap_session,
    validate_bpf_filter,
)


def _make_unit_test_frames() -> list:
    return [
        Ether(src="00:11:22:33:44:55", dst="ff:ff:ff:ff:ff:ff") / ARP(op=1, psrc="127.0.0.1", pdst="127.0.0.2"),
        Ether() / IP(src="127.0.0.1", dst="127.0.0.2") / ICMP(type=8, seq=1),
        Ether() / IP(src="127.0.0.1", dst="127.0.0.2") / UDP(sport=53000, dport=53) / DNS(rd=1, qd=DNSQR(qname="example.local")),
        Ether() / IP(src="127.0.0.1", dst="127.0.0.2") / TCP(sport=51000, dport=80, flags="PA") / Raw(load=b"GET / HTTP/1.1\r\nHost: localhost\r\n\r\n"),
    ]


def test_osi_dissection_and_hex_dump() -> None:
    pkts = _make_unit_test_frames()
    dissected = [dissect_scapy_packet(p, i + 1) for i, p in enumerate(pkts)]
    protocols = {d.protocol for d in dissected}
    assert {"ARP", "ICMP", "DNS", "HTTP"} <= protocols
    assert "0000" in dissected[0].hex_dump
    assert validate_bpf_filter("tcp") == "tcp"
    assert validate_bpf_filter("all") == ""


def test_load_pcap_session_from_disk(db_session: Session, tmp_path: Path) -> None:
    pkts = _make_unit_test_frames()
    pcap_file = tmp_path / "unit_test.pcap"
    wrpcap(str(pcap_file), pkts)

    dissected = [dissect_scapy_packet(p, i + 1) for i, p in enumerate(pkts)]
    breakdown = compute_protocol_breakdown(dissected)

    cap = PcapCaptureSession(
        filename="unit_test.pcap",
        file_path=str(pcap_file),
        interface_name="Uploaded-File",
        bpf_filter="all",
        packet_count=len(dissected),
        capture_source="UPLOADED_PCAP",
        protocol_breakdown_json=json.dumps(breakdown),
    )
    db_session.add(cap)
    db_session.commit()
    db_session.refresh(cap)

    loaded = load_pcap_session(db_session, cap.id)  # type: ignore[arg-type]
    assert len(loaded["packets"]) == len(pkts)
    assert loaded["protocol_breakdown"] == breakdown

