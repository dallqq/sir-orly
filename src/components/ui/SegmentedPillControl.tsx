"use client";

import React from "react";

export function SegmentedPillControl<T extends string>({
  options,
  value,
  onChange,
  size = "md",
}: {
  options: Array<{ id: T; label: string; count?: number; icon?: React.ReactNode }>;
  value: T;
  onChange: (next: T) => void;
  size?: "sm" | "md";
}) {
  return (
    <div className="inline-flex flex-wrap items-center gap-1 bg-white border border-slate-200/90 p-1.5 rounded-full">
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`rounded-full font-heading font-medium transition-all duration-200 ease-out cursor-pointer flex items-center gap-1.5 ${
              size === "sm" ? "px-3.5 py-1.5 text-xs" : "px-4 py-2 text-xs sm:text-sm"
            } ${
              active
                ? "bg-[#141B2D] text-white"
                : "text-slate-500 hover:text-slate-900 hover:bg-slate-100/70"
            }`}
          >
            {opt.icon && <span>{opt.icon}</span>}
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span
                className={`text-[10px] font-typewriter px-1.5 py-0.5 rounded-full ${
                  active
                    ? "bg-blue-500 text-white"
                    : "bg-slate-200/80 text-slate-600"
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
