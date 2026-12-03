"use client";

import { EASE_OUT_EXPO } from "@/components/ui/MotionPrimitives";
import { SignalStrengthBars } from "@/components/ui/SignalIndicators";
import type {
  DiagnosticReportMeta,
  DiscoveredDevice,
  HostQoSStats,
  PortScanResult,
  SecurityAlert,
} from "@/types/netpulse";
import { motion } from "motion/react";
import Image from "next/image";
import React from "react";

export interface ReportPayload {
  generated_at_readable?: string;
  performance_summary?: {
    total_devices: number;
    online_devices: number;
    offline_devices: number;
    avg_subnet_latency_ms: number;
    max_subnet_latency_ms: number;
    overall_packet_loss_pct: number;
    health_score: number;
    security_grade: string;
    summary_text: string;
  };
  devices_detected?: DiscoveredDevice[];
  ping_results?: HostQoSStats[];
  open_ports?: PortScanResult[];
  security_recommendations?: SecurityAlert[];
}

export function ReportDocumentPreview({
  report,
  payload,
}: {
  report: DiagnosticReportMeta;
  payload: ReportPayload | null;
}) {
  const detectedDevices = payload?.devices_detected || [];
  const pingResults = payload?.ping_results || [];
  const openPorts = payload?.open_ports || [];
  const secRecs = payload?.security_recommendations || [];

  return (
    <motion.div
      key={`report-doc-${report.id}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
      className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-8 space-y-8 shadow-xs"
    >
      {/* 1. Date and Time & Interface Metadata */}
      <div className="border-b border-slate-100 pb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Image
              src="/logo.svg"
              alt="NetPulse Logo"
              width={38}
              height={20}
              className="h-5 w-[38px] object-contain shrink-0"
            />
            <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-typewriter font-semibold">
              OFFICIAL DIAGNOSTIC REPORT #{report.id}
            </span>
            <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-typewriter font-medium">
              {report.subnet_cidr || "--"}
            </span>
          </div>
          <h2 className="text-lg sm:text-2xl font-heading font-semibold text-slate-900 tracking-tight break-words">
            {report.title}
          </h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-typewriter text-slate-500">
            <span>
              Timestamp:{" "}
              <strong className="text-slate-700 font-medium">
                {payload?.generated_at_readable ||
                  new Date(report.created_at).toUTCString()}
              </strong>
            </span>
            <span className="hidden sm:inline">·</span>
            <span>
              NIC:{" "}
              <strong className="text-slate-700 font-medium">
                {report.interface_name || "--"}
              </strong>
            </span>
            <span className="hidden sm:inline">·</span>
            <span>
              IP:{" "}
              <strong className="text-blue-600 font-medium">
                {report.local_ip || "--"}
              </strong>
            </span>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-3 rounded-2xl bg-emerald-50 font-typewriter text-left md:text-right w-full md:w-auto shrink-0">
          <div className="text-[10px] font-semibold text-emerald-700 uppercase tracking-wider">
            Health &amp; Security Grade
          </div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-800 mt-0.5">
            {report.health_score != null ? `${report.health_score}/100` : "--"}
            <span className="text-sm font-medium text-emerald-600 ml-1.5">
              (Grade {report.security_grade || "--"})
            </span>
          </div>
        </div>
      </div>

      {/* 2. Network Performance Summary */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-typewriter font-semibold bg-blue-50 text-blue-700 uppercase tracking-wider">
            Section 1
          </span>
          <h3 className="text-sm font-heading font-semibold text-slate-900">
            Executive Network Performance Summary
          </h3>
        </div>

        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-100">
          {report.summary_text || "No executive summary available."}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5 text-xs">
          <div className="p-3.5 sm:p-4.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5 min-w-0">
            <div className="text-slate-400 font-heading font-medium text-[10px] sm:text-[11px] uppercase tracking-wider truncate">
              DEVICES DETECTED
            </div>
            <div className="text-lg sm:text-2xl font-semibold text-slate-900 font-typewriter tracking-tight">
              {report.online_devices ?? 0}/{report.total_devices ?? 0}
              <span className="text-[11px] sm:text-xs font-medium text-slate-400 font-sans ml-1">
                Online
              </span>
            </div>
          </div>

          <div className="p-3.5 sm:p-4.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5 min-w-0">
            <div className="text-slate-400 font-heading font-medium text-[10px] sm:text-[11px] uppercase tracking-wider truncate">
              AVERAGE LATENCY
            </div>
            <div className="text-lg sm:text-2xl font-semibold text-emerald-600 font-typewriter tracking-tight">
              {report.avg_subnet_latency_ms != null
                ? `${report.avg_subnet_latency_ms}`
                : "--"}
              <span className="text-[11px] sm:text-xs font-medium text-slate-400 font-sans ml-1">
                ms
              </span>
            </div>
          </div>

          <div className="p-3.5 sm:p-4.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5 min-w-0">
            <div className="text-slate-400 font-heading font-medium text-[10px] sm:text-[11px] uppercase tracking-wider truncate">
              MAXIMUM LATENCY
            </div>
            <div className="text-lg sm:text-2xl font-semibold text-amber-600 font-typewriter tracking-tight">
              {report.max_subnet_latency_ms != null
                ? `${report.max_subnet_latency_ms}`
                : "--"}
              <span className="text-[11px] sm:text-xs font-medium text-slate-400 font-sans ml-1">
                ms
              </span>
            </div>
          </div>

          <div className="p-3.5 sm:p-4.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5 min-w-0">
            <div className="text-slate-400 font-heading font-medium text-[10px] sm:text-[11px] uppercase tracking-wider truncate">
              PACKET LOSS
            </div>
            <div className="text-lg sm:text-2xl font-semibold text-blue-600 font-typewriter tracking-tight">
              {report.overall_packet_loss_pct != null
                ? `${report.overall_packet_loss_pct}%`
                : "--"}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Devices Detected Table */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-typewriter font-semibold bg-blue-50 text-blue-700 uppercase tracking-wider shrink-0">
              Section 2
            </span>
            <h3 className="text-sm font-heading font-semibold text-slate-900">
              Devices Detected
            </h3>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-typewriter font-medium bg-slate-100 text-slate-600">
            {detectedDevices.length} Hosts Discovered
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200/80 overflow-hidden bg-white shadow-2xs">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full min-w-[640px] text-left border-collapse text-xs font-typewriter">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-100 text-slate-500 font-heading font-semibold uppercase text-[11px] tracking-wider">
                  <th className="py-3 px-3.5">IP Address</th>
                  <th className="py-3 px-3.5">Hostname</th>
                  <th className="py-3 px-3.5">MAC Address</th>
                  <th className="py-3 px-3.5">Vendor (OUI)</th>
                  <th className="py-3 px-3.5">Discovery Method</th>
                  <th className="py-3 px-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {detectedDevices.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400 font-sans">
                      No devices recorded in this report.
                    </td>
                  </tr>
                ) : (
                  detectedDevices.map((d) => (
                    <tr key={d.ip_address} className="hover:bg-blue-50/20 transition-colors">
                      <td className="py-3 px-3.5 text-blue-600 font-semibold">
                        {d.ip_address || "--"}
                      </td>
                      <td className="py-3 px-3.5 text-slate-900 font-heading font-medium">
                        {d.hostname || "--"}
                      </td>
                      <td className="py-3 px-3.5 text-slate-600 font-mono text-[11px]">
                        {d.mac_address || "--"}
                      </td>
                      <td className="py-3 px-3.5 text-slate-700 font-heading font-medium">
                        {d.vendor || "--"}
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-typewriter font-medium bg-slate-100 text-slate-700">
                          {d.discovery_method || "--"}
                        </span>
                      </td>
                      <td className="py-3 px-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-typewriter font-semibold ${
                            d.is_online
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              d.is_online ? "bg-emerald-500" : "bg-rose-500"
                            }`}
                          />
                          {d.is_online ? "ONLINE" : "OFFLINE"}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 4. Ping Results & Network Statistics Table */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-typewriter font-semibold bg-blue-50 text-blue-700 uppercase tracking-wider shrink-0">
              Section 3
            </span>
            <h3 className="text-sm font-heading font-semibold text-slate-900">
              Ping Results &amp; Network QoS Statistics
            </h3>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-typewriter font-medium bg-slate-100 text-slate-600">
            {pingResults.length} Hosts Monitored
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200/80 overflow-hidden bg-white shadow-2xs">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full min-w-[680px] text-left border-collapse text-xs font-typewriter">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-100 text-slate-500 font-heading font-semibold uppercase text-[11px] tracking-wider">
                  <th className="py-3 px-3.5">Hostname</th>
                  <th className="py-3 px-3.5">IP Address</th>
                  <th className="py-3 px-3.5">Min Latency</th>
                  <th className="py-3 px-3.5">Avg Latency</th>
                  <th className="py-3 px-3.5">Max Latency</th>
                  <th className="py-3 px-3.5">Jitter</th>
                  <th className="py-3 px-3.5">Packet Loss</th>
                  <th className="py-3 px-3.5">Signal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pingResults.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400 font-sans">
                      No QoS telemetry recorded in this report.
                    </td>
                  </tr>
                ) : (
                  pingResults.map((p) => (
                    <tr key={p.ip_address} className="hover:bg-blue-50/20 transition-colors">
                      <td className="py-3 px-3.5 text-slate-900 font-heading font-medium">
                        {p.hostname || "--"}
                      </td>
                      <td className="py-3 px-3.5 text-blue-600 font-semibold">
                        {p.ip_address || "--"}
                      </td>
                      <td className="py-3 px-3.5 text-slate-600">
                        {p.min_latency_ms != null ? `${p.min_latency_ms} ms` : "--"}
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-typewriter font-semibold text-emerald-700 bg-emerald-50">
                          {p.avg_latency_ms != null ? `${p.avg_latency_ms} ms` : "--"}
                        </span>
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-typewriter font-semibold text-amber-700 bg-amber-50">
                          {p.max_latency_ms != null ? `${p.max_latency_ms} ms` : "--"}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-slate-700">
                        {p.jitter_ms != null ? `${p.jitter_ms} ms` : "--"}
                      </td>
                      <td className="py-3 px-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-typewriter font-semibold ${
                            p.packet_loss_pct === 0
                              ? "bg-emerald-50 text-emerald-700"
                              : p.packet_loss_pct != null && p.packet_loss_pct < 20
                              ? "bg-amber-50 text-amber-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {p.packet_loss_pct != null ? `${p.packet_loss_pct}%` : "--"}
                        </span>
                      </td>
                      <td className="py-3 px-3.5">
                        <SignalStrengthBars
                          rttMs={p.avg_latency_ms}
                          isOnline={
                            p.packet_loss_pct != null ? p.packet_loss_pct < 100 : false
                          }
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 5. Open Ports & Security Recommendations Summary */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-typewriter font-semibold bg-blue-50 text-blue-700 uppercase tracking-wider">
              Section 4
            </span>
            <h3 className="text-sm font-heading font-semibold text-slate-900">
              Open TCP/UDP Ports &amp; Security Recommendations
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-typewriter font-medium bg-blue-50 text-blue-700">
              {openPorts.length} Open Ports
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-typewriter font-medium bg-slate-100 text-slate-600">
              {secRecs.length} Advisories Logged
            </span>
          </div>
        </div>

        {/* Open TCP/UDP Ports Inventory Table */}
        <div className="rounded-2xl border border-slate-200/80 overflow-hidden bg-white shadow-2xs">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full min-w-[640px] text-left border-collapse text-xs font-typewriter">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-100 text-slate-500 font-heading font-semibold uppercase text-[11px] tracking-wider">
                  <th className="py-3 px-3.5">Host IP</th>
                  <th className="py-3 px-3.5">Port / Proto</th>
                  <th className="py-3 px-3.5">Service</th>
                  <th className="py-3 px-3.5">Banner</th>
                  <th className="py-3 px-3.5">OSI Layer</th>
                  <th className="py-3 px-3.5">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {openPorts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-400 font-sans">
                      No open TCP/UDP ports recorded in this snapshot. Run a Socket Port Scan to populate findings.
                    </td>
                  </tr>
                ) : (
                  openPorts.map((p, idx) => (
                    <tr
                      key={`${p.ip_address}-${p.port}-${p.protocol}-${idx}`}
                      className="hover:bg-blue-50/20 transition-colors"
                    >
                      <td className="py-3 px-3.5 text-blue-600 font-semibold">
                        {p.ip_address || "--"}
                      </td>
                      <td className="py-3 px-3.5 text-slate-900 font-semibold">
                        {p.port} / {p.protocol || "TCP"}
                      </td>
                      <td className="py-3 px-3.5 text-slate-800 font-heading font-medium">
                        {p.service_name || "--"}
                      </td>
                      <td className="py-3 px-3.5 text-slate-500 max-w-xs truncate" title={p.banner || ""}>
                        {p.banner || "--"}
                      </td>
                      <td className="py-3 px-3.5 text-blue-700 font-sans text-[11px]">
                        {p.osi_layer || "--"}
                      </td>
                      <td className="py-3 px-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-typewriter font-bold uppercase tracking-wider ${
                            p.risk_level === "CRITICAL"
                              ? "bg-rose-50 text-rose-700"
                              : p.risk_level === "HIGH"
                              ? "bg-amber-50 text-amber-700"
                              : p.risk_level === "MEDIUM"
                              ? "bg-blue-50 text-blue-700"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {p.risk_level || "LOW"}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {secRecs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-slate-100">
            No active security advisories recorded in this report.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {secRecs.map((s, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: Math.min(idx, 8) * 0.035, ease: EASE_OUT_EXPO }}
                className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-100 text-xs space-y-2.5 hover:border-slate-200 transition-colors"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-typewriter font-bold uppercase tracking-wider ${
                      s.severity === "CRITICAL"
                        ? "bg-rose-50 text-rose-700"
                        : s.severity === "HIGH"
                        ? "bg-amber-50 text-amber-700"
                        : s.severity === "MEDIUM"
                        ? "bg-blue-50 text-blue-700"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {s.severity || "--"}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-typewriter font-medium bg-slate-100 text-slate-600">
                    {s.category || "--"}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-typewriter font-medium text-blue-700 bg-blue-50 ml-auto">
                    Target: {s.target_ip || "--"}
                  </span>
                </div>
                <div className="font-heading font-semibold text-slate-900 text-sm">
                  {s.title || "--"}
                </div>
                <div className="text-slate-600 leading-relaxed font-sans text-xs">
                  {s.recommendation || "--"}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
