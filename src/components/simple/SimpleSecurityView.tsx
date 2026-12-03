"use client";

import { SecurityScoreRing } from "@/components/security/SecurityScoreRing";
import {
  EASE_OUT_EXPO,
  MotionCard,
  SPRING_SNAPPY,
} from "@/components/ui/MotionPrimitives";
import {
  SIMPLE_GROUP_ORDER,
  SIMPLE_PRIORITY_ORDER,
  type SimpleGroup,
  type SimplePriority,
  type SimpleStep,
  classifySafety,
  friendlyDeviceName,
  translateAlertToSimpleStep,
} from "@/lib/simpleLanguage";
import { useNetPulseShallow } from "@/store/useNetPulseStore";
import { motion } from "motion/react";
import React, { useMemo } from "react";

function priorityBadgeClass(priority: SimplePriority): string {
  switch (priority) {
    case "Urgent":
      return "bg-rose-50 text-rose-700 border border-rose-200/80";
    case "Recommended":
      return "bg-amber-50 text-amber-800 border border-amber-200/80";
    default:
      return "bg-slate-100 text-slate-600 border border-slate-200/80";
  }
}

function groupDescription(group: SimpleGroup): string {
  switch (group) {
    case "On Your Computer":
      return "Settings you can adjust directly on this device.";
    case "On Your Wi-Fi Router":
      return "Checks for your home or office Wi-Fi router.";
    default:
      return "Notes about other phones, laptops, or smart devices on your Wi-Fi.";
  }
}

export function SimpleSecurityView({
  evaluating,
  onReEvaluate,
}: {
  evaluating: boolean;
  onReEvaluate: () => void;
}) {
  const {
    securityScore,
    securityGrade,
    securityAlerts,
    devices,
    activeInterface,
  } = useNetPulseShallow((s) => ({
    securityScore: s.securityScore,
    securityGrade: s.securityGrade,
    securityAlerts: s.securityAlerts,
    devices: s.devices,
    activeInterface: s.activeInterface,
  }));

  const safety = classifySafety(securityScore);

  const groupedSteps = useMemo(() => {
    const localIps = new Set<string>(["127.0.0.1"]);
    const gatewayIps = new Set<string>();
    const deviceNameByIp = new Map<string, string>();

    if (activeInterface.local_ip && activeInterface.local_ip !== "--") {
      localIps.add(activeInterface.local_ip);
    }
    if (activeInterface.gateway_ip && activeInterface.gateway_ip !== "--") {
      gatewayIps.add(activeInterface.gateway_ip);
    }

    for (const d of devices) {
      if (d.is_local_host) localIps.add(d.ip_address);
      if (d.is_gateway) gatewayIps.add(d.ip_address);
      deviceNameByIp.set(d.ip_address, friendlyDeviceName(d));
    }

    const byGroup = new Map<SimpleGroup, SimpleStep[]>();
    for (const g of SIMPLE_GROUP_ORDER) {
      byGroup.set(g, []);
    }

    const seenKeys = new Set<string>();
    securityAlerts.forEach((alert, idx) => {
      const step = translateAlertToSimpleStep(
        alert,
        localIps,
        gatewayIps,
        deviceNameByIp,
        idx
      );
      const dedupeKey = `${step.group}::${step.title}::${step.instruction}`;
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);
      byGroup.get(step.group)?.push(step);
    });

    for (const g of SIMPLE_GROUP_ORDER) {
      const list = byGroup.get(g);
      if (list) {
        list.sort(
          (a, b) =>
            SIMPLE_PRIORITY_ORDER[a.priority] - SIMPLE_PRIORITY_ORDER[b.priority]
        );
      }
    }

    return SIMPLE_GROUP_ORDER.map((group) => ({
      group,
      steps: byGroup.get(group) || [],
    })).filter((entry) => entry.steps.length > 0);
  }, [securityAlerts, devices, activeInterface.local_ip, activeInterface.gateway_ip]);

  const priorityCounts = useMemo(() => {
    let urgent = 0;
    let recommended = 0;
    let info = 0;
    for (const section of groupedSteps) {
      for (const step of section.steps) {
        if (step.priority === "Urgent") urgent += 1;
        else if (step.priority === "Recommended") recommended += 1;
        else info += 1;
      }
    }
    return { urgent, recommended, info, total: urgent + recommended + info };
  }, [groupedSteps]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-slate-900 tracking-tight leading-tight">
            Safety Checkup
          </h1>
          <p className="text-sm text-slate-600">
            Clear, step-by-step advice to keep your Wi-Fi and devices safe.
          </p>
        </div>

        <motion.button
          type="button"
          disabled={evaluating}
          whileHover={evaluating ? undefined : { y: -1 }}
          whileTap={evaluating ? undefined : { scale: 0.97 }}
          transition={SPRING_SNAPPY}
          onClick={onReEvaluate}
          className="w-full sm:w-auto px-5 py-2.5 rounded-full hyper-hero-gradient hover:brightness-105 disabled:opacity-50 text-white font-heading font-semibold text-sm cursor-pointer inline-flex items-center justify-center gap-2 shrink-0 shadow-xs shadow-blue-500/20"
        >
          <svg
            className={`w-4 h-4 ${evaluating ? "animate-pulse" : ""}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
          <span>{evaluating ? "Checking..." : "Run Safety Checkup"}</span>
        </motion.button>
      </div>

      {/* Visual Health Score Ring Hero */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, ease: EASE_OUT_EXPO }}
        className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 sm:gap-8"
      >
        <div className="flex flex-col min-[440px]:flex-row items-center text-center min-[440px]:text-left gap-5 sm:gap-6">
          <SecurityScoreRing score={securityScore} />
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center justify-center min-[440px]:justify-start gap-2.5">
              <h2 className="text-2xl sm:text-3xl font-heading font-semibold text-slate-900 tracking-tight">
                {safety.label}
              </h2>
              {securityScore > 0 && securityGrade && securityGrade !== "--" && (
                <span className="px-3 py-1 rounded-full text-xs font-heading font-semibold bg-blue-50 text-blue-700">
                  Grade {securityGrade}
                </span>
              )}
            </div>
            <p className="text-sm text-slate-600 max-w-lg leading-relaxed">
              {safety.summary}
            </p>
          </div>
        </div>

        {/* Plain-English Priority Summary */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4 lg:min-w-[300px]">
          <div className="rounded-2xl bg-rose-50/70 border border-rose-100 p-4 text-center">
            <div className="text-2xl font-heading font-semibold text-rose-700 tabular-nums">
              {priorityCounts.urgent}
            </div>
            <div className="text-xs font-heading font-medium text-rose-800 mt-1">
              Urgent
            </div>
          </div>
          <div className="rounded-2xl bg-amber-50/70 border border-amber-100 p-4 text-center">
            <div className="text-2xl font-heading font-semibold text-amber-800 tabular-nums">
              {priorityCounts.recommended}
            </div>
            <div className="text-xs font-heading font-medium text-amber-900 mt-1">
              Recommended
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 text-center">
            <div className="text-2xl font-heading font-semibold text-slate-700 tabular-nums">
              {priorityCounts.info}
            </div>
            <div className="text-xs font-heading font-medium text-slate-600 mt-1">
              Good to Know
            </div>
          </div>
        </div>
      </motion.section>

      {/* Grouped Plain-English Recommendations */}
      {groupedSteps.length === 0 ? (
        <MotionCard
          index={1}
          className="bg-white border border-slate-200 rounded-3xl p-10 text-center space-y-2.5"
        >
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <h2 className="text-lg font-heading font-semibold text-slate-900">
            Everything Looks Good
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            No safety issues were found during your latest checkup. Click Run Safety Checkup anytime to check again.
          </p>
        </MotionCard>
      ) : (
        <div className="space-y-5">
          {groupedSteps.map(({ group, steps }, groupIdx) => (
            <MotionCard
              key={group}
              index={groupIdx + 1}
              className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 space-y-4"
            >
              <div className="space-y-1">
                <h2 className="text-xl font-heading font-semibold text-slate-900">
                  {group}
                </h2>
                <p className="text-sm text-slate-500">{groupDescription(group)}</p>
              </div>

              <div className="divide-y divide-slate-100">
                {steps.map((step) => (
                  <div
                    key={step.id}
                    className="py-4 first:pt-2 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="space-y-1.5 min-w-0 max-w-2xl">
                      <h3 className="text-base font-heading font-semibold text-slate-900">
                        {step.title}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {step.instruction}
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-heading font-semibold shrink-0 self-start ${priorityBadgeClass(
                        step.priority
                      )}`}
                    >
                      {step.priority}
                    </span>
                  </div>
                ))}
              </div>
            </MotionCard>
          ))}
        </div>
      )}
    </div>
  );
}
