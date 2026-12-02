"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  X,
  WifiOff,
  Flame,
  Radio,
  ZapOff,
  HelpCircle,
  Terminal,
  Search,
  Clock,
  FileText,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
} from "lucide-react";
import {
  useOverviewOfflineDiagnostics,
  IOfflineDiagnosticItem,
} from "@/store/api/monitoring";
import { DeviceTypeBadge } from "@/components/ui";

interface OfflineDiagnosticsModalProps {
  open: boolean;
  category?: string;
  title?: string;
  clientFilter?: string | null;
  onClose: () => void;
}

const CAUSE_STYLES: Record<
  string,
  { badge: string; icon: React.ComponentType<{ className?: string }> }
> = {
  power_loss: {
    badge:
      "bg-rose-50 dark:bg-rose-500/15 text-[#e2445c] border-rose-200 dark:border-rose-500/30",
    icon: ZapOff,
  },
  overheat: {
    badge:
      "bg-rose-50 dark:bg-rose-500/15 text-[#e2445c] border-rose-200 dark:border-rose-500/30",
    icon: Flame,
  },
  cellular_drop: {
    badge:
      "bg-amber-50 dark:bg-amber-500/15 text-[#d97706] dark:text-[#fdab3d] border-amber-200 dark:border-amber-500/30",
    icon: Radio,
  },
  agent_down: {
    badge:
      "bg-sky-50 dark:bg-sky-500/15 text-[#0073ea] dark:text-sky-400 border-sky-200 dark:border-sky-500/30",
    icon: Terminal,
  },
  unknown_disconnect: {
    badge:
      "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700",
    icon: WifiOff,
  },
  never_seen: {
    badge:
      "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700",
    icon: HelpCircle,
  },
};

function getCauseStyle(item: IOfflineDiagnosticItem) {
  if (CAUSE_STYLES[item.cause_key]) return CAUSE_STYLES[item.cause_key];
  const lbl = (item.cause_label || "").toLowerCase();
  if (item.cause_severity === "neutral" || lbl.includes("normal") || lbl.includes("no data")) {
    return lbl.includes("no data") ? CAUSE_STYLES.never_seen : CAUSE_STYLES.unknown_disconnect;
  }
  const isCrit = item.cause_severity === "critical";
  const badge = isCrit
    ? "bg-rose-50 dark:bg-rose-500/15 text-[#e2445c] border-rose-200 dark:border-rose-500/30"
    : "bg-amber-50 dark:bg-amber-500/15 text-[#d97706] dark:text-[#fdab3d] border-amber-200 dark:border-amber-500/30";
  if (lbl.includes("temp")) return { badge, icon: Flame };
  if (lbl.includes("modem") || lbl.includes("sim") || lbl.includes("signal")) return { badge, icon: Radio };
  if (lbl.includes("power") || lbl.includes("volt")) return { badge, icon: ZapOff };
  if (lbl.includes("agent")) return CAUSE_STYLES.agent_down;
  if (lbl.includes("offline") || lbl.includes("disconnect")) return { badge, icon: WifiOff };
  return { badge, icon: AlertTriangle };
}

function metricBadgeClass(tone: string) {
  if (tone === "critical") {
    return "bg-rose-50 dark:bg-rose-500/15 text-[#e2445c] border-rose-200/80 dark:border-rose-500/30";
  }
  if (tone === "warning") {
    return "bg-amber-50 dark:bg-amber-500/15 text-[#d97706] dark:text-[#fdab3d] border-amber-200/80 dark:border-amber-500/30";
  }
  if (tone === "ok") {
    return "bg-emerald-50 dark:bg-emerald-500/15 text-[#00a862] dark:text-[#00c875] border-emerald-200/80 dark:border-emerald-500/30";
  }
  return "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700";
}

export const OfflineDiagnosticsModal: React.FC<OfflineDiagnosticsModalProps> = ({
  open,
  category = "offline",
  title = "Offline Devices Detail",
  clientFilter = null,
  onClose,
}) => {
  const { data, isLoading } = useOverviewOfflineDiagnostics(open, category);
  const [causeFilter, setCauseFilter] = useState<string>("all");
  const [variantFilter, setVariantFilter] = useState<"all" | "black" | "white">("all");
  const [search, setSearch] = useState("");
  const [expandedUuid, setExpandedUuid] = useState<string | null>(null);

  useEffect(() => {
    setCauseFilter("all");
    setVariantFilter("all");
    setSearch("");
    setExpandedUuid(null);
  }, [category, clientFilter, open]);

  const devices = useMemo(() => {
    const raw = data?.devices || [];
    if (!clientFilter) return raw;
    const target = clientFilter.toLowerCase();
    return raw.filter((d) => {
      const c = (d.client_name || "-").trim().toLowerCase();
      if (target === "unassigned") return c === "-" || c === "" || c === "unassigned";
      return c === target;
    });
  }, [data?.devices, clientFilter]);

  const variantFiltered = useMemo(() => {
    if (variantFilter === "all") return devices;
    return devices.filter((d) =>
      variantFilter === "white"
        ? d.variant.toLowerCase().includes("white")
        : !d.variant.toLowerCase().includes("white")
    );
  }, [devices, variantFilter]);

  const causeOptions = useMemo(() => {
    const counts: Record<string, number> = {};
    variantFiltered.forEach((d) => {
      const lbl = d.cause_label || "Device Offline";
      counts[lbl] = (counts[lbl] || 0) + 1;
    });
    const dynamic = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([lbl, cnt]) => ({ key: lbl, label: `${lbl} (${cnt})` }));
    return [{ key: "all", label: `All Conditions (${variantFiltered.length})` }, ...dynamic];
  }, [variantFiltered]);

  const filteredDevices = useMemo(() => {
    return variantFiltered.filter((d) => {
      if (causeFilter !== "all" && (d.cause_label || "Device Offline") !== causeFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          d.location.toLowerCase().includes(q) ||
          d.gateway_id.toLowerCase().includes(q) ||
          d.client_name.toLowerCase().includes(q) ||
          d.cause_label.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [variantFiltered, causeFilter, search]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[88vh] flex flex-col overflow-hidden font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Minimal Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#070d1c]">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
            {title}
          </h2>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Close"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Clean Single-Row Filter Toolbar (Dropdowns + Search + CSV) */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Condition Dropdown */}
            <select
              value={causeFilter}
              onChange={(e) => setCauseFilter(e.target.value)}
              className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0073ea] cursor-pointer"
            >
              {causeOptions.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>

            {/* SmartBox Type Dropdown */}
            <select
              value={variantFilter}
              onChange={(e) =>
                setVariantFilter(e.target.value as "all" | "black" | "white")
              }
              className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0073ea] cursor-pointer"
            >
              <option value="all">All SmartBox</option>
              <option value="black">SmartBox Black</option>
              <option value="white">SmartBox White</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            {/* Search */}
            <div className="relative flex-1 sm:w-60">
              <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search location, ID, client..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0073ea]"
              />
            </div>
          </div>
        </div>

        {/* Table Body */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="py-16 text-center text-xs text-slate-400">
              Loading devices...
            </div>
          ) : filteredDevices.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400">
              No devices match the selected filter.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#0d172e] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 px-4">Location &amp; Device</th>
                  <th className="py-2.5 px-3">
                    {category === "offline" ? "Last Active" : "Last Update"}
                  </th>
                  <th className="py-2.5 px-3">
                    {category === "offline" ? "Last Condition" : "Issue / Cause"}
                  </th>
                  <th className="py-2.5 px-3">
                    {category === "offline" ? "Last Telemetry Evidence" : "Current Evidence"}
                  </th>
                  <th className="py-2.5 px-4 text-right">Log</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filteredDevices.map((item) => {
                  const st = getCauseStyle(item);
                  const CauseIcon = st.icon;
                  const isExpanded = expandedUuid === item.device_uuid;
                  const logs = item.recent_logs || [];

                  return (
                    <React.Fragment key={item.device_uuid}>
                      <tr className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors align-top">
                        <td className="py-3 px-4 min-w-[205px]">
                          <div className="font-bold text-slate-900 dark:text-white leading-snug">
                            {item.location}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                              {item.gateway_id}
                            </span>
                            <span className="text-slate-300 dark:text-slate-700">•</span>
                            <span className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                              {item.client_name}
                            </span>
                          </div>
                          <div className="mt-1">
                            <DeviceTypeBadge
                              type={
                                item.variant.includes("White")
                                  ? "SmartBox Putih"
                                  : "SmartBox Hitam"
                              }
                            />
                          </div>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                            {item.last_seen_wib}
                          </div>
                          <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-mono font-bold text-[#e2445c]">
                            <Clock className="size-3" />
                            <span>
                              {item.offline_duration === "Never"
                                ? "Never"
                                : `${item.offline_duration} ago`}
                            </span>
                          </div>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${st.badge}`}
                          >
                            <CauseIcon className="size-3.5 shrink-0" />
                            <span>{item.cause_label}</span>
                          </span>
                          <div className="mt-1 text-[10px] text-slate-400 font-mono">
                            {item.parameter_source}
                          </div>
                        </td>

                        <td className="py-3 px-3 max-w-md">
                          {item.evidence_badges && item.evidence_badges.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {item.evidence_badges.map((b, i) => (
                                <span
                                  key={i}
                                  className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-md border ${metricBadgeClass(
                                    b.tone
                                  )}`}
                                >
                                  {b.label}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">
                              No sensor data received yet
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedUuid(isExpanded ? null : item.device_uuid)
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                              isExpanded
                                ? "bg-[#0073ea] text-white border-[#0073ea]"
                                : "bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#0073ea] hover:text-[#0073ea]"
                            }`}
                          >
                            <FileText className="size-3" />
                            <span>Log ({logs.length})</span>
                            {isExpanded ? (
                              <ChevronUp className="size-3" />
                            ) : (
                              <ChevronDown className="size-3" />
                            )}
                          </button>
                        </td>
                      </tr>

                      {/* Expandable Inline Log Panel */}
                      {isExpanded && (
                        <tr className="bg-slate-50/90 dark:bg-[#060c1a]">
                          <td
                            colSpan={5}
                            className="max-w-0 px-5 py-3.5 border-t border-slate-200/70 dark:border-slate-800/80"
                          >
                            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                              <Terminal className="size-3.5 text-[#0073ea]" />
                              <span>Recent Logs &amp; Alerts — {item.location}</span>
                            </div>
                            {logs.length === 0 ? (
                              <div className="text-xs text-slate-400 italic py-2">
                                No alert or system logs recorded for this device.
                              </div>
                            ) : (
                              <div className="space-y-1.5 font-mono text-[11px] max-h-64 overflow-y-auto overflow-x-hidden pr-1">
                                {logs.map((lg, idx) => (
                                  <div
                                    key={idx}
                                    className="flex items-start gap-2.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0b1326] border border-slate-200/80 dark:border-slate-800 min-w-0"
                                  >
                                    <span className="text-slate-400 shrink-0 whitespace-nowrap">
                                      [{lg.time_wib}]
                                    </span>
                                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-blue-500/10 text-[#0073ea] shrink-0 whitespace-nowrap">
                                      {lg.metric}
                                    </span>
                                    <span className="text-slate-700 dark:text-slate-200 flex-1 min-w-0 whitespace-normal break-words leading-relaxed">
                                      {lg.message}
                                    </span>
                                    {lg.status && lg.status !== "LOG" && (
                                      <span
                                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                                          lg.status === "ACTIVE"
                                            ? "bg-rose-500/15 text-[#e2445c]"
                                            : "bg-emerald-500/15 text-[#00c875]"
                                        }`}
                                      >
                                        {lg.status}
                                      </span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
