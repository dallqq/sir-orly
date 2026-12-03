"use client";

import { EASE_OUT_EXPO, MotionCollapse, SPRING_SNAPPY } from "@/components/ui/MotionPrimitives";
import { SegmentedPillControl } from "@/components/ui/SegmentedPillControl";
import { netpulseApi, setStoredAdminToken } from "@/lib/api";
import {
  lockAdminSession,
  postStatusNotice,
  refreshAdminState,
  unlockAdminSession,
  useNetPulseShallow,
} from "@/store/useNetPulseStore";
import { motion } from "motion/react";
import React, { useState } from "react";

type ControlTab = "acl" | "gateway" | "audit" | "auth";

export function NetworkControlPanel() {
  const { adminOverview, adminAuth } = useNetPulseShallow((s) => ({
    adminOverview: s.adminOverview,
    adminAuth: s.adminAuth,
  }));

  const [tab, setTab] = useState<ControlTab>("acl");
  const [busy, setBusy] = useState(false);

  // Auth form state
  const [loginUser, setLoginUser] = useState("admin");
  const [loginPass, setLoginPass] = useState("");
  const [currPass, setCurrPass] = useState("");
  const [newPass, setNewPass] = useState("");

  // ACL & DNS state
  const [autoWhitelistOnSwitch, setAutoWhitelistOnSwitch] = useState(true);
  const [dnsDomain, setDnsDomain] = useState("");
  const [dnsCategory, setDnsCategory] = useState("CUSTOM");

  // Gateway form state (null drafts fall back cleanly to live server config)
  const gw = adminOverview?.gateway;
  const [draftDriverType, setDraftDriverType] = useState<string | null>(null);
  const [draftGwHost, setDraftGwHost] = useState<string | null>(null);
  const [draftGwPort, setDraftGwPort] = useState<number | null>(null);
  const [draftGwHttps, setDraftGwHttps] = useState<boolean | null>(null);
  const [draftGwUser, setDraftGwUser] = useState<string | null>(null);
  const [gwPass, setGwPass] = useState<string>("");
  const [gwTestMsg, setGwTestMsg] = useState<string>("");

  const driverType = draftDriverType ?? gw?.driver_type ?? "SIMULATION";
  const gwHost = draftGwHost ?? gw?.host ?? "192.168.88.1";
  const gwPort = draftGwPort ?? gw?.port ?? 443;
  const gwHttps = draftGwHttps ?? gw?.use_https ?? true;
  const gwUser = draftGwUser ?? gw?.username ?? "admin";

  const requireUnlocked = (): boolean => {
    if (!adminAuth.authenticated) {
      setTab("auth");
      postStatusNotice(
        "warning",
        "Admin Unlock Required",
        "Sign in under Admin Auth to modify gateway, ACL, or DNS policies."
      );
      return false;
    }
    return true;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await unlockAdminSession(loginUser, loginPass);
      setLoginPass("");
    } catch (err: unknown) {
      postStatusNotice(
        "error",
        "Sign-In Failed",
        err instanceof Error ? err.message : "Invalid admin credentials."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireUnlocked()) return;
    setBusy(true);
    try {
      const res = await netpulseApi.changeAdminPassword(currPass, newPass);
      setStoredAdminToken(res.access_token);
      setCurrPass("");
      setNewPass("");
      await refreshAdminState();
      postStatusNotice("success", "Password Updated", res.message);
    } catch (err: unknown) {
      postStatusNotice(
        "error",
        "Password Update Failed",
        err instanceof Error ? err.message : "Could not change password."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchAclMode = async (mode: "BLACKLIST" | "WHITELIST") => {
    if (!requireUnlocked()) return;
    setBusy(true);
    try {
      const res = await netpulseApi.updateGatewayConfig({
        acl_mode: mode,
        auto_whitelist_online: mode === "WHITELIST" ? autoWhitelistOnSwitch : false,
      });
      await refreshAdminState();
      postStatusNotice(
        "success",
        `ACL Mode: ${mode}`,
        res.warnings?.[0] || `Switched global policy to ${mode} mode.`
      );
    } catch (err: unknown) {
      postStatusNotice("error", "ACL Mode Failed", err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleRogueGuard = async () => {
    if (!requireUnlocked()) return;
    setBusy(true);
    try {
      const nextVal = !(gw?.auto_quarantine_rogue ?? false);
      await netpulseApi.updateGatewayConfig({ auto_quarantine_rogue: nextVal });
      await refreshAdminState();
      postStatusNotice(
        "success",
        "Rogue Auto-Quarantine Updated",
        nextVal
          ? "Unrecognized devices found during scans will be auto-quarantined."
          : "Rogue Auto-Quarantine disabled."
      );
    } catch (err: unknown) {
      postStatusNotice("error", "Update Failed", err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  };

  const handleAddDns = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireUnlocked() || !dnsDomain.trim()) return;
    setBusy(true);
    try {
      const res = await netpulseApi.addDnsBlock({
        domain: dnsDomain.trim(),
        category: dnsCategory,
      });
      setDnsDomain("");
      await refreshAdminState();
      postStatusNotice("success", "Domain Blocked", res.message);
    } catch (err: unknown) {
      postStatusNotice("error", "DNS Block Failed", err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveDns = async (domain: string) => {
    if (!requireUnlocked()) return;
    setBusy(true);
    try {
      await netpulseApi.removeDnsBlock(domain);
      await refreshAdminState();
      postStatusNotice("success", "Domain Unblocked", `Removed ${domain} from DNS sinkhole.`);
    } catch (err: unknown) {
      postStatusNotice("error", "Unblock Failed", err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveGateway = async () => {
    if (!requireUnlocked()) return;
    setBusy(true);
    setGwTestMsg("");
    try {
      await netpulseApi.updateGatewayConfig({
        driver_type: driverType,
        host: gwHost,
        port: Number(gwPort),
        use_https: gwHttps,
        username: gwUser,
        ...(gwPass ? { password: gwPass } : {}),
      });
      setGwPass("");
      setDraftDriverType(null);
      setDraftGwHost(null);
      setDraftGwPort(null);
      setDraftGwHttps(null);
      setDraftGwUser(null);
      await refreshAdminState();
      postStatusNotice("success", "Gateway Config Saved", `Active enforcement driver: ${driverType}.`);
    } catch (err: unknown) {
      postStatusNotice("error", "Save Failed", err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  };

  const handleTestGateway = async () => {
    if (!requireUnlocked()) return;
    setBusy(true);
    try {
      const res = await netpulseApi.testGatewayConnection();
      setGwTestMsg(res.message);
      await refreshAdminState();
      postStatusNotice(res.success ? "success" : "warning", "Gateway Test", res.message);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gateway test failed.";
      setGwTestMsg(msg);
      postStatusNotice("error", "Gateway Test Failed", msg);
    } finally {
      setBusy(false);
    }
  };

  const summary = adminOverview?.summary;
  const activePolicies = (adminOverview?.policies || []).filter(
    (p) =>
      p.is_disconnected ||
      p.acl_status !== "NONE" ||
      Boolean(p.download_limit_kbps) ||
      p.schedule_enabled
  );
  const dnsRules = adminOverview?.dns_rules || [];
  const auditLogs = adminOverview?.audit_logs || [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
      className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-8 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-heading font-semibold text-slate-900">
              Network &amp; ISP Admin Control
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-typewriter font-medium ${
                adminAuth.authenticated
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  adminAuth.authenticated ? "bg-emerald-500" : "bg-slate-400"
                }`}
              />
              {adminAuth.authenticated ? `Admin: ${adminAuth.username}` : "Locked"}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-typewriter font-medium">
              {gw?.driver_type || "SIMULATION"} · {gw?.acl_mode || "BLACKLIST"}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Access lists, bandwidth policies, DNS blocking, gateway drivers &amp; audit trail. Per-device controls live in LAN Discovery.
          </p>
        </div>

        <SegmentedPillControl
          size="sm"
          options={[
            { id: "acl" as const, label: "Access & DNS", count: activePolicies.length + dnsRules.length },
            { id: "gateway" as const, label: "Gateway" },
            { id: "audit" as const, label: "Audit", count: auditLogs.length },
            { id: "auth" as const, label: adminAuth.authenticated ? "Auth" : "Unlock" },
          ]}
          value={tab}
          onChange={(v) => setTab(v)}
        />
      </div>

      {/* TAB 1: ACCESS CONTROL & DNS BLOCKING */}
      {tab === "acl" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            {/* Global Mode & Rogue Guard */}
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-heading font-semibold text-slate-800">
                    Global Access Control Mode
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Blacklist allows all except blocked; Whitelist enforces strict approved-only NAC.
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSwitchAclMode("BLACKLIST")}
                    className={`np-press px-3 py-1.5 rounded-full text-[11px] font-heading font-semibold cursor-pointer ${
                      (gw?.acl_mode || "BLACKLIST") === "BLACKLIST"
                        ? "bg-[#141B2D] text-white"
                        : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    Blacklist Mode
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSwitchAclMode("WHITELIST")}
                    className={`np-press px-3 py-1.5 rounded-full text-[11px] font-heading font-semibold cursor-pointer ${
                      gw?.acl_mode === "WHITELIST"
                        ? "bg-blue-600 text-white"
                        : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    Whitelist Mode
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/70">
                <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoWhitelistOnSwitch}
                    onChange={(e) => setAutoWhitelistOnSwitch(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Auto-whitelist currently online devices when enabling Whitelist Mode</span>
                </label>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleToggleRogueGuard}
                  className={`np-press px-3 py-1 rounded-full text-[11px] font-heading font-semibold cursor-pointer border ${
                    gw?.auto_quarantine_rogue
                      ? "bg-amber-500 text-white border-amber-500"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  Rogue Auto-Quarantine: {gw?.auto_quarantine_rogue ? "ON" : "OFF"}
                </button>
              </div>
            </div>

            {/* Active Device Policies Compact List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-heading font-semibold text-slate-800">
                  Active Host Policies ({activePolicies.length})
                </span>
                <span className="text-[11px] font-typewriter text-slate-400">
                  {summary?.disconnected_count || 0} kicked · {summary?.blacklisted_count || 0} blocked · {summary?.throttled_count || 0} capped
                </span>
              </div>

              {activePolicies.length === 0 ? (
                <div className="p-5 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 text-center text-xs text-slate-400">
                  No host restrictions active. Select any device on the <strong>LAN Devices</strong> page to disconnect, cap speed, whitelist, or blacklist it.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 overflow-hidden bg-white max-h-60 overflow-y-auto custom-scrollbar">
                  {activePolicies.map((pol) => (
                    <div
                      key={pol.ip_address}
                      className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-slate-50/70"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-typewriter">
                          <span className="font-semibold text-slate-900">{pol.ip_address}</span>
                          {pol.custom_alias && (
                            <span className="font-heading text-slate-500 text-[11px]">
                              ({pol.custom_alias})
                            </span>
                          )}
                          {pol.is_disconnected && (
                            <span className="px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px]">
                              KICKED
                            </span>
                          )}
                          {pol.acl_status !== "NONE" && (
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                                pol.acl_status === "WHITELISTED"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : pol.acl_status === "QUARANTINED"
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {pol.acl_status}
                            </span>
                          )}
                          {pol.download_limit_kbps && (
                            <span className="px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px]">
                              {(pol.download_limit_kbps / 1000).toFixed(1)}/{((pol.upload_limit_kbps || 0) / 1000).toFixed(1)}M
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {pol.is_disconnected && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              if (!requireUnlocked()) return;
                              await netpulseApi.reconnectClient(pol.ip_address);
                              await refreshAdminState();
                            }}
                            className="np-press px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-heading font-semibold cursor-pointer"
                          >
                            Reconnect
                          </button>
                        )}
                        {pol.acl_status !== "NONE" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              if (!requireUnlocked()) return;
                              await netpulseApi.setDeviceAcl({
                                ip_address: pol.ip_address,
                                acl_status: "NONE",
                              });
                              await refreshAdminState();
                            }}
                            className="np-press px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-heading font-medium cursor-pointer"
                          >
                            Clear ACL
                          </button>
                        )}
                        {pol.download_limit_kbps && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              if (!requireUnlocked()) return;
                              await netpulseApi.clearBandwidthLimit(pol.ip_address);
                              await refreshAdminState();
                            }}
                            className="np-press px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-heading font-medium cursor-pointer"
                          >
                            Uncap
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 5 cols: DNS Domain Blocker */}
          <div className="lg:col-span-5 p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 space-y-3 text-xs">
            <div>
              <div className="font-heading font-semibold text-slate-800">
                DNS Domain Blocker ({dnsRules.length})
              </div>
              <p className="text-[11px] text-slate-400">
                Sinkhole domains to <span className="font-typewriter">0.0.0.0</span> on gateway DNS.
              </p>
            </div>

            <form onSubmit={handleAddDns} className="flex items-center gap-1.5">
              <input
                type="text"
                value={dnsDomain}
                onChange={(e) => setDnsDomain(e.target.value)}
                placeholder="e.g. tiktok.com"
                className="flex-1 min-w-0 bg-white border border-slate-200 rounded-full px-3 py-1.5 font-typewriter text-xs text-slate-800 focus:outline-none focus:border-blue-500"
              />
              <select
                aria-label="DNS Category"
                value={dnsCategory}
                onChange={(e) => setDnsCategory(e.target.value)}
                className="bg-white border border-slate-200 rounded-full px-2.5 py-1.5 text-[11px] font-heading text-slate-700 cursor-pointer"
              >
                <option value="CUSTOM">Custom</option>
                <option value="SOCIAL">Social</option>
                <option value="GAMING">Gaming</option>
                <option value="ADS">Ads</option>
                <option value="MALWARE">Malware</option>
              </select>
              <button
                type="submit"
                disabled={busy || !dnsDomain.trim()}
                className="np-press px-3.5 py-1.5 rounded-full bg-[#141B2D] hover:bg-slate-800 disabled:opacity-50 text-white font-heading font-semibold text-[11px] cursor-pointer"
              >
                Block
              </button>
            </form>

            {dnsRules.length === 0 ? (
              <div className="text-[11px] text-slate-400 py-2">No blocked domains yet.</div>
            ) : (
              <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto custom-scrollbar pt-1">
                {dnsRules.map((rule) => (
                  <span
                    key={rule.domain}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-typewriter text-slate-700"
                  >
                    <span>{rule.domain}</span>
                    <span className="text-[9px] text-slate-400">{rule.category}</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRemoveDns(rule.domain)}
                      aria-label={`Remove ${rule.domain}`}
                      className="text-slate-400 hover:text-rose-600 font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: GATEWAY ENFORCEMENT DRIVER */}
      {tab === "gateway" && (
        <div className="space-y-4 text-xs max-w-2xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-heading font-medium text-slate-500 mb-1.5">
                Enforcement Driver
              </label>
              <select
                aria-label="Enforcement Driver"
                value={driverType}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraftDriverType(val);
                  if (val === "MIKROTIK_REST") {
                    setDraftGwPort(443);
                    setDraftGwHttps(true);
                  } else if (val === "OPENWRT_UBUS") {
                    setDraftGwPort(80);
                    setDraftGwHttps(false);
                  }
                }}
                className="w-full bg-[#F8FAFC] border border-slate-200 rounded-2xl px-3.5 py-2.5 font-heading font-medium text-slate-800 cursor-pointer"
              >
                <option value="SIMULATION">Simulation / Lab Mode (Offline-First)</option>
                <option value="MIKROTIK_REST">MikroTik RouterOS v7+ REST API</option>
                <option value="OPENWRT_UBUS">OpenWrt ubus JSON-RPC</option>
                <option value="LOCAL_FIREWALL">Local OS Host Firewall (netsh)</option>
              </select>
            </div>

            <div className="flex flex-col justify-end">
              <div className="p-2.5 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 text-[11px] text-slate-500">
                {driverType === "SIMULATION" && "Safe offline demo mode: persists policies & previews router CLI."}
                {driverType === "MIKROTIK_REST" && "Live ISP/WISP control via MikroTik /rest API (Queues, Firewall, PPPoE)."}
                {driverType === "OPENWRT_UBUS" && "Live OpenWrt control via uhttpd-mod-ubus (Firewall, nft-qos, dnsmasq)."}
                {driverType === "LOCAL_FIREWALL" && "Blocks traffic to/from THIS PC via Windows Firewall (Admin required)."}
              </div>
            </div>
          </div>

          <MotionCollapse isOpen={driverType === "MIKROTIK_REST" || driverType === "OPENWRT_UBUS"}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <input
                type="text"
                value={gwHost}
                onChange={(e) => setDraftGwHost(e.target.value)}
                placeholder="Router IP (e.g. 192.168.88.1)"
                className="bg-[#F8FAFC] border border-slate-200 rounded-2xl px-3.5 py-2 font-typewriter text-slate-800"
              />
              <input
                type="number"
                value={gwPort}
                onChange={(e) => setDraftGwPort(Number(e.target.value))}
                placeholder="Port"
                className="bg-[#F8FAFC] border border-slate-200 rounded-2xl px-3.5 py-2 font-typewriter text-slate-800"
              />
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#F8FAFC] border border-slate-200 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={gwHttps}
                  onChange={(e) => setDraftGwHttps(e.target.checked)}
                />
                <span>Use HTTPS</span>
              </label>
              <input
                type="text"
                value={gwUser}
                onChange={(e) => setDraftGwUser(e.target.value)}
                placeholder="Router Username"
                className="bg-[#F8FAFC] border border-slate-200 rounded-2xl px-3.5 py-2 font-typewriter text-slate-800"
              />
              <input
                type="password"
                value={gwPass}
                onChange={(e) => setGwPass(e.target.value)}
                placeholder={gw?.has_password ? "•••••••• (stored encrypted)" : "Router Password"}
                className="sm:col-span-2 bg-[#F8FAFC] border border-slate-200 rounded-2xl px-3.5 py-2 font-typewriter text-slate-800"
              />
            </div>
          </MotionCollapse>

          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              disabled={busy}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_SNAPPY}
              onClick={handleSaveGateway}
              className="px-5 py-2 rounded-full bg-[#141B2D] hover:bg-slate-800 disabled:opacity-50 text-white font-heading font-semibold text-xs cursor-pointer"
            >
              Save Gateway Settings
            </motion.button>
            <button
              type="button"
              disabled={busy}
              onClick={handleTestGateway}
              className="np-press px-4 py-2 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 font-heading font-semibold text-xs cursor-pointer"
            >
              Test Connection
            </button>
          </div>

          {(gwTestMsg || gw?.last_test_message) && (
            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-slate-200 text-[11px] text-slate-700">
              {gwTestMsg || gw?.last_test_message}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: AUDIT LOG */}
      {tab === "audit" && (
        <div className="rounded-2xl border border-slate-200/80 overflow-hidden bg-white">
          {auditLogs.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              No admin actions logged yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto custom-scrollbar text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="px-4 py-2.5 flex flex-col gap-1 hover:bg-slate-50/70">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-typewriter">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          log.success
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {log.action}
                      </span>
                      <span className="text-slate-800 font-medium">{log.target_ip}</span>
                      <span className="text-[10px] text-slate-400">
                        by {log.actor} · {log.driver_used} ({log.enforcement_mode})
                      </span>
                    </div>
                    <span className="text-[10px] font-typewriter text-slate-400">
                      {new Date(log.created_at).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600">{log.details}</div>
                  {log.command_preview && (
                    <code className="text-[10px] font-mono text-slate-500 bg-[#F8FAFC] px-2 py-1 rounded-lg border border-slate-100 break-all">
                      {log.command_preview}
                    </code>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ADMIN AUTH */}
      {tab === "auth" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          {!adminAuth.authenticated ? (
            <form
              onSubmit={handleLogin}
              className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 space-y-3"
            >
              <div className="font-heading font-semibold text-slate-800">
                Unlock Administrator Session
              </div>
              <input
                type="text"
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                placeholder="Admin username"
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 font-typewriter text-slate-800"
              />
              <input
                type="password"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                placeholder="Admin password"
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 font-typewriter text-slate-800"
              />
              {adminAuth.isDefaultPassword && (
                <div className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200/80 rounded-xl px-3 py-2">
                  Default password active: <strong className="font-typewriter">admin / netpulse-admin</strong>. Rotate after signing in.
                </div>
              )}
              <button
                type="submit"
                disabled={busy || !loginPass}
                className="np-press w-full py-2 rounded-full hyper-hero-gradient text-white font-heading font-semibold cursor-pointer disabled:opacity-50"
              >
                {busy ? "Signing In..." : "Unlock Admin Controls"}
              </button>
            </form>
          ) : (
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <div className="font-heading font-semibold text-slate-800">
                  Signed in as {adminAuth.username}
                </div>
                <p className="text-[11px] text-slate-500">
                  Role: <strong className="font-typewriter">{adminAuth.role}</strong> · Session token stored in browser sessionStorage.
                </p>
              </div>
              <button
                type="button"
                onClick={lockAdminSession}
                className="np-press w-fit px-4 py-2 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-800 font-heading font-semibold cursor-pointer"
              >
                Lock Admin Session
              </button>
            </div>
          )}

          <form
            onSubmit={handleChangePassword}
            className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 space-y-3"
          >
            <div className="font-heading font-semibold text-slate-800">
              Rotate Admin Password
            </div>
            <input
              type="password"
              value={currPass}
              onChange={(e) => setCurrPass(e.target.value)}
              placeholder="Current password"
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 font-typewriter text-slate-800"
            />
            <input
              type="password"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="New password (min 8 chars)"
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 font-typewriter text-slate-800"
            />
            <button
              type="submit"
              disabled={busy || !adminAuth.authenticated || !currPass || newPass.length < 8}
              className="np-press w-full py-2 rounded-full bg-[#141B2D] hover:bg-slate-800 disabled:opacity-40 text-white font-heading font-semibold cursor-pointer"
            >
              Update Password
            </button>
          </form>
        </div>
      )}
    </motion.div>
  );
}
