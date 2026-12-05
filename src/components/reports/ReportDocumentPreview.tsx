"use client";

import { BrandHorizontalLogo, BrandLogomark } from "@/components/ui/BrandLogo";
import { EASE_OUT_EXPO } from "@/components/ui/MotionPrimitives";
import { SignalStrengthBars } from "@/components/ui/SignalIndicators";
import type { ReportPdfMode } from "@/lib/api/reports";
import type {
  DiagnosticReportMeta,
  DiscoveredDevice,
  HostQoSStats,
  PortScanResult,
  SecurityAlert,
} from "@/types/netpulse";
import { motion } from "motion/react";
import React from "react";

export interface ReportPayload {
  generated_at?: string;
  generated_at_readable?: string;
  performance_summary?: {
    total_devices: number;
    online_devices: number;
    offline_devices: number;
    avg_subnet_latency_ms: number;
    max_subnet_latency_ms: number;
    overall_packet_loss_pct: number;
    health_score: number;
    security_grade: string;
    summary_text: string;
  };
  devices_detected?: DiscoveredDevice[];
  ping_results?: HostQoSStats[];
  open_ports?: PortScanResult[];
  security_recommendations?: SecurityAlert[];
}

type SimpleTone = "green" | "amber" | "red" | "blue" | "slate";
type SimplePriority = "Urgent" | "Recommended" | "Good to Know";
type SimpleGroup = "On Your Computer" | "On Your Wi-Fi Router" | "Other Devices";

interface SimpleStep {
  group: SimpleGroup;
  priority: SimplePriority;
  title: string;
  instruction: string;
}

interface SimpleDeviceRow {
  sortKey: number;
  name: string;
  type: string;
  status: "Connected" | "Offline";
  isOnline: boolean;
  quality: string;
  isLocal: boolean;
  isGateway: boolean;
}

const SIMPLE_GROUP_ORDER: SimpleGroup[] = [
  "On Your Computer",
  "On Your Wi-Fi Router",
  "Other Devices",
];

const SIMPLE_PRIORITY_ORDER: Record<SimplePriority, number> = {
  Urgent: 0,
  Recommended: 1,
  "Good to Know": 2,
};

const SIMPLE_GLOSSARY: Array<{ term: string; definition: string }> = [
  {
    term: "Response Speed (Latency)",
    definition:
      "How quickly your device and Wi-Fi router reply to each other — lower numbers mean snappier browsing and smoother calls.",
  },
  {
    term: "Connection Drops (Packet Loss)",
    definition:
      "The share of small data pieces that did not arrive, which can cause video buffering, lag, or dropped calls.",
  },
  {
    term: "Firewall",
    definition:
      "Your computer's built-in security shield that blocks unexpected or unwanted connections from other devices on the network.",
  },
  {
    term: "Open Port",
    definition:
      "A digital doorway that lets an app or service accept connections — closing ones you do not need keeps your device safer.",
  },
];

function isMeaningfulHostname(hostname?: string | null, ip?: string | null): boolean {
  const cleaned = (hostname || "").trim();
  if (!cleaned) return false;
  const lower = cleaned.toLowerCase();
  if (["unknown", "unknown host", "n/a", "--", "localhost"].includes(lower)) return false;
  if (ip && lower === ip.trim().toLowerCase()) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(cleaned)) return false;
  return true;
}

function isRandomizedDevice(mac?: string | null, vendor?: string | null): boolean {
  const vl = (vendor || "").toLowerCase();
  if (vl.includes("randomized") || vl.includes("private mac")) return true;
  const cleaned = (mac || "").replace(/[^0-9A-Fa-f]/g, "").toUpperCase();
  if (
    cleaned.length === 12 &&
    !["000000000000", "FFFFFFFFFFFF", "000000000001"].includes(cleaned)
  ) {
    if (["2", "6", "A", "E"].includes(cleaned[1])) {
      if (!vl || vl.includes("unknown") || vl.includes("standard")) return true;
    }
  }
  return false;
}

function extractFriendlyBrand(vendor?: string | null): string {
  const vl = (vendor || "").toLowerCase();
  if (!vl) return "";
  const brands: Array<[string[], string]> = [
    [["apple"], "Apple"],
    [["samsung"], "Samsung"],
    [["xiaomi"], "Xiaomi"],
    [["huawei"], "Huawei"],
    [["dell"], "Dell"],
    [["hewlett packard", "hp "], "HP"],
    [["asus"], "ASUS"],
    [["intel"], "Intel"],
    [["tp-link"], "TP-Link"],
    [["ubiquiti"], "Ubiquiti"],
    [["linksys"], "Linksys"],
    [["cisco"], "Cisco"],
    [["netgear"], "Netgear"],
    [["d-link"], "D-Link"],
    [["tenda"], "Tenda"],
    [["raspberry pi"], "Raspberry Pi"],
    [["espressif"], "Smart Home"],
  ];
  for (const [needles, label] of brands) {
    if (needles.some((n) => vl.includes(n))) return label;
  }
  return "";
}

function friendlyDeviceType(
  device: DiscoveredDevice,
  isLocal: boolean,
  isGateway: boolean
): string {
  const osLower = (device.os_guess || "").toLowerCase();
  const vendor = device.vendor || "";
  const vl = vendor.toLowerCase();

  if (isLocal) {
    if (osLower.includes("windows")) return "Your Windows PC";
    if (osLower.includes("mac") || osLower.includes("darwin")) return "Your Mac";
    if (osLower.includes("linux")) return "Your Linux PC";
    return "Your Computer";
  }

  if (isGateway) {
    const brand = extractFriendlyBrand(vendor);
    return brand && brand !== "Smart Home" ? `Wi-Fi Router (${brand})` : "Wi-Fi Router";
  }

  if (isRandomizedDevice(device.mac_address, vendor)) {
    return "Phone / Mobile Device";
  }

  if (["vmware", "virtualbox", "hyper-v", "qemu", "kvm"].some((k) => vl.includes(k))) {
    return "Virtual Computer";
  }
  if (vl.includes("espressif") || vl.includes("iot")) return "Smart Home Device";
  if (vl.includes("raspberry pi")) return "Mini Computer (Raspberry Pi)";
  if (vl.includes("realtek")) return "Computer / Laptop";
  if (["local /", "loopback", "software interface"].some((k) => vl.includes(k))) {
    return "This Computer";
  }

  const brand = extractFriendlyBrand(vendor);
  if (brand) {
    if (brand === "Dell" || brand === "Intel") return `${brand} Computer`;
    if (["TP-Link", "Ubiquiti", "Linksys", "Cisco", "Netgear", "D-Link", "Tenda"].includes(brand)) {
      return `${brand} Network Device`;
    }
    return `${brand} Device`;
  }

  if (!vendor.trim() || vl.includes("unknown") || vl.includes("standard ieee")) {
    return "Connected Device";
  }

  const sanitized = vendor.replace(/\b(IEEE|OUI|MAC|NIC)\b/gi, "").replace(/^[\s\-/()]+|[\s\-/()]+$/g, "");
  return sanitized || "Connected Device";
}

function classifyLatency(avgMs: number | null | undefined, tested: boolean): string {
  if (!tested || avgMs == null || avgMs <= 0) return "Not Tested Yet";
  if (avgMs < 50) return "Fast";
  if (avgMs <= 120) return "Moderate";
  return "Slow";
}

function classifyPacketLoss(lossPct: number | null | undefined, tested: boolean): string {
  if (!tested || lossPct == null) return "Not Tested Yet";
  if (lossPct <= 0) return "Stable (No drops)";
  if (lossPct <= 10) return "Minor Drops";
  return "Unstable";
}

function classifySafety(score: number): { label: string; tone: "green" | "amber" | "red" } {
  if (score >= 80) return { label: "Healthy / Safe", tone: "green" };
  if (score >= 60) return { label: "Needs Attention", tone: "amber" };
  return { label: "Action Needed", tone: "red" };
}

function formatFriendlyDate(report: DiagnosticReportMeta, payload: ReportPayload | null): string {
  const raw = payload?.generated_at || report.created_at;
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) {
    return payload?.generated_at_readable || "Recently";
  }
  return dt.toLocaleString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function translateAlertToSimpleStep(
  alert: SecurityAlert,
  localIps: Set<string>,
  gatewayIps: Set<string>,
  deviceNameByIp: Map<string, string>
): SimpleStep {
  const category = (alert.category || "").toUpperCase();
  const severity = (alert.severity || "LOW").toUpperCase();
  const targetIp = (alert.target_ip || "").trim();
  const rawTitle = alert.title || "";
  const rawDesc = alert.description || "";
  const rawHost = alert.hostname || "";

  const priority: SimplePriority =
    severity === "CRITICAL" || severity === "HIGH"
      ? "Urgent"
      : severity === "MEDIUM"
      ? "Recommended"
      : "Good to Know";

  const isGatewayAlert =
    gatewayIps.has(targetIp) ||
    (category === "AUTHENTICATION" &&
      (rawTitle.toLowerCase().includes("gateway") || rawTitle.toLowerCase().includes("wlan")));

  let group: SimpleGroup = "Other Devices";
  if (localIps.has(targetIp)) {
    group = "On Your Computer";
  } else if (isGatewayAlert) {
    group = "On Your Wi-Fi Router";
  } else if (!targetIp || targetIp === "Subnet-Wide") {
    if (category === "FIREWALL" || category === "AUTHENTICATION") {
      group = "On Your Computer";
    } else if (category === "CONNECTIVITY") {
      group = "On Your Wi-Fi Router";
    } else {
      group = "Other Devices";
    }
  }

  let friendlyTarget = deviceNameByIp.get(targetIp);
  if (!friendlyTarget) {
    if (isMeaningfulHostname(rawHost, targetIp)) {
      friendlyTarget = rawHost;
    } else if (localIps.has(targetIp)) {
      friendlyTarget = "Your Computer";
    } else if (gatewayIps.has(targetIp)) {
      friendlyTarget = "Your Wi-Fi Router";
    } else {
      friendlyTarget = "a device on your network";
    }
  }

  const portMatch = `${rawTitle} ${rawDesc}`.match(/Port\s+(\d+)/i);
  const portNum = portMatch ? Number(portMatch[1]) : null;
  const titleLower = rawTitle.toLowerCase();

  let title = "Keep Your Network Safe";
  let instruction =
    "Keep your devices updated and protected with a built-in firewall and strong Wi-Fi password.";

  if (category === "FIREWALL") {
    if (portNum === 445 || titleLower.includes("smb")) {
      title = "Turn Off File Sharing If Not Needed";
      instruction =
        "Turn off File Sharing on your computer if not needed so other devices on the same Wi-Fi cannot access shared folders.";
    } else if (portNum === 135 || titleLower.includes("rpc")) {
      title = "Protect Your Computer on Shared Wi-Fi";
      instruction =
        "Keep Windows Defender Firewall ON and set your Wi-Fi profile to Public/Protected.";
    } else if (
      portNum === 21 ||
      portNum === 23 ||
      portNum === 5900 ||
      ["ftp", "telnet", "vnc"].some((k) => titleLower.includes(k))
    ) {
      title = "Disable Unprotected Remote Access";
      instruction =
        "Disable outdated unencrypted remote access (FTP/Telnet/VNC) so passwords are not exposed.";
    } else if (portNum === 161 || titleLower.includes("snmp")) {
      title = "Lock Down Network Management Sharing";
      instruction =
        "Disable or password-protect network management sharing on your router/device.";
    } else if (portNum === 139 || titleLower.includes("netbios")) {
      title = "Turn Off Older Folder Sharing";
      instruction =
        "Turn off older network file and printer sharing in your settings so nearby devices cannot see shared folders.";
    } else if (portNum === 3389 || titleLower.includes("rdp") || titleLower.includes("remote desktop")) {
      title = "Secure Remote Desktop Access";
      instruction =
        "Turn off Remote Desktop when you are not using it, or require a strong password and sign-in approval.";
    } else if (
      portNum === 3306 ||
      portNum === 6379 ||
      titleLower.includes("mysql") ||
      titleLower.includes("redis")
    ) {
      title = "Keep Local Databases Private";
      instruction =
        "Restrict developer database apps to your computer only so other people on the same Wi-Fi cannot connect to them.";
    } else if (portNum === 80 || titleLower.includes("http")) {
      title = "Use Secure Padlock Web Pages";
      instruction =
        "Use secure (HTTPS padlock) pages whenever signing in to device or router settings so passwords stay private.";
    } else {
      title = "Keep Your Built-In Firewall Turned On";
      instruction =
        "Keep your computer's built-in firewall turned on and choose the Public network setting when using shared Wi-Fi.";
    }
  } else if (category === "AUTHENTICATION") {
    if (isGatewayAlert) {
      title = "Update Your Wi-Fi Router Password";
      instruction =
        "Change your Wi-Fi router's factory default admin password and use a strong Wi-Fi passphrase.";
    } else {
      title = "Use Strong Passwords on Shared Devices";
      instruction =
        "Ensure devices that allow remote sign-in use a strong, unique password and two-step verification.";
    }
  } else if (category === "AVAILABILITY") {
    if (severity !== "LOW" && targetIp !== "Subnet-Wide") {
      title = "Check Unresponsive Device";
      instruction = `A tested device (${friendlyTarget}) did not respond — check if it is powered on and connected to Wi-Fi.`;
    } else {
      title = "All Connected Devices Responded";
      instruction =
        "Every device detected on your network responded normally. Run another check anytime if a device drops offline.";
    }
  } else if (category === "CONNECTIVITY") {
    if (severity !== "LOW" && targetIp !== "Subnet-Wide") {
      title = "Improve Slow or Unstable Connection";
      instruction = `Your connection to ${friendlyTarget} showed slowdowns or drops — try moving closer to your Wi-Fi router, switching to the 5 GHz Wi-Fi band, or restarting the router.`;
    } else {
      title = "Your Connection Speed Looks Healthy";
      instruction =
        "Your connection speed is steady right now. Keeping your router in an open central spot helps maintain smooth browsing and video calls.";
    }
  }

  return { group, priority, title, instruction };
}

function SimpleReportPreview({
  report,
  payload,
}: {
  report: DiagnosticReportMeta;
  payload: ReportPayload | null;
}) {
  const detectedDevices = payload?.devices_detected || [];
  const pingResults = payload?.ping_results || [];
  const secRecs = payload?.security_recommendations || [];

  const localIp = (report.local_ip || "").trim();
  const gatewayIp = (report.gateway_ip || "").trim();
  const rawIface = (report.interface_name || "").trim();
  const friendlyInterface =
    rawIface && !["default", "--"].includes(rawIface.toLowerCase())
      ? rawIface
      : "Your Network";

  const pingByIp = new Map<string, HostQoSStats>();
  for (const q of pingResults) {
    if (q.ip_address) pingByIp.set(q.ip_address.trim(), q);
  }

  const localIps = new Set<string>();
  const gatewayIps = new Set<string>();
  if (localIp && localIp !== "--") localIps.add(localIp);
  if (gatewayIp && gatewayIp !== "--") gatewayIps.add(gatewayIp);

  let localHostname = "";
  for (const d of detectedDevices) {
    const ip = (d.ip_address || "").trim();
    if (d.is_local_host || (localIp && ip === localIp)) {
      if (ip) localIps.add(ip);
      if (isMeaningfulHostname(d.hostname, ip) && !localHostname) {
        localHostname = d.hostname.trim();
      }
    }
    if (d.is_gateway || (gatewayIp && gatewayIp !== "--" && ip === gatewayIp)) {
      if (ip) gatewayIps.add(ip);
    }
  }

  const preparedFor = localHostname
    ? `Your Computer (${localHostname}) on ${friendlyInterface}`
    : `Your Computer on ${friendlyInterface}`;

  const deviceNameByIp = new Map<string, string>();
  const friendlyDevices: SimpleDeviceRow[] = [];
  let otherIdx = 0;

  for (const d of detectedDevices) {
    const ip = (d.ip_address || "").trim();
    const isLocal = Boolean(d.is_local_host) || (Boolean(localIp) && ip === localIp);
    const isGateway =
      !isLocal &&
      (Boolean(d.is_gateway) || (Boolean(gatewayIp) && gatewayIp !== "--" && ip === gatewayIp));
    const devType = friendlyDeviceType(d, isLocal, isGateway);

    let name: string;
    let sortKey: number;
    if (isLocal) {
      name = isMeaningfulHostname(d.hostname, ip)
        ? `Your Computer (${d.hostname.trim()})`
        : "Your Computer";
      sortKey = 0;
    } else if (isGateway) {
      name = "Your Wi-Fi Router";
      sortKey = 1;
    } else {
      if (isMeaningfulHostname(d.hostname, ip)) {
        name = d.hostname.trim();
      } else {
        otherIdx += 1;
        name = devType !== "Connected Device" ? devType : `Connected Device #${otherIdx}`;
      }
      sortKey = d.is_online ? 2 : 3;
    }

    if (ip) deviceNameByIp.set(ip, name);

    const q = pingByIp.get(ip);
    let isOnline = Boolean(d.is_online);
    let quality = "Not Tested Yet";
    if (q) {
      const loss = Number(q.packet_loss_pct ?? 0);
      const avg = Number(q.avg_latency_ms ?? 0);
      const rx = Number(q.packets_received ?? 0);
      if (loss >= 100 || (rx === 0 && avg <= 0)) {
        quality = "Not Responding";
        isOnline = false;
      } else {
        const speedLabel = classifyLatency(avg, true);
        const lossLabel = classifyPacketLoss(loss, true);
        quality =
          loss > 0
            ? `${speedLabel} (${lossLabel})`
            : `${speedLabel} (${avg.toFixed(1)} ms)`;
      }
    }

    friendlyDevices.push({
      sortKey,
      name,
      type: devType,
      status: isOnline ? "Connected" : "Offline",
      isOnline,
      quality,
      isLocal,
      isGateway,
    });
  }

  friendlyDevices.sort((a, b) => a.sortKey - b.sortKey || a.name.localeCompare(b.name));

  const totalDevices = report.total_devices ?? detectedDevices.length;
  const onlineDevices =
    report.online_devices ?? friendlyDevices.filter((d) => d.isOnline).length;
  const hasPingTests = pingResults.length > 0;
  const avgLatency = Number(report.avg_subnet_latency_ms ?? 0);
  const hasActiveLatency = hasPingTests && avgLatency > 0;
  const overallLoss = Number(report.overall_packet_loss_pct ?? 0);

  const responsivenessLabel = classifyLatency(avgLatency, hasActiveLatency);
  const responsivenessSub = hasActiveLatency
    ? `Average reply: ${avgLatency.toFixed(1)} ms`
    : "Run a connection test to measure";

  const stabilityLabel = classifyPacketLoss(overallLoss, hasPingTests);
  const stabilitySub = !hasPingTests
    ? "No connection test recorded yet"
    : overallLoss <= 0
    ? "0% data dropped"
    : `${overallLoss.toFixed(1)}% data dropped`;

  const score = report.health_score ?? 100;
  const safety = classifySafety(score);

  const grouped: Record<SimpleGroup, SimpleStep[]> = {
    "On Your Computer": [],
    "On Your Wi-Fi Router": [],
    "Other Devices": [],
  };
  const seen = new Set<string>();
  for (const alert of secRecs) {
    const step = translateAlertToSimpleStep(alert, localIps, gatewayIps, deviceNameByIp);
    const key = `${step.group}::${step.instruction}`;
    if (seen.has(key)) continue;
    seen.add(key);
    grouped[step.group].push(step);
  }
  for (const g of SIMPLE_GROUP_ORDER) {
    grouped[g].sort(
      (a, b) =>
        SIMPLE_PRIORITY_ORDER[a.priority] - SIMPLE_PRIORITY_ORDER[b.priority] ||
        a.title.localeCompare(b.title)
    );
  }

  const urgentCount = SIMPLE_GROUP_ORDER.reduce(
    (sum, g) => sum + grouped[g].filter((s) => s.priority === "Urgent").length,
    0
  );
  const recommendedCount = SIMPLE_GROUP_ORDER.reduce(
    (sum, g) => sum + grouped[g].filter((s) => s.priority === "Recommended").length,
    0
  );

  const devicePhrase = `${onlineDevices} connected device${onlineDevices === 1 ? "" : "s"}`;
  const sentence1 = hasActiveLatency
    ? `Your ${friendlyInterface} network currently has ${devicePhrase}, with ${responsivenessLabel.toLowerCase()} response speed and ${stabilityLabel.toLowerCase()} connection stability.`
    : hasPingTests
    ? `Your ${friendlyInterface} network currently shows ${devicePhrase}, and your connection stability measured as ${stabilityLabel.toLowerCase()}.`
    : `Your ${friendlyInterface} network currently shows ${devicePhrase}, and individual connection speed has not been tested yet.`;

  const sentence2 =
    safety.tone === "green" && urgentCount === 0
      ? "Overall your network looks healthy and safe, with a few simple tips below to keep your computer and Wi-Fi protected."
      : urgentCount > 0
      ? `We found ${urgentCount} urgent ${urgentCount === 1 ? "item" : "items"} to review — follow the plain-English checklist below to keep your computer and Wi-Fi secure.`
      : recommendedCount > 0
      ? `Your network is working, with ${recommendedCount} recommended setting(s) below worth reviewing for better safety and reliability.`
      : "Review the simple checklist below to keep your computer, Wi-Fi router, and connected devices running safely.";

  const verdictStyles =
    safety.tone === "green"
      ? {
          box: "bg-emerald-50/90 border-emerald-200 border-l-emerald-600",
          badge: "bg-emerald-600 text-white",
          heading: "text-emerald-900",
          score: "bg-white/90 text-emerald-800 border-emerald-200",
        }
      : safety.tone === "amber"
      ? {
          box: "bg-amber-50/90 border-amber-200 border-l-amber-500",
          badge: "bg-amber-600 text-white",
          heading: "text-amber-900",
          score: "bg-white/90 text-amber-800 border-amber-200",
        }
      : {
          box: "bg-rose-50/90 border-rose-200 border-l-rose-600",
          badge: "bg-rose-600 text-white",
          heading: "text-rose-900",
          score: "bg-white/90 text-rose-800 border-rose-200",
        };

  const toneTextClass: Record<SimpleTone, string> = {
    green: "text-emerald-700",
    amber: "text-amber-700",
    red: "text-rose-700",
    blue: "text-blue-700",
    slate: "text-slate-600",
  };

  const cards: Array<{ label: string; value: string; sub: string; tone: SimpleTone }> = [
    {
      label: "Connected Devices",
      value: `${onlineDevices} Online`,
      sub: totalDevices > 0 ? `of ${totalDevices} found on your Wi-Fi` : "No scan recorded yet",
      tone: "blue",
    },
    {
      label: "Responsiveness",
      value: responsivenessLabel,
      sub: responsivenessSub,
      tone:
        responsivenessLabel === "Fast"
          ? "green"
          : responsivenessLabel === "Moderate"
          ? "amber"
          : responsivenessLabel === "Slow"
          ? "red"
          : "slate",
    },
    {
      label: "Connection Stability",
      value: stabilityLabel,
      sub: stabilitySub,
      tone:
        stabilityLabel === "Stable (No drops)"
          ? "green"
          : stabilityLabel === "Minor Drops"
          ? "amber"
          : stabilityLabel === "Unstable"
          ? "red"
          : "slate",
    },
    {
      label: "Safety Rating",
      value: safety.label,
      sub: `Score: ${score}/100`,
      tone: safety.tone,
    },
  ];

  const activeGroups = SIMPLE_GROUP_ORDER.filter((g) => grouped[g].length > 0);

  return (
    <motion.div
      key={`report-simple-${report.id}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
      className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-8 space-y-7 shadow-xs"
    >
      {/* 1. Personalized Header */}
      <div className="border-b border-slate-100 pb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <BrandHorizontalLogo
              width={128}
              height={28}
              className="h-5 sm:h-6 w-auto object-contain shrink-0"
            />
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-heading font-semibold">
              User-Friendly Summary
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-heading font-semibold text-slate-900 tracking-tight">
            Your Wi-Fi &amp; Network Health Report
          </h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span>
              Date:{" "}
              <strong className="text-slate-700 font-medium">
                {formatFriendlyDate(report, payload)}
              </strong>
            </span>
            <span className="hidden sm:inline">·</span>
            <span>
              Prepared for:{" "}
              <strong className="text-slate-800 font-semibold">{preparedFor}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* 2. Overall Health Verdict Banner */}
      <div
        className={`rounded-2xl border border-l-4 p-4 sm:p-5 space-y-2 ${verdictStyles.box}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-heading font-semibold uppercase tracking-wide ${verdictStyles.badge}`}
            >
              {safety.label}
            </span>
            <span className={`text-sm font-heading font-semibold ${verdictStyles.heading}`}>
              Overall Network Verdict
            </span>
          </div>
          <span
            className={`px-3 py-1 rounded-full border text-xs font-heading font-bold ${verdictStyles.score}`}
          >
            Safety Score: {score}/100
          </span>
        </div>
        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
          {sentence1} {sentence2}
        </p>
      </div>

      {/* 3. At-a-Glance Health Cards (4 metrics) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((card) => (
          <div
            key={card.label}
            className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1 min-w-0"
          >
            <div className="text-[11px] font-heading font-semibold text-slate-500 uppercase tracking-wider">
              {card.label}
            </div>
            <div className={`text-base sm:text-lg font-heading font-bold ${toneTextClass[card.tone]}`}>
              {card.value}
            </div>
            <div className="text-[11px] text-slate-500">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* 4. Devices on Your Network */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-heading font-semibold text-slate-900">
            Devices on Your Network
          </h3>
          <span className="px-3 py-1 rounded-full text-xs font-heading font-medium bg-slate-100 text-slate-600">
            {friendlyDevices.length} {friendlyDevices.length === 1 ? "Device" : "Devices"}
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200/80 overflow-hidden bg-white shadow-2xs">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full min-w-[560px] text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-100 text-slate-500 font-heading font-semibold uppercase text-[11px] tracking-wider">
                  <th className="py-3 px-4">Device</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Connection Quality</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {friendlyDevices.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400">
                      No devices recorded in this check yet.
                    </td>
                  </tr>
                ) : (
                  friendlyDevices.map((d, idx) => (
                    <tr
                      key={`${d.name}-${idx}`}
                      className={d.isLocal || d.isGateway ? "bg-blue-50/25" : "hover:bg-slate-50/60"}
                    >
                      <td className="py-3 px-4 text-slate-900 font-heading font-semibold">
                        <span className="inline-flex items-center gap-2">
                          <span>{d.name}</span>
                          {d.isLocal && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-700">
                              This Device
                            </span>
                          )}
                          {d.isGateway && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-100 text-indigo-700">
                              Router
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{d.type}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-heading font-semibold ${
                            d.isOnline
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              d.isOnline ? "bg-emerald-500" : "bg-rose-500"
                            }`}
                          />
                          {d.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-medium">{d.quality}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 5. Recommended Steps for You */}
      <div className="space-y-4">
        <h3 className="text-sm sm:text-base font-heading font-semibold text-slate-900">
          Recommended Steps for You
        </h3>

        {activeGroups.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-2xl border border-slate-100">
            Everything looks good right now — no extra steps are needed.
          </div>
        ) : (
          <div className="space-y-4">
            {activeGroups.map((groupName) => (
              <div
                key={groupName}
                className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2.5"
              >
                <div className="text-xs font-heading font-bold text-blue-700 uppercase tracking-wider">
                  {groupName}
                </div>
                <div className="space-y-2">
                  {grouped[groupName].map((step, idx) => (
                    <div
                      key={`${groupName}-${idx}`}
                      className="flex flex-col sm:flex-row sm:items-start gap-2.5 p-3 rounded-xl bg-white border border-slate-100"
                    >
                      <span
                        className={`inline-flex self-start shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-heading font-semibold ${
                          step.priority === "Urgent"
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : step.priority === "Recommended"
                            ? "bg-amber-50 text-amber-700 border border-amber-200"
                            : "bg-blue-50 text-blue-700 border border-blue-200"
                        }`}
                      >
                        {step.priority}
                      </span>
                      <div className="space-y-0.5 text-xs">
                        <div className="font-heading font-semibold text-slate-900">
                          {step.title}
                        </div>
                        <p className="text-slate-600 leading-relaxed">{step.instruction}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 6. Mini Glossary Footer */}
      <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 sm:p-5 space-y-3">
        <div className="text-xs font-heading font-bold text-slate-800 uppercase tracking-wider">
          Quick Terms Guide
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {SIMPLE_GLOSSARY.map((item) => (
            <div key={item.term} className="space-y-0.5">
              <div className="font-heading font-semibold text-slate-900">{item.term}</div>
              <p className="text-slate-600 leading-relaxed">{item.definition}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
        <div className="flex items-center gap-2">
          <BrandLogomark className="w-4 h-3.5 text-slate-500 shrink-0" />
          <span className="font-heading font-medium text-slate-500">
            NetPulse Network Health Summary
          </span>
        </div>
        <span className="font-typewriter">Report #{report.id}</span>
      </div>
    </motion.div>
  );
}

export function ReportDocumentPreview({
  report,
  payload,
  mode = "technical",
}: {
  report: DiagnosticReportMeta;
  payload: ReportPayload | null;
  mode?: ReportPdfMode;
}) {
  if (mode === "simple") {
    return <SimpleReportPreview report={report} payload={payload} />;
  }

  const detectedDevices = payload?.devices_detected || [];
  const pingResults = payload?.ping_results || [];
  const openPorts = payload?.open_ports || [];
  const secRecs = payload?.security_recommendations || [];

  return (
    <motion.div
      key={`report-doc-${report.id}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
      className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-8 space-y-8 shadow-xs"
    >
      {/* 1. Date and Time & Interface Metadata */}
      <div className="border-b border-slate-100 pb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <BrandHorizontalLogo
              width={128}
              height={28}
              className="h-5 sm:h-6 w-auto object-contain shrink-0"
            />
            <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-typewriter font-semibold">
              OFFICIAL DIAGNOSTIC REPORT #{report.id}
            </span>
            <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-typewriter font-medium">
              {report.subnet_cidr || "--"}
            </span>
          </div>
          <h2 className="text-lg sm:text-2xl font-heading font-semibold text-slate-900 tracking-tight break-words">
            {report.title}
          </h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-typewriter text-slate-500">
            <span>
              Timestamp:{" "}
              <strong className="text-slate-700 font-medium">
                {payload?.generated_at_readable ||
                  new Date(report.created_at).toUTCString()}
              </strong>
            </span>
            <span className="hidden sm:inline">·</span>
            <span>
              NIC:{" "}
              <strong className="text-slate-700 font-medium">
                {report.interface_name || "--"}
              </strong>
            </span>
            <span className="hidden sm:inline">·</span>
            <span>
              IP:{" "}
              <strong className="text-blue-600 font-medium">
                {report.local_ip || "--"}
              </strong>
            </span>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-3 rounded-2xl bg-emerald-50 font-typewriter text-left md:text-right w-full md:w-auto shrink-0">
          <div className="text-[10px] font-semibold text-emerald-700 uppercase tracking-wider">
            Health &amp; Security Grade
          </div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-800 mt-0.5">
            {report.health_score != null ? `${report.health_score}/100` : "--"}
            <span className="text-sm font-medium text-emerald-600 ml-1.5">
              (Grade {report.security_grade || "--"})
            </span>
          </div>
        </div>
      </div>

      {/* 2. Network Performance Summary */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-typewriter font-semibold bg-blue-50 text-blue-700 uppercase tracking-wider">
            Section 1
          </span>
          <h3 className="text-sm font-heading font-semibold text-slate-900">
            Executive Network Performance Summary
          </h3>
        </div>

        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-100">
          {report.summary_text || "No executive summary available."}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5 text-xs">
          <div className="p-3.5 sm:p-4.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5 min-w-0">
            <div className="text-slate-400 font-heading font-medium text-[10px] sm:text-[11px] uppercase tracking-wider truncate">
              DEVICES DETECTED
            </div>
            <div className="text-lg sm:text-2xl font-semibold text-slate-900 font-typewriter tracking-tight">
              {report.online_devices ?? 0}/{report.total_devices ?? 0}
              <span className="text-[11px] sm:text-xs font-medium text-slate-400 font-sans ml-1">
                Online
              </span>
            </div>
          </div>

          <div className="p-3.5 sm:p-4.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5 min-w-0">
            <div className="text-slate-400 font-heading font-medium text-[10px] sm:text-[11px] uppercase tracking-wider truncate">
              AVERAGE LATENCY
            </div>
            <div className="text-lg sm:text-2xl font-semibold text-emerald-600 font-typewriter tracking-tight">
              {report.avg_subnet_latency_ms != null
                ? `${report.avg_subnet_latency_ms}`
                : "--"}
              <span className="text-[11px] sm:text-xs font-medium text-slate-400 font-sans ml-1">
                ms
              </span>
            </div>
          </div>

          <div className="p-3.5 sm:p-4.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5 min-w-0">
            <div className="text-slate-400 font-heading font-medium text-[10px] sm:text-[11px] uppercase tracking-wider truncate">
              MAXIMUM LATENCY
            </div>
            <div className="text-lg sm:text-2xl font-semibold text-amber-600 font-typewriter tracking-tight">
              {report.max_subnet_latency_ms != null
                ? `${report.max_subnet_latency_ms}`
                : "--"}
              <span className="text-[11px] sm:text-xs font-medium text-slate-400 font-sans ml-1">
                ms
              </span>
            </div>
          </div>

          <div className="p-3.5 sm:p-4.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5 min-w-0">
            <div className="text-slate-400 font-heading font-medium text-[10px] sm:text-[11px] uppercase tracking-wider truncate">
              PACKET LOSS
            </div>
            <div className="text-lg sm:text-2xl font-semibold text-blue-600 font-typewriter tracking-tight">
              {report.overall_packet_loss_pct != null
                ? `${report.overall_packet_loss_pct}%`
                : "--"}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Devices Detected Table */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-typewriter font-semibold bg-blue-50 text-blue-700 uppercase tracking-wider shrink-0">
              Section 2
            </span>
            <h3 className="text-sm font-heading font-semibold text-slate-900">
              Devices Detected
            </h3>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-typewriter font-medium bg-slate-100 text-slate-600">
            {detectedDevices.length} Hosts Discovered
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200/80 overflow-hidden bg-white shadow-2xs">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full min-w-[640px] text-left border-collapse text-xs font-typewriter">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-100 text-slate-500 font-heading font-semibold uppercase text-[11px] tracking-wider">
                  <th className="py-3 px-3.5">IP Address</th>
                  <th className="py-3 px-3.5">Hostname</th>
                  <th className="py-3 px-3.5">MAC Address</th>
                  <th className="py-3 px-3.5">Vendor (OUI)</th>
                  <th className="py-3 px-3.5">Discovery Method</th>
                  <th className="py-3 px-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {detectedDevices.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400 font-sans">
                      No devices recorded in this report.
                    </td>
                  </tr>
                ) : (
                  detectedDevices.map((d) => (
                    <tr key={d.ip_address} className="hover:bg-blue-50/20 transition-colors">
                      <td className="py-3 px-3.5 text-blue-600 font-semibold">
                        {d.ip_address || "--"}
                      </td>
                      <td className="py-3 px-3.5 text-slate-900 font-heading font-medium">
                        {d.hostname || "--"}
                      </td>
                      <td className="py-3 px-3.5 text-slate-600 font-mono text-[11px]">
                        {d.mac_address || "--"}
                      </td>
                      <td className="py-3 px-3.5 text-slate-700 font-heading font-medium">
                        {d.vendor || "--"}
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-typewriter font-medium bg-slate-100 text-slate-700">
                          {d.discovery_method || "--"}
                        </span>
                      </td>
                      <td className="py-3 px-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-typewriter font-semibold ${
                            d.is_online
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              d.is_online ? "bg-emerald-500" : "bg-rose-500"
                            }`}
                          />
                          {d.is_online ? "ONLINE" : "OFFLINE"}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 4. Ping Results & Network Statistics Table */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-typewriter font-semibold bg-blue-50 text-blue-700 uppercase tracking-wider shrink-0">
              Section 3
            </span>
            <h3 className="text-sm font-heading font-semibold text-slate-900">
              Ping Results &amp; Network QoS Statistics
            </h3>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-typewriter font-medium bg-slate-100 text-slate-600">
            {pingResults.length} Hosts Monitored
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200/80 overflow-hidden bg-white shadow-2xs">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full min-w-[680px] text-left border-collapse text-xs font-typewriter">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-100 text-slate-500 font-heading font-semibold uppercase text-[11px] tracking-wider">
                  <th className="py-3 px-3.5">Hostname</th>
                  <th className="py-3 px-3.5">IP Address</th>
                  <th className="py-3 px-3.5">Min Latency</th>
                  <th className="py-3 px-3.5">Avg Latency</th>
                  <th className="py-3 px-3.5">Max Latency</th>
                  <th className="py-3 px-3.5">Jitter</th>
                  <th className="py-3 px-3.5">Packet Loss</th>
                  <th className="py-3 px-3.5">Signal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pingResults.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400 font-sans">
                      No QoS telemetry recorded in this report.
                    </td>
                  </tr>
                ) : (
                  pingResults.map((p) => (
                    <tr key={p.ip_address} className="hover:bg-blue-50/20 transition-colors">
                      <td className="py-3 px-3.5 text-slate-900 font-heading font-medium">
                        {p.hostname || "--"}
                      </td>
                      <td className="py-3 px-3.5 text-blue-600 font-semibold">
                        {p.ip_address || "--"}
                      </td>
                      <td className="py-3 px-3.5 text-slate-600">
                        {p.min_latency_ms != null ? `${p.min_latency_ms} ms` : "--"}
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-typewriter font-semibold text-emerald-700 bg-emerald-50">
                          {p.avg_latency_ms != null ? `${p.avg_latency_ms} ms` : "--"}
                        </span>
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-typewriter font-semibold text-amber-700 bg-amber-50">
                          {p.max_latency_ms != null ? `${p.max_latency_ms} ms` : "--"}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-slate-700">
                        {p.jitter_ms != null ? `${p.jitter_ms} ms` : "--"}
                      </td>
                      <td className="py-3 px-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-typewriter font-semibold ${
                            p.packet_loss_pct === 0
                              ? "bg-emerald-50 text-emerald-700"
                              : p.packet_loss_pct != null && p.packet_loss_pct < 20
                              ? "bg-amber-50 text-amber-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {p.packet_loss_pct != null ? `${p.packet_loss_pct}%` : "--"}
                        </span>
                      </td>
                      <td className="py-3 px-3.5">
                        <SignalStrengthBars
                          rttMs={p.avg_latency_ms}
                          isOnline={
                            p.packet_loss_pct != null ? p.packet_loss_pct < 100 : false
                          }
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 5. Open Ports & Security Recommendations Summary */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-typewriter font-semibold bg-blue-50 text-blue-700 uppercase tracking-wider">
              Section 4
            </span>
            <h3 className="text-sm font-heading font-semibold text-slate-900">
              Open TCP/UDP Ports &amp; Security Recommendations
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-typewriter font-medium bg-blue-50 text-blue-700">
              {openPorts.length} Open Ports
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-typewriter font-medium bg-slate-100 text-slate-600">
              {secRecs.length} Advisories Logged
            </span>
          </div>
        </div>

        {/* Open TCP/UDP Ports Inventory Table */}
        <div className="rounded-2xl border border-slate-200/80 overflow-hidden bg-white shadow-2xs">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full min-w-[640px] text-left border-collapse text-xs font-typewriter">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-100 text-slate-500 font-heading font-semibold uppercase text-[11px] tracking-wider">
                  <th className="py-3 px-3.5">Host IP</th>
                  <th className="py-3 px-3.5">Port / Proto</th>
                  <th className="py-3 px-3.5">Service</th>
                  <th className="py-3 px-3.5">Banner</th>
                  <th className="py-3 px-3.5">OSI Layer</th>
                  <th className="py-3 px-3.5">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {openPorts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-400 font-sans">
                      No open TCP/UDP ports recorded in this snapshot. Run a Socket Port Scan to populate findings.
                    </td>
                  </tr>
                ) : (
                  openPorts.map((p, idx) => (
                    <tr
                      key={`${p.ip_address}-${p.port}-${p.protocol}-${idx}`}
                      className="hover:bg-blue-50/20 transition-colors"
                    >
                      <td className="py-3 px-3.5 text-blue-600 font-semibold">
                        {p.ip_address || "--"}
                      </td>
                      <td className="py-3 px-3.5 text-slate-900 font-semibold">
                        {p.port} / {p.protocol || "TCP"}
                      </td>
                      <td className="py-3 px-3.5 text-slate-800 font-heading font-medium">
                        {p.service_name || "--"}
                      </td>
                      <td className="py-3 px-3.5 text-slate-500 max-w-xs truncate" title={p.banner || ""}>
                        {p.banner || "--"}
                      </td>
                      <td className="py-3 px-3.5 text-blue-700 font-sans text-[11px]">
                        {p.osi_layer || "--"}
                      </td>
                      <td className="py-3 px-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-typewriter font-bold uppercase tracking-wider ${
                            p.risk_level === "CRITICAL"
                              ? "bg-rose-50 text-rose-700"
                              : p.risk_level === "HIGH"
                              ? "bg-amber-50 text-amber-700"
                              : p.risk_level === "MEDIUM"
                              ? "bg-blue-50 text-blue-700"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {p.risk_level || "LOW"}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {secRecs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-slate-100">
            No active security advisories recorded in this report.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {secRecs.map((s, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: Math.min(idx, 8) * 0.035, ease: EASE_OUT_EXPO }}
                className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-100 text-xs space-y-2.5 hover:border-slate-200 transition-colors"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-typewriter font-bold uppercase tracking-wider ${
                      s.severity === "CRITICAL"
                        ? "bg-rose-50 text-rose-700"
                        : s.severity === "HIGH"
                        ? "bg-amber-50 text-amber-700"
                        : s.severity === "MEDIUM"
                        ? "bg-blue-50 text-blue-700"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {s.severity || "--"}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-typewriter font-medium bg-slate-100 text-slate-600">
                    {s.category || "--"}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-typewriter font-medium text-blue-700 bg-blue-50 ml-auto">
                    Target: {s.target_ip || "--"}
                  </span>
                </div>
                <div className="font-heading font-semibold text-slate-900 text-sm">
                  {s.title || "--"}
                </div>
                <div className="text-slate-600 leading-relaxed font-sans text-xs">
                  {s.recommendation || "--"}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <div className="flex items-center gap-2">
          <BrandLogomark className="w-4 h-3.5 text-slate-500 shrink-0" />
          <span className="font-heading font-medium text-slate-500">
            NetPulse Diagnostic Engine
          </span>
        </div>
        <span className="font-typewriter">
          {report.subnet_cidr || "--"} · Report #{report.id}
        </span>
      </div>
    </motion.div>
  );
}
