"use client";

import { AlertDeliveryPanel } from "@/components/security/AlertDeliveryPanel";
import { NetworkControlPanel } from "@/components/security/NetworkControlPanel";
import { PostureSummaryHero } from "@/components/security/PostureSummaryHero";
import { SecurityAdvisoryCard } from "@/components/security/SecurityAdvisoryCard";
import {
  SECURITY_CATEGORIES,
  SEVERITY_ORDER,
} from "@/components/security/securityMeta";
import { StorageModePanel } from "@/components/security/StorageModePanel";
import { EASE_OUT_EXPO, SPRING_SNAPPY } from "@/components/ui/MotionPrimitives";
import { SecurityPageSkeleton } from "@/components/ui/PageSkeletons";
import { SegmentedPillControl } from "@/components/ui/SegmentedPillControl";
import { SecurityAdvisoryCardSkeleton } from "@/components/ui/Skeleton";
import { netpulseApi } from "@/lib/api";
import {
  postStatusNotice,
  refreshAdminState,
  refreshAllNetworkData,
  useNetPulseShallow,
} from "@/store/useNetPulseStore";
import { AnimatePresence, motion } from "motion/react";
import React, { useMemo, useState } from "react";

export default function SecurityAdvisorPage() {
  const {
    hasInitialLoaded,
    securityScore,
    securityGrade,
    securityAlerts,
    health,
    devices,
    activeInterface,
    adminAuth,
  } = useNetPulseShallow((s) => ({
    hasInitialLoaded: s.hasInitialLoaded,
    securityScore: s.securityScore,
    securityGrade: s.securityGrade,
    securityAlerts: s.securityAlerts,
    health: s.health,
    devices: s.devices,
    activeInterface: s.activeInterface,
    adminAuth: s.adminAuth,
  }));

  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedSeverity, setSelectedSeverity] = useState<string | null>(null);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [evaluating, setEvaluating] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string>("");

  const handleReEvaluate = async () => {
    setEvaluating(true);
    try {
      await netpulseApi.evaluateSecurity();
      await refreshAllNetworkData();
      postStatusNotice(
        "success",
        "Security Rules Re-Evaluated",
        "Audited all discovered hosts, QoS thresholds, and open socket ports."
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to evaluate security rules.";
      postStatusNotice("error", "Security Evaluation Failed", msg);
    } finally {
      setEvaluating(false);
    }
  };

  const severityCounts = useMemo(() => {
    const counts: Record<string, number> = {
      CRITICAL: 0,
      HIGH: 0,
      MEDIUM: 0,
      LOW: 0,
    };
    for (const a of securityAlerts) {
      if (counts[a.severity] !== undefined) {
        counts[a.severity] += 1;
      }
    }
    return counts;
  }, [securityAlerts]);

  const filteredAlerts = useMemo(() => {
    const base =
      selectedCategory === "ALL"
        ? securityAlerts
        : securityAlerts.filter((a) => a.category === selectedCategory);
    const bySeverity = selectedSeverity
      ? base.filter((a) => a.severity === selectedSeverity)
      : base;
    return [...bySeverity].sort(
      (a, b) =>
        (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9)
    );
  }, [securityAlerts, selectedCategory, selectedSeverity]);

  const toggleExpand = (key: string) => {
    setExpandedCards((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopyCommand = (key: string, command: string) => {
    try {
      navigator.clipboard?.writeText(command);
    } catch {
      // ignore clipboard restrictions
    }
    setCopiedId(key);
    setTimeout(() => setCopiedId(""), 1800);
  };

  const handleQuarantineHost = async (targetIp: string) => {
    if (!adminAuth.authenticated) {
      postStatusNotice(
        "warning",
        "Admin Unlock Required",
        "Unlock Admin Controls in the Network & ISP Admin Control panel below to quarantine hosts."
      );
      return;
    }
    try {
      const res = await netpulseApi.setDeviceAcl({
        ip_address: targetIp,
        acl_status: "QUARANTINED",
        reason: "Quarantined from Security Advisory remediation",
      });
      await refreshAdminState();
      postStatusNotice("success", "Host Quarantined", res.message || `Quarantined ${targetIp}.`);
    } catch (err: unknown) {
      postStatusNotice(
        "error",
        "Quarantine Failed",
        err instanceof Error ? err.message : "Could not quarantine host."
      );
    }
  };

  const protectedIps = useMemo(() => {
    const s = new Set<string>(["127.0.0.1", activeInterface.local_ip, activeInterface.gateway_ip]);
    for (const d of devices) {
      if (d.is_gateway || d.is_local_host) s.add(d.ip_address);
    }
    return s;
  }, [devices, activeInterface.local_ip, activeInterface.gateway_ip]);

  if (!hasInitialLoaded) {
    return <SecurityPageSkeleton />;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-slate-900 tracking-tight leading-tight">
            Security
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Posture overview, active advisories, and alert delivery.
          </p>
        </div>

        <motion.button
          type="button"
          disabled={evaluating}
          whileHover={evaluating ? undefined : { y: -1 }}
          whileTap={evaluating ? undefined : { scale: 0.96 }}
          transition={SPRING_SNAPPY}
          onClick={handleReEvaluate}
          className="w-full sm:w-auto px-5 py-2.5 rounded-full hyper-hero-gradient hover:brightness-105 disabled:opacity-50 text-white font-heading font-semibold text-xs cursor-pointer inline-flex items-center justify-center gap-2 shrink-0 shadow-xs shadow-blue-500/20"
        >
          <svg
            className={`w-3.5 h-3.5 ${evaluating ? "animate-pulse" : ""}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
          <span>{evaluating ? "Evaluating..." : "Re-Evaluate"}</span>
        </motion.button>
      </div>

      <PostureSummaryHero
        securityScore={securityScore}
        securityGrade={securityGrade}
        totalAlerts={securityAlerts.length}
        severityCounts={severityCounts}
        selectedSeverity={selectedSeverity}
        onSelectSeverity={setSelectedSeverity}
      />

      <section className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-heading font-semibold text-slate-900">
              Advisories
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-xs font-typewriter text-slate-600 tabular-nums">
              {filteredAlerts.length}
            </span>
            <AnimatePresence>
              {selectedSeverity && (
                <motion.button
                  key="sev-reset-chip"
                  type="button"
                  initial={{ opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.88 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => setSelectedSeverity(null)}
                  className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-600 text-[11px] font-heading font-medium hover:bg-blue-100 transition-colors cursor-pointer"
                >
                  {selectedSeverity.toLowerCase()} ×
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          <SegmentedPillControl
            size="sm"
            options={SECURITY_CATEGORIES.map((cat) => ({
              id: cat.id,
              label: cat.label,
              count:
                cat.id === "ALL"
                  ? securityAlerts.length
                  : securityAlerts.filter((a) => a.category === cat.id).length,
            }))}
            value={selectedCategory}
            onChange={(v) => setSelectedCategory(v)}
          />
        </div>

        {evaluating ? (
          <div aria-busy="true" className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <SecurityAdvisoryCardSkeleton />
            <SecurityAdvisoryCardSkeleton />
            <SecurityAdvisoryCardSkeleton />
            <SecurityAdvisoryCardSkeleton />
          </div>
        ) : filteredAlerts.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
            className="bg-white border border-slate-200 rounded-3xl py-14 px-6 text-center space-y-2.5"
          >
            <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <svg
                className="w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <polyline points="9 12 11 14 15 10" />
              </svg>
            </div>
            <div className="text-sm font-heading font-semibold text-slate-900">
              No advisories match this filter
            </div>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Run Re-Evaluate after a network scan to refresh host findings.
            </p>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredAlerts.map((alert, idx) => {
              const key = `${alert.category}-${alert.target_ip}-${idx}`;
              return (
                <SecurityAdvisoryCard
                  key={key}
                  index={idx}
                  alert={alert}
                  isExpanded={!!expandedCards[key]}
                  isCopied={copiedId === key}
                  onToggleExpand={() => toggleExpand(key)}
                  onCopyCommand={(cmd) => handleCopyCommand(key, cmd)}
                  onQuarantineHost={
                    alert.target_ip && !protectedIps.has(alert.target_ip)
                      ? handleQuarantineHost
                      : undefined
                  }
                />
              );
            })}
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <AlertDeliveryPanel />
        <StorageModePanel health={health} />
      </section>

      <section>
        <NetworkControlPanel />
      </section>
    </div>
  );
}
