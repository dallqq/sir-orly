"use client";

import { MotionCollapse, SPRING_SNAPPY } from "@/components/ui/MotionPrimitives";
import { netpulseApi } from "@/lib/api";
import {
  lockAdminSession,
  postStatusNotice,
  refreshAdminState,
  unlockAdminSession,
  useNetPulseShallow,
} from "@/store/useNetPulseStore";
import type { DiscoveredDevice } from "@/types/netpulse";
import { motion } from "motion/react";
import React, { useState } from "react";

function formatMbps(kbps: number | null | undefined): string {
  if (!kbps || kbps <= 0) return "";
  const mbps = kbps / 1000;
  return Number.isInteger(mbps) ? String(mbps) : mbps.toFixed(1);
}

function getAccessBadgeStyle(access: string): { label: string; cls: string } {
  switch (access) {
    case "DISCONNECTED":
      return { label: "Disconnected", cls: "bg-rose-50 text-rose-700 border-rose-200" };
    case "BLACKLISTED":
      return { label: "Blacklisted", cls: "bg-rose-50 text-rose-700 border-rose-200" };
    case "QUARANTINED":
      return { label: "Quarantined", cls: "bg-amber-50 text-amber-700 border-amber-200" };
    case "SCHEDULE_BLOCKED":
      return { label: "Schedule Blocked", cls: "bg-amber-50 text-amber-700 border-amber-200" };
    case "WHITELIST_DENIED":
      return { label: "Not Whitelisted", cls: "bg-slate-100 text-slate-700 border-slate-200" };
    case "EXEMPT_INFRA":
      return { label: "Protected Infra", cls: "bg-blue-50 text-blue-700 border-blue-200" };
    default:
      return { label: "Allowed", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
  }
}

export function DeviceAdminControls({ device }: { device: DiscoveredDevice }) {
  const formKey = `${device.ip_address}:${device.admin_policy?.updated_at ?? "none"}`;
  return <DeviceAdminControlsInner key={formKey} device={device} />;
}

function DeviceAdminControlsInner({ device }: { device: DiscoveredDevice }) {
  const { adminAuth, adminOverview } = useNetPulseShallow((s) => ({
    adminAuth: s.adminAuth,
    adminOverview: s.adminOverview,
  }));

  const policy = device.admin_policy;
  const isProtected = device.is_gateway || device.is_local_host;
  const effectiveAccess = policy?.effective_access || (isProtected ? "EXEMPT_INFRA" : "ALLOWED");
  const accessBadge = getAccessBadgeStyle(effectiveAccess);

  const [showUnlock, setShowUnlock] = useState(false);
  const [loginUser, setLoginUser] = useState("admin");
  const [loginPass, setLoginPass] = useState("");
  const [busy, setBusy] = useState(false);

  // Compact bandwidth + cooldown state initialized cleanly per device/policy key
  const [cooldownMins, setCooldownMins] = useState<number>(15);
  const [dlMbps, setDlMbps] = useState<string>(formatMbps(policy?.download_limit_kbps));
  const [ulMbps, setUlMbps] = useState<string>(formatMbps(policy?.upload_limit_kbps));

  // Collapsible "More Options" drawer (closed by default so UI stays clean)
  const [moreOpen, setMoreOpen] = useState(false);
  const [alias, setAlias] = useState<string>(policy?.custom_alias || "");
  const [owner, setOwner] = useState<string>(policy?.owner_name || "");
  const [staticIp, setStaticIp] = useState<string>(policy?.static_dhcp_ip || device.ip_address);
  const [dataCapMb, setDataCapMb] = useState<string>(
    policy?.data_cap_mb ? String(policy.data_cap_mb) : ""
  );
  const [schedEnabled, setSchedEnabled] = useState<boolean>(Boolean(policy?.schedule_enabled));
  const [startHour, setStartHour] = useState<number>(policy?.allowed_start_hour ?? 8);
  const [endHour, setEndHour] = useState<number>(policy?.allowed_end_hour ?? 22);
  const [lastCmd, setLastCmd] = useState<string>(policy?.last_command_preview || "");
  const [lastWarning, setLastWarning] = useState<string>("");

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await unlockAdminSession(loginUser, loginPass);
      setLoginPass("");
      setShowUnlock(false);
    } catch (err: unknown) {
      postStatusNotice(
        "error",
        "Admin Sign-In Failed",
        err instanceof Error ? err.message : "Invalid credentials."
      );
    } finally {
      setBusy(false);
    }
  };

  const runAction = async (
    label: string,
    fn: () => Promise<{ message?: string; command_preview?: string; warnings?: string[] }>
  ) => {
    setBusy(true);
    setLastWarning("");
    try {
      const res = await fn();
      if (res.command_preview) setLastCmd(res.command_preview);
      if (res.warnings && res.warnings.length > 0) setLastWarning(res.warnings[0]);
      await refreshAdminState();
      postStatusNotice("success", label, res.message || `Updated policy for ${device.ip_address}.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Action failed.";
      if (msg.toLowerCase().includes("authentication required") || msg.toLowerCase().includes("expired")) {
        lockAdminSession();
        setShowUnlock(true);
      }
      postStatusNotice("error", `${label} Failed`, msg);
    } finally {
      setBusy(false);
    }
  };

  const handleApplyBandwidth = () => {
    const dlVal = Math.round(Number(dlMbps) * 1000);
    const ulVal = Math.round(Number(ulMbps || dlMbps) * 1000);
    if (!Number.isFinite(dlVal) || dlVal < 64 || !Number.isFinite(ulVal) || ulVal < 64) {
      postStatusNotice("warning", "Invalid Speed Cap", "Enter download/upload speed >= 0.1 Mbps.");
      return;
    }
    const parsedCap = dataCapMb.trim() ? parseInt(dataCapMb.trim(), 10) : null;
    runAction("Bandwidth Cap Applied", () =>
      netpulseApi.setBandwidthLimit(device.ip_address, {
        download_limit_kbps: dlVal,
        upload_limit_kbps: ulVal,
        data_cap_mb: parsedCap && Number.isFinite(parsedCap) ? parsedCap : null,
      })
    );
  };

  const handleSaveMeta = (bindDhcpNow: boolean) => {
    runAction(bindDhcpNow ? "Static DHCP Bound" : "Device Options Saved", () =>
      netpulseApi.updateDeviceMeta(device.ip_address, {
        custom_alias: alias,
        owner_name: owner,
        static_dhcp_ip: staticIp,
        bind_static_dhcp_now: bindDhcpNow,
        schedule_enabled: isProtected ? false : schedEnabled,
        allowed_start_hour: startHour,
        allowed_end_hour: endHour,
      })
    );
  };

  const handleWol = () => {
    runAction("Wake-on-LAN Sent", async () => {
      const res = await netpulseApi.sendWakeOnLan({
        mac_address: device.mac_address,
        ip_address: device.ip_address,
      });
      return {
        message: `Sent ${res.packet_bytes}-byte magic packet to ${res.mac_address} (${res.sent_to.join(", ")}).`,
        command_preview: `wol ${res.mac_address}`,
      };
    });
  };

  const isDisconnected = Boolean(policy?.is_disconnected);
  const aclStatus = policy?.acl_status || "NONE";
  const hasBandwidthCap = Boolean(policy?.download_limit_kbps || policy?.upload_limit_kbps);
  const driverLabel = adminOverview?.gateway.driver_type || "SIMULATION";

  return (
    <div className="pt-4 mt-2 border-t border-slate-100 space-y-3">
      {/* Compact Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-heading font-semibold uppercase tracking-wider text-slate-400">
            Admin Control
          </span>
          <span className="text-[10px] font-typewriter text-slate-400 truncate">
            · {driverLabel === "SIMULATION" ? "Sim" : driverLabel.replace("_REST", "").replace("_UBUS", "")}
          </span>
        </div>
        <span
          className={`px-2 py-0.5 rounded-full border text-[10px] font-typewriter font-medium shrink-0 ${accessBadge.cls}`}
        >
          {accessBadge.label}
        </span>
      </div>

      {/* Locked State: Minimal Single-Button Unlock */}
      {!adminAuth.authenticated ? (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setShowUnlock((v) => !v)}
            className="np-press w-full py-2 px-3 rounded-2xl bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200/90 text-xs font-heading font-medium text-slate-700 flex items-center justify-between cursor-pointer transition-colors"
          >
            <span className="inline-flex items-center gap-1.5">
              <svg className="w-3.5 h-3.5 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              <span>Unlock Admin Controls</span>
            </span>
            <span className="text-[10px] text-slate-400 font-typewriter">
              {showUnlock ? "Close" : "Sign in"}
            </span>
          </button>

          <MotionCollapse isOpen={showUnlock}>
            <form
              onSubmit={handleUnlock}
              className="p-3 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 space-y-2 text-xs"
            >
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                  placeholder="Username"
                  aria-label="Admin Username"
                  className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-typewriter text-slate-800 focus:outline-none focus:border-blue-500"
                />
                <input
                  type="password"
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="Password"
                  aria-label="Admin Password"
                  className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-typewriter text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
              {adminAuth.isDefaultPassword && (
                <div className="text-[10px] text-slate-400 font-typewriter">
                  Default local credentials: <span className="text-slate-600">admin / netpulse-admin</span>
                </div>
              )}
              <button
                type="submit"
                disabled={busy || !loginPass}
                className="np-press w-full py-1.5 rounded-full bg-[#141B2D] hover:bg-slate-800 disabled:opacity-50 text-white font-heading font-semibold text-xs cursor-pointer"
              >
                {busy ? "Verifying..." : "Unlock Session"}
              </button>
            </form>
          </MotionCollapse>
        </div>
      ) : isProtected ? (
        /* Protected Gateway / Local Host Guardrail */
        <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-100 text-[11px] text-blue-800 space-y-1.5">
          <div className="font-heading font-semibold">Self-Lockout Guard Active</div>
          <p className="text-blue-700/90 leading-relaxed">
            This host is your {device.is_gateway ? "Default Gateway" : "Local NetPulse Host"} and cannot be disconnected, blacklisted, or throttled.
          </p>
        </div>
      ) : (
        /* Unlocked Active Host Controls (Clean & Minimal) */
        <div className="space-y-3 text-xs">
          {/* 1. Disconnect / Reconnect + Cooldown */}
          <div className="flex items-center gap-1.5">
            {isDisconnected ? (
              <motion.button
                type="button"
                disabled={busy}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_SNAPPY}
                onClick={() =>
                  runAction("User Reconnected", () =>
                    netpulseApi.reconnectClient(device.ip_address)
                  )
                }
                className="flex-1 py-2 px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-heading font-semibold text-xs cursor-pointer"
              >
                Reconnect User
              </motion.button>
            ) : (
              <>
                <motion.button
                  type="button"
                  disabled={busy}
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING_SNAPPY}
                  onClick={() =>
                    runAction("User Disconnected", () =>
                      netpulseApi.disconnectClient(device.ip_address, {
                        duration_minutes: cooldownMins,
                        reason: "Admin disconnect from Discovery panel",
                      })
                    )
                  }
                  className="flex-1 py-2 px-3 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-heading font-semibold text-xs cursor-pointer"
                >
                  Disconnect
                </motion.button>
                <select
                  aria-label="Disconnect Cooldown"
                  value={cooldownMins}
                  onChange={(e) => setCooldownMins(Number(e.target.value))}
                  className="bg-[#F8FAFC] border border-slate-200 rounded-full px-2.5 py-2 text-[11px] font-typewriter text-slate-700 cursor-pointer"
                  title="Cooldown duration before auto-reconnect"
                >
                  <option value={15}>15m</option>
                  <option value={60}>1h</option>
                  <option value={1440}>24h</option>
                  <option value={0}>Manual</option>
                </select>
              </>
            )}
          </div>

          {/* 2. Whitelist / Blacklist Quick Toggles */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(
                  aclStatus === "WHITELISTED" ? "Removed from Whitelist" : "Whitelisted Host",
                  () =>
                    netpulseApi.setDeviceAcl({
                      ip_address: device.ip_address,
                      mac_address: device.mac_address,
                      acl_status: aclStatus === "WHITELISTED" ? "NONE" : "WHITELISTED",
                      reason: "Approved via Discovery panel",
                    })
                )
              }
              className={`np-press py-1.5 px-2.5 rounded-full font-heading font-semibold text-[11px] border cursor-pointer transition-colors ${
                aclStatus === "WHITELISTED"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-emerald-50/80 hover:bg-emerald-100 text-emerald-700 border-emerald-200/80"
              }`}
            >
              {aclStatus === "WHITELISTED" ? "✓ Whitelisted" : "Whitelist"}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(
                  aclStatus === "BLACKLISTED" || aclStatus === "QUARANTINED"
                    ? "Unblocked Host"
                    : "Blacklisted Host",
                  () =>
                    netpulseApi.setDeviceAcl({
                      ip_address: device.ip_address,
                      mac_address: device.mac_address,
                      acl_status:
                        aclStatus === "BLACKLISTED" || aclStatus === "QUARANTINED"
                          ? "NONE"
                          : "BLACKLISTED",
                      reason: "Blocked via Discovery panel",
                    })
                )
              }
              className={`np-press py-1.5 px-2.5 rounded-full font-heading font-semibold text-[11px] border cursor-pointer transition-colors ${
                aclStatus === "BLACKLISTED" || aclStatus === "QUARANTINED"
                  ? "bg-rose-600 text-white border-rose-600"
                  : "bg-rose-50/80 hover:bg-rose-100 text-rose-700 border-rose-200/80"
              }`}
            >
              {aclStatus === "BLACKLISTED" || aclStatus === "QUARANTINED"
                ? "✕ Blocked"
                : "Blacklist"}
            </button>
          </div>

          {/* 3. Compact Bandwidth Cap */}
          <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-heading font-semibold text-slate-600">
                Bandwidth Limit (Mbps)
              </span>
              <div className="flex items-center gap-1">
                {[5, 10, 25, 50].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setDlMbps(String(preset));
                      setUlMbps(String(Math.max(2, Math.round(preset / 2))));
                    }}
                    className="px-1.5 py-0.5 rounded-md bg-white hover:bg-blue-50 border border-slate-200 text-[10px] font-typewriter text-slate-600 hover:text-blue-600 cursor-pointer"
                  >
                    {preset}M
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min="0.1"
                step="0.5"
                value={dlMbps}
                onChange={(e) => setDlMbps(e.target.value)}
                placeholder="↓ Down"
                aria-label="Download Limit Mbps"
                className="w-full min-w-0 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-typewriter text-slate-800 focus:outline-none focus:border-blue-500"
              />
              <input
                type="number"
                min="0.1"
                step="0.5"
                value={ulMbps}
                onChange={(e) => setUlMbps(e.target.value)}
                placeholder="↑ Up"
                aria-label="Upload Limit Mbps"
                className="w-full min-w-0 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-typewriter text-slate-800 focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleApplyBandwidth}
                className="np-press px-3 py-1.5 rounded-xl bg-[#141B2D] hover:bg-slate-800 disabled:opacity-50 text-white font-heading font-semibold text-[11px] shrink-0 cursor-pointer"
              >
                Cap
              </button>
              {hasBandwidthCap && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction("Bandwidth Cap Cleared", () =>
                      netpulseApi.clearBandwidthLimit(device.ip_address)
                    )
                  }
                  className="np-press px-2 py-1.5 rounded-xl bg-slate-200/80 hover:bg-slate-300 text-slate-700 font-heading font-medium text-[11px] shrink-0 cursor-pointer"
                  title="Remove bandwidth limit"
                >
                  ×
                </button>
              )}
            </div>
          </div>

          {/* 4. Collapsible More Admin Options (Alias, DHCP, Schedule, Data Cap, WoL) */}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className="w-full flex items-center justify-between text-[11px] font-heading font-medium text-slate-500 hover:text-slate-900 pt-0.5 cursor-pointer"
          >
            <span>More Admin Options (Alias, DHCP, Schedule, WoL)</span>
            <span>{moreOpen ? "▴" : "▾"}</span>
          </button>

          <MotionCollapse isOpen={moreOpen}>
            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 space-y-2.5 text-[11px]">
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  placeholder="Alias (e.g. Unit 204)"
                  className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 font-heading text-slate-800 focus:outline-none focus:border-blue-500"
                />
                <input
                  type="text"
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                  placeholder="Owner / Subscriber"
                  className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 font-heading text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={staticIp}
                  onChange={(e) => setStaticIp(e.target.value)}
                  placeholder="Static DHCP IP"
                  className="flex-1 min-w-0 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 font-typewriter text-slate-800 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveMeta(true)}
                  className="np-press px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-heading font-semibold shrink-0 cursor-pointer"
                >
                  Bind DHCP
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <label className="inline-flex items-center gap-1.5 text-slate-600 font-heading cursor-pointer">
                  <input
                    type="checkbox"
                    checked={schedEnabled}
                    onChange={(e) => setSchedEnabled(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Allowed Hours</span>
                </label>
                <div className="flex items-center gap-1 font-typewriter">
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={startHour}
                    onChange={(e) => setStartHour(Number(e.target.value))}
                    className="w-12 bg-white border border-slate-200 rounded-lg px-1.5 py-1 text-center text-slate-800"
                  />
                  <span className="text-slate-400">–</span>
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={endHour}
                    onChange={(e) => setEndHour(Number(e.target.value))}
                    className="w-12 bg-white border border-slate-200 rounded-lg px-1.5 py-1 text-center text-slate-800"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 font-heading">Data Cap (MB)</span>
                <input
                  type="number"
                  min={1}
                  value={dataCapMb}
                  onChange={(e) => setDataCapMb(e.target.value)}
                  placeholder="Optional"
                  className="w-28 bg-white border border-slate-200 rounded-lg px-2 py-1 font-typewriter text-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveMeta(false)}
                  className="np-press py-1.5 px-3 rounded-full bg-[#141B2D] hover:bg-slate-800 text-white font-heading font-semibold cursor-pointer"
                >
                  Save Options
                </button>
                <button
                  type="button"
                  disabled={busy || !device.mac_address || device.mac_address === "00:00:00:00:00:00"}
                  onClick={handleWol}
                  className="np-press py-1.5 px-3 rounded-full bg-blue-50 hover:bg-blue-100 disabled:opacity-40 text-blue-700 font-heading font-semibold cursor-pointer"
                  title="Broadcast 102-byte UDP Wake-on-LAN Magic Packet"
                >
                  Wake-on-LAN
                </button>
              </div>
            </div>
          </MotionCollapse>

          {/* Randomized MAC Warning or Last Enforcement CLI Preview */}
          {(lastWarning || policy?.is_randomized_mac) && (
            <div className="p-2.5 rounded-xl bg-amber-50/90 border border-amber-200/80 text-[10px] text-amber-800 leading-relaxed">
              {lastWarning ||
                "Randomized/private MAC detected — prefer Whitelist Mode if enforcing strict access control."}
            </div>
          )}

          {lastCmd && (
            <code className="block text-[10px] font-mono text-slate-600 bg-[#F8FAFC] px-2.5 py-2 rounded-xl border border-slate-200/80 break-all">
              {lastCmd}
            </code>
          )}
        </div>
      )}
    </div>
  );
}
