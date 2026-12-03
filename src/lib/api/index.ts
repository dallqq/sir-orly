/**
 * Modular Typed REST API Facade for NetPulse.
 * Re-exports all domain types and per-domain API modules so callers can import
 * either `netpulseApi` or focused modules (`discoveryApi`, `connectivityApi`, etc.).
 */

export * from "@/types/netpulse";
export { API_BASE_URL, WS_MONITOR_URL, apiFetch } from "./client";
export { systemApi } from "./system";
export { discoveryApi } from "./discovery";
export { connectivityApi } from "./connectivity";
export { packetsApi } from "./packets";
export { securityApi } from "./security";
export { reportsApi } from "./reports";
export { adminApi, getStoredAdminToken, setStoredAdminToken } from "./admin";

import { adminApi } from "./admin";
import { connectivityApi } from "./connectivity";
import { discoveryApi } from "./discovery";
import { packetsApi } from "./packets";
import { reportsApi } from "./reports";
import { securityApi } from "./security";
import { systemApi } from "./system";

export const netpulseApi = {
  ...systemApi,
  ...discoveryApi,
  ...connectivityApi,
  ...packetsApi,
  ...securityApi,
  ...reportsApi,
  ...adminApi,
};
