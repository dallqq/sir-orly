"""
Compiles the CCS 234 Milestone Progress Report into an academic PDF document
using ReportLab Platypus with embedded diagram images.
Outputs: progress-report/CCS234_PROGRESS_REPORT.pdf
"""

from pathlib import Path
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Image as RLImage, Table, TableStyle, PageBreak, KeepTogether
)

OUTPUT_PDF = Path("progress-report/CCS234_PROGRESS_REPORT.pdf")
REPORT_MD = Path("CCS234_PROGRESS_REPORT.md")
DIAGRAMS_DIR = Path("progress-report")

def compile_pdf():
    doc = SimpleDocTemplate(
        str(OUTPUT_PDF),
        pagesize=letter,
        leftMargin=0.6 * inch,
        rightMargin=0.6 * inch,
        topMargin=0.6 * inch,
        bottomMargin=0.6 * inch,
        title="CCS 234 Progress Report - NetPulse NOC",
        author="Dallas V. - West Visayas State University",
    )

    styles = getSampleStyleSheet()

    # Custom typography styles
    style_inst = ParagraphStyle(
        "UnivHeader",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=13,
        leading=16,
        textColor=colors.HexColor("#0F172A"),
        alignment=1, # Center
    )
    style_dept = ParagraphStyle(
        "DeptHeader",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor("#334155"),
        alignment=1, # Center
    )
    style_title = ParagraphStyle(
        "DocTitle",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=12,
        leading=15,
        textColor=colors.HexColor("#0284C7"),
        alignment=1,
        spaceAfter=8,
    )
    style_h1 = ParagraphStyle(
        "SectionH1",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=11.5,
        leading=15,
        textColor=colors.HexColor("#0F172A"),
        spaceBefore=8,
        spaceAfter=4,
    )
    style_h2 = ParagraphStyle(
        "SectionH2",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=10,
        leading=13,
        textColor=colors.HexColor("#0369A1"),
        spaceBefore=6,
        spaceAfter=3,
    )
    style_body = ParagraphStyle(
        "BodyTextCustom",
        parent=styles["Normal"],
        fontName="Times-Roman",
        fontSize=9.5,
        leading=13.5,
        textColor=colors.HexColor("#1E293B"),
        alignment=4, # Justified
        spaceAfter=5,
    )
    style_body_bold = ParagraphStyle(
        "BodyBold",
        parent=style_body,
        fontName="Times-Bold",
    )
    style_caption = ParagraphStyle(
        "CaptionStyle",
        parent=styles["Normal"],
        fontName="Helvetica-Oblique",
        fontSize=8,
        leading=11,
        textColor=colors.HexColor("#475569"),
        alignment=1, # Center
        spaceBefore=2,
        spaceAfter=6,
    )
    style_table_cell = ParagraphStyle(
        "TableCell",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8,
        leading=10.5,
        textColor=colors.HexColor("#1E293B"),
    )
    style_table_header = ParagraphStyle(
        "TableHeader",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8.5,
        leading=11,
        textColor=colors.white,
        alignment=1,
    )

    story = []

    # =========================================================================
    # PAGE 1: SYSTEM DESIGN & ARCHITECTURAL FOUNDATION
    # =========================================================================
    story.append(Paragraph("WEST VISAYAS STATE UNIVERSITY", style_inst))
    story.append(Paragraph("COLLEGE OF INFORMATION AND COMMUNICATIONS TECHNOLOGY", style_inst))
    story.append(Paragraph("Department of Computer Science / Information Technology • La Paz, Iloilo City, Philippines", style_dept))
    story.append(Spacer(1, 4))
    story.append(Paragraph("COURSE TITLE: CCS 234 — COMMUNICATIONS AND NETWORKING", style_title))
    
    # Metadata Block Table
    meta_data = [
        [
            Paragraph("<b>Academic Year:</b> 2026–2027 (1st Sem)", style_table_cell),
            Paragraph("<b>Deliverable:</b> Milestone 2 (Week 15 Progress Report)", style_table_cell),
            Paragraph("<b>Submission Date:</b> November 17, 2026", style_table_cell)
        ],
        [
            Paragraph("<b>Project:</b> NetPulse NOC (sir-orly)", style_table_cell),
            Paragraph("<b>Student:</b> Dallas V. (Lead Developer)", style_table_cell),
            Paragraph("<b>Evaluator:</b> Prof. Orly Celis", style_table_cell)
        ]
    ]
    meta_table = Table(meta_data, colWidths=[2.4 * inch, 2.7 * inch, 2.1 * inch])
    meta_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
        ('BOX', (0, 0), (-1, -1), 0.75, colors.HexColor("#CBD5E1")),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
    ]))
    story.append(meta_table)
    story.append(Spacer(1, 6))

    story.append(Paragraph("1. Executive Overview & System Purpose", style_h1))
    story.append(Paragraph(
        "Modern local area networks (LANs) in academic laboratories, campus workgroups, and small enterprise environments face recurring operational vulnerabilities: undocumented rogue endpoints, AP client isolation, intermittent latency spikes, silent packet drops, and exposed high-risk network ports. The <b>NetPulse NOC System</b> is an individual capstone networking application engineered to bridge low-level network protocol programming with real-time Network Operations Center (NOC) telemetry and automated security diagnostics. The system achieves 100% operational fulfillment of all five (5) core syllabus requirements: (1) Automated Physical NIC Scoring &amp; Subnet CIDR Slicing; (2) 3-Tier Multi-Protocol Fallback Ping Engine; (3) Mathematically Rigorous QoS Telemetry (Min/Avg/Max RTT, RFC 3550-style IPDV Jitter, Loss %); (4) Pure-Python Multi-Format Diagnostic Report Compiler (ReportLab Vector PDF, RFC 4180 CSV, JSON); and (5) Deterministic 4-Category Security Advisor with Automated Firewall Hardening (Windows Defender <i>netsh</i> &amp; Linux <i>ufw</i>) and a 0–100 Security Index.",
        style_body
    ))

    story.append(Paragraph("2. System Design & Architectural Foundation", style_h1))
    story.append(Paragraph(
        "The system adheres to a decoupled 3-tier client-server architecture. Tier 1 provides user presentation via a Next.js 16 Light-mode NOC Web &amp; Tauri v2 Desktop Dashboard (Port 3000) featuring custom zero-dependency interactive SVG telemetry charts, an interactive SVG subnet topology canvas, Motion animations, and a Wireshark 3-pane packet dissector. Tier 2 comprises the Python FastAPI backend core (Port 8000) orchestrating Scapy L2 ARP sweeps, 3-tier ping sockets, asyncio TCP/UDP port auditing, and ReportLab PDF compiling. Tier 3 leverages SQLModel ORM with primary SQLite WAL local storage and hot-swappable PostgreSQL cloud pooling.",
        style_body
    ))

    # Figure 1: Network Architecture Diagram Image
    img_arch_path = str(DIAGRAMS_DIR / "01_network_architecture.png")
    if Path(img_arch_path).exists():
        story.append(RLImage(img_arch_path, width=7.2 * inch, height=3.6 * inch))
        story.append(Paragraph("<b>Figure 1.</b> NetPulse NOC 3-Tier Distributed System Architecture and 7-Layer OSI Reference Model Protocol Mapping.", style_caption))

    # Page Break for Page 2
    story.append(PageBreak())

    # =========================================================================
    # PAGE 2: OPERATIONAL FLOWCHART & USE CASE SPECIFICATION
    # =========================================================================
    story.append(Paragraph("2.2 System Operational Flowchart & Subsystem Data Pipeline", style_h1))
    story.append(Paragraph(
        "The operational lifecycle transitions deterministically across five sequential phases: (1) Environment probing and Smart NIC scoring; (2) Subnet CIDR calculation with /24 safety slicing to prevent campus network scan freezes; (3) Multi-tier active host discovery (Scapy L2 ARP -> L3 ICMP/L4 TCP -> OS ARP cache) with offline IEEE OUI vendor resolution; (4) Precision 3-tier ping QoS telemetry calculation; and (5) Deterministic security rule evaluation, firewall script synthesis, and multi-format dispatch.",
        style_body
    ))

    # Figure 2: Operational Flowchart Image
    img_flow_path = str(DIAGRAMS_DIR / "02_system_flowchart.png")
    if Path(img_flow_path).exists():
        story.append(RLImage(img_flow_path, width=7.2 * inch, height=3.3 * inch))
        story.append(Paragraph("<b>Figure 2.</b> End-to-End System Operational Flowchart detailing data pipelines and fallback decision ladders across Phases 1 through 5.", style_caption))

    story.append(Spacer(1, 4))
    story.append(Paragraph("2.3 Unified UML Use Case Specification", style_h1))
    story.append(Paragraph(
        "System actors comprise the Primary Human Administrator, the Academic Course Evaluator, the Host OS Network Stack (Npcap/raw sockets), and Campus Subnet Endpoints. Core operational use cases (UC-01 through UC-07) and advanced diagnostic capabilities (UC-08 through UC-14) are structured with explicit &lt;&lt;include&gt;&gt; and &lt;&lt;extend&gt;&gt; stereotypes.",
        style_body
    ))

    # Figure 3: UML Use Case Diagram Image
    img_uc_path = str(DIAGRAMS_DIR / "03_use_case_diagram.png")
    if Path(img_uc_path).exists():
        story.append(RLImage(img_uc_path, width=7.2 * inch, height=3.2 * inch))
        story.append(Paragraph("<b>Figure 3.</b> Unified UML Use Case Diagram specifying functional requirements, actor boundaries, and bonus subsystem extensions.", style_caption))

    # Page Break for Page 3
    story.append(PageBreak())

    # =========================================================================
    # PAGE 3: DELIVERABLES TRACEABILITY, TESTING & ROADMAP
    # =========================================================================
    story.append(Paragraph("3. Traceability Matrix of Completed Deliverables (Week 15 Status)", style_h1))
    story.append(Paragraph("As of Week 15, all five (5) core requirements and seven (7) innovation bonus features are <b>100% completed, verified, and operational</b> in the codebase:", style_body))

    status_data = [
        [
            Paragraph("Requirement", style_table_header),
            Paragraph("Syllabus Specification", style_table_header),
            Paragraph("Implementation Verification & Realized Output", style_table_header),
            Paragraph("Status", style_table_header),
        ],
        [
            Paragraph("<b>Core Feature 1</b>", style_table_cell),
            Paragraph("Local IP, Subnet, Active Devices", style_table_cell),
            Paragraph("Smart NIC scorer, CIDR /24 safety cap, Scapy L2 ARP + L3/L4 sweep, embedded offline IEEE OUI MAC vendor lookup, reverse DNS.", style_table_cell),
            Paragraph("<font color='#059669'><b>100% [OK]</b></font>", style_table_cell),
        ],
        [
            Paragraph("<b>Core Feature 2</b>", style_table_cell),
            Paragraph("Ping Devices, Response Time, Loss %", style_table_cell),
            Paragraph("3-tier ping fallback (icmplib, cross-platform OS subprocess with &lt;1ms normalization to 0.5ms, TCP-Ping handshake).", style_table_cell),
            Paragraph("<font color='#059669'><b>100% [OK]</b></font>", style_table_cell),
        ],
        [
            Paragraph("<b>Core Feature 3</b>", style_table_cell),
            Paragraph("Network Statistics & QoS Math", style_table_cell),
            Paragraph("Calculates Min, Avg, Max RTT, RFC 3550-style IPDV Jitter (mean consecutive RTT delta), and Packet Loss %. SQLModel persistence.", style_table_cell),
            Paragraph("<font color='#059669'><b>100% [OK]</b></font>", style_table_cell),
        ],
        [
            Paragraph("<b>Core Feature 4</b>", style_table_cell),
            Paragraph("Diagnostic Report Generator", style_table_cell),
            Paragraph("Multi-format exporter: Pure-Python ReportLab vector PDF with executive &amp; open port tables, RFC 4180 CSV, and structured JSON.", style_table_cell),
            Paragraph("<font color='#059669'><b>100% [OK]</b></font>", style_table_cell),
        ],
        [
            Paragraph("<b>Core Feature 5</b>", style_table_cell),
            Paragraph("Security Recommendations", style_table_cell),
            Paragraph("4-category rule engine: weak latency, unreachable drops, risky TCP/UDP ports with netsh/ufw scripts, 0-100 score.", style_table_cell),
            Paragraph("<font color='#059669'><b>100% [OK]</b></font>", style_table_cell),
        ],
        [
            Paragraph("<b>Bonus 1</b>", style_table_cell),
            Paragraph("Dashboard Charts &amp; Topology", style_table_cell),
            Paragraph("Next.js 16 Light-mode NOC Web &amp; Tauri v2 Desktop Dashboard with custom SVG telemetry charts and interactive SVG subnet topology.", style_table_cell),
            Paragraph("<font color='#059669'><b>100% [OK]</b></font>", style_table_cell),
        ],
        [
            Paragraph("<b>Bonus 2 &amp; 3</b>", style_table_cell),
            Paragraph("PDF Export &amp; Email Alerts", style_table_cell),
            Paragraph("Pure-Python vector PDF generation + async SMTP alert dispatcher (aiosmtplib) paired with an offline Local Outbox database.", style_table_cell),
            Paragraph("<font color='#059669'><b>100% [OK]</b></font>", style_table_cell),
        ],
        [
            Paragraph("<b>Bonus 4 &amp; 5</b>", style_table_cell),
            Paragraph("Port Scanner &amp; Wireshark PCAP", style_table_cell),
            Paragraph("Async TCP/UDP socket port scanner + Wireshark 3-pane packet dissector, 16-byte hex inspector, and .pcap import/export.", style_table_cell),
            Paragraph("<font color='#059669'><b>100% [OK]</b></font>", style_table_cell),
        ],
        [
            Paragraph("<b>Bonus 6 &amp; 7</b>", style_table_cell),
            Paragraph("Real-Time Monitor &amp; Cloud DB", style_table_cell),
            Paragraph("FastAPI WebSocket (/ws/monitor) streaming TX/RX bandwidth every 2s + hybrid SQLModel supporting SQLite WAL and PostgreSQL.", style_table_cell),
            Paragraph("<font color='#059669'><b>100% [OK]</b></font>", style_table_cell),
        ],
    ]

    status_table = Table(status_data, colWidths=[1.1 * inch, 1.8 * inch, 3.4 * inch, 0.9 * inch])
    status_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#0F172A")),
        ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
        ('ALIGN', (3, 1), (3, -1), 'CENTER'),
        ('BOX', (0, 0), (-1, -1), 0.75, colors.HexColor("#334155")),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
        ('TOPPADDING', (0, 0), (-1, -1), 2.5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5),
    ]))
    story.append(status_table)
    story.append(Spacer(1, 6))

    story.append(Paragraph("4. Roadmap to Final Submission (Week 16 Milestones)", style_h1))
    
    roadmap_data = [
        [Paragraph("Task ID", style_table_header), Paragraph("Milestone Activity Description", style_table_header), Paragraph("Target Date", style_table_header), Paragraph("Target Output Deliverable", style_table_header)],
        [Paragraph("<b>T-01</b>", style_table_cell), Paragraph("Final Technical Report (8–12 Pages, Chapters 1–5 expanded)", style_table_cell), Paragraph("Dec 1, 2026", style_table_cell), Paragraph("DOCUMENTATION_FINAL.pdf (TNR 12pt)", style_table_cell)],
        [Paragraph("<b>T-02</b>", style_table_cell), Paragraph("Presentation Slide Deck (10–15 Slides for oral defense)", style_table_cell), Paragraph("Dec 3, 2026", style_table_cell), Paragraph("PRESENTATION.pptx / .pdf", style_table_cell)],
        [Paragraph("<b>T-03</b>", style_table_cell), Paragraph("Demonstration Video Recording (5–10 min in formal attire)", style_table_cell), Paragraph("Dec 4, 2026", style_table_cell), Paragraph("VIDEO_DEMO.mp4 (High Definition)", style_table_cell)],
        [Paragraph("<b>T-04</b>", style_table_cell), Paragraph("Final Archive Packaging (SourceCode, Presentation, VideoDemo)", style_table_cell), Paragraph("Dec 4, 2026", style_table_cell), Paragraph("LASTNAME_FIRSTNAME_FINALPROJECT.zip", style_table_cell)],
        [Paragraph("<b>T-05</b>", style_table_cell), Paragraph("Oral Project Defense & Live Software Demonstration", style_table_cell), Paragraph("Dec 8–10, 2026", style_table_cell), Paragraph("Faculty Panel Live Defense & Grading", style_table_cell)],
    ]
    roadmap_table = Table(roadmap_data, colWidths=[0.8 * inch, 3.6 * inch, 1.0 * inch, 1.8 * inch])
    roadmap_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#0284C7")),
        ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
        ('ALIGN', (0, 1), (0, -1), 'CENTER'),
        ('ALIGN', (2, 1), (2, -1), 'CENTER'),
        ('BOX', (0, 0), (-1, -1), 0.75, colors.HexColor("#334155")),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
        ('TOPPADDING', (0, 0), (-1, -1), 2.5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5),
    ]))
    story.append(roadmap_table)
    story.append(Spacer(1, 8))

    story.append(Paragraph(
        "<b>Student Developer Certification:</b> I hereby certify that the technical details and architecture presented in this progress report accurately reflect the current operational state of the NetPulse NOC project. All five core modules and seven bonus features are fully functional on physical hardware.",
        style_caption
    ))

    doc.build(story)
    print(f"Academic PDF Progress Report generated: {OUTPUT_PDF}")

if __name__ == "__main__":
    compile_pdf()
