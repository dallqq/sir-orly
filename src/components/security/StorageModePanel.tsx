"use client";

import {
  EASE_OUT_EXPO,
  MotionCollapse,
  SPRING_SNAPPY,
} from "@/components/ui/MotionPrimitives";
import { netpulseApi } from "@/lib/api";
import { postStatusNotice, refreshAllNetworkData } from "@/store/useNetPulseStore";
import type { SystemHealthResponse } from "@/types/netpulse";
import { motion } from "motion/react";
import React, { useState } from "react";

export function StorageModePanel({
  health,
}: {
  health: SystemHealthResponse | null;
}) {
  const [dbMode, setDbMode] = useState<string>("SQLITE_LOCAL");
  const [cloudUrl, setCloudUrl] = useState<string>("");
  const [dbMessage, setDbMessage] = useState<string>("");
  const [applying, setApplying] = useState<boolean>(false);

  const activeDbProvider = health?.database?.provider || "Local SQLite WAL";
  const isCloudDb = activeDbProvider.toLowerCase().includes("postgres");

  const handleSwitchDatabase = async () => {
    setApplying(true);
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
    } finally {
      setApplying(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, delay: 0.05, ease: EASE_OUT_EXPO }}
      className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-5 sm:p-8 space-y-6"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-heading font-semibold text-slate-900">
            Storage
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">Telemetry persistence</p>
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
            {health?.database?.database_url_masked || "sqlite:///./netpulse.db"}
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

        <MotionCollapse isOpen={dbMode === "CLOUD_POSTGRESQL"}>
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
        </MotionCollapse>

        <motion.button
          type="button"
          disabled={applying}
          whileHover={applying ? undefined : { y: -1 }}
          whileTap={applying ? undefined : { scale: 0.97 }}
          transition={SPRING_SNAPPY}
          onClick={handleSwitchDatabase}
          className="w-full py-2.5 rounded-full bg-[#141B2D] hover:bg-slate-800 disabled:opacity-50 text-white font-heading font-semibold text-xs cursor-pointer transition-colors duration-200"
        >
          {applying ? "Applying..." : "Apply Mode"}
        </motion.button>

        <MotionCollapse isOpen={Boolean(dbMessage)}>
          <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-[11px] font-medium text-blue-900">
            {dbMessage}
          </div>
        </MotionCollapse>
      </div>
    </motion.div>
  );
}
