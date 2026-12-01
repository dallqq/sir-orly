import type { PacketDissection, PcapCaptureSession } from "@/types/netpulse";
import { API_BASE_URL, apiFetch } from "./client";

export const packetsApi = {
  capturePackets: (params: {
    interface_name?: string;
    bpf_filter?: string;
    count?: number;
    timeout?: number;
  }) =>
    apiFetch<{
      session: PcapCaptureSession;
      protocol_breakdown: Record<string, number>;
      packets: PacketDissection[];
    }>(
      "/packets/capture",
      {
        method: "POST",
        body: JSON.stringify(params),
      },
      20000
    ),

  uploadPcap: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${API_BASE_URL}/packets/upload`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) {
      throw new Error(await res.text());
    }
    return res.json() as Promise<{
      session: PcapCaptureSession;
      protocol_breakdown: Record<string, number>;
      packets: PacketDissection[];
    }>;
  },

  getPacketSessions: () =>
    apiFetch<{
      total: number;
      sessions: PcapCaptureSession[];
    }>("/packets/sessions"),

  getPacketSessionDetail: (id: number) =>
    apiFetch<{
      session: PcapCaptureSession;
      protocol_breakdown: Record<string, number>;
      packets: PacketDissection[];
    }>(`/packets/sessions/${id}`),

  openInWireshark: (id: number) =>
    apiFetch<{
      launched: boolean;
      wireshark_found: boolean;
      file_path: string;
      message: string;
    }>(`/packets/sessions/${id}/open-wireshark`, {
      method: "POST",
    }),

  getDownloadPcapUrl: (id: number) =>
    `${API_BASE_URL}/packets/sessions/${id}/download`,
};
