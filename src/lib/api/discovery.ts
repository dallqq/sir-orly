import type { DiscoveredDevice, NetworkInterfaceInfo } from "@/types/netpulse";
import { apiFetch } from "./client";

export const discoveryApi = {
  getInterfaces: (interfaceName?: string) =>
    apiFetch<{
      active_interface: NetworkInterfaceInfo;
      interfaces: NetworkInterfaceInfo[];
      hostname: string;
      internet_reachable?: boolean;
      outbound_ip?: string | null;
      connection_state?: string;
    }>(
      `/discovery/interfaces${
        interfaceName ? `?interface_name=${encodeURIComponent(interfaceName)}` : ""
      }`
    ),

  scanSubnet: (params: {
    cidr?: string;
    interface_name?: string;
    scan_mode?: string;
  }) =>
    apiFetch<{
      scan_session: Record<string, unknown>;
      active_interface: NetworkInterfaceInfo;
      devices: DiscoveredDevice[];
    }>(
      "/discovery/scan",
      {
        method: "POST",
        body: JSON.stringify(params),
      },
      25000
    ),

  getDevices: () =>
    apiFetch<{
      active_interface: NetworkInterfaceInfo;
      last_scan: Record<string, unknown> | null;
      total_devices: number;
      online_devices: number;
      devices: DiscoveredDevice[];
    }>("/discovery/devices"),

  clearDevices: (onlySimulated = false) =>
    apiFetch<{
      status: string;
      deleted_count: number;
      deleted_ips: string[];
      remaining_count: number;
    }>(`/discovery/devices?only_simulated=${onlySimulated}`, {
      method: "DELETE",
    }),
};
