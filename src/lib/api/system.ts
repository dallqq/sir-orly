import type { SystemHealthResponse } from "@/types/netpulse";
import { apiFetch } from "./client";

export const systemApi = {
  getHealth: () => apiFetch<SystemHealthResponse>("/health", undefined, 4500),

  getBandwidth: () =>
    apiFetch<{
      tx_kbps: number;
      rx_kbps: number;
      total_mb_sent: number;
      total_mb_recv: number;
      packets_sent: number;
      packets_recv: number;
    }>("/system/bandwidth", undefined, 4500),

  setDatabaseMode: (mode: string, cloud_database_url?: string) =>
    apiFetch<{
      mode: string;
      provider: string;
      database_url_masked: string;
      connected: boolean;
      switched: boolean;
      message: string;
    }>("/system/database-mode", {
      method: "POST",
      body: JSON.stringify({ mode, cloud_database_url }),
    }),

  toggleMonitoring: (enabled: boolean) =>
    apiFetch<{ enabled: boolean; interval_seconds: number }>(
      "/system/monitoring-toggle",
      {
        method: "POST",
        body: JSON.stringify({ enabled }),
      }
    ),
};
