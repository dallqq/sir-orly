"use client";

import { BandwidthThroughputChart } from "@/components/dashboard/BandwidthThroughputChart";
import {
  ReportDocumentPreview,
  type ReportPayload,
} from "@/components/reports/ReportDocumentPreview";
import { SnapshotTelemetryCard } from "@/components/reports/SnapshotTelemetryCard";
import { SimpleReportsView } from "@/components/simple/SimpleReportsView";
import {
  EASE_OUT_EXPO,
  MotionCard,
  SPRING_SNAPPY,
} from "@/components/ui/MotionPrimitives";
import {
  ReportDocumentSkeleton,
  ReportsPageSkeleton,
} from "@/components/ui/PageSkeletons";
import { netpulseApi } from "@/lib/api";
import type { ReportPdfMode } from "@/lib/api/reports";
import { downloadFromApi, saveBlobFile } from "@/lib/download";
import {
  postStatusNotice,
  useNetPulseShallow,
} from "@/store/useNetPulseStore";
import type { DiagnosticReportMeta } from "@/types/netpulse";
import { motion } from "motion/react";
import React, { useCallback, useEffect, useState } from "react";

export default function DiagnosticReportsPage() {
  const { uiMode, apiOnline, telemetrySeries } = useNetPulseShallow((s) => ({
    uiMode: s.uiMode,
    apiOnline: s.apiOnline,
    telemetrySeries: s.telemetrySeries,
  }));

  const [reports, setReports] = useState<DiagnosticReportMeta[]>([]);
  const [activeReport, setActiveReport] = useState<DiagnosticReportMeta | null>(null);
  const [activePayload, setActivePayload] = useState<ReportPayload | null>(null);
  const [reportTitle, setReportTitle] = useState<string>(
    "NetPulse — Official Network Diagnostic & Performance Audit"
  );
  const [loadingReports, setLoadingReports] = useState<boolean>(true);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);
  const [generating, setGenerating] = useState<boolean>(false);
  const [reportMode, setReportMode] = useState<ReportPdfMode>("simple");

  const loadReportDetail = useCallback(async (id: number) => {
    setLoadingDetail(true);
    try {
      const res = await netpulseApi.getReportDetail(id);
      setActiveReport(res.report);
      setActivePayload(res.payload as ReportPayload);
    } catch {
      // keep existing
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    netpulseApi
      .getReports()
      .then((res) => {
        if (!active) return null;
        setReports(res.reports);
        if (res.reports.length > 0) {
          return netpulseApi.getReportDetail(res.reports[0].id);
        }
        return null;
      })
      .then((detail) => {
        if (!active || !detail) return;
        setActiveReport(detail.report);
        setActivePayload(detail.payload as ReportPayload);
      })
      .catch(() => { })
      .finally(() => {
        if (active) setLoadingReports(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleGenerateReport = async () => {
    setGenerating(true);
    try {
      const res = await netpulseApi.generateReport(reportTitle);
      setActiveReport(res.report);
      setActivePayload(res.payload as ReportPayload);
      const list = await netpulseApi.getReports();
      setReports(list.reports);
      postStatusNotice(
        "success",
        "Diagnostic Report & PDF Built",
        `Generated Report #${res.report.id} with ReportLab PDF.`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to compile diagnostic report.";
      postStatusNotice("error", "Report Generation Failed", msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleExportJson = async () => {
    if (!activeReport || !activePayload) return;
    try {
      const blob = new Blob(
        [JSON.stringify({ report: activeReport, payload: activePayload }, null, 2)],
        { type: "application/json" }
      );
      const saved = await saveBlobFile(
        blob,
        `NetPulse_Report_${activeReport.id}.json`
      );
      if (saved.savedPath) {
        postStatusNotice("success", "JSON Report Saved", `Saved to ${saved.savedPath}`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to export JSON report.";
      postStatusNotice("error", "JSON Export Failed", msg);
    }
  };

  const handleExportCsvLocal = async () => {
    if (!activeReport || !activePayload) return;
    try {
      if (apiOnline) {
        const downloaded = await downloadFromApi(
          netpulseApi.getReportCsvUrl(activeReport.id),
          `NetPulse_Report_${activeReport.id}.csv`
        );
        if (downloaded.savedPath) {
          postStatusNotice("success", "CSV Report Saved", `Saved to ${downloaded.savedPath}`);
        }
        return;
      }
      const rows = [
        ["IP Address", "Hostname", "MAC Address", "Vendor", "Status", "RTT (ms)"],
        ...(activePayload.devices_detected || []).map((d) => [
          d.ip_address,
          d.hostname,
          d.mac_address,
          d.vendor,
          d.is_online ? "ONLINE" : "OFFLINE",
          String(d.last_rtt_ms ?? ""),
        ]),
      ];
      const csvContent = rows.map((r) => r.join(",")).join("\n");
      const blob = new Blob([csvContent], { type: "text/csv" });
      const saved = await saveBlobFile(blob, `NetPulse_Report_${activeReport.id}.csv`);
      if (saved.savedPath) {
        postStatusNotice("success", "CSV Report Saved", `Saved to ${saved.savedPath}`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to export CSV report.";
      postStatusNotice("error", "CSV Export Failed", msg);
    }
  };

  const handleDownloadPdf = async () => {
    if (!activeReport) return;
    if (apiOnline) {
      try {
        const fallbackName =
          reportMode === "simple"
            ? `NetPulse_User_Summary_Report_${activeReport.id}.pdf`
            : `NetPulse_Diagnostic_Report_${activeReport.id}.pdf`;
        const downloaded = await downloadFromApi(
          netpulseApi.getReportPdfUrl(activeReport.id, reportMode),
          fallbackName,
          { openAfterSave: true }
        );
        postStatusNotice(
          "success",
          "PDF Report Downloaded",
          downloaded.savedPath
            ? `Saved to ${downloaded.savedPath}`
            : `Downloaded ${downloaded.filename}.`
        );
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "Failed to download PDF report.";
        postStatusNotice("error", "PDF Download Failed", msg);
      }
    } else if (typeof window !== "undefined") {
      window.print();
    }
  };

  const handleGenerateAndDownloadSimplePdf = async () => {
    setGenerating(true);
    try {
      const res = await netpulseApi.generateReport("My Wi-Fi Health Summary");
      setActiveReport(res.report);
      setActivePayload(res.payload as ReportPayload);
      const list = await netpulseApi.getReports();
      setReports(list.reports);
      let savedPath: string | undefined;
      if (apiOnline) {
        const downloaded = await downloadFromApi(
          netpulseApi.getReportPdfUrl(res.report.id, "simple"),
          `NetPulse_User_Summary_Report_${res.report.id}.pdf`,
          { openAfterSave: true }
        );
        savedPath = downloaded.savedPath;
      } else if (typeof window !== "undefined") {
        window.print();
      }
      postStatusNotice(
        "success",
        "Easy PDF Report Ready",
        savedPath
          ? `Saved to ${savedPath} and opened.`
          : "Your plain-English Wi-Fi summary has been generated and downloaded."
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not build your Wi-Fi report right now.";
      postStatusNotice("error", "Report Generation Failed", msg);
    } finally {
      setGenerating(false);
    }
  };

  if (loadingReports) {
    return <ReportsPageSkeleton />;
  }

  if (uiMode === "simple") {
    return (
      <SimpleReportsView
        apiOnline={apiOnline}
        reports={reports}
        activeReport={activeReport}
        activePayload={activePayload}
        loadingDetail={loadingDetail}
        generating={generating}
        onSelectReport={loadReportDetail}
        onGenerateAndDownloadPdf={handleGenerateAndDownloadSimplePdf}
      />
    );
  }

  return (
    <div className="space-y-6">
      <MotionCard
        index={0}
        className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-5 shadow-xs"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-typewriter font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
              <span>FEATURE 4 + BONUS 3 · RESULT &amp; REPORT BUILDER</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-slate-900 tracking-tight leading-tight">
              Diagnostic Results, Overview &amp; Official PDF Report Exporter
            </h1>
            <p className="text-xs text-slate-500 font-normal">
              Compiles Date &amp; Time, Discovered Hosts, Subnet Ping QoS, Performance Summary &amp; Security Advisories
            </p>
          </div>

          {activeReport && !generating && !loadingDetail && (
            <div className="grid grid-cols-1 min-[420px]:flex min-[420px]:flex-wrap items-center gap-2 w-full lg:w-auto shrink-0">
              <div
                role="group"
                aria-label="Report Audience Mode"
                className="inline-flex items-center p-1 rounded-full bg-slate-100 border border-slate-200/80"
              >
                <button
                  type="button"
                  onClick={() => setReportMode("simple")}
                  aria-pressed={reportMode === "simple"}
                  className={`px-3 py-1.5 rounded-full text-xs font-heading font-semibold transition-all cursor-pointer ${
                    reportMode === "simple"
                      ? "bg-white text-blue-700 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  User-Friendly
                </button>
                <button
                  type="button"
                  onClick={() => setReportMode("technical")}
                  aria-pressed={reportMode === "technical"}
                  className={`px-3 py-1.5 rounded-full text-xs font-heading font-semibold transition-all cursor-pointer ${
                    reportMode === "technical"
                      ? "bg-white text-blue-700 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Technical
                </button>
              </div>
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_SNAPPY}
                onClick={handleDownloadPdf}
                className="justify-center px-4 py-2.5 sm:py-2 rounded-full hyper-hero-gradient hover:brightness-105 text-white font-heading font-medium text-xs cursor-pointer shadow-xs flex items-center gap-2"
              >
                <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                <span>
                  {reportMode === "simple"
                    ? "Download User-Friendly PDF"
                    : "Download Technical PDF"}
                </span>
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_SNAPPY}
                onClick={handleExportCsvLocal}
                className="justify-center px-3.5 py-2.5 sm:py-2 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-heading font-medium text-xs transition-colors duration-200 cursor-pointer flex items-center gap-1.5"
              >
                <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="18" height="18" x="3" y="3" rx="2" />
                  <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
                </svg>
                <span>Export CSV</span>
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_SNAPPY}
                onClick={handleExportJson}
                className="justify-center px-3.5 py-2.5 sm:py-2 rounded-full bg-[#141B2D] hover:bg-slate-800 text-white font-heading font-medium text-xs transition-colors duration-200 cursor-pointer flex items-center gap-1.5"
              >
                <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="16 18 22 12 16 6" />
                  <polyline points="8 6 2 12 8 18" />
                </svg>
                <span>Export JSON</span>
              </motion.button>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 flex-1 min-w-0">
            <label className="text-xs font-heading font-semibold text-slate-500 shrink-0">
              Report Title:
            </label>
            <input
              type="text"
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              placeholder="e.g. Campus Core Subnet Diagnostic"
              className="w-full sm:max-w-md bg-slate-50 border border-slate-200 rounded-full px-4 py-2.5 sm:py-2 text-xs font-heading font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0 min-w-0">
            {reports.length > 0 && (
              <select
                aria-label="Report History"
                disabled={loadingDetail || generating}
                value={activeReport?.id || ""}
                onChange={(e) => {
                  if (e.target.value) loadReportDetail(Number(e.target.value));
                }}
                className="w-full sm:w-auto sm:max-w-[260px] bg-slate-50 border border-slate-200 rounded-full px-4 py-2.5 sm:py-2 text-xs font-typewriter font-medium text-blue-600 focus:outline-none focus:border-blue-500 cursor-pointer disabled:opacity-50 truncate"
              >
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    Report #{r.id} ·{" "}
                    {new Date(r.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    ({r.subnet_cidr})
                  </option>
                ))}
              </select>
            )}

            <motion.button
              type="button"
              disabled={generating}
              whileHover={generating ? undefined : { y: -1 }}
              whileTap={generating ? undefined : { scale: 0.96 }}
              transition={SPRING_SNAPPY}
              onClick={handleGenerateReport}
              className="w-full sm:w-auto justify-center px-4 py-2.5 sm:py-2 rounded-full bg-[#141B2D] hover:bg-slate-800 disabled:opacity-50 text-white font-heading font-semibold text-xs shrink-0 cursor-pointer transition-colors duration-200 flex items-center gap-2 shadow-2xs whitespace-nowrap"
            >
              {generating ? (
                <>
                  <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                    <path d="M12 2a10 10 0 0 1 10 10" />
                  </svg>
                  <span>Generating Snapshot...</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5 text-blue-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="12" y1="18" x2="12" y2="12" />
                    <line x1="9" y1="15" x2="15" y2="15" />
                  </svg>
                  <span>Generate New Report Snapshot</span>
                </>
              )}
            </motion.button>
          </div>
        </div>
      </MotionCard>

      {generating || loadingDetail ? (
        <ReportDocumentSkeleton />
      ) : !activeReport ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
          className="bg-white border border-slate-200 rounded-3xl p-12 text-center space-y-3 shadow-xs"
        >
          <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
              <polyline points="10 9 9 9 8 9" />
            </svg>
          </div>
          <div className="text-base font-heading font-semibold text-slate-900">
            No Diagnostic Reports Compiled Yet
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Click &ldquo;Generate New Report Snapshot&rdquo; to build an executive audit report of discovered hosts, latency metrics, and security recommendations.
          </p>
        </motion.div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <MotionCard
              index={1}
              className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-4 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl sm:text-2xl font-heading font-semibold text-slate-900">
                  Live Throughput Stream
                </h2>
                <span className="px-3 py-1 rounded-full bg-blue-50 text-xs font-typewriter font-medium text-blue-700">
                  REAL-TIME 2S SAMPLES ({telemetrySeries.length})
                </span>
              </div>

              <div className="pt-1">
                <BandwidthThroughputChart data={telemetrySeries} />
              </div>
            </MotionCard>

            <SnapshotTelemetryCard report={activeReport} />
          </div>

          <ReportDocumentPreview
            report={activeReport}
            payload={activePayload}
            mode={reportMode}
          />
        </>
      )}
    </div>
  );
}
