# Network Monitoring & Performance Analysis System

> **Course:** CCS 234 — Communications and Networking (West Visayas State University — CICT)  
> **Final Project Codename:** `NetPulse NOC` (`sir-orly`)  
> **Architecture:** Pure Python Network Engine (`FastAPI` + `Sockets` + `Scapy`) + Next.js 16 NOC Web & Tauri v2 Desktop Dashboard

---

## Executive Overview

**NetPulse NOC** is a full-stack **Network Monitoring, Traffic Inspection, and Security Diagnostic Platform** engineered to satisfy 100% of the **CCS 234 Final Project** specifications and innovation bonus features.

Designed with an **offline-first and multi-environment architecture**, NetPulse NOC works out-of-the-box across varied conditions: home Wi-Fi networks, campus Ethernet/hotspot LANs, and air-gapped offline environments without requiring external web APIs.

```
┌────────────────────────────────────────────────────────────────────────┐
│          Next.js 16 NOC Web & Tauri v2 Desktop Dashboard               │
│       (Port 3000 — Clean Light Telemetry UI · Custom SVG Charts)       │
└──────────────────────────────────▲─────────────────────────────────────┘
                                   │ REST / WebSockets
┌──────────────────────────────────┴─────────────────────────────────────┐
│              Python FastAPI Networking Engine (Port 8000)              │
├────────────────────────────────────────────────────────────────────────┤
│ • Layer 2 ARP Broadcast Sweep (Scapy) & Layer 3/4 Fallback Probing     │
│ • 3-Tier Multi-Protocol Ping Engine (Raw ICMP · OS Ping · TCP-Ping)    │
│ • Async TCP/UDP Socket Port Scanner & Service Banner Grabbing          │
│ • Wireshark Live Sniffer (Scapy/Npcap), 3-Pane OSI Dissector & .pcap   │
│ • 4-Category Deterministic Security & Connectivity Rule Engine         │
│ • Pure-Python ReportLab PDF, CSV & JSON Diagnostic Report Generator    │
│ • Asynchronous SMTP Email Alerts with Local Outbox Demo Preview        │
│ • Hybrid Database Engine: Local SQLite WAL & Cloud PostgreSQL Sync     │
└────────────────────────────────────────────────────────────────────────┘
```

---

## Feature Traceability Matrix

Every feature is fully implemented and mapped to the CCS 234 syllabus and grading rubric:

### Core Requirements (100% Implemented)

| Feature | PDF Specification | Technical Implementation |
| :--- | :--- | :--- |
| **Feature 1: Network Discovery** | • Detect local IP address<br>• Display network range<br>• List active devices | **3-Tier Live Discovery Engine:**<br>1. *Smart NIC Scoring:* Auto-detects real Wi-Fi/Ethernet adapters while filtering virtual adapters (WSL, Docker, VMware, VirtualBox, Tailscale, Hyper-V).<br>2. *Subnet Slicing:* Computes CIDR ranges (`ipaddress.IPv4Network`) with automatic `/24` safety slicing on massive `/8` or `/16` campus subnets.<br>3. *Multi-Layer Sweep:* Layer 2 Scapy ARP Broadcast + Layer 3 ICMP Ping Sweep + Layer 4 TCP Port Probes (`80, 443, 445, 135, 22`) + OS ARP Cache (`arp -a`).<br>4. *Metadata Resolution:* Embedded offline IEEE OUI MAC vendor lookup (with randomized MAC detection), reverse DNS (`socket.gethostbyaddr`), and OS context fingerprinting. |
| **Feature 2: Connectivity Testing** | • Ping selected devices<br>• Display response time<br>• Show packet loss percentage | **3-Tier Fallback Ping Engine:**<br>1. *Raw ICMP:* Unprivileged/raw ping via `icmplib`.<br>2. *Cross-Platform OS Ping:* Native Windows/macOS/Linux `ping` subprocess with precision regex handling `time=Xms` and sub-millisecond `time<1ms` (normalized to `0.5ms`).<br>3. *TCP-PING Handshake:* Connect timing on standard ports (`80, 443, 445, 135, 22, 8000, 3000`) to measure latency and detect online Windows hosts even when Windows Defender Firewall blocks ICMP Echo.<br>4. *Live WebSocket Stream:* Real-time per-packet sequence logging with RTT (ms), TTL, and packet loss %. |
| **Feature 3: Network Statistics** | Display:<br>• Hostname & IP Address<br>• Average Latency<br>• Maximum Latency<br>• Packet Loss % | **Per-Host QoS Aggregator:**<br>Calculates and tracks **Min Latency**, **Average Latency**, **Maximum Latency**, **Jitter (ms)** (mean consecutive RTT delta — RFC 3550-style IPDV), and **Packet Loss (%)**. Displays sparklines, interactive data tables, and comparative latency bar charts. |
| **Feature 4: Network Report Generator** | Generate a report containing:<br>• Date and time<br>• Devices detected<br>• Ping results<br>• Network performance summary | **Diagnostic Report Generator:**<br>Exports structured audit sessions containing timestamps, active interface details, subnet CIDR, discovered device inventory, ping QoS tables, open TCP/UDP port findings, security recommendations, and executive health summaries in three formats:<br>• **Official Styled PDF** via pure-Python `ReportLab Platypus`<br>• **CSV Spreadsheet** (RFC 4180) for Excel/Google Sheets<br>• **JSON Payload** for automated parsing |
| **Feature 5: Security Recommendations** | Evaluates all 4 required categories:<br>• Weak connectivity alerts<br>• Unreachable hosts<br>• Basic firewall recommendations<br>• Password security reminders | **Rule-Based Security Advisor:**<br>• *Weak Connectivity:* Flags partial packet loss (>0%), average latency >80ms, or jitter >25ms.<br>• *Unreachable Hosts:* Alerts on offline nodes or 100% packet loss targets.<br>• *Firewall Rules:* Identifies exposed high-risk TCP/UDP ports (`21/FTP`, `23/Telnet`, `80/HTTP`, `135/RPC`, `139/445/SMB`, `161/SNMP UDP`, `3306/MySQL`, `3389/RDP`, `5900/VNC`, `6379/Redis`) and provides actionable Windows (`netsh`) and Linux (`ufw`) firewall commands.<br>• *Password Security:* Flags default gateway credential hygiene, WPA3/WPS best practices, and remote admin MFA/SSH key enforcement.<br>• *Scoring Engine:* Computes a deterministic Network Security Health Index (0–100) and letter grade (A to F). |

### Innovation & Bonus Features Included

| # | Bonus Feature | Implementation in NetPulse NOC |
| :- | :--- | :--- |
| **1** | **Dashboard Charts** | Custom zero-dependency interactive SVG charts: real-time RTT latency envelope area chart, RX/TX bandwidth throughput bars, per-host latency comparison bars, OSI protocol breakdown donut chart, circular speed/QoS gauge, and an interactive SVG Subnet Topology Map connecting Gateway -> Discovered Hosts. |
| **2** | **Export to PDF** | Pure-Python multi-page diagnostic and security audit report compilation using `ReportLab Platypus` (no headless browser or external OS binaries required). |
| **3** | **Email Notification** | Asynchronous SMTP alert notifications (`aiosmtplib`) with a built-in **Local Outbox Preview** ensuring alert emails can be triggered, viewed, and graded even without live internet access. |
| **4** | **Port Scanner** | Async Python TCP & UDP (`SOCK_DGRAM`) socket scanner with concurrency pools (`asyncio.Semaphore`), full well-known port scanning (`20–1024`), core UDP probes (`53/DNS`, `67/DHCP`, `123/NTP`, `161/SNMP`, `5353/mDNS`), non-intrusive service banner grabbing, and OSI Layer 4/7 risk mapping. |
| **5** | **Wireshark Packet Integration** | **Wireshark 3-Pane Packet Inspector:** Live packet capture via `scapy.sniff` (Npcap/libpcap), BPF filtering, OSI Layers 2–7 dissection, 16-byte hex + ASCII dumps, `.pcap`/`.pcapng` upload/export, and a *"Open in Wireshark"* desktop launcher button. |
| **6** | **Real-Time Monitoring** | High-performance FastAPI WebSocket (`/ws/monitor`) broadcasting live bandwidth throughput (`psutil.net_io_counters`), scan progress, and live ping streams every 2 seconds. |
| **7** | **Cloud Database Storage** | Dual-mode SQLModel ORM: runs on local **SQLite WAL** (`netpulse.db`) by default for zero-setup offline reliability, with live hot-switching to **Cloud PostgreSQL (Supabase / Neon)**. |
| **8** | **Native Desktop Packaging** | Optional **Tauri v2** native Windows desktop wrapper (`src-tauri/`) bundling the static Next.js frontend and a PyInstaller-frozen FastAPI sidecar binary. |

---

## 🛠️ Technology Stack

### Backend & Network Systems (Python 3.11+)
- **Web & WebSocket Framework:** [FastAPI](https://fastapi.tiangolo.com/) + [Uvicorn](https://www.uvicorn.org/) (ASGI high-concurrency server)
- **Packet Sniffing & Dissection:** [Scapy](https://scapy.net/) (Layer 2 ARP broadcast, live sniffing, `.pcap`/`.pcapng` I/O & OSI dissection)
- **Low-Level Socket Programming:** Python `socket` & `asyncio` (TCP/UDP port scanning, banner grabbing, reverse DNS, UDP route probing)
- **ICMP Ping Engine:** [icmplib](https://github.com/ValentinBELYN/icmplib) + Cross-Platform Native OS Subprocess + TCP-Ping Handshake fallback
- **Network Interface & Bandwidth Telemetry:** [psutil](https://github.com/giampaolo/psutil) (NIC enumeration, bandwidth TX/RX counters)
- **Subnet & IP Calculations:** Python `ipaddress` (CIDR calculations, `/24` safety range capping)
- **MAC Vendor Resolution:** Embedded offline IEEE OUI lookup dictionary with locally administered (randomized) MAC detection
- **Database & Hybrid ORM:** [SQLModel](https://sqlmodel.tiangolo.com/) (`SQLAlchemy` + `Pydantic v2`) + `psycopg2-binary` (SQLite WAL + PostgreSQL)
- **Document Generation:** [ReportLab](https://www.reportlab.com/) (Pure-Python vector PDF compilation)
- **Email Alerts:** [aiosmtplib](https://aiosmtplib.readthedocs.io/) + Python `email.message`
- **Testing Suite:** `pytest`, `pytest-asyncio`, and `httpx`

### Frontend NOC Dashboard & Desktop Shell (Next.js 16 + Tauri v2)
- **Framework:** [Next.js 16.4](https://nextjs.org/) (App Router, React 19, TypeScript, static export ready)
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/) — Clean Light NOC theme (`#F3F6FB` canvas, crisp white cards, `#2563EB` telemetry accents)
- **Motion & Micro-Interactions:** [Motion (`motion`)](https://motion.dev/) (spring transitions, animated tabs, collapsible panels)
- **Data Visualizations & Topology:** Custom zero-dependency interactive SVG components (Latency Area Envelope, RX/TX Throughput Bars, Host Latency Comparison, OSI Protocol Donut, Speedometer Gauge, and Interactive Subnet Topology Map)
- **State Management:** Reactive `useSyncExternalStore` global store (`useNetPulseStore`) + Bidirectional WebSocket Stream (`/ws/monitor`)
- **Desktop Packaging (Optional):** [Tauri v2](https://v2.tauri.app/) + PyInstaller FastAPI sidecar (`build-desktop.ps1`)

---

## Repository Structure

```
sir-orly/
├── backend/
│   ├── app/
│   │   ├── models/            # SQLModel schemas: DiscoveredDevice, HostQoSStats,
│   │   │                      # PortScanResult, SecurityAlert, DiagnosticReport, PcapSession
│   │   ├── routers/           # REST endpoints: discovery, connectivity, packets,
│   │   │                      # reports, security
│   │   ├── services/          # Pure-Python networking engines:
│   │   │   ├── interface_detector.py  # Smart NIC scoring & CIDR resolver
│   │   │   ├── network_scanner.py     # 3-tier ARP/ICMP/TCP subnet discovery
│   │   │   ├── ping_engine.py         # 3-tier raw ICMP/OS/TCP ping & QoS engine
│   │   │   ├── port_scanner.py        # Async TCP/UDP socket scanner & banner grabber
│   │   │   ├── packet_analyzer.py     # Scapy sniffer, OSI dissector & .pcap engine
│   │   │   ├── security_advisor.py    # 4-category security recommendation rules
│   │   │   ├── report_generator.py    # ReportLab PDF, CSV & JSON exporter
│   │   │   ├── email_notifier.py      # Async SMTP alerts & Local Outbox
│   │   │   ├── oui_lookup.py          # Offline IEEE OUI vendor resolution
│   │   │   └── ws_manager.py          # WebSocket hub & bandwidth monitor
│   │   ├── config.py          # Centralized configuration & environment settings
│   │   ├── database.py        # SQLite WAL / Cloud PostgreSQL database engine
│   │   └── main.py            # FastAPI entry point & unified WebSocket endpoint
│   ├── captures/              # Saved & uploaded Wireshark .pcap capture files
│   ├── reports/               # Compiled PDF diagnostic reports
│   ├── tests/                 # Automated pytest test suites (22 tests)
│   └── requirements.txt       # Python dependencies
├── implementation-plan/       # Traceability matrix, architecture blueprints & audit report
├── progress-report/           # Academic milestone report, PDF & architecture diagrams
├── public/                    # Static web assets (logo.svg)
├── src/
│   ├── app/
│   │   ├── layout.tsx         # Root layout with NOC AppShell & typography
│   │   ├── page.tsx           # NOC Overview, Speed/QoS Gauge & Telemetry Charts
│   │   ├── discovery/         # Feature 1: LAN Device Inventory & SVG Topology Map
│   │   ├── connectivity/      # Features 2 & 3 + Bonus 4: Ping Console, QoS & TCP/UDP Ports
│   │   ├── packets/           # Course Topic 7 + Bonus 5: Wireshark 3-Pane Dissector
│   │   ├── security/          # Feature 5 + Bonus 3/7: Security Advisor, Outbox & Cloud DB
│   │   └── reports/           # Feature 4 + Bonus 2: Diagnostic Reports & PDF/CSV/JSON Export
│   ├── components/
│   │   ├── dashboard/         # Custom SVG Latency, Throughput & Bar Charts
│   │   ├── discovery/         # Interactive SVG Subnet Topology & LAN Device Cards
│   │   ├── layout/            # Sidebar, AppShell & Connection Status Banner
│   │   ├── packets/           # OSI Protocol Breakdown Donut Chart
│   │   ├── reports/           # On-Screen Diagnostic Report Document Preview
│   │   ├── security/          # Security Score Ring, Advisories, Outbox & Storage Switcher
│   │   └── ui/                # Reusable NOC UI, Motion Primitives & Speed Gauge
│   ├── hooks/                 # useTelemetrySocket WebSocket hook
│   ├── lib/api/               # Typed modular REST API clients
│   └── store/                 # useNetPulseStore reactive state management
├── src-tauri/                 # Optional Tauri v2 native desktop wrapper & sidecar config
├── package.json               # Next.js 16 dependencies & build scripts
├── start-netpulse.ps1         # One-click Windows PowerShell web launcher
├── start-netpulse-desktop.ps1 # Desktop development launcher
├── build-desktop.ps1          # Tauri v2 + PyInstaller sidecar build pipeline
└── README.md                  # Project documentation
```

---

## Quick Start Guide

### Prerequisites
- **Operating System:** Windows 10/11 (or Linux/macOS)
- **Python:** Python 3.11 or newer (added to PATH)
- **Node.js:** Node.js 18.x or newer & npm
- *(Optional)* [Npcap for Windows](https://npcap.com/) + Administrator privileges for live raw Layer 2 ARP sweeps and live Scapy packet sniffing (if absent, subnet discovery automatically falls back to Layer 3 ICMP + Layer 4 TCP + OS `arp -a` cache, and the Wireshark inspector still supports full `.pcap`/`.pcapng` upload, dissection, and export).
- *(Optional)* [Wireshark Desktop](https://www.wireshark.org/) to use the *"Open in Wireshark"* button.

---

### Option A: One-Click Windows Launcher (Recommended)

Run the included PowerShell script from the project root:

```powershell
# Launch Backend (Port 8000) and Web Dashboard (Port 3000)
.\start-netpulse.ps1

# Run headless backend verification test suite
.\start-netpulse.ps1 -CheckOnly
```

Once running:
- **Web NOC Dashboard:** [http://localhost:3000](http://localhost:3000)
- **Interactive REST API Docs:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **WebSocket Telemetry Stream:** `ws://localhost:8000/ws/monitor`

---

### Option B: Manual Setup

#### 1. Start the Python Networking Engine
```bash
# Navigate to backend directory
cd backend

# Create and activate virtual environment
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# Linux/macOS:
source .venv/bin/activate

# Install Python dependencies
pip install -r requirements.txt

# Start FastAPI Uvicorn server
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

#### 2. Start the Next.js 16 Web NOC Dashboard
Open a new terminal in the project root:
```bash
# Install frontend packages (if not already installed)
npm install

# Start Next.js development server
npm run dev
```

---

## 🧪 Testing & Verification

NetPulse NOC includes an automated test suite verifying each networking subsystem:

```bash
# Activate backend virtual environment
.\backend\.venv\Scripts\activate

# Run backend test suite
pytest backend/tests -v

# Verify Next.js production build
npm run build
```

---

## Edge-Case Resilience

To prevent failures during grading or live demonstrations, NetPulse NOC incorporates specialized safeguards:

1. **Non-Admin / Missing Npcap Windows Environments:**  
   If Npcap is missing or administrative privileges are restricted, Layer 2 Scapy sweeps automatically fall back to concurrent Layer 3 ICMP ping sweeps, Layer 4 TCP socket sweeps, and OS `arp -a` cache harvesting. In the Wireshark 3-Pane Dissector, existing `.pcap`/`.pcapng` files can still be uploaded, dissected across OSI Layers 2–7, and exported without Npcap.
2. **Offline Classroom LANs (Zero Internet):**  
   All IEEE OUI MAC vendor lookups use an **embedded offline dictionary**. Email notifications default to a **Local Outbox Preview** in the UI and database. Database storage uses zero-configuration **SQLite WAL**.
3. **Large Campus Subnets (`10.x.x.x/8` or `/16`):**  
   Large subnets automatically cap to the active `/24` neighborhood slice (254 hosts) to prevent scan lockups. On university Wi-Fi networks with AP Client Isolation enabled, connect demo devices to a shared local hotspot or lab Ethernet LAN to discover peer hosts live.
4. **Virtual & VPN Adapters:**  
   Virtual adapters (WSL, Docker, VMware, VirtualBox, Tailscale, Radmin) are deprioritized by the Smart NIC Scorer. A live interface switcher enables instant manual adapter selection.
5. **Windows Defender Blocking ICMP Echo:**  
   Targets that drop ICMP are probed using **TCP-PING Handshakes** on standard ports (`80, 443, 445, 135, 22, 8000, 3000`), correctly classifying active hosts as online.

---

## License & Academic Integrity

Developed for **CCS 234 — Communications and Networking** at the **College of Information and Communications Technology (CICT), West Visayas State University (WVSU)**.  
Submitted for final project evaluation covering Python Network Programming, Socket Programming, OSI/TCP-IP Protocols, and Wireshark Packet Analysis.
