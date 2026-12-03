import type { DiscoveredDevice, SecurityAlert } from "@/types/netpulse";

export type SimplePriority = "Urgent" | "Recommended" | "Good to Know";
export type SimpleGroup = "On Your Computer" | "On Your Wi-Fi Router" | "Other Devices";

export interface SimpleStep {
  id: string;
  group: SimpleGroup;
  priority: SimplePriority;
  title: string;
  instruction: string;
  targetLabel?: string;
}

export const SIMPLE_GROUP_ORDER: SimpleGroup[] = [
  "On Your Computer",
  "On Your Wi-Fi Router",
  "Other Devices",
];

export const SIMPLE_PRIORITY_ORDER: Record<SimplePriority, number> = {
  Urgent: 0,
  Recommended: 1,
  "Good to Know": 2,
};

export function isMeaningfulHostname(hostname?: string | null, ip?: string | null): boolean {
  const cleaned = (hostname || "").trim();
  if (!cleaned) return false;
  const lower = cleaned.toLowerCase();
  if (["unknown", "unknown host", "n/a", "--", "localhost"].includes(lower)) return false;
  if (ip && lower === ip.trim().toLowerCase()) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(cleaned)) return false;
  return true;
}

export function isRandomizedDevice(mac?: string | null, vendor?: string | null): boolean {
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

export function extractFriendlyBrand(vendor?: string | null): string {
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
    [["sony", "lg electronics", "roku", "amazon"], "Smart TV"],
    [["raspberry pi"], "Raspberry Pi"],
    [["espressif"], "Smart Home"],
  ];
  for (const [needles, label] of brands) {
    if (needles.some((n) => vl.includes(n))) return label;
  }
  return "";
}

export type SimpleDeviceKind = "router" | "laptop" | "phone" | "tv" | "smart" | "unknown";

export function classifyDeviceKind(device: DiscoveredDevice): SimpleDeviceKind {
  if (device.is_gateway) return "router";
  if (device.is_local_host) return "laptop";

  const haystack = `${device.hostname || ""} ${device.vendor || ""} ${device.os_guess || ""} ${device.admin_policy?.custom_alias || ""}`.toLowerCase();

  if (
    ["router", "gateway", "tp-link", "ubiquiti", "linksys", "netgear", "d-link", "tenda", "cisco"].some(
      (k) => haystack.includes(k)
    )
  ) {
    return "router";
  }
  if (
    ["tv", "roku", "chromecast", "bravia", "appletv", "firetv", "webos", "tizen"].some((k) =>
      haystack.includes(k)
    )
  ) {
    return "tv";
  }
  if (
    isRandomizedDevice(device.mac_address, device.vendor) ||
    ["iphone", "ipad", "android", "pixel", "galaxy", "samsung", "xiaomi", "huawei", "oneplus", "phone", "mobile"].some(
      (k) => haystack.includes(k)
    )
  ) {
    return "phone";
  }
  if (
    ["espressif", "iot", "smart", "nest", "ring", "hue", "bulb", "camera", "alexa", "echo"].some(
      (k) => haystack.includes(k)
    )
  ) {
    return "smart";
  }
  if (
    ["windows", "mac", "darwin", "linux", "ubuntu", "dell", "hp", "asus", "lenovo", "intel", "realtek", "laptop", "desktop", "pc"].some(
      (k) => haystack.includes(k)
    )
  ) {
    return "laptop";
  }
  return "unknown";
}

export function friendlyDeviceType(
  device: DiscoveredDevice,
  isLocal = Boolean(device.is_local_host),
  isGateway = Boolean(device.is_gateway)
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
    return brand && brand !== "Smart Home" && brand !== "Smart TV"
      ? `Wi-Fi Router (${brand})`
      : "Wi-Fi Router";
  }

  if (isRandomizedDevice(device.mac_address, vendor)) {
    return "Phone / Mobile Device";
  }

  if (["vmware", "virtualbox", "hyper-v", "qemu", "kvm"].some((k) => vl.includes(k))) {
    return "Virtual Computer";
  }
  if (vl.includes("espressif") || vl.includes("iot")) return "Smart Home Device";
  if (vl.includes("raspberry pi")) return "Mini Computer";
  if (vl.includes("realtek")) return "Computer / Laptop";
  if (["local /", "loopback", "software interface"].some((k) => vl.includes(k))) {
    return "This Computer";
  }

  const brand = extractFriendlyBrand(vendor);
  if (brand) {
    if (brand === "Smart TV") return "Smart TV / Streaming";
    if (brand === "Smart Home") return "Smart Home Device";
    if (brand === "Dell" || brand === "Intel" || brand === "HP" || brand === "ASUS") {
      return `${brand} Computer`;
    }
    if (["TP-Link", "Ubiquiti", "Linksys", "Cisco", "Netgear", "D-Link", "Tenda"].includes(brand)) {
      return `${brand} Wi-Fi Device`;
    }
    return `${brand} Device`;
  }

  if (!vendor.trim() || vl.includes("unknown") || vl.includes("standard ieee")) {
    return "Connected Device";
  }

  const sanitized = vendor
    .replace(/\b(IEEE|OUI|MAC|NIC)\b/gi, "")
    .replace(/^[\s\-/()]+|[\s\-/()]+$/g, "");
  return sanitized || "Connected Device";
}

export function friendlyDeviceName(device: DiscoveredDevice): string {
  const customAlias = (device.admin_policy?.custom_alias || "").trim();
  if (customAlias) return customAlias;
  if (device.is_local_host) {
    if (isMeaningfulHostname(device.hostname, device.ip_address)) {
      return `${device.hostname} (This Device)`;
    }
    return "This Computer";
  }
  if (device.is_gateway) {
    return "Main Wi-Fi Router";
  }
  if (isMeaningfulHostname(device.hostname, device.ip_address)) {
    return device.hostname;
  }
  return friendlyDeviceType(device);
}

export function friendlySignalLabel(rttMs: number | null | undefined, isOnline: boolean): {
  label: string;
  tone: "emerald" | "blue" | "amber" | "rose" | "slate";
} {
  if (!isOnline) return { label: "Offline", tone: "slate" };
  if (rttMs == null || rttMs <= 0) return { label: "Connected", tone: "emerald" };
  if (rttMs < 20) return { label: "Excellent", tone: "emerald" };
  if (rttMs < 60) return { label: "Good", tone: "blue" };
  if (rttMs < 120) return { label: "Fair", tone: "amber" };
  return { label: "Weak", tone: "rose" };
}

export function getSpeedSuitability(downloadMbps: number): {
  label: string;
  detail: string;
  tone: "emerald" | "blue" | "amber" | "slate";
} {
  if (downloadMbps <= 0) {
    return {
      label: "Run a speed test",
      detail: "Measure your real-time download and upload speed.",
      tone: "slate",
    };
  }
  if (downloadMbps >= 25) {
    return {
      label: "Great for 4K Video & Calls",
      detail: "Handles video calls, streaming, and multiple devices smoothly.",
      tone: "emerald",
    };
  }
  if (downloadMbps >= 10) {
    return {
      label: "Great for HD Streaming & Calls",
      detail: "Comfortable for work meetings, HD movies, and everyday browsing.",
      tone: "blue",
    };
  }
  if (downloadMbps >= 3) {
    return {
      label: "Good for Browsing & Email",
      detail: "Fine for web pages and messaging; large downloads may take longer.",
      tone: "amber",
    };
  }
  return {
    label: "Light Browsing Only",
    detail: "Videos or calls may buffer. Try moving closer to your Wi-Fi router.",
    tone: "amber",
  };
}

export function getResponsivenessRating(
  avgLatencyMs: number | null,
  avgJitterMs: number | null
): {
  label: "Smooth" | "Fair" | "Laggy" | "Not Tested";
  detail: string;
  tone: "emerald" | "amber" | "rose" | "slate";
} {
  if (avgLatencyMs == null || avgLatencyMs <= 0) {
    return {
      label: "Not Tested",
      detail: "Run a quick check to measure how responsive your connection feels.",
      tone: "slate",
    };
  }
  const jitter = avgJitterMs ?? 0;
  if (avgLatencyMs < 50 && jitter < 20) {
    return {
      label: "Smooth",
      detail: "Pages open quickly and video calls stay in sync.",
      tone: "emerald",
    };
  }
  if (avgLatencyMs <= 120 && jitter <= 45) {
    return {
      label: "Fair",
      detail: "Fine for browsing, though fast calls or games may feel slight pauses.",
      tone: "amber",
    };
  }
  return {
    label: "Laggy",
    detail: "Noticeable delays detected. Restarting your router may help.",
    tone: "rose",
  };
}

export function getNetworkHealthVerdict(params: {
  internetReachable: boolean;
  browserOnline: boolean;
  apiOnline: boolean;
  avgLatencyMs: number | null;
  packetLossPct: number | null;
  securityScore: number;
  urgentAlertsCount: number;
}): {
  status: "healthy" | "caution" | "action" | "offline";
  headline: string;
  summary: string;
} {
  const {
    internetReachable,
    browserOnline,
    apiOnline,
    avgLatencyMs,
    packetLossPct,
    securityScore,
    urgentAlertsCount,
  } = params;

  if (!browserOnline) {
    return {
      status: "offline",
      headline: "You Appear to Be Offline",
      summary: "Check that Wi-Fi is turned on or your network cable is plugged in.",
    };
  }

  if (!apiOnline) {
    return {
      status: "caution",
      headline: "Waiting for Network Monitor",
      summary: "Your browser is online, and NetPulse is reconnecting to your local checkup service.",
    };
  }

  if (!internetReachable) {
    return {
      status: "action",
      headline: "Connected to Wi-Fi, No Internet",
      summary: "Your devices can talk to each other, but the internet connection is not responding.",
    };
  }

  const highLoss = packetLossPct != null && packetLossPct > 10;
  const highLatency = avgLatencyMs != null && avgLatencyMs > 120;
  const lowSecurity = securityScore > 0 && securityScore < 60;

  if (highLoss || lowSecurity || urgentAlertsCount > 0) {
    return {
      status: "action",
      headline: "Action Needed",
      summary:
        urgentAlertsCount > 0
          ? `We found ${urgentAlertsCount} urgent safety ${urgentAlertsCount === 1 ? "item" : "items"} worth reviewing to keep your Wi-Fi protected.`
          : "Your connection has noticeable drops or safety warnings that need attention.",
    };
  }

  const minorLoss = packetLossPct != null && packetLossPct > 0;
  const moderateLatency = avgLatencyMs != null && avgLatencyMs >= 50;
  const moderateSecurity = securityScore > 0 && securityScore < 80;

  if (highLatency || minorLoss || moderateLatency || moderateSecurity) {
    return {
      status: "caution",
      headline: "Minor Slowdowns Detected",
      summary: "Your Wi-Fi is working, with a few small speed or safety improvements available.",
    };
  }

  return {
    status: "healthy",
    headline: "Your Network is Fast & Healthy",
    summary: "Your Wi-Fi is responsive, devices are connected cleanly, and no urgent safety issues were found.",
  };
}

export function classifySafety(score: number): {
  label: string;
  summary: string;
  tone: "emerald" | "amber" | "rose" | "slate";
} {
  if (score <= 0) {
    return {
      label: "Not Checked Yet",
      summary: "Run a safety checkup to review your computer and Wi-Fi router.",
      tone: "slate",
    };
  }
  if (score >= 80) {
    return {
      label: "Healthy & Safe",
      summary: "Your network looks well protected with no major concerns.",
      tone: "emerald",
    };
  }
  if (score >= 60) {
    return {
      label: "Needs Attention",
      summary: "A few recommended tweaks will strengthen your Wi-Fi safety.",
      tone: "amber",
    };
  }
  return {
    label: "Action Needed",
    summary: "Review the urgent items below to protect your devices and router.",
    tone: "rose",
  };
}

export function translateAlertToSimpleStep(
  alert: SecurityAlert,
  localIps: Set<string>,
  gatewayIps: Set<string>,
  deviceNameByIp: Map<string, string>,
  fallbackIndex = 0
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
        "Disable outdated unencrypted remote access so passwords are not exposed on your Wi-Fi.";
    } else if (portNum === 161 || titleLower.includes("snmp")) {
      title = "Lock Down Router Management Sharing";
      instruction =
        "Disable or password-protect network management sharing in your router settings.";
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
      title = "Keep Local Apps Private";
      instruction =
        "Restrict local developer apps to your computer only so other people on the same Wi-Fi cannot connect to them.";
    } else if (portNum === 80 || titleLower.includes("http")) {
      title = "Use Secure Padlock Web Pages";
      instruction =
        "Use secure padlock (HTTPS) pages whenever signing in to device or router settings so passwords stay private.";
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
      instruction = `A tested device (${friendlyTarget}) did not respond. Check if it is powered on and connected to Wi-Fi.`;
    } else {
      title = "All Connected Devices Responded";
      instruction =
        "Every device detected on your network responded normally. Run another check anytime if a device drops offline.";
    }
  } else if (category === "CONNECTIVITY") {
    title = "Improve Your Wi-Fi Stability";
    instruction =
      "Move closer to your Wi-Fi router, restart the router if slowdowns persist, or pause heavy downloads during video calls.";
  }

  return {
    id: `${alert.id ?? fallbackIndex}-${group}-${title}`,
    group,
    priority,
    title,
    instruction,
    targetLabel: friendlyTarget,
  };
}
