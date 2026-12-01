"use client";

import { SegmentedPillControl } from "@/components/ui/HyperComponents";
import { EmailAlertLog, SecurityAlert, netpulseApi } from "@/lib/api";
import { useNetPulseStore } from "@/store/useNetPulseStore";
import React, { useEffect, useMemo, useState } from "react";

const CATEGORIES = [
  { id: "ALL", label: "All" },
  { id: "CONNECTIVITY", label: "Connectivity" },
  { id: "AVAILABILITY", label: "Availability" },
  { id: "FIREWALL", label: "Firewall" },
  { id: "AUTHENTICATION", label: "Passwords" },
] as const;

const CATEGORY_LABEL: Record<string, string> = {
  CONNECTIVITY: "Connectivity",
  AVAILABILITY: "Availability",
  FIREWALL: "Firewall",
  AUTHENTICATION: "Passwords",
};

const SEVERITY_ORDER: Record<string, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

const SEVERITY_META = [
  {
    id: "CRITICAL" as const,
    label: "Critical",
    dot: "bg-rose-500",
    bar: "bg-rose-500",
    numColor: "text-rose-700",
    shareColor: "text-rose-600",
    activeSurface: "bg-rose-50 border-rose-200 hover:border-rose-300",
    badge: "bg-rose-50 text-rose-600",
  },
  {
    id: "HIGH" as const,
    label: "High",
    dot: "bg-amber-500",
    bar: "bg-amber-500",
    numColor: "text-amber-700",
    shareColor: "text-amber-600",
    activeSurface: "bg-amber-50 border-amber-200 hover:border-amber-300",
    badge: "bg-amber-50 text-amber-700",
  },
  {
    id: "MEDIUM" as const,
    label: "Medium",
    dot: "bg-blue-500",
    bar: "bg-blue-500",
    numColor: "text-blue-700",
    shareColor: "text-blue-600",
    activeSurface: "bg-blue-50 border-blue-200 hover:border-blue-300",
    badge: "bg-blue-50 text-blue-600",
  },
  {
    id: "LOW" as const,
    label: "Low",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
    numColor: "text-emerald-700",
    shareColor: "text-emerald-600",
    activeSurface: "bg-emerald-50 border-emerald-200 hover:border-emerald-300",
    badge: "bg-emerald-50 text-emerald-700",
  },
];

function SecurityScoreRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 40;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    score <= 0
      ? "#CBD5E1"
      : score >= 80
        ? "#10B981"
        : score >= 60
          ? "#F59E0B"
          : "#EF4444";

  return (
    <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
        <circle
          cx="48"
          cy="48"
          r={r}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="7"
        />
        <circle
          cx="48"
          cy="48"
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={score > 0 ? offset : circumference}
          className="transition-all duration-300 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-typewriter font-semibold text-slate-900 tabular-nums leading-none">
          {score > 0 ? score : "--"}
        </span>
        <span className="text-[10px] font-typewriter text-slate-400 mt-1">
          / 100
        </span>
      </div>
    </div>
  );
}

export default function SecurityAdvisorPage() {
  const {
    securityScore,
    securityGrade,
    securityAlerts,
    health,
    refreshAllNetworkData,
    postStatusNotice,
  } = useNetPulseStore();

  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedSeverity, setSelectedSeverity] = useState<string | null>(null);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [evaluating, setEvaluating] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string>("");

  // Alert Delivery & Outbox state
  const [alertTab, setAlertTab] = useState<"compose" | "outbox">("compose");
  const [showSmtp, setShowSmtp] = useState<boolean>(false);
  const [expandedMailId, setExpandedMailId] = useState<number | null>(null);
  const [recipientEmail, setRecipientEmail] = useState<string>("");
  const [emailSubject, setEmailSubject] = useState<string>(
    "[NetPulse] Security & QoS Alert"
  );
  const [customNote, setCustomNote] = useState<string>(
    "Automated security & connectivity summary from NetPulse."
  );
  const [smtpHost, setSmtpHost] = useState<string>("");
  const [smtpPort, setSmtpPort] = useState<number>(587);
  const [smtpUser, setSmtpUser] = useState<string>("");
  const [smtpPass, setSmtpPass] = useState<string>("");
  const [sendingEmail, setSendingEmail] = useState<boolean>(false);
  const [emailStatus, setEmailStatus] = useState<string>("");
  const [outbox, setOutbox] = useState<EmailAlertLog[]>([]);

  // Storage mode state
  const [dbMode, setDbMode] = useState<string>("SQLITE_LOCAL");
  const [cloudUrl, setCloudUrl] = useState<string>("");
  const [dbMessage, setDbMessage] = useState<string>("");

  useEffect(() => {
    netpulseApi
      .getEmailOutbox()
      .then((res) => {
        if (res.outbox.length > 0) setOutbox(res.outbox);
      })
      .catch(() => {});
  }, []);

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

  const handleSendAlertEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientEmail.trim()) {
      postStatusNotice(
        "info",
        "No Recipient Email",
        "Please enter a recipient email address."
      );
      return;
    }
    setSendingEmail(true);
    setEmailStatus("Sending...");
    try {
      const res = await netpulseApi.sendAlertEmail({
        recipient_email: recipientEmail,
        subject: emailSubject,
        custom_message: customNote,
        smtp_host: smtpHost,
        smtp_port: smtpPort,
        smtp_username: smtpUser || undefined,
        smtp_password: smtpPass || undefined,
      });
      setEmailStatus(res.message);
      const outRes = await netpulseApi.getEmailOutbox();
      setOutbox(outRes.outbox);
      postStatusNotice("success", "Alert Email Dispatched", res.message);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to dispatch alert email.";
      setEmailStatus(msg);
      postStatusNotice("error", "Email Dispatch Failed", msg);
    } finally {
      setSendingEmail(false);
    }
  };

  const handleSwitchDatabase = async () => {
    try {
      const res = await netpulseApi.setDatabaseMode(
        dbMode,
        cloudUrl || undefined
      );
      setDbMessage(res.message);
      await refreshAllNetworkData();
      postStatusNotice("success", "Database Mode Updated", res.message);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to switch database mode.";
      setDbMessage(msg);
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

  const postureLabel =
    securityScore <= 0
      ? { text: "Pending", cls: "bg-slate-100 text-slate-600" }
      : securityScore >= 80
        ? { text: "Healthy", cls: "bg-emerald-50 text-emerald-700" }
        : securityScore >= 60
          ? { text: "Needs Review", cls: "bg-amber-50 text-amber-700" }
          : { text: "At Risk", cls: "bg-rose-50 text-rose-700" };

  const toggleExpand = (key: string) => {
    setExpandedCards((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const getSeverityBadge = (severity: SecurityAlert["severity"]) => {
    switch (severity) {
      case "CRITICAL":
        return {
          pill: "bg-rose-50 text-rose-600",
          dot: "bg-rose-500",
          label: "Critical",
        };
      case "HIGH":
        return {
          pill: "bg-amber-50 text-amber-700",
          dot: "bg-amber-500",
          label: "High",
        };
      case "MEDIUM":
        return {
          pill: "bg-blue-50 text-blue-600",
          dot: "bg-blue-500",
          label: "Medium",
        };
      default:
        return {
          pill: "bg-emerald-50 text-emerald-700",
          dot: "bg-emerald-500",
          label: "Low",
        };
    }
  };

  const activeDbProvider = health?.database?.provider || "Local SQLite WAL";
  const isCloudDb = activeDbProvider.toLowerCase().includes("postgres");

  return (
    <div className="space-y-8">
      {/* 1. Open Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-slate-900 tracking-tight leading-tight">
            Security
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Posture overview, active advisories, and alert delivery.
          </p>
        </div>

        <button
          type="button"
          disabled={evaluating}
          onClick={handleReEvaluate}
          className="px-5 py-2.5 rounded-full hyper-hero-gradient hover:brightness-105 disabled:opacity-50 text-white font-heading font-semibold text-xs transition-all duration-200 ease-out cursor-pointer inline-flex items-center justify-center gap-2 shrink-0"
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
        </button>
      </div>

      {/* 2. Posture Summary Hero */}
      <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
        <div className="flex items-center gap-6">
          <SecurityScoreRing score={securityScore} />
          <div className="space-y-2">
            <div className="text-xs font-heading font-medium text-slate-400 uppercase tracking-wider">
              Posture Score
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-2xl sm:text-3xl font-heading font-semibold text-slate-900 tracking-tight">
                {securityScore > 0 ? `Grade ${securityGrade}` : "Unscored"}
              </span>
              <span
                className={`px-3 py-1 rounded-full text-[11px] font-typewriter font-semibold ${postureLabel.cls}`}
              >
                {postureLabel.text}
              </span>
            </div>
            <div className="text-xs text-slate-400">
              {securityAlerts.length}{" "}
              {securityAlerts.length === 1 ? "advisory" : "advisories"} across 4
              rule groups
            </div>
          </div>
        </div>

        {/* Severity Breakdown: Distribution Bar + Number-First Tiles */}
        <div className="lg:flex-1 lg:max-w-lg space-y-3">
          {/* Proportional Severity Bar */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-heading font-medium text-slate-400 uppercase tracking-wider">
              Severity Mix
            </span>
            <span className="text-[11px] font-typewriter text-slate-400">
              {selectedSeverity ? "Filtered · click to reset" : "Click to filter"}
            </span>
          </div>

          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden flex gap-1">
            {securityAlerts.length > 0 &&
              SEVERITY_META.map((sev) => {
                const count = severityCounts[sev.id] ?? 0;
                if (count === 0) return null;
                const pct = (count / securityAlerts.length) * 100;
                return (
                  <div
                    key={sev.id}
                    style={{ width: `${pct}%` }}
                    className={`h-full rounded-full transition-all duration-300 ${sev.bar}`}
                  />
                );
              })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {SEVERITY_META.map((sev) => {
              const count = severityCounts[sev.id] ?? 0;
              const hasAlerts = count > 0;
              const sharePct =
                securityAlerts.length > 0 && hasAlerts
                  ? Math.round((count / securityAlerts.length) * 100)
                  : 0;
              const active = selectedSeverity === sev.id;

              return (
                <button
                  key={sev.id}
                  type="button"
                  onClick={() =>
                    setSelectedSeverity((prev) =>
                      prev === sev.id ? null : sev.id
                    )
                  }
                  className={`rounded-2xl p-4 text-left border transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                    active
                      ? "bg-[#141B2D] border-slate-800"
                      : hasAlerts
                        ? sev.activeSurface
                        : "bg-[#F8FAFC] border-slate-100 hover:border-slate-200"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className={`text-2xl sm:text-3xl font-typewriter font-semibold tabular-nums leading-none ${
                        active
                          ? "text-white"
                          : hasAlerts
                            ? sev.numColor
                            : "text-slate-300"
                      }`}
                    >
                      {count}
                    </span>
                    {hasAlerts && (
                      <span
                        className={`text-[10px] font-typewriter font-medium tabular-nums ${
                          active ? "text-slate-300" : sev.shareColor
                        }`}
                      >
                        {sharePct}%
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 mt-3">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        active || hasAlerts ? sev.dot : "bg-slate-200"
                      }`}
                    />
                    <span
                      className={`text-[11px] font-heading font-medium truncate ${
                        active
                          ? "text-slate-300"
                          : hasAlerts
                            ? "text-slate-700"
                            : "text-slate-400"
                      }`}
                    >
                      {sev.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Advisories Section */}
      <section className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-heading font-semibold text-slate-900">
              Advisories
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-xs font-typewriter text-slate-600 tabular-nums">
              {filteredAlerts.length}
            </span>
            {selectedSeverity && (
              <button
                type="button"
                onClick={() => setSelectedSeverity(null)}
                className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-600 text-[11px] font-heading font-medium hover:bg-blue-100 transition-colors cursor-pointer"
              >
                {selectedSeverity.toLowerCase()} ×
              </button>
            )}
          </div>

          <SegmentedPillControl
            size="sm"
            options={CATEGORIES.map((cat) => ({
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

        {filteredAlerts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-3xl py-14 px-6 text-center space-y-2.5">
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
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredAlerts.map((alert, idx) => {
              const key = `${alert.category}-${alert.target_ip}-${idx}`;
              const isExpanded = !!expandedCards[key];
              const sev = getSeverityBadge(alert.severity);
              const targetLabel =
                alert.hostname && alert.hostname !== alert.target_ip
                  ? `${alert.target_ip} · ${alert.hostname}`
                  : alert.target_ip || "--";

              return (
                <article
                  key={key}
                  className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-3xl p-6 flex flex-col justify-between transition-colors duration-200"
                >
                  <div>
                    {/* Card Top Metadata */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-heading font-semibold ${sev.pill}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${sev.dot}`} />
                          {sev.label}
                        </span>
                        <span className="text-[11px] font-heading font-medium text-slate-400 truncate">
                          {CATEGORY_LABEL[alert.category] || alert.category}
                        </span>
                      </div>

                      <span
                        title={targetLabel}
                        className="text-xs font-typewriter text-slate-500 truncate max-w-[180px]"
                      >
                        {alert.target_ip || "--"}
                      </span>
                    </div>

                    {/* Title & Concise Action Line */}
                    <h3 className="text-base font-heading font-semibold text-slate-900 leading-snug mt-4">
                      {alert.title || "--"}
                    </h3>

                    {!isExpanded && (
                      <p className="text-xs text-slate-500 leading-relaxed line-clamp-2 mt-2">
                        {alert.recommendation || alert.description || "--"}
                      </p>
                    )}

                    {/* Expanded Full Context */}
                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-slate-100 space-y-4 text-xs">
                        {alert.hostname &&
                          alert.hostname !== alert.target_ip && (
                            <div className="flex items-center justify-between text-[11px] font-typewriter text-slate-500">
                              <span className="text-slate-400 font-heading">
                                Host
                              </span>
                              <span className="text-slate-700 truncate ml-2">
                                {alert.hostname}
                              </span>
                            </div>
                          )}

                        <div className="space-y-1">
                          <div className="text-[11px] font-heading font-semibold text-slate-400 uppercase tracking-wider">
                            Finding
                          </div>
                          <p className="text-slate-600 leading-relaxed">
                            {alert.description || "--"}
                          </p>
                        </div>

                        <div className="space-y-1">
                          <div className="text-[11px] font-heading font-semibold text-emerald-600 uppercase tracking-wider">
                            Remediation
                          </div>
                          <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                            {alert.recommendation || "--"}
                          </p>
                        </div>

                        {alert.remediation_command && (
                          <div className="space-y-1">
                            <div className="text-[11px] font-heading font-semibold text-slate-400 uppercase tracking-wider">
                              Command
                            </div>
                            <code className="block text-[11px] font-mono text-slate-800 bg-[#F8FAFC] px-3.5 py-2.5 rounded-2xl border border-slate-200/80 break-all">
                              {alert.remediation_command}
                            </code>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleExpand(key)}
                      className="inline-flex items-center gap-1.5 text-xs font-heading font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      <span>{isExpanded ? "Hide details" : "Details"}</span>
                      <svg
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </button>

                    {alert.remediation_command && (
                      <button
                        type="button"
                        onClick={() => {
                          try {
                            navigator.clipboard?.writeText(
                              alert.remediation_command
                            );
                          } catch {
                            // ignore clipboard restrictions
                          }
                          setCopiedId(key);
                          setTimeout(() => setCopiedId(""), 1800);
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-800 text-slate-700 hover:text-white text-xs font-heading font-medium shrink-0 cursor-pointer inline-flex items-center gap-1.5 transition-colors duration-200"
                      >
                        {copiedId === key ? (
                          <>
                            <svg
                              className="w-3.5 h-3.5 text-emerald-500"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                            >
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>Copied</span>
                          </>
                        ) : (
                          <span>Copy CLI</span>
                        )}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Alert Delivery & Storage */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Alert Delivery (7 cols) */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-heading font-semibold text-slate-900">
                Alert Delivery
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Email dispatch &amp; local outbox
              </p>
            </div>

            <SegmentedPillControl
              size="sm"
              options={[
                { id: "compose", label: "Compose" },
                { id: "outbox", label: "Outbox", count: outbox.length },
              ]}
              value={alertTab}
              onChange={(v) => setAlertTab(v)}
            />
          </div>

          {alertTab === "compose" ? (
            <form onSubmit={handleSendAlertEmail} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-heading font-medium text-slate-500 mb-1.5">
                    Recipient
                  </label>
                  <input
                    type="email"
                    required
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="admin@organization.com"
                    className="w-full bg-[#F8FAFC] border border-slate-200 rounded-2xl px-4 py-2.5 font-mono text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
                  />
                </div>

                <div>
                  <label className="block font-heading font-medium text-slate-500 mb-1.5">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-slate-200 rounded-2xl px-4 py-2.5 text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block font-heading font-medium text-slate-500 mb-1.5">
                  Note
                </label>
                <input
                  type="text"
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-slate-200 rounded-2xl px-4 py-2.5 text-slate-700 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
                />
              </div>

              {/* Collapsible SMTP Settings */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowSmtp((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-heading font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <svg
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      showSmtp ? "rotate-180" : ""
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                  <span>SMTP settings</span>
                  <span className="font-typewriter text-[11px] text-slate-400">
                    {smtpHost ? `· ${smtpHost}:${smtpPort}` : "· Not configured"}
                  </span>
                </button>

                {showSmtp && (
                  <div className="mt-4 p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-heading font-medium text-slate-500 mb-1.5">
                        Server &amp; Port
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={smtpHost}
                          onChange={(e) => setSmtpHost(e.target.value)}
                          placeholder="smtp.gmail.com"
                          className="flex-1 bg-white border border-slate-200 rounded-xl px-3.5 py-2 font-mono text-slate-700 focus:outline-none focus:border-blue-500"
                        />
                        <input
                          type="number"
                          value={smtpPort}
                          onChange={(e) => setSmtpPort(Number(e.target.value))}
                          className="w-20 bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono text-slate-700 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-heading font-medium text-slate-500 mb-1.5">
                        Credentials (Optional)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={smtpUser}
                          onChange={(e) => setSmtpUser(e.target.value)}
                          placeholder="Username"
                          className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono text-slate-700 focus:outline-none focus:border-blue-500"
                        />
                        <input
                          type="password"
                          value={smtpPass}
                          onChange={(e) => setSmtpPass(e.target.value)}
                          placeholder="Password"
                          className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono text-slate-700 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="submit"
                  disabled={sendingEmail}
                  className="px-6 py-2.5 rounded-full hyper-hero-gradient hover:brightness-105 disabled:opacity-50 text-white font-heading font-semibold text-xs transition-all duration-200 ease-out cursor-pointer"
                >
                  {sendingEmail ? "Sending..." : "Send Alert"}
                </button>

                {emailStatus && (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-typewriter text-emerald-600 text-[11px] truncate max-w-[270px]">
                      {emailStatus}
                    </span>
                    {outbox.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setAlertTab("outbox")}
                        className="text-xs font-heading font-medium text-blue-600 hover:text-blue-700 shrink-0 cursor-pointer"
                      >
                        View outbox
                      </button>
                    )}
                  </div>
                )}
              </div>
            </form>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto custom-scrollbar">
              {outbox.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No alerts sent yet.
                </div>
              ) : (
                outbox.map((mail) => {
                  const open = expandedMailId === mail.id;
                  return (
                    <div
                      key={mail.id}
                      onClick={() =>
                        setExpandedMailId(open ? null : mail.id)
                      }
                      className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 hover:border-slate-300 text-xs space-y-1.5 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 font-typewriter text-[11px]">
                        <span className="text-blue-600 font-medium truncate">
                          {mail.recipient_email}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold shrink-0">
                          {mail.delivery_mode}
                        </span>
                      </div>
                      <div className="text-slate-900 font-heading font-semibold">
                        {mail.subject}
                      </div>
                      <pre
                        className={`text-[11px] text-slate-500 whitespace-pre-wrap font-mono leading-relaxed ${
                          open ? "" : "line-clamp-2"
                        }`}
                      >
                        {mail.body_preview}
                      </pre>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Storage (5 cols) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-heading font-semibold text-slate-900">
                Storage
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Telemetry persistence
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-typewriter font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {isCloudDb ? "Cloud" : "Local"}
            </span>
          </div>

          <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200/80 px-4 divide-y divide-slate-100 text-xs">
            <div className="py-3 flex items-center justify-between gap-3">
              <span className="text-slate-400 font-heading">Engine</span>
              <span className="text-slate-800 font-typewriter font-medium truncate">
                {activeDbProvider}
              </span>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <span className="text-slate-400 font-heading">Endpoint</span>
              <span className="text-blue-600 font-typewriter font-medium truncate max-w-[180px]">
                {health?.database?.database_url_masked ||
                  "sqlite:///./netpulse.db"}
              </span>
            </div>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-heading font-medium text-slate-500 mb-1.5">
                Mode
              </label>
              <select
                aria-label="Database Mode"
                value={dbMode}
                onChange={(e) => setDbMode(e.target.value)}
                className="w-full bg-[#F8FAFC] border border-slate-200 rounded-2xl px-4 py-2.5 font-heading font-medium text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors cursor-pointer"
              >
                <option value="SQLITE_LOCAL">Local SQLite WAL</option>
                <option value="CLOUD_POSTGRESQL">Cloud PostgreSQL</option>
              </select>
            </div>

            {dbMode === "CLOUD_POSTGRESQL" && (
              <div>
                <label className="block font-heading font-medium text-slate-500 mb-1.5">
                  Connection URI
                </label>
                <input
                  type="text"
                  value={cloudUrl}
                  onChange={(e) => setCloudUrl(e.target.value)}
                  placeholder="postgresql://user:pass@host/db"
                  className="w-full bg-[#F8FAFC] border border-slate-200 rounded-2xl px-4 py-2.5 font-mono text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
                />
              </div>
            )}

            <button
              type="button"
              onClick={handleSwitchDatabase}
              className="w-full py-2.5 rounded-full bg-[#141B2D] hover:bg-slate-800 text-white font-heading font-semibold text-xs cursor-pointer transition-colors duration-200"
            >
              Apply Mode
            </button>

            {dbMessage && (
              <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-[11px] font-medium text-blue-900">
                {dbMessage}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
