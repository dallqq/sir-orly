# NETPULSE: AN AUTOMATED NETWORK MONITORING, TRAFFIC INSPECTION, AND SECURITY PERFORMANCE DIAGNOSTIC SYSTEM

**A Final Technical Paper Presented to the Faculty of the**  
**College of Information and Communications Technology**  
**West Visayas State University**  
*La Paz, Iloilo City, Philippines 5000*

**In Partial Fulfillment of the Requirements for the Course**  
**CCS 234 — Communications and Networking**

---

| Document Metadata | Specification |
| :--- | :--- |
| **Project Title** | NetPulse: Automated Network Monitoring, Traffic Inspection, and Security Performance Diagnostic System |
| **System Codename** | `NetPulse` (`sir-orly`) |
| **Course** | CCS 234 — Communications and Networking |
| **Institution** | West Visayas State University — College of Information and Communications Technology (CICT) |
| **Author / Developer** | Dallas V. |
| **Course Instructor** | Prof. Orly Celis / CCS 234 Faculty |
| **Academic Year & Semester** | Academic Year 2026–2027, First Semester |
| **Date of Compilation** | December 4, 2026 |
| **Document Format Note** | Compiled in Markdown (`.md`) for conversion to formal Times New Roman 12 pt, double-spaced, full-justified print layout. All diagrams and user-interface screenshots are structured as labeled placeholders for visual insertion. |

---

## ABSTRACT

Local Area Networks (LANs) in academic computer laboratories, small-to-medium enterprises (SMEs), and institutional offices routinely experience operational degradation caused by undocumented connected devices, transient latency spikes, silent packet loss, restrictive host firewall configurations, and exposed vulnerable network services. Existing enterprise Network Management Systems (NMS) frequently impose steep licensing costs, complex SNMP daemon prerequisites, or cloud dependencies that render them impractical in offline or restricted laboratory settings, whereas fragmented command-line utilities fail to correlate multi-layer telemetry into actionable intelligence. This paper presents the design, implementation, and empirical evaluation of **NetPulse**, an automated, full-stack Network Monitoring, Traffic Inspection, and Security Performance Diagnostic System engineered for CCS 234 (Communications and Networking). NetPulse implements a decoupled three-tier architecture pairing a pure-Python **FastAPI** network telemetry engine (`scapy`, `icmplib`, `psutil`, `asyncio`, `socket`, `SQLModel`, and `ReportLab`) with a dual-mode **Next.js 16** (React 19, TypeScript, Tailwind CSS v4) web and **Tauri v2** native desktop dashboard backed by local **SQLite Write-Ahead Logging (WAL)** and hot-swappable **Cloud PostgreSQL** persistence. The system fulfills all five core networking requirements—automated subnet discovery with smart Network Interface Card (NIC) scoring and `/24` safety slicing, three-tier multi-protocol connectivity testing, Quality of Service (QoS) statistics aggregation (Min/Avg/Max RTT, IPDV jitter, and packet loss), multi-format diagnostic reporting (dual-audience vector PDF, RFC 4180 CSV, and JSON), and four-category deterministic security recommendations—while integrating eight bonus capabilities including real-time WebSocket telemetry, asynchronous TCP/UDP port scanning with service banner grabbing, Wireshark-compatible `.pcap`/`.pcapng` three-pane OSI Layer 2–7 packet dissection, and SMTP alerting with an offline Local Outbox. Verification across 24 automated `pytest` unit/integration tests, 15 REST API contract endpoints, 6 statically prerendered web routes, and 6 real-world edge-case resilience scenarios yielded a 100% pass rate, demonstrating that NetPulse delivers accurate, offline-capable network visibility and security posture auditing across heterogeneous LAN environments.

**Keywords:** Network Monitoring, Subnet Discovery, Address Resolution Protocol (ARP), Internet Control Message Protocol (ICMP), Quality of Service (QoS), Packet Dissection, Port Scanning, Network Security Advisory, FastAPI, Next.js.

---

## TABLE OF CONTENTS

- [Abstract](#abstract)
- [List of Tables](#list-of-tables)
- [List of Figures](#list-of-figures)
- [I. Introduction](#i-introduction)
  - [Background](#background)
  - [Problem Statement](#problem-statement)
  - [Objectives](#objectives)
- [II. System Design](#ii-system-design)
  - [Network Architecture](#network-architecture)
  - [Flowchart](#flowchart)
  - [Use Case Diagram](#use-case-diagram)
- [III. Implementation](#iii-implementation)
  - [Tools Used](#tools-used)
  - [Source Code Description](#source-code-description)
  - [Use Case Diagram](#use-case-diagram-1)
- [IV. Results and Testing](#iv-results-and-testing)
  - [Screenshots](#screenshots)
  - [Performance Evaluation](#performance-evaluation)
- [V. Conclusion and Recommendation](#v-conclusion-and-recommendation)
- [References](#references)

---

## LIST OF TABLES

- **Table 1.** Alignment of NetPulse Capabilities with CCS 234 Core Requirements and Innovation Bonus Specifications
- **Table 2.** OSI and TCP/IP Protocol Stack Mapping Across NetPulse Networking Subsystems
- **Table 3.** Network Interface Card (NIC) Heuristic Scoring Weights (`interface_detector.py`)
- **Table 4.** System-Level Actor Definitions and High-Level Use Case Summary (`UC-01` through `UC-08`)
- **Table 5.** Backend, Frontend, Persistence, Packaging, and Quality Assurance Tools Used in NetPulse
- **Table 6.** Backend Python Source Code Architecture, Module Responsibilities, and Core Routines
- **Table 7.** Canonical SQLModel Relational Database Schema Inventory
- **Table 8.** Frontend Next.js 16 App Router Architecture, Dual-Mode Views, and State Management Modules
- **Table 9.** Implementation-Level Use Case Realization Matrix Mapping Use Cases to UI Routes, API Endpoints, Services, and Tables
- **Table 10.** Automated Backend `pytest` Verification Suite Breakdown (24 Test Cases Across 8 Modules)
- **Table 11.** Live Feature-by-Feature Functional Verification and Empirical Benchmark Results
- **Table 12.** FastAPI REST API Endpoint Contract Verification Results (`/api/v1/*`)
- **Table 13.** Multi-Scenario Edge-Case Resilience and Fallback Behavior Evaluation
- **Table 14.** Frontend Static Prerender Build, PDF Generation, and Resource Efficiency Metrics

---

## LIST OF FIGURES

- **Figure 1.** NetPulse Three-Tier Distributed Network Architecture and Seven-Layer OSI Protocol Mapping *(Placeholder)*
- **Figure 2.** End-to-End System Operational Flowchart Detailing Discovery, Connectivity Fallback, QoS Computation, Security Auditing, and Reporting Pipelines *(Placeholder)*
- **Figure 3.** System-Level UML 2.5 Use Case Diagram Modeling Actor Boundaries, Core Inclusions, and Bonus Extensions *(Placeholder)*
- **Figure 4.** Implementation-Level Use Case Realization and Component-to-Module Traceability Diagram *(Placeholder)*
- **Figure 5.** NetPulse Overview Dashboard Showing Real-Time Speedometer, Live Bandwidth Throughput, Subnet QoS Metrics, and Simple/Admin Mode Toggle *(Placeholder)*
- **Figure 6.** Network Discovery Interface Displaying Active NIC Metadata, Discovered LAN Device Inventory with Offline OUI Vendors, and Interactive SVG Subnet Topology Map *(Placeholder)*
- **Figure 7.** Connectivity Testing Console, Feature 3 Network Statistics QoS Table, and Asynchronous TCP/UDP Socket Port Scanner Matrix *(Placeholder)*
- **Figure 8.** Wireshark-Compatible Three-Pane Packet Dissector Displaying Packet Summary Table, Expandable OSI Layer 2–7 Protocol Tree, and 16-Byte Hexadecimal/ASCII Payload Dump *(Placeholder)*
- **Figure 9.** Security Advisor Dashboard Showing Deterministic 0–100 Security Index, Categorized Vulnerability Cards with Remediation Commands, Local Email Outbox, and Hybrid Storage Controls *(Placeholder)*
- **Figure 10.** Diagnostic Report Builder Showing Interactive On-Screen Preview, Dual-Audience PDF Export Controls, and Compiled Multi-Page ReportLab Vector PDF Output *(Placeholder)*

---

# I. INTRODUCTION

## Background

Modern institutional computing infrastructures—spanning university computer laboratories, campus wireless local area networks (WLANs), departmental offices, and small-to-medium enterprise (SME) subnets—depend fundamentally on continuous, reliable, and secure IP connectivity [1], [2]. As the density of heterogeneous connected endpoints increases to include desktop workstations, laptops, virtualization hosts, printers, smart Internet of Things (IoT) cameras, and mobile devices utilizing randomized Media Access Control (MAC) addresses, maintaining accurate situational awareness across a local subnet has become increasingly complex. Even minor faults across the lower layers of the Open Systems Interconnection (OSI) reference model—such as congested switches, asymmetric routing, degraded wireless links, misconfigured host firewalls, or unpatched legacy services—can propagate into severe application-layer outages, degraded Quality of Service (QoS), and expanded lateral-movement attack surfaces [3].

Network monitoring and performance analysis systems provide administrators with quantitative visibility into host availability, propagation latency, packet delay variation (jitter), packet loss ratios, bandwidth utilization, and exposed transport-layer services [4], [5]. Historically, network diagnostics have been split between two extremes. On one end lie standalone command-line utilities—such as `ipconfig`, `arp`, `ping`, `netstat`, `tracert`, and `nmap`—and standalone packet sniffers such as Wireshark [6]. While indispensable for low-level troubleshooting, these utilities operate in isolation: they lack unified historical persistence, require manual cross-referencing across multiple terminal sessions, produce raw text outputs ill-suited for non-technical stakeholders, and do not automatically translate telemetry anomalies into structured security recommendations. On the other end lie enterprise Network Management Systems (NMS) such as SolarWinds NPM, Zabbix, PRTG, and Nagios, which require dedicated server deployments, Simple Network Management Protocol (SNMP) agent provisioning across every endpoint, administrative privileges, persistent internet access for vendor databases, or commercial licensing [1].

In academic environments such as the College of Information and Communications Technology (CICT) at West Visayas State University, bridging foundational networking theory with practical systems engineering is a central pedagogical goal of **CCS 234 (Communications and Networking)**. Students and junior administrators require tools that directly expose and operationalize OSI Layer 2 Address Resolution Protocol (ARP) framing [7], Layer 3 Internet Protocol version 4 (IPv4) Classless Inter-Domain Routing (CIDR) subnetting and Internet Control Message Protocol (ICMP) echo diagnostics [8], Layer 4 Transmission Control Protocol (TCP) and User Datagram Protocol (UDP) socket mechanics [9], [10], Layer 7 application banner parsing, and standardized `.pcap` packet dissection—while simultaneously operating reliably under real-world laboratory constraints such as missing packet-capture drivers (Npcap), non-administrative Windows accounts, virtual adapters (WSL2, Docker, VMware), Windows Defender ICMP echo blocking, and air-gapped offline classrooms.

**NetPulse** was conceived and engineered to bridge this gap. By combining a pure-Python asynchronous network programming backend (`FastAPI`, `scapy`, `icmplib`, `psutil`, `socket`, `SQLModel`, and `ReportLab`) with a dual-mode real-time monitoring interface (`Next.js 16` Web Dashboard and `Tauri v2` native Windows desktop application), NetPulse unifies automated host discovery, multi-tier connectivity testing, rigorous QoS statistical modeling, Wireshark-interoperable packet dissection, deterministic security auditing, and automated diagnostic report compilation into a single offline-first platform.

---

## Problem Statement

Despite the availability of individual diagnostic commands and enterprise monitoring suites, network operators, laboratory technicians, and IT students managing local area networks routinely confront five interrelated operational and technical problems:

1. **Fragmented Visibility and Inaccurate Interface/Subnet Detection:** Host machines commonly run multiple virtual and tunnel adapters (e.g., Windows Subsystem for Linux `vEthernet`, Docker bridges, VMware, VirtualBox Host-Only, VPNs, and APIPA `169.254.x.x` links). Naive network scanners frequently bind to an incorrect virtual interface or attempt brute-force enumeration of massive campus `/16` or `/8` networks (65,534 to 16.7 million addresses), causing socket exhaustion and application freezes.
2. **Silent Host Masking and Privilege-Induced Tool Failures:** Modern operating systems such as Windows 10 and Windows 11 drop unsolicited inbound ICMP Echo Requests by default through Windows Defender Firewall, causing online workstations to appear falsely "offline" to conventional ping sweepers. Furthermore, raw Layer 2 packet engines (`scapy.srp()` and raw ICMP sockets) crash with `PermissionError` or missing-driver exceptions when Npcap or administrative elevation is unavailable.
3. **Lack of Consolidated QoS Telemetry and Sub-Millisecond Measurement Precision:** Standard ping tools rarely persist historical metrics or compute standardized Inter-Packet Delay Variation (IPDV) jitter across multiple hosts simultaneously. On gigabit LANs and loopback interfaces, Windows `ping` outputs sub-millisecond strings (`time<1ms`), which cause naive regular-expression parsers to report zero received packets or trigger division-by-zero runtime exceptions.
4. **Disconnected Traffic Inspection and Security Hardening Guidance:** Identifying active hosts, open TCP/UDP ports, degraded link quality, and raw Ethernet/IP/TCP packet frames typically requires switching between disparate applications. Operators—and especially non-technical end users—lack an automated mechanism that correlates latency degradation, offline devices, exposed high-risk ports (e.g., `21/FTP`, `23/Telnet`, `445/SMB`, `3389/RDP`, `161/SNMP`), and default gateway credentials into severity-ranked recommendations with copy-paste firewall remediation commands.
5. **Manual, Non-Standardized Diagnostic Reporting and Offline Unreliability:** Compiling audit timestamps, discovered inventories, ping statistics, open ports, and security advisories into presentable executive reports is tedious and error-prone when done manually. Tools that rely on remote IEEE OUI APIs, cloud-only databases, or external SMTP relays fail during air-gapped or offline laboratory evaluations.

---

## Objectives

### General Objective

The general objective of this project is to design, develop, and empirically evaluate **NetPulse**, a full-stack, offline-first Network Monitoring, Traffic Inspection, and Security Performance Diagnostic System that automates LAN discovery, multi-protocol connectivity testing, QoS statistical analysis, packet dissection, security advisory generation, and multi-format technical reporting.

### Specific Objectives

To realize the general objective and fulfill all core and innovation criteria of CCS 234, the system targets the following specific objectives:

1. **Automated Multi-Tier Network Discovery (Feature 1):** Detect the host's optimal physical Network Interface Card (NIC) via a deterministic heuristic scoring algorithm, compute IPv4 CIDR network ranges with automatic `/24` safety slicing on oversized subnets, and enumerate active LAN devices through a three-tier pipeline (Scapy Layer 2 ARP broadcast, concurrent Layer 3 ICMP + Layer 4 TCP connect probes, and OS `arp -a` cache harvesting) enriched with 100% offline IEEE OUI MAC vendor lookup, reverse DNS resolution, and heuristic OS fingerprinting.
2. **Resilient Multi-Protocol Connectivity Testing (Feature 2):** Implement a three-tier connectivity engine combining `icmplib` Echo probes, cross-platform native OS `ping` subprocess parsing (with `time<1ms` normalization to `0.5 ms`), and Layer 4 TCP-Ping handshake timing (`SYN -> SYN-ACK / RST`) so firewall-protected hosts can be accurately measured for response time and packet loss percentage.
3. **Rigorous Network QoS Statistics Engine (Feature 3):** Compute and persist per-host and subnet-wide Quality of Service indicators—including Hostname, IP Address, Minimum Latency, Average Latency, Maximum Latency, RFC 3550-style IPDV Jitter, TTL, and Packet Loss Percentage—using zero-division-safe mathematical routines stored in a relational database.
4. **Automated Multi-Format Network Report Generation (Feature 4 & Bonus PDF):** Compile session snapshots containing timestamps, active interface metadata, detected devices, ping telemetry, open TCP/UDP ports, and security findings into structured JSON, RFC 4180 CSV (with Excel-compatible UTF-8 handling), and pure-Python **ReportLab** multi-page vector PDF documents supporting both full technical audit and plain-English simple summary modes.
5. **Deterministic Four-Category Security Advisory Engine (Feature 5):** Evaluate discovered hosts, QoS records, and open ports against deterministic rules covering weak connectivity, unreachable hosts, exposed high-risk ports (generating ready-to-run Windows `netsh advfirewall` and Linux `ufw` commands), and password hygiene reminders, summarizing posture into a `0–100` Security Health Index and letter grade (`A–F`).
6. **Innovation & Real-Time Operational Extensions (Bonus Features):** Integrate an interactive dual-mode (`Simple` and `Admin/NOC`) web and Tauri v2 desktop dashboard featuring zero-dependency custom SVG telemetry charts and subnet topology mapping, asynchronous TCP/UDP socket port scanning with service banner grabbing, Wireshark-compatible three-pane OSI Layer 2–7 packet dissection with `.pcap`/`.pcapng` import/export, a real-time 2-second WebSocket monitoring stream (`/ws/monitor`), asynchronous SMTP email alerting with an offline Local Outbox, and hybrid SQLite WAL / Cloud PostgreSQL storage.
7. **Systematic Verification and Edge-Case Evaluation:** Validate system correctness, API contract adherence, performance latency, and edge-case resilience through an automated `pytest` verification suite, TypeScript static build checks, and live multi-scenario testing.

As summarized in **Table 1**, every project objective maps directly to both the mandatory CCS 234 core specifications and the innovation bonus criteria.

**Table 1.** Alignment of NetPulse Capabilities with CCS 234 Core Requirements and Innovation Bonus Specifications.

| Requirement Domain | CCS 234 Specification | Implemented Capability in NetPulse | Primary Module / Route |
| :--- | :--- | :--- | :--- |
| **Feature 1: Network Discovery** | Local IP detection, network range display, active device listing | Smart NIC scoring heuristic, CIDR computation with `/24` safety cap, 3-tier ARP/ICMP/TCP/`arp -a` sweep, offline IEEE OUI lookup, reverse DNS, OS fingerprinting | `interface_detector.py`, `network_scanner.py`, `oui_lookup.py`, `/discovery` |
| **Feature 2: Connectivity Testing** | Ping selected devices, response time, packet loss % | 3-tier ping ladder (`icmplib`, cross-platform OS `ping` with `<1ms` normalization, TCP-Ping handshake fallback) with live WebSocket sequence streaming | `ping_engine.py`, `/connectivity` |
| **Feature 3: Network Statistics** | Hostname, IP, Avg/Max/Min latency, packet loss | Persistent `HostQoSStats` aggregation computing Min/Avg/Max RTT, RFC 3550-style IPDV jitter, TTL, and subnet-wide averages | `ping_engine.py`, `models/telemetry.py`, `/connectivity` |
| **Feature 4: Report Generator** | Timestamp, devices detected, ping results, performance summary | On-screen interactive report preview + multi-format export to pure-Python ReportLab Vector PDF (Technical & Simple modes), RFC 4180 CSV, and JSON | `report_generator.py`, `/reports` |
| **Feature 5: Security Advisor** | Weak connectivity, unreachable hosts, firewall rules, password reminders | Deterministic 4-category rule engine, `0–100` Security Index (`A–F`), copy-paste Windows `netsh` & Linux `ufw` firewall commands | `security_advisor.py`, `/security` |
| **Bonus 1: Dashboard Charts & Map** | Interactive network charts and visualization | Custom zero-dependency SVG charts (Latency Area, RX/TX Throughput, Host Latency Bars, OSI Donut, Speedometer) & interactive SVG Subnet Topology Map | `src/components/dashboard/`, `InteractiveSubnetTopology.tsx` |
| **Bonus 2: Export to PDF** | Professional downloadable PDF audit | Pure-Python ReportLab Platypus multi-page vector PDF compiler with dual audience modes (`technical` and `simple`) | `report_generator.py` |
| **Bonus 3: Email Notification** | Automated security/status email alerts | Async SMTP relay (`aiosmtplib`) with STARTTLS plus persistent offline **Local Outbox** mailbox for air-gapped verification | `email_notifier.py`, `/security` |
| **Bonus 4: Port Scanner** | Socket-based port scanning | Non-blocking `asyncio.Semaphore` TCP connect & protocol-aware UDP (`SOCK_DGRAM`) port scanner (`quick`, `20–1024` standard, `udp`, `custom`) with banner grabbing | `port_scanner.py`, `/connectivity` |
| **Bonus 5: Wireshark Integration** | Live capture, OSI dissection, `.pcap` I/O | Scapy live sniffer with BPF syntax validation, `.pcap`/`.pcapng` upload/download, 3-pane OSI L2–L7 dissector, 16-byte hex/ASCII dump, desktop Wireshark launcher | `packet_analyzer.py`, `/packets` |
| **Bonus 6: Real-Time Monitoring** | Continuous live telemetry streaming | Unified FastAPI WebSocket hub (`/ws/monitor`) pushing `psutil` TX/RX kbps, rolling ping telemetry, speedtest progress, and scan updates every 2 seconds | `ws_manager.py`, `useNetPulseStore.ts` |
| **Bonus 7: Cloud Database** | Hybrid local and cloud storage | SQLModel ORM defaulting to Local SQLite WAL (`netpulse.db`) with thread-safe runtime hot-switching to Cloud PostgreSQL (Supabase/Neon) | `database.py`, `StorageModePanel.tsx` |
| **Bonus 8: Desktop Packaging & Dual UI** | Cross-context usability and native distribution | Tauri v2 Windows installer (NSIS/MSI) bundling PyInstaller FastAPI sidecar + Dual-Mode UI (`Simple Mode` for non-technical users, `Admin/NOC Mode` for engineers) | `src-tauri/`, `build_sidecar.py`, `src/components/simple/` |

---

# II. SYSTEM DESIGN

## Network Architecture

NetPulse adopts a decoupled **three-tier client-server network architecture** designed to separate presentation rendering, asynchronous low-level network systems programming, and hybrid data persistence. This architectural separation allows the platform to execute simultaneously as a standard browser-accessible web application (serving the Next.js interface on port `3000` and the FastAPI telemetry engine on port `8000`) or as a self-contained native Windows desktop application via **Tauri v2**, wherein the statically exported Next.js bundle (`out/`) communicates locally with a frozen PyInstaller FastAPI sidecar over loopback HTTP and WebSockets.

> **[PLACEHOLDER — FIGURE 1: NETWORK ARCHITECTURE DIAGRAM]**  
> *Insert high-resolution system & network architecture diagram here (recommended size: 1600 × 950 px, landscape).*  
> *Required diagram contents:*  
> 1. **Tier 1 (Presentation Layer — Port 3000 / Tauri WebView):** Next.js 16 Dual-Mode UI (`Simple Mode` & `Admin/NOC Mode`), 6 App Router modules (`/`, `/discovery`, `/connectivity`, `/packets`, `/security`, `/reports`), Custom SVG Telemetry Charts, Interactive SVG Subnet Topology, and React `useSyncExternalStore` state manager.  
> 2. **Communication Channels:** Bidirectional HTTP/JSON REST API (`/api/v1/*`, CORS-hardened) and persistent full-duplex WebSocket stream (`/ws/monitor`, 2-second telemetry heartbeat).  
> 3. **Tier 2 (Application & Network Engine Layer — Port 8000):** Python 3.12 FastAPI + Uvicorn hosting the Interface Detector, 3-Tier Discovery Engine, 3-Tier Ping & QoS Engine, Async TCP/UDP Port Scanner, HTTP Speedtest Engine, Scapy/Wireshark Packet Analyzer, Security Advisor, ReportLab PDF Compiler, Email Notifier, and WebSocket Manager.  
> 4. **Tier 3 (Hybrid Persistence Layer):** SQLModel ORM abstracting Local SQLite WAL (`netpulse.db`), Hot-Swappable Cloud PostgreSQL (Supabase/Neon), local `/captures/*.pcap` archive, and `/reports/*.pdf` repository.  
> 5. **Physical Network & OSI Stack Interface:** Host NIC (Wi-Fi / Ethernet) interfacing via Npcap/OS Kernel Sockets to the LAN Default Gateway Router, Switches, Workstations, Servers, Printers, IoT nodes, and optional External CDN/SMTP endpoints.

**Figure 1.** NetPulse Three-Tier Distributed Network Architecture and Seven-Layer OSI Protocol Mapping.

As illustrated in **Figure 1**, the three architectural tiers interact through strict, typed contracts:

1. **Tier 1 — Presentation & Visualization Tier:** Built on **Next.js 16.4.6** (configured with static export `output: "export"`), **React 19.3**, **TypeScript 5**, and **Tailwind CSS v4.3.3**, the frontend eliminates heavy external charting runtime bloat by implementing custom, zero-dependency interactive SVG visualizations (`LiveLatencyAreaChart`, `BandwidthThroughputChart`, `HostLatencyBarChart`, `OsiProtocolDonutChart`, `HyperSpeedGauge`, and `InteractiveSubnetTopology`). A centralized reactive store (`useNetPulseStore.ts`) consumes REST endpoints via typed client modules (`src/lib/api/*.ts`) and subscribes to the persistent `/ws/monitor` WebSocket connection with automatic reconnection and offline banner detection. Crucially, the UI offers a live **Simple Mode vs. Admin/NOC Mode** switcher so both everyday computer users and network engineers can interpret the same underlying telemetry.
2. **Tier 2 — Python FastAPI Network & Telemetry Core:** Executing on **Uvicorn** (`ASGI`), the backend encapsulates all OS-level and packet-level operations across twelve modular services (`backend/app/services/`) exposed via five domain routers (`discovery`, `connectivity`, `packets`, `security`, `reports`) plus root system control endpoints (`/api/v1/health`, `/api/v1/system/*`, and `/ws/monitor`). CORS middleware strictly restricts cross-origin requests to local development and Tauri WebView origins (`http://localhost:3000`, `http://127.0.0.1:3000`, `tauri://localhost`, `http://tauri.localhost`, `https://tauri.localhost`).
3. **Tier 3 — Hybrid Persistence & Artifact Storage Tier:** Managed by **SQLModel** (combining SQLAlchemy Core and Pydantic v2 validation), the persistence layer defaults to an embedded **SQLite** database configured in **Write-Ahead Logging (WAL)** mode (`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA foreign_keys=ON;`) to allow concurrent asynchronous reads and writes without database lock contention. Through thread-safe engine hot-swapping (`threading.RLock` in `database.py`), administrators can migrate telemetry storage at runtime to a remote **Cloud PostgreSQL** instance (Supabase or Neon) using a standard `postgresql://` connection string. Binary `.pcap` captures and compiled `.pdf` reports are persisted in platform-aware storage directories resolved by `platform_utils.py` (supporting both local development paths and Windows `%APPDATA%\NetPulse` for frozen desktop binaries).

Because CCS 234 emphasizes protocol-level mastery across the seven-layer OSI and four-layer TCP/IP models, every networking subsystem in NetPulse maps explicitly to concrete protocol layers, as detailed in **Table 2**.

**Table 2.** OSI and TCP/IP Protocol Stack Mapping Across NetPulse Networking Subsystems.

| OSI Layer | TCP/IP Layer | Protocols & Mechanisms Utilized | NetPulse Implementation & Operational Role |
| :--- | :--- | :--- | :--- |
| **Layer 1: Physical** | Network Access | Physical NIC link state (`isup`), nominal link speed (`Mbps`), cumulative interface byte/packet counters | Polled via `psutil.net_if_stats()` and `psutil.net_io_counters()` for active adapter scoring and real-time TX/RX kbps calculation |
| **Layer 2: Data Link** | Network Access | Ethernet II frames (`0x0800`, `0x0806`), Broadcast ARP (`ff:ff:ff:ff:ff:ff`), IEEE 802.3 24-bit OUI MAC prefixes | Scapy `Ether/ARP` subnet sweeping, OS `arp -a` cache harvesting, offline IEEE OUI vendor resolution, locally administered randomized MAC detection |
| **Layer 3: Network** | Internet | IPv4 CIDR subnetting, Windows routing table (`0.0.0.0`), ICMP Echo Request/Reply (Type 8 / Type 0), IPv4 TTL | `ipaddress.IPv4Network` `/24` safety slicing, default gateway extraction, Tier 1 `icmplib` & Tier 2 OS `ping` RTT/TTL extraction |
| **Layer 4: Transport** | Transport | TCP Three-Way Handshake (`SYN`, `SYN-ACK`, `RST`), UDP Datagrams (`SOCK_DGRAM`), ephemeral sockets | Tier 3 TCP-Ping handshake fallback bypassing ICMP firewalls, `asyncio.Semaphore` TCP/UDP port scanner (`20–1024` + custom ranges) |
| **Layer 5–6: Session / Presentation** | Application | TLS/HTTPS handshakes, NetBIOS/RPC sessions (`135`, `139`), UTF-8/Hexadecimal binary framing | Service layer tagging in `PORT_CATALOG`, 16-byte Wireshark hexadecimal/ASCII frame rendering, STARTTLS email negotiation |
| **Layer 7: Application** | Application | HTTP/HTTPS REST, WebSocket (`RFC 6455`), DNS/rDNS, SSH, FTP, SMTP, SNMP, NTP, mDNS, DHCP | Reverse DNS (`gethostbyaddr`), active TCP/UDP protocol probes & banner grabbing, HTTP CDN speed benchmarking, FastAPI REST & `/ws/monitor` streaming |

---

## Flowchart

The operational workflow of NetPulse follows a deterministic, fault-tolerant five-stage execution pipeline designed to gracefully degrade rather than terminate whenever OS privileges, firewall policies, or external internet connectivity are constrained.

> **[PLACEHOLDER — FIGURE 2: SYSTEM OPERATIONAL FLOWCHART]**  
> *Insert standard ANSI/ISO system flowchart diagram here (recommended size: 1400 × 1800 px, portrait or multi-lane landscape).*  
> *Required flowchart stages and decision nodes:*  
> 1. **Start & Initialization:** Launch FastAPI lifespan -> `init_db()` (SQLite WAL / PostgreSQL) -> Start 2-second `WebSocketManager` telemetry loop.  
> 2. **Stage 1 — NIC Selection & Subnet Safety Slicing:** Enumerate NICs via `psutil` -> Execute non-transmitting UDP route probe (`8.8.8.8:80`) -> Compute heuristic NIC score -> Select top-ranked physical NIC -> **Decision:** *Is `prefixlen < 24`?* -> If **Yes**, cap scan target to local `/24` slice (`254` hosts, `is_large_subnet_capped=True`); if **No**, retain true CIDR.  
> 3. **Stage 2 — Three-Tier Active Host Discovery:** **Decision:** *Npcap & Admin available?* -> If **Yes**, execute Tier 1 Scapy Layer 2 ARP broadcast -> Supplement with Tier 2 concurrent Layer 4 TCP probes (`80, 443, 445, 135, 22`) and Layer 3 OS ICMP sweep -> Harvest Tier 3 OS `arp -a` cache -> Enrich each unique IP with offline OUI vendor lookup, async reverse DNS (0.8 s timeout), and heuristic OS guess -> Persist to `DiscoveredDevice` & `ScanSession`.  
> 4. **Stage 3 — Three-Tier Connectivity & QoS Analysis:** For each target IP -> Execute Tier 1 `icmplib` -> **Decision:** *Reply received?* -> If **No**, fallback to Tier 2 cross-platform OS `ping` (normalize `time<1ms` to `0.5 ms`) -> **Decision:** *Reply received?* -> If **No**, fallback to Tier 3 TCP-Ping handshake (`SYN-ACK` or `RST` confirms online) -> Stream `ping_reply` via WebSocket -> Compute Min/Avg/Max RTT, IPDV Jitter, and Packet Loss % (with zero-division guard) -> Persist `PingSample` & `HostQoSStats`. Optional parallel branch: Async TCP/UDP Port Scanner (`asyncio.Semaphore(100)`) + Packet Capture/Dissection (`.pcap`).  
> 5. **Stage 4 — Security Advisor Rule Evaluation:** Query `DiscoveredDevice`, `HostQoSStats`, and `PortScanResult` -> Evaluate Weak Connectivity, Unreachable Hosts, High-Risk Open Ports (`netsh`/`ufw` commands), and Password Hygiene -> Compute deterministic `0–100` Security Score & Grade (`A–F`) -> Persist `SecurityAlert`.  
> 6. **Stage 5 — Reporting, Alerting & Continuous Monitoring:** Compile `DiagnosticReport` -> Export ReportLab Vector PDF (`technical` or `simple`), RFC 4180 CSV, or JSON -> Optionally dispatch SMTP email (fallback to Local Outbox) -> Loop 2-second `/ws/monitor` telemetry broadcast until shutdown.

**Figure 2.** End-to-End System Operational Flowchart Detailing Discovery, Connectivity Fallback, QoS Computation, Security Auditing, and Reporting Pipelines.

A critical engineering control within Stage 1 of **Figure 2** is the deterministic **Network Interface Card (NIC) Scoring Heuristic** implemented in `backend/app/services/interface_detector.py`. Rather than blindly picking the first enumerated adapter (which on Windows developer machines is frequently `vEthernet (WSL)` or `Loopback Pseudo-Interface 1`), NetPulse evaluates every IPv4-bound adapter using the weighted scoring model presented in **Table 3**.

**Table 3.** Network Interface Card (NIC) Heuristic Scoring Weights (`interface_detector.py`).

| Evaluation Criterion | Detection Rule / Condition | Score Weight | Engineering Rationale |
| :--- | :--- | :---: | :--- |
| **Operational Link Up** | `psutil.net_if_stats()[name].isup == True` | `+40` | Confirms active physical or wireless carrier link |
| **Operational Link Down** | `psutil.net_if_stats()[name].isup == False` | `-100` | Eliminates disconnected adapters from active selection |
| **Kernel Default Outbound Match** | Adapter IPv4 matches non-transmitting UDP socket route probe (`8.8.8.8:80`) | `+75` | Directly identifies the OS kernel's primary default-route egress interface |
| **RFC 1918 Private IPv4 Range** | `ipaddress.IPv4Address(ip).is_private == True` | `+35` | Prioritizes standard LAN/campus subnets |
| **Common LAN Prefix Bonus** | IP starts with `192.168.` or `10.` | `+15` | Favors standard home, office, and university LAN allocations |
| **Preferred Physical Adapter Keyword** | Name contains `wi-fi`, `wifi`, `wlan`, `wireless`, `ethernet`, `eth0`, `en0`, or `lan` | `+30` | Elevates physical wireless and wired NICs |
| **Virtual / Tunnel Adapter Penalty** | Name contains `vethernet`, `wsl`, `docker`, `vmware`, `virtualbox`, `vbox`, `hyper-v`, `tailscale`, `radmin`, `zerotier`, `tap-`, `tun`, `bluetooth`, `npcap`, `loopback` | `-65` | Prevents scanning isolated container, hypervisor, or VPN interfaces |
| **VirtualBox Host-Only Subnet Penalty** | IP starts with `192.168.56.` | `-60` | Guards against VirtualBox default host-only networks lacking real LAN peers |
| **Loopback Address Penalty** | `ipaddress.IPv4Address(ip).is_loopback == True` (`127.0.0.1`) | `-80` | Retains loopback only as an offline fallback when no physical NIC is active |
| **APIPA / Link-Local Penalty** | `is_link_local` or IP starts with `169.254.` | `-90` | Avoids DHCP-failed unroutable interfaces |

Under standard operation on a connected Wi-Fi workstation (for example, `192.168.254.102/24`), the physical `Wi-Fi` interface accumulates `+40 + 75 + 35 + 15 + 30 = 195`, decisively outranking WSL, VirtualBox, and Loopback adapters.

---

## Use Case Diagram

At the system design level, NetPulse models interactions across both human operators and external system infrastructure boundaries in accordance with UML 2.5 standards.

> **[PLACEHOLDER — FIGURE 3: SYSTEM-LEVEL UML USE CASE DIAGRAM]**  
> *Insert formal UML 2.5 Use Case Diagram here (recommended size: 1500 × 1050 px, landscape).*  
> *Required UML elements:*  
> - **Primary Actors (Left):** `Network Administrator (Admin/NOC Mode)`, `Non-Technical End User (Simple Mode)`, and `Faculty Evaluator / Auditor`.  
> - **Secondary System Actors (Right):** `Host OS Network Stack & Npcap`, `Monitored LAN Subnet Devices`, and `External Services (SMTP Relay / Cloud PostgreSQL / Desktop Wireshark)`.  
> - **System Boundary Box (`NetPulse System`):**  
>   - `UC-01: Discover Active Subnet Devices` — `<<include>>` `Score & Select NIC / Cap CIDR` and `Resolve Offline OUI Vendor & rDNS`.  
>   - `UC-02: Execute Multi-Protocol Connectivity Test` — `<<include>>` `Compute QoS Metrics (RTT, Jitter, Loss %)` — `<<extend>>` `Run HTTP Internet Speed Benchmark`.  
>   - `UC-03: Scan Open TCP/UDP Ports & Grab Banners` — `<<extend>>` from `UC-01` (target selected host).  
>   - `UC-04: Capture & Dissect Wireshark Packets (.pcap)` — `<<extend>>` `Launch in Desktop Wireshark`.  
>   - `UC-05: Evaluate Network Security Posture` — `<<include>>` `Generate Firewall (netsh/ufw) & Password Advisories`.  
>   - `UC-06: Generate & Export Diagnostic Reports` — `<<include>>` `Compile Vector PDF (Technical/Simple), CSV, or JSON`.  
>   - `UC-07: Dispatch Email Alerts & Inspect Local Outbox` — `<<extend>>` from `UC-05`.  
>   - `UC-08: Monitor Real-Time Telemetry & Manage Hybrid Storage` (WebSocket 2s stream + SQLite/PostgreSQL hot-swap).

**Figure 3.** System-Level UML 2.5 Use Case Diagram Modeling Actor Boundaries, Core Inclusions (`<<include>>`), and Bonus Extensions (`<<extend>>`).

**Table 4** formally defines each actor and high-level use case represented inside the system boundary of **Figure 3**.

**Table 4.** System-Level Actor Definitions and High-Level Use Case Summary (`UC-01` through `UC-08`).

| Use Case ID | Use Case Name | Primary / Secondary Actors | Preconditions | Main Operational Outcome |
| :--- | :--- | :--- | :--- | :--- |
| **UC-01** | **Discover Active Subnet Devices** | Network Administrator, Simple User / Host OS Stack, LAN Devices | Backend API healthy; at least one active NIC or loopback present | Detects local IP, gateway, and safe `/24` CIDR; sweeps active hosts via ARP/ICMP/TCP/`arp -a`; displays device table and interactive SVG topology |
| **UC-02** | **Execute Multi-Protocol Connectivity Test & QoS Stats** | Network Administrator, Simple User / LAN Devices | Valid IPv4 target(s) or discovered host inventory | Dispatches multi-sequence ICMP/OS/TCP probes; streams live replies over WebSocket; updates persistent `HostQoSStats` (Min/Avg/Max RTT, Jitter, Loss %) |
| **UC-03** | **Scan Open TCP/UDP Ports & Grab Banners** | Network Administrator / LAN Devices | Target host IP selected (`quick`, `20–1024`, `udp`, or `custom` preset) | Runs concurrent `asyncio` socket probes; extracts service banners; maps OSI Layer 4/7 risk levels and persists `PortScanResult` rows |
| **UC-04** | **Capture & Dissect Wireshark Packets (`.pcap`)** | Network Administrator, Faculty Evaluator / Host OS Npcap, Wireshark Desktop | Npcap installed for live sniffing, or valid `.pcap`/`.pcapng` uploaded | Captures or imports packets with BPF filtering; renders 3-pane summary, OSI L2–L7 tree, and 16-byte hex/ASCII dump; supports `.pcap` download & desktop launch |
| **UC-05** | **Evaluate Network Security Posture** | Network Administrator, Simple User, Faculty Evaluator | Discovery, QoS, or port scan data available (or empty baseline) | Evaluates all 4 security categories; calculates `0–100` Security Score & Grade (`A–F`); outputs copy-paste Windows `netsh` and Linux `ufw` remediation rules |
| **UC-06** | **Generate & Export Diagnostic Reports** | Network Administrator, Simple User, Faculty Evaluator | Database initialized (active session telemetry populated) | Snapshots current subnet telemetry into `DiagnosticReport`; exports styled multi-page ReportLab PDF (`technical` or `simple`), RFC 4180 CSV, or JSON |
| **UC-07** | **Dispatch Email Alerts & Inspect Local Outbox** | Network Administrator / External SMTP Server (Optional) | Valid recipient email address provided | Sends alert summary via async STARTTLS SMTP if configured; always archives delivery log in offline Local Outbox for verification |
| **UC-08** | **Monitor Real-Time Telemetry & Hybrid Database Control** | Network Administrator, Simple User / Host OS Stack, Cloud PostgreSQL | WebSocket `/ws/monitor` active | Pushes live `psutil` TX/RX kbps and host QoS updates every 2 seconds; permits toggling live monitoring and hot-switching SQLite WAL to Cloud PostgreSQL |

---

# III. IMPLEMENTATION

## Tools Used

NetPulse was engineered using modern, open-source, industry-standard software libraries across its Python networking backend, TypeScript/Next.js frontend, hybrid relational storage layer, native desktop packaging pipeline, and automated testing harness. Every dependency version documented in **Table 5** corresponds directly to the project's live manifests (`backend/pyproject.toml`, `backend/requirements.txt`, `package.json`, and `src-tauri/tauri.conf.json`).

**Table 5.** Backend, Frontend, Persistence, Packaging, and Quality Assurance Tools Used in NetPulse.

| Layer / Category | Tool / Library | Version / Spec | Purpose in NetPulse |
| :--- | :--- | :--- | :--- |
| **Backend Runtime** | Python (`CPython`) | `3.12.10` (`>=3.11`) | Core execution runtime for all networking, concurrency, and statistical algorithms |
| **API & ASGI Server** | `FastAPI` + `Uvicorn [standard]` | `>=0.115.0` / `>=0.32.0` | Asynchronous REST API routing (`/api/v1/*`), OpenAPI docs, and WebSocket hub (`/ws/monitor`) |
| **Packet & PCAP Engine** | `Scapy` (+ optional `Npcap`) | `>=2.6.1` | Layer 2 ARP broadcast discovery, live packet sniffing, BPF filtering, OSI L2–L7 dissection, and `.pcap`/`.pcapng` I/O |
| **ICMP & Socket Networking** | `icmplib`, `socket`, `asyncio`, `ipaddress` | `>=3.0.4` & Stdlib | Non-blocking ICMP echo testing, TCP-Ping handshakes, async TCP/UDP port scanning, reverse DNS, and CIDR subnetting |
| **System & NIC Telemetry** | `psutil` | `>=6.1.0` | Cross-platform NIC enumeration, link status/speed polling, and instantaneous TX/RX bandwidth byte delta measurement |
| **MAC Vendor Resolution** | Embedded IEEE OUI Table + `mac-vendor-lookup` | Offline Dict + `>=0.1.12` | 100% offline vendor identification from 24-bit MAC prefixes and randomized mobile MAC detection |
| **ORM & Hybrid Database** | `SQLModel`, `SQLite WAL`, `psycopg2-binary` | `>=0.0.22` / `>=2.9.9` | Type-safe relational modeling supporting embedded SQLite WAL (`netpulse.db`) and runtime Cloud PostgreSQL migration |
| **PDF & Alert Generation** | `ReportLab`, `aiosmtplib`, `httpx` | `>=4.2.5` / `>=3.0.2` / `>=0.27.0` | Pure-Python multi-page vector PDF rendering, async STARTTLS SMTP email dispatch, and HTTP CDN speed benchmarking |
| **Frontend Framework** | `Next.js` (App Router) + `React` + `TypeScript` | `16.4.6` / `19.3.0` / `5.x` | Statically exportable (`output: "export"`), type-safe web dashboard with 6 modular pages |
| **Styling & Motion** | `Tailwind CSS` (`@tailwindcss/turbopack`) + `motion` | `4.3.3` / `^14.14.0` | High-legibility responsive NOC styling, dark telemetry consoles, and spring-physics UI transitions |
| **Visualization** | Custom Zero-Dependency SVG Components | Native SVG / React | Interactive latency area charts, bandwidth bars, OSI protocol donut, hyper speedometer gauge, and subnet topology graph |
| **Desktop Packaging** | `Tauri v2` (`@tauri-apps/cli`) + `PyInstaller` | `^2.12.4` / `>=6.5.0` | Bundles static Next.js frontend and frozen FastAPI backend sidecar into native Windows `.msi` / `.exe` (NSIS) installers |
| **Automated QA & Linting** | `pytest`, `pytest-asyncio`, `httpx`, `ESLint`, `tsc` | `9.2.0` / `1.5.0` / `ESLint 9` | Automated unit/integration testing (24 tests), strict TypeScript checking, and static production build validation |

---

## Source Code Description

The NetPulse monorepo is cleanly partitioned into three top-level codebases: the Python backend (`backend/app/`), the Next.js frontend (`src/`), and the Tauri native desktop wrapper (`src-tauri/`).

### 1. Backend Python Architecture (`backend/app/`)

The backend follows a layered **Entrypoint → Routers → Services → Models** architecture to ensure strict separation of HTTP transport concerns from low-level networking logic. **Table 6** details each backend module and its core implementation routines.

**Table 6.** Backend Python Source Code Architecture, Module Responsibilities, and Core Routines.

| File Path (`backend/app/...`) | Domain / Feature | Key Functions & Classes | Technical Implementation Summary |
| :--- | :--- | :--- | :--- |
| `main.py` | Application Core & WS Hub | `lifespan()`, `health_check()`, `update_database_mode()`, `websocket_monitor_endpoint()` | Configures FastAPI app, strict localhost/Tauri CORS middleware, mounts all 5 routers under `/api/v1`, manages graceful Tauri sidecar shutdown, and serves `/ws/monitor` |
| `config.py` | Configuration | `Settings` (`BaseSettings`), `STORAGE_DIR`, `CAPTURES_DIR`, `REPORTS_DIR` | Centralizes offline-first defaults (ping count=4, timeout=1500 ms, port concurrency=100, telemetry interval=2.0 s, SMTP config) via Pydantic Settings |
| `database.py` | Hybrid Persistence | `_build_sqlite_engine()`, `init_db()`, `get_session()`, `switch_database_mode()` | Applies SQLite WAL/NORMAL/FK pragmas on connect; uses `threading.RLock()` to safely dispose old pools and hot-swap to Cloud PostgreSQL with `SELECT 1` validation |
| `services/interface_detector.py` | Feature 1a (NIC & CIDR) | `_get_outbound_route_ip()`, `_detect_windows_gateways()`, `score_interface()`, `compute_subnet_ranges()`, `get_network_interfaces()` | Probes default outbound IP via non-transmitting UDP socket (`8.8.8.8:80`), parses Windows `route print 0.0.0.0`, scores NICs, and enforces `/24` safety capping on large subnets |
| `services/oui_lookup.py` | Feature 1 (Vendor) | `EMBEDDED_OUI_MAP`, `normalize_mac()`, `lookup_mac_vendor()` | Resolves 60+ major enterprise/consumer hardware prefixes offline (Cisco, Apple, Dell, Intel, TP-Link, Ubiquiti, Espressif, etc.) and flags locally administered randomized MACs (`2`, `6`, `A`, `E` second hex nibble) |
| `services/network_scanner.py` | Feature 1b (Discovery) | `try_scapy_arp_sweep()`, `_probe_single_host_l3_l4()`, `harvest_os_arp_cache()`, `resolve_hostname_async()`, `run_subnet_discovery()` | Orchestrates 3-tier live discovery (L2 Scapy ARP → concurrent L4 TCP connect/RST + L3 OS ping → OS `arp -a`), enriches with async rDNS (`0.8 s` timeout) and OS fingerprinting, and broadcasts `scan_progress` via WS |
| `services/ping_engine.py` | Features 2 & 3 (Ping & QoS) | `build_os_ping_args()`, `parse_ping_rtt_ms()`, `_single_icmplib_ping()`, `_single_os_ping()`, `_single_tcp_ping()`, `calculate_qos_metrics()`, `ping_multiple_hosts()` | Cross-platform ping command builder (Windows `-n/-l/-w`, macOS/Linux `-c/-s/-W`), locale-agnostic regex normalizing `time<1ms` to `0.5 ms`, TCP-Ping fallback across 7 common ports, and IPDV jitter aggregation |
| `services/port_scanner.py` | Bonus 4 (Port Scanner) | `PORT_CATALOG`, `UDP_PORT_CATALOG`, `_probe_single_udp_port_sync()`, `scan_host_ports()` | Scans 25 cataloged TCP ports (`quick`), full `20–1024` well-known range (`standard`), protocol-aware UDP probes (DNS, DHCP, NTP, SNMPv1, mDNS), and grabs initial TCP banners under `asyncio.Semaphore(100)` |
| `services/packet_analyzer.py` | Bonus 5 (Wireshark) | `validate_bpf_filter()`, `format_hex_dump()`, `dissect_scapy_packet()`, `capture_packets()`, `load_pcap_session()`, `launch_in_wireshark_desktop()` | Sanitizes BPF filter strings via regex allowlist, dissects Ethernet/ARP/IPv4/ICMP/TCP/UDP/DNS/HTTP across OSI L2–L7, generates 16-byte Wireshark hex/ASCII dumps, persists `.pcap` files, and invokes desktop `Wireshark.exe` |
| `services/security_advisor.py` | Feature 5 (Security) | `HIGH_RISK_PORTS`, `compute_grade()`, `_compute_score_from_alerts()`, `evaluate_network_security()`, `get_persisted_security_recommendations()` | Evaluates Weak Connectivity, Unreachable Hosts, 11 High-Risk Open Ports (with `netsh advfirewall` & `ufw` commands), and Password Hygiene; computes deterministic `0–100` score and letter grade (`A–F`) |
| `services/report_generator.py` | Feature 4 & Bonus 2 (Reports) | `generate_diagnostic_report()`, `_generate_pdf_file()`, `_generate_simple_pdf_file()`, `export_report_csv()` | Compiles complete diagnostic JSON snapshots, builds dual-audience ReportLab Platypus vector PDFs (Technical Audit and jargon-free User Summary with glossary), and streams multi-section RFC 4180 CSV files |
| `services/email_notifier.py` | Bonus 3 (Email Alerts) | `dispatch_alert_email()` | Formats security/telemetry email digests, sends asynchronously via `aiosmtplib` (`start_tls=True`) when SMTP credentials are supplied, and always logs into `email_alert_logs` (Local Outbox) |
| `services/ws_manager.py` | Bonus 6 (Real-Time) | `WebSocketManager`, `get_bandwidth_snapshot()`, `broadcast()`, `start_background_monitor()` | Polls `psutil.net_io_counters()` deltas to calculate live `tx_kbps`/`rx_kbps` and broadcasts structured `telemetry_tick` JSON frames every 2.0 seconds to all active clients |
| `services/speedtest_engine.py` | Live Speed Benchmark | `_measure_http_ping()`, `run_real_speedtest()`, `request_speedtest_cancel()` | Measures multi-sample warm HTTP ping/jitter plus live download/upload throughput against Cloudflare/Hetzner/OVH edges using `httpx.AsyncClient` with cancellation support and WS gauge updates |
| `services/platform_utils.py` | Cross-Platform Utils | `get_storage_dir()`, `is_npcap_installed()`, `find_wireshark_executable()` | Resolves writable AppData/XDG storage for frozen PyInstaller binaries, detects Npcap DLLs, and locates local Wireshark binaries |

#### Mathematical Formulations Implemented in Core Services

1. **Quality of Service (QoS) Metrics (`ping_engine.py`):** Given $N$ successful Round-Trip Time samples $R = \{R_1, R_2, \dots, R_N\}$ (in milliseconds) out of $S \ge 1$ total probes transmitted:

$$\text{Min RTT} = \min_{1 \le i \le N} R_i, \qquad \text{Max RTT} = \max_{1 \le i \le N} R_i, \qquad \text{Avg RTT} = \frac{1}{N} \sum_{i=1}^{N} R_i$$

$$\text{Jitter (IPDV)} = \begin{cases} \dfrac{1}{N - 1} \sum_{i=2}^{N} \left| R_i - R_{i-1} \right|, & N \ge 2 \\ 0.0, & N < 2 \end{cases}$$

$$\text{Packet Loss (\%)} = \frac{S - N}{S} \times 100\%$$

When $N = 0$, a zero-division guard immediately returns `0.0 ms` across latency and jitter fields alongside `100.0%` packet loss.

2. **Instantaneous Interface Bandwidth (`ws_manager.py`):** Using monotonic timestamps $\Delta t = \max(t_k - t_{k-1}, 0.25\text{ s})$ and non-negative byte counter deltas $\Delta B_{\text{tx}}, \Delta B_{\text{rx}}$ from `psutil.net_io_counters()`:

$$\text{TX}_{\text{kbps}} = \frac{\Delta B_{\text{tx}} \times 8}{\Delta t \times 1000}, \qquad \text{RX}_{\text{kbps}} = \frac{\Delta B_{\text{rx}} \times 8}{\Delta t \times 1000}$$

3. **Deterministic Security Health Index (`security_advisor.py`):** Starting from a baseline score of $100$, weighted penalties are deducted for each unresolved host-specific alert across connectivity ($C_{\text{conn,H}}, C_{\text{conn,M}}$), availability ($C_{\text{avail,H}}$), and exposed non-baseline firewall findings ($C_{\text{fw,C}}, C_{\text{fw,H}}, C_{\text{fw,M}}$):

$$\text{Security Score} = \max\!\Big(0,\; \min\!\big(100,\; 100 - (8 C_{\text{conn,H}} + 4 C_{\text{conn,M}} + 7 C_{\text{avail,H}} + 12 C_{\text{fw,C}} + 7 C_{\text{fw,H}} + 3 C_{\text{fw,M}})\big)\Big)$$

Letter grades map deterministically as `A` ($\ge 90$), `B` ($80\text{–}89$), `C` ($70\text{–}79$), `D` ($60\text{–}69$), and `F` ($< 60$).

### 2. Canonical Relational Database Schema (`backend/app/models/`)

All persistent telemetry entities are declared via **SQLModel** across four schema modules (`device.py`, `telemetry.py`, `packet.py`, and `security.py`), yielding nine normalized relational tables summarized in **Table 7**.

**Table 7.** Canonical SQLModel Relational Database Schema Inventory.

| Table Name | SQLModel Class | Module | Primary & Indexed Keys | Stored Telemetry Attributes |
| :--- | :--- | :--- | :--- | :--- |
| `scan_sessions` | `ScanSession` | `models/device.py` | `id` (PK) | `started_at`, `completed_at`, `interface_name`, `local_ip`, `subnet_cidr`, `scan_mode`, `total_hosts_scanned`, `active_hosts_found` |
| `discovered_devices` | `DiscoveredDevice` | `models/device.py` | `id` (PK), `ip_address` (Unique, Indexed) | `mac_address`, `hostname`, `vendor`, `os_guess`, `interface_name`, `subnet_cidr`, `is_online`, `is_gateway`, `is_local_host`, `discovery_method`, `last_rtt_ms`, `open_ports_summary`, `first_seen`, `last_seen` |
| `ping_samples` | `PingSample` | `models/telemetry.py` | `id` (PK), `ip_address` (Indexed) | `seq`, `rtt_ms`, `ttl`, `status` (`SUCCESS`/`TIMEOUT`/`ERROR`), `protocol` (`ICMP`/`TCP`), `timestamp` |
| `host_qos_stats` | `HostQoSStats` | `models/telemetry.py` | `id` (PK), `ip_address` (Unique, Indexed) | `hostname`, `packets_sent`, `packets_received`, `packet_loss_pct`, `min_latency_ms`, `avg_latency_ms`, `max_latency_ms`, `jitter_ms`, `last_ttl`, `ping_method`, `updated_at` |
| `port_scan_results` | `PortScanResult` | `models/telemetry.py` | `id` (PK), `ip_address` (Idx), `port` (Idx) | `protocol` (`TCP`/`UDP`), `state`, `service_name`, `banner`, `osi_layer`, `risk_level`, `scanned_at` |
| `pcap_capture_sessions` | `PcapCaptureSession` | `models/packet.py` | `id` (PK) | `filename`, `file_path`, `interface_name`, `bpf_filter`, `packet_count`, `capture_source`, `protocol_breakdown_json`, `created_at` |
| `security_alerts` | `SecurityAlert` | `models/security.py` | `id` (PK), `category` (Indexed) | `severity`, `target_ip`, `hostname`, `title`, `description`, `recommendation`, `remediation_command`, `is_resolved`, `created_at` |
| `diagnostic_reports` | `DiagnosticReport` | `models/security.py` | `id` (PK) | `created_at`, `title`, `interface_name`, `local_ip`, `subnet_cidr`, `gateway_ip`, `total_devices`, `online_devices`, `avg_subnet_latency_ms`, `max_subnet_latency_ms`, `overall_packet_loss_pct`, `health_score`, `security_grade`, `summary_text`, `report_payload_json`, `pdf_path` |
| `email_alert_logs` | `EmailAlertLog` | `models/security.py` | `id` (PK) | `recipient_email`, `subject`, `body_preview`, `alert_category`, `delivery_mode` (`SMTP_SENT`/`LOCAL_OUTBOX_SIMULATED`/`FAILED`), `created_at` |

### 3. Frontend Next.js 16 & Tauri Desktop Architecture (`src/` and `src-tauri/`)

The frontend employs Next.js 16's App Router with full static prerendering (`output: "export"` and `trailingSlash: true`) so the exact same build artifacts power both the local web dashboard and the embedded Tauri v2 desktop window. **Table 8** outlines the key frontend routes, visualization components, API clients, and global state hooks.

**Table 8.** Frontend Next.js 16 App Router Architecture, Dual-Mode Views, and State Management Modules.

| Path (`src/...`) | Role in System | Implemented Capabilities |
| :--- | :--- | :--- |
| `app/layout.tsx`, `components/layout/AppShell.tsx`, `Sidebar.tsx` | Application Shell & Navigation | Persistent sidebar & responsive navigation across 6 routes, live 2-second WebSocket throughput badge (`LIVE 2s`), NIC switcher, offline/reconnecting edge-case banner (`ConnectionEdgeCaseBanner.tsx`), and **Simple vs. Admin/NOC Mode** switcher |
| `app/page.tsx`, `components/dashboard/*`, `components/simple/SimpleOverviewView.tsx` | Overview & Speed Telemetry (`/`) | Interactive `HyperSpeedGauge` internet speed benchmark, live `BandwidthThroughputChart`, `LiveLatencyAreaChart`, `HostLatencyBarChart`, KPI summary cards, and plain-English Simple Mode overview |
| `app/discovery/page.tsx`, `components/discovery/*`, `components/simple/SimpleDeviceGrid.tsx` | Feature 1 — Discovery (`/discovery`) | Active NIC metadata strip, subnet scan trigger, device inventory cards (`LanDeviceCard.tsx`), one-click deep links to Ping/Port Scan (`?target=IP`), and custom interactive SVG `InteractiveSubnetTopology` map |
| `app/connectivity/page.tsx` | Features 2, 3 & Bonus 4 (`/connectivity`) | Multi-target Ping Console with live WebSocket reply feed, sortable Feature 3 Network Statistics QoS Table, and Async TCP/UDP Socket Port Scanner Matrix with banner inspection |
| `app/packets/page.tsx`, `components/packets/OsiProtocolDonutChart.tsx` | Bonus 5 — Wireshark (`/packets`) | Live Scapy capture controls with BPF filter input, `.pcap`/`.pcapng` drag-and-drop upload, OSI protocol breakdown donut chart, 3-pane packet list / OSI L2–L7 tree / 16-byte hex+ASCII viewer, `.pcap` download, and desktop Wireshark launcher |
| `app/security/page.tsx`, `components/security/*`, `components/simple/SimpleSecurityView.tsx` | Feature 5 & Bonuses 3, 7 (`/security`) | `PostureSummaryHero` with `SecurityScoreRing`, severity-grouped `SecurityAdvisoryCard` items with copyable `netsh`/`ufw` remediation commands, `AlertDeliveryPanel` (SMTP + Local Outbox), and `StorageModePanel` (SQLite/PostgreSQL hot-swap) |
| `app/reports/page.tsx`, `components/reports/*`, `components/simple/SimpleReportsView.tsx` | Feature 4 & Bonus 2 (`/reports`) | Report history list, `SnapshotTelemetryCard`, `ReportDocumentPreview`, and one-click Technical PDF, Simple User PDF, RFC 4180 CSV, and JSON downloads |
| `store/useNetPulseStore.ts` | Global State & WS Client | React 19 `useSyncExternalStore`-based reactive store managing `uiMode`, active NIC, devices, QoS stats, alerts, rolling telemetry series, speedtest progress, and automatic `/ws/monitor` lifecycle |
| `lib/api/*.ts` & `types/netpulse.ts` | Typed REST Client Layer | Modular typed wrappers (`discovery.ts`, `connectivity.ts`, `packets.ts`, `security.ts`, `reports.ts`, `system.ts`) sharing canonical TypeScript interfaces with the FastAPI schemas |

---

## Use Case Diagram

While **Figure 3** in Section II modeled high-level system boundaries and actor goals, **Figure 4** illustrates the **implementation-level use case realization**, tracing how concrete user actions in the Next.js/Tauri presentation tier traverse FastAPI REST endpoints and WebSocket channels into Python service engines and SQLModel persistence tables.

> **[PLACEHOLDER — FIGURE 4: IMPLEMENTATION-LEVEL USE CASE REALIZATION DIAGRAM]**  
> *Insert UML Use Case Realization / Actor-to-Module Interaction Diagram here (recommended size: 1600 × 1100 px, landscape).*  
> *Required elements across four vertical swimlanes:*  
> 1. **Actors & UI Entrypoints:** `Admin / Simple User` interacting with `/`, `/discovery`, `/connectivity`, `/packets`, `/security`, and `/reports`.  
> 2. **Implemented Use Cases (`UC-01` to `UC-08`) & Transport Contracts:** Explicit HTTP method + `/api/v1/*` endpoint and `WS /ws/monitor` event labels (`scan_progress`, `ping_reply`, `speedtest_progress`, `telemetry_tick`).  
> 3. **Python Service Realizations:** Exact service modules (`interface_detector.py`, `network_scanner.py`, `ping_engine.py`, `port_scanner.py`, `packet_analyzer.py`, `security_advisor.py`, `report_generator.py`, `email_notifier.py`, `ws_manager.py`, `database.py`).  
> 4. **Persistence & External Artifacts:** Exact SQLModel tables (`scan_sessions`, `discovered_devices`, `ping_samples`, `host_qos_stats`, `port_scan_results`, `pcap_capture_sessions`, `security_alerts`, `diagnostic_reports`, `email_alert_logs`) and file outputs (`*.pcap`, `*.pdf`, `*.csv`).

**Figure 4.** Implementation-Level Use Case Realization and Component-to-Module Traceability Diagram Mapping Actors to Next.js Routes, FastAPI Endpoints, Python Services, and Persistence Tables.

**Table 9** provides the complete programmatic traceability matrix corresponding to **Figure 4**, documenting the exact API routes, WebSocket events, Python service handlers, and database tables invoked for every implemented use case.

**Table 9.** Implementation-Level Use Case Realization Matrix Mapping Use Cases to UI Routes, API Endpoints, Services, and Tables.

| Use Case ID | Next.js UI Route | REST / WebSocket Endpoints | Invoked Python Services | Persisted Tables & Output Artifacts |
| :--- | :--- | :--- | :--- | :--- |
| **UC-01 (Subnet Discovery)** | `/discovery` (Admin & Simple) | `GET /api/v1/discovery/interfaces`<br>`POST /api/v1/discovery/scan`<br>`GET/DELETE /api/v1/discovery/devices`<br>`WS: scan_progress` | `interface_detector.py`, `network_scanner.py`, `oui_lookup.py` | `scan_sessions`, `discovered_devices` |
| **UC-02 (Ping, QoS & Speedtest)** | `/connectivity`, `/` | `POST /api/v1/connectivity/ping`<br>`GET /api/v1/connectivity/stats`<br>`POST /api/v1/connectivity/speedtest`<br>`POST /api/v1/connectivity/speedtest/stop`<br>`WS: ping_reply`, `speedtest_progress` | `ping_engine.py`, `speedtest_engine.py` | `ping_samples`, `host_qos_stats` |
| **UC-03 (TCP/UDP Port Scan)** | `/connectivity` (`?tab=ports`) | `POST /api/v1/connectivity/ports/scan`<br>`GET /api/v1/connectivity/ports/{ip}` | `port_scanner.py` | `port_scan_results`, updates `discovered_devices.open_ports_summary` |
| **UC-04 (Wireshark PCAP Analysis)** | `/packets` | `POST /api/v1/packets/capture`<br>`POST /api/v1/packets/upload`<br>`GET /api/v1/packets/sessions/{id}`<br>`GET /api/v1/packets/sessions/{id}/download`<br>`POST /api/v1/packets/sessions/{id}/open-wireshark` | `packet_analyzer.py`, `platform_utils.py` | `pcap_capture_sessions`, `captures/*.pcap` |
| **UC-05 (Security Evaluation)** | `/security` (Admin & Simple) | `POST /api/v1/security/evaluate`<br>`GET /api/v1/security/recommendations` | `security_advisor.py` | `security_alerts` |
| **UC-06 (Diagnostic Reports & PDF)** | `/reports` (Admin & Simple) | `POST /api/v1/reports/generate`<br>`GET /api/v1/reports`<br>`GET /api/v1/reports/{id}`<br>`GET /api/v1/reports/{id}/pdf?mode=technical\|simple`<br>`GET /api/v1/reports/{id}/csv` | `report_generator.py` | `diagnostic_reports`, `reports/NetPulse_Report_*.pdf`, `reports/NetPulse_Simple_Report_*.pdf`, `.csv` stream |
| **UC-07 (Email Alerts & Outbox)** | `/security` | `POST /api/v1/security/alerts/email`<br>`GET /api/v1/security/alerts/outbox` | `email_notifier.py` | `email_alert_logs` |
| **UC-08 (Live Monitoring & Cloud DB)** | Global Shell & `/security` | `GET /api/v1/health`<br>`GET /api/v1/system/bandwidth`<br>`POST /api/v1/system/monitoring-toggle`<br>`POST /api/v1/system/database-mode`<br>`WS /ws/monitor` (`telemetry_tick`) | `ws_manager.py`, `database.py`, `main.py` | Live `psutil` stream; switches between `netpulse.db` (SQLite WAL) and Cloud PostgreSQL |

---

# IV. RESULTS AND TESTING

## Screenshots

The NetPulse user interface was verified across all six statically prerendered routes in both standard web browser deployment (`http://localhost:3000`) and Tauri v2 native desktop execution. The placeholders below demarcate the six primary visual captures required for the final print submission.

> **[PLACEHOLDER — FIGURE 5: SCREENSHOT — OVERVIEW DASHBOARD & LIVE TELEMETRY]**  
> *Insert full-window screenshot of route `/` (`Speed & NetPulse Overview`) here (recommended resolution: 1440 × 900 px).*  
> *Capture checklist:* Top status header displaying active NIC (`Wi-Fi`, IP, CIDR), `LIVE 2s` WebSocket pill with live `RX/TX kbps`, Simple/Admin mode toggle, KPI metric strip (Active Hosts, Subnet Avg RTT, Packet Loss %, Security Grade), Interactive Speedometer gauge, Real-Time Bandwidth Throughput chart, and Network Latency Spectrum area chart.

**Figure 5.** NetPulse Overview Dashboard Showing Real-Time Speedometer, Live Bandwidth Throughput (`TX/RX kbps`), Subnet QoS Metrics, and Simple/Admin Mode Toggle.

> **[PLACEHOLDER — FIGURE 6: SCREENSHOT — NETWORK DISCOVERY & SUBNET TOPOLOGY MAP]**  
> *Insert full-window screenshot of route `/discovery` (`LAN Devices & Map`) here (recommended resolution: 1440 × 900 px).*  
> *Capture checklist:* Active interface summary banner (Local IP, Netmask, Default Gateway, Safe CIDR `/24`), Scan trigger controls, Discovered LAN Device Inventory displaying IPv4, MAC address, offline IEEE OUI Vendor, Reverse DNS hostname, OS guess, RTT, discovery method badge (`ARP_L2` / `ICMP_L3` / `TCP_L4`), one-click Ping/Port Scan links, and the interactive SVG Gateway-to-Host Subnet Topology Map.

**Figure 6.** Network Discovery Interface Displaying Active NIC Metadata, Discovered LAN Device Inventory with Offline OUI Vendors, and Interactive SVG Subnet Topology Map.

> **[PLACEHOLDER — FIGURE 7: SCREENSHOT — CONNECTIVITY CONSOLE, QoS STATS & PORT SCANNER]**  
> *Insert full-window screenshot of route `/connectivity` (`Ping, Stats & Ports`) here (recommended resolution: 1440 × 900 px).*  
> *Capture checklist:* Multi-target ping parameter panel (Target IP, Packet Count, Payload Size, Protocol `auto`/`icmp`/`tcp`), live streamed sequence replies, Feature 3 Network Statistics table (`Hostname`, `IP Address`, `Min RTT`, `Avg RTT`, `Max RTT`, `Jitter`, `Packet Loss %`, `Ping Method`), and the Asynchronous TCP/UDP Socket Port Scanner results table displaying open ports, protocol, grabbed banners, OSI layer mapping, and risk badges.

**Figure 7.** Connectivity Testing Console, Feature 3 Network Statistics QoS Table, and Asynchronous TCP/UDP Socket Port Scanner Matrix.

> **[PLACEHOLDER — FIGURE 8: SCREENSHOT — WIRESHARK 3-PANE PACKET DISSECTOR]**  
> *Insert full-window screenshot of route `/packets` (`Wireshark Analyzer`) here (recommended resolution: 1440 × 900 px).*  
> *Capture checklist:* Capture toolbar (Interface selector, BPF filter bar, Capture button, Upload `.pcap`/`.pcapng`, Download `.pcap`, Launch in Wireshark Desktop), OSI Protocol Breakdown Donut Chart, and the 3-Pane Inspector showing (1) Packet Summary List, (2) Expandable OSI Layer 2/3/4/7 Protocol Tree, and (3) Classic 16-Byte Hexadecimal + ASCII Payload Dump.

**Figure 8.** Wireshark-Compatible Three-Pane Packet Dissector Displaying Packet Summary Table, Expandable OSI Layer 2–7 Protocol Tree, and 16-Byte Hexadecimal/ASCII Payload Dump.

> **[PLACEHOLDER — FIGURE 9: SCREENSHOT — SECURITY ADVISOR, EMAIL OUTBOX & HYBRID DB]**  
> *Insert full-window screenshot of route `/security` (`Security & Alerts`) here (recommended resolution: 1440 × 900 px).*  
> *Capture checklist:* Posture Summary Hero featuring the `0–100` Security Score Ring and Letter Grade (`A–F`), categorized recommendation cards (`CONNECTIVITY`, `AVAILABILITY`, `FIREWALL`, `AUTHENTICATION`) with severity badges and copy-paste `netsh advfirewall` / `ufw` remediation blocks, Email Alert dispatch panel with Local Outbox message history, and the Hybrid Storage Mode panel (`Local SQLite WAL` vs. `Cloud PostgreSQL`).

**Figure 9.** Security Advisor Dashboard Showing Deterministic 0–100 Security Index, Categorized Vulnerability Cards with Copy-Paste `netsh`/`ufw` Remediation Commands, Local Email Outbox, and Hybrid Storage Controls.

> **[PLACEHOLDER — FIGURE 10: SCREENSHOT — DIAGNOSTIC REPORT CENTER & COMPILED VECTOR PDF]**  
> *Insert split or composite screenshot of route `/reports` (`Results & PDF Reports`) alongside an opened page of `NetPulse_Diagnostic_Report_*.pdf` here (recommended resolution: 1440 × 900 px).*  
> *Capture checklist:* Report Generator trigger, archived report history table, On-Screen Report Document Preview, export buttons (`Technical PDF`, `Simple User PDF`, `CSV`, `JSON`), and visual preview of the ReportLab multi-page vector PDF featuring executive KPI boxes, discovered devices table, QoS metrics table, open ports table, and security advisories.

**Figure 10.** Diagnostic Report Builder Showing Interactive On-Screen Preview, Dual-Audience PDF Export Controls, and Compiled Multi-Page ReportLab Vector PDF Output.

---

## Performance Evaluation

Comprehensive testing and empirical performance evaluation were executed on a Windows 11 (64-bit) workstation running **Python 3.12.10**, **Next.js 16.4.6**, **Node.js 20**, and **SQLite WAL**. Evaluation encompassed five dimensions: (1) automated backend unit and integration testing, (2) live feature-by-feature functional benchmarking, (3) FastAPI REST API contract verification, (4) multi-scenario edge-case resilience testing, and (5) frontend static build and document generation efficiency.

### 1. Automated Backend Unit and Integration Test Suite (`pytest`)

The backend test suite (`backend/tests/`) consists of **24 automated test cases distributed across 8 test modules** executed via `pytest 9.2.0` and `pytest-asyncio 1.5.0` against isolated temporary SQLite databases (`conftest.py`) and asynchronous `httpx.ASGITransport` clients. **Table 10** catalogs the test coverage across all subsystems.

**Table 10.** Automated Backend `pytest` Verification Suite Breakdown (24 Test Cases Across 8 Modules).

| Test Module (`backend/tests/...`) | Test Count | Verified Test Cases & Assertions | Result |
| :--- | :---: | :--- | :---: |
| `test_api.py` | 4 | `test_health_and_cors_policy` (validates strict localhost CORS & rejects untrusted origins), `test_system_bandwidth_and_monitoring_toggle`, `test_discovery_and_connectivity_endpoints` (including HTTP 400 guard on empty targets), `test_security_packets_and_reports_contracts` | **4 / 4 PASS** |
| `test_interface_detector.py` | 3 | `test_score_interface_prioritizes_wifi_over_virtual_adapters`, `test_compute_subnet_ranges_standard_24_and_large_16_cap`, `test_get_network_interfaces_returns_active_nic` | **3 / 3 PASS** |
| `test_network_scanner.py` | 2 | `test_oui_lookup_offline_and_randomized_mac`, `test_live_subnet_discovery_no_simulated_devices` (verifies pure real-host discovery) | **2 / 2 PASS** |
| `test_ping_engine.py` | 4 | `test_parse_ping_rtt_and_cross_platform_args` (Windows/macOS/Linux flags + `<1ms -> 0.5ms`), `test_repeated_ping_keeps_sent_recv_consistent_with_loss`, `test_calculate_qos_metrics_normal_and_total_loss`, `test_ping_localhost_and_unreachable_ip` | **4 / 4 PASS** |
| `test_port_scanner.py` | 3 | `test_standard_preset_includes_full_well_known_range` (`20–1024`), `test_port_scanner_detects_local_ephemeral_tcp_server` (live banner grab), `test_port_scanner_detects_local_ephemeral_udp_server` (`SOCK_DGRAM` datagram reply) | **3 / 3 PASS** |
| `test_packet_analyzer.py` | 2 | `test_osi_dissection_and_hex_dump` (Ethernet/IPv4/TCP/UDP/ICMP/ARP L2–L7 dissection & 16-byte hex formatting), `test_load_pcap_session_from_disk` | **2 / 2 PASS** |
| `test_report_generator.py` | 4 | `test_report_includes_open_ports_in_pdf_and_csv`, `test_generate_diagnostic_report_and_pdf_bytes` (`%PDF-1.4` header validation), `test_simple_report_translation_rules_and_jargon_free_pdf`, `test_pdf_endpoint_supports_simple_technical_and_default_modes` | **4 / 4 PASS** |
| `test_security_advisor.py` | 2 | `test_security_score_can_reach_zero_and_persisted_get_is_readonly`, `test_security_advisor_covers_all_four_pdf_categories_and_email_outbox` | **2 / 2 PASS** |
| **TOTAL AUTOMATED SUITE** | **24** | **Full Core (Features 1–5) + Bonus (1–7) + API Security Coverage** | **24 / 24 (100%)** |

### 2. Live Feature Verification & Empirical Metrics

Each core feature and innovation module was empirically audited against expected engineering criteria. **Table 11** reports the measured experimental values captured during live verification (`08-FEATURE-VERIFICATION-AND-AUDIT-REPORT.md`).

**Table 11.** Live Feature-by-Feature Functional Verification and Empirical Benchmark Results.

| Audit ID | Subsystem Tested | Test Input / Experimental Condition | Measured Empirical Output | Status |
| :--- | :--- | :--- | :--- | :---: |
| **F1.1** | Smart NIC Scoring | 5 host interfaces (`Wi-Fi`, `Loopback`, `vEthernet (WSL)`, Bluetooth × 2) | `Wi-Fi` selected automatically (**Score = 195**); IP `192.168.254.102`, Gateway `192.168.254.254`, Netmask `255.255.255.0` | **PASS** |
| **F1.2** | Subnet Safety Cap | Standard `192.168.1.100/24` vs. Campus `10.0.5.20/16` | `/24` -> `254` hosts (`capped=False`); `/16` -> auto-sliced to `10.0.5.0/24` (`254` hosts, `capped=True`) | **PASS** |
| **F1.4** | Offline OUI Lookup | Enterprise, consumer, randomized (`02:11:...`), and loopback MACs | Resolved `Cisco Systems`, `Apple, Inc.`, `TP-Link Technologies`, `Randomized / Private MAC (Mobile/OS)`, `Loopback Interface` offline | **PASS** |
| **F2.1** | Loopback Ping (`<1ms`) | 4 ICMP probes to `127.0.0.1` | Sent=4, Recv=4, Packet Loss=`0.0%`, Avg RTT=`0.20 ms`, Method=`ICMP` | **PASS** |
| **F2.2** | Unreachable Host | Probe to IANA non-routable `192.0.2.1` | Sent=1, Recv=0, Packet Loss=`100.0%`, Status=`OFFLINE`, zero-division guard verified | **PASS** |
| **F2.3** | TCP-Ping Fallback | Ephemeral TCP port with ICMP suppressed | Handshake RTT=`1.85 ms`, confirmed `ONLINE` via TCP connect/RST timing | **PASS** |
| **F3.1** | QoS Math Verification | Controlled RTT sequence `[2.0, 4.0, 6.0, 4.0]` ms | Min=`2.0 ms`, Avg=`4.0 ms`, Max=`6.0 ms`, IPDV Jitter=`2.0 ms`, Loss=`0.0%` | **PASS** |
| **F3.3** | Subnet QoS Aggregation | 13 monitored subnet hosts persisted in `host_qos_stats` | Subnet Avg RTT=`25.34 ms`, Max RTT=`130.14 ms`, Overall Packet Loss=`8.65%` | **PASS** |
| **F4.2** | ReportLab Vector PDF | Full subnet snapshot (devices, QoS, open ports, 15 advisories) | Valid `%PDF-1.4` generated in **0.08 s** (`8,066–10,118 bytes`); zero external binary dependencies | **PASS** |
| **F4.3** | RFC 4180 CSV Export | Multi-section tabular report export | Valid 4-section CSV (`8,669–11,531 bytes`): Devices, Ping/QoS, Security Advisories, Open TCP/UDP Ports | **PASS** |
| **F5.1–F5.5** | Security Rule Engine | Degraded link (`12.5%` loss), offline printer (`100%` loss), exposed ports (`23`, `445`, etc.) | Flagged all 4 required categories; generated Windows `netsh` & Linux `ufw` commands; score verified across full `0–100` (`Grade F` to `Grade A`) range | **PASS** |
| **B.3** | Email & Local Outbox | Test alert addressed to `instructor@wvsu.edu.ph` in offline mode | Logged cleanly in `email_alert_logs` (`delivery_mode="LOCAL_OUTBOX_SIMULATED"`) without crashing | **PASS** |
| **B.4** | Async Port Scanner | Ephemeral local TCP SSH mock server & UDP responder + `20–1024` preset | Captured exact TCP banner (`SSH-2.0-NetPulse_Test_Server`) and UDP reply (`NetPulse-UDP-OK`) | **PASS** |
| **B.5** | Wireshark Dissector | 12-packet multi-protocol capture (ARP, ICMP, DNS, TCP, HTTP) | Accurate OSI L2–L7 parsing, 16-byte hex+ASCII dumps, lossless `.pcap` binary export & reload | **PASS** |
| **B.6** | WebSocket Telemetry | 2-second `/ws/monitor` `psutil` throughput loop | Instantaneous reading: TX=`250.86 kbps`, RX=`5.45 kbps`, Sent=`3,136.66 MB`, Recv=`531.10 MB` | **PASS** |
| **B.7** | Hybrid Database | SQLite WAL initialization & Cloud PostgreSQL switcher validation | Active `SQLITE_LOCAL` (`PRAGMA journal_mode=WAL`), verified connection check & safe fallback on empty cloud URL | **PASS** |

### 3. FastAPI REST API Endpoint Verification

All 15 primary REST API routes under `/api/v1` were probed via automated HTTP contract tests to confirm schema compliance, content-type headers, and error handling, as summarized in **Table 12**.

**Table 12.** FastAPI REST API Endpoint Contract Verification Results (`/api/v1/*`).

| Method | Endpoint Path | Expected HTTP | Observed HTTP | Verified Content / Contract Behavior | Status |
| :---: | :--- | :---: | :---: | :--- | :---: |
| `GET` | `/api/v1/health` | `200` | `200 OK` | Returns service version, DB status, Npcap availability, WS client count, and active NIC | **PASS** |
| `GET` | `/api/v1/discovery/interfaces` | `200` | `200 OK` | Returns scored NIC list and highest-scoring physical adapter metadata | **PASS** |
| `POST` | `/api/v1/discovery/scan` | `200` | `200 OK` | Executes 3-tier live sweep and persists `ScanSession` + `DiscoveredDevice` rows | **PASS** |
| `GET` | `/api/v1/discovery/devices` | `200` | `200 OK` | Returns deduplicated device inventory with online counts and latest scan metadata | **PASS** |
| `POST` | `/api/v1/connectivity/ping` | `200` / `400` | `200 OK` / `400` | Executes 3-tier ping on valid targets; cleanly rejects empty targets with HTTP `400` | **PASS** |
| `GET` | `/api/v1/connectivity/stats` | `200` | `200 OK` | Returns Feature 3 per-host QoS rows plus subnet average/max RTT and packet loss | **PASS** |
| `POST` | `/api/v1/connectivity/ports/scan` | `200` | `200 OK` | Executes concurrent TCP/UDP scan (`quick`/`standard`/`udp`/`custom`) with banner grab | **PASS** |
| `GET` | `/api/v1/packets/sessions` | `200` | `200 OK` | Lists persisted `.pcap` capture sessions with JSON protocol breakdown | **PASS** |
| `GET` | `/api/v1/security/recommendations` | `200` | `200 OK` | Read-only retrieval of security score, grade, and categorized `SecurityAlert` rows | **PASS** |
| `GET` | `/api/v1/security/alerts/outbox` | `200` | `200 OK` | Lists archived SMTP and offline-simulated email alert records | **PASS** |
| `POST` | `/api/v1/security/alerts/email` | `200` | `200 OK` | Dispatches via STARTTLS SMTP or stores safely in Local Outbox | **PASS** |
| `POST` | `/api/v1/reports/generate` | `200` | `200 OK` | Compiles structured snapshot and builds ReportLab vector PDF artifact on disk | **PASS** |
| `GET` | `/api/v1/reports` | `200` | `200 OK` | Returns reverse-chronological list of archived `DiagnosticReport` snapshots | **PASS** |
| `GET` | `/api/v1/reports/{id}/csv` | `200` | `200 OK` | Streams 4-section RFC 4180 CSV (`text/csv`) | **PASS** |
| `GET` | `/api/v1/reports/{id}/pdf` | `200` | `200 OK` | Streams vector PDF (`application/pdf`) supporting `?mode=technical` and `?mode=simple` | **PASS** |

### 4. Multi-Scenario Edge-Case Resilience Evaluation

Because real-world university laboratories and student laptops present hostile execution environments, NetPulse was explicitly stress-tested against six common failure scenarios documented in **Table 13**.

**Table 13.** Multi-Scenario Edge-Case Resilience and Fallback Behavior Evaluation.

| Real-World Edge Case | Conventional Failure Mode | NetPulse Verified Safeguard | Outcome |
| :--- | :--- | :--- | :---: |
| **Non-Admin / Missing Npcap on Windows** | `scapy.srp()` and raw sockets crash with `PermissionError` | Graceful fallback from Layer 2 ARP to Layer 3 OS ICMP + Layer 4 TCP connect + `arp -a`; Wireshark inspector remains functional via `.pcap`/`.pcapng` upload | **PASS** |
| **Air-Gapped / Offline Classroom LAN** | External OUI APIs, CDN scripts, cloud DBs, and SMTP fail | 100% offline-capable: embedded OUI dictionary, local SQLite WAL, Local Outbox email preview, and custom zero-dependency SVG charts | **PASS** |
| **Oversized Campus Subnets (`/16`, `/8`)** | Scanning 65,534+ hosts exhausts sockets and hangs UI | Automatic `/24` neighborhood slicing caps active scans to 254 usable host addresses (`is_large_subnet_capped=True`) | **PASS** |
| **Virtual / VPN Adapters (WSL, Docker, VMware)** | Scanner binds to `172.x.x.x` or `192.168.56.1` instead of LAN | Heuristic NIC scoring penalizes virtual adapters (`-65` / `-60`) and prioritizes default-route physical Wi-Fi/Ethernet (`+195`) | **PASS** |
| **Windows Defender Blocking Inbound ICMP** | Active Windows hosts report 100% loss and appear offline | Tier 3 TCP-Ping handshake (`SYN -> SYN-ACK / RST`) detects host liveness and measures TCP handshake RTT (`1.85 ms`) | **PASS** |
| **Sub-Millisecond Localhost / Gigabit RTT** | Regex expecting `time=Xms` fails on `time<1ms` | Precision multi-locale regex normalizes `time<1ms` to `0.5 ms`; zero-division guards prevent `ZeroDivisionError` at 100% loss | **PASS** |

### 5. Frontend Build & Resource Efficiency Analysis

**Table 14** summarizes the measured compilation, static prerendering, and backend PDF rendering performance observed during production build verification.

**Table 14.** Frontend Static Prerender Build, PDF Generation, and Resource Efficiency Metrics.

| Performance Metric | Tool / Execution Command | Measured Result | Engineering Assessment |
| :--- | :--- | :--- | :--- |
| **TypeScript Type Safety Check** | `npx tsc --noEmit` | Exit Code `0` (**0 errors**) | Strict end-to-end type alignment between API client and UI views |
| **Next.js 16 Production Compile** | `npm run build` (`next build --webpack`) | **791 ms** | Fast single-worker deterministic bundle compilation |
| **Static Page Prerendering** | Next.js Static Exporter (`out/`) | **424 ms** for 9 static pages (6 routes + `_not-found`/404) | Instantaneous browser load and zero Node.js server dependency inside Tauri v2 desktop bundle |
| **Vector PDF Compilation Latency** | `ReportLab` Platypus (`report_generator.py`) | **0.08 s** (~8–10 KB vector file) | Over 10× faster and far lighter than headless-browser PDF rendering |
| **WebSocket Telemetry Cadence** | `WebSocketManager` (`/ws/monitor`) | **2.0 s** heartbeat interval | Real-time TX/RX and latency visibility with negligible CPU overhead |
| **Port Scanner Concurrency Bound** | `asyncio.Semaphore(100)` (`port_scanner.py`) | Max **100** concurrent sockets (`0.65–0.75 s` timeout) | Completes 25-port quick scans in under 2 seconds without exhausting Windows ephemeral ports |

---

# V. CONCLUSION AND RECOMMENDATION

## Conclusion

This project successfully designed, implemented, and empirically validated **NetPulse**, an automated Network Monitoring, Traffic Inspection, and Security Performance Diagnostic System developed in fulfillment of CCS 234 (Communications and Networking). By unifying low-level Python networking protocols (`scapy`, `icmplib`, `socket`, `asyncio`, `psutil`, and `ipaddress`) with a decoupled FastAPI backend, hybrid SQLModel persistence (SQLite WAL and hot-swappable Cloud PostgreSQL), pure-Python ReportLab PDF compilation, and a dual-mode Next.js 16 / Tauri v2 user interface, NetPulse directly resolves the fragmentation, firewall-masking, privilege-failure, and offline-reliability limitations prevalent in conventional LAN diagnostic tools.

Empirical verification confirmed a **100% pass rate** across all 24 automated backend `pytest` unit and integration tests, all 15 verified FastAPI REST API contracts, all 6 statically prerendered web routes, and all 6 real-world edge-case resilience benchmarks. Key engineering achievements include: (1) accurate physical NIC prioritization (scoring `Wi-Fi` at `195` over WSL/virtual adapters) paired with automatic `/24` safety capping on oversized subnets; (2) resilient three-tier discovery and three-tier connectivity testing capable of detecting ICMP-filtered Windows hosts via TCP handshakes and parsing sub-millisecond `time<1ms` responses without precision loss; (3) mathematically rigorous QoS telemetry (Min/Avg/Max RTT, RFC 3550-style IPDV jitter, and packet loss percentage); (4) Wireshark-compatible `.pcap`/`.pcapng` three-pane OSI Layer 2–7 packet dissection; (5) deterministic four-category security auditing generating copy-paste Windows `netsh` and Linux `ufw` remediation rules; and (6) rapid (`0.08 s`) dual-audience vector PDF reporting paired with a Simple/Admin dual-mode interface accessible to both technical engineers and non-technical users.

## Recommendations

To extend NetPulse beyond the scope of the current CCS 234 capstone implementation toward enterprise-grade multi-subnet production deployment, the following technical enhancements are recommended for future iterations:

1. **Full IPv6 Dual-Stack Discovery and Telemetry:** Extend `interface_detector.py`, `network_scanner.py`, and `ping_engine.py` to support IPv6 Neighbor Discovery Protocol (NDP / ICMPv6 Type 135–136) alongside IPv4 ARP so modern dual-stack campus networks can be audited comprehensively.
2. **SNMPv3 Polling and Managed Switch Port Mapping:** Incorporate authenticated SNMPv3 (`pysnmp`) MIB-II queries to retrieve switch MAC forwarding tables, VLAN memberships, and per-interface error counters from managed campus switches, enriching the SVG topology map with physical switch-port links.
3. **Role-Based Access Control (RBAC) and TLS Transport for Multi-User LAN Deployment:** While NetPulse is currently hardened for local workstation and Tauri desktop execution via restricted CORS policies, deploying the backend on a shared NOC server should incorporate OAuth2/JWT authentication, role-based permissions separating read-only viewers from active scanners, and HTTPS/WSS termination.
4. **Long-Term Time-Series Retention and Anomaly Forecasting:** Integrate automated scheduled background sweeps (`APScheduler` or cron-based polling) with rolling 30-day baseline latency modeling (e.g., exponentially weighted moving averages or z-score anomaly detection) to proactively trigger email or webhook alerts before subtle packet loss escalates into full link outages.
5. **Cross-Platform Mobile Companion Deployment:** Leverage the documented Tauri 2 + embedded CPython (Chaquopy) architecture (`implementation-plan/07-MOBILE-APK-TAURI2-CHAQUOPY-SQLITE.md`) to compile an Android APK companion build enabling on-the-go Wi-Fi diagnostics during physical campus network walkthroughs.

---

# REFERENCES

[1] J. F. Kurose and K. W. Ross, *Computer Networking: A Top-Down Approach*, 8th ed. Hoboken, NJ, USA: Pearson, 2021.

[2] A. S. Tanenbaum, N. Feamster, and D. J. Wetherall, *Computer Networks*, 6th ed. Hoboken, NJ, USA: Pearson, 2021.

[3] K. Scarfone and P. Hoffman, "Guidelines on Firewalls and Firewall Policy," *National Institute of Standards and Technology (NIST)*, Special Publication 800-41, Rev. 1, Sep. 2009. [Online]. Available: https://doi.org/10.6028/NIST.SP.800-41r1

[4] H. Schulzrinne, S. Casner, R. Frederick, and V. Jacobson, "RTP: A Transport Protocol for Real-Time Applications," *Internet Engineering Task Force (IETF)*, RFC 3550, Jul. 2003. [Online]. Available: https://datatracker.ietf.org/doc/html/rfc3550

[5] C. Demichelis and P. Chimento, "IP Packet Delay Variation Metric for IP Performance Metrics (IPPM)," *Internet Engineering Task Force (IETF)*, RFC 3393, Nov. 2002. [Online]. Available: https://datatracker.ietf.org/doc/html/rfc3393

[6] Wireshark Foundation, *Wireshark User's Guide and Libpcap Capture File Format Specification*, 2025. [Online]. Available: https://www.wireshark.org/docs/wsug_html_chunked/

[7] D. C. Plummer, "An Ethernet Address Resolution Protocol: Or Converting Network Protocol Addresses to 48.bit Ethernet Address for Transmission on Ethernet Hardware," *Internet Engineering Task Force (IETF)*, RFC 826, Nov. 1982. [Online]. Available: https://datatracker.ietf.org/doc/html/rfc826

[8] J. Postel, "Internet Control Message Protocol," *Internet Engineering Task Force (IETF)*, RFC 792, Sep. 1981. [Online]. Available: https://datatracker.ietf.org/doc/html/rfc792

[9] W. Eddy, "Transmission Control Protocol (TCP)," *Internet Engineering Task Force (IETF)*, RFC 9293, Aug. 2022. [Online]. Available: https://datatracker.ietf.org/doc/html/rfc9293

[10] J. Postel, "User Datagram Protocol," *Internet Engineering Task Force (IETF)*, RFC 768, Aug. 1980. [Online]. Available: https://datatracker.ietf.org/doc/html/rfc768

[11] I. Fette and A. Melnikov, "The WebSocket Protocol," *Internet Engineering Task Force (IETF)*, RFC 6455, Dec. 2011. [Online]. Available: https://datatracker.ietf.org/doc/html/rfc6455

[12] Y. Shafranovich, "Common Format and MIME Type for Comma-Separated Values (CSV) Files," *Internet Engineering Task Force (IETF)*, RFC 4180, Oct. 2005. [Online]. Available: https://datatracker.ietf.org/doc/html/rfc4180

[13] IEEE Standards Association, *IEEE 802.3 Standard for Ethernet and Registration Authority OUI/MA-L Public Listing*, Piscataway, NJ, USA: IEEE, 2024. [Online]. Available: https://standards.ieee.org/products-programs/regauth/

[14] P. A. Grassi, J. L. Fenton, E. M. Newton, R. A. Perlner, A. R. Regenscheid, W. E. Burr, J. P. Richer, N. B. Lefkovitz, J. M. Danker, Y.-Y. Choong, K. K. Greene, and M. F. Theofanos, "Digital Identity Guidelines: Authentication and Lifecycle Management," *National Institute of Standards and Technology (NIST)*, Special Publication 800-63B, Jun. 2017. [Online]. Available: https://doi.org/10.6028/NIST.SP.800-63b

[15] P. Biondi and the Scapy Community, *Scapy: Interactive Packet Manipulation Tool Documentation (v2.6)*, 2025. [Online]. Available: https://scapy.readthedocs.io/

[16] S. Ramírez, *FastAPI Framework and SQLModel ORM Technical Documentation*, 2025. [Online]. Available: https://fastapi.tiangolo.com/ and https://sqlmodel.tiangolo.com/

[17] Vercel, Inc., *Next.js 16 App Router and Static Exports Documentation*, 2026. [Online]. Available: https://nextjs.org/docs

[18] Tauri Programme within The Commons Conservancy, *Tauri v2 Architecture, Sidecars, and Application Bundling Documentation*, 2025. [Online]. Available: https://v2.tauri.app/

[19] D. R. Hipp et al., *SQLite Write-Ahead Logging (WAL) Technical Specification*, SQLite Consortium, 2025. [Online]. Available: https://www.sqlite.org/wal.html

[20] ReportLab Inc., *ReportLab PDF Library User Guide (Platypus Layout Engine)*, v4.2, 2025. [Online]. Available: https://docs.reportlab.com/
