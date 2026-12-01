# NetPulse NOC: Milestone 2 Progress Report & System Design Deliverables

**Institution:** West Visayas State University — College of Information and Communications Technology  
**Course:** CCS 234: Communications and Networking (Academic Year 2026–2027)  
**Milestone:** Deliverable 2 — Progress Report & System Design Specification (Week 15)  
**Student:** Dallas V. (Lead Developer / Student Researcher)  
**Adviser / Evaluator:** Prof. Orly Celis  
**Project Codename:** `NetPulse NOC` (`sir-orly`)

---

## Deliverables Package Directory

This folder contains the complete academic milestone submission package, including the formal 3-page progress report, vector/raster system design diagrams, and compiled PDF report:

| Filename | Format | Description |
| :--- | :---: | :--- |
| [`CCS234_PROGRESS_REPORT.md`](CCS234_PROGRESS_REPORT.md) | Markdown | Formal 3-Page Academic Progress Report formatted with embedded diagrams and traceability matrix. |
| [`CCS234_PROGRESS_REPORT.pdf`](CCS234_PROGRESS_REPORT.pdf) | Vector PDF | Compiled publication-ready PDF document built via ReportLab Platypus. |
| [`MERMAID_DIAGRAMS.md`](MERMAID_DIAGRAMS.md) | Mermaid Markdown | Pure Mermaid.js source code with custom CSS styling classes for live rendering in GitHub / VS Code. |
| [`01_network_architecture.png`](01_network_architecture.png) | High-Res PNG | **Figure 1:** 3-Tier Distributed System Architecture & 7-Layer OSI Reference Model Protocol Mapping (2560x1650 @ 300 DPI). |
| [`01_network_architecture.svg`](01_network_architecture.svg) | Scalable Vector | Vector SVG version of Figure 1 for infinite zoom and presentation slide embedding. |
| [`02_system_flowchart.png`](02_system_flowchart.png) | High-Res PNG | **Figure 2:** End-to-End System Operational Flowchart & Subsystem Data Pipeline (2560x1650 @ 300 DPI). |
| [`02_system_flowchart.svg`](02_system_flowchart.svg) | Scalable Vector | Vector SVG version of Figure 2 for documentation and slide decks. |
| [`03_use_case_diagram.png`](03_use_case_diagram.png) | High-Res PNG | **Figure 3:** Unified UML 2.5 Use Case Diagram with System Boundary, Actors, and `<<include>>` / `<<extend>>` Stereotypes (2560x1650 @ 300 DPI). |
| [`03_use_case_diagram.svg`](03_use_case_diagram.svg) | Scalable Vector | Vector SVG version of Figure 3. |

---

## Diagram 1: Network Architecture (`01_network_architecture.png` / `.svg`)

The Network Architecture diagram establishes the system's decoupled 3-tier client-server structure and maps its components directly to the 7-Layer OSI model:

### Key Architectural Components:
1. **Tier 1: Dual Presentation Layer**
   - **Next.js 16 Cyber-NOC Web Dashboard (Port 3000):** React 19, TypeScript, Tailwind CSS, dark Obsidian theme, Recharts live latency area spectrum, interactive React Flow subnet topology canvas, Wireshark 3-pane packet dissector, and one-click export portals.
   - **Native Python Tkinter Desktop Companion GUI (`backend/tkinter_gui.py`):** Standalone zero-dependency emergency diagnostic console designed to run out-of-the-box on standard lab workstations without Node.js or npm.
2. **Communication Protocol Bus:**
   - Asynchronous HTTP/REST APIs (Port 8000: `/api/discovery`, `/api/ping`, `/api/ports`, `/api/security`, `/api/reports`, `/api/wireshark`).
   - High-Frequency WebSocket Stream (`ws://localhost:8000/ws/monitor`) broadcasting live `psutil` network adapter throughput (`TX/RX kbps`) and real-time QoS telemetry every 2 seconds.
   - Direct In-Process Python Callbacks for the Tkinter Companion GUI.
3. **Tier 2: Python FastAPI High-Performance Backend Core (Port 8000)**
   - **Discovery Engine:** Smart NIC scorer, Scapy Layer 2 ARP broadcast (`Ether(dst="ff:ff:ff:ff:ff:ff")/ARP(pdst=subnet)`), `/24` subnet safety slicer, offline IEEE OUI vendor database (50,000+ entries), and reverse DNS resolution.
   - **Precision Ping & QoS Engine:** 3-tier ping ladder (Raw ICMP sockets -> Subprocess regex with `<1ms` normalization to `0.5ms` -> TCP-Ping handshake on ports 80/443/445/135/22).
   - **Asynchronous Port Scanner:** Non-blocking `asyncio` TCP/UDP socket pool with concurrency `Semaphore` and service banner grabbing (HTTP, SSH, FTP, SMTP, DNS).
   - **Wireshark Packet Dissector:** Scapy live sniffer, raw socket synthesizer fallback, 3-pane OSI dissector, 16-byte hex + ASCII inspector, and binary `.pcap` import/export.
   - **Deterministic Security Advisor:** 4-category rule engine flagging weak latency, unreachable drops, and risky open ports with automated copy-paste Windows Defender `netsh` and Linux `iptables` remediation commands, capped by a 0–100 Security Index.
   - **Report Compiler & Dispatcher:** Pure-Python ReportLab Platypus vector PDF generator, RFC 4180 CSV exporter, JSON feeds, and `aiosmtplib` async email dispatcher with an offline Local Outbox preview database.
4. **Tier 3: Persistence & Data Storage Layer**
   - **Primary Default:** Local SQLite 3 with Write-Ahead Logging (`backend/netpulse.db` WAL mode) for thread-safe concurrent transactions.
   - **Cloud Migration:** SQLModel ORM abstraction supporting hot-swappable PostgreSQL connection pooling (Neon DB / Supabase compatible).
5. **OSI & Physical Layer Integration:**
   - Direct binding to physical Wi-Fi (802.11ax/ac) and Gigabit Ethernet (GbE) network interface cards, gateway router (192.168.x.1), campus endpoints, and an offline 8-node Campus Lab simulation topology for air-gapped lab defense.

---

## Diagram 2: System Operational Flowchart (`02_system_flowchart.png` / `.svg`)

The System Operational Flowchart charts the deterministic execution lifecycle of the NetPulse NOC engine across five sequential phases:

```
[Phase 1: Environment Probe]
   │ • Query all network interfaces via psutil
   │ • Run Smart NIC Scoring algorithm (+70 Physical Wi-Fi/Eth, +75 Gateway Route, -65 Virtual/WSL/Docker)
   │ • Select highest-scoring active physical adapter (e.g., Wi-Fi, IP: 192.168.254.102)
   ▼
[Phase 2: CIDR & Safety Cap]
   │ • Extract IPv4 address and netmask from chosen adapter
   │ • Parse subnet CIDR prefix via ipaddress.IPv4Network
   │ • Decision: Is Prefix < /24 (e.g. /16 or /8 massive campus network)?
   │     - Yes: Slice to safe /24 (254 host limit) to prevent campus network scan lockup
   │     - No: Use native subnet mask
   ▼
[Phase 3: Multi-Tier Active Discovery]
   │ • Tier 1: Scapy Layer 2 ARP broadcast sweep (Ether/ARP who-has)
   │ • Decision: Admin privileges / Npcap raw socket available?
   │     - Yes: Capture ARP replies (IP + MAC address)
   │     - No: Fallback to Tier 2 (L3 ICMP + L4 TCP connect) & Tier 3 (OS 'arp -a' cache parser)
   │ • Offline IEEE OUI resolution for hardware manufacturer & reverse DNS hostname lookup
   │ • Persist discovered hosts in SQLite database
   ▼
[Phase 4: Precision Ping & QoS Telemetry]
   │ • Dispatch 4-probe QoS sequence per target node
   │ • 3-Tier Ping Fallback Ladder:
   │     1. icmplib Raw ICMP Echo Sockets
   │     2. OS subprocess ping with regex normalizing 'time<1ms' to 0.5ms (prevents division by zero)
   │     3. TCP-Ping 3-way handshake on ports 80/443/445/135/22 (bypasses Windows Defender ICMP drops)
   │ • Calculate QoS statistics: Min RTT, Avg RTT, Max RTT, Jitter (Sample Std Dev), and Packet Loss %
   │ • Run asynchronous TCP socket scanner with concurrency semaphore & banner grabbing
   ▼
[Phase 5: Security Advisory, Remediation & Dissemination]
   │ • Evaluate deterministic heuristic rules (Latency >100ms, Loss >5%, 100% Unreachable, Risky Ports)
   │ • Synthesize copy-paste Windows 'netsh advfirewall' and Linux 'iptables' firewall rules
   │ • Calculate 0–100 Network Security Health Index and assign letter grade (A–F)
   │ • Stream telemetry via WebSocket to Next.js Web Dashboard & Tkinter GUI
   │ • Compile ReportLab vector PDF, RFC 4180 CSV, JSON feeds, and async SMTP alert
   │ • Loop continuous 2-second telemetry polling OR terminate session
```

---

## Diagram 3: Unified UML Use Case Diagram (`03_use_case_diagram.png` / `.svg`)

The UML 2.5 Use Case Diagram models the system boundaries, human and system actors, and functional interaction paths:

### Actors:
1. **Network Administrator / Operator (Primary Human Actor):** Initiates subnet discovery sweeps, inspects live packets, runs port scans, evaluates security advisories, and generates audit reports.
2. **Prof. Orly Celis / Academic Evaluator (Course Evaluator Actor):** Reviews rubric compliance, inspects generated ReportLab PDF documents, validates QoS statistical accuracy, and grades the campus simulation defense.
3. **Host OS Network Stack (Secondary System Actor):** Provides kernel network routing, OS ARP cache tables (`arp -a`), Npcap packet capture driver, and OS firewall rules (`netsh` / `iptables`).
4. **Campus Subnet Nodes (Secondary Hardware Actor):** Responds to Layer 2 ARP broadcasts, ICMP echo requests, and TCP handshake probes.

### Use Case Relationships:
- **UC-01 (Auto-Detect Active NIC & Subnet CIDR)** `<<include>>` **UC-02 (Multi-Tier Host Discovery Sweep)**
- **UC-02 (Multi-Tier Host Discovery Sweep)** `<<include>>` **UC-03 (Resolve IEEE OUI Vendor & Hostname)**
- **UC-04 (Multi-Protocol Precision Ping & QoS)** `<<include>>` **UC-10 (Rule-Based Security Advisor Audit)**
- **UC-08 (Wireshark 3-Pane Packet Dissection)** `<<extend>>` **UC-09 (Export & Import Native .pcap Files)**
- **UC-10 (Rule-Based Security Advisor Audit)** `<<include>>` **UC-11 (Synthesize Automated Firewall Rules)**
- **UC-13 (Generate Multi-Format Diagnostic Reports)** `<<extend>>` **UC-14 (Dispatch Asynchronous Email Notifications)**

---

## Regeneration Scripts

To regenerate all diagrams or recompile the academic PDF deliverable, execute the following commands from the project root:

```powershell
# 1. Regenerate high-resolution PNG (2560x1650 @ 300 DPI) and Vector SVG diagrams:
& ".\backend\.venv\Scripts\python.exe" "scripts\generate_diagrams.py"

# 2. Recompile the formal 3-page academic PDF progress report:
& ".\backend\.venv\Scripts\python.exe" "scripts\compile_progress_report_pdf.py"
```
