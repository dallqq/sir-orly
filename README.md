# NetPulse — Network Monitoring & Performance Analysis System

> **Course:** CCS 234 — Communications and Networking (WVSU — CICT)  
> **Stack:** Python `FastAPI` + `Scapy` + `Sockets` + `SQLModel` · Next.js 16 + React 19 + Tailwind CSS v4 · Tauri v2 Desktop

**NetPulse** is an offline-first, full-stack **Network Monitoring, Traffic Inspection, and Security Diagnostic Platform** built for home Wi-Fi, campus LANs, and air-gapped lab environments. It pairs a pure-Python networking engine with a real-time Web & native Windows Desktop dashboard offering both **Simple Mode** (plain-language home/user view) and **Admin Mode** (full technical NOC telemetry).

```
┌─────────────────────────────────────────────────────────────────────────┐
│             Next.js 16 Web & Tauri v2 Desktop Dashboard                 │
│     Port 3000 · Simple & Admin Views · Custom SVG Telemetry Charts      │
└───────────────────────────────────▲─────────────────────────────────────┘
                                    │ REST (/api/v1) · WebSocket (/ws/monitor)
┌───────────────────────────────────┴─────────────────────────────────────┐
│               Python FastAPI Networking Engine (Port 8000)              │
├─────────────────────────────────────────────────────────────────────────┤
│ • 3-Tier Subnet Discovery (Scapy L2 ARP · ICMP/TCP Sweep · OS ARP)      │
│ • 3-Tier Connectivity & QoS Engine (Raw ICMP · OS Ping · TCP-Ping)      │
│ • Async TCP/UDP Socket Port Scanner & Service Banner Grabbing           │
│ • Wireshark 3-Pane Packet Inspector (Scapy/Npcap Live Sniff & .pcap)    │
│ • 4-Category Deterministic Security Advisor & Scoring Engine (0–100)    │
│ • Diagnostic Reports (ReportLab PDF · RFC 4180 CSV · JSON) & SMTP Outbox│
│ • Hybrid Storage: Local SQLite WAL (default) & Cloud PostgreSQL Sync    │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Feature Showcase

### Core Capabilities (CCS 234 Specification)

| Module | What It Does | Key Technical Highlights |
| :--- | :--- | :--- |
| **1. Network Discovery** (`/discovery`) | Detects local IP, CIDR range, gateway, and active LAN hosts. | Smart NIC scoring (deprioritizes WSL/Docker/VM/VPN adapters), automatic `/24` capping on `/8`–`/16` campus nets, Scapy L2 ARP + L3 ICMP + L4 TCP + `arp -a` fallback, offline IEEE OUI vendor & randomized MAC detection, reverse DNS, and interactive SVG topology map. |
| **2. Connectivity Testing** (`/connectivity`) | Pings selected targets with live RTT, TTL, and packet loss. | 3-tier fallback (`icmplib` raw ICMP → native OS `ping` → TCP-Ping handshake for hosts blocking ICMP) streamed live over WebSocket. |
| **3. Network Statistics** (`/connectivity`) | Tracks per-host QoS performance metrics. | Computes Min / Avg / Max RTT latency, RFC 3550-style Jitter (ms), and Packet Loss % with sparklines and comparative bar charts. |
| **4. Diagnostic Reports** (`/reports`) | Generates auditable network health snapshots. | Exports timestamped sessions (interface, devices, ping QoS, open ports, security posture) to **PDF** (`ReportLab` — both Technical & Simple layouts), **CSV**, and **JSON**. |
| **5. Security Advisor** (`/security`) | Audits posture across 4 deterministic categories. | Flags weak connectivity, unreachable hosts, exposed high-risk ports (`21, 23, 80, 135, 139, 445, 161, 3306, 3389, 5900, 6379`) with `netsh`/`ufw` commands, and gateway/MFA password hygiene; computes a 0–100 Health Index (Grade A–F). |

### Innovation & Bonus Features

- **Real-Time Telemetry & Custom SVG Charts** (`/`): Zero-dependency SVG latency area chart, RX/TX throughput bars (`psutil`), OSI protocol donut, circular speed/QoS gauge, and 2-second `/ws/monitor` WebSocket updates.
- **Async TCP/UDP Port Scanner** (`/connectivity`): Concurrent `asyncio` scanner (`20–1024` well-known TCP + core UDP `53/67/123/161/5353`), banner grabbing, and OSI Layer 4/7 risk tagging.
- **Wireshark 3-Pane Packet Inspector** (`/packets`): Live `scapy.sniff` capture with BPF filtering, OSI Layers 2–7 dissection, hex/ASCII byte dump, `.pcap`/`.pcapng` import/export, and *"Open in Wireshark"* desktop launch.
- **SMTP Email Alerts + Local Outbox** (`/security`): Async `aiosmtplib` delivery with an offline **Local Outbox Preview** so alerts work with zero internet access.
- **Hybrid Local / Cloud Database** (`/security`): Zero-config **SQLite WAL** (`netpulse.db`) by default, with live hot-switching to **Cloud PostgreSQL** (Supabase / Neon).
- **Native Windows Desktop App** (`src-tauri/`): Standalone Tauri v2 desktop wrapper bundling the static Next.js UI and a PyInstaller-frozen FastAPI sidecar (`.msi` & `.exe` installers).

---

## Prerequisites & Npcap Setup (Packet Sniffing)

### Required
- **OS:** Windows 10/11 (primary), Linux, or macOS
- **Python:** 3.11+ (added to `PATH`)
- **Node.js:** 18+ & `npm`

### Installing Npcap for Live Packet Sniffing (Windows)

Live Layer 2 ARP sweeps and live Wireshark-style packet capture (`scapy.sniff`) on Windows require **Npcap**:

1. Download the official installer from [npcap.com](https://npcap.com/#download).
2. Run the Npcap installer as **Administrator**.
3. During setup, **check** `Install Npcap in WinPcap API-compatible Mode` (recommended for full Scapy compatibility).
4. Complete the installation and restart NetPulse (run your terminal or desktop app as **Administrator** for raw promiscuous capture).
5. *(Optional)* Install [Wireshark Desktop](https://www.wireshark.org/) to enable the *"Open in Wireshark"* button on saved captures.

> **Linux / macOS:** Ensure `libpcap` is installed and grant capture privileges (e.g., `sudo setcap cap_net_raw,cap_net_admin=eip $(which python3)` or run with `sudo`).  
> **Without Npcap:** NetPulse still runs cleanly — subnet discovery automatically falls back to Layer 3 ICMP + Layer 4 TCP + OS `arp -a`, and the Packet Inspector still supports full `.pcap`/`.pcapng` upload, OSI dissection, and export.

---

## Quick Start (Web Mode)

### Option A: One-Click Windows Launcher (Recommended)

```powershell
# Launch FastAPI Backend (Port 8000) + Next.js Dashboard (Port 3000)
.\start-netpulse.ps1

# Run headless backend test verification only
.\start-netpulse.ps1 -CheckOnly
```

- **Dashboard:** http://localhost:3000
- **Interactive API Docs:** http://localhost:8000/docs
- **WebSocket Stream:** `ws://localhost:8000/ws/monitor`

### Option B: Manual Setup

```powershell
# 1. Backend (Python FastAPI)
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1        # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

```powershell
# 2. Frontend (Next.js 16) — in a second terminal at repo root
npm install
npm run dev
```

---

## Desktop Export, Build & Update (Tauri v2)

NetPulse can be packaged as a standalone Windows desktop app (`.msi` and NSIS `.exe`) with a bundled PyInstaller FastAPI sidecar — no Python or Node.js required on the target machine.

### Desktop Prerequisites
- **Rust Toolchain:** `winget install Rustlang.Rustup` (or [rustup.rs](https://rustup.rs/))
- **Windows Build Tools:** Visual Studio C++ Build Tools & WebView2 Runtime (pre-installed on Windows 11)

### Desktop Development Mode

```powershell
# Run frozen sidecar (or venv backend) + Next.js web view
.\start-netpulse-desktop.ps1

# Launch native Tauri v2 desktop window in dev mode
.\start-netpulse-desktop.ps1 -TauriMode
```

### Desktop Export & Full Build Pipeline

Use `build-desktop.ps1` or the `package.json` scripts to export the frontend, freeze the backend sidecar, and compile installers:

```powershell
# Full 3-step build: Next.js static export -> PyInstaller sidecar -> Tauri .msi / .exe
.\build-desktop.ps1

# Equivalent npm scripts
npm run desktop:export    # 1. Static HTML export into out/
npm run desktop:sidecar   # 2. Freeze backend into src-tauri/bin/backend-x86_64-pc-windows-msvc.exe
npm run desktop:build     # 3. Run sidecar + export + tauri build
```

Generated Windows installers are output to `src-tauri/target/release/bundle/`:
- `msi/NetPulse_<version>_x64_en-US.msi`
- `nsis/NetPulse_<version>_x64-setup.exe`

### Updating the Desktop Application

After making code changes, rebuild only what changed to update the desktop package:

| What Changed | Command | What Runs |
| :--- | :--- | :--- |
| **Frontend UI only** (`src/`) | `.\build-desktop.ps1 -SkipSidecar` | Re-exports `out/` and recompiles the Tauri desktop app & installers (reuses existing Python sidecar). |
| **Backend or Full-Stack** (`backend/` + `src/`) | `.\build-desktop.ps1 -RebuildSidecar` | Re-freezes the Python FastAPI sidecar via PyInstaller, re-exports `out/`, and rebuilds `.msi`/`.exe` installers. |
| **Backend sidecar only** | `.\build-desktop.ps1 -RebuildSidecar -SkipExport` | Re-freezes `backend-x86_64-pc-windows-msvc.exe` and repackages Tauri using the existing `out/` bundle. |
| **Pre-flight verify (no Rust build)** | `.\build-desktop.ps1 -VerifyOnly` | Verifies Next.js static export (`out/index.html`) and sidecar binary readiness without running `cargo`. |

> **Release Version Bump:** Before publishing an updated installer, increment the version in `src-tauri/tauri.conf.json`, `package.json`, and `backend/app/config.py`, then run `.\build-desktop.ps1 -RebuildSidecar` and distribute the new `.msi`/`.exe` installer (installing over an older version upgrades in place while preserving user data in `%APPDATA%\NetPulse`).

---

## Architecture & Project Structure

```text
sir-orly/
├── backend/
│   ├── app/
│   │   ├── models/          # SQLModel tables: Device, QoS, Ports, Security, Reports, Pcap
│   │   ├── routers/         # REST API: discovery, connectivity, packets, security, reports
│   │   ├── services/        # Engines: interface_detector, network_scanner, ping_engine,
│   │   │                    # port_scanner, packet_analyzer, security_advisor,
│   │   │                    # report_generator, email_notifier, oui_lookup, ws_manager
│   │   ├── config.py        # Settings & environment defaults
│   │   ├── database.py      # Hybrid SQLite WAL / Cloud PostgreSQL engine
│   │   └── main.py          # FastAPI app, health/system endpoints & /ws/monitor
│   ├── build_sidecar.py     # PyInstaller sidecar packager for Tauri desktop
│   ├── sidecar_main.py      # Desktop sidecar Uvicorn entry point
│   ├── tests/               # Pytest suite (unit + async API tests)
│   └── requirements.txt
├── src/
│   ├── app/                 # Next.js 16 App Router pages (/, discovery, connectivity, packets, security, reports)
│   ├── components/          # Modular UI, custom SVG charts, topology map, Simple & Admin views
│   ├── lib/api/             # Typed REST API clients
│   ├── store/               # Global reactive store (useSyncExternalStore + WebSocket)
│   └── types/               # Shared TypeScript domain interfaces
├── src-tauri/               # Tauri v2 native desktop shell, Rust sidecar supervisor & bundler config
├── start-netpulse.ps1       # One-click Windows web launcher & self-check
├── start-netpulse-desktop.ps1 # Desktop dev launcher
└── build-desktop.ps1        # Desktop export, sidecar freeze & installer build pipeline
```

---

## Testing & Verification

```powershell
# Backend test suite (pytest)
.\backend\.venv\Scripts\python.exe -m pytest backend\tests -v

# Frontend TypeScript check & production static export build
npx tsc --noEmit
npm run build
```

---

## Edge-Case Resilience

- **Missing Npcap / Non-Admin Windows:** Falls back seamlessly to ICMP + TCP + OS `arp -a` discovery and full `.pcap`/`.pcapng` file inspection.
- **Air-Gapped / Offline LANs:** Embedded offline IEEE OUI vendor database, Local Outbox email preview, and local SQLite WAL require zero internet access.
- **Large Campus Subnets (`/8` or `/16`):** Automatically caps scans to the active `/24` neighborhood (254 hosts) to prevent scan timeouts.
- **ICMP-Blocked Windows Hosts:** TCP-Ping handshakes on common ports (`80, 443, 445, 135, 22, 8000, 3000`) accurately detect live hosts even when Windows Defender drops ICMP Echo.

---

## Academic Attribution

Developed for **CCS 234 — Communications and Networking** at the **College of Information and Communications Technology (CICT), West Visayas State University (WVSU)**.
