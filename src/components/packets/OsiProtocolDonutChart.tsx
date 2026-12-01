"use client";

import React from "react";

export function OsiProtocolDonutChart({
  protocolCounts,
  title = "OSI Protocol Distribution",
}: {
  protocolCounts?: Record<string, number>;
  title?: string;
}) {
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
    <div className="w-full space-y-3">
      {title && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-800 font-heading font-semibold text-sm">{title}</span>
          <span className="text-blue-600 font-typewriter font-medium text-xs">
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
            {slices.map((slice) => (
              <circle
                key={slice.name}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth={strokeWidth}
                strokeDasharray={slice.strokeDasharray}
                strokeDashoffset={slice.strokeDashoffset}
                strokeLinecap="round"
                className="transition-all duration-500"
              />
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center font-typewriter pointer-events-none">
            <span className="text-2xl font-semibold text-slate-900">{total}</span>
            <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
              Packets
            </span>
          </div>
        </div>

        <div className="w-full sm:flex-1 space-y-2 text-xs">
          {slices.map((s) => (
            <div key={s.name} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 truncate font-heading font-medium text-slate-700">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <span>{s.name}</span>
              </span>
              <span className="font-typewriter text-slate-500">
                <strong className="text-slate-900 font-medium">{s.count}</strong> ({s.percentage}%)
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
