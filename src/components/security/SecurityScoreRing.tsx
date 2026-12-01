"use client";

import { AnimatedNumber, EASE_OUT_EXPO } from "@/components/ui/MotionPrimitives";
import { motion } from "motion/react";
import React from "react";

export function SecurityScoreRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 40;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    score <= 0
      ? "#CBD5E1"
      : score >= 80
        ? "#10B981"
        : score >= 60
          ? "#F59E0B"
          : "#EF4444";

  return (
    <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r={r} fill="none" stroke="#E2E8F0" strokeWidth="7" />
        <motion.circle
          cx="48"
          cy="48"
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: score > 0 ? offset : circumference }}
          transition={{ duration: 0.85, ease: EASE_OUT_EXPO }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {score > 0 ? (
          <AnimatedNumber
            value={score}
            className="text-2xl font-typewriter font-semibold text-slate-900 tabular-nums leading-none"
          />
        ) : (
          <span className="text-2xl font-typewriter font-semibold text-slate-900 tabular-nums leading-none">
            --
          </span>
        )}
        <span className="text-[10px] font-typewriter text-slate-400 mt-1">/ 100</span>
      </div>
    </div>
  );
}
