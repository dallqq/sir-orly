import type { EmailAlertLog, SecurityAlert } from "@/types/netpulse";
import { apiFetch } from "./client";

export const securityApi = {
  evaluateSecurity: () =>
    apiFetch<{
      security_score: number;
      security_grade: string;
      evaluated_at: string;
      total_alerts: number;
      category_counts: Record<string, number>;
      severity_counts: Record<string, number>;
      recommendations: SecurityAlert[];
    }>("/security/evaluate", { method: "POST" }),

  getSecurityRecommendations: () =>
    apiFetch<{
      security_score: number;
      security_grade: string;
      evaluated_at: string;
      total_alerts: number;
      category_counts: Record<string, number>;
      severity_counts: Record<string, number>;
      recommendations: SecurityAlert[];
    }>("/security/recommendations"),

  sendAlertEmail: (params: {
    recipient_email: string;
    subject?: string;
    custom_message?: string;
    smtp_host?: string;
    smtp_port?: number;
    smtp_username?: string;
    smtp_password?: string;
  }) =>
    apiFetch<{
      status: string;
      delivery_mode: string;
      message: string;
      email_log: EmailAlertLog;
    }>("/security/alerts/email", {
      method: "POST",
      body: JSON.stringify(params),
    }),

  getEmailOutbox: () =>
    apiFetch<{
      total: number;
      outbox: EmailAlertLog[];
    }>("/security/alerts/outbox"),
};
