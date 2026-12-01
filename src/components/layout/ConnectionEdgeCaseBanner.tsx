"use client";

import type { ConnectionStateMode, StatusNotice } from "@/types/netpulse";
import React from "react";

export function ConnectionEdgeCaseBanner({
  connectionState,
  activeInterfaceName,
  localIp,
  subnetCidr,
  statusNotice,
  onRetryConnection,
  onDismissNotice,
}: {
  connectionState: ConnectionStateMode;
  apiOnline?: boolean;
  wsConnected?: boolean;
  internetReachable?: boolean;
  activeInterfaceName: string;
  localIp: string;
  subnetCidr: string;
  statusNotice: StatusNotice | null;
  onRetryConnection: () => void;
  onDismissNotice: () => void;
}) {
  const hasEdgeCase = Boolean(
    statusNotice ||
      connectionState === "NETWORK_OFFLINE" ||
      connectionState === "BACKEND_OFFLINE" ||
      connectionState === "LAN_ONLY"
  );

  if (!hasEdgeCase) {
    return null;
  }

  return (
    <div className="space-y-3">
      {statusNotice && (
        <div
          className={`rounded-2xl px-4 py-3 border flex items-center justify-between gap-3 transition-all duration-200 ${
            statusNotice.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : statusNotice.type === "warning"
              ? "bg-amber-50 border-amber-200 text-amber-900"
              : statusNotice.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-900"
              : "bg-blue-50 border-blue-200 text-blue-900"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0 text-xs">
            <span className="w-2 h-2 rounded-full bg-current shrink-0" />
            <div className="min-w-0">
              <span className="font-bold">{statusNotice.title}: </span>
              <span className="opacity-90">{statusNotice.message}</span>
              <span className="ml-2 font-mono text-[10px] opacity-65">
                [{statusNotice.timestamp}]
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissNotice}
            className="text-xs font-bold px-2 py-1 rounded-lg hover:bg-black/5 cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {connectionState === "NETWORK_OFFLINE" && (
        <div className="rounded-3xl bg-rose-50/90 border border-rose-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-2xl bg-rose-500 text-white flex items-center justify-center font-heading font-medium text-xs shrink-0">
              LAN
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-heading font-semibold uppercase tracking-wider text-rose-700">
                  Network Adapter Disconnected
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-typewriter font-medium bg-rose-200/80 text-rose-800">
                  OFFLINE
                </span>
              </div>
              <p className="text-xs text-rose-800/90 mt-0.5">
                Device reports no active link. Local loopback diagnostic tools remain available.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRetryConnection}
              className="px-3.5 py-2 rounded-full bg-white hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-medium transition cursor-pointer"
            >
              Re-Check Link
            </button>
          </div>
        </div>
      )}

      {connectionState === "BACKEND_OFFLINE" && (
        <div className="rounded-3xl bg-amber-50/95 border border-amber-200/90 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-heading font-medium text-xs shrink-0">
              API
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-heading font-semibold uppercase tracking-wider text-amber-900">
                  Backend Standby Mode
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-typewriter font-medium bg-amber-200/80 text-amber-900">
                  PORT 8000
                </span>
              </div>
              <p className="text-xs text-amber-800 mt-0.5">
                FastAPI backend on port 8000 is not reachable. Running on host network interface ({activeInterfaceName} · {localIp}).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRetryConnection}
              className="px-4 py-2 rounded-full bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-medium transition cursor-pointer"
            >
              Connect to API
            </button>
          </div>
        </div>
      )}

      {connectionState === "LAN_ONLY" && (
        <div className="rounded-3xl bg-blue-50/90 border border-blue-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-blue-900">
            <span className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-heading font-medium text-xs shrink-0">
              LAN
            </span>
            <div>
              <span className="font-heading font-semibold">
                LAN Connected ({activeInterfaceName} · {localIp}) — Upstream WAN Offline:
              </span>{" "}
              <span className="text-blue-800/90">
                Subnet enumeration ({subnetCidr}) is active. Upstream WAN route is currently air-gapped.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetryConnection}
            className="px-3 py-1.5 rounded-full bg-white text-blue-700 border border-blue-200 text-xs font-medium shrink-0 cursor-pointer"
          >
            Verify Route
          </button>
        </div>
      )}
    </div>
  );
}
