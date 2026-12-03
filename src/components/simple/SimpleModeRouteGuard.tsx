"use client";

import { EASE_OUT_EXPO, SPRING_SNAPPY } from "@/components/ui/MotionPrimitives";
import { netpulseActions } from "@/store/useNetPulseStore";
import { motion } from "motion/react";
import Link from "next/link";
import React from "react";

export function SimpleModeRouteGuard({
  toolName,
  description,
}: {
  toolName: string;
  description: string;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: EASE_OUT_EXPO }}
      className="max-w-xl mx-auto mt-6 sm:mt-12 bg-white border border-slate-200 rounded-3xl p-7 sm:p-10 text-center space-y-5 shadow-xs"
    >
      <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
        <svg
          className="w-6 h-6"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M12 8v4M12 16h.01" />
        </svg>
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-heading font-semibold text-slate-900 tracking-tight">
          {toolName}
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
          {description} Switch to Admin / NOC mode to open these advanced tools, or return to your everyday Internet Health view.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <motion.button
          type="button"
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.97 }}
          transition={SPRING_SNAPPY}
          onClick={() => netpulseActions.setUiMode("admin")}
          className="w-full sm:w-auto px-5 py-2.5 rounded-full hyper-hero-gradient hover:brightness-105 text-white font-heading font-semibold text-sm cursor-pointer shadow-xs shadow-blue-500/20"
        >
          Switch to Admin / Technical Mode
        </motion.button>
        <Link
          href="/"
          className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-heading font-medium text-sm transition-colors duration-200 text-center"
        >
          Back to Internet Health
        </Link>
      </div>
    </motion.section>
  );
}
