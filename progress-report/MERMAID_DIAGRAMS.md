# NetPulse NOC: Concise System Design & Architecture Diagrams

> **Documentation-Ready Edition:** These diagrams have been streamlined specifically for academic reports, Word documents, slide decks, and Notion/GitHub documentation. They feature compact node labels, clean linear flows, and minimal visual clutter to ensure readability when embedded in standard single-column pages. Each diagram is accompanied by a formal figure label and a comprehensive one-paragraph technical explanation.

---

## 1. Network Architecture Diagram (3-Tier & OSI Model)

```mermaid
flowchart TD
    %% Presentation Tier
    subgraph TIER1["Tier 1: Presentation Layer"]
        WEB["<b>Next.js 16 Web Dashboard</b><br/>Port 3000 • Recharts & React Flow"]
        TK["<b>Native Python Tkinter GUI</b><br/>backend/tkinter_gui.py • Standalone Console"]
    end

    %% Communication Bus
    subgraph BUS["Communication & Telemetry Bus"]
        API["HTTP REST API (Port 8000)"]
        WS["WebSocket Stream (/ws/monitor)"]
    end

    %% Backend Core
    subgraph TIER2["Tier 2: FastAPI Backend Core (Port 8000)"]
        direction TB
        subgraph MODULES["Core Engine Subsystems"]
            direction LR
            DISC["1. Network Discovery<br/>(Smart NIC & L2 ARP)"]
            PING["2. Precision Ping & QoS<br/>(3-Tier Ping & Jitter)"]
            PORT["3. Port Scanner<br/>(Async Sockets & Banners)"]
        end
        subgraph DIAGNOSTICS["Diagnostics & Reporting"]
            direction LR
            PCAP["4. Wireshark PCAP<br/>(3-Pane OSI Dissector)"]
            SEC["5. Security Advisor<br/>(Rules & Firewall Scripts)"]
            REP["6. Report Compiler<br/>(PDF, CSV & Email)"]
        end
    end

    %% Persistence
    subgraph TIER3["Tier 3: Persistence Layer"]
        DB[("<b>SQLite WAL Database</b><br/>netpulse.db (Local ACID Storage)<br/><i>Optional: PostgreSQL Cloud</i>")]
    end

    %% Monitored Network
    subgraph NET["Monitored Physical Network"]
        NIC["Physical Adapter (Wi-Fi / Ethernet)"]
        GW["Gateway Router (192.168.x.1)"]
        HOSTS["Subnet Endpoints & Servers"]
    end

    %% Flow Connections
    WEB & TK <-->|"HTTP & WebSocket"| API & WS
    API & WS <--> TIER2
    TIER2 <-->|"SQLModel ORM"| DB
    TIER2 <-->|"Raw Sockets / Probes"| NIC
    NIC <--> GW <--> HOSTS

    %% Styling
    classDef default fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    classDef tier fill:#f1f5f9,stroke:#0284c7,stroke-width:2px,color:#0369a1;
    classDef db fill:#fef3c7,stroke:#d97706,stroke-width:1.5px,color:#92400e;
    classDef net fill:#ecfdf5,stroke:#059669,stroke-width:1.5px,color:#065f46;

    class TIER1,TIER2 tier;
    class DB db;
    class NET net;
```

### Figure 1: NetPulse NOC 3-Tier Distributed System Architecture and OSI Protocol Mapping
**Explanation:**  
Figure 1 illustrates the decoupled three-tier distributed client-server architecture of NetPulse NOC and its operational protocol mapping across the 7-Layer OSI model. **Tier 1 (Presentation Layer)** provides dual user access through a modern Next.js 16 Cyber-NOC Web Dashboard featuring Recharts telemetry and React Flow subnet graphs, alongside a standalone native Python Tkinter companion GUI designed for zero-dependency emergency deployment in campus laboratories. **Tier 2 (Application Core)** houses the high-performance Python FastAPI backend, which orchestrates the six modular network engines: physical NIC scoring, Scapy Layer 2 ARP broadcast discovery, 3-tier precision ping QoS math, asynchronous TCP/UDP socket scanning, Wireshark 3-pane packet dissection, and the deterministic security advisor. Communication between Tier 1 and Tier 2 flows across an asynchronous HTTP REST API and a real-time full-duplex WebSocket stream (`/ws/monitor`), while **Tier 3 (Persistence Layer)** utilizes SQLModel ORM to manage local SQLite Write-Ahead Logging (`netpulse.db` WAL mode) with hot-swappable PostgreSQL cloud database pooling, interfacing directly with the physical network adapter and campus LAN endpoints.

---

## 2. System Operational Flowchart (Execution Lifecycle)

```mermaid
flowchart LR
    %% Phase 1: Adapter & CIDR Init
    subgraph P1 ["Phase 1: Adapter & CIDR Init"]
        direction TB
        START(["Start: Launch"]):::startend --> PROBE["Probe Adapters &<br/>Score Active NIC"]
        PROBE --> DEC1{"NIC Found?"}:::decision
        DEC1 -- Yes --> CIDR["Extract CIDR"]
        DEC1 -- No --> SIM["Simulation"] --> CIDR
        CIDR --> CAP["Safe /24 Slicing<br/>(254 Host Limit)"]
    end

    %% Phase 2: Active Discovery
    subgraph P2 ["Phase 2: Discovery Sweep"]
        direction TB
        SWEEP["Scapy L2 ARP Sweep<br/><i>(Ether / ARP who-has)</i>"]
        SWEEP --> DEC2{"Admin OK?"}:::decision
        DEC2 -- Yes --> ENRICH["Resolve IEEE OUI<br/>& Reverse DNS"]
        DEC2 -- No --> FALLBACK["L3 ICMP / TCP &<br/>OS ARP Cache"] --> ENRICH
        ENRICH --> COMMIT1[("Commit Hosts<br/>to SQLite")]:::db
    end

    %% Phase 3: Ping & QoS Audit
    subgraph P3 ["Phase 3: Ping & QoS Audit"]
        direction TB
        PING["3-Tier Multi-Ping<br/>(Raw ICMP / &lt;1ms / TCP)"]
        PING --> CALC["Compute Latency,<br/>Jitter & Loss %"]
        CALC --> PORTS["Async Port Scanner<br/>& Banner Grabbing"]
        PORTS --> COMMIT2[("Commit QoS<br/>to Database")]:::db
    end

    %% Phase 4: Security & Reports
    subgraph P4 ["Phase 4: Security & Reports"]
        direction TB
        SEC["Evaluate Security Rules<br/>(Weak Links & Open Ports)"]
        SEC --> HARDEN["Synthesize Firewall Rules<br/>(netsh & iptables)"]
        HARDEN --> SCORE["0–100 Security Index<br/>& Letter Grade"]
        SCORE --> EXPORT["Export PDF, CSV &<br/>Live WebSocket"]
        EXPORT --> DEC3{"Loop 2s?"}:::decision
        DEC3 -- No --> DONE(["End: Logged"]):::startend
    end

    %% Horizontal Inter-Phase Transitions
    CAP --> SWEEP
    COMMIT1 --> PING
    COMMIT2 --> SEC
    DEC3 -- "Yes" --> PING

    %% Styling
    classDef default fill:#f8fafc,stroke:#475569,stroke-width:1.5px,color:#0f172a;
    classDef startend fill:#0284c7,stroke:#0369a1,stroke-width:2px,color:#ffffff;
    classDef decision fill:#e0e7ff,stroke:#4338ca,stroke-width:2px,color:#312e81;
    classDef db fill:#fef3c7,stroke:#d97706,stroke-width:1.5px,color:#92400e;
    classDef phase fill:#f1f5f9,stroke:#0284c7,stroke-width:1.5px,color:#0369a1;

    class P1,P2,P3,P4 phase;
```

### Figure 2: NetPulse NOC System Operational Flowchart and Subsystem Data Pipeline
**Explanation:**  
Figure 2 delineates the compact four-phase execution lifecycle and data pipeline of NetPulse NOC in a wide, horizontal layout optimized for documentation. In **Phase 1 (Adapter & CIDR Init)**, physical network interfaces are probed and scored via the smart NIC heuristic, selecting the active Wi-Fi/Ethernet adapter or falling back to campus simulation, followed by automated `/24` subnet safety capping (254 host limit). **Phase 2 (Discovery Sweep)** initiates Scapy Layer 2 ARP broadcasts with graceful fallbacks to Layer 3 ICMP/TCP connect sweeps and OS ARP cache tables, enriched by offline IEEE OUI vendor and reverse DNS hostname resolution into SQLite storage. **Phase 3 (Ping & QoS Audit)** evaluates targets across the 3-tier ping ladder (raw ICMP, `<1ms` normalization to `0.5ms`, and TCP-Ping) to calculate latency, sample standard deviation jitter, and packet loss alongside async TCP port scanning. In **Phase 4 (Security & Reports)**, heuristic rules trigger automated Windows Defender (`netsh`) and Linux (`iptables`) firewall command generation, compute the 0–100 Security Index, broadcast live telemetry via WebSockets, and compile ReportLab vector PDF and CSV diagnostic reports before looping or terminating.

---

## 3. Unified UML Use Case Diagram (Actors & Capabilities)

```mermaid
flowchart LR
    %% Primary & Secondary Actors
    ADMIN["fa:fa-user Network Admin<br/>(Operator)"]:::actor
    EVAL["fa:fa-user-graduate Prof. Orly Celis<br/>(Evaluator)"]:::actor
    OS["fa:fa-microchip Host OS Stack<br/>(Npcap / Firewall)"]:::actorSys

    %% System Boundary
    subgraph SYS ["NetPulse NOC System Boundary (sir-orly)"]
        UC1(["UC-01: Auto-Detect NIC & Subnet CIDR"])
        UC2(["UC-02: Multi-Tier Host Discovery Sweep"])
        UC3(["UC-03: Resolve MAC Vendor & Hostname"])
        UC4(["UC-04: Multi-Tier Precision Ping & QoS"])
        UC5(["UC-05: Async Port Scanner & Banners"])
        UC6(["UC-06: Wireshark 3-Pane Packet Dissection"])
        UC7(["UC-07: Security Advisor & Firewall Rules"])
        UC8(["UC-08: Multi-Format Report Export (PDF/CSV)"])
        UC9(["UC-09: Live WebSocket Telemetry Stream"])
        UC10(["UC-10: Standalone Python Tkinter GUI"])
        UC11(["UC-11: Campus Lab Simulation Defense"])
    end

    %% Administrator Associations
    ADMIN --- UC1 & UC2 & UC4 & UC5 & UC6 & UC7 & UC8 & UC9 & UC10

    %% Instructor / Evaluator Associations
    EVAL --- UC4 & UC7 & UC8 & UC10 & UC11

    %% Host OS Kernel Associations
    UC1 & UC2 & UC6 & UC7 --- OS

    %% Mandatory Inclusions & Extensions
    UC1 -. "&lt;&lt;include&gt;&gt;" .-> UC2
    UC2 -. "&lt;&lt;include&gt;&gt;" .-> UC3
    UC4 -. "&lt;&lt;include&gt;&gt;" .-> UC7
    UC7 -. "&lt;&lt;include&gt;&gt;" .-> UC8

    %% Styling
    classDef default fill:#f8fafc,stroke:#0284c7,stroke-width:1.5px,color:#0f172a;
    classDef actor fill:#0f172a,stroke:#0284c7,stroke-width:2px,color:#ffffff;
    classDef actorSys fill:#1e293b,stroke:#059669,stroke-width:2px,color:#ffffff;
```

### Figure 3: NetPulse NOC Unified UML Use Case Diagram and Functional Specification
**Explanation:**  
Figure 3 presents the formal UML 2.5 Use Case specification modeling the system boundaries, actor interactions, and functional dependencies within NetPulse NOC. The system defines four key actors: the **Network Administrator** as the primary human operator driving subnet discovery sweeps, packet inspection, port auditing, and security reviews; **Prof. Orly Celis / Academic Evaluator** verifying syllabus compliance, reviewing generated ReportLab PDF documents, and grading the air-gapped simulation defense; the **Host OS Network Stack** managing Npcap raw packet capture, OS routing tables, and local firewall execution (`netsh`/`iptables`); and the **Campus Subnet Infrastructure** representing monitored hardware nodes. Inside the system boundary, eleven core use cases encapsulate the platform's diagnostic capabilities, structured with explicit UML `<<include>>` relationships: triggering subnet discovery (`UC-01`) automatically invokes the multi-tier host sweep (`UC-02`), which in turn includes vendor resolution (`UC-03`); running QoS ping audits (`UC-04`) mandatory feeds the security heuristic advisor (`UC-07`), which subsequently triggers automated firewall script synthesis and multi-format report export (`UC-08`).

---

## Tips for Inserting into Documents

1. **Google Docs & Microsoft Word:**
   - Copy any of the blocks above into [Mermaid Live Editor](https://mermaid.live).
   - Click **Download PNG** or **Download SVG** and drag the image into your document.
2. **Notion & Obsidian:**
   - Type `/code` or ` ```mermaid ` in your note and paste the code directly — it will render instantly into an interactive, zoomable diagram.
3. **GitHub & GitLab:**
   - Paste the code blocks inside any `.md` file with the ` ```mermaid ` fence — GitHub natively renders them in both light and dark modes.
