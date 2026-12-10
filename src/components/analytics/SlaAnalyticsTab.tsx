"use client";

import React, { useState, useMemo, useEffect } from "react";
import { useObservatorySla, IObservatorySlaResponse } from "@/store/api/monitoring";
import {
  AlertTriangle,
  Search,
  Building2,
  ArrowUpDown,
  ShieldCheck,
  Download,
  Eye,
  ChevronRight,
  X,
} from "lucide-react";

type SlaDeviceItem = IObservatorySlaResponse["devices"][number];

interface SlaAnalyticsTabProps {
  selectedClient: string;
  startDate: string;
  endDate: string;
  onInspectDevice?: (device: SlaDeviceItem) => void;
}

const formatMttrFromHours = (hours: number): string => {
  const totalMin = Math.max(0, Math.round((hours || 0) * 60));
  if (totalMin >= 60) {
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${totalMin}m`;
};

const formatMtbfFromHours = (hours: number): string => {
  const hrs = Math.max(0, hours || 0);
  if (hrs >= 1.0) {
    return hrs < 10 ? `${hrs.toFixed(1)}h` : `${Math.round(hrs)}h`;
  }
  return `${Math.round(hrs * 60)}m`;
};

export const SlaAnalyticsTab: React.FC<SlaAnalyticsTabProps> = ({
  selectedClient,
  startDate,
  endDate,
  onInspectDevice,
}) => {
  const [search, setSearch] = useState("");
  const [providerFilter, setProviderFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"sla_pct" | "uptime_hours" | "downtime_hours" | "incident_count">("sla_pct");
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const [selectedCause, setSelectedCause] = useState<{
    category: string;
    label: string;
    downtime_hours: number;
    share_pct: number;
  } | null>(null);
  const [causeModalSearch, setCauseModalSearch] = useState("");

  useEffect(() => {
    setPage(1);
  }, [selectedClient, startDate, endDate]);

  const { data, isLoading } = useObservatorySla(startDate, endDate, selectedClient);

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(col);
      setSortAsc(col === "sla_pct");
    }
    setPage(1);
  };

  const filteredDevices = useMemo(() => {
    const list = data?.devices || [];
    const q = search.trim().toLowerCase();
    return list
      .filter((d) => {
        if (providerFilter !== "all" && d.provider.toLowerCase() !== providerFilter.toLowerCase()) return false;
        if (!q) return true;
        return (
          d.name.toLowerCase().includes(q) ||
          d.location.toLowerCase().includes(q) ||
          d.client_name.toLowerCase().includes(q) ||
          d.primary_cause.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const diff = a[sortBy] - b[sortBy];
        return sortAsc ? diff : -diff;
      });
  }, [data?.devices, search, providerFilter, sortBy, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filteredDevices.length / pageSize));
  const pagedDevices = filteredDevices.slice((page - 1) * pageSize, page * pageSize);

  const overall = data?.overall;
  const providers = data?.providers || [];
  const rootCauses = data?.root_causes || [];
  const clientsBreakdown = data?.clients_breakdown || [];

  const causeModalDevices = useMemo(() => {
    if (!selectedCause) return [];
    const q = causeModalSearch.trim().toLowerCase();
    return (data?.devices || [])
      .filter((d) => d.cause_category === selectedCause.category)
      .filter((d) => {
        if (!q) return true;
        return (
          d.location.toLowerCase().includes(q) ||
          d.name.toLowerCase().includes(q) ||
          d.client_name.toLowerCase().includes(q) ||
          d.provider.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.downtime_hours - a.downtime_hours);
  }, [selectedCause, causeModalSearch, data?.devices]);

  const handleExportCsv = () => {
    if (!filteredDevices.length) return;
    const headers = [
      "Location",
      "Device ID",
      "Client",
      "Provider",
      "Status",
      "SLA (%)",
      "Uptime (hrs)",
      "Downtime (hrs)",
      "Incidents",
      "Primary Cause",
    ];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [
      headers.join(","),
      ...filteredDevices.map((d) =>
        [
          esc(d.location),
          esc(d.name),
          esc(d.client_name),
          esc(d.provider),
          esc(d.status),
          d.sla_pct,
          d.uptime_hours,
          d.downtime_hours,
          d.incident_count,
          esc(d.primary_cause),
        ].join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sla-report_${startDate}_to_${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 pt-1">
      {/* Row 1: 4 Executive Summary Cards (Overview Theme, clean factual metrics) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* 1. Overall SLA Availability */}
        <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800/90 border-l-4 border-l-[#00c875] bg-gradient-to-r from-emerald-500/[0.04] to-transparent rounded-2xl p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full shrink-0 bg-[#00c875]" />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                SLA Uptime Availability
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-3xl font-black tracking-tight leading-none text-[#00a862] dark:text-[#00c875] font-mono tabular-nums">
                {isLoading ? "--%" : `${overall?.sla_pct ?? 0}%`}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Avg uptime across {overall?.total_devices ?? 0} devices
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center justify-between">
              <span>Zero-Downtime Devices</span>
              <span className="font-mono font-bold text-[#00a862] dark:text-[#00c875] tabular-nums">
                {overall ? `${Math.max(0, overall.total_devices - overall.affected_devices)} / ${overall.total_devices}` : "--"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Avg Uptime / Device</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                {overall && overall.total_devices > 0
                  ? `${(overall.total_uptime_hours / overall.total_devices).toFixed(1)} hrs`
                  : "--"}
              </span>
            </div>
          </div>
        </div>

        {/* 2. Downtime Rate */}
        <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800/90 border-l-4 border-l-[#e2445c] bg-gradient-to-r from-rose-500/[0.04] to-transparent rounded-2xl p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full shrink-0 bg-[#e2445c]" />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                Downtime Rate
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-3xl font-black tracking-tight leading-none text-[#e2445c] font-mono tabular-nums">
                {isLoading ? "--%" : `${overall?.failure_rate_pct ?? 0}%`}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Offline share across {overall?.total_devices ?? 0} devices
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center justify-between">
              <span>Devices with Downtime</span>
              <span className="font-mono font-bold text-[#e2445c] tabular-nums">
                {overall ? `${overall.affected_devices} / ${overall.total_devices}` : "--"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Avg Downtime / Affected</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                {overall && overall.affected_devices > 0
                  ? `${(overall.total_downtime_hours / overall.affected_devices).toFixed(1)} hrs`
                  : "0 hrs"}
              </span>
            </div>
          </div>
        </div>

        {/* 3. Provider Downtime Share (Overall Total on Top, Provider Breakdown Below) */}
        <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800/90 border-l-4 border-l-[#fdab3d] bg-gradient-to-r from-amber-500/[0.04] to-transparent rounded-2xl p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full shrink-0 bg-[#fdab3d]" />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                Provider Downtime Share
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-3xl font-black tracking-tight leading-none text-amber-600 dark:text-[#fdab3d] font-mono tabular-nums">
                {overall ? `${overall.total_downtime_hours.toLocaleString()}h` : "--"}
              </span>
              <span className="text-[11px] text-slate-400">Total Downtime</span>
            </div>
          </div>
          <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5">
            {providers.slice(0, 3).map((p) => (
              <div key={p.provider} className="space-y-0.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-700 dark:text-slate-300">{p.provider}</span>
                  <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {p.downtime_hours}h ({p.share_pct}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0073ea]"
                    style={{ width: `${Math.min(100, p.share_pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Reliability (MTBF & MTTR) */}
        <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800/90 border-l-4 border-l-[#0073ea] bg-gradient-to-r from-blue-500/[0.04] to-transparent rounded-2xl p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full shrink-0 bg-[#0073ea]" />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                Reliability (MTBF &amp; MTTR)
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-3">
              <div>
                <span className="text-[10px] uppercase font-semibold text-slate-400 block">MTBF</span>
                <span className="text-2xl font-black tracking-tight leading-none text-[#0073ea] dark:text-[#3894ff] font-mono tabular-nums mt-1 block">
                  {overall ? formatMtbfFromHours(overall.mtbf_hours) : "--"}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-semibold text-slate-400 block">MTTR</span>
                <span className="text-2xl font-black tracking-tight leading-none text-slate-900 dark:text-white font-mono tabular-nums mt-1 block">
                  {overall ? formatMttrFromHours(overall.mttr_hours) : "--"}
                </span>
              </div>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Period Incidents:</span>
            <span className="font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums">
              {overall ? `${overall.total_incidents.toLocaleString()} Events` : "--"}
            </span>
          </div>
        </div>
      </div>

      {/* Section 1: Top Downtime Causes (Full-Width, Overview Card Header) */}
      <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-9 rounded-xl bg-rose-500/10 text-[#e2445c] flex items-center justify-center shrink-0">
              <AlertTriangle className="size-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Top Downtime Causes
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Primary causes ranked by total downtime hours — click any row to inspect affected devices
              </p>
            </div>
          </div>
        </div>

        {rootCauses.length > 0 ? (
          <div className="space-y-1.5">
            {rootCauses.map((c) => (
              <button
                key={c.category}
                type="button"
                onClick={() => {
                  setSelectedCause({
                    category: c.category,
                    label: c.label,
                    downtime_hours: c.downtime_hours,
                    share_pct: c.share_pct,
                  });
                  setCauseModalSearch("");
                }}
                className="w-full text-left space-y-1.5 px-3 py-2 -mx-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition cursor-pointer group"
              >
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-semibold text-slate-800 dark:text-slate-200 group-hover:text-[#0073ea] dark:group-hover:text-[#3894ff] transition">
                    {c.label}{" "}
                    <span className="text-[11px] font-normal text-slate-400">({c.count} devices)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                    <span>
                      {c.downtime_hours}h ({c.share_pct}%)
                    </span>
                    <ChevronRight className="size-3.5 text-slate-400 group-hover:text-[#0073ea] group-hover:translate-x-0.5 transition" />
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-rose-500"
                    style={{ width: `${Math.min(100, c.share_pct)}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400 py-4 text-center">No downtime recorded in this period.</p>
        )}
      </div>

      {/* Section 2: Per-Device SLA & Reliability Table (Full-Width, Overview Card Header) */}
      <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-9 rounded-xl bg-emerald-500/10 text-[#00c875] flex items-center justify-center shrink-0">
              <ShieldCheck className="size-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Per-Device SLA &amp; Reliability
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Showing {filteredDevices.length} devices — sorted from lowest SLA so priority sites appear first
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="size-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search Device, Location, Cause..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 w-56 focus:outline-hidden focus:ring-2 focus:ring-[#0073ea]/30 focus:border-[#0073ea]"
              />
            </div>
            <select
              value={providerFilter}
              onChange={(e) => {
                setProviderFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
            >
              <option value="all" className="bg-white dark:bg-slate-900">All Providers</option>
              <option value="Telkomsel" className="bg-white dark:bg-slate-900">Telkomsel</option>
              <option value="Indosat" className="bg-white dark:bg-slate-900">Indosat</option>
              <option value="XL Axiata" className="bg-white dark:bg-slate-900">XL Axiata</option>
            </select>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!filteredDevices.length}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#0073ea] hover:bg-[#0060c7] text-white shadow-2xs transition cursor-pointer disabled:opacity-40"
            >
              <Download className="size-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase text-[11px]">
                <th className="text-left py-2.5 px-2">Location / Device</th>
                <th className="text-center py-2.5 px-2">Client</th>
                <th className="text-center py-2.5 px-2">Provider</th>
                <th className="text-center py-2.5 px-2 cursor-pointer hover:text-[#0073ea]" onClick={() => toggleSort("sla_pct")}>
                  <span className="inline-flex items-center gap-1">SLA % <ArrowUpDown className="size-3" /></span>
                </th>
                <th className="text-right py-2.5 px-2 cursor-pointer hover:text-[#0073ea]" onClick={() => toggleSort("uptime_hours")}>
                  <span className="inline-flex items-center gap-1">Uptime <ArrowUpDown className="size-3" /></span>
                </th>
                <th className="text-right py-2.5 px-2 cursor-pointer hover:text-[#0073ea]" onClick={() => toggleSort("downtime_hours")}>
                  <span className="inline-flex items-center gap-1">Downtime <ArrowUpDown className="size-3" /></span>
                </th>
                <th className="text-center py-2.5 px-2 cursor-pointer hover:text-[#0073ea]" onClick={() => toggleSort("incident_count")}>
                  <span className="inline-flex items-center gap-1">Incidents <ArrowUpDown className="size-3" /></span>
                </th>
                <th className="text-left py-2.5 px-2">Primary Cause</th>
                <th className="text-right py-2.5 px-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {pagedDevices.map((d) => (
                <tr key={d.device_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-2 max-w-[260px]">
                    <div className="font-bold text-slate-900 dark:text-white truncate" title={d.location}>
                      {d.location || d.name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {d.name}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-center text-slate-700 dark:text-slate-200 font-semibold">
                    {d.client_name}
                  </td>
                  <td className="py-2.5 px-2 text-center text-slate-600 dark:text-slate-300 font-medium">{d.provider}</td>
                  <td className="py-2.5 px-2 text-center">
                    <span
                      className={`font-mono text-xs font-bold ${
                        d.sla_pct >= 99
                          ? "text-emerald-600 dark:text-emerald-400"
                          : d.sla_pct >= 95
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {d.sla_pct}%
                    </span>
                  </td>
                  <td
                    className={`py-2.5 px-2 text-right font-mono ${
                      d.uptime_hours > 0
                        ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                        : "text-slate-400"
                    }`}
                  >
                    {d.uptime_hours}h
                  </td>
                  <td
                    className={`py-2.5 px-2 text-right font-mono ${
                      d.downtime_hours > 0
                        ? "text-rose-600 dark:text-rose-400 font-bold"
                        : "text-slate-400"
                    }`}
                  >
                    {d.downtime_hours}h
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono font-semibold text-slate-700 dark:text-slate-200">
                    {d.incident_count}
                  </td>
                  <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300 max-w-[200px] truncate" title={d.primary_cause}>
                    {d.primary_cause}
                  </td>
                  <td className="py-2.5 px-2 text-right whitespace-nowrap">
                    {onInspectDevice && (
                      <button
                        type="button"
                        onClick={() => onInspectDevice(d)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#0073ea]/10 hover:bg-[#0073ea]/20 text-[#0073ea] dark:text-[#3894ff] border border-[#0073ea]/25 transition cursor-pointer"
                      >
                        <Eye className="size-3.5" />
                        <span>Logs</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Page {page} of {totalPages} ({filteredDevices.length} devices)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Section 3: Client SLA Summary (Bottom Summary Table) */}
      <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-9 rounded-xl bg-blue-500/10 text-[#0073ea] dark:text-[#3894ff] flex items-center justify-center shrink-0">
              <Building2 className="size-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Client SLA Summary
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Availability, downtime hours, and incident totals per client ({clientsBreakdown.length} clients)
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase text-[11px]">
                <th className="text-left py-2.5 px-2 font-semibold">Client</th>
                <th className="text-center py-2.5 px-2 font-semibold">Devices</th>
                <th className="text-center py-2.5 px-2 font-semibold">SLA %</th>
                <th className="text-right py-2.5 px-2 font-semibold">Downtime</th>
                <th className="text-right py-2.5 px-2 font-semibold">Incidents</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {clientsBreakdown.map((cl) => (
                <tr key={cl.client_name} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-2 font-semibold text-slate-900 dark:text-white">{cl.client_name}</td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-600 dark:text-slate-300">{cl.device_count}</td>
                  <td className="py-2.5 px-2 text-center">
                    <span
                      className={`font-mono text-xs font-bold ${
                        cl.sla_pct >= 99
                          ? "text-emerald-600 dark:text-emerald-400"
                          : cl.sla_pct >= 95
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {cl.sla_pct}%
                    </span>
                  </td>
                  <td
                    className={`py-2.5 px-2 text-right font-mono ${
                      cl.downtime_hours > 0
                        ? "text-rose-600 dark:text-rose-400 font-bold"
                        : "text-slate-400"
                    }`}
                  >
                    {cl.downtime_hours}h
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-slate-600 dark:text-slate-300">{cl.incidents}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cause Drilldown Modal (Click any Top Downtime Cause row) */}
      {selectedCause && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
            onClick={() => setSelectedCause(null)}
          />
          <div className="relative z-10 w-full max-w-4xl max-h-[84vh] flex flex-col bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="size-9 rounded-xl bg-rose-500/10 text-[#e2445c] flex items-center justify-center shrink-0">
                  <AlertTriangle className="size-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {selectedCause.label}
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate">
                    {causeModalDevices.length} affected devices · {selectedCause.downtime_hours}h total downtime ({selectedCause.share_pct}%)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="size-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search location, client..."
                    value={causeModalSearch}
                    onChange={(e) => setCauseModalSearch(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 w-48 focus:outline-hidden focus:ring-2 focus:ring-[#0073ea]/30 focus:border-[#0073ea]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCause(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto flex-1 p-4">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase text-[11px]">
                    <th className="text-left py-2 px-2">Location / Device</th>
                    <th className="text-center py-2 px-2">Client</th>
                    <th className="text-center py-2 px-2">Provider</th>
                    <th className="text-center py-2 px-2">SLA %</th>
                    <th className="text-right py-2 px-2">Downtime</th>
                    <th className="text-center py-2 px-2">Incidents</th>
                    <th className="text-right py-2 px-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {causeModalDevices.map((d) => (
                    <tr key={d.device_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-2 max-w-[260px]">
                        <div className="font-bold text-slate-900 dark:text-white truncate" title={d.location}>
                          {d.location || d.name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {d.name}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-center font-semibold text-slate-700 dark:text-slate-200">
                        {d.client_name}
                      </td>
                      <td className="py-2.5 px-2 text-center text-slate-600 dark:text-slate-300">
                        {d.provider}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <span
                          className={`font-mono text-xs font-bold ${
                            d.sla_pct >= 99
                              ? "text-emerald-600 dark:text-emerald-400"
                              : d.sla_pct >= 95
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {d.sla_pct}%
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                        {d.downtime_hours}h
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono text-slate-700 dark:text-slate-200">
                        {d.incident_count}
                      </td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        {onInspectDevice && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCause(null);
                              onInspectDevice(d);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#0073ea]/10 hover:bg-[#0073ea]/20 text-[#0073ea] dark:text-[#3894ff] border border-[#0073ea]/25 transition cursor-pointer"
                          >
                            <Eye className="size-3.5" />
                            <span>Logs</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {causeModalDevices.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400">
                        No devices match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
