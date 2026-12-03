"use client";

import { EASE_OUT_EXPO, SPRING_SNAPPY } from "@/components/ui/MotionPrimitives";
import { motion } from "motion/react";
import React from "react";
import { SecurityScoreRing } from "./SecurityScoreRing";
import { SEVERITY_META } from "./securityMeta";

export function PostureSummaryHero({
  securityScore,
  securityGrade,
  totalAlerts,
  severityCounts,
  selectedSeverity,
  onSelectSeverity,
}: {
  securityScore: number;
  securityGrade: string;
  totalAlerts: number;
  severityCounts: Record<string, number>;
  selectedSeverity: string | null;
  onSelectSeverity: (severity: string | null) => void;
}) {
  const postureLabel =
    securityScore <= 0
      ? { text: "Pending", cls: "bg-slate-100 text-slate-600" }
      : securityScore >= 80
        ? { text: "Healthy", cls: "bg-emerald-50 text-emerald-700" }
        : securityScore >= 60
          ? { text: "Needs Review", cls: "bg-amber-50 text-amber-700" }
          : { text: "At Risk", cls: "bg-rose-50 text-rose-700" };

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
      className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 sm:gap-8"
    >
      <div className="flex flex-col min-[420px]:flex-row items-center text-center min-[420px]:text-left gap-4 sm:gap-6">
        <SecurityScoreRing score={securityScore} />
        <div className="space-y-2 min-w-0">
          <div className="text-xs font-heading font-medium text-slate-400 uppercase tracking-wider">
            Posture Score
          </div>
          <div className="flex flex-wrap items-center justify-center min-[420px]:justify-start gap-2.5">
            <span className="text-2xl sm:text-3xl font-heading font-semibold text-slate-900 tracking-tight">
              {securityScore > 0 ? `Grade ${securityGrade}` : "Unscored"}
            </span>
            <span
              className={`px-3 py-1 rounded-full text-[11px] font-typewriter font-semibold transition-colors duration-300 ${postureLabel.cls}`}
            >
              {postureLabel.text}
            </span>
          </div>
          <div className="text-xs text-slate-400">
            {totalAlerts} {totalAlerts === 1 ? "advisory" : "advisories"} across 4 rule groups
          </div>
        </div>
      </div>

      <div className="lg:flex-1 lg:max-w-lg space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-heading font-medium text-slate-400 uppercase tracking-wider">
            Severity Mix
          </span>
          <span className="text-[11px] font-typewriter text-slate-400">
            {selectedSeverity ? "Filtered · click to reset" : "Click to filter"}
          </span>
        </div>

        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden flex gap-1">
          {totalAlerts > 0 &&
            SEVERITY_META.map((sev) => {
              const count = severityCounts[sev.id] ?? 0;
              if (count === 0) return null;
              const pct = (count / totalAlerts) * 100;
              return (
                <motion.div
                  key={sev.id}
                  initial={{ width: "0%" }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
                  className={`h-full rounded-full ${sev.bar}`}
                />
              );
            })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {SEVERITY_META.map((sev, idx) => {
            const count = severityCounts[sev.id] ?? 0;
            const hasAlerts = count > 0;
            const sharePct =
              totalAlerts > 0 && hasAlerts
                ? Math.round((count / totalAlerts) * 100)
                : 0;
            const active = selectedSeverity === sev.id;

            return (
              <motion.button
                key={sev.id}
                type="button"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.04, ease: EASE_OUT_EXPO }}
                whileHover={{ y: -2, transition: SPRING_SNAPPY }}
                whileTap={{ scale: 0.96, transition: SPRING_SNAPPY }}
                onClick={() => onSelectSeverity(active ? null : sev.id)}
                className={`rounded-2xl p-4 text-left border transition-colors duration-200 cursor-pointer flex flex-col justify-between ${
                  active
                    ? "bg-[#141B2D] border-slate-800 shadow-md shadow-slate-900/15"
                    : hasAlerts
                      ? sev.activeSurface
                      : "bg-[#F8FAFC] border-slate-100 hover:border-slate-200"
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className={`text-2xl sm:text-3xl font-typewriter font-semibold tabular-nums leading-none ${
                      active
                        ? "text-white"
                        : hasAlerts
                          ? sev.numColor
                          : "text-slate-300"
                    }`}
                  >
                    {count}
                  </span>
                  {hasAlerts && (
                    <span
                      className={`text-[10px] font-typewriter font-medium tabular-nums ${
                        active ? "text-slate-300" : sev.shareColor
                      }`}
                    >
                      {sharePct}%
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 mt-3">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      active || hasAlerts ? sev.dot : "bg-slate-200"
                    }`}
                  />
                  <span
                    className={`text-[11px] font-heading font-medium truncate ${
                      active
                        ? "text-slate-300"
                        : hasAlerts
                          ? "text-slate-700"
                          : "text-slate-400"
                    }`}
                  >
                    {sev.label}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </motion.section>
  );
}
