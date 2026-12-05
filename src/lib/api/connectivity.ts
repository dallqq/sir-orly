import type {
  HostQoSStats,
  PingSequenceReply,
  PortScanResult,
} from "@/types/netpulse";
import { apiFetch } from "./client";

export const connectivityApi = {
  runPing: (params: {
    targets: string[] | string;
    count?: number;
    packet_size?: number;
    timeout_ms?: number;
    protocol?: string;
  }) =>
    apiFetch<{
      tested_hosts: number;
      results: (HostQoSStats & { samples: PingSequenceReply[] })[];
    }>(
      "/connectivity/ping",
      {
        method: "POST",
        body: JSON.stringify(params),
      },
      25000
    ),

  getNetworkStats: () =>
    apiFetch<{
      total_hosts: number;
      subnet_avg_latency_ms: number;
      subnet_max_latency_ms: number;
      subnet_avg_packet_loss_pct: number;
      stats: HostQoSStats[];
    }>("/connectivity/stats"),

  scanPorts: (params: {
    target_ip: string;
    preset?: string;
    ports?: string | number[];
    timeout_s?: number;
    include_udp?: boolean;
    udp_ports?: number[];
  }) =>
    apiFetch<{
      target_ip: string;
      hostname: string;
      ports_scanned: number;
      tcp_ports_scanned?: number;
      udp_ports_scanned?: number;
      open_ports_count: number;
      scanned_at: string;
      results: PortScanResult[];
    }>(
      "/connectivity/ports/scan",
      {
        method: "POST",
        body: JSON.stringify(params),
      },
      45000
    ),

  getHostPorts: (ip: string) =>
    apiFetch<{
      target_ip: string;
      count: number;
      results: PortScanResult[];
    }>(`/connectivity/ports/${encodeURIComponent(ip)}`),

  runSpeedTest: (signal?: AbortSignal) =>
    apiFetch<{
      status: "COMPLETE" | "CANCELLED" | "OFFLINE";
      download_mbps: number;
      upload_mbps: number;
      ping_ms: number;
      jitter_ms: number;
      download_bytes: number;
      upload_bytes: number;
      server_name: string;
      tested_at: string;
    }>(
      "/connectivity/speedtest",
      {
        method: "POST",
        signal,
      },
      30000
    ),

  stopSpeedTest: () =>
    apiFetch<{ stopped: boolean }>("/connectivity/speedtest/stop", {
      method: "POST",
    }),
};
