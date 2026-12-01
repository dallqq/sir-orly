import type { SecurityAlert } from "@/types/netpulse";

export const SECURITY_CATEGORIES = [
  { id: "ALL", label: "All" },
  { id: "CONNECTIVITY", label: "Connectivity" },
  { id: "AVAILABILITY", label: "Availability" },
  { id: "FIREWALL", label: "Firewall" },
  { id: "AUTHENTICATION", label: "Passwords" },
] as const;

export const CATEGORY_LABEL: Record<string, string> = {
  CONNECTIVITY: "Connectivity",
  AVAILABILITY: "Availability",
  FIREWALL: "Firewall",
  AUTHENTICATION: "Passwords",
};

export const SEVERITY_ORDER: Record<string, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

export const SEVERITY_META = [
  {
    id: "CRITICAL" as const,
    label: "Critical",
    dot: "bg-rose-500",
    bar: "bg-rose-500",
    numColor: "text-rose-700",
    shareColor: "text-rose-600",
    activeSurface: "bg-rose-50 border-rose-200 hover:border-rose-300",
    badge: "bg-rose-50 text-rose-600",
  },
  {
    id: "HIGH" as const,
    label: "High",
    dot: "bg-amber-500",
    bar: "bg-amber-500",
    numColor: "text-amber-700",
    shareColor: "text-amber-600",
    activeSurface: "bg-amber-50 border-amber-200 hover:border-amber-300",
    badge: "bg-amber-50 text-amber-700",
  },
  {
    id: "MEDIUM" as const,
    label: "Medium",
    dot: "bg-blue-500",
    bar: "bg-blue-500",
    numColor: "text-blue-700",
    shareColor: "text-blue-600",
    activeSurface: "bg-blue-50 border-blue-200 hover:border-blue-300",
    badge: "bg-blue-50 text-blue-600",
  },
  {
    id: "LOW" as const,
    label: "Low",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
    numColor: "text-emerald-700",
    shareColor: "text-emerald-600",
    activeSurface: "bg-emerald-50 border-emerald-200 hover:border-emerald-300",
    badge: "bg-emerald-50 text-emerald-700",
  },
];

export function getSeverityBadge(severity: SecurityAlert["severity"]) {
  switch (severity) {
    case "CRITICAL":
      return { pill: "bg-rose-50 text-rose-600", dot: "bg-rose-500", label: "Critical" };
    case "HIGH":
      return { pill: "bg-amber-50 text-amber-700", dot: "bg-amber-500", label: "High" };
    case "MEDIUM":
      return { pill: "bg-blue-50 text-blue-600", dot: "bg-blue-500", label: "Medium" };
    default:
      return { pill: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500", label: "Low" };
  }
}
