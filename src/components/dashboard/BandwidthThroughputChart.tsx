"use client";

import { EASE_OUT_EXPO } from "@/components/ui/MotionPrimitives";
import type { TelemetryPoint } from "@/types/netpulse";
import { motion } from "motion/react";
import React from "react";

export function BandwidthThroughputChart({ data }: { data: TelemetryPoint[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="w-full flex items-center justify-center h-52 bg-[#FAFBFD] rounded-2xl border border-slate-200/80 text-xs font-typewriter text-slate-400">
        -- No bandwidth throughput recorded yet --
      </div>
    );
  }

  const pts = data.slice(-7);
  const maxTotal = Math.max(1, ...pts.map((p) => p.rx_kbps + p.tx_kbps));

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: EASE_OUT_EXPO }}
      className="w-full select-none"
    >
      <div className="flex items-center justify-between text-xs mb-3">
        <span className="inline-flex items-center gap-1.5 font-semibold text-blue-600">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> Downlink RX (kbps)
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-400">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-200 border border-slate-300" /> Total RX + TX (kbps)
        </span>
      </div>

      <div className="grid grid-cols-7 gap-2.5 sm:gap-3.5 items-end h-52 pt-2 pb-1 px-2 bg-[#FAFBFD] rounded-2xl border border-slate-200/80">
        {pts.map((pt, idx) => {
          const totalKbps = pt.rx_kbps + pt.tx_kbps;
          const totalPct =
            totalKbps > 0 ? Math.min(100, Math.max(6, (totalKbps / maxTotal) * 100)) : 0;
          const rxSharePct =
            totalKbps > 0 ? Math.min(100, Math.max(0, (pt.rx_kbps / totalKbps) * 100)) : 0;
          const label = pt.time;

          return (
            <div
              key={`${pt.time}-${idx}`}
              className="flex flex-col items-center h-full justify-end group"
            >
              <div className="relative w-full max-w-[38px] flex-1 flex items-end justify-center">
                <motion.div
                  initial={{ height: "0%", opacity: 0.5 }}
                  animate={{ height: `${totalPct}%`, opacity: 1 }}
                  transition={{
                    duration: 0.52,
                    delay: idx * 0.035,
                    ease: EASE_OUT_EXPO,
                  }}
                  className="w-full rounded-full hyper-hatched-pill relative overflow-hidden flex items-end"
                  title={`RX: ${pt.rx_kbps} kbps | TX: ${pt.tx_kbps} kbps`}
                >
                  <motion.div
                    initial={{ height: "0%" }}
                    animate={{ height: `${rxSharePct}%` }}
                    transition={{
                      duration: 0.58,
                      delay: idx * 0.035 + 0.06,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="w-full rounded-full hyper-hero-gradient group-hover:brightness-110 transition-[filter] duration-200"
                  />
                </motion.div>
              </div>
              <span className="text-[11px] font-semibold text-slate-400 group-hover:text-blue-600 mt-2 transition-colors duration-200">
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
