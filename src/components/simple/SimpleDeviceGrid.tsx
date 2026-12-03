"use client";

import { SignalStrengthBars } from "@/components/ui/HyperComponents";
import {
  EASE_OUT_EXPO,
  MotionCard,
  MotionCollapse,
  SPRING_SNAPPY,
} from "@/components/ui/MotionPrimitives";
import {
  type SimpleDeviceKind,
  classifyDeviceKind,
  extractFriendlyBrand,
  friendlyDeviceName,
  friendlyDeviceType,
  friendlySignalLabel,
} from "@/lib/simpleLanguage";
import { useNetPulseStore } from "@/store/useNetPulseStore";
import { motion } from "motion/react";
import React, { useMemo, useState } from "react";

function DeviceKindIcon({ kind }: { kind: SimpleDeviceKind }) {
  switch (kind) {
    case "router":
      return (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="14" width="20" height="6" rx="2" />
          <path d="M6 17h.01M10 17h.01" />
          <path d="M8.5 10.5a5 5 0 0 1 7 0" />
          <path d="M5.5 7.5a9.5 9.5 0 0 1 13 0" />
        </svg>
      );
    case "laptop":
      return (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M2 20h20" />
        </svg>
      );
    case "phone":
      return (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="6" y="2" width="12" height="20" rx="2.5" />
          <path d="M12 18h.01" />
        </svg>
      );
    case "tv":
      return (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="5" width="20" height="13" rx="2" />
          <path d="M8 21h8M12 18v3" />
        </svg>
      );
    case "smart":
      return (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9.5z" />
          <circle cx="12" cy="14" r="2.5" />
        </svg>
      );
    default:
      return (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path d="M9 12h6M12 9v6" />
        </svg>
      );
  }
}

export function SimpleDeviceGrid() {
  const { devices, isScanning, scanProgressPct, triggerScan } = useNetPulseStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedIp, setExpandedIp] = useState<string | null>(null);

  const sortedDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = devices.filter((d) => {
      if (!q) return true;
      const name = friendlyDeviceName(d).toLowerCase();
      const type = friendlyDeviceType(d).toLowerCase();
      return name.includes(q) || type.includes(q) || d.ip_address.includes(q);
    });

    return [...list].sort((a, b) => {
      const rank = (d: typeof a) => {
        if (d.is_gateway) return 0;
        if (d.is_local_host) return 1;
        if (d.is_online) return 2;
        return 3;
      };
      return rank(a) - rank(b);
    });
  }, [devices, searchQuery]);

  const onlineCount = devices.filter((d) => d.is_online).length;

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <MotionCard
        index={0}
        className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-slate-900 tracking-tight">
              My Wi-Fi Devices
            </h1>
            <p className="text-sm text-slate-600">
              {onlineCount} {onlineCount === 1 ? "device is" : "devices are"} currently online on your network.
            </p>
          </div>

          <motion.button
            type="button"
            disabled={isScanning}
            whileHover={isScanning ? undefined : { y: -1 }}
            whileTap={isScanning ? undefined : { scale: 0.97 }}
            transition={SPRING_SNAPPY}
            onClick={() => triggerScan("auto")}
            className="w-full sm:w-auto px-5 py-2.5 rounded-full hyper-hero-gradient hover:brightness-105 disabled:opacity-60 text-white font-heading font-semibold text-sm cursor-pointer shadow-xs shadow-blue-500/20 whitespace-nowrap"
          >
            {isScanning ? `Checking Wi-Fi (${scanProgressPct}%)...` : "Refresh Devices"}
          </motion.button>
        </div>

        {/* Simple Search Input */}
        <div className="pt-4 border-t border-slate-100">
          <div className="relative max-w-md">
            <svg
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by device name or type..."
              aria-label="Search Wi-Fi devices"
              className="w-full pl-10 pr-4 py-2.5 rounded-full bg-slate-50 border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors duration-200"
            />
          </div>
        </div>
      </MotionCard>

      {/* Device Cards Grid */}
      {sortedDevices.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
          className="bg-white border border-slate-200 rounded-3xl p-12 text-center space-y-3"
        >
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01" />
            </svg>
          </div>
          <h2 className="text-lg font-heading font-semibold text-slate-900">
            {devices.length === 0 ? "No Devices Checked Yet" : "No Matching Devices"}
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {devices.length === 0
              ? "Click Refresh Devices to discover phones, laptops, and routers connected to your Wi-Fi."
              : "Try clearing your search to see all devices on your Wi-Fi."}
          </p>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {sortedDevices.map((device, idx) => {
            const kind = classifyDeviceKind(device);
            const name = friendlyDeviceName(device);
            const typeLabel = friendlyDeviceType(device);
            const signal = friendlySignalLabel(device.last_rtt_ms, device.is_online);
            const brand = extractFriendlyBrand(device.vendor);
            const isExpanded = expandedIp === device.ip_address;

            return (
              <motion.article
                key={device.ip_address}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.28,
                  delay: Math.min(idx * 0.03, 0.24),
                  ease: EASE_OUT_EXPO,
                }}
                className="bg-white rounded-3xl border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors duration-200"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                        device.is_online
                          ? "bg-blue-50 text-blue-600"
                          : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      <DeviceKindIcon kind={kind} />
                    </div>
                    <div className="min-w-0">
                      <h2
                        className="text-base font-heading font-semibold text-slate-900 truncate"
                        title={name}
                      >
                        {name}
                      </h2>
                      <p className="text-sm text-slate-500 truncate">{typeLabel}</p>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-heading font-medium shrink-0 ${
                      device.is_online
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {device.is_online ? "Online" : "Offline"}
                  </span>
                </div>

                {/* Signal Quality Row */}
                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <SignalStrengthBars
                      rttMs={device.last_rtt_ms}
                      isOnline={device.is_online}
                    />
                    <span className="text-sm text-slate-600 font-medium">
                      {signal.label}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedIp(isExpanded ? null : device.ip_address)
                    }
                    className="text-xs font-heading font-medium text-slate-500 hover:text-blue-600 transition-colors duration-200 cursor-pointer"
                  >
                    {isExpanded ? "Hide details" : "Details"}
                  </button>
                </div>

                {/* Optional tucked Details disclosure (plain, non-jargon) */}
                <MotionCollapse isOpen={isExpanded}>
                  <div className="pt-3 border-t border-slate-100 space-y-1.5 text-sm text-slate-600">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Local address</span>
                      <span className="tabular-nums font-medium text-slate-800">
                        {device.ip_address}
                      </span>
                    </div>
                    {brand && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Maker</span>
                        <span className="font-medium text-slate-800">{brand}</span>
                      </div>
                    )}
                    {device.is_online && device.last_rtt_ms != null && device.last_rtt_ms > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Response time</span>
                        <span className="tabular-nums font-medium text-slate-800">
                          {Math.round(device.last_rtt_ms)} ms
                        </span>
                      </div>
                    )}
                  </div>
                </MotionCollapse>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
