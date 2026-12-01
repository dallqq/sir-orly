"use client";

import {
  netpulseActions,
  useNetPulseSelector,
  useNetPulseShallow,
  useNetPulseStore,
} from "@/store/useNetPulseStore";

/**
 * Full store hook (legacy compatibility).
 */
export function useTelemetrySocket() {
  return useNetPulseStore();
}

/**
 * Subscribe strictly to connection/health status without re-rendering on 2s bandwidth ticks.
 */
export function useConnectionStatus() {
  return useNetPulseShallow((s) => ({
    browserOnline: s.browserOnline,
    apiOnline: s.apiOnline,
    isCheckingApi: s.isCheckingApi,
    wsConnected: s.wsConnected,
    internetReachable: s.internetReachable,
    connectionState: s.connectionState,
    health: s.health,
  }));
}

/**
 * Subscribe strictly to high-frequency live telemetry metrics.
 */
export function useTelemetryMetrics() {
  return useNetPulseShallow((s) => ({
    txKbps: s.txKbps,
    rxKbps: s.rxKbps,
    totalMbSent: s.totalMbSent,
    totalMbRecv: s.totalMbRecv,
    telemetrySeries: s.telemetrySeries,
    speedBenchmark: s.speedBenchmark,
    lastSyncAt: s.lastSyncAt,
  }));
}

/**
 * Subscribe strictly to discovered inventory and active interface.
 */
export function useNetworkInventory() {
  return useNetPulseShallow((s) => ({
    activeInterface: s.activeInterface,
    interfaces: s.interfaces,
    devices: s.devices,
    qosStats: s.qosStats,
    isScanning: s.isScanning,
    scanProgressPct: s.scanProgressPct,
    scanStage: s.scanStage,
  }));
}

export { netpulseActions, useNetPulseSelector, useNetPulseShallow };
