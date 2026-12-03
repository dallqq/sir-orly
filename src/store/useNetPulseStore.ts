"use client";

import { WS_MONITOR_URL, netpulseApi, setStoredAdminToken } from "@/lib/api";
import type {
  AdminAuthState,
  AdminOverviewResponse,
  ConnectionStateMode,
  DiscoveredDevice,
  HostQoSStats,
  NetworkInterfaceInfo,
  PingSequenceReply,
  SecurityAlert,
  SpeedBenchmarkState,
  StatusNotice,
  SystemHealthResponse,
  TelemetryPoint,
} from "@/types/netpulse";
import { useEffect, useRef, useSyncExternalStore } from "react";

export type {
  ConnectionStateMode,
  SpeedBenchmarkState,
  StatusNotice,
  TelemetryPoint,
} from "@/types/netpulse";

const DEFAULT_NIC: NetworkInterfaceInfo = {
  interface_name: "--",
  local_ip: "--",
  netmask: "--",
  mac_address: "--",
  gateway_ip: "--",
  subnet_cidr: "--",
  true_cidr: "--",
  network_address: "--",
  broadcast_address: "--",
  first_usable_ip: "--",
  last_usable_ip: "--",
  usable_hosts: 0,
  is_large_subnet_capped: false,
  is_up: false,
  is_virtual: false,
  speed_mbps: 0,
  score: 0,
};

export type UiMode = "simple" | "admin";

const UI_MODE_STORAGE_KEY = "netpulse_ui_mode";

export interface GlobalStoreState {
  uiMode: UiMode;
  browserOnline: boolean;
  apiOnline: boolean;
  isCheckingApi: boolean;
  hasInitialLoaded: boolean;
  wsConnected: boolean;
  internetReachable: boolean;
  connectionState: ConnectionStateMode;
  lastSyncAt: string | null;
  statusNotice: StatusNotice | null;
  isScanning: boolean;
  scanProgressPct: number;
  scanStage: string;
  health: SystemHealthResponse | null;
  activeInterface: NetworkInterfaceInfo;
  interfaces: NetworkInterfaceInfo[];
  devices: DiscoveredDevice[];
  qosStats: HostQoSStats[];
  securityScore: number;
  securityGrade: string;
  securityAlerts: SecurityAlert[];
  latestProtocolBreakdown: Record<string, number>;
  pingStream: PingSequenceReply[];
  telemetrySeries: TelemetryPoint[];
  txKbps: number;
  rxKbps: number;
  totalMbSent: number;
  totalMbRecv: number;
  speedBenchmark: SpeedBenchmarkState;
  adminOverview: AdminOverviewResponse | null;
  adminAuth: AdminAuthState;
}

const INITIAL_STATE: GlobalStoreState = {
  uiMode: "simple",
  browserOnline: true,
  apiOnline: false,
  isCheckingApi: true,
  hasInitialLoaded: false,
  wsConnected: false,
  internetReachable: true,
  connectionState: "RECONNECTING",
  lastSyncAt: null,
  statusNotice: null,
  isScanning: false,
  scanProgressPct: 0,
  scanStage: "IDLE",
  health: null,
  activeInterface: DEFAULT_NIC,
  interfaces: [DEFAULT_NIC],
  devices: [],
  qosStats: [],
  securityScore: 0,
  securityGrade: "--",
  securityAlerts: [],
  latestProtocolBreakdown: {},
  pingStream: [],
  telemetrySeries: [],
  txKbps: 0,
  rxKbps: 0,
  totalMbSent: 0,
  totalMbRecv: 0,
  speedBenchmark: {
    isRunning: false,
    phase: "IDLE",
    progressPct: 0,
    gaugeValue: 0,
    downloadMbps: 0,
    uploadMbps: 0,
    pingMs: 0,
    jitterMs: 0,
    serverName: "--",
    locationLabel: "--",
  },
  adminOverview: null,
  adminAuth: {
    authenticated: true,
    username: "admin",
    role: "ADMIN",
    isDefaultPassword: false,
  },
};

let state: GlobalStoreState = INITIAL_STATE;
const listeners = new Set<() => void>();

function computeConnectionState(
  browserOnline: boolean,
  apiOnline: boolean,
  internetReachable: boolean,
  isChecking: boolean
): ConnectionStateMode {
  if (!browserOnline) return "NETWORK_OFFLINE";
  if (isChecking && !apiOnline) return "RECONNECTING";
  if (!apiOnline) return "BACKEND_OFFLINE";
  if (!internetReachable) return "LAN_ONLY";
  return "FULL_ONLINE";
}

function setState(partial: Partial<GlobalStoreState>) {
  const next = { ...state, ...partial };
  next.connectionState = computeConnectionState(
    next.browserOnline,
    next.apiOnline,
    next.internetReachable,
    next.isCheckingApi
  );
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): GlobalStoreState {
  return state;
}

function getServerSnapshot(): GlobalStoreState {
  return INITIAL_STATE;
}

export function postStatusNotice(
  type: StatusNotice["type"],
  title: string,
  message: string
) {
  setState({
    statusNotice: {
      id: `${Date.now()}`,
      type,
      title,
      message,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
    },
  });
}

let wsInstance: WebSocket | null = null;
let initialized = false;
let benchmarkTimer: ReturnType<typeof setInterval> | null = null;

export async function refreshAllNetworkData(
  preferredNic?: string,
  showToastOnSuccess = false
) {
  setState({ isCheckingApi: true });
  try {
    const [
      healthRes,
      ifaceRes,
      devRes,
      statsRes,
      secRes,
      pktSessionsRes,
      bwRes,
      adminOverviewRes,
      adminAuthRes,
    ] = await Promise.all([
      netpulseApi.getHealth(),
      netpulseApi.getInterfaces(preferredNic),
      netpulseApi.getDevices(),
      netpulseApi.getNetworkStats(),
      netpulseApi.getSecurityRecommendations(),
      netpulseApi.getPacketSessions().catch(() => null),
      netpulseApi.getBandwidth().catch(() => null),
      netpulseApi.getAdminOverview().catch(() => null),
      netpulseApi.getAdminAuthStatus().catch(() => null),
    ]);

    let latestProtocolBreakdown: Record<string, number> = {};
    if (pktSessionsRes && pktSessionsRes.sessions.length > 0) {
      const latest = pktSessionsRes.sessions[0];
      try {
        const parsed = JSON.parse(latest.protocol_breakdown_json || "{}");
        if (parsed && typeof parsed === "object") {
          latestProtocolBreakdown = parsed as Record<string, number>;
        }
      } catch {
        latestProtocolBreakdown = {};
      }
    }

    const activeNic = ifaceRes.active_interface;
    const isWanReachable =
      healthRes.network_status?.internet_reachable ??
      ifaceRes.internet_reachable ??
      !activeNic.local_ip.startsWith("127.");

    const validStats = statsRes.stats.filter((s) => s.avg_latency_ms > 0);
    const avgPing =
      validStats.length > 0
        ? Math.round(
          validStats.reduce((a, b) => a + b.avg_latency_ms, 0) / validStats.length
        )
        : 0;
    const avgJitter =
      validStats.length > 0
        ? Math.round(
          validStats.reduce((a, b) => a + b.jitter_ms, 0) / validStats.length
        )
        : 0;

    setState({
      apiOnline: true,
      isCheckingApi: false,
      hasInitialLoaded: true,
      internetReachable: Boolean(isWanReachable && state.browserOnline),
      lastSyncAt: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
      health: healthRes,
      activeInterface: activeNic,
      interfaces: ifaceRes.interfaces,
      devices: devRes.devices,
      qosStats: statsRes.stats,
      securityScore: secRes.security_score,
      securityGrade: secRes.security_grade,
      securityAlerts: secRes.recommendations,
      latestProtocolBreakdown,
      ...(adminOverviewRes ? { adminOverview: adminOverviewRes } : {}),
      ...(adminAuthRes
        ? {
          adminAuth: {
            authenticated: adminAuthRes.authenticated,
            username: adminAuthRes.username,
            role: adminAuthRes.role,
            isDefaultPassword: adminAuthRes.is_default_password,
          },
        }
        : {}),
      ...(bwRes
        ? {
          txKbps: bwRes.tx_kbps ?? state.txKbps,
          rxKbps: bwRes.rx_kbps ?? state.rxKbps,
          totalMbSent: bwRes.total_mb_sent ?? state.totalMbSent,
          totalMbRecv: bwRes.total_mb_recv ?? state.totalMbRecv,
        }
        : {}),
      speedBenchmark: {
        ...state.speedBenchmark,
        pingMs: avgPing,
        jitterMs: avgJitter,
        serverName:
          activeNic.interface_name !== "--"
            ? `NETPULSE · ${activeNic.interface_name.toUpperCase()}`
            : "--",
        locationLabel:
          activeNic.local_ip !== "--"
            ? `${activeNic.local_ip} (${activeNic.subnet_cidr})`
            : "--",
      },
    });

    if (showToastOnSuccess) {
      postStatusNotice(
        "success",
        "Connected to Python FastAPI Backend",
        `Synchronized live telemetry on ${activeNic.interface_name} (${activeNic.local_ip}).`
      );
    }
  } catch {
    setState({
      apiOnline: false,
      isCheckingApi: false,
      hasInitialLoaded: true,
      wsConnected: false,
    });
    if (showToastOnSuccess) {
      postStatusNotice(
        "warning",
        "Backend API Unreachable (Port 8000)",
        "FastAPI backend is offline. Start backend on port 8000 for live network telemetry."
      );
    }
  }
}

function connectTelemetryWebSocket() {
  if (typeof window === "undefined" || wsInstance) return;

  try {
    const ws = new WebSocket(WS_MONITOR_URL);
    wsInstance = ws;

    ws.onopen = () => {
      setState({ wsConnected: true, apiOnline: true, isCheckingApi: false });
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        const nowStr = new Date().toLocaleTimeString([], {
          hour12: false,
          minute: "2-digit",
          second: "2-digit",
        });

        if (msg.type === "connected" && msg.data?.bandwidth) {
          const bw = msg.data.bandwidth;
          setState({
            txKbps: bw.tx_kbps ?? state.txKbps,
            rxKbps: bw.rx_kbps ?? state.rxKbps,
            totalMbSent: bw.total_mb_sent ?? state.totalMbSent,
            totalMbRecv: bw.total_mb_recv ?? state.totalMbRecv,
          });
        } else if (msg.type === "telemetry_tick" && msg.data) {
          const bw = msg.data.bandwidth || {};
          const summary = msg.data.summary || {};
          const hosts: Array<{ max_latency_ms?: number; jitter_ms?: number }> =
            msg.data.hosts || [];
          const maxHostRtt = hosts.reduce(
            (acc, h) => Math.max(acc, h.max_latency_ms || 0),
            summary.avg_latency_ms || 0
          );
          const avgJitter =
            hosts.length > 0
              ? Number(
                (
                  hosts.reduce((acc, h) => acc + (h.jitter_ms || 0), 0) /
                  hosts.length
                ).toFixed(2)
              )
              : 0;

          const nextPoint: TelemetryPoint = {
            time: nowStr,
            avg_rtt_ms: summary.avg_latency_ms || 0,
            max_rtt_ms: Number(maxHostRtt.toFixed(2)),
            jitter_ms: avgJitter,
            tx_kbps: bw.tx_kbps ?? 0,
            rx_kbps: bw.rx_kbps ?? 0,
          };

          const liveRxMbps = Number(((bw.rx_kbps || 0) / 1000).toFixed(2));
          const liveTxMbps = Number(((bw.tx_kbps || 0) / 1000).toFixed(2));

          setState({
            txKbps: bw.tx_kbps ?? state.txKbps,
            rxKbps: bw.rx_kbps ?? state.rxKbps,
            totalMbSent: bw.total_mb_sent ?? state.totalMbSent,
            totalMbRecv: bw.total_mb_recv ?? state.totalMbRecv,
            lastSyncAt: nowStr,
            telemetrySeries: [...state.telemetrySeries.slice(-23), nextPoint],
            speedBenchmark: state.speedBenchmark.isRunning
              ? state.speedBenchmark
              : {
                ...state.speedBenchmark,
                gaugeValue: liveRxMbps,
                downloadMbps: liveRxMbps,
                uploadMbps: liveTxMbps,
                pingMs: Math.round(summary.avg_latency_ms || 0),
                jitterMs: Math.round(avgJitter),
              },
          });
        } else if (msg.type === "scan_progress" && msg.data) {
          const pct = Number(msg.data.progress_pct || 0);
          setState({
            isScanning: pct < 100,
            scanProgressPct: pct,
            scanStage: String(msg.data.stage || "SCANNING"),
          });
        } else if (msg.type === "ping_reply" && msg.data) {
          setState({
            pingStream: [
              msg.data as PingSequenceReply,
              ...state.pingStream.slice(0, 49),
            ],
          });
        } else if (msg.type === "admin_policy_updated") {
          refreshAdminState().catch(() => {});
        }
      } catch {
        // Ignore malformed frame
      }
    };

    ws.onclose = () => {
      wsInstance = null;
      setState({ wsConnected: false });
      setTimeout(() => {
        if (typeof window !== "undefined") connectTelemetryWebSocket();
      }, 4000);
    };

    ws.onerror = () => {
      ws.close();
    };
  } catch {
    setState({ wsConnected: false });
  }
}

function ensureStoreInitialized() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  let persistedMode: UiMode = "simple";
  try {
    const raw = window.localStorage.getItem(UI_MODE_STORAGE_KEY);
    if (raw === "simple" || raw === "admin") {
      persistedMode = raw;
    }
  } catch {
    // ignore storage restrictions
  }

  setState({ browserOnline: window.navigator.onLine, uiMode: persistedMode });

  const handleOnline = () => {
    setState({ browserOnline: true });
    postStatusNotice(
      "success",
      "Network Adapter Online",
      "Browser detected active network connectivity. Synchronizing telemetry..."
    );
    refreshAllNetworkData();
  };

  const handleOffline = () => {
    setState({ browserOnline: false, internetReachable: false });
    postStatusNotice(
      "warning",
      "Internet / Network Disconnected",
      "Your device appears offline. Local LAN diagnostics and cached NetPulse telemetry remain available."
    );
  };

  window.addEventListener("online", handleOnline);
  window.addEventListener("offline", handleOffline);

  refreshAllNetworkData();
  connectTelemetryWebSocket();
}

export async function selectInterface(ifaceName: string) {
  await refreshAllNetworkData(ifaceName, true);
}

export async function triggerScan(
  scanMode: string = "auto",
  customCidr?: string
) {
  const targetCidr = customCidr || state.activeInterface.subnet_cidr;
  setState({ isScanning: true, scanProgressPct: 18, scanStage: "ARP_L2_SWEEP" });
  try {
    await netpulseApi.scanSubnet({
      cidr: targetCidr,
      interface_name: state.activeInterface.interface_name,
      scan_mode: scanMode,
    });
    await refreshAllNetworkData(state.activeInterface.interface_name);
    postStatusNotice(
      "success",
      "Subnet Discovery Completed",
      `Scanned ${targetCidr} (${scanMode.toUpperCase()}) on ${state.activeInterface.interface_name}.`
    );
  } catch {
    postStatusNotice(
      "error",
      "Subnet Discovery Failed",
      `Unable to complete scan on ${targetCidr}. Ensure backend is active and reachable.`
    );
  } finally {
    setState({ isScanning: false, scanProgressPct: 100, scanStage: "COMPLETED" });
  }
}

export async function runSpeedBenchmark() {
  if (benchmarkTimer) {
    clearInterval(benchmarkTimer);
    benchmarkTimer = null;
  }

  setState({
    speedBenchmark: {
      ...state.speedBenchmark,
      isRunning: true,
      phase: "PING",
      progressPct: 10,
      gaugeValue: 0,
    },
  });

  const targetHost =
    state.activeInterface.gateway_ip && state.activeInterface.gateway_ip !== "--"
      ? state.activeInterface.gateway_ip
      : state.activeInterface.local_ip && state.activeInterface.local_ip !== "--"
        ? state.activeInterface.local_ip
        : "127.0.0.1";

  let pingMsVal = 0;
  let jitterMsVal = 0;
  try {
    const res = await netpulseApi.runPing({
      targets: targetHost,
      count: 4,
      packet_size: 64,
      protocol: "auto",
    });
    const first = res.results?.[0];
    if (first && first.avg_latency_ms > 0) {
      pingMsVal = Math.round(first.avg_latency_ms);
      jitterMsVal = Math.round(first.jitter_ms || 0);
    }
  } catch {
    // Keep real 0 or previous
  }

  let tick = 0;
  let maxDl = 0;
  let maxUl = 0;

  benchmarkTimer = setInterval(() => {
    tick += 1;
    const pct = Math.min(100, tick * 10);
    if (!state.wsConnected) {
      netpulseApi
        .getBandwidth()
        .then((bw) => {
          setState({
            txKbps: bw.tx_kbps ?? state.txKbps,
            rxKbps: bw.rx_kbps ?? state.rxKbps,
            totalMbSent: bw.total_mb_sent ?? state.totalMbSent,
            totalMbRecv: bw.total_mb_recv ?? state.totalMbRecv,
          });
        })
        .catch(() => { });
    }
    const currentRxMbps = Number(((state.rxKbps || 0) / 1000).toFixed(2));
    const currentTxMbps = Number(((state.txKbps || 0) / 1000).toFixed(2));
    maxDl = Math.max(maxDl, currentRxMbps);
    maxUl = Math.max(maxUl, currentTxMbps);

    if (pct <= 30) {
      setState({
        speedBenchmark: {
          ...state.speedBenchmark,
          isRunning: true,
          phase: "PING",
          progressPct: pct,
          gaugeValue: pingMsVal,
          pingMs: pingMsVal,
          jitterMs: jitterMsVal,
        },
      });
    } else if (pct <= 70) {
      setState({
        speedBenchmark: {
          ...state.speedBenchmark,
          isRunning: true,
          phase: "DOWNLOAD",
          progressPct: pct,
          gaugeValue: currentRxMbps,
          downloadMbps: maxDl,
        },
      });
    } else if (pct < 100) {
      setState({
        speedBenchmark: {
          ...state.speedBenchmark,
          isRunning: true,
          phase: "UPLOAD",
          progressPct: pct,
          gaugeValue: currentTxMbps,
          uploadMbps: maxUl,
        },
      });
    } else {
      if (benchmarkTimer) {
        clearInterval(benchmarkTimer);
        benchmarkTimer = null;
      }
      setState({
        speedBenchmark: {
          ...state.speedBenchmark,
          isRunning: false,
          phase: "COMPLETE",
          progressPct: 100,
          gaugeValue: maxDl,
          downloadMbps: maxDl,
          uploadMbps: maxUl,
          pingMs: pingMsVal,
          jitterMs: jitterMsVal,
        },
      });
      postStatusNotice(
        "success",
        "Speed & QoS Benchmark Complete",
        `Throughput: ${maxDl} Mbps down / ${maxUl} Mbps up · Ping: ${pingMsVal} ms`
      );
    }
  }, 200);
}

export function stopSpeedBenchmark() {
  if (benchmarkTimer) {
    clearInterval(benchmarkTimer);
    benchmarkTimer = null;
  }
  setState({
    speedBenchmark: {
      ...state.speedBenchmark,
      isRunning: false,
      phase: "IDLE",
      progressPct: 0,
    },
  });
}

export function clearPingStream() {
  setState({ pingStream: [] });
}

export async function clearDiscoveredDevices(onlySimulated = false) {
  try {
    const res = await netpulseApi.clearDevices(onlySimulated);
    await refreshAllNetworkData(state.activeInterface.interface_name);
    postStatusNotice(
      "success",
      "Devices Purged",
      `Removed ${res.deleted_count} ${onlySimulated ? "simulated " : ""}device(s) from database.`
    );
  } catch {
    postStatusNotice(
      "error",
      "Failed to Clear Devices",
      "Unable to clear devices from local database."
    );
  }
}

export function dismissNotice() {
  setState({ statusNotice: null });
}

export async function refreshAdminState() {
  try {
    const [overview, auth, devRes] = await Promise.all([
      netpulseApi.getAdminOverview(),
      netpulseApi.getAdminAuthStatus(),
      netpulseApi.getDevices(),
    ]);
    setState({
      adminOverview: overview,
      devices: devRes.devices,
      adminAuth: {
        authenticated: auth.authenticated,
        username: auth.username,
        role: auth.role,
        isDefaultPassword: auth.is_default_password,
      },
    });
  } catch {
    // ignore transient poll failure
  }
}

export async function unlockAdminSession(username: string, password: string) {
  const res = await netpulseApi.adminLogin(username, password);
  setStoredAdminToken(res.access_token);
  setState({
    adminAuth: {
      authenticated: true,
      username: res.user.username,
      role: res.user.role,
      isDefaultPassword: res.user.is_default_password,
    },
  });
  await refreshAdminState();
  postStatusNotice(
    "success",
    "Admin Controls Unlocked",
    `Signed in as ${res.user.username} (${res.user.role}).`
  );
  return res;
}

export function lockAdminSession() {
  setStoredAdminToken(null);
  setState({
    adminAuth: {
      authenticated: false,
      username: null,
      role: null,
      isDefaultPassword: state.adminAuth.isDefaultPassword,
    },
  });
  postStatusNotice("info", "Admin Session Locked", "Network control actions are now locked.");
}

export function setUiMode(mode: UiMode) {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(UI_MODE_STORAGE_KEY, mode);
    }
  } catch {
    // ignore storage restrictions
  }
  setState({ uiMode: mode });
}

/** Stable, non-reactive actions object for components that only trigger updates. */
export const netpulseActions = {
  setUiMode,
  refreshAllNetworkData,
  refreshAdminState,
  unlockAdminSession,
  lockAdminSession,
  selectInterface,
  triggerScan,
  clearDiscoveredDevices,
  runSpeedBenchmark,
  stopSpeedBenchmark,
  clearPingStream,
  dismissNotice,
  postStatusNotice,
};

function shallowEqual<T extends Record<string, unknown>>(a: T, b: T): boolean {
  if (Object.is(a, b)) return true;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (!Object.is(a[key], b[key])) return false;
  }
  return true;
}

/**
 * Fine-grained selector subscription backed by React 19 `useSyncExternalStore`.
 * Components only re-render when the selected value changes (`Object.is`),
 * preventing 2-second WebSocket telemetry ticks from re-rendering unrelated views.
 */
export function useNetPulseSelector<T>(selector: (s: GlobalStoreState) => T): T {
  useEffect(() => {
    ensureStoreInitialized();
  }, []);

  const serverSnapshotRef = useRef<{ initialized: boolean; value: T }>({
    initialized: false,
    value: undefined as T,
  });

  return useSyncExternalStore(
    subscribe,
    () => selector(getSnapshot()),
    () => {
      if (!serverSnapshotRef.current.initialized) {
        serverSnapshotRef.current = {
          initialized: true,
          value: selector(getServerSnapshot()),
        };
      }
      return serverSnapshotRef.current.value;
    }
  );
}

/**
 * Shallow-equality object selector for subscribing to multiple slices without
 * triggering re-renders when unrelated store keys update.
 */
export function useNetPulseShallow<T extends Record<string, unknown>>(
  selector: (s: GlobalStoreState) => T
): T {
  useEffect(() => {
    ensureStoreInitialized();
  }, []);

  const clientCacheRef = useRef<T | null>(null);
  const serverCacheRef = useRef<T | null>(null);

  return useSyncExternalStore(
    subscribe,
    () => {
      const next = selector(getSnapshot());
      if (clientCacheRef.current && shallowEqual(clientCacheRef.current, next)) {
        return clientCacheRef.current;
      }
      clientCacheRef.current = next;
      return next;
    },
    () => {
      if (serverCacheRef.current === null) {
        serverCacheRef.current = selector(getServerSnapshot());
      }
      return serverCacheRef.current;
    }
  );
}

/**
 * Full store hook (kept for backwards compatibility; prefer `useNetPulseSelector`
 * or `useNetPulseShallow` in high-churn components).
 */
export function useNetPulseStore() {
  useEffect(() => {
    ensureStoreInitialized();
  }, []);

  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return {
    ...snapshot,
    ...netpulseActions,
  };
}
