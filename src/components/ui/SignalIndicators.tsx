"use client";

import { EASE_OUT_EXPO } from "@/components/ui/MotionPrimitives";
import { motion } from "motion/react";
import React from "react";

export function SignalStrengthBars({
  rttMs,
  isOnline = true,
}: {
  rttMs: number | null;
  isOnline?: boolean;
}) {
  if (!isOnline || rttMs === null) {
    return (
      <div className="inline-flex items-end gap-[3px] h-4" title="Offline / 100% Loss">
        {[6, 9, 12, 15].map((h, idx) => (
          <span
            key={idx}
            style={{ height: `${h}px` }}
            className={`w-[3.5px] rounded-full transition-colors duration-300 ${
              idx === 0 ? "bg-rose-500" : "bg-slate-200"
            }`}
          />
        ))}
      </div>
    );
  }

  const activeBars = rttMs < 35 ? 4 : rttMs < 65 ? 3 : rttMs < 110 ? 2 : 1;
  const colorClass =
    rttMs < 55
      ? "bg-emerald-500"
      : rttMs < 90
        ? "bg-amber-500"
        : "bg-rose-500";

  return (
    <div
      className="inline-flex items-end gap-[3px] h-4"
      title={`Signal Quality: ${rttMs} ms`}
    >
      {[6, 9, 12, 15].map((h, idx) => (
        <span
          key={idx}
          style={{ height: `${h}px` }}
          className={`w-[3.5px] rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            idx < activeBars ? colorClass : "bg-slate-200"
          }`}
        />
      ))}
    </div>
  );
}

export function PingTargetRow({
  ip,
  hostname,
  rttMs,
  isOnline = true,
  subtitle,
  selected = false,
  onSelect,
  rightActions,
  index = 0,
}: {
  ip: string;
  hostname: string;
  rttMs: number | null;
  isOnline?: boolean;
  subtitle?: string;
  selected?: boolean;
  onSelect?: () => void;
  rightActions?: React.ReactNode;
  index?: number;
}) {
  const rttColor =
    !isOnline || rttMs === null
      ? "text-rose-500"
      : rttMs < 55
        ? "text-emerald-500"
        : rttMs < 90
          ? "text-amber-500"
          : "text-rose-500";

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: Math.min(index, 8) * 0.03, ease: EASE_OUT_EXPO }}
      onClick={onSelect}
      className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 py-3.5 px-4 transition-colors duration-200 ${
        onSelect ? "cursor-pointer" : ""
      } ${selected ? "bg-blue-50/85" : "hover:bg-slate-50/95"}`}
    >
      <div className="min-w-0 flex items-center gap-3">
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          {isOnline && (
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400/40" />
          )}
          <span
            className={`relative inline-flex w-2.5 h-2.5 rounded-full transition-colors duration-300 ${
              isOnline ? "bg-emerald-500" : "bg-rose-500"
            }`}
          />
        </span>
        <div className="min-w-0">
          <div className="font-typewriter font-medium text-sm text-slate-900 truncate">
            {ip}
          </div>
          <div className="text-xs text-slate-400 truncate">
            {hostname}
            {subtitle ? ` · ${subtitle}` : ""}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 ml-auto">
        <div className="flex items-center gap-2">
          <span className={`text-xs sm:text-sm font-typewriter font-medium tabular-nums ${rttColor}`}>
            {rttMs !== null ? `${rttMs} ms` : isOnline ? "--" : "Timeout"}
          </span>
          <SignalStrengthBars rttMs={rttMs} isOnline={isOnline} />
        </div>
        {rightActions && (
          <div
            className="flex items-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            {rightActions}
          </div>
        )}
      </div>
    </motion.div>
  );
}
