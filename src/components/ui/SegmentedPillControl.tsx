"use client";

import { SPRING_SNAPPY } from "@/components/ui/MotionPrimitives";
import { motion } from "motion/react";
import React, { useId } from "react";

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
  const pillGroupId = useId();

  return (
    <div className="max-w-full overflow-x-auto no-scrollbar rounded-full bg-white border border-slate-200/90 p-1.5 shadow-2xs">
      <div className="inline-flex flex-nowrap items-center gap-1 min-w-max">
        {options.map((opt) => {
          const active = opt.id === value;
          return (
            <motion.button
              key={opt.id}
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={SPRING_SNAPPY}
              onClick={() => onChange(opt.id)}
              className={`relative rounded-full font-heading font-medium transition-colors duration-200 ease-out cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                size === "sm" ? "px-3 sm:px-3.5 py-1.5 text-xs" : "px-3.5 sm:px-4 py-2 text-xs sm:text-sm"
              } ${
                active
                  ? "text-white"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              {active && (
                <motion.span
                  layoutId={`segmented-pill-${pillGroupId}`}
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-full bg-[#141B2D] shadow-xs"
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                {opt.icon && <span>{opt.icon}</span>}
                <span>{opt.label}</span>
                {opt.count !== undefined && (
                  <span
                    className={`text-[10px] font-typewriter px-1.5 py-0.5 rounded-full transition-colors duration-200 ${
                      active
                        ? "bg-blue-500 text-white"
                        : "bg-slate-200/80 text-slate-600"
                    }`}
                  >
                    {opt.count}
                  </span>
                )}
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
