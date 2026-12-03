"use client";

import { EASE_OUT_EXPO, SPRING_SNAPPY } from "@/components/ui/MotionPrimitives";
import type { UiMode } from "@/store/useNetPulseStore";
import type { ConnectionStateMode, StatusNotice } from "@/types/netpulse";
import { AnimatePresence, motion } from "motion/react";
import React from "react";

const bannerVariants = {
  initial: { opacity: 0, y: -10, scale: 0.985 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -8, scale: 0.985 },
};

export function ConnectionEdgeCaseBanner({
  uiMode = "admin",
  connectionState,
  activeInterfaceName,
  localIp,
  subnetCidr,
  statusNotice,
  onRetryConnection,
  onDismissNotice,
}: {
  uiMode?: UiMode;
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
  const isSimple = uiMode === "simple";
  const showNetworkOffline = connectionState === "NETWORK_OFFLINE";
  const showBackendOffline = connectionState === "BACKEND_OFFLINE";
  const showLanOnly = connectionState === "LAN_ONLY";
  const hasEdgeCase = Boolean(
    statusNotice || showNetworkOffline || showBackendOffline || showLanOnly
  );

  return (
    <AnimatePresence initial={false}>
      {hasEdgeCase && (
        <motion.div
          key="banner-stack"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
          className="space-y-3 overflow-hidden"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {statusNotice && (
              <motion.div
                key={`notice-${statusNotice.id}`}
                variants={bannerVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                className={`rounded-2xl px-4 py-3 border flex items-center justify-between gap-3 ${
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
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING_SNAPPY}
                  onClick={onDismissNotice}
                  className="text-xs font-bold px-2 py-1 rounded-lg hover:bg-black/5 cursor-pointer shrink-0 transition-colors"
                >
                  Dismiss
                </motion.button>
              </motion.div>
            )}

            {showNetworkOffline && (
              <motion.div
                key="conn-network-offline"
                variants={bannerVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                className="rounded-3xl bg-rose-50/90 border border-rose-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-2xl bg-rose-500 text-white flex items-center justify-center font-heading font-medium text-xs shrink-0">
                    LAN
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-heading font-semibold text-rose-700">
                        {isSimple ? "No Internet Connection" : "Network Adapter Disconnected"}
                      </span>
                      {!isSimple && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-typewriter font-medium bg-rose-200/80 text-rose-800">
                          OFFLINE
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-rose-800/90 mt-0.5">
                      {isSimple
                        ? "Your device appears offline. Check that Wi-Fi is turned on or your cable is connected."
                        : "Device reports no active link. Local loopback diagnostic tools remain available."}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onRetryConnection}
                    className="np-press px-3.5 py-2 rounded-full bg-white hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-medium cursor-pointer"
                  >
                    {isSimple ? "Try Again" : "Re-Check Link"}
                  </button>
                </div>
              </motion.div>
            )}

            {showBackendOffline && (
              <motion.div
                key="conn-backend-offline"
                variants={bannerVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                className="rounded-3xl bg-amber-50/95 border border-amber-200/90 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-heading font-medium text-xs shrink-0">
                    API
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-heading font-semibold text-amber-900">
                        {isSimple ? "Network Checkup Service Paused" : "Backend Standby Mode"}
                      </span>
                      {!isSimple && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-typewriter font-medium bg-amber-200/80 text-amber-900">
                          PORT 8000
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-amber-800 mt-0.5">
                      {isSimple
                        ? "Live Wi-Fi checkups are currently paused. Start the local NetPulse service and click Reconnect."
                        : `FastAPI backend on port 8000 is not reachable. Running on host network interface (${activeInterfaceName} · ${localIp}).`}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onRetryConnection}
                    className="np-press px-4 py-2 rounded-full bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-medium cursor-pointer"
                  >
                    {isSimple ? "Reconnect" : "Connect to API"}
                  </button>
                </div>
              </motion.div>
            )}

            {showLanOnly && (
              <motion.div
                key="conn-lan-only"
                variants={bannerVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                className="rounded-3xl bg-blue-50/90 border border-blue-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 text-xs text-blue-900">
                  <span className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-heading font-medium text-xs shrink-0">
                    LAN
                  </span>
                  <div>
                    {isSimple ? (
                      <>
                        <span className="font-heading font-semibold">
                          Wi-Fi Connected, No Internet:
                        </span>{" "}
                        <span className="text-blue-800/90">
                          Your local devices are reachable, but the internet is currently unavailable.
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="font-heading font-semibold">
                          LAN Connected ({activeInterfaceName} · {localIp}) — Upstream WAN Offline:
                        </span>{" "}
                        <span className="text-blue-800/90">
                          Subnet enumeration ({subnetCidr}) is active. Upstream WAN route is currently air-gapped.
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onRetryConnection}
                  className="np-press px-3 py-1.5 rounded-full bg-white text-blue-700 border border-blue-200 text-xs font-medium shrink-0 cursor-pointer"
                >
                  {isSimple ? "Check Again" : "Verify Route"}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
