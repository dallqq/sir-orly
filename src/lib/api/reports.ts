import type { DiagnosticReportMeta } from "@/types/netpulse";
import { API_BASE_URL, apiFetch } from "./client";

export type ReportPdfMode = "simple" | "technical";

export const reportsApi = {
  generateReport: (title?: string) =>
    apiFetch<{
      report: DiagnosticReportMeta;
      payload: Record<string, unknown>;
    }>("/reports/generate", {
      method: "POST",
      body: JSON.stringify({ title }),
    }),

  getReports: () =>
    apiFetch<{
      total: number;
      reports: DiagnosticReportMeta[];
    }>("/reports"),

  getReportDetail: (id: number) =>
    apiFetch<{
      report: DiagnosticReportMeta;
      payload: Record<string, unknown>;
    }>(`/reports/${id}`),

  getReportPdfUrl: (id: number, mode: ReportPdfMode = "technical") =>
    `${API_BASE_URL}/reports/${id}/pdf?mode=${mode}`,
  getReportCsvUrl: (id: number) => `${API_BASE_URL}/reports/${id}/csv`,
};
