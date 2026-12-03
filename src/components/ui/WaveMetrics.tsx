"use client";

import { EASE_OUT_EXPO, SPRING_SNAPPY } from "@/components/ui/MotionPrimitives";
import { motion } from "motion/react";
import React, { useId } from "react";

export function MiniWaveSparkline({
  points = [],
  variant = "blue",
  height = 46,
}: {
  points?: number[];
  variant?: "white" | "blue" | "emerald" | "amber";
  height?: number;
}) {
  const uid = useId().replace(/:/g, "");
  const width = 150;
  const padX = 4;
  const padY = 6;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const safePts = points && points.length > 1 ? points : [0, 0];
  const minVal = Math.min(...safePts);
  const maxVal = Math.max(minVal + 1, ...safePts);

  const coords = safePts.map((v, i) => {
    const x = padX + (i / (safePts.length - 1)) * innerW;
    const y = padY + innerH - ((v - minVal) / (maxVal - minVal)) * innerH;
    return { x, y };
  });

  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const curr = coords[i];
    const next = coords[i + 1];
    const cpx1 = curr.x + (next.x - curr.x) * 0.45;
    const cpy1 = curr.y;
    const cpx2 = curr.x + (next.x - curr.x) * 0.55;
    const cpy2 = next.y;
    d += ` C ${cpx1.toFixed(1)} ${cpy1.toFixed(1)}, ${cpx2.toFixed(1)} ${cpy2.toFixed(1)}, ${next.x.toFixed(1)} ${next.y.toFixed(1)}`;
  }

  const areaPath = `${d} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;

  const strokeMap = {
    white: "#FFFFFF",
    blue: "#1E6BFF",
    emerald: "#10B981",
    amber: "#F59E0B",
  };
  const gradId = `waveGrad-${variant}-${uid}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full overflow-visible np-svg-fade"
      style={{ height }}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop
            offset="0%"
            stopColor={variant === "white" ? "#93C5FD" : strokeMap[variant]}
            stopOpacity={variant === "white" ? 0.35 : 0.18}
          />
          <stop
            offset="100%"
            stopColor={variant === "white" ? "#1E6BFF" : strokeMap[variant]}
            stopOpacity="0.0"
          />
        </linearGradient>
      </defs>
      <line
        x1={padX}
        y1={height * 0.68}
        x2={width - padX}
        y2={height * 0.68}
        stroke={variant === "white" ? "rgba(255,255,255,0.2)" : "#E2E8F0"}
        strokeDasharray="3 3"
        strokeWidth="1"
      />
      <path d={areaPath} fill={`url(#${gradId})`} />
      <motion.path
        d={d}
        fill="none"
        stroke={strokeMap[variant]}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0.25, opacity: 0.5 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
      />
    </svg>
  );
}

export function MetricWaveCard({
  title,
  value,
  unit,
  subtitle,
  icon,
  featured = false,
  sparkline,
  onClick,
  index = 0,
}: {
  title: string;
  value: string | number;
  unit?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  featured?: boolean;
  sparkline?: number[];
  onClick?: () => void;
  index?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.36, delay: Math.min(index, 6) * 0.045, ease: EASE_OUT_EXPO }}
      whileHover={onClick ? { y: -3, transition: SPRING_SNAPPY } : undefined}
      whileTap={onClick ? { scale: 0.98, y: 0, transition: SPRING_SNAPPY } : undefined}
      onClick={onClick}
      className={`group relative rounded-3xl p-4 sm:p-5 transition-colors duration-200 ease-out flex flex-col justify-between overflow-hidden border ${
        onClick ? "cursor-pointer hover:border-blue-400 hover:shadow-md hover:shadow-blue-500/10" : ""
      } ${
        featured
          ? "hyper-hero-gradient text-white border-blue-600 shadow-md shadow-blue-500/20"
          : "bg-white text-slate-900 border-slate-200/90 hover:border-slate-300"
      }`}
    >
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {icon && (
              <span
                className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-medium transition-transform duration-200 group-hover:scale-105 ${
                  featured
                    ? "bg-white/20 text-white"
                    : "bg-blue-50 text-blue-600 border border-blue-100"
                }`}
              >
                {icon}
              </span>
            )}
            <span
              className={`text-xs font-heading font-medium ${
                featured ? "text-blue-100" : "text-slate-500"
              }`}
            >
              {title}
            </span>
          </div>
          {subtitle && (
            <span
              className={`text-[10px] font-typewriter px-2 py-0.5 rounded-full font-medium ${
                featured
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {subtitle}
            </span>
          )}
        </div>

        <div className="flex items-baseline gap-1 pt-0.5 min-w-0">
          <span
            className={`text-xl min-[380px]:text-2xl sm:text-3xl font-semibold tracking-tight font-typewriter tabular-nums truncate ${
              featured ? "text-white" : "text-slate-900"
            }`}
          >
            {value}
          </span>
          {unit && (
            <span
              className={`text-[11px] sm:text-sm font-heading font-medium shrink-0 ${
                featured ? "text-blue-100" : "text-slate-500"
              }`}
            >
              {unit}
            </span>
          )}
        </div>
      </div>

      <div className="mt-3 pt-1">
        <MiniWaveSparkline
          points={sparkline}
          variant={featured ? "white" : "blue"}
          height={42}
        />
      </div>
    </motion.div>
  );
}
