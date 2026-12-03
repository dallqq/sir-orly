"use client";

import {
  EASE_OUT_EXPO,
  MotionCollapse,
  SPRING_SNAPPY,
} from "@/components/ui/MotionPrimitives";
import type { SecurityAlert } from "@/types/netpulse";
import { motion } from "motion/react";
import React from "react";
import { CATEGORY_LABEL, getSeverityBadge } from "./securityMeta";

export function SecurityAdvisoryCard({
  alert,
  isExpanded,
  isCopied,
  onToggleExpand,
  onCopyCommand,
  onQuarantineHost,
  index = 0,
}: {
  alert: SecurityAlert;
  isExpanded: boolean;
  isCopied: boolean;
  onToggleExpand: () => void;
  onCopyCommand: (command: string) => void;
  onQuarantineHost?: (ip: string) => void;
  index?: number;
}) {
  const sev = getSeverityBadge(alert.severity);
  const targetLabel =
    alert.hostname && alert.hostname !== alert.target_ip
      ? `${alert.target_ip} · ${alert.hostname}`
      : alert.target_ip || "--";

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, delay: Math.min(index, 8) * 0.04, ease: EASE_OUT_EXPO }}
      whileHover={{ y: -2, transition: SPRING_SNAPPY }}
      className="bg-white border border-slate-200/90 hover:border-slate-300 hover:shadow-md hover:shadow-slate-900/5 rounded-3xl p-4 sm:p-6 flex flex-col justify-between transition-[border-color,box-shadow] duration-200"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-heading font-semibold shrink-0 ${sev.pill}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${sev.dot}`} />
              {sev.label}
            </span>
            <span className="text-[11px] font-heading font-medium text-slate-400 truncate">
              {CATEGORY_LABEL[alert.category] || alert.category}
            </span>
          </div>

          <span
            title={targetLabel}
            className="text-xs font-typewriter text-slate-500 truncate max-w-full sm:max-w-[180px]"
          >
            {alert.target_ip || "--"}
          </span>
        </div>

        <h3 className="text-base font-heading font-semibold text-slate-900 leading-snug mt-4">
          {alert.title || "--"}
        </h3>

        {!isExpanded && (
          <p className="text-xs text-slate-500 leading-relaxed line-clamp-2 mt-2">
            {alert.recommendation || alert.description || "--"}
          </p>
        )}

        <MotionCollapse isOpen={isExpanded}>
          <div className="mt-4 pt-4 border-t border-slate-100 space-y-4 text-xs">
            {alert.hostname && alert.hostname !== alert.target_ip && (
              <div className="flex items-center justify-between text-[11px] font-typewriter text-slate-500">
                <span className="text-slate-400 font-heading">Host</span>
                <span className="text-slate-700 truncate ml-2">{alert.hostname}</span>
              </div>
            )}

            <div className="space-y-1">
              <div className="text-[11px] font-heading font-semibold text-slate-400 uppercase tracking-wider">
                Finding
              </div>
              <p className="text-slate-600 leading-relaxed">
                {alert.description || "--"}
              </p>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-heading font-semibold text-emerald-600 uppercase tracking-wider">
                Remediation
              </div>
              <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                {alert.recommendation || "--"}
              </p>
            </div>

            {alert.remediation_command && (
              <div className="space-y-1">
                <div className="text-[11px] font-heading font-semibold text-slate-400 uppercase tracking-wider">
                  Command
                </div>
                <code className="block text-[11px] font-mono text-slate-800 bg-[#F8FAFC] px-3.5 py-2.5 rounded-2xl border border-slate-200/80 break-all">
                  {alert.remediation_command}
                </code>
              </div>
            )}
          </div>
        </MotionCollapse>
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onToggleExpand}
          className="inline-flex items-center gap-1.5 text-xs font-heading font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <span>{isExpanded ? "Hide details" : "Details"}</span>
          <svg
            className={`w-3.5 h-3.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${isExpanded ? "rotate-180" : ""
              }`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {onQuarantineHost && /^\d{1,3}(\.\d{1,3}){3}$/.test(alert.target_ip || "") && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={SPRING_SNAPPY}
              onClick={() => onQuarantineHost(alert.target_ip)}
              className="px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-xs font-heading font-medium cursor-pointer transition-colors duration-200"
              title={`Quarantine ${alert.target_ip} via Admin Control`}
            >
              Quarantine
            </motion.button>
          )}
          {alert.remediation_command && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={SPRING_SNAPPY}
              onClick={() => onCopyCommand(alert.remediation_command)}
              className="px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-800 text-slate-700 hover:text-white text-xs font-heading font-medium shrink-0 cursor-pointer inline-flex items-center gap-1.5 transition-colors duration-200"
            >
              {isCopied ? (
                <>
                  <svg
                    className="w-3.5 h-3.5 text-emerald-500"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>Copied</span>
                </>
              ) : (
                <span>Copy CLI</span>
              )}
            </motion.button>
          )}
        </div>
      </div>
    </motion.article>
  );
}
