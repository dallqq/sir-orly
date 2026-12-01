"use client";

import type { HostQoSStats } from "@/types/netpulse";
import React from "react";

export function HostLatencyBarChart({ stats }: { stats: HostQoSStats[] }) {
  if (stats.length === 0) {
    return (
      <div className="p-6 text-center text-xs text-slate-400 font-typewriter">
        Run a Ping Test or Subnet Scan to compare per-host latency bars.
      </div>
    );
  }
  const maxRtt = Math.max(
    25,
    ...stats.map((s) => s.max_latency_ms || s.avg_latency_ms || 1)
  );

  return (
    <div className="space-y-3">
      {stats.slice(0, 8).map((s) => {
        const avgPct = Math.min(100, Math.max(6, (s.avg_latency_ms / maxRtt) * 100));
        const maxPct = Math.min(
          100,
          Math.max(avgPct, (s.max_latency_ms / maxRtt) * 100)
        );
        const isLoss = s.packet_loss_pct >= 100;
        const barColor = isLoss
          ? "bg-rose-500"
          : s.avg_latency_ms > 80
          ? "bg-amber-500"
          : "hyper-hero-gradient";

        return (
          <div key={s.ip_address} className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <span className="font-heading font-medium text-slate-800 truncate">
                {s.hostname}{" "}
                <span className="text-slate-400 font-typewriter font-normal">
                  ({s.ip_address})
                </span>
              </span>
              <span className="font-typewriter text-[11px] font-medium text-blue-600 shrink-0">
                {isLoss
                  ? "100% Loss"
                  : `${s.avg_latency_ms}ms avg · ${s.max_latency_ms}ms peak`}
              </span>
            </div>
            <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden relative border border-slate-200/70">
              <div
                className="h-full bg-blue-200/60 absolute left-0 top-0 rounded-full transition-all duration-300"
                style={{ width: `${maxPct}%` }}
              />
              <div
                className={`h-full ${barColor} relative rounded-full transition-all duration-500`}
                style={{ width: `${isLoss ? 100 : avgPct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
