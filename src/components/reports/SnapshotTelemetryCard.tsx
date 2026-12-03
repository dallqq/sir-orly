"use client";

import { EASE_OUT_EXPO } from "@/components/ui/MotionPrimitives";
import type { DiagnosticReportMeta } from "@/types/netpulse";
import { motion } from "motion/react";
import React from "react";

export function SnapshotTelemetryCard({
  report,
}: {
  report: DiagnosticReportMeta;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, delay: 0.05, ease: EASE_OUT_EXPO }}
      className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-xl font-heading font-semibold text-slate-900">
            Snapshot Telemetry
          </h2>
          <p className="text-xs text-slate-400 font-normal mt-0.5">
            Subnet metrics at time of report compile
          </p>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-typewriter font-semibold bg-blue-50 text-blue-700 shrink-0">
          Report #{report.id}
        </span>
      </div>

      <div className="divide-y divide-slate-100 text-xs sm:text-sm flex-1 flex flex-col justify-between">
        <div className="py-2.5 flex items-center justify-between gap-2">
          <span className="text-slate-500 font-heading font-medium text-xs">
            Ping (Avg RTT)
          </span>
          <span className="px-3 py-0.5 rounded-full text-xs font-typewriter font-semibold bg-slate-100 text-slate-900 tabular-nums">
            {report.avg_subnet_latency_ms != null
              ? `${report.avg_subnet_latency_ms} ms`
              : "--"}
          </span>
        </div>
        <div className="py-2.5 flex items-center justify-between gap-2">
          <span className="text-slate-500 font-heading font-medium text-xs">
            IP Address
          </span>
          <span className="px-3 py-0.5 rounded-full text-xs font-typewriter font-semibold bg-blue-50 text-blue-700">
            {report.local_ip || "--"}
          </span>
        </div>
        <div className="py-2.5 flex items-center justify-between gap-2">
          <span className="text-slate-500 font-heading font-medium text-xs">
            Subnet CIDR
          </span>
          <span className="px-3 py-0.5 rounded-full text-xs font-typewriter font-semibold bg-blue-50 text-blue-700">
            {report.subnet_cidr || "--"}
          </span>
        </div>
        <div className="py-2.5 flex items-center justify-between gap-2">
          <span className="text-slate-500 font-heading font-medium text-xs">
            Default Gateway
          </span>
          <span className="px-3 py-0.5 rounded-full text-xs font-typewriter font-semibold bg-slate-100 text-slate-800">
            {report.gateway_ip || "--"}
          </span>
        </div>
        <div className="py-2.5 flex items-center justify-between gap-2">
          <span className="text-slate-500 font-heading font-medium text-xs">
            NIC Interface
          </span>
          <span className="px-3 py-0.5 rounded-full text-xs font-heading font-semibold bg-slate-100 text-slate-800">
            {report.interface_name || "--"}
          </span>
        </div>
        <div className="py-2.5 flex items-center justify-between gap-2">
          <span className="text-slate-500 font-heading font-medium text-xs">
            Security Posture
          </span>
          <span className="px-3 py-0.5 rounded-full text-xs font-typewriter font-semibold bg-emerald-50 text-emerald-700 tabular-nums">
            {report.health_score != null
              ? `${report.health_score}/100 (Grade ${report.security_grade})`
              : "--"}
          </span>
        </div>
      </div>
    </motion.div>
  );
}
