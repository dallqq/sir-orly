"use client";

import { ConnectionEdgeCaseBanner } from "@/components/layout/ConnectionEdgeCaseBanner";
import {
  EASE_OUT_EXPO,
  MotionCollapse,
  SPRING_SNAPPY,
} from "@/components/ui/MotionPrimitives";
import { Skeleton, SkeletonCircle } from "@/components/ui/Skeleton";
import {
  type UiMode,
  netpulseActions,
  useNetPulseShallow,
} from "@/store/useNetPulseStore";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React from "react";
import {
  NAV_ITEMS,
  ROUTE_INFO,
  SIMPLE_NAV_ITEMS,
  SIMPLE_ROUTE_INFO,
} from "./Sidebar";

function formatThroughput(kbps: number, isOnline: boolean): { value: string; unit: string } {
  if (!isOnline) {
    return { value: "--", unit: "kbps" };
  }
  const safe = Math.max(0, Number.isFinite(kbps) ? kbps : 0);
  if (safe >= 1000) {
    return { value: (safe / 1000).toFixed(1), unit: "Mbps" };
  }
  if (safe >= 10) {
    return { value: Math.round(safe).toLocaleString(), unit: "kbps" };
  }
  if (safe > 0) {
    return { value: safe.toFixed(1), unit: "kbps" };
  }
  return { value: "0", unit: "kbps" };
}

function LiveTelemetryPill() {
  const { apiOnline, hasInitialLoaded, wsConnected, txKbps, rxKbps } =
    useNetPulseShallow((s) => ({
      apiOnline: s.apiOnline,
      hasInitialLoaded: s.hasInitialLoaded,
      wsConnected: s.wsConnected,
      txKbps: s.txKbps,
      rxKbps: s.rxKbps,
    }));

  const isLive = wsConnected || apiOnline;
  const rxFmt = formatThroughput(rxKbps, isLive);
  const txFmt = formatThroughput(txKbps, isLive);

  const statusText = wsConnected
    ? "LIVE 2s"
    : apiOnline
      ? "API ONLINE"
      : "OFFLINE";
  const dotColor = wsConnected
    ? "bg-emerald-500"
    : apiOnline
      ? "bg-blue-500"
      : "bg-slate-400";

  if (!hasInitialLoaded) {
    return (
      <div
        aria-hidden="true"
        className="hidden md:flex items-center gap-2.5 px-3 rounded-full bg-slate-50/90 border border-slate-200/90 h-9 shadow-2xs shrink-0"
      >
        <SkeletonCircle size="w-2 h-2" />
        <Skeleton className="h-3 w-12 rounded-full" />
        <span className="hidden lg:inline-block h-3 w-px bg-slate-200" />
        <Skeleton className="hidden lg:block h-3 w-20 rounded-full" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
      title={`Telemetry Status: ${statusText} · Download ${rxFmt.value} ${rxFmt.unit} · Upload ${txFmt.value} ${txFmt.unit}`}
      className="hidden md:flex items-center gap-2.5 px-3 rounded-full bg-slate-50/90 border border-slate-200/90 text-xs font-mono h-9 shadow-2xs shrink-0"
    >
      <div className="flex items-center gap-1.5">
        <span className="relative flex h-2 w-2 shrink-0">
          {wsConnected && (
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          )}
          <span
            className={`relative inline-flex rounded-full h-2 w-2 transition-colors duration-300 ${dotColor}`}
          />
        </span>
        <span className="font-semibold text-[11px] text-slate-700 tracking-tight whitespace-nowrap">
          {statusText}
        </span>
      </div>

      <span className="hidden lg:inline-block h-3 w-px bg-slate-200" />

      <div className="hidden lg:flex items-center gap-2 text-[11px] tabular-nums">
        <span
          className="text-blue-600 font-medium flex items-center gap-0.5 whitespace-nowrap"
          title="Live Download (Rx) Throughput"
        >
          <svg
            className="w-3 h-3 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <path
              d="M12 5v14M19 12l-7 7-7-7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>{rxFmt.value}</span>
          <span className="text-[9px] text-slate-400 font-normal">{rxFmt.unit}</span>
        </span>
        <span
          className="text-slate-600 font-medium flex items-center gap-0.5 whitespace-nowrap"
          title="Live Upload (Tx) Throughput"
        >
          <svg
            className="w-3 h-3 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <path
              d="M12 19V5M5 12l7-7 7 7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>{txFmt.value}</span>
          <span className="text-[9px] text-slate-400 font-normal">{txFmt.unit}</span>
        </span>
      </div>
    </motion.div>
  );
}

function UiModeToggle({
  uiMode,
  onChange,
}: {
  uiMode: UiMode;
  onChange: (mode: UiMode) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Interface Mode"
      className="inline-flex items-center p-0.5 rounded-full bg-slate-100 border border-slate-200/90 h-8 sm:h-9 shrink-0"
    >
      <button
        type="button"
        onClick={() => onChange("simple")}
        aria-pressed={uiMode === "simple"}
        className={`relative px-2 sm:px-3 h-7 sm:h-[30px] rounded-full text-[11px] sm:text-xs font-heading font-semibold transition-colors duration-200 cursor-pointer whitespace-nowrap ${uiMode === "simple"
          ? "bg-white text-slate-900 shadow-2xs"
          : "text-slate-500 hover:text-slate-800"
          }`}
      >
        <span className="hidden min-[520px]:inline">Simple View</span>
        <span className="min-[520px]:hidden">Simple</span>
      </button>
      <button
        type="button"
        onClick={() => onChange("admin")}
        aria-pressed={uiMode === "admin"}
        className={`relative px-2 sm:px-3 h-7 sm:h-[30px] rounded-full text-[11px] sm:text-xs font-heading font-semibold transition-colors duration-200 cursor-pointer whitespace-nowrap ${uiMode === "admin"
          ? "bg-slate-900 text-white shadow-2xs"
          : "text-slate-500 hover:text-slate-800"
          }`}
      >
        <span className="hidden min-[520px]:inline">Admin View</span>
        <span className="min-[520px]:hidden">Admin</span>
      </button>
    </div>
  );
}

function getConnectionMeta(connectionState: string) {
  if (connectionState === "FULL_ONLINE") {
    return {
      label: "Wi-Fi Connected",
      dot: "bg-emerald-500",
      iconWrap: "bg-emerald-50 text-emerald-600 border border-emerald-200/80",
      text: "text-emerald-800",
      chipBg: "bg-emerald-50/90 border-emerald-200/80",
    };
  }
  if (connectionState === "LAN_ONLY") {
    return {
      label: "Local Wi-Fi Only",
      dot: "bg-amber-500",
      iconWrap: "bg-amber-50 text-amber-600 border border-amber-200/80",
      text: "text-amber-800",
      chipBg: "bg-amber-50/90 border-amber-200/80",
    };
  }
  if (connectionState === "RECONNECTING") {
    return {
      label: "Checking...",
      dot: "bg-blue-500",
      iconWrap: "bg-blue-50 text-blue-600 border border-blue-200/80",
      text: "text-blue-800",
      chipBg: "bg-blue-50/90 border-blue-200/80",
    };
  }
  return {
    label: "Offline",
    dot: "bg-slate-400",
    iconWrap: "bg-slate-100 text-slate-500 border border-slate-200",
    text: "text-slate-700",
    chipBg: "bg-slate-100 border-slate-200",
  };
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    uiMode,
    apiOnline,
    hasInitialLoaded,
    wsConnected,
    internetReachable,
    connectionState,
    statusNotice,
    isScanning,
    scanProgressPct,
    activeInterface,
    interfaces,
    rxKbps,
    txKbps,
  } = useNetPulseShallow((s) => ({
    uiMode: s.uiMode,
    apiOnline: s.apiOnline,
    hasInitialLoaded: s.hasInitialLoaded,
    wsConnected: s.wsConnected,
    internetReachable: s.internetReachable,
    connectionState: s.connectionState,
    statusNotice: s.statusNotice,
    isScanning: s.isScanning,
    scanProgressPct: s.scanProgressPct,
    activeInterface: s.activeInterface,
    interfaces: s.interfaces,
    rxKbps: s.rxKbps,
    txKbps: s.txKbps,
  }));
  const { setUiMode, selectInterface, triggerScan, refreshAllNetworkData, dismissNotice } =
    netpulseActions;

  const isSimple = uiMode === "simple";
  const connectionMeta = getConnectionMeta(connectionState);
  const routeMap = isSimple ? SIMPLE_ROUTE_INFO : ROUTE_INFO;
  const currentRoute =
    routeMap[pathname] ||
    routeMap["/" + pathname.split("/")[1]] || {
      label: "NetPulse",
      sub: isSimple ? "Your Wi-Fi Health & Safety" : "Live Network Telemetry & Diagnostics",
    };
  const dockNavItems = isSimple ? SIMPLE_NAV_ITEMS : NAV_ITEMS;

  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [mobileNetOpen, setMobileNetOpen] = React.useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshAllNetworkData(activeInterface.interface_name, true);
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="noc-app-shell text-slate-900"
        style={{
          height: "100dvh",
          maxHeight: "100dvh",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#F3F6FB",
        }}
      >
        {/* Top Global Telemetry Header Bar */}
        <header className="noc-header bg-white/95 backdrop-blur-md border-b border-slate-200/80 w-full">
          <div className="noc-container h-[4.25rem] sm:h-20 flex items-center justify-between gap-2 sm:gap-3">
            {/* Left: Brand Identity */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0 md:w-[195px] lg:w-[205px] xl:w-[235px]">
              <Link href="/" className="flex items-center gap-1.5 sm:gap-2.5 group select-none min-w-0">
                <Image
                  src="/logo.svg"
                  alt="NetPulse Logo"
                  width={53}
                  height={28}
                  priority
                  className="h-5 w-[36px] sm:h-7 sm:w-[53px] object-contain shrink-0 group-hover:scale-105 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                />
                <div className="flex flex-col justify-center min-w-0">
                  <span className="font-heading font-bold tracking-tight text-slate-900 text-sm sm:text-base leading-none">
                    NetPulse
                  </span>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={currentRoute.label}
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -3 }}
                      transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                      className="text-[11px] font-heading font-medium text-slate-400 mt-1 leading-none hidden md:block truncate"
                    >
                      {currentRoute.label}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </Link>
            </div>

            {/* Center: Standardized Network Context Pill (Desktop lg+) */}
            <div className="hidden lg:flex flex-1 justify-center min-w-0 px-2">
              {!hasInitialLoaded ? (
                <div
                  aria-hidden="true"
                  className="inline-flex items-center gap-2.5 bg-slate-50/90 border border-slate-200/90 rounded-full h-9 px-3.5 shadow-2xs"
                >
                  <SkeletonCircle size="w-5 h-5" />
                  <Skeleton className="h-3 w-28 rounded-full" />
                  <span className="h-3.5 w-px bg-slate-200" />
                  <SkeletonCircle size="w-5 h-5" />
                  <Skeleton className="h-3 w-24 rounded-full" />
                </div>
              ) : (
                <motion.div
                  initial={{ opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                  className="inline-flex items-center gap-2.5 bg-slate-50/90 hover:bg-slate-50 border border-slate-200/90 rounded-full h-9 px-3.5 text-xs shadow-2xs transition-colors max-w-full overflow-hidden"
                >
                  {isSimple ? (
                    <>
                      {/* Connection Status */}
                      <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${connectionMeta.iconWrap}`}
                        >
                          <span className={`w-2 h-2 rounded-full ${connectionMeta.dot}`} />
                        </span>
                        <span className={`font-heading font-semibold text-xs ${connectionMeta.text}`}>
                          {connectionMeta.label}
                        </span>
                      </div>

                      {/* Divider */}
                      <span className="h-3.5 w-px bg-slate-200 shrink-0" />

                      {/* Device IP Summary */}
                      <div className="flex items-center gap-2 text-xs font-mono whitespace-nowrap shrink-0">
                        <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                          <svg
                            className="w-3 h-3"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <circle cx="12" cy="12" r="10" />
                            <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                          </svg>
                        </span>
                        <span className="font-semibold text-slate-800">
                          {activeInterface.local_ip && activeInterface.local_ip !== "--"
                            ? activeInterface.local_ip
                            : "No IP"}
                        </span>
                        <span className="hidden min-[1440px]:inline text-[11px] font-heading text-slate-400 font-normal">
                          this device
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* NIC Selector */}
                      <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                        <span className="w-5 h-5 rounded-full bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
                          <svg
                            className="w-3 h-3"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01" />
                          </svg>
                        </span>
                        <div className="relative flex items-center min-w-0 flex-1 overflow-hidden">
                          <select
                            aria-label="Active Network Interface"
                            title={`${activeInterface.interface_name} · ${activeInterface.local_ip}`}
                            value={activeInterface.interface_name}
                            onChange={(e) => selectInterface(e.target.value)}
                            className="w-full min-w-0 appearance-none bg-transparent text-slate-800 font-mono font-semibold text-xs pr-4 truncate focus:outline-none cursor-pointer hover:text-blue-600 transition-colors"
                          >
                            {interfaces.map((nic) => (
                              <option key={nic.interface_name} value={nic.interface_name} className="font-mono text-xs">
                                {nic.interface_name} · {nic.local_ip}
                              </option>
                            ))}
                          </select>
                          <svg
                            className="w-2.5 h-2.5 text-slate-400 pointer-events-none absolute right-0 shrink-0"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="m6 9 6 6 6-6" />
                          </svg>
                        </div>
                      </div>

                      {/* Divider */}
                      <span className="h-3.5 w-px bg-slate-200 shrink-0" />

                      {/* Subnet CIDR & Gateway */}
                      <div
                        className="flex items-center gap-2 text-xs font-mono whitespace-nowrap shrink-0"
                        title={
                          activeInterface.subnet_cidr && activeInterface.subnet_cidr !== "--"
                            ? `${activeInterface.subnet_cidr} · gw ${activeInterface.gateway_ip}`
                            : undefined
                        }
                      >
                        <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                          <svg
                            className="w-3 h-3"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <circle cx="12" cy="12" r="10" />
                            <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                          </svg>
                        </span>
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          {activeInterface.subnet_cidr && activeInterface.subnet_cidr !== "--" ? (
                            <>
                              <span className="font-semibold text-slate-800">{activeInterface.subnet_cidr}</span>
                              <span className="hidden min-[1440px]:inline text-[11px] text-slate-400 font-normal">
                                gw {activeInterface.gateway_ip}
                              </span>
                            </>
                          ) : (
                            <span className="text-slate-400">--</span>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </motion.div>
              )}
            </div>

            {/* Right: Standardized Mode Toggle & Telemetry Controls */}
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <UiModeToggle uiMode={uiMode} onChange={setUiMode} />

              {/* Mobile/Tablet Network Context Drawer Toggle (<1024px, both modes) */}
              <motion.button
                type="button"
                aria-expanded={mobileNetOpen}
                aria-label="Toggle Network Context Drawer"
                onClick={() => setMobileNetOpen((prev) => !prev)}
                whileTap={{ scale: 0.94 }}
                transition={SPRING_SNAPPY}
                className={`lg:hidden h-8 sm:h-9 px-2 sm:px-2.5 rounded-full border text-[11px] font-mono flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs shrink-0 ${mobileNetOpen
                  ? "bg-blue-50 border-blue-200 text-blue-700"
                  : "bg-slate-50/90 hover:bg-slate-100 border-slate-200/90 text-slate-700"
                  }`}
                title={isSimple ? "View Wi-Fi & Speed Status" : "Switch Active Network Interface & View Subnet"}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${connectionMeta.dot}`} />
                <svg
                  className={`w-3 h-3 text-slate-400 transition-transform duration-200 ${mobileNetOpen ? "rotate-180 text-blue-600" : ""
                    }`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </motion.button>

              <LiveTelemetryPill />

              {/* Circular Refresh Button (Consistent across both modes) */}
              <motion.button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.92 }}
                transition={SPRING_SNAPPY}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white hover:bg-slate-50 text-slate-600 hover:text-blue-600 border border-slate-200/90 flex items-center justify-center transition-colors duration-200 cursor-pointer shadow-2xs group shrink-0"
                title={isSimple ? "Refresh Wi-Fi & Device Status" : "Refresh & Sync Backend Telemetry"}
                aria-label="Refresh Network Telemetry"
              >
                <svg
                  className={`w-3.5 h-3.5 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${isRefreshing ? "animate-spin text-blue-600" : "group-hover:rotate-180"
                    }`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                  <path d="M3 3v5h5" />
                  <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                  <path d="M16 21h5v-5" />
                </svg>
              </motion.button>

              {/* Primary CTA (Consistent size & label across both modes) */}
              <motion.button
                type="button"
                disabled={isScanning}
                onClick={() => triggerScan("auto")}
                whileHover={isScanning ? undefined : { y: -1, scale: 1.02 }}
                whileTap={isScanning ? undefined : { scale: 0.96 }}
                transition={SPRING_SNAPPY}
                title={isSimple ? "Run Wi-Fi & Device Health Scan" : "Run Quick Network Scan"}
                className="h-8 sm:h-9 min-w-[4.25rem] sm:min-w-[6.75rem] px-2.5 sm:px-3.5 rounded-full hyper-hero-gradient hover:brightness-105 disabled:opacity-60 text-white font-heading font-semibold text-xs flex items-center justify-center gap-1.5 sm:gap-2 shadow-xs shadow-blue-500/20 cursor-pointer shrink-0"
              >
                <svg
                  className={`w-3.5 h-3.5 shrink-0 ${isScanning ? "animate-spin" : ""}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 2a10 10 0 0 1 10 10" />
                  <path d="m12 12 5-5" />
                </svg>
                <span className="tabular-nums whitespace-nowrap">
                  {isScanning ? (
                    `${scanProgressPct}%`
                  ) : (
                    <>
                      <span className="hidden sm:inline">Quick Scan</span>
                      <span className="sm:hidden">Scan</span>
                    </>
                  )}
                </span>
              </motion.button>
            </div>
          </div>

          {/* Collapsible Mobile / Tablet Global Network Context Bar (<1024px, consistent across modes) */}
          <div className="lg:hidden">
            <MotionCollapse isOpen={mobileNetOpen}>
              <div className="border-t border-slate-200/80 bg-slate-50/95">
                <div className="noc-container py-3 space-y-2.5 text-xs">
                  {isSimple ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-heading font-semibold ${connectionMeta.chipBg} ${connectionMeta.text}`}
                      >
                        <span className={`w-2 h-2 rounded-full shrink-0 ${connectionMeta.dot}`} />
                        <span>{connectionMeta.label}</span>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-[11px] bg-white border border-slate-200/80 rounded-xl px-3 py-1.5">
                        <span className="text-slate-500 font-heading">Device IP</span>
                        <span className="text-slate-800 font-semibold">
                          {activeInterface.local_ip && activeInterface.local_ip !== "--"
                            ? activeInterface.local_ip
                            : "No IP"}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                          <svg
                            className="w-3.5 h-3.5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01" />
                          </svg>
                        </span>
                        <select
                          aria-label="Active Network Interface (Mobile)"
                          value={activeInterface.interface_name}
                          onChange={(e) => selectInterface(e.target.value)}
                          className="w-full min-w-0 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-mono font-semibold text-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer"
                        >
                          {interfaces.length === 0 ? (
                            <option value={activeInterface.interface_name}>
                              {activeInterface.interface_name} · {activeInterface.local_ip}
                            </option>
                          ) : (
                            interfaces.map((nic) => (
                              <option key={nic.interface_name} value={nic.interface_name}>
                                {nic.interface_name} · {nic.local_ip}
                              </option>
                            ))
                          )}
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 font-mono text-[11px] bg-white border border-slate-200/80 rounded-xl px-3 py-1.5">
                        <span className="text-slate-800 font-semibold">
                          {activeInterface.subnet_cidr && activeInterface.subnet_cidr !== "--"
                            ? activeInterface.subnet_cidr
                            : "No Subnet"}
                        </span>
                        <span className="text-slate-300">|</span>
                        <span className="text-slate-500">
                          gw{" "}
                          <strong className="text-slate-700 font-medium">
                            {activeInterface.gateway_ip || "--"}
                          </strong>
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Mobile/Tablet live throughput readout (hidden in top bar on <lg) */}
                  <div className="flex lg:hidden items-center justify-between text-[11px] font-mono bg-white border border-slate-200/80 rounded-xl px-3 py-1.5">
                    <span className="text-slate-500 font-heading font-medium truncate pr-2">
                      {currentRoute.label}
                    </span>
                    <div className="flex items-center gap-2.5 tabular-nums shrink-0">
                      {(() => {
                        const isLive = wsConnected || apiOnline;
                        const rx = formatThroughput(rxKbps, isLive);
                        const tx = formatThroughput(txKbps, isLive);
                        return (
                          <>
                            <span className="text-blue-600 font-semibold">
                              ↓ {rx.value} {rx.unit}
                            </span>
                            <span className="text-slate-600 font-medium">
                              ↑ {tx.value} {tx.unit}
                            </span>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </div>
            </MotionCollapse>
          </div>
        </header>

        {/* Main Workspace */}
        <main
          className="flex-1 w-full overflow-y-auto custom-scrollbar"
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            width: "100%",
          }}
        >
          <div className="noc-container pt-4 sm:pt-5 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] sm:pb-28 space-y-5 sm:space-y-6">
            {/* Global Edge-Case & Connection State Banner */}
            <ConnectionEdgeCaseBanner
              uiMode={uiMode}
              connectionState={connectionState}
              apiOnline={apiOnline}
              wsConnected={wsConnected}
              internetReachable={internetReachable}
              activeInterfaceName={activeInterface.interface_name}
              localIp={activeInterface.local_ip}
              subnetCidr={activeInterface.subnet_cidr}
              statusNotice={statusNotice}
              onRetryConnection={() =>
                refreshAllNetworkData(activeInterface.interface_name, true)
              }
              onDismissNotice={dismissNotice}
            />

            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
            >
              {children}
            </motion.div>
          </div>
        </main>

        {/* Floating Bottom Navigation Dock with Shared-Element Spring Pill */}
        <aside
          aria-label="Bottom Navigation Dock"
          className="noc-bottom-bar"
        >
          <motion.nav
            layout
            initial={{ opacity: 0, y: 20, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.42, ease: EASE_OUT_EXPO, layout: SPRING_SNAPPY }}
            aria-label="Navigation Dock"
            className="noc-pill-dock shadow-2xl"
            style={{
              pointerEvents: "auto",
            }}
          >
            {dockNavItems.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  aria-label={item.label}
                  className="relative group w-10 h-10 min-[400px]:w-11 min-[400px]:h-11 rounded-full flex items-center justify-center focus:outline-none shrink-0"
                >
                  {isActive && (
                    <motion.span
                      layoutId="noc-dock-active-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-full hyper-hero-gradient shadow-md shadow-blue-500/30"
                    />
                  )}
                  <motion.span
                    whileHover={{ y: -2, scale: 1.08 }}
                    whileTap={{ scale: 0.92 }}
                    transition={SPRING_SNAPPY}
                    className={`relative z-10 w-10 h-10 min-[400px]:w-11 min-[400px]:h-11 rounded-full flex items-center justify-center transition-colors duration-200 ${isActive
                      ? "text-white"
                      : "text-slate-400 hover:text-white bg-white/5 hover:bg-white/10"
                      }`}
                  >
                    {item.icon(isActive)}
                  </motion.span>
                  <span className="noc-dock-tooltip pointer-events-none absolute -top-9 left-1/2 px-2.5 py-1 rounded-full bg-slate-900/95 text-white text-[10px] font-heading font-medium whitespace-nowrap shadow-lg border border-slate-700/70">
                    {item.shortLabel}
                  </span>
                </Link>
              );
            })}
          </motion.nav>
        </aside>
      </div>
    </MotionConfig>
  );
}
