"use client";

import React, { useState, useMemo, useEffect } from "react";
import dynamic from "next/dynamic";
import { AppLayout } from "@/components/layout/AppLayout";
import { SmartBoxIllustration } from "@/components/ui/SummaryCard";
import {
  useObservatoryOverview,
  useObservatoryTrend,
  useObservatoryIncidentTrend,
  useObservatoryPointDetail,
  triggerObservatorySync,
  IObservatoryPointDevice,
} from "@/store/api/monitoring";
import { DeviceInspectModal } from "@/components/analytics/DeviceInspectModal";
import { SlaAnalyticsTab } from "@/components/analytics/SlaAnalyticsTab";
import { getAIOpsBadgeClass } from "@/utils/aiopsBadge";
import {
  Activity,
  Cpu,
  Search,
  Scale,
  TrendingUp,
  BarChart3,
  Eye,
  ArrowUpDown,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { toast } from "sonner";

const FleetGeoMap = dynamic(
  () => import("@/components/analytics/FleetGeoMap").then((m) => m.FleetGeoMap),
  {
    ssr: false,
    loading: () => (
      <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 h-[420px] flex items-center justify-center text-xs text-slate-400">
        Loading device map...
      </div>
    ),
  }
);

const getWibDateStr = (offsetDays = 0): string => {
  const now = new Date();
  const wibMs = now.getTime() + 7 * 3600 * 1000 + offsetDays * 86400 * 1000;
  const d = new Date(wibMs);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
};

const getMtdStartStr = (): string => {
  const now = new Date();
  const wibMs = now.getTime() + 7 * 3600 * 1000;
  const d = new Date(wibMs);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
};

const getCurrentUtcHourBucket = (): string => {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const h = String(now.getUTCHours()).padStart(2, "0");
  return `${y}-${m}-${d} ${h}:00:00`;
};

export default function AnalyticsPage() {
  const [mainTab, setMainTab] = useState<"aiops" | "sla">("aiops");
  const [selectedClient, setSelectedClient] = useState<string>("all");

  // SLA & Uptime Header Filter State (default MTD to align 100% with Report SLA)
  const [slaPreset, setSlaPreset] = useState<"7d" | "14d" | "30d" | "mtd" | "custom">("mtd");
  const [slaStartDate, setSlaStartDate] = useState<string>(() => getMtdStartStr());
  const [slaEndDate, setSlaEndDate] = useState<string>(() => getWibDateStr(0));

  const handleSlaPresetChange = (val: "7d" | "14d" | "30d" | "mtd" | "custom") => {
    setSlaPreset(val);
    if (val === "custom") return;
    const end = getWibDateStr(0);
    const start =
      val === "7d"
        ? getWibDateStr(-6)
        : val === "14d"
          ? getWibDateStr(-13)
          : val === "30d"
            ? getWibDateStr(-29)
            : getMtdStartStr();
    setSlaStartDate(start);
    setSlaEndDate(end);
  };

  // Observatory Trend Controls
  const [granularity, setGranularity] = useState<"hour" | "day">("hour");
  const [days, setDays] = useState<number>(7);
  const [selectedBucketUtc, setSelectedBucketUtc] = useState<string | null>(() => getCurrentUtcHourBucket());
  const [isSyncing, setIsSyncing] = useState(false);
  const [focusMode, setFocusMode] = useState<"offline" | "causes" | "online">("offline");
  const [visibleLayers, setVisibleLayers] = useState<Record<string, boolean>>({
    total_offline: true,
    putih_offline: true,
    hitam_offline: true,
    agent_down: false,
    watchdog_relay: false,
    modem_usb: false,
    power_battery: false,
    signal_loss: false,
    thermal: false,
    sim_error: false,
    total_online: false,
  });

  const applyFocusMode = (mode: "offline" | "causes" | "online") => {
    setFocusMode(mode);
    if (mode === "offline") {
      setVisibleLayers({
        total_offline: true,
        putih_offline: true,
        hitam_offline: true,
        agent_down: false,
        watchdog_relay: false,
        modem_usb: false,
        power_battery: false,
        signal_loss: false,
        thermal: false,
        sim_error: false,
        total_online: false,
      });
    } else if (mode === "causes") {
      setVisibleLayers({
        total_offline: false,
        putih_offline: false,
        hitam_offline: false,
        agent_down: true,
        watchdog_relay: true,
        modem_usb: true,
        power_battery: true,
        signal_loss: true,
        thermal: true,
        sim_error: true,
        total_online: false,
      });
    } else {
      setVisibleLayers({
        total_offline: true,
        putih_offline: false,
        hitam_offline: false,
        agent_down: false,
        watchdog_relay: false,
        modem_usb: false,
        power_battery: false,
        signal_loss: false,
        thermal: false,
        sim_error: false,
        total_online: true,
      });
    }
  };

  const toggleLayer = (key: string) => {
    setVisibleLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Point Detail Table Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "OFFLINE" | "ONLINE">("all");
  const [boxFilter, setBoxFilter] = useState<"all" | "putih" | "hitam">("all");
  const [providerFilter, setProviderFilter] = useState<string>("all");
  const [causeFilter, setCauseFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"status" | "incident_count" | "name">("status");
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  // Device Inspect Modal
  const [inspectDevice, setInspectDevice] = useState<IObservatoryPointDevice | null>(null);

  const { data: overview, refetch: refetchOverview } = useObservatoryOverview(selectedClient);
  const { data: trendData, isLoading: loadingTrend, refetch: refetchTrend } = useObservatoryTrend(
    granularity,
    days,
    selectedClient
  );
  const { data: incTrendData, isLoading: loadingIncTrend, refetch: refetchIncTrend } = useObservatoryIncidentTrend(
    granularity,
    days,
    selectedClient
  );

  const trendPoints = trendData?.points || [];
  const incPoints = incTrendData?.points || [];

  // Default to latest bucket point once trend loads
  useEffect(() => {
    if (trendPoints.length > 0) {
      const exists = trendPoints.some((p) => p.bucket_utc === selectedBucketUtc);
      if (!exists) {
        setSelectedBucketUtc(trendPoints[trendPoints.length - 1].bucket_utc);
      }
    }
  }, [trendPoints, selectedBucketUtc]);

  const { data: pointDetail, isLoading: loadingPoint, refetch: refetchPoint } = useObservatoryPointDetail(
    selectedBucketUtc,
    granularity,
    selectedClient
  );

  const handleManualSync = async () => {
    if (isSyncing) return;
    try {
      setIsSyncing(true);
      await triggerObservatorySync();
      await Promise.all([refetchOverview(), refetchTrend(), refetchIncTrend(), refetchPoint()]);
      toast.success("Data Analytics berhasil diperbarui");
    } catch {
      toast.error("Gagal memperbarui data Analytics");
    } finally {
      setIsSyncing(false);
    }
  };

  // Filtered & sorted devices for Point Detail table
  const filteredDevices = useMemo(() => {
    const list = pointDetail?.devices || [];
    const q = search.trim().toLowerCase();
    return list
      .filter((d) => {
        if (statusFilter !== "all" && d.status !== statusFilter) return false;
        if (boxFilter !== "all" && d.box_type !== boxFilter) return false;
        if (providerFilter !== "all" && d.provider.toLowerCase() !== providerFilter.toLowerCase()) return false;
        if (causeFilter !== "all" && d.offline_category !== causeFilter) return false;
        if (!q) return true;
        const boxWord = d.box_type === "putih" ? "white putih" : "black hitam";
        return (
          d.name.toLowerCase().includes(q) ||
          d.location.toLowerCase().includes(q) ||
          d.offline_reason.toLowerCase().includes(q) ||
          d.client_name.toLowerCase().includes(q) ||
          d.provider.toLowerCase().includes(q) ||
          boxWord.includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === "incident_count") {
          return sortAsc ? a.incident_count - b.incident_count : b.incident_count - a.incident_count;
        }
        if (sortBy === "name") {
          const la = a.location || a.name;
          const lb = b.location || b.name;
          return sortAsc ? la.localeCompare(lb) : lb.localeCompare(la);
        }
        const sa = a.status === "OFFLINE" ? 0 : 1;
        const sb = b.status === "OFFLINE" ? 0 : 1;
        if (sa !== sb) return sortAsc ? sa - sb : sb - sa;
        return b.incident_count - a.incident_count;
      });
  }, [pointDetail?.devices, search, statusFilter, boxFilter, providerFilter, causeFilter, sortBy, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filteredDevices.length / pageSize));
  const pagedDevices = filteredDevices.slice((page - 1) * pageSize, page * pageSize);

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) setSortAsc((p) => !p);
    else {
      setSortBy(col);
      setSortAsc(col !== "incident_count");
    }
    setPage(1);
  };

  const chartTrendSeries = useMemo(
    () =>
      trendPoints.map((p) => ({
        bucket_utc: p.bucket_utc,
        bucket_wib: p.bucket_wib,
        total_online: p.total_online,
        total_offline: p.total_offline,
        putih_online: p.putih_online,
        putih_offline: p.putih_offline,
        hitam_online: p.hitam_online,
        hitam_offline: p.hitam_offline,
        agent_down: (p.reasons as any)?.agent_down?.total ?? 0,
        watchdog_relay: p.reasons?.watchdog_relay?.total ?? 0,
        modem_usb: p.reasons?.modem_usb?.total ?? 0,
        power_battery: p.reasons?.power_battery?.total ?? 0,
        signal_loss: p.reasons?.signal_loss?.total ?? 0,
        thermal: p.reasons?.thermal?.total ?? 0,
        sim_error: p.reasons?.sim_error?.total ?? 0,
        silent_cut: p.reasons?.silent_cut?.total ?? 0,
        _raw: p,
      })),
    [trendPoints]
  );

  const chartIncidentSeries = useMemo(
    () =>
      incPoints.map((p) => ({
        bucket_utc: p.bucket_utc,
        bucket_wib: p.bucket_wib,
        cellular: p.cellular.total,
        cpu_dvr: p.cpu_dvr.total,
        cpu_modem: p.cpu_modem.total,
        total_offline: p.total_offline,
      })),
    [incPoints]
  );

  // Dynamic Range-Aware KPI Summary (reacts to Range, Interval & Client filters — never duplicates live Overview)
  const rangeKpi = useMemo(() => {
    const totalDevs = overview?.total_devices ?? 0;
    const pts = trendPoints || [];
    const avgOnline =
      pts.length > 0
        ? Math.round(pts.reduce((acc, p) => acc + (p.total_online || 0), 0) / pts.length)
        : (overview?.online_total ?? 0);
    const avgOffline =
      pts.length > 0
        ? Math.round(pts.reduce((acc, p) => acc + (p.total_offline || 0), 0) / pts.length)
        : (overview?.offline_total ?? 0);
    const avgAvailPct =
      totalDevs > 0 ? Number(((avgOnline / totalDevs) * 100).toFixed(1)) : 0;

    let peakOffline = 0;
    let peakTime = "-";
    const causeTotals: Record<string, number> = {
      agent_down: 0,
      watchdog_relay: 0,
      power_battery: 0,
      signal_loss: 0,
      modem_usb: 0,
      thermal: 0,
      sim_error: 0,
      silent_cut: 0,
    };

    for (const p of pts) {
      if ((p.total_offline || 0) >= peakOffline) {
        peakOffline = p.total_offline || 0;
        peakTime = String(p.bucket_wib || "-").replace(" WIB", "");
      }
      const r = p.reasons || {};
      for (const k of Object.keys(causeTotals)) {
        causeTotals[k] += (r as any)[k]?.total ?? 0;
      }
    }

    const causeLabels: Record<string, string> = {
      agent_down: "Agent Down",
      watchdog_relay: "Watchdog Reboot",
      power_battery: "Power / Voltage",
      signal_loss: "Signal / Internet",
      modem_usb: "Modem USB",
      thermal: "High Temp",
      sim_error: "SIM Missing",
      silent_cut: "Sudden Offline",
    };

    const sortedCauses = Object.entries(causeTotals).sort((a, b) => b[1] - a[1]);
    const topCauseKey = sortedCauses[0]?.[0] || "silent_cut";
    const topCauseAvg = pts.length > 0 ? Math.round((sortedCauses[0]?.[1] || 0) / pts.length) : 0;
    const topCauseTotalSum = Object.values(causeTotals).reduce((a, b) => a + b, 0);
    const topCauseShare =
      topCauseTotalSum > 0 ? Math.round(((sortedCauses[0]?.[1] || 0) / topCauseTotalSum) * 100) : 0;

    let cellAlerts = 0;
    let dvrAlerts = 0;
    let modemAlerts = 0;
    for (const p of incPoints || []) {
      cellAlerts += p.cellular?.total || 0;
      dvrAlerts += p.cpu_dvr?.total || 0;
      modemAlerts += p.cpu_modem?.total || 0;
    }

    return {
      totalDevs,
      avgOnline,
      avgOffline,
      avgAvailPct,
      peakOffline,
      peakTime,
      topCauseLabel: sortedCauses[0]?.[1] > 0 ? causeLabels[topCauseKey] || topCauseKey : "None",
      topCauseAvg,
      topCauseShare,
      totalAlerts: cellAlerts + dvrAlerts + modemAlerts,
      cellAlerts,
      dvrAlerts,
      modemAlerts,
      rangeLabel: days === 1 ? "24h" : `${days}d`,
    };
  }, [trendPoints, incPoints, overview, days]);

  const clients = overview?.clients || [];

  return (
    <AppLayout
      title="Analytics"
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          {mainTab === "aiops" ? (
            <>
              {/* Range Dropdown */}
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                aria-label="Time Range"
                className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none cursor-pointer shadow-2xs"
              >
                <option value={1}>Last 24 Hours</option>
                <option value={3}>Last 3 Days</option>
                <option value={7}>Last 7 Days</option>
                <option value={14}>Last 14 Days</option>
                <option value={30}>Last 30 Days</option>
              </select>

              {/* Interval Dropdown */}
              <select
                value={granularity}
                onChange={(e) => setGranularity(e.target.value as "hour" | "day")}
                aria-label="Interval"
                className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none cursor-pointer shadow-2xs"
              >
                <option value="hour">Hourly</option>
                <option value="day">Daily</option>
              </select>
            </>
          ) : (
            <>
              {/* SLA Period Dropdown */}
              <select
                value={slaPreset}
                onChange={(e) => handleSlaPresetChange(e.target.value as "7d" | "14d" | "30d" | "mtd" | "custom")}
                aria-label="SLA Period"
                className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none cursor-pointer shadow-2xs"
              >
                <option value="7d">Last 7 Days</option>
                <option value="14d">Last 14 Days</option>
                <option value="30d">Last 30 Days</option>
                <option value="mtd">This Month (MTD)</option>
                <option value="custom">Custom Range</option>
              </select>

              {slaPreset === "custom" && (
                <div className="inline-flex items-center gap-1.5">
                  <input
                    type="date"
                    value={slaStartDate}
                    max={slaEndDate}
                    onChange={(e) => {
                      if (e.target.value) setSlaStartDate(e.target.value);
                    }}
                    aria-label="Start Date"
                    className="px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none shadow-2xs"
                  />
                  <span className="text-[11px] text-slate-400">–</span>
                  <input
                    type="date"
                    value={slaEndDate}
                    min={slaStartDate}
                    onChange={(e) => {
                      if (e.target.value) setSlaEndDate(e.target.value);
                    }}
                    aria-label="End Date"
                    className="px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none shadow-2xs"
                  />
                </div>
              )}
            </>
          )}

          {/* Shared Client Dropdown (Both Tabs) */}
          <select
            value={selectedClient}
            onChange={(e) => {
              setSelectedClient(e.target.value);
              setPage(1);
            }}
            aria-label="Client"
            className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none cursor-pointer shadow-2xs"
          >
            <option value="all">All Clients</option>
            {clients.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {/* Tab Switcher: Device Analytics | SLA & Uptime */}
          <div className="inline-flex items-center gap-1 bg-slate-200/80 dark:bg-slate-800/90 p-1 rounded-xl border border-slate-200 dark:border-slate-700/80">
            <button
              type="button"
              onClick={() => setMainTab("aiops")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                mainTab === "aiops"
                  ? "bg-[#0073ea] text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Cpu className="size-3.5" />
              <span>Device Analytics ({overview?.total_devices ?? 0})</span>
            </button>
            <button
              type="button"
              onClick={() => setMainTab("sla")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                mainTab === "sla"
                  ? "bg-[#0073ea] text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Scale className="size-3.5" />
              <span>SLA &amp; Uptime</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-5 pb-10">
        {mainTab === "sla" ? (
          <SlaAnalyticsTab
            selectedClient={selectedClient}
            startDate={slaStartDate}
            endDate={slaEndDate}
            onInspectDevice={(slaDev) =>
              setInspectDevice({
                device_id: slaDev.device_id,
                name: slaDev.name,
                location: slaDev.location,
                client_name: slaDev.client_name,
                provider: slaDev.provider,
                lat: -6.2088,
                lng: 106.8456,
                region: "INDONESIA",
                hardware_model: "-",
                box_type: slaDev.box_type,
                box_label: slaDev.box_type === "putih" ? "SmartBox White" : "SmartBox Black",
                status: slaDev.status,
                has_offline_history: slaDev.downtime_hours > 0,
                uptime_str: `${slaDev.uptime_hours}h`,
                uptime_seconds: Math.round(slaDev.uptime_hours * 3600),
                incident_count: slaDev.incident_count,
                cellular_incidents: 0,
                nvr_incidents: 0,
                modem_incidents: 0,
                last_incident_wib: "-",
                offline_reason: slaDev.primary_cause,
                offline_reason_desc: slaDev.primary_cause,
                offline_category: slaDev.cause_category,
                evidence: {
                  badge: slaDev.primary_cause,
                  badge_color: slaDev.status === "OFFLINE" ? "rose" : "emerald",
                  metrics: `SLA: ${slaDev.sla_pct}% | Uptime: ${slaDev.uptime_hours}h | Downtime: ${slaDev.downtime_hours}h`,
                  snippet: slaDev.primary_cause,
                  last_seen_wib: "-",
                  evidence_ts: null,
                },
                last_log_before: "-",
                last_log_wib: "-",
                first_log_after: "-",
                first_log_wib: "-",
                temp_c: "-",
                csq: "-",
                nvr_status: "-",
              })
            }
          />
        ) : (
          <>
            {/* Row 1: 4 Executive KPI Tiles (Overview Soft-Tinted Bold Border Style) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 pt-1">
              {[
                {
                  title: "Total Devices",
                  value: overview?.total_devices ?? 0,
                  badge: null as string | null,
                  dotClass: "bg-[#ff7a59]",
                  surfaceClass:
                    "bg-[#fff5f0] dark:bg-[#ff7a59]/[0.12] border-[#ff7a59]/50 dark:border-[#ff7a59]/50",
                  titleClass: "text-[#9a3412] dark:text-[#ffb49e]",
                  badgeClass:
                    "bg-[#ff7a59]/15 text-[#c2410c] dark:text-[#ffa38a] border-[#ff7a59]/25",
                  valueClass: "text-[#c2410c] dark:text-white",
                  subNumClass: "text-[#9a3412] dark:text-slate-100",
                  dividerClass: "border-[#ff7a59]/15 dark:border-[#ff7a59]/20",
                  blackVal: overview?.smartbox_hitam_total ?? 0,
                  whiteVal: overview?.smartbox_putih_total ?? 0,
                },
                {
                  title: "Device Online",
                  value: overview?.online_total ?? 0,
                  badge:
                    overview && overview.total_devices > 0
                      ? `${((overview.online_total / overview.total_devices) * 100).toFixed(1)}%`
                      : "0%",
                  dotClass: "bg-emerald-500 animate-pulse",
                  surfaceClass:
                    "bg-emerald-50/85 dark:bg-emerald-500/[0.11] border-emerald-400/70 dark:border-emerald-500/50",
                  titleClass: "text-emerald-900 dark:text-emerald-200",
                  badgeClass:
                    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
                  valueClass: "text-emerald-600 dark:text-emerald-400",
                  subNumClass: "text-emerald-700 dark:text-emerald-400",
                  dividerClass: "border-emerald-200/70 dark:border-emerald-500/20",
                  blackVal: overview?.online_hitam ?? 0,
                  whiteVal: overview?.online_putih ?? 0,
                },
                {
                  title: "Device Offline",
                  value: overview?.offline_total ?? 0,
                  badge:
                    overview && overview.total_devices > 0
                      ? `${((overview.offline_total / overview.total_devices) * 100).toFixed(1)}%`
                      : "0%",
                  dotClass: "bg-rose-500",
                  surfaceClass:
                    "bg-rose-50/85 dark:bg-rose-500/[0.11] border-rose-400/70 dark:border-rose-500/50",
                  titleClass: "text-rose-900 dark:text-rose-200",
                  badgeClass:
                    "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25",
                  valueClass: "text-rose-600 dark:text-rose-400",
                  subNumClass: "text-rose-700 dark:text-rose-400",
                  dividerClass: "border-rose-200/70 dark:border-rose-500/20",
                  blackVal: overview?.offline_hitam ?? 0,
                  whiteVal: overview?.offline_putih ?? 0,
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className={`${card.surfaceClass} border-2 rounded-2xl px-4 py-3.5 space-y-2.5 transition-all`}
                >
                  {/* Full-width top header so title NEVER truncates */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`size-2.5 rounded-full shrink-0 ${card.dotClass}`} />
                      <span className={`text-sm font-bold whitespace-nowrap ${card.titleClass}`}>
                        {card.title}
                      </span>
                    </div>
                    {card.badge && (
                      <span
                        className={`text-xs font-bold font-mono px-2 py-0.5 rounded-full border shrink-0 ${card.badgeClass}`}
                      >
                        {card.badge}
                      </span>
                    )}
                  </div>

                  {/* Bottom row: Big Value (left) + Black/White breakdown (right) */}
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className={`text-3xl font-bold tracking-tight leading-none font-mono tabular-nums ${card.valueClass}`}
                    >
                      {card.value.toLocaleString()}
                    </div>

                    <div className={`pl-3 border-l ${card.dividerClass} space-y-1 shrink-0 min-w-[112px]`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                          <span className="inline-flex items-center justify-center w-5 h-3.5 rounded bg-white/85 dark:bg-slate-900/60 border border-black/5 dark:border-white/10">
                            <SmartBoxIllustration isWhite={false} className="w-4 h-auto" />
                          </span>
                          <span>Black</span>
                        </span>
                        <strong className={`text-sm font-mono font-bold leading-none tabular-nums ${card.subNumClass}`}>
                          {card.blackVal.toLocaleString()}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                          <span className="inline-flex items-center justify-center w-5 h-3.5 rounded bg-white/85 dark:bg-slate-900/60 border border-black/5 dark:border-white/10">
                            <SmartBoxIllustration isWhite={true} className="w-4 h-auto" />
                          </span>
                          <span>White</span>
                        </span>
                        <strong className={`text-sm font-mono font-bold leading-none tabular-nums ${card.subNumClass}`}>
                          {card.whiteVal.toLocaleString()}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {/* Card 4: Incidents (reacts to Range filter) */}
              <div className="bg-amber-50/85 dark:bg-amber-500/[0.11] border-2 border-amber-400/70 dark:border-amber-500/50 rounded-2xl px-4 py-3.5 space-y-2.5 transition-all">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="size-2.5 rounded-full shrink-0 bg-amber-500" />
                    <span className="text-sm font-bold text-amber-900 dark:text-amber-200 whitespace-nowrap">
                      Incidents
                    </span>
                  </div>
                  <span className="text-xs font-bold font-mono px-2 py-0.5 rounded-full border shrink-0 bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25">
                    Last {rangeKpi.rangeLabel}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="text-3xl font-bold tracking-tight leading-none font-mono tabular-nums text-amber-600 dark:text-amber-400">
                    {loadingIncTrend ? "--" : rangeKpi.totalAlerts.toLocaleString()}
                  </div>

                  <div className="pl-3 border-l border-amber-200/80 dark:border-amber-500/20 space-y-1 shrink-0 min-w-[112px] text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300 font-medium">Cellular</span>
                      <strong className="font-mono font-bold text-amber-800 dark:text-amber-200">
                        {rangeKpi.cellAlerts.toLocaleString()}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300 font-medium">DVR / Modem</span>
                      <strong className="font-mono font-bold text-amber-800 dark:text-amber-200">
                        {rangeKpi.dvrAlerts + rangeKpi.modemAlerts > 0
                          ? `${rangeKpi.dvrAlerts}/${rangeKpi.modemAlerts}`
                          : "0/0"}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 1: Offline & Cause Trend (Full-Width, Overview-style Card Header) */}
            <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800/70">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="size-9 rounded-xl bg-emerald-500/10 text-[#00c875] flex items-center justify-center shrink-0">
                    <TrendingUp className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      Offline &amp; Cause Trend
                    </h3>
                    <p className="text-[11px] text-slate-400 truncate">
                      Track when devices go offline and what caused it — click any point to inspect below
                    </p>
                  </div>
                </div>

                {/* Clean 3-Mode Switcher (replaces 11 noisy checkboxes) */}
                <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-900/90 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => applyFocusMode("offline")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      focusMode === "offline"
                        ? "bg-rose-600 text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    Offline Trend
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFocusMode("causes")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      focusMode === "causes"
                        ? "bg-amber-600 text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    Offline Causes
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFocusMode("online")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      focusMode === "online"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    Online vs Offline
                  </button>
                </div>
              </div>

              {/* Line Chart (Full Width & Spacious) */}
              <div className="h-[340px] w-full">
                {loadingTrend ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    Loading trend chart...
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={chartTrendSeries}
                      onClick={(state: any) => {
                        const pt = state?.activePayload?.[0]?.payload;
                        if (pt?.bucket_utc) {
                          setSelectedBucketUtc(pt.bucket_utc);
                          setPage(1);
                        }
                      }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                      <XAxis
                        dataKey="bucket_wib"
                        tick={{ fontSize: 10, fill: "#94a3b8" }}
                        tickFormatter={(v) => String(v).replace(" WIB", "")}
                        minTickGap={28}
                      />
                      <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} width={36} />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload || !payload.length) return null;
                          const raw = payload[0]?.payload?._raw;
                          if (!raw) return null;
                          const r = raw.reasons || {};
                          const provEntries = Object.entries(raw.providers || {}).filter(([, v]) => Number(v) > 0);
                          const causeRows = [
                            { label: "Agent Down (Host Alive)", val: r.agent_down },
                            { label: "Watchdog Reboot", val: r.watchdog_relay },
                            { label: "Power / Voltage Drop", val: r.power_battery },
                            { label: "Signal / Internet Lost", val: r.signal_loss },
                            { label: "Modem USB Disconnected", val: r.modem_usb },
                            { label: "High Temperature (>75°C)", val: r.thermal },
                            { label: "SIM Not Detected", val: r.sim_error },
                            { label: "Sudden Offline", val: r.silent_cut },
                          ].filter((c) => c.val && c.val.total > 0);

                          return (
                            <div className="bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg p-3 text-xs min-w-[210px] max-w-xs space-y-2 backdrop-blur-xs">
                              <div className="font-bold text-[#0073ea] dark:text-sky-400 font-mono border-b border-slate-100 dark:border-slate-800 pb-1">
                                {raw.bucket_wib}
                              </div>
                              <div className="flex items-center justify-between gap-4 font-mono text-[11px]">
                                <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                  Online: {raw.total_online}
                                </span>
                                <span className="text-rose-600 dark:text-rose-400 font-bold">
                                  Offline: {raw.total_offline}
                                </span>
                              </div>
                              {causeRows.length > 0 && (
                                <div className="border-t border-slate-100 dark:border-slate-800 pt-1.5 space-y-1">
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Offline Causes
                                  </div>
                                  {causeRows.map((c) => (
                                    <div key={c.label} className="flex items-center justify-between gap-3 text-[11px]">
                                      <span className="text-slate-600 dark:text-slate-300">{c.label}</span>
                                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                                        {c.val.total}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                              <div className="border-t border-slate-100 dark:border-slate-800 pt-1 text-[10px] text-slate-400">
                                Click point to inspect devices below
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      {visibleLayers.total_offline && (
                        <Line type="monotone" dataKey="total_offline" name="Total Offline" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                      )}
                      {visibleLayers.putih_offline && (
                        <Line type="monotone" dataKey="putih_offline" name="White Offline" stroke="#f472b6" strokeWidth={1.8} strokeDasharray="4 3" dot={false} />
                      )}
                      {visibleLayers.hitam_offline && (
                        <Line type="monotone" dataKey="hitam_offline" name="Black Offline" stroke="#fbbf24" strokeWidth={1.8} strokeDasharray="4 3" dot={false} />
                      )}
                      {visibleLayers.agent_down && (
                        <Line type="monotone" dataKey="agent_down" name="Agent Down" stroke="#0ea5e9" strokeWidth={2} dot={false} />
                      )}
                      {visibleLayers.watchdog_relay && (
                        <Line type="monotone" dataKey="watchdog_relay" name="Watchdog Reboot" stroke="#f97316" strokeWidth={1.6} dot={false} />
                      )}
                      {visibleLayers.modem_usb && (
                        <Line type="monotone" dataKey="modem_usb" name="Modem USB" stroke="#a855f7" strokeWidth={1.6} dot={false} />
                      )}
                      {visibleLayers.power_battery && (
                        <Line type="monotone" dataKey="power_battery" name="Power / Voltage" stroke="#eab308" strokeWidth={1.6} dot={false} />
                      )}
                      {visibleLayers.signal_loss && (
                        <Line type="monotone" dataKey="signal_loss" name="Signal / Internet" stroke="#3b82f6" strokeWidth={1.6} dot={false} />
                      )}
                      {visibleLayers.thermal && (
                        <Line type="monotone" dataKey="thermal" name="High Temperature" stroke="#fb7185" strokeWidth={1.6} dot={false} />
                      )}
                      {visibleLayers.sim_error && (
                        <Line type="monotone" dataKey="sim_error" name="SIM Not Detected" stroke="#06b6d4" strokeWidth={1.6} dot={false} />
                      )}
                      {visibleLayers.total_online && (
                        <Line type="monotone" dataKey="total_online" name="Total Online" stroke="#10b981" strokeWidth={2.5} dot={{ r: 2.5 }} />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Section 2: Component Alerts (Full-Width, Overview-style Card Header) */}
            <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800/70">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="size-9 rounded-xl bg-amber-500/10 text-[#fdab3d] flex items-center justify-center shrink-0">
                    <BarChart3 className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      Component Alerts (Cellular, DVR, Modem)
                    </h3>
                    <p className="text-[11px] text-slate-400 truncate">
                      Hardware alerts breakdown over time ({granularity === "hour" ? "Hourly" : "Daily"})
                    </p>
                  </div>
                </div>
              </div>
              <div className="h-[260px] w-full">
                {loadingIncTrend ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    Loading incident chart...
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartIncidentSeries}
                      onClick={(state: any) => {
                        const pt = state?.activePayload?.[0]?.payload;
                        if (pt?.bucket_utc) {
                          setSelectedBucketUtc(pt.bucket_utc);
                          setPage(1);
                        }
                      }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                      <XAxis
                        dataKey="bucket_wib"
                        tick={{ fontSize: 10, fill: "#94a3b8" }}
                        tickFormatter={(v) => String(v).replace(" WIB", "")}
                        minTickGap={28}
                      />
                      <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} width={36} />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload || !payload.length) return null;
                          const pt = payload[0]?.payload;
                          if (!pt) return null;
                          const total = (pt.cellular || 0) + (pt.cpu_dvr || 0) + (pt.cpu_modem || 0);
                          return (
                            <div className="bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg p-3 text-xs min-w-[185px] space-y-1.5 backdrop-blur-xs">
                              <div className="font-bold text-[#0073ea] dark:text-sky-400 font-mono border-b border-slate-100 dark:border-slate-800 pb-1">
                                {pt.bucket_wib}
                              </div>
                              <div className="flex items-center justify-between text-[11px] font-bold">
                                <span className="text-slate-600 dark:text-slate-300">Total Alerts</span>
                                <span className="font-mono text-slate-900 dark:text-white">{total}</span>
                              </div>
                              <div className="space-y-0.5 text-[11px] font-mono">
                                <div className="flex items-center justify-between">
                                  <span className="text-amber-600 dark:text-amber-400">Cellular</span>
                                  <span>{pt.cellular || 0}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-rose-600 dark:text-rose-400">DVR</span>
                                  <span>{pt.cpu_dvr || 0}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-purple-600 dark:text-purple-400">Modem USB</span>
                                  <span>{pt.cpu_modem || 0}</span>
                                </div>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Bar dataKey="cellular" name="Cellular" stackId="a" fill="#f59e0b" />
                      <Bar dataKey="cpu_dvr" name="DVR" stackId="a" fill="#ef4444" />
                      <Bar dataKey="cpu_modem" name="Modem USB" stackId="a" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Historical Snapshot Indicator (only visible when user clicks an older point on the chart) */}
            {trendPoints.length > 0 &&
              selectedBucketUtc &&
              selectedBucketUtc !== trendPoints[trendPoints.length - 1].bucket_utc && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-blue-500/10 border border-blue-500/25 text-xs">
                  <span className="text-slate-700 dark:text-slate-200">
                    Viewing historical snapshot:{" "}
                    <strong className="font-mono text-[#0073ea] dark:text-[#3894ff]">
                      {pointDetail?.bucket_wib || selectedBucketUtc}
                    </strong>{" "}
                    — Map &amp; Diagnostics table below reflect this time point.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBucketUtc(trendPoints[trendPoints.length - 1].bucket_utc);
                      setPage(1);
                    }}
                    className="px-3 py-1 rounded-lg bg-[#0073ea] hover:bg-[#0060c7] text-white text-[11px] font-semibold transition cursor-pointer"
                  >
                    Back to Latest
                  </button>
                </div>
              )}

            {/* Section 3: Full-Width Device Location Map */}
            <FleetGeoMap
              devices={pointDetail?.devices || []}
              bucketLabel={pointDetail?.bucket_wib}
              isLoading={loadingPoint}
              onInspectDevice={(dev) => setInspectDevice(dev)}
            />

            {/* Section 4: Full-Width Device List & Root Cause */}
            <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800/70">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="size-9 rounded-xl bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <Activity className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      Device Diagnostics &amp; Root Cause
                    </h3>
                    <p className="text-[11px] text-slate-400 truncate">
                      Online: <strong className="text-emerald-500">{pointDetail?.online_count ?? 0}</strong> · Offline:{" "}
                      <strong className="text-rose-500">{pointDetail?.offline_count ?? 0}</strong> · Showing{" "}
                      <strong className="text-slate-600 dark:text-slate-200">{filteredDevices.length}</strong> devices
                    </p>
                  </div>
                </div>

                {/* Clean Header Filters (Search + Status + Cause) */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="size-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search Device, Location, Provider..."
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      className="pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 w-56 focus:outline-hidden focus:ring-2 focus:ring-[#0073ea]/30 focus:border-[#0073ea]"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value as any);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
                  >
                    <option value="all" className="bg-white dark:bg-slate-900">All Status</option>
                    <option value="OFFLINE" className="bg-white dark:bg-slate-900">Offline</option>
                    <option value="ONLINE" className="bg-white dark:bg-slate-900">Online</option>
                  </select>
                  <select
                    value={causeFilter}
                    onChange={(e) => {
                      setCauseFilter(e.target.value);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
                  >
                    <option value="all" className="bg-white dark:bg-slate-900">All Causes</option>
                    <option value="agent_down" className="bg-white dark:bg-slate-900">Agent Down (Host Alive)</option>
                    <option value="watchdog_relay" className="bg-white dark:bg-slate-900">Watchdog Reboot</option>
                    <option value="power_battery" className="bg-white dark:bg-slate-900">Power / Voltage Drop</option>
                    <option value="signal_loss" className="bg-white dark:bg-slate-900">Signal / Internet Lost</option>
                    <option value="modem_usb" className="bg-white dark:bg-slate-900">Modem USB Disconnected</option>
                    <option value="sim_error" className="bg-white dark:bg-slate-900">SIM Not Detected</option>
                    <option value="thermal" className="bg-white dark:bg-slate-900">High Temperature</option>
                    <option value="silent_cut" className="bg-white dark:bg-slate-900">Sudden Offline</option>
                  </select>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase text-[11px]">
                      <th className="text-left py-2.5 px-2 cursor-pointer hover:text-[#0073ea]" onClick={() => toggleSort("name")}>
                        <span className="inline-flex items-center gap-1">Location / Device <ArrowUpDown className="size-3" /></span>
                      </th>
                      <th className="text-center py-2.5 px-2">Type / Provider</th>
                      <th className="text-center py-2.5 px-2 cursor-pointer hover:text-[#0073ea]" onClick={() => toggleSort("status")}>
                        <span className="inline-flex items-center gap-1">Status <ArrowUpDown className="size-3" /></span>
                      </th>
                      <th className="text-center py-2.5 px-2 cursor-pointer hover:text-[#0073ea]" onClick={() => toggleSort("incident_count")}>
                        <span className="inline-flex items-center gap-1">Incidents (7d) <ArrowUpDown className="size-3" /></span>
                      </th>
                      <th className="text-left py-2.5 px-2">Root Cause &amp; Evidence</th>
                      <th className="text-right py-2.5 px-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {loadingPoint ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-400">
                          Loading device diagnostics...
                        </td>
                      </tr>
                    ) : pagedDevices.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-400">
                          No devices match the selected filters.
                        </td>
                      </tr>
                    ) : (
                      pagedDevices.map((dev) => (
                        <tr key={dev.device_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-2 max-w-[260px]">
                            <div className="font-bold text-slate-900 dark:text-white truncate" title={dev.location}>
                              {dev.location || dev.name}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                              {dev.name}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-center whitespace-nowrap">
                            <div className="inline-flex flex-col items-center gap-1">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  dev.box_type === "putih"
                                    ? "bg-slate-100 dark:bg-slate-200 text-slate-900 border-slate-300"
                                    : "bg-slate-800 text-slate-100 border-slate-700"
                                }`}
                              >
                                {dev.box_type === "putih" ? "White" : "Black"}
                              </span>
                              <span className="text-[10px] text-slate-400">{dev.provider}</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-center whitespace-nowrap">
                            <div className="inline-flex flex-col items-center gap-0.5">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                  dev.status === "ONLINE"
                                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                    : "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30"
                                }`}
                              >
                                <span
                                  className={`size-1.5 rounded-full ${
                                    dev.status === "ONLINE" ? "bg-emerald-500" : "bg-rose-500"
                                  }`}
                                />
                                {dev.status}
                              </span>
                              {dev.status === "OFFLINE" && dev.last_log_wib && dev.last_log_wib !== "-" && (
                                <span className="text-[10px] font-mono text-slate-400" title="Last telemetry received">
                                  Since {dev.last_log_wib.replace(" WIB", "")}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono font-bold text-slate-700 dark:text-slate-200">
                            {dev.incident_count}
                          </td>
                          <td className="py-2.5 px-2 max-w-[340px]">
                            <div className="space-y-0.5">
                              <div
                                className={`text-xs font-semibold ${
                                  dev.status === "OFFLINE"
                                    ? "text-rose-600 dark:text-rose-400"
                                    : dev.has_offline_history
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-emerald-600 dark:text-emerald-400"
                                }`}
                              >
                                {dev.evidence?.badge || dev.offline_reason}
                              </div>
                              <p
                                className="text-[11px] text-slate-500 dark:text-slate-400 truncate"
                                title={dev.evidence?.snippet || dev.offline_reason_desc}
                              >
                                {dev.evidence?.snippet || dev.offline_reason_desc}
                              </p>
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setInspectDevice(dev)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#0073ea]/10 hover:bg-[#0073ea]/20 text-[#0073ea] dark:text-[#3894ff] border border-[#0073ea]/25 transition cursor-pointer"
                            >
                              <Eye className="size-3.5" />
                              <span>Logs</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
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
          </>
        )}
      </div>

      {/* Device Inspect Modal (Incidents + Raw Telemetry Logs) */}
      <DeviceInspectModal
        device={inspectDevice}
        bucketUtc={selectedBucketUtc}
        onClose={() => setInspectDevice(null)}
      />
    </AppLayout>
  );
}
