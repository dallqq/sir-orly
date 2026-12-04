"use client";

import { SimpleOverviewView } from "@/components/simple/SimpleOverviewView";
import {
  BandwidthThroughputChart,
  LiveLatencyAreaChart,
  OsiProtocolDonutChart,
} from "@/components/dashboard/TelemetryCharts";
import {
  HyperSpeedGauge,
  LanDeviceCard,
  MetricWaveCard,
  PingTargetRow,
} from "@/components/ui/HyperComponents";
import {
  EASE_OUT_EXPO,
  MotionCard,
  MotionTabPanel,
  SPRING_SNAPPY,
} from "@/components/ui/MotionPrimitives";
import { OverviewPageSkeleton } from "@/components/ui/PageSkeletons";
import { LanDeviceCardSkeleton, PingRowSkeleton } from "@/components/ui/Skeleton";
import { netpulseApi } from "@/lib/api";
import { downloadFromApi } from "@/lib/download";
import { useNetPulseStore } from "@/store/useNetPulseStore";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";

export default function NocOverviewPage() {
  const router = useRouter();
  const {
    uiMode,
    hasInitialLoaded,
    activeInterface,
    devices,
    qosStats,
    securityScore,
    securityGrade,
    securityAlerts,
    latestProtocolBreakdown,
    telemetrySeries,
    totalMbRecv,
    totalMbSent,
    speedBenchmark,
    isScanning,
    triggerScan,
    runSpeedBenchmark,
    stopSpeedBenchmark,
    postStatusNotice,
  } = useNetPulseStore();

  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [chartTab, setChartTab] = useState<"analysis" | "overview" | "protocol">("analysis");
  const [selectedFeatureMetric, setSelectedFeatureMetric] = useState<
    "download" | "upload" | "ping" | "jitter"
  >("download");

  if (!hasInitialLoaded) {
    return <OverviewPageSkeleton />;
  }

  if (uiMode === "simple") {
    return <SimpleOverviewView />;
  }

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
      : null;

  const avgJitter =
    validRtts.length > 0
      ? Number(
        (
          validRtts.reduce((acc, s) => acc + s.jitter_ms, 0) /
          validRtts.length
        ).toFixed(1)
      )
      : null;

  const downloadGb = totalMbRecv > 0 ? Number((totalMbRecv / 1024).toFixed(1)) : 0;
  const uploadGb = totalMbSent > 0 ? Number((totalMbSent / 1024).toFixed(1)) : 0;

  const handleQuickReport = async () => {
    setGeneratingPdf(true);
    try {
      const res = await netpulseApi.generateReport();
      const downloaded = await downloadFromApi(
        netpulseApi.getReportPdfUrl(res.report.id),
        `NetPulse_Diagnostic_Report_${res.report.id}.pdf`,
        { openAfterSave: true }
      );
      postStatusNotice(
        "success",
        "Official PDF Report Generated",
        downloaded.savedPath
          ? `Saved to ${downloaded.savedPath}`
          : `Compiled Diagnostic Report #${res.report.id}.`
      );
    } catch {
      postStatusNotice(
        "info",
        "Opening Report Builder",
        "Redirected to the Diagnostic Report Center."
      );
      router.push("/reports");
    } finally {
      setGeneratingPdf(false);
    }
  };

  // Build dynamic sparkline arrays from telemetrySeries
  const rxSpark = telemetrySeries.map((p) => p.rx_kbps);
  const txSpark = telemetrySeries.map((p) => p.tx_kbps);
  const rttSpark = telemetrySeries.map((p) => p.avg_rtt_ms);
  const jitterSpark = telemetrySeries.map((p) => p.jitter_ms);

  // Determine what value to display on the main gauge based on user card selection
  const activeGaugeValue =
    speedBenchmark.isRunning
      ? speedBenchmark.gaugeValue
      : selectedFeatureMetric === "download"
        ? speedBenchmark.downloadMbps
        : selectedFeatureMetric === "upload"
          ? speedBenchmark.uploadMbps
          : selectedFeatureMetric === "ping"
            ? (avgLatency ?? 0)
            : (avgJitter ?? 0);

  const activeGaugeUnit = speedBenchmark.isRunning
    ? speedBenchmark.phase === "PING"
      ? "ms"
      : "mbps"
    : selectedFeatureMetric === "ping" || selectedFeatureMetric === "jitter"
      ? "ms"
      : "mbps";

  const chartTabs = [
    { id: "analysis" as const, label: "Analysis" },
    { id: "overview" as const, label: "Overview Bars" },
    { id: "protocol" as const, label: "OSI Layers" },
  ];

  return (
    <div className="space-y-6">
      {/* Top Hero Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (5 cols on XL): Speed Test Console & 2x2 Metric Wave Cards */}
        <div className="xl:col-span-5 space-y-5">
          {/* Speed Test Main Card */}
          <MotionCard
            index={0}
            className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-5"
          >
            {/* Card Header */}
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h1 className="text-xl sm:text-3xl font-heading font-semibold text-slate-900 tracking-tight">
                  Speed Test &amp; QoS Gauge
                </h1>
                <p className="text-xs text-slate-500 font-normal mt-0.5">
                  Test your throughput, subnet latency &amp; jitter
                </p>
              </div>
              <span className="px-3 py-1 rounded-full text-[11px] font-typewriter font-medium bg-blue-50 text-blue-600 border border-blue-100 shrink-0">
                {speedBenchmark.isRunning ? `● ${speedBenchmark.phase}` : "● READY"}
              </span>
            </div>

            {/* Server & Location Info Pill Card */}
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#F8FAFC] border border-slate-200">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-full hyper-hero-gradient text-white flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <rect x="3" y="4" width="18" height="6" rx="2" />
                    <rect x="3" y="14" width="18" height="6" rx="2" />
                    <path d="M7 7h.01M7 17h.01" strokeLinecap="round" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-400">Server / NIC</div>
                  <div className="text-xs font-heading font-medium text-slate-900 truncate">
                    {activeInterface.interface_name !== "--"
                      ? `NETPULSE · ${activeInterface.interface_name}`
                      : "--"}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 min-w-0 border-t border-slate-200 pt-3 min-[420px]:border-t-0 min-[420px]:pt-0 min-[420px]:border-l min-[420px]:pl-3">
                <div className="w-10 h-10 rounded-full bg-slate-200/75 text-slate-700 flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-400">Local IP / CIDR</div>
                  <div className="text-xs font-typewriter font-medium text-slate-900 truncate">
                    {activeInterface.local_ip !== "--" ? activeInterface.local_ip : "--"}
                  </div>
                </div>
              </div>
            </div>

            {/* Circular Speedometer Gauge */}
            <div className="py-1">
              <HyperSpeedGauge
                value={activeGaugeValue}
                label={activeGaugeUnit}
                sublabel={
                  activeInterface.gateway_ip !== "--"
                    ? `Gateway ${activeInterface.gateway_ip} · ${activeInterface.subnet_cidr}`
                    : "Gateway -- · --"
                }
                isRunning={speedBenchmark.isRunning}
                phase={speedBenchmark.phase}
              />
            </div>

            {/* Download / Upload Volume Summary Row */}
            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-center">
              <div>
                <div className="inline-flex items-center gap-1 text-xs font-heading font-medium text-slate-400">
                  <span className="text-blue-600 font-medium">↓</span> Download Volume
                </div>
                <div className="text-2xl sm:text-3xl font-semibold font-typewriter text-slate-900 mt-0.5 tabular-nums">
                  {downloadGb > 0 ? `${downloadGb} GB` : "--"}
                </div>
              </div>
              <div className="border-l border-slate-100">
                <div className="inline-flex items-center gap-1 text-xs font-heading font-medium text-slate-400">
                  <span className="text-blue-600 font-medium">↑</span> Upload Volume
                </div>
                <div className="text-2xl sm:text-3xl font-semibold font-typewriter text-slate-900 mt-0.5 tabular-nums">
                  {uploadGb > 0 ? `${uploadGb} GB` : "--"}
                </div>
              </div>
            </div>

            {/* Full-Width Gradient Pill Button */}
            <motion.button
              type="button"
              whileHover={{ y: -1, scale: 1.01 }}
              whileTap={{ scale: 0.975 }}
              transition={SPRING_SNAPPY}
              onClick={() =>
                speedBenchmark.isRunning
                  ? stopSpeedBenchmark()
                  : runSpeedBenchmark()
              }
              className={`w-full py-3.5 rounded-full font-heading font-semibold text-sm transition-colors duration-200 ease-out cursor-pointer shadow-xs ${speedBenchmark.isRunning
                ? "bg-rose-500 hover:bg-rose-600 text-white shadow-rose-500/20"
                : "hyper-hero-gradient hover:brightness-105 text-white shadow-blue-500/20"
                }`}
            >
              {speedBenchmark.isRunning
                ? `Stop Test (${speedBenchmark.progressPct}%)`
                : "Start Speed & QoS Test"}
            </motion.button>
          </MotionCard>

          {/* 2x2 Metric Sparkline Cards */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <MetricWaveCard
              index={1}
              title="Download"
              value={speedBenchmark.downloadMbps > 0 ? speedBenchmark.downloadMbps : "--"}
              unit="mbps"
              icon="↓"
              featured={selectedFeatureMetric === "download"}
              sparkline={rxSpark}
              onClick={() => setSelectedFeatureMetric("download")}
            />
            <MetricWaveCard
              index={2}
              title="Upload"
              value={speedBenchmark.uploadMbps > 0 ? speedBenchmark.uploadMbps : "--"}
              unit="mbps"
              icon="↑"
              featured={selectedFeatureMetric === "upload"}
              sparkline={txSpark}
              onClick={() => setSelectedFeatureMetric("upload")}
            />
            <MetricWaveCard
              index={3}
              title="Ping"
              value={avgLatency !== null ? avgLatency : speedBenchmark.pingMs > 0 ? speedBenchmark.pingMs : "--"}
              unit="ms"
              subtitle="RTT"
              featured={selectedFeatureMetric === "ping"}
              sparkline={rttSpark}
              onClick={() => setSelectedFeatureMetric("ping")}
            />
            <MetricWaveCard
              index={4}
              title="Jitter"
              value={avgJitter !== null ? avgJitter : speedBenchmark.jitterMs > 0 ? speedBenchmark.jitterMs : "--"}
              unit="ms"
              subtitle="QoS"
              featured={selectedFeatureMetric === "jitter"}
              sparkline={jitterSpark}
              onClick={() => setSelectedFeatureMetric("jitter")}
            />
          </div>
        </div>

        {/* RIGHT COLUMN (7 cols on XL) */}
        <div className="xl:col-span-7 space-y-5">
          {/* Data Usage & Telemetry Analysis Card */}
          <MotionCard
            index={1}
            className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-5"
          >
            {/* Top Row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex flex-wrap items-center gap-4 sm:gap-8">
                <div>
                  <div className="text-[11px] font-heading font-semibold uppercase tracking-wider text-slate-400">
                    NIC Link Speed
                  </div>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-2xl sm:text-3xl font-bold font-typewriter text-slate-900 tracking-tight tabular-nums">
                      {activeInterface.speed_mbps > 0 ? activeInterface.speed_mbps : "--"}
                    </span>
                    <span className="text-xs font-heading font-semibold text-slate-400 uppercase">
                      Mbps
                    </span>
                  </div>
                </div>

                <div className="h-8 w-px bg-slate-200/80 hidden sm:block self-center" />

                <div>
                  <div className="text-[11px] font-heading font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                    Download
                  </div>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-2xl sm:text-3xl font-bold font-typewriter text-slate-900 tracking-tight tabular-nums">
                      {downloadGb > 0 ? downloadGb.toFixed(1) : "--"}
                    </span>
                    <span className="text-xs font-heading font-semibold text-slate-400 uppercase">
                      GB
                    </span>
                  </div>
                </div>

                <div className="h-8 w-px bg-slate-200/80 hidden sm:block self-center" />

                <div>
                  <div className="text-[11px] font-heading font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                    Upload
                  </div>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-2xl sm:text-3xl font-bold font-typewriter text-slate-900 tracking-tight tabular-nums">
                      {uploadGb > 0 ? uploadGb.toFixed(1) : "--"}
                    </span>
                    <span className="text-xs font-heading font-semibold text-slate-400 uppercase">
                      GB
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                <motion.button
                  type="button"
                  disabled={generatingPdf}
                  whileHover={generatingPdf ? undefined : { y: -1 }}
                  whileTap={generatingPdf ? undefined : { scale: 0.96 }}
                  transition={SPRING_SNAPPY}
                  onClick={handleQuickReport}
                  className="w-full sm:w-auto justify-center h-9 px-4 rounded-xl bg-[#141B2D] hover:bg-slate-800 disabled:opacity-50 text-white font-heading font-semibold text-xs transition-colors duration-200 cursor-pointer flex items-center gap-1.5 shadow-2xs"
                >
                  {generatingPdf ? (
                    <>
                      <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                        <path d="M12 2a10 10 0 0 1 10 10" />
                      </svg>
                      <span>Exporting...</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      <span>Export PDF</span>
                    </>
                  )}
                </motion.button>
              </div>
            </div>

            {/* Live Stream Indicator & Animated Chart Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50/70 border border-blue-100 text-[11px] font-typewriter font-medium text-blue-700">
                <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                <span>REAL-TIME 2S TELEMETRY STREAM ({telemetrySeries.length} SAMPLES)</span>
              </div>

              <div className="max-w-full overflow-x-auto no-scrollbar rounded-full bg-slate-50 border border-slate-200 p-1">
                <div className="inline-flex flex-nowrap items-center gap-1 min-w-max">
                  {chartTabs.map((tab) => {
                    const active = chartTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setChartTab(tab.id)}
                        className={`relative px-3 py-1 rounded-full text-xs font-heading font-medium transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 ${active ? "text-white" : "text-slate-600 hover:text-slate-900"
                          }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="overview-chart-tab-pill"
                            transition={SPRING_SNAPPY}
                            className="absolute inset-0 rounded-full bg-blue-600 shadow-2xs"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Active Chart Section */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-xl sm:text-2xl font-heading font-semibold text-slate-900 tracking-tight">
                  {chartTab === "analysis"
                    ? "Analysis — Real-Time Latency & Jitter Stream"
                    : chartTab === "overview"
                      ? "Overview — Live RX / TX Throughput Bars"
                      : "OSI Layer 2–7 Protocol Breakdown"}
                </h2>
              </div>

              <MotionTabPanel panelKey={chartTab}>
                {chartTab === "analysis" ? (
                  <LiveLatencyAreaChart data={telemetrySeries} />
                ) : chartTab === "overview" ? (
                  <BandwidthThroughputChart data={telemetrySeries} />
                ) : (
                  <OsiProtocolDonutChart protocolCounts={latestProtocolBreakdown} />
                )}
              </MotionTabPanel>
            </div>

            {/* Subnet Telemetry Key-Value Sheet */}
            <div className="pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-base sm:text-lg font-heading font-medium text-slate-900">
                  Subnet &amp; Interface Telemetry Summary
                </h3>
                <Link
                  href="/discovery"
                  className="text-xs font-heading font-medium text-blue-600 hover:underline"
                >
                  Show All ({devices.length} Hosts) →
                </Link>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-slate-500 font-medium">Average Subnet Ping</span>
                  <span className="font-semibold font-typewriter text-slate-900 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200/60 tabular-nums">
                    {avgLatency !== null ? `${avgLatency} ms` : "--"}
                  </span>
                </div>
                <div className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-slate-500 font-medium">Local IPv4 &amp; Subnet CIDR</span>
                  <span className="font-semibold font-typewriter text-blue-600 bg-blue-50/60 px-2.5 py-1 rounded-lg border border-blue-200/50">
                    {activeInterface.local_ip !== "--" ? (
                      <>
                        {activeInterface.local_ip}{" "}
                        <span className="text-blue-400 font-normal">({activeInterface.subnet_cidr})</span>
                      </>
                    ) : (
                      "--"
                    )}
                  </span>
                </div>
                <div className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-slate-500 font-medium">Default Gateway &amp; MAC</span>
                  <span className="font-semibold font-typewriter text-slate-800 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200/60">
                    {activeInterface.gateway_ip !== "--" ? (
                      <>
                        {activeInterface.gateway_ip}{" "}
                        <span className="text-slate-400 font-normal">· {activeInterface.mac_address}</span>
                      </>
                    ) : (
                      "--"
                    )}
                  </span>
                </div>
                <div className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-slate-500 font-medium">Active LAN Devices &amp; Security</span>
                  <span className="font-semibold font-typewriter text-emerald-600 bg-emerald-50/60 px-2.5 py-1 rounded-lg border border-emerald-200/50 tabular-nums">
                    {devices.length > 0 ? (
                      <>
                        {onlineDevices.length}/{devices.length} Online <span className="text-slate-300 mx-1">|</span> Score {securityScore}/100 ({securityGrade})
                      </>
                    ) : (
                      "-- / -- Online | Score --/100 (--)"
                    )}
                  </span>
                </div>
              </div>
            </div>
          </MotionCard>

          {/* Quick Ping Signal List Card */}
          <MotionCard
            index={2}
            className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl sm:text-2xl font-heading font-semibold text-slate-900 tracking-tight">
                  Live Host Ping &amp; Signal Quality
                </h2>
                <p className="text-xs text-slate-500 font-normal mt-0.5">
                  One-click latency signal bars across active subnet hosts
                </p>
              </div>
              <div className="flex items-center gap-2">
                <motion.button
                  type="button"
                  disabled={isScanning}
                  whileTap={isScanning ? undefined : { scale: 0.96 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => triggerScan("auto")}
                  className="px-3.5 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-600 font-heading font-medium text-xs transition-colors duration-200 cursor-pointer disabled:opacity-50"
                >
                  {isScanning ? "Scanning..." : "Scan Subnet"}
                </motion.button>
                <Link
                  href="/connectivity"
                  className="np-press px-3.5 py-1.5 rounded-full bg-[#141B2D] text-white font-heading font-medium text-xs hover:bg-slate-800"
                >
                  Ping Console →
                </Link>
              </div>
            </div>

            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-100 overflow-hidden">
              {isScanning && devices.length === 0 ? (
                <PingRowSkeleton count={4} />
              ) : devices.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 font-typewriter">
                  No discovered devices yet. Click &ldquo;Scan Subnet&rdquo; to detect active hosts.
                </div>
              ) : (
                devices.slice(0, 5).map((dev, idx) => (
                  <PingTargetRow
                    key={dev.ip_address}
                    index={idx}
                    ip={dev.ip_address}
                    hostname={dev.hostname}
                    subtitle={dev.vendor}
                    rttMs={dev.last_rtt_ms}
                    isOnline={dev.is_online}
                    rightActions={
                      <div className="flex items-center gap-1">
                        <Link
                          href={`/connectivity?target=${encodeURIComponent(
                            dev.ip_address
                          )}&autostart=ping`}
                          className="np-press px-2.5 py-1 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-600 text-[11px] font-heading font-medium"
                        >
                          Ping
                        </Link>
                        <Link
                          href={`/connectivity?target=${encodeURIComponent(
                            dev.ip_address
                          )}&tab=ports&autostart=scan`}
                          className="np-press px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-heading font-medium"
                        >
                          Ports
                        </Link>
                      </div>
                    }
                  />
                ))
              )}
            </div>
          </MotionCard>
        </div>
      </div>

      {/* Bottom Section: Featured LAN Device Cards + Security Advisories */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 8 Cols: LAN Device Cards */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl sm:text-2xl font-heading font-semibold text-slate-900 tracking-tight">
                LAN Devices{" "}
                <span className="text-blue-600 font-typewriter font-medium text-sm ml-1">
                  Found {devices.length} devices
                </span>
              </h2>
              <p className="text-xs text-slate-500 font-normal mt-0.5">
                Layer 2 ARP, Layer 3 ICMP &amp; Layer 4 TCP discovered subnet nodes
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/discovery"
                className="np-press px-4 py-1.5 rounded-full hyper-hero-gradient text-white text-xs font-heading font-medium hover:brightness-105"
              >
                Full LAN &amp; Topology →
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {isScanning && devices.length === 0 ? (
              <>
                <LanDeviceCardSkeleton featured />
                <LanDeviceCardSkeleton />
                <LanDeviceCardSkeleton />
                <LanDeviceCardSkeleton />
              </>
            ) : devices.length === 0 ? (
              <div className="md:col-span-2 p-8 text-center text-xs text-slate-400 font-typewriter bg-[#F8FAFC] rounded-2xl border border-dashed border-slate-200">
                No LAN devices discovered yet. Click &ldquo;Scan Subnet&rdquo; to discover network devices.
              </div>
            ) : (
              devices.slice(0, 4).map((dev, index) => (
                <LanDeviceCard
                  key={dev.ip_address}
                  index={index}
                  device={dev}
                  featured={index === 0}
                />
              ))
            )}
          </div>
        </div>

        {/* Right 4 Cols: Active Security & QoS Advisories */}
        <MotionCard
          index={3}
          className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 flex flex-col justify-between space-y-4"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg sm:text-xl font-heading font-semibold text-slate-900 tracking-tight">
                  Security Posture
                </h2>
                <p className="text-xs text-slate-500 font-normal mt-0.5">
                  Feature 5 deterministic rule engine
                </p>
              </div>
              <div className="px-3 py-1.5 rounded-2xl bg-blue-50 border border-blue-100 text-right font-typewriter">
                <div className="text-sm font-semibold text-blue-600 tabular-nums">
                  {securityAlerts.length > 0 || securityScore > 0
                    ? `${securityScore}/100 (${securityGrade})`
                    : "--/100 (--)"}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {securityAlerts.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 font-typewriter bg-[#F8FAFC] rounded-2xl border border-slate-200/80">
                  No active security advisories recorded yet. Run a subnet scan or security evaluation.
                </div>
              ) : (
                securityAlerts.slice(0, 3).map((alert, idx) => {
                  const badgeCls =
                    alert.severity === "CRITICAL"
                      ? "bg-rose-50 text-rose-600 border-rose-200"
                      : alert.severity === "HIGH"
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-blue-50 text-blue-600 border-blue-200";
                  return (
                    <motion.div
                      key={alert.id || idx}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: idx * 0.05, ease: EASE_OUT_EXPO }}
                      className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 hover:border-slate-300 transition-colors space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-typewriter font-medium px-2 py-0.5 rounded-full border ${badgeCls}`}
                        >
                          {alert.severity} · {alert.category}
                        </span>
                        <span className="text-[11px] font-typewriter font-medium text-slate-500">
                          {alert.target_ip}
                        </span>
                      </div>
                      <div className="text-xs font-heading font-medium text-slate-900">
                        {alert.title}
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        {alert.recommendation}
                      </p>
                    </motion.div>
                  );
                })
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs font-heading">
            <Link
              href="/security"
              className="font-medium text-blue-600 hover:underline"
            >
              Open Security Advisor ({securityAlerts.length}) →
            </Link>
            <Link
              href="/packets"
              className="font-medium text-slate-600 hover:text-blue-600 transition-colors"
            >
              Wireshark Sniffer →
            </Link>
          </div>
        </MotionCard>
      </div>
    </div>
  );
}
