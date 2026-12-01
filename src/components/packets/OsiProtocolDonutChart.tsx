"use client";

import { AnimatedNumber, EASE_OUT_EXPO } from "@/components/ui/MotionPrimitives";
import { motion } from "motion/react";
import React, { useState } from "react";

export function OsiProtocolDonutChart({
  protocolCounts,
  title = "OSI Protocol Distribution",
}: {
  protocolCounts?: Record<string, number>;
  title?: string;
}) {
  const [hoveredName, setHoveredName] = useState<string | null>(null);

  const hasData =
    protocolCounts &&
    Object.keys(protocolCounts).length > 0 &&
    Object.values(protocolCounts).some((v) => v > 0);

  if (!hasData) {
    return (
      <div className="w-full flex flex-col items-center justify-center p-8 text-center bg-[#FAFBFD] rounded-2xl border border-slate-200/80 space-y-1.5">
        <span className="text-xs font-heading font-medium text-slate-700">
          {title}
        </span>
        <span className="text-xs font-typewriter text-slate-400">
          -- No packet capture data recorded yet --
        </span>
      </div>
    );
  }

  const raw = protocolCounts;

  const colorMap: Record<string, string> = {
    TCP: "#1E6BFF",
    UDP: "#38BDF8",
    ICMP: "#10B981",
    ARP: "#6366F1",
    HTTP: "#0EA5E9",
    DNS: "#F59E0B",
    HTTPS: "#2563EB",
  };

  const entries = Object.entries(raw).map(([name, count]) => ({
    name,
    count,
    color: colorMap[name.toUpperCase()] || "#64748B",
  }));

  const total = entries.reduce((acc, e) => acc + e.count, 0) || 1;

  const size = 180;
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let accumulated = 0;
  const slices = entries.map((e) => {
    const fraction = e.count / total;
    const strokeDasharray = `${fraction * circumference} ${circumference}`;
    const strokeDashoffset = -accumulated * circumference;
    accumulated += fraction;
    return {
      ...e,
      fraction,
      percentage: Math.round(fraction * 100),
      strokeDasharray,
      strokeDashoffset,
    };
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, ease: EASE_OUT_EXPO }}
      className="w-full space-y-3"
    >
      {title && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-800 font-heading font-semibold text-sm">{title}</span>
          <span className="text-blue-600 font-typewriter font-medium text-xs tabular-nums">
            {total} Total Frames
          </span>
        </div>
      )}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-5 py-2">
        <div className="relative w-[144px] h-[144px] shrink-0">
          <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#EFF4FB"
              strokeWidth={strokeWidth}
            />
            {slices.map((slice, idx) => {
              const isDimmed = hoveredName !== null && hoveredName !== slice.name;
              return (
                <motion.circle
                  key={slice.name}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth={hoveredName === slice.name ? strokeWidth + 3 : strokeWidth}
                  strokeDasharray={slice.strokeDasharray}
                  strokeLinecap="round"
                  initial={{ strokeDashoffset: circumference, opacity: 0 }}
                  animate={{
                    strokeDashoffset: slice.strokeDashoffset,
                    opacity: isDimmed ? 0.35 : 1,
                  }}
                  transition={{
                    duration: 0.65,
                    delay: idx * 0.06,
                    ease: EASE_OUT_EXPO,
                  }}
                  onMouseEnter={() => setHoveredName(slice.name)}
                  onMouseLeave={() => setHoveredName(null)}
                  className="cursor-pointer transition-[stroke-width] duration-200"
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center font-typewriter pointer-events-none">
            <AnimatedNumber
              value={total}
              className="text-2xl font-semibold text-slate-900 tabular-nums"
            />
            <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
              Packets
            </span>
          </div>
        </div>

        <div className="w-full sm:flex-1 space-y-1.5 text-xs">
          {slices.map((s, idx) => (
            <motion.div
              key={s.name}
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: idx * 0.04, ease: EASE_OUT_EXPO }}
              onMouseEnter={() => setHoveredName(s.name)}
              onMouseLeave={() => setHoveredName(null)}
              className={`flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl transition-colors duration-200 cursor-default ${
                hoveredName === s.name ? "bg-slate-100/90" : "hover:bg-slate-50"
              }`}
            >
              <span className="flex items-center gap-2 truncate font-heading font-medium text-slate-700">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <span>{s.name}</span>
              </span>
              <span className="font-typewriter text-slate-500 tabular-nums">
                <strong className="text-slate-900 font-medium">{s.count}</strong> ({s.percentage}%)
              </span>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
