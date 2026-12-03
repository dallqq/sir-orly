"use client";

import { EASE_OUT_EXPO, SPRING_SNAPPY } from "@/components/ui/MotionPrimitives";
import { MiniWaveSparkline } from "@/components/ui/WaveMetrics";
import type { DiscoveredDevice } from "@/types/netpulse";
import { motion } from "motion/react";
import Link from "next/link";
import React from "react";

export function LanDeviceCard({
  device,
  featured = false,
  onSelect,
  index = 0,
}: {
  device: DiscoveredDevice;
  featured?: boolean;
  onSelect?: (dev: DiscoveredDevice) => void;
  index?: number;
}) {
  const lowerHost = `${device.hostname} ${device.vendor} ${device.os_guess}`.toLowerCase();
  let iconType: "router" | "phone" | "printer" | "camera" | "computer" = "computer";
  if (
    device.is_gateway ||
    lowerHost.includes("router") ||
    lowerHost.includes("switch") ||
    lowerHost.includes("cisco")
  ) {
    iconType = "router";
  } else if (
    lowerHost.includes("iphone") ||
    lowerHost.includes("apple") ||
    lowerHost.includes("macbook") ||
    lowerHost.includes("ios")
  ) {
    iconType = "phone";
  } else if (lowerHost.includes("printer") || lowerHost.includes("print")) {
    iconType = "printer";
  } else if (
    lowerHost.includes("cam") ||
    lowerHost.includes("iot") ||
    lowerHost.includes("espressif")
  ) {
    iconType = "camera";
  }

  const wavePoints =
    device.is_online && device.last_rtt_ms != null && device.last_rtt_ms > 0
      ? [device.last_rtt_ms, device.last_rtt_ms]
      : [0, 0];

  const renderDeviceSvg = () => {
    const strokeCol = featured ? "#FFFFFF" : "#1E6BFF";
    switch (iconType) {
      case "router":
        return (
          <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke={strokeCol} strokeWidth="1.8">
            <rect x="2" y="14" width="20" height="6" rx="2" />
            <path d="M6 17h.01M10 17h.01M12 14V6m-4 4 4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case "phone":
        return (
          <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke={strokeCol} strokeWidth="1.8">
            <rect x="6" y="3" width="12" height="18" rx="2.5" />
            <line x1="10" y1="18" x2="14" y2="18" strokeLinecap="round" />
          </svg>
        );
      case "printer":
        return (
          <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke={strokeCol} strokeWidth="1.8">
            <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
            <rect x="6" y="14" width="12" height="7" rx="1" />
          </svg>
        );
      case "camera":
        return (
          <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke={strokeCol} strokeWidth="1.8">
            <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
        );
      default:
        return (
          <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke={strokeCol} strokeWidth="1.8">
            <rect x="2" y="3" width="20" height="14" rx="2" />
            <path d="M8 21h8M12 17v4" strokeLinecap="round" />
          </svg>
        );
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.36, delay: Math.min(index, 10) * 0.04, ease: EASE_OUT_EXPO }}
      whileHover={{ y: -3, transition: SPRING_SNAPPY }}
      whileTap={onSelect ? { scale: 0.99, y: 0, transition: SPRING_SNAPPY } : undefined}
      onClick={() => onSelect?.(device)}
      className={`rounded-3xl p-4 sm:p-5 transition-[border-color,box-shadow,background-color] duration-250 ease-out border ${onSelect ? "cursor-pointer hover:border-blue-400" : ""
        } ${featured
          ? "hyper-hero-gradient text-white border-blue-600 shadow-lg shadow-blue-500/20"
          : "bg-white text-slate-900 border-slate-200/90 hover:border-slate-300 hover:shadow-md hover:shadow-slate-900/5"
        }`}
    >
      <div className="flex flex-col min-[460px]:flex-row min-[460px]:items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-200 ${featured ? "bg-white/15" : "bg-blue-50/90 border border-blue-100"
              }`}
          >
            {renderDeviceSvg()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3
                className={`font-heading font-semibold text-sm sm:text-base truncate max-w-full ${featured ? "text-white" : "text-slate-900"
                  }`}
              >
                {device.admin_policy?.custom_alias || device.hostname}
              </h3>
              {device.is_gateway && (
                <span
                  className={`text-[10px] font-typewriter px-2 py-0.5 rounded-full font-medium shrink-0 ${featured ? "bg-white/20 text-white" : "bg-blue-100 text-blue-700"
                    }`}
                >
                  GW
                </span>
              )}
              {device.is_local_host && (
                <span
                  className={`text-[10px] font-typewriter px-2 py-0.5 rounded-full font-medium shrink-0 ${featured
                    ? "bg-white/20 text-white"
                    : "bg-emerald-100 text-emerald-700"
                    }`}
                >
                  LOCAL
                </span>
              )}
              {device.admin_policy?.is_disconnected && (
                <span
                  className={`text-[10px] font-typewriter px-2 py-0.5 rounded-full font-medium shrink-0 ${
                    featured ? "bg-rose-400/30 text-white" : "bg-rose-100 text-rose-700"
                  }`}
                >
                  KICKED
                </span>
              )}
              {!device.admin_policy?.is_disconnected &&
                device.admin_policy?.acl_status &&
                device.admin_policy.acl_status !== "NONE" && (
                  <span
                    className={`text-[10px] font-typewriter px-2 py-0.5 rounded-full font-medium shrink-0 ${
                      device.admin_policy.acl_status === "WHITELISTED"
                        ? featured
                          ? "bg-emerald-400/30 text-white"
                          : "bg-emerald-100 text-emerald-700"
                        : device.admin_policy.acl_status === "QUARANTINED"
                          ? featured
                            ? "bg-amber-400/30 text-white"
                            : "bg-amber-100 text-amber-800"
                          : featured
                            ? "bg-rose-400/30 text-white"
                            : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {device.admin_policy.acl_status === "WHITELISTED"
                      ? "WL"
                      : device.admin_policy.acl_status === "QUARANTINED"
                        ? "QUAR"
                        : "BLK"}
                  </span>
                )}
              {device.admin_policy?.download_limit_kbps && (
                <span
                  className={`text-[10px] font-typewriter px-2 py-0.5 rounded-full font-medium shrink-0 ${
                    featured ? "bg-white/20 text-white" : "bg-blue-50 text-blue-700"
                  }`}
                  title={`Bandwidth cap: ${device.admin_policy.download_limit_kbps}k down / ${device.admin_policy.upload_limit_kbps || 0}k up`}
                >
                  {(device.admin_policy.download_limit_kbps / 1000).toFixed(0)}M
                </span>
              )}
            </div>
            <div
              className={`text-xs font-typewriter mt-0.5 truncate ${featured ? "text-blue-100" : "text-slate-400"
                }`}
              title={`${device.ip_address || "--"} · ${device.mac_address || "--"}`}
            >
              {device.ip_address || "--"} · {device.mac_address || "--"}
            </div>
            <div
              className={`text-[11px] truncate ${featured ? "text-blue-200" : "text-slate-400"
                }`}
              title={`${device.vendor || "--"}${device.os_guess ? ` (${device.os_guess})` : ""}`}
            >
              {device.vendor || "--"}
              {device.os_guess ? ` (${device.os_guess})` : ""}
            </div>
          </div>
        </div>

        <div className="w-full min-[460px]:w-28 sm:w-36 shrink-0">
          <MiniWaveSparkline
            points={wavePoints}
            variant={featured ? "white" : "blue"}
            height={38}
          />
        </div>
      </div>

      <div
        className={`grid grid-cols-2 min-[400px]:grid-cols-3 gap-2 pt-3.5 sm:pt-4 mt-3 border-t text-xs ${featured ? "border-white/15" : "border-slate-100"
          }`}
      >
        <div className="min-w-0">
          <div
            className={`text-[11px] font-heading font-medium ${featured ? "text-blue-200" : "text-slate-400"
              }`}
          >
            Status
          </div>
          <div className="font-medium flex items-center gap-1.5 mt-0.5">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${device.is_online ? "bg-emerald-400" : "bg-rose-400"
                }`}
            />
            <span className={`truncate ${featured ? "text-white" : "text-slate-800"}`}>
              {device.is_online ? "Online" : "Offline"}
            </span>
          </div>
        </div>

        <div className="min-w-0">
          <div
            className={`text-[11px] font-heading font-medium ${featured ? "text-blue-200" : "text-slate-400"
              }`}
          >
            Activity / RTT
          </div>
          <div
            className={`font-medium font-typewriter mt-0.5 truncate tabular-nums ${featured ? "text-white" : "text-slate-800"
              }`}
          >
            {device.last_rtt_ms != null ? `${device.last_rtt_ms} ms` : "--"}{" "}
            {device.discovery_method && (
              <span
                className={`text-[10px] font-sans ${featured ? "text-blue-100" : "text-slate-400"
                  }`}
              >
                ({device.discovery_method})
              </span>
            )}
          </div>
        </div>

        <div className="min-w-0 col-span-2 min-[400px]:col-span-1">
          <div
            className={`text-[11px] font-heading font-medium ${featured ? "text-blue-200" : "text-slate-400"
              }`}
          >
            Open Ports
          </div>
          <div
            className={`font-medium font-typewriter mt-0.5 truncate ${featured ? "text-white" : "text-slate-800"
              }`}
          >
            {device.open_ports_summary || "--"}
          </div>
        </div>
      </div>

      <div
        className="flex flex-wrap items-center justify-start sm:justify-end gap-1.5 pt-3 mt-3 border-t border-dashed border-slate-200/40"
        onClick={(e) => e.stopPropagation()}
      >
        <Link
          href={`/connectivity?target=${encodeURIComponent(device.ip_address)}&autostart=ping`}
          className={`np-press px-3.5 py-1.5 sm:py-1 rounded-full text-[11px] font-medium ${featured
            ? "bg-white text-blue-700 hover:bg-blue-50"
            : "bg-blue-50 text-blue-600 hover:bg-blue-100"
            }`}
        >
          Ping
        </Link>
        <Link
          href={`/connectivity?target=${encodeURIComponent(device.ip_address)}&tab=ports&autostart=scan`}
          className={`np-press px-3.5 py-1.5 sm:py-1 rounded-full text-[11px] font-medium ${featured
            ? "bg-white/20 text-white hover:bg-white/30"
            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
        >
          Ports
        </Link>
        <Link
          href={`/packets?filter=${encodeURIComponent(`host ${device.ip_address}`)}`}
          className={`np-press px-3.5 py-1.5 sm:py-1 rounded-full text-[11px] font-medium ${featured
            ? "bg-white/20 text-white hover:bg-white/30"
            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
        >
          Sniff
        </Link>
      </div>
    </motion.div>
  );
}
