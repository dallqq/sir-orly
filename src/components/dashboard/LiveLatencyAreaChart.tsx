"use client";

import { EASE_OUT_EXPO, SPRING_SNAPPY } from "@/components/ui/MotionPrimitives";
import type { TelemetryPoint } from "@/types/netpulse";
import { motion } from "motion/react";
import React, { useState } from "react";

export function LiveLatencyAreaChart({ data }: { data: TelemetryPoint[] }) {
  const pts = (data || []).slice(-7);

  const [activeIndex, setActiveIndex] = useState<number>(
    Math.min(3, Math.max(0, pts.length - 1))
  );

  if (!data || data.length === 0) {
    return (
      <div className="w-full flex items-center justify-center h-56 bg-[#FAFBFD] rounded-2xl border border-slate-200/80 text-xs font-typewriter text-slate-400">
        -- No latency telemetry stream recorded yet --
      </div>
    );
  }

  const safeActiveIdx = Math.min(activeIndex, pts.length - 1);

  const width = 640;
  const height = 225;
  const padLeft = 52;
  const padRight = 24;
  const padTop = 22;
  const padBottom = 34;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const maxVal = Math.max(
    10,
    ...pts.map((p) => Math.max(p.max_rtt_ms, p.avg_rtt_ms))
  );

  const getCoord = (idx: number, val: number) => {
    const x = padLeft + (idx / Math.max(1, pts.length - 1)) * innerW;
    const y = padTop + innerH - (Math.min(val, maxVal) / maxVal) * innerH;
    return { x, y };
  };

  const upperCoords = pts.map((p, i) =>
    getCoord(i, Math.max(p.max_rtt_ms, p.avg_rtt_ms))
  );
  const lowerCoords = pts.map((p, i) => getCoord(i, p.avg_rtt_ms));

  const upperPointsStr = upperCoords
    .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(" ");
  const lowerPointsStr = lowerCoords
    .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(" ");

  const bandPolygon = [
    ...upperCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`),
    ...[...lowerCoords].reverse().map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`),
  ].join(" ");

  const activeUpper = upperCoords[safeActiveIdx];
  const activeLower = lowerCoords[safeActiveIdx];
  const activePt = pts[safeActiveIdx];
  const midY = (activeUpper.y + activeLower.y) / 2;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, ease: EASE_OUT_EXPO }}
      className="w-full select-none"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-3">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-heading font-medium text-slate-700">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Avg RTT (ms)
          </span>
          <span className="inline-flex items-center gap-1.5 font-heading font-medium text-slate-500">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-300 border border-blue-500" /> Peak Envelope (ms)
          </span>
        </div>
        <span className="font-typewriter text-[11px] text-slate-400">
          Click any node to inspect interval · Scale: {maxVal.toFixed(0)} ms
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-56 bg-[#FAFBFD] rounded-2xl border border-slate-200/80"
      >
        <defs>
          <pattern
            id="hyperDiagonalHatch"
            width="8"
            height="8"
            patternTransform="rotate(35 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="8"
              stroke="#93C5FD"
              strokeWidth="2.5"
              strokeOpacity="0.55"
            />
          </pattern>
        </defs>

        {[0, 0.33, 0.66, 1].map((step) => {
          const y = padTop + step * innerH;
          const val = ((1 - step) * maxVal).toFixed(1);
          return (
            <g key={step}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#EEF2F6"
                strokeWidth="1"
              />
              <text
                x={12}
                y={y + 4}
                fill="#94A3B8"
                fontSize="10.5"
                fontWeight="500"
                fontFamily="var(--font-typewriter)"
              >
                {val} ms
              </text>
            </g>
          );
        })}

        <motion.polygon
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
          points={bandPolygon}
          fill="url(#hyperDiagonalHatch)"
        />

        <motion.polyline
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
          fill="none"
          stroke="#93C5FD"
          strokeWidth="2"
          points={upperPointsStr}
          strokeLinejoin="round"
        />
        <motion.polyline
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
          fill="none"
          stroke="#1E6BFF"
          strokeWidth="2.5"
          points={lowerPointsStr}
          strokeLinejoin="round"
        />

        {activeUpper && activeLower && (
          <motion.g
            key={`marker-${safeActiveIdx}`}
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={SPRING_SNAPPY}
          >
            <line
              x1={activeUpper.x}
              y1={activeUpper.y}
              x2={activeLower.x}
              y2={activeLower.y}
              stroke="#1E6BFF"
              strokeWidth="2"
            />
            <rect
              x={activeUpper.x - 28}
              y={midY - 12}
              width="56"
              height="24"
              rx="12"
              fill="#1E6BFF"
            />
            <text
              x={activeUpper.x}
              y={midY + 4}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="10.5"
              fontWeight="500"
              fontFamily="var(--font-typewriter)"
            >
              {activePt.avg_rtt_ms}ms
            </text>
          </motion.g>
        )}

        {pts.map((pt, idx) => {
          const u = upperCoords[idx];
          const l = lowerCoords[idx];
          const isSelected = idx === safeActiveIdx;
          return (
            <g
              key={`${pt.time}-${idx}`}
              onClick={() => setActiveIndex(idx)}
              className="cursor-pointer group"
            >
              <circle
                cx={u.x}
                cy={u.y}
                r={isSelected ? "5.2" : "4"}
                fill={isSelected ? "#1E6BFF" : "#FFFFFF"}
                stroke="#60A5FA"
                strokeWidth="2"
                className="transition-all duration-200 ease-out"
              />
              <circle
                cx={l.x}
                cy={l.y}
                r={isSelected ? "5.8" : "4"}
                fill={isSelected ? "#1E6BFF" : "#FFFFFF"}
                stroke="#1E6BFF"
                strokeWidth="2.2"
                className="transition-all duration-200 ease-out"
              />
              <text
                x={l.x}
                y={height - 10}
                textAnchor="middle"
                fill={isSelected ? "#1E6BFF" : "#94A3B8"}
                fontSize="11"
                fontWeight={isSelected ? "700" : "600"}
                className="transition-colors duration-200"
              >
                {pt.time}
              </text>
            </g>
          );
        })}
      </svg>
    </motion.div>
  );
}
