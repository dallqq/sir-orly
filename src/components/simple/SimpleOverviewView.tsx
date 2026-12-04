"use client";

import { HyperSpeedGauge } from "@/components/ui/HyperComponents";
import {
  EASE_OUT_EXPO,
  MotionCard,
  SPRING_SNAPPY,
} from "@/components/ui/MotionPrimitives";
import { netpulseApi } from "@/lib/api";
import { downloadFromApi } from "@/lib/download";
import {
  classifySafety,
  getNetworkHealthVerdict,
  getResponsivenessRating,
  getSpeedSuitability,
} from "@/lib/simpleLanguage";
import { useNetPulseStore } from "@/store/useNetPulseStore";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";

export function SimpleOverviewView() {
  const router = useRouter();
  const {
    browserOnline,
    apiOnline,
    internetReachable,
    devices,
    qosStats,
    securityScore,
    securityGrade,
    securityAlerts,
    speedBenchmark,
    isScanning,
    triggerScan,
    runSpeedBenchmark,
    stopSpeedBenchmark,
    postStatusNotice,
  } = useNetPulseStore();

  const [generatingPdf, setGeneratingPdf] = useState(false);

  const onlineDevices = devices.filter((d) => d.is_online);
  const validRtts = qosStats.filter((s) => s.avg_latency_ms > 0);

  const avgLatency =
    validRtts.length > 0
      ? Number(
          (
            validRtts.reduce((acc, s) => acc + s.avg_latency_ms, 0) /
            validRtts.length
          ).toFixed(1)
        )
      : speedBenchmark.pingMs > 0
        ? speedBenchmark.pingMs
        : null;

  const avgJitter =
    validRtts.length > 0
      ? Number(
          (
            validRtts.reduce((acc, s) => acc + s.jitter_ms, 0) /
            validRtts.length
          ).toFixed(1)
        )
      : speedBenchmark.jitterMs > 0
        ? speedBenchmark.jitterMs
        : null;

  const avgPacketLoss =
    qosStats.length > 0
      ? Number(
          (
            qosStats.reduce((acc, s) => acc + (s.packet_loss_pct || 0), 0) /
            qosStats.length
          ).toFixed(1)
        )
      : null;

  const urgentAlertsCount = securityAlerts.filter(
    (a) => a.severity === "CRITICAL" || a.severity === "HIGH"
  ).length;

  const verdict = getNetworkHealthVerdict({
    internetReachable,
    browserOnline,
    apiOnline,
    avgLatencyMs: avgLatency,
    packetLossPct: avgPacketLoss,
    securityScore,
    urgentAlertsCount,
  });

  const speedSuitability = getSpeedSuitability(speedBenchmark.downloadMbps);
  const responsiveness = getResponsivenessRating(avgLatency, avgJitter);
  const safety = classifySafety(securityScore);

  const verdictStyles = {
    healthy: {
      surface: "bg-emerald-50/75 border-emerald-200/90",
      dot: "bg-emerald-500",
      label: "text-emerald-800",
      ring: "bg-emerald-100 text-emerald-700",
    },
    caution: {
      surface: "bg-amber-50/80 border-amber-200/90",
      dot: "bg-amber-500",
      label: "text-amber-900",
      ring: "bg-amber-100 text-amber-700",
    },
    action: {
      surface: "bg-rose-50/80 border-rose-200/90",
      dot: "bg-rose-500",
      label: "text-rose-900",
      ring: "bg-rose-100 text-rose-700",
    },
    offline: {
      surface: "bg-slate-100 border-slate-200",
      dot: "bg-slate-400",
      label: "text-slate-800",
      ring: "bg-slate-200 text-slate-600",
    },
  }[verdict.status];

  const handleEasyPdfDownload = async () => {
    setGeneratingPdf(true);
    try {
      const res = await netpulseApi.generateReport("My Wi-Fi Health Summary");
      const downloaded = await downloadFromApi(
        netpulseApi.getReportPdfUrl(res.report.id, "simple"),
        `NetPulse_User_Summary_Report_${res.report.id}.pdf`,
        { openAfterSave: true }
      );
      postStatusNotice(
        "success",
        "Easy PDF Report Ready",
        downloaded.savedPath
          ? `Saved to ${downloaded.savedPath} and opened.`
          : "Your plain-English Wi-Fi report has been downloaded."
      );
    } catch {
      postStatusNotice(
        "info",
        "Opening Easy Reports",
        "Taking you to the Easy Reports page to preview or print your summary."
      );
      router.push("/reports");
    } finally {
      setGeneratingPdf(false);
    }
  };

  const gaugeSublabel = speedBenchmark.isRunning
    ? speedBenchmark.phase === "PING"
      ? "Checking response time..."
      : speedBenchmark.phase === "DOWNLOAD"
        ? "Measuring download speed..."
        : "Measuring upload speed..."
    : speedSuitability.label;

  return (
    <div className="space-y-6">
      {/* Hero Traffic-Light Health Banner */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, ease: EASE_OUT_EXPO }}
        className={`rounded-3xl border p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 ${verdictStyles.surface}`}
      >
        <div className="flex items-start gap-4 sm:gap-5 min-w-0">
          <div
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0 ${verdictStyles.ring}`}
          >
            {verdict.status === "healthy" ? (
              <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            ) : verdict.status === "caution" ? (
              <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            ) : (
              <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            )}
          </div>

          <div className="space-y-1.5 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-slate-900 tracking-tight leading-tight">
              {verdict.headline}
            </h1>
            <p className="text-sm text-slate-700 max-w-2xl leading-relaxed">
              {verdict.summary}
            </p>
          </div>
        </div>

        {/* One-Click Actions */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            transition={SPRING_SNAPPY}
            onClick={() =>
              speedBenchmark.isRunning ? stopSpeedBenchmark() : runSpeedBenchmark()
            }
            className={`px-5 py-2.5 rounded-full font-heading font-semibold text-sm cursor-pointer shadow-xs transition-colors duration-200 ${
              speedBenchmark.isRunning
                ? "bg-rose-600 hover:bg-rose-700 text-white"
                : "hyper-hero-gradient hover:brightness-105 text-white shadow-blue-500/20"
            }`}
          >
            {speedBenchmark.isRunning
              ? `Stop Test (${speedBenchmark.progressPct}%)`
              : "Test Speed"}
          </motion.button>

          <motion.button
            type="button"
            disabled={isScanning}
            whileHover={isScanning ? undefined : { y: -1 }}
            whileTap={isScanning ? undefined : { scale: 0.97 }}
            transition={SPRING_SNAPPY}
            onClick={() => triggerScan("auto")}
            className="px-4 py-2.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-800 font-heading font-medium text-sm cursor-pointer disabled:opacity-60 transition-colors duration-200"
          >
            {isScanning ? "Checking Wi-Fi..." : "Check My Wi-Fi"}
          </motion.button>

          <motion.button
            type="button"
            disabled={generatingPdf}
            whileHover={generatingPdf ? undefined : { y: -1 }}
            whileTap={generatingPdf ? undefined : { scale: 0.97 }}
            transition={SPRING_SNAPPY}
            onClick={handleEasyPdfDownload}
            className="px-4 py-2.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-800 font-heading font-medium text-sm cursor-pointer disabled:opacity-60 transition-colors duration-200 inline-flex items-center gap-2"
          >
            <svg className="w-4 h-4 text-blue-600 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>{generatingPdf ? "Building PDF..." : "Download Easy PDF Report"}</span>
          </motion.button>
        </div>
      </motion.section>

      {/* Main Content: Speedometer + 3 Everyday Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Visual Speedometer Card */}
        <MotionCard
          index={0}
          className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 flex flex-col justify-between space-y-6"
        >
          <div className="space-y-1">
            <h2 className="text-xl font-heading font-semibold text-slate-900">
              Internet Speed
            </h2>
            <p className="text-sm text-slate-500">
              {speedSuitability.detail}
            </p>
          </div>

          <div className="py-1">
            <HyperSpeedGauge
              value={
                speedBenchmark.isRunning
                  ? speedBenchmark.gaugeValue
                  : speedBenchmark.downloadMbps
              }
              label={
                speedBenchmark.isRunning && speedBenchmark.phase === "PING"
                  ? "ms"
                  : "Mbps"
              }
              sublabel={gaugeSublabel}
              isRunning={speedBenchmark.isRunning}
              phase={speedBenchmark.phase}
            />
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100">
            <div>
              <div className="text-sm text-slate-500 font-heading">
                Download speed
              </div>
              <div className="text-2xl font-heading font-semibold text-slate-900 tabular-nums mt-0.5">
                {speedBenchmark.downloadMbps > 0
                  ? `${speedBenchmark.downloadMbps} Mbps`
                  : "Ready"}
              </div>
            </div>
            <div className="border-l border-slate-100 pl-4">
              <div className="text-sm text-slate-500 font-heading">
                Upload speed
              </div>
              <div className="text-2xl font-heading font-semibold text-slate-900 tabular-nums mt-0.5">
                {speedBenchmark.uploadMbps > 0
                  ? `${speedBenchmark.uploadMbps} Mbps`
                  : "Ready"}
              </div>
            </div>
          </div>
        </MotionCard>

        {/* Right Column: 3 Everyday Cards */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Card 1: Activity Suitability & Speed */}
          <MotionCard
            index={1}
            className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1.5">
              <h2 className="text-lg font-heading font-semibold text-slate-900">
                Streaming &amp; Video Calls
              </h2>
              <p className="text-sm text-slate-600 max-w-md">
                {speedSuitability.detail}
              </p>
            </div>
            <div
              className={`px-4 py-2 rounded-full text-sm font-heading font-semibold shrink-0 self-start sm:self-center ${
                speedSuitability.tone === "emerald"
                  ? "bg-emerald-50 text-emerald-700"
                  : speedSuitability.tone === "blue"
                    ? "bg-blue-50 text-blue-700"
                    : speedSuitability.tone === "amber"
                      ? "bg-amber-50 text-amber-800"
                      : "bg-slate-100 text-slate-700"
              }`}
            >
              {speedSuitability.label}
            </div>
          </MotionCard>

          {/* Card 2: Responsiveness */}
          <MotionCard
            index={2}
            className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1.5">
              <h2 className="text-lg font-heading font-semibold text-slate-900">
                Responsiveness
              </h2>
              <p className="text-sm text-slate-600 max-w-md">
                {responsiveness.detail}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
              <span
                className={`px-4 py-2 rounded-full text-sm font-heading font-semibold ${
                  responsiveness.tone === "emerald"
                    ? "bg-emerald-50 text-emerald-700"
                    : responsiveness.tone === "amber"
                      ? "bg-amber-50 text-amber-800"
                      : responsiveness.tone === "rose"
                        ? "bg-rose-50 text-rose-700"
                        : "bg-slate-100 text-slate-700"
                }`}
              >
                {responsiveness.label}
              </span>
            </div>
          </MotionCard>

          {/* Card 3: Connected Devices + Safety Score */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 flex-1">
            <MotionCard
              index={3}
              className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <h2 className="text-lg font-heading font-semibold text-slate-900">
                  Connected Devices
                </h2>
                <div className="text-3xl font-heading font-semibold text-slate-900 tabular-nums">
                  {onlineDevices.length}{" "}
                  <span className="text-base font-normal text-slate-500">
                    online
                  </span>
                </div>
                <p className="text-sm text-slate-600">
                  {devices.length === 0
                    ? "Run a Wi-Fi check to see devices on your network."
                    : `${devices.length} total ${devices.length === 1 ? "device" : "devices"} recognized on your Wi-Fi.`}
                </p>
              </div>
              <Link
                href="/discovery"
                className="text-sm font-heading font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 transition-colors duration-200"
              >
                <span>View my Wi-Fi devices</span>
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </Link>
            </MotionCard>

            <MotionCard
              index={4}
              className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <h2 className="text-lg font-heading font-semibold text-slate-900">
                  Safety Score
                </h2>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-heading font-semibold text-slate-900 tabular-nums">
                    {securityScore > 0 ? `${securityScore}/100` : "--"}
                  </span>
                  {securityScore > 0 && securityGrade && securityGrade !== "--" && (
                    <span className="text-sm font-heading font-semibold text-blue-600">
                      Grade {securityGrade}
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-600">
                  {safety.summary}
                </p>
              </div>
              <Link
                href="/security"
                className="text-sm font-heading font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 transition-colors duration-200"
              >
                <span>Open safety checkup</span>
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </Link>
            </MotionCard>
          </div>
        </div>
      </div>
    </div>
  );
}
