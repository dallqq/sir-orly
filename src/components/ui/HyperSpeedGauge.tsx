"use client";

import { useSpringNumber } from "@/components/ui/MotionPrimitives";
import React from "react";

const GAUGE_SCALE = [0, 1, 5, 10, 15, 20, 30, 40, 60, 80, 100];

function valueToGaugeFraction(val: number): number {
  const clamped = Math.max(0, Math.min(100, val));
  for (let i = 0; i < GAUGE_SCALE.length - 1; i++) {
    const start = GAUGE_SCALE[i];
    const end = GAUGE_SCALE[i + 1];
    if (clamped >= start && clamped <= end) {
      const localFrac = (clamped - start) / Math.max(0.0001, end - start);
      return (i + localFrac) / (GAUGE_SCALE.length - 1);
    }
  }
  return 1;
}

export function HyperSpeedGauge({
  value,
  label = "Mbps",
  sublabel = "Live Throughput",
  isRunning = false,
  phase = "IDLE",
}: {
  value: number;
  label?: string;
  sublabel?: string;
  isRunning?: boolean;
  phase?: string;
}) {
  // Smooth analog spring physics for needle inertia & digital readout
  const smoothValue = useSpringNumber(value, {
    stiffness: 115,
    damping: 19,
    mass: 0.85,
  });

  const size = 270;
  const cx = size / 2;
  const cy = size / 2 + 8;
  const outerR = 104;
  const innerRingR = 62;

  const startAngleDeg = -215;
  const totalSweepDeg = 250;
  const frac = valueToGaugeFraction(smoothValue);
  const currentAngleDeg = startAngleDeg + frac * totalSweepDeg;

  const polarToCartesian = (r: number, angleDeg: number) => {
    const rad = (angleDeg * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  const describeArc = (r: number, startDeg: number, endDeg: number) => {
    const start = polarToCartesian(r, startDeg);
    const end = polarToCartesian(r, endDeg);
    const largeArcFlag = endDeg - startDeg <= 180 ? "0" : "1";
    return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
  };

  const fullTrackPath = describeArc(outerR, startAngleDeg, startAngleDeg + totalSweepDeg);
  const activeEndDeg = Math.max(startAngleDeg + 4, currentAngleDeg);
  const activeArcPath = describeArc(outerR, startAngleDeg, activeEndDeg);

  const needleLen = 58;
  const needleTip = polarToCartesian(needleLen, currentAngleDeg);
  const needleBaseLeft = polarToCartesian(9, currentAngleDeg - 90);
  const needleBaseRight = polarToCartesian(9, currentAngleDeg + 90);

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      <svg
        viewBox={`0 0 ${size} ${size - 16}`}
        className="w-full max-w-[270px] h-auto overflow-visible"
      >
        <defs>
          <linearGradient id="hyperGaugeArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0B57D0" />
            <stop offset="50%" stopColor="#1E6BFF" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
          <linearGradient id="hyperNeedleGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
        </defs>

        <path
          d={fullTrackPath}
          fill="none"
          stroke="#E8F0FE"
          strokeWidth={14}
          strokeLinecap="round"
        />

        <path
          d={activeArcPath}
          fill="none"
          stroke="url(#hyperGaugeArcGrad)"
          strokeWidth={16}
          strokeLinecap="round"
        />

        {GAUGE_SCALE.map((num, idx) => {
          const tickFrac = idx / (GAUGE_SCALE.length - 1);
          const angle = startAngleDeg + tickFrac * totalSweepDeg;
          const pos = polarToCartesian(outerR - 24, angle);
          const isReached = smoothValue >= num;
          return (
            <text
              key={num}
              x={pos.x}
              y={pos.y + 4}
              textAnchor="middle"
              fontSize="11"
              fontWeight="500"
              fontFamily="var(--font-typewriter)"
              fill={isReached ? "#0F172A" : "#94A3B8"}
              className="transition-colors duration-200"
            >
              {num}
            </text>
          );
        })}

        <circle
          cx={cx}
          cy={cy}
          r={innerRingR}
          fill="#F8FAFC"
          stroke="#DCE8FD"
          strokeWidth={4}
        />
        <circle cx={cx} cy={cy} r={innerRingR - 4} fill="#FFFFFF" />

        <polygon
          points={`${needleTip.x.toFixed(1)},${needleTip.y.toFixed(1)} ${needleBaseLeft.x.toFixed(1)},${needleBaseLeft.y.toFixed(1)} ${needleBaseRight.x.toFixed(1)},${needleBaseRight.y.toFixed(1)}`}
          fill="url(#hyperNeedleGrad)"
        />

        <circle cx={cx} cy={cy} r={14} fill="url(#hyperNeedleGrad)" />
        <circle cx={cx} cy={cy} r={5} fill="#93C5FD" />
      </svg>

      <div className="-mt-3 text-center">
        <div className="inline-flex items-baseline gap-1.5">
          <span className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 font-typewriter tabular-nums">
            {Math.max(0, smoothValue).toFixed(2)}
          </span>
          <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 font-heading">
            {label}
          </span>
        </div>
        <div className="text-[11px] font-normal text-slate-500 mt-0.5 flex items-center justify-center gap-1.5">
          {isRunning && (
            <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse" />
          )}
          <span>{isRunning ? `Testing ${phase}...` : sublabel}</span>
        </div>
      </div>
    </div>
  );
}
