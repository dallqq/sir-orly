/**
 * ISP & Network Admin Control API Module (/api/v1/admin/*).
 */

import type {
  AdminAuditLog,
  AdminOverviewResponse,
  DeviceAdminPolicy,
  DnsBlockRule,
  RouterGatewayConfig,
} from "@/types/netpulse";
import { apiFetch } from "./client";

const ADMIN_TOKEN_STORAGE_KEY = "netpulse_admin_token";

export function getStoredAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAdminToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage restrictions
  }
}

function adminHeaders(): Record<string, string> {
  const token = getStoredAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export interface AdminMutationResponse {
  status: string;
  enforcement_mode?: string;
  message?: string;
  command_preview?: string;
  warnings?: string[];
  policy?: DeviceAdminPolicy;
}

export const adminApi = {
  adminLogin: (username: string, password: string) =>
    apiFetch<{
      access_token: string;
      token_type: string;
      expires_at: string;
      user: { username: string; role: string; is_default_password: boolean };
    }>("/admin/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),

  getAdminAuthStatus: () =>
    apiFetch<{
      authenticated: boolean;
      username: string | null;
      role: string | null;
      is_default_password: boolean;
    }>("/admin/auth/status", {
      headers: adminHeaders(),
    }),

  changeAdminPassword: (currentPassword: string, newPassword: string) =>
    apiFetch<{
      status: string;
      message: string;
      access_token: string;
      expires_at: string;
      is_default_password: boolean;
    }>("/admin/auth/change-password", {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    }),

  getAdminOverview: () => apiFetch<AdminOverviewResponse>("/admin/overview"),

  updateGatewayConfig: (payload: {
    driver_type?: string;
    host?: string;
    port?: number;
    use_https?: boolean;
    verify_ssl?: boolean;
    username?: string;
    password?: string;
    acl_mode?: "BLACKLIST" | "WHITELIST";
    auto_quarantine_rogue?: boolean;
    default_disconnect_minutes?: number;
    auto_whitelist_online?: boolean;
  }) =>
    apiFetch<{
      status: string;
      gateway: RouterGatewayConfig;
      warnings: string[];
      command_preview: string;
    }>("/admin/gateway", {
      method: "PUT",
      headers: adminHeaders(),
      body: JSON.stringify(payload),
    }),

  testGatewayConnection: () =>
    apiFetch<{
      success: boolean;
      driver: string;
      enforcement_mode: string;
      message: string;
      command_preview: string;
      warnings: string[];
      gateway: RouterGatewayConfig;
    }>("/admin/gateway/test", {
      method: "POST",
      headers: adminHeaders(),
    }),

  disconnectClient: (
    ipAddress: string,
    payload: { duration_minutes?: number; reason?: string } = {}
  ) =>
    apiFetch<AdminMutationResponse>(
      `/admin/clients/${encodeURIComponent(ipAddress)}/disconnect`,
      {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify(payload),
      }
    ),

  reconnectClient: (ipAddress: string) =>
    apiFetch<AdminMutationResponse>(
      `/admin/clients/${encodeURIComponent(ipAddress)}/reconnect`,
      {
        method: "POST",
        headers: adminHeaders(),
      }
    ),

  setBandwidthLimit: (
    ipAddress: string,
    payload: {
      download_limit_kbps: number;
      upload_limit_kbps: number;
      burst_limit_kbps?: number | null;
      data_cap_mb?: number | null;
    }
  ) =>
    apiFetch<AdminMutationResponse>(
      `/admin/clients/${encodeURIComponent(ipAddress)}/bandwidth`,
      {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify(payload),
      }
    ),

  clearBandwidthLimit: (ipAddress: string) =>
    apiFetch<AdminMutationResponse>(
      `/admin/clients/${encodeURIComponent(ipAddress)}/bandwidth`,
      {
        method: "DELETE",
        headers: adminHeaders(),
      }
    ),

  setDeviceAcl: (payload: {
    ip_address: string;
    acl_status: "WHITELISTED" | "BLACKLISTED" | "QUARANTINED" | "NONE";
    reason?: string;
    mac_address?: string;
  }) =>
    apiFetch<AdminMutationResponse>("/admin/acl", {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify(payload),
    }),

  updateDeviceMeta: (
    ipAddress: string,
    payload: {
      custom_alias?: string;
      owner_name?: string;
      notes?: string;
      static_dhcp_ip?: string;
      bind_static_dhcp_now?: boolean;
      schedule_enabled?: boolean;
      allowed_start_hour?: number | null;
      allowed_end_hour?: number | null;
      allowed_days?: string;
    }
  ) =>
    apiFetch<AdminMutationResponse>(
      `/admin/clients/${encodeURIComponent(ipAddress)}/meta`,
      {
        method: "PUT",
        headers: adminHeaders(),
        body: JSON.stringify(payload),
      }
    ),

  addDnsBlock: (payload: { domain: string; category?: string; reason?: string }) =>
    apiFetch<{
      status: string;
      enforcement_mode: string;
      message: string;
      command_preview: string;
      rule: DnsBlockRule;
    }>("/admin/dns-block", {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify(payload),
    }),

  removeDnsBlock: (domain: string) =>
    apiFetch<{
      status: string;
      message: string;
      domain: string;
      command_preview: string;
    }>(`/admin/dns-block/${encodeURIComponent(domain)}`, {
      method: "DELETE",
      headers: adminHeaders(),
    }),

  sendWakeOnLan: (payload: {
    mac_address: string;
    ip_address?: string;
    broadcast_ip?: string;
    port?: number;
  }) =>
    apiFetch<{
      success: boolean;
      mac_address: string;
      packet_bytes: number;
      sent_to: string[];
      errors: string[];
      magic_hex_preview: string;
    }>("/admin/wol", {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify(payload),
    }),

  getAuditLogs: (limit = 50) =>
    apiFetch<{ total: number; audit_logs: AdminAuditLog[] }>(
      `/admin/audit-logs?limit=${limit}`
    ),

  clearAuditLogs: () =>
    apiFetch<{ status: string; deleted_count: number; message: string }>(
      "/admin/audit-logs",
      {
        method: "DELETE",
        headers: adminHeaders(),
      }
    ),
};
