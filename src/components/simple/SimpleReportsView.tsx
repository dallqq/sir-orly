"use client";

import {
  ReportDocumentPreview,
  type ReportPayload,
} from "@/components/reports/ReportDocumentPreview";
import {
  EASE_OUT_EXPO,
  MotionCard,
  SPRING_SNAPPY,
} from "@/components/ui/MotionPrimitives";
import { ReportDocumentSkeleton } from "@/components/ui/PageSkeletons";
import { netpulseApi } from "@/lib/api";
import { downloadFromApi } from "@/lib/download";
import { postStatusNotice } from "@/store/useNetPulseStore";
import type { DiagnosticReportMeta } from "@/types/netpulse";
import { motion } from "motion/react";
import React from "react";

function formatSimpleReportOption(report: DiagnosticReportMeta): string {
  const dt = new Date(report.created_at);
  if (Number.isNaN(dt.getTime())) {
    return `Summary #${report.id}`;
  }
  const datePart = dt.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  const timePart = dt.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${datePart} at ${timePart}`;
}

export function SimpleReportsView({
  apiOnline,
  reports,
  activeReport,
  activePayload,
  loadingDetail,
  generating,
  onSelectReport,
  onGenerateAndDownloadPdf,
}: {
  apiOnline: boolean;
  reports: DiagnosticReportMeta[];
  activeReport: DiagnosticReportMeta | null;
  activePayload: ReportPayload | null;
  loadingDetail: boolean;
  generating: boolean;
  onSelectReport: (id: number) => void;
  onGenerateAndDownloadPdf: () => void;
}) {
  const handleDownloadExistingPdf = async () => {
    if (!activeReport) return;
    if (apiOnline) {
      try {
        const downloaded = await downloadFromApi(
          netpulseApi.getReportPdfUrl(activeReport.id, "simple"),
          `NetPulse_User_Summary_Report_${activeReport.id}.pdf`,
          { openAfterSave: true }
        );
        postStatusNotice(
          "success",
          "PDF Report Downloaded",
          downloaded.savedPath
            ? `Saved to ${downloaded.savedPath} and opened.`
            : `Downloaded ${downloaded.filename}.`
        );
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "Could not download the PDF report.";
        postStatusNotice("error", "PDF Download Failed", msg);
      }
    } else if (typeof window !== "undefined") {
      window.print();
    }
  };

  return (
    <div className="space-y-6">
      <MotionCard
        index={0}
        className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 space-y-5 shadow-xs"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-slate-900 tracking-tight leading-tight">
              Easy Reports
            </h1>
            <p className="text-sm text-slate-600 max-w-xl">
              Download a clear, plain-English summary of your Wi-Fi speed, connected devices, and safety checkup.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {reports.length > 1 && (
              <select
                aria-label="Choose a previous report"
                disabled={loadingDetail || generating}
                value={activeReport?.id || ""}
                onChange={(e) => {
                  if (e.target.value) onSelectReport(Number(e.target.value));
                }}
                className="bg-slate-50 border border-slate-200 rounded-full px-4 py-2.5 text-sm font-heading font-medium text-slate-700 focus:outline-none focus:border-blue-500 cursor-pointer disabled:opacity-50"
              >
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {formatSimpleReportOption(r)}
                  </option>
                ))}
              </select>
            )}

            <motion.button
              type="button"
              disabled={generating}
              whileHover={generating ? undefined : { y: -1 }}
              whileTap={generating ? undefined : { scale: 0.97 }}
              transition={SPRING_SNAPPY}
              onClick={onGenerateAndDownloadPdf}
              className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-full hyper-hero-gradient hover:brightness-105 disabled:opacity-60 text-white font-heading font-semibold text-sm cursor-pointer shadow-xs shadow-blue-500/20 inline-flex items-center gap-2 whitespace-nowrap"
            >
              {generating ? (
                <>
                  <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                    <path d="M12 2a10 10 0 0 1 10 10" />
                  </svg>
                  <span>Building Your PDF...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  <span>Generate &amp; Download Easy PDF Report</span>
                </>
              )}
            </motion.button>
          </div>
        </div>

        {activeReport && !generating && !loadingDetail && (
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-slate-600">
              Showing summary from{" "}
              <strong className="font-semibold text-slate-900">
                {formatSimpleReportOption(activeReport)}
              </strong>
            </span>
            <button
              type="button"
              onClick={handleDownloadExistingPdf}
              className="text-sm font-heading font-semibold text-blue-600 hover:text-blue-700 transition-colors duration-200 cursor-pointer"
            >
              Download this PDF again
            </button>
          </div>
        )}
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
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </div>
          <h2 className="text-lg font-heading font-semibold text-slate-900">
            No Wi-Fi Reports Yet
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Click Generate &amp; Download Easy PDF Report above to create a clear summary you can save or share.
          </p>
        </motion.div>
      ) : (
        <ReportDocumentPreview
          report={activeReport}
          payload={activePayload}
          mode="simple"
        />
      )}
    </div>
  );
}
