/**
 * Canonical TypeScript domain types shared across NetPulse frontend modules.
 */

export interface NetworkInterfaceInfo {
  interface_name: string;
  local_ip: string;
  netmask: string;
  mac_address: string;
  gateway_ip: string;
  subnet_cidr: string;
  true_cidr: string;
  network_address: string;
  broadcast_address: string;
  first_usable_ip: string;
  last_usable_ip: string;
  usable_hosts: number;
  is_large_subnet_capped: boolean;
  is_up: boolean;
  is_virtual: boolean;
  speed_mbps: number;
  score: number;
}

export type EffectiveAccessStatus =
  | "ALLOWED"
  | "EXEMPT_INFRA"
  | "DISCONNECTED"
  | "BLACKLISTED"
  | "QUARANTINED"
  | "SCHEDULE_BLOCKED"
  | "WHITELIST_DENIED";

export interface DeviceAdminPolicy {
  id?: number;
  ip_address: string;
  mac_address: string;
  custom_alias: string;
  owner_name: string;
  notes: string;
  acl_status: "NONE" | "WHITELISTED" | "BLACKLISTED" | "QUARANTINED";
  acl_reason: string;
  is_disconnected: boolean;
  disconnect_reason: string;
  disconnected_until: string | null;
  download_limit_kbps: number | null;
  upload_limit_kbps: number | null;
  burst_limit_kbps: number | null;
  data_cap_mb: number | null;
  static_dhcp_ip: string | null;
  schedule_enabled: boolean;
  allowed_start_hour: number | null;
  allowed_end_hour: number | null;
  allowed_days: string;
  last_enforced_driver: string;
  last_command_preview: string;
  effective_access: EffectiveAccessStatus;
  is_randomized_mac?: boolean;
  updated_at?: string;
}

export interface RouterGatewayConfig {
  driver_type: "SIMULATION" | "MIKROTIK_REST" | "OPENWRT_UBUS" | "LOCAL_FIREWALL";
  host: string;
  port: number;
  use_https: boolean;
  verify_ssl: boolean;
  username: string;
  has_password: boolean;
  acl_mode: "BLACKLIST" | "WHITELIST";
  auto_quarantine_rogue: boolean;
  default_disconnect_minutes: number;
  last_tested_at: string | null;
  last_test_ok: boolean;
  last_test_message: string;
  updated_at: string | null;
}

export interface DnsBlockRule {
  id: number;
  domain: string;
  category: "CUSTOM" | "MALWARE" | "ADS" | "SOCIAL" | "GAMING" | string;
  reason: string;
  is_active: boolean;
  created_at: string;
}

export interface AdminAuditLog {
  id: number;
  actor: string;
  action: string;
  target_ip: string;
  target_mac: string;
  driver_used: string;
  enforcement_mode: "LIVE" | "SIMULATED" | "LOCAL_HOST_ONLY" | "FAILED" | string;
  success: boolean;
  command_preview: string;
  details: string;
  created_at: string;
}

export interface AdminOverviewSummary {
  total_policies: number;
  disconnected_count: number;
  blacklisted_count: number;
  quarantined_count: number;
  whitelisted_count: number;
  throttled_count: number;
  scheduled_count: number;
  static_dhcp_count: number;
  dns_blocked_count: number;
}

export interface AdminOverviewResponse {
  auth_info: {
    username: string;
    role: string;
    is_default_password: boolean;
  };
  gateway: RouterGatewayConfig;
  summary: AdminOverviewSummary;
  policies: DeviceAdminPolicy[];
  dns_rules: DnsBlockRule[];
  audit_logs: AdminAuditLog[];
}

export interface AdminAuthState {
  authenticated: boolean;
  username: string | null;
  role: string | null;
  isDefaultPassword: boolean;
}

export interface DiscoveredDevice {
  id?: number;
  ip_address: string;
  mac_address: string;
  hostname: string;
  vendor: string;
  os_guess: string;
  interface_name: string;
  subnet_cidr: string;
  is_online: boolean;
  is_gateway: boolean;
  is_local_host: boolean;
  discovery_method: string;
  last_rtt_ms: number | null;
  open_ports_summary: string;
  first_seen?: string;
  last_seen?: string;
  admin_policy?: DeviceAdminPolicy;
}

export interface HostQoSStats {
  id?: number;
  ip_address: string;
  hostname: string;
  packets_sent: number;
  packets_received: number;
  packet_loss_pct: number;
  min_latency_ms: number;
  avg_latency_ms: number;
  max_latency_ms: number;
  jitter_ms: number;
  last_ttl: number | null;
  ping_method: string;
  updated_at?: string;
}

export interface PingSequenceReply {
  ip_address: string;
  hostname: string;
  seq: number;
  count: number;
  bytes: number;
  rtt_ms: number | null;
  ttl: number | null;
  status: "SUCCESS" | "TIMEOUT" | "ERROR";
  protocol: string;
  timestamp: string;
}

export interface PortScanResult {
  id?: number;
  ip_address: string;
  port: number;
  protocol: string;
  state: string;
  service_name: string;
  banner: string;
  osi_layer: string;
  risk_level: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  scanned_at?: string;
}

export interface PacketDissection {
  index: number;
  timestamp: string;
  length: number;
  protocol: string;
  src_ip: string;
  dst_ip: string;
  src_mac: string;
  dst_mac: string;
  src_port: number | null;
  dst_port: number | null;
  info: string;
  osi_layers: {
    layer_2_datalink: Record<string, unknown>;
    layer_3_network: Record<string, unknown>;
    layer_4_transport: Record<string, unknown>;
    layer_7_application: Record<string, unknown>;
  };
  hex_dump: string;
}

export interface PcapCaptureSession {
  id: number;
  filename: string;
  file_path: string;
  interface_name: string;
  bpf_filter: string;
  packet_count: number;
  capture_source: string;
  protocol_breakdown_json: string;
  created_at: string;
}

export interface SecurityAlert {
  id?: number;
  category: "CONNECTIVITY" | "AVAILABILITY" | "FIREWALL" | "AUTHENTICATION";
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  target_ip: string;
  hostname: string;
  title: string;
  description: string;
  recommendation: string;
  remediation_command: string;
  is_resolved: boolean;
  created_at?: string;
}

export interface DiagnosticReportMeta {
  id: number;
  created_at: string;
  title: string;
  interface_name: string;
  local_ip: string;
  subnet_cidr: string;
  gateway_ip: string;
  total_devices: number;
  online_devices: number;
  avg_subnet_latency_ms: number;
  max_subnet_latency_ms: number;
  overall_packet_loss_pct: number;
  health_score: number;
  security_grade: string;
  summary_text: string;
  report_payload_json: string;
  pdf_path: string;
}

export interface EmailAlertLog {
  id: number;
  recipient_email: string;
  subject: string;
  body_preview: string;
  alert_category: string;
  delivery_mode: string;
  created_at: string;
}

export interface SystemHealthResponse {
  status: string;
  service: string;
  version: string;
  database: {
    mode: string;
    provider: string;
    database_url_masked: string;
    connected: boolean;
    cloud_configured: boolean;
    error: string | null;
    storage_dir?: string;
  };
  packet_engine: {
    npcap_installed: boolean;
    mode: string;
    wireshark_desktop_available: boolean;
  };
  realtime_monitoring: {
    enabled: boolean;
    interval_seconds: number;
    active_ws_clients: number;
  };
  network_status?: {
    internet_reachable: boolean;
    connection_state: "WAN_ONLINE" | "LAN_ONLY" | "LOOPBACK_OFFLINE" | string;
    outbound_ip: string | null;
    hostname: string;
  };
  active_interface: NetworkInterfaceInfo;
}

export interface TelemetryPoint {
  time: string;
  avg_rtt_ms: number;
  max_rtt_ms: number;
  jitter_ms: number;
  tx_kbps: number;
  rx_kbps: number;
}

export interface StatusNotice {
  id: string;
  type: "info" | "success" | "warning" | "error";
  title: string;
  message: string;
  timestamp: string;
}

export interface SpeedBenchmarkState {
  isRunning: boolean;
  phase: "IDLE" | "PING" | "DOWNLOAD" | "UPLOAD" | "COMPLETE";
  progressPct: number;
  gaugeValue: number;
  downloadMbps: number;
  uploadMbps: number;
  pingMs: number;
  jitterMs: number;
  serverName: string;
  locationLabel: string;
}

export type ConnectionStateMode =
  | "FULL_ONLINE"
  | "LAN_ONLY"
  | "BACKEND_OFFLINE"
  | "NETWORK_OFFLINE"
  | "RECONNECTING";
