"use client";

import { EASE_OUT_EXPO } from "@/components/ui/MotionPrimitives";
import type { DiscoveredDevice } from "@/types/netpulse";
import { motion } from "motion/react";
import React, { useState } from "react";

export function InteractiveSubnetTopology({
  devices,
  localIp,
  gatewayIp,
  onSelectDevice,
}: {
  devices: DiscoveredDevice[];
  localIp: string;
  gatewayIp: string;
  onSelectDevice?: (dev: DiscoveredDevice) => void;
}) {
  const [selectedIp, setSelectedIp] = useState<string | null>(null);

  if (!devices || devices.length === 0) {
    return (
      <div className="relative bg-white rounded-3xl border border-slate-200 p-12 text-center flex flex-col items-center justify-center min-h-[410px] space-y-2">
        <div className="text-sm font-heading font-medium text-slate-700">
          No Discovered Devices on Subnet Topology
        </div>
        <p className="text-xs text-slate-400 font-typewriter max-w-sm">
          Run a subnet scan to visualize the Layer 2/3 topology nodes, gateway link, and inter-host latency.
        </p>
      </div>
    );
  }

  const width = 820;
  const height = 430;
  const cx = width / 2;
  const cy = height / 2;
  const radius = 154;

  const gatewayNode = devices.find((d) => d.is_gateway) || {
    ip_address: gatewayIp || "--",
    mac_address: "--",
    hostname: "Default-Gateway",
    vendor: "--",
    os_guess: "Gateway Router",
    interface_name: "--",
    subnet_cidr: "--",
    is_online: true,
    is_gateway: true,
    is_local_host: false,
    discovery_method: "GATEWAY_ROUTE",
    last_rtt_ms: null,
    open_ports_summary: "",
  };

  const leafNodes = devices.filter(
    (d) => d.ip_address !== gatewayNode.ip_address
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
      className="relative bg-white rounded-3xl border border-slate-200 overflow-hidden"
    >
      <div className="px-5 py-3.5 bg-slate-50/90 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
          <span className="text-slate-900 font-heading font-semibold text-sm">
            Interactive Layer 2/3 Subnet Topology Map
          </span>
          <span className="text-slate-500 font-typewriter text-xs">
            ({devices.length} Discovered Nodes)
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-heading font-medium">
          <span className="text-emerald-600">● Optimal (&lt;50ms)</span>
          <span className="text-amber-600">● Elevated (50–150ms)</span>
          <span className="text-rose-600">● Offline / Loss</span>
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[410px] bg-[#F8FAFC]">
        <defs>
          <pattern
            id="hyperDotGrid"
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r="1.2" fill="#CBD5E1" />
          </pattern>
          <linearGradient id="gwHubGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2B7FFF" />
            <stop offset="100%" stopColor="#0B57D0" />
          </linearGradient>
        </defs>
        <rect width={width} height={height} fill="url(#hyperDotGrid)" />

        {leafNodes.map((node, idx) => {
          const angle =
            (idx / Math.max(1, leafNodes.length)) * 2 * Math.PI - Math.PI / 2;
          const nx = cx + Math.cos(angle) * radius * 1.38;
          const ny = cy + Math.sin(angle) * radius * 0.92;
          const rtt = node.last_rtt_ms ?? 0;
          const strokeColor = !node.is_online
            ? "#EF4444"
            : rtt > 50
              ? "#F59E0B"
              : rtt > 0
                ? "#1E6BFF"
                : "#94A3B8";

          return (
            <motion.g
              key={`edge-${node.ip_address}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: idx * 0.04, ease: EASE_OUT_EXPO }}
            >
              <line
                x1={cx}
                y1={cy}
                x2={nx}
                y2={ny}
                stroke={strokeColor}
                strokeWidth={selectedIp === node.ip_address ? "3" : "2"}
                strokeDasharray={node.is_online ? "6 4" : "3 4"}
                opacity={selectedIp === node.ip_address ? 1 : 0.65}
                className={node.is_online ? "np-flow-edge" : ""}
              />
              <rect
                x={(cx + nx) / 2 - 24}
                y={(cy + ny) / 2 - 10}
                width="48"
                height="18"
                rx="9"
                fill="#FFFFFF"
                stroke="#E2E8F0"
              />
              <text
                x={(cx + nx) / 2}
                y={(cy + ny) / 2 + 2}
                fill={strokeColor}
                fontSize="9.5"
                fontWeight="700"
                fontFamily="monospace"
                textAnchor="middle"
              >
                {node.is_online ? `${rtt}ms` : "OFFLINE"}
              </text>
            </motion.g>
          );
        })}

        <g
          className="cursor-pointer"
          onClick={() => {
            setSelectedIp(gatewayNode.ip_address);
            onSelectDevice?.(gatewayNode);
          }}
        >
          <circle cx={cx} cy={cy} r="44" fill="#DBEAFE" className="np-hub-breathe" />
          <circle
            cx={cx}
            cy={cy}
            r="36"
            fill="url(#gwHubGrad)"
            stroke="#FFFFFF"
            strokeWidth="3"
          />
          <text
            x={cx}
            y={cy - 4}
            fill="#FFFFFF"
            fontSize="10"
            fontWeight="800"
            fontFamily="monospace"
            textAnchor="middle"
          >
            GATEWAY
          </text>
          <text
            x={cx}
            y={cy + 11}
            fill="#E0F2FE"
            fontSize="9.5"
            fontWeight="600"
            fontFamily="monospace"
            textAnchor="middle"
          >
            {gatewayNode.ip_address}
          </text>
        </g>

        {leafNodes.map((node, idx) => {
          const angle =
            (idx / Math.max(1, leafNodes.length)) * 2 * Math.PI - Math.PI / 2;
          const nx = cx + Math.cos(angle) * radius * 1.38;
          const ny = cy + Math.sin(angle) * radius * 0.92;
          const isLocal = node.ip_address === localIp || node.is_local_host;
          const isSel = selectedIp === node.ip_address;
          const borderCol = !node.is_online
            ? "#EF4444"
            : isSel || isLocal
              ? "#1E6BFF"
              : (node.last_rtt_ms ?? 0) > 50
                ? "#F59E0B"
                : (node.last_rtt_ms ?? 0) > 0
                  ? "#10B981"
                  : "#94A3B8";

          return (
            <motion.g
              key={node.ip_address}
              initial={{ opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, delay: 0.05 + idx * 0.04, ease: EASE_OUT_EXPO }}
              className="cursor-pointer"
              onClick={() => {
                setSelectedIp(node.ip_address);
                onSelectDevice?.(node);
              }}
            >
              <rect
                x={nx - 70}
                y={ny - 26}
                width="140"
                height="52"
                rx="14"
                fill={isSel ? "#1E6BFF" : "#FFFFFF"}
                stroke={borderCol}
                strokeWidth={isSel ? "2.8" : "2"}
                className="transition-all duration-200"
              />
              <text
                x={nx}
                y={ny - 7}
                fill={isSel ? "#FFFFFF" : "#0F172A"}
                fontSize="10.5"
                fontWeight="700"
                textAnchor="middle"
              >
                {node.hostname.slice(0, 16)}
              </text>
              <text
                x={nx}
                y={ny + 8}
                fill={isSel ? "#DBEAFE" : "#1E6BFF"}
                fontSize="9.5"
                fontWeight="700"
                fontFamily="monospace"
                textAnchor="middle"
              >
                {node.ip_address}
              </text>
              <text
                x={nx}
                y={ny + 20}
                fill={isSel ? "#BFDBFE" : "#64748B"}
                fontSize="8.5"
                fontFamily="monospace"
                textAnchor="middle"
              >
                {node.vendor.slice(0, 18)}
              </text>
            </motion.g>
          );
        })}
      </svg>
    </motion.div>
  );
}
