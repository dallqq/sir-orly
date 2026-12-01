"use client";

import React from "react";
import {
  ChartAreaSkeleton,
  HexDumpSkeleton,
  LanDeviceCardSkeleton,
  PacketOsiSkeleton,
  PingRowSkeleton,
  SecurityAdvisoryCardSkeleton,
  SequenceStreamSkeleton,
  Skeleton,
  SkeletonCircle,
  SkeletonPill,
  SkeletonTableRows,
  SkeletonText,
} from "./Skeleton";

export function OverviewPageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading NOC overview" className="space-y-6 np-page-enter">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 5 cols: Speed Test Gauge + 2x2 Sparkline cards */}
        <div className="xl:col-span-5 space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-2">
                <Skeleton className="h-7 w-52 rounded-full" />
                <Skeleton className="h-3 w-44 rounded-full" />
              </div>
              <SkeletonPill className="h-6 w-20" />
            </div>

            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#F8FAFC] border border-slate-200">
              {[0, 1].map((i) => (
                <div key={i} className={`flex items-center gap-2.5 ${i === 1 ? "border-l border-slate-200 pl-3" : ""}`}>
                  <SkeletonCircle size="w-10 h-10" />
                  <div className="space-y-1.5 flex-1">
                    <Skeleton className="h-2.5 w-16 rounded-full" />
                    <Skeleton className="h-3.5 w-24 rounded-full" />
                  </div>
                </div>
              ))}
            </div>

            <div className="py-4 flex flex-col items-center justify-center space-y-3">
              <SkeletonCircle size="w-52 h-52" />
              <Skeleton className="h-7 w-28 rounded-full" />
              <Skeleton className="h-3 w-44 rounded-full" />
            </div>

            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100">
              {[0, 1].map((i) => (
                <div key={i} className={`flex flex-col items-center space-y-2 ${i === 1 ? "border-l border-slate-100" : ""}`}>
                  <Skeleton className="h-3 w-24 rounded-full" />
                  <Skeleton className="h-7 w-20 rounded-full" />
                </div>
              ))}
            </div>

            <SkeletonPill className="h-12 w-full" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            {[true, false, false, false].map((featured, idx) => (
              <div
                key={idx}
                className={`rounded-3xl p-4 sm:p-5 border space-y-3 ${
                  featured
                    ? "hyper-hero-gradient border-blue-600"
                    : "bg-white border-slate-200/90"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Skeleton tone={featured ? "blue" : "light"} className="h-4 w-20 rounded-full" />
                  <SkeletonPill tone={featured ? "blue" : "light"} className="h-4 w-10" />
                </div>
                <Skeleton tone={featured ? "blue" : "light"} className="h-7 w-24 rounded-full" />
                <Skeleton tone={featured ? "blue" : "light"} className="h-10 w-full rounded-xl" />
              </div>
            ))}
          </div>
        </div>

        {/* Right 7 cols: Data Usage & Charts + Ping Signal List */}
        <div className="xl:col-span-7 space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-6 sm:gap-8">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="space-y-1.5">
                    <Skeleton className="h-2.5 w-20 rounded-full" />
                    <Skeleton className="h-7 w-24 rounded-full" />
                  </div>
                ))}
              </div>
              <Skeleton className="h-9 w-28 rounded-xl" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <SkeletonPill className="h-7 w-56" />
              <SkeletonPill className="h-8 w-56" />
            </div>

            <Skeleton className="h-6 w-64 rounded-full" />
            <ChartAreaSkeleton height="h-56" />

            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-52 rounded-full" />
                <Skeleton className="h-3.5 w-28 rounded-full" />
              </div>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="py-2 flex items-center justify-between border-t border-slate-100 first:border-t-0">
                  <Skeleton className="h-3.5 w-36 rounded-full" />
                  <Skeleton className="h-6 w-32 rounded-lg" />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-1.5">
                <Skeleton className="h-6 w-56 rounded-full" />
                <Skeleton className="h-3 w-48 rounded-full" />
              </div>
              <div className="flex items-center gap-2">
                <SkeletonPill className="h-8 w-24" />
                <SkeletonPill className="h-8 w-28" />
              </div>
            </div>
            <div className="rounded-2xl border border-slate-100 overflow-hidden">
              <PingRowSkeleton count={4} />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom: LAN Devices + Security Posture */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1.5">
              <Skeleton className="h-6 w-48 rounded-full" />
              <Skeleton className="h-3 w-64 rounded-full" />
            </div>
            <SkeletonPill className="h-8 w-36" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <LanDeviceCardSkeleton featured />
            <LanDeviceCardSkeleton />
            <LanDeviceCardSkeleton />
            <LanDeviceCardSkeleton />
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-32 rounded-full" />
              <Skeleton className="h-3 w-40 rounded-full" />
            </div>
            <Skeleton className="h-9 w-24 rounded-2xl" />
          </div>
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between">
                  <SkeletonPill className="h-4 w-24" />
                  <Skeleton className="h-3 w-20 rounded-full" />
                </div>
                <Skeleton className="h-3.5 w-3/4 rounded-full" />
                <SkeletonText lines={2} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function DiscoveryPageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading LAN discovery" className="space-y-6 np-page-enter">
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <SkeletonPill className="h-6 w-52" />
            <Skeleton className="h-8 w-80 max-w-full rounded-full" />
            <Skeleton className="h-3 w-96 max-w-full rounded-full" />
          </div>
          <SkeletonPill className="h-10 w-72" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 space-y-2">
              <Skeleton className="h-2.5 w-24 rounded-full" />
              <Skeleton className="h-6 w-32 rounded-full" />
              <Skeleton className="h-2.5 w-20 rounded-full" />
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <SkeletonPill className="h-9 w-44" />
            <SkeletonPill className="h-9 w-36" />
            <SkeletonPill className="h-9 w-52" />
            <SkeletonPill className="h-9 w-40" />
          </div>
          <SkeletonPill className="h-9 w-60" />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          <LanDeviceCardSkeleton featured />
          <LanDeviceCardSkeleton />
          <LanDeviceCardSkeleton />
          <LanDeviceCardSkeleton />
        </div>

        <div className="xl:col-span-4 bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-40 rounded-full" />
              <Skeleton className="h-3 w-48 rounded-full" />
            </div>
            <Skeleton className="h-5 w-6 rounded-md" />
          </div>
          <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 space-y-2">
            <Skeleton className="h-5 w-36 rounded-full" />
            <Skeleton className="h-3.5 w-28 rounded-full" />
          </div>
          <div className="divide-y divide-slate-100">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="py-2.5 flex justify-between">
                <Skeleton className="h-3 w-24 rounded-full" />
                <Skeleton className="h-3 w-28 rounded-full" />
              </div>
            ))}
          </div>
          <SkeletonPill className="h-10 w-full" />
        </div>
      </div>
    </div>
  );
}

export function ConnectivityPageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading connectivity diagnostics" className="space-y-6 np-page-enter">
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <SkeletonPill className="h-6 w-56" />
          <Skeleton className="h-8 w-96 max-w-full rounded-full" />
          <Skeleton className="h-3 w-80 max-w-full rounded-full" />
        </div>
        <SkeletonPill className="h-10 w-72" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-5 space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-1.5">
                <Skeleton className="h-6 w-32 rounded-full" />
                <Skeleton className="h-3 w-48 rounded-full" />
              </div>
              <SkeletonCircle size="w-9 h-9" />
            </div>
            <SkeletonPill className="h-10 w-full" />
            <div className="rounded-2xl border border-slate-100 overflow-hidden">
              <PingRowSkeleton count={5} />
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <Skeleton className="h-5 w-44 rounded-full" />
            <Skeleton className="h-10 w-full rounded-2xl" />
            <div className="grid grid-cols-3 gap-2.5">
              <Skeleton className="h-9 rounded-xl" />
              <Skeleton className="h-9 rounded-xl" />
              <Skeleton className="h-9 rounded-xl" />
            </div>
            <SkeletonPill className="h-11 w-full" />
          </div>
        </div>

        <div className="xl:col-span-7 space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="space-y-1.5">
                <Skeleton className="h-5 w-64 rounded-full" />
                <Skeleton className="h-3 w-36 rounded-full" />
              </div>
              <SkeletonPill className="h-7 w-16" />
            </div>
            <SequenceStreamSkeleton count={4} />
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-56 rounded-full" />
              <Skeleton className="h-3 w-48 rounded-full" />
            </div>
            <div className="space-y-3.5">
              {[76, 52, 90, 44].map((w, idx) => (
                <div key={idx} className="space-y-1.5">
                  <div className="flex justify-between">
                    <Skeleton className="h-3 w-40 rounded-full" />
                    <Skeleton className="h-3 w-24 rounded-full" />
                  </div>
                  <Skeleton className="h-3 rounded-full" style={{ width: `${w}%` }} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-6 w-72 rounded-full" />
          <SkeletonPill className="h-6 w-28" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <tbody className="divide-y divide-slate-100">
              <SkeletonTableRows rows={4} columns={9} />
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function PacketsPageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading Wireshark packet analyzer" className="space-y-6 np-page-enter">
      <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <SkeletonPill className="h-6 w-64" />
            <Skeleton className="h-8 w-96 max-w-full rounded-full" />
            <Skeleton className="h-3 w-80 max-w-full rounded-full" />
          </div>
          <div className="flex items-center gap-2">
            <SkeletonPill className="h-9 w-28" />
            <SkeletonPill className="h-9 w-32" />
            <SkeletonPill className="h-9 w-24" />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <SkeletonPill className="h-8 w-44" />
            {[0, 1, 2, 3, 4].map((i) => (
              <SkeletonPill key={i} className="h-7 w-14" />
            ))}
          </div>
          <div className="flex items-center gap-2">
            <SkeletonPill className="h-9 w-24" />
            <SkeletonPill className="h-9 w-28" />
          </div>
        </div>
      </div>

      {/* Pane 1 Skeleton */}
      <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50/90 border-b border-slate-200/80 flex items-center justify-between">
          <Skeleton className="h-4 w-64 rounded-full" />
          <Skeleton className="h-3 w-48 rounded-full hidden sm:block" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <tbody className="divide-y divide-slate-100">
              <SkeletonTableRows rows={6} columns={7} compact />
            </tbody>
          </table>
        </div>
      </div>

      {/* Pane 2 & Pane 3 Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50/90 border-b border-slate-200/80 flex items-center justify-between">
            <Skeleton className="h-4 w-56 rounded-full" />
            <Skeleton className="h-3 w-28 rounded-full" />
          </div>
          <PacketOsiSkeleton />
        </div>
        <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 bg-slate-50/90 border-b border-slate-200/80 flex items-center justify-between">
            <Skeleton className="h-4 w-56 rounded-full" />
            <Skeleton className="h-3 w-16 rounded-full" />
          </div>
          <div className="p-5 flex-1 bg-[#141B2D]">
            <HexDumpSkeleton />
          </div>
        </div>
      </div>
    </div>
  );
}

export function SecurityPageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading security posture" className="space-y-8 np-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
        <div className="space-y-2">
          <Skeleton className="h-8 w-36 rounded-full" />
          <Skeleton className="h-3.5 w-64 rounded-full" />
        </div>
        <SkeletonPill className="h-10 w-32" />
      </div>

      {/* Posture Hero Skeleton */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
        <div className="flex items-center gap-6">
          <SkeletonCircle size="w-24 h-24" />
          <div className="space-y-2.5">
            <Skeleton className="h-3 w-24 rounded-full" />
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-7 w-28 rounded-full" />
              <SkeletonPill className="h-6 w-20" />
            </div>
            <Skeleton className="h-3 w-44 rounded-full" />
          </div>
        </div>

        <div className="lg:flex-1 lg:max-w-lg space-y-3">
          <div className="flex items-center justify-between">
            <Skeleton className="h-3 w-20 rounded-full" />
            <Skeleton className="h-3 w-24 rounded-full" />
          </div>
          <Skeleton className="h-2 w-full rounded-full" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="rounded-2xl p-4 bg-[#F8FAFC] border border-slate-100 space-y-3">
                <Skeleton className="h-7 w-10 rounded-lg" />
                <Skeleton className="h-3 w-16 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Advisories Section Skeleton */}
      <div className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-6 w-28 rounded-full" />
            <SkeletonPill className="h-6 w-10" />
          </div>
          <SkeletonPill className="h-10 w-80 max-w-full" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <SecurityAdvisoryCardSkeleton />
          <SecurityAdvisoryCardSkeleton />
          <SecurityAdvisoryCardSkeleton />
          <SecurityAdvisoryCardSkeleton />
        </div>
      </div>

      {/* Bottom Panels Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-32 rounded-full" />
              <Skeleton className="h-3 w-40 rounded-full" />
            </div>
            <SkeletonPill className="h-9 w-40" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Skeleton className="h-10 rounded-2xl" />
            <Skeleton className="h-10 rounded-2xl" />
          </div>
          <Skeleton className="h-10 rounded-2xl" />
          <SkeletonPill className="h-10 w-28" />
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-24 rounded-full" />
              <Skeleton className="h-3 w-36 rounded-full" />
            </div>
            <SkeletonPill className="h-6 w-16" />
          </div>
          <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200/80 p-4 space-y-3">
            <div className="flex justify-between">
              <Skeleton className="h-3 w-16 rounded-full" />
              <Skeleton className="h-3 w-28 rounded-full" />
            </div>
            <div className="flex justify-between">
              <Skeleton className="h-3 w-16 rounded-full" />
              <Skeleton className="h-3 w-36 rounded-full" />
            </div>
          </div>
          <Skeleton className="h-10 rounded-2xl" />
          <SkeletonPill className="h-10 w-full" />
        </div>
      </div>
    </div>
  );
}

export function ReportDocumentSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading diagnostic report" className="space-y-6 np-page-enter">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-6 w-48 rounded-full" />
            <SkeletonPill className="h-6 w-40" />
          </div>
          <ChartAreaSkeleton height="h-52" />
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-40 rounded-full" />
              <Skeleton className="h-3 w-48 rounded-full" />
            </div>
            <SkeletonPill className="h-6 w-20" />
          </div>
          <div className="divide-y divide-slate-100">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="py-2.5 flex items-center justify-between">
                <Skeleton className="h-3 w-28 rounded-full" />
                <SkeletonPill className="h-5 w-24" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-8">
        <div className="border-b border-slate-100 pb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <SkeletonPill className="h-6 w-44" />
              <SkeletonPill className="h-6 w-28" />
            </div>
            <Skeleton className="h-7 w-96 max-w-full rounded-full" />
            <Skeleton className="h-3 w-72 max-w-full rounded-full" />
          </div>
          <Skeleton className="h-16 w-44 rounded-2xl" />
        </div>

        <div className="space-y-4">
          <Skeleton className="h-5 w-64 rounded-full" />
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100">
            <SkeletonText lines={3} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                <Skeleton className="h-2.5 w-24 rounded-full" />
                <Skeleton className="h-7 w-20 rounded-full" />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <Skeleton className="h-5 w-48 rounded-full" />
          <div className="rounded-2xl border border-slate-200/80 overflow-hidden">
            <table className="w-full text-left border-collapse">
              <tbody className="divide-y divide-slate-100">
                <SkeletonTableRows rows={4} columns={6} />
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ReportsPageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading diagnostic reports" className="space-y-6 np-page-enter">
      <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <SkeletonPill className="h-6 w-60" />
            <Skeleton className="h-8 w-96 max-w-full rounded-full" />
            <Skeleton className="h-3 w-80 max-w-full rounded-full" />
          </div>
          <div className="flex items-center gap-2">
            <SkeletonPill className="h-9 w-36" />
            <SkeletonPill className="h-9 w-24" />
            <SkeletonPill className="h-9 w-24" />
          </div>
        </div>
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <SkeletonPill className="h-9 w-96 max-w-full" />
          <div className="flex items-center gap-2">
            <SkeletonPill className="h-9 w-48" />
            <SkeletonPill className="h-9 w-48" />
          </div>
        </div>
      </div>

      <ReportDocumentSkeleton />
    </div>
  );
}
