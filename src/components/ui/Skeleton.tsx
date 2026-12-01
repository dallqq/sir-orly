"use client";

import React from "react";

export type SkeletonTone = "light" | "dark" | "blue";

export function Skeleton({
  className = "",
  tone = "light",
  style,
}: {
  className?: string;
  tone?: SkeletonTone;
  style?: React.CSSProperties;
}) {
  const toneClass =
    tone === "dark"
      ? "np-skeleton-dark"
      : tone === "blue"
        ? "np-skeleton-blue"
        : "np-skeleton";

  return (
    <div
      aria-hidden="true"
      style={style}
      className={`rounded-xl ${toneClass} ${className}`}
    />
  );
}

export function SkeletonText({
  lines = 2,
  tone = "light",
  className = "",
}: {
  lines?: number;
  tone?: SkeletonTone;
  className?: string;
}) {
  const widths = ["w-full", "w-11/12", "w-4/5", "w-3/4", "w-2/3"];
  return (
    <div aria-hidden="true" className={`space-y-2 ${className}`}>
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          tone={tone}
          className={`h-3 rounded-full ${
            idx === lines - 1 && lines > 1 ? widths[idx % widths.length] : "w-full"
          }`}
        />
      ))}
    </div>
  );
}

export function SkeletonCircle({
  size = "w-10 h-10",
  tone = "light",
  className = "",
}: {
  size?: string;
  tone?: SkeletonTone;
  className?: string;
}) {
  return <Skeleton tone={tone} className={`rounded-full shrink-0 ${size} ${className}`} />;
}

export function SkeletonPill({
  className = "h-6 w-20",
  tone = "light",
}: {
  className?: string;
  tone?: SkeletonTone;
}) {
  return <Skeleton tone={tone} className={`rounded-full ${className}`} />;
}

export function SkeletonTableRows({
  rows = 5,
  columns = 6,
  compact = false,
}: {
  rows?: number;
  columns?: number;
  compact?: boolean;
}) {
  const widthCycle = ["w-20", "w-28", "w-24", "w-32", "w-16", "w-24", "w-20", "w-14", "w-20", "w-24"];
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <tr key={`skel-row-${rowIdx}`} aria-hidden="true">
          {Array.from({ length: columns }).map((__, colIdx) => (
            <td key={`skel-cell-${rowIdx}-${colIdx}`} className={compact ? "py-2.5 px-3" : "py-3.5 px-3"}>
              <Skeleton
                className={`h-3.5 rounded-full ${widthCycle[(rowIdx + colIdx) % widthCycle.length]}`}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function PingRowSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="divide-y divide-slate-100">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={`ping-skel-${idx}`}
          className="flex items-center justify-between gap-3 py-3.5 px-4"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <SkeletonCircle size="w-2.5 h-2.5" />
            <div className="space-y-1.5 flex-1 max-w-[200px]">
              <Skeleton className="h-3.5 w-28 rounded-full" />
              <Skeleton className="h-2.5 w-40 rounded-full" />
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Skeleton className="h-3.5 w-12 rounded-full" />
            <div className="flex items-end gap-[3px] h-4">
              <Skeleton className="w-[3.5px] h-1.5 rounded-full" />
              <Skeleton className="w-[3.5px] h-2.5 rounded-full" />
              <Skeleton className="w-[3.5px] h-3 rounded-full" />
              <Skeleton className="w-[3.5px] h-4 rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function LanDeviceCardSkeleton({
  featured = false,
}: {
  featured?: boolean;
}) {
  const tone: SkeletonTone = featured ? "blue" : "light";
  return (
    <div
      aria-hidden="true"
      className={`rounded-3xl p-5 border space-y-4 ${
        featured
          ? "hyper-hero-gradient border-blue-600"
          : "bg-white border-slate-200/90"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <Skeleton tone={tone} className="w-11 h-11 rounded-2xl shrink-0" />
          <div className="space-y-2 flex-1 min-w-0">
            <Skeleton tone={tone} className="h-4 w-32 rounded-full" />
            <Skeleton tone={tone} className="h-3 w-44 rounded-full" />
            <Skeleton tone={tone} className="h-2.5 w-28 rounded-full" />
          </div>
        </div>
        <Skeleton tone={tone} className="w-24 sm:w-32 h-11 rounded-xl shrink-0" />
      </div>

      <div
        className={`grid grid-cols-3 gap-3 pt-3 border-t ${
          featured ? "border-white/15" : "border-slate-100"
        }`}
      >
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton tone={tone} className="h-2.5 w-14 rounded-full" />
            <Skeleton tone={tone} className="h-3.5 w-20 rounded-full" />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-end gap-1.5 pt-2">
        <SkeletonPill tone={tone} className="h-6 w-12" />
        <SkeletonPill tone={tone} className="h-6 w-12" />
        <SkeletonPill tone={tone} className="h-6 w-12" />
      </div>
    </div>
  );
}

export function SecurityAdvisoryCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="bg-white border border-slate-200/90 rounded-3xl p-6 space-y-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <SkeletonPill className="h-5 w-16" />
          <Skeleton className="h-3 w-24 rounded-full" />
        </div>
        <Skeleton className="h-3 w-24 rounded-full" />
      </div>
      <Skeleton className="h-4 w-4/5 rounded-full" />
      <SkeletonText lines={2} />
      <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
        <Skeleton className="h-3.5 w-20 rounded-full" />
        <SkeletonPill className="h-7 w-20" />
      </div>
    </div>
  );
}

export function ChartAreaSkeleton({ height = "h-56" }: { height?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`w-full ${height} bg-[#FAFBFD] rounded-2xl border border-slate-200/80 p-4 flex flex-col justify-between`}
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-3 w-28 rounded-full" />
        <Skeleton className="h-3 w-36 rounded-full" />
      </div>
      <div className="flex items-end justify-between gap-3 flex-1 pt-6 pb-2 px-2">
        {[42, 68, 54, 84, 62, 76, 48].map((pct, idx) => (
          <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full gap-2">
            <Skeleton className="w-full max-w-[34px] rounded-full" style={{ height: `${pct}%` }} />
            <Skeleton className="h-2.5 w-8 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function TopologySkeleton() {
  return (
    <div
      aria-hidden="true"
      className="bg-white rounded-3xl border border-slate-200 overflow-hidden"
    >
      <div className="px-5 py-3.5 bg-slate-50/90 border-b border-slate-200/80 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <SkeletonCircle size="w-2.5 h-2.5" />
          <Skeleton className="h-4 w-56 rounded-full" />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-3 w-16 rounded-full" />
          <Skeleton className="h-3 w-16 rounded-full" />
        </div>
      </div>
      <div className="relative h-[410px] bg-[#F8FAFC] flex items-center justify-center p-6">
        <SkeletonCircle size="w-24 h-24" />
        <Skeleton className="absolute top-12 left-1/4 w-32 h-12 rounded-2xl" />
        <Skeleton className="absolute top-12 right-1/4 w-32 h-12 rounded-2xl" />
        <Skeleton className="absolute bottom-12 left-1/4 w-32 h-12 rounded-2xl" />
        <Skeleton className="absolute bottom-12 right-1/4 w-32 h-12 rounded-2xl" />
        <Skeleton className="absolute left-10 top-1/2 -translate-y-1/2 w-28 h-12 rounded-2xl hidden sm:block" />
        <Skeleton className="absolute right-10 top-1/2 -translate-y-1/2 w-28 h-12 rounded-2xl hidden sm:block" />
      </div>
    </div>
  );
}

export function SequenceStreamSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="space-y-2">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={`seq-skel-${idx}`}
          className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#F8FAFC] border border-slate-200/80"
        >
          <div className="flex items-center gap-2.5 flex-1">
            <SkeletonPill className="h-5 w-16" />
            <Skeleton className="h-3.5 w-28 rounded-full" />
            <Skeleton className="h-3 w-36 rounded-full hidden sm:block" />
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Skeleton className="h-3.5 w-16 rounded-full" />
            <Skeleton className="h-4 w-5 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PacketOsiSkeleton() {
  return (
    <div aria-hidden="true" className="p-5 space-y-3">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <Skeleton className="h-3.5 w-48 rounded-full" />
            <Skeleton className="h-3 w-14 rounded-full" />
          </div>
          {i < 2 && (
            <div className="space-y-2 pt-2 border-t border-slate-200/50">
              <div className="flex justify-between">
                <Skeleton className="h-2.5 w-24 rounded-full" />
                <Skeleton className="h-2.5 w-32 rounded-full" />
              </div>
              <div className="flex justify-between">
                <Skeleton className="h-2.5 w-20 rounded-full" />
                <Skeleton className="h-2.5 w-28 rounded-full" />
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function HexDumpSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-2.5">
      {[88, 94, 82, 96, 76, 90, 84, 62].map((w, idx) => (
        <div key={idx} className="flex items-center gap-3">
          <Skeleton tone="dark" className="h-3 w-10 rounded-full shrink-0" />
          <Skeleton tone="dark" className="h-3 rounded-full" style={{ width: `${w}%` }} />
        </div>
      ))}
    </div>
  );
}
