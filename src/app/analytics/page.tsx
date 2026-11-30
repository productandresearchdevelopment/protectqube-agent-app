"use client";

import React, { useState, useMemo, useEffect } from "react";
import dynamic from "next/dynamic";
import { AppLayout } from "@/components/layout/AppLayout";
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
  Cpu,
  CheckCircle2,
  WifiOff,
  AlertTriangle,
  RefreshCw,
  Search,
  Building2,
  Scale,
  TrendingUp,
  BarChart3,
  Eye,
  Clock,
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
      <div className="bg-white dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 h-[420px] flex items-center justify-center text-xs text-slate-400">
        Memuat Peta Geografis Leaflet...
      </div>
    ),
  }
);

export default function AnalyticsPage() {
  const [mainTab, setMainTab] = useState<"aiops" | "sla">("aiops");
  const [selectedClient, setSelectedClient] = useState<string>("all");

  // Observatory Trend Controls
  const [granularity, setGranularity] = useState<"hour" | "day">("hour");
  const [days, setDays] = useState<number>(7);
  const [selectedBucketUtc, setSelectedBucketUtc] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [focusMode, setFocusMode] = useState<"offline" | "online" | "all">("offline");
  const [visibleLayers, setVisibleLayers] = useState<Record<string, boolean>>({
    total_offline: true,
    putih_offline: true,
    hitam_offline: true,
    watchdog_relay: true,
    modem_usb: true,
    power_battery: true,
    signal_loss: true,
    thermal: true,
    sim_error: true,
    total_online: false,
  });

  const applyFocusMode = (mode: "offline" | "online" | "all") => {
    setFocusMode(mode);
    if (mode === "offline") {
      setVisibleLayers({
        total_offline: true,
        putih_offline: true,
        hitam_offline: true,
        watchdog_relay: true,
        modem_usb: true,
        power_battery: true,
        signal_loss: true,
        thermal: true,
        sim_error: true,
        total_online: false,
      });
    } else if (mode === "online") {
      setVisibleLayers({
        total_offline: false,
        putih_offline: false,
        hitam_offline: false,
        watchdog_relay: false,
        modem_usb: false,
        power_battery: false,
        signal_loss: false,
        thermal: false,
        sim_error: false,
        total_online: true,
      });
    } else {
      setVisibleLayers({
        total_offline: true,
        putih_offline: true,
        hitam_offline: true,
        watchdog_relay: true,
        modem_usb: true,
        power_battery: true,
        signal_loss: true,
        thermal: true,
        sim_error: true,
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
        return (
          d.name.toLowerCase().includes(q) ||
          d.location.toLowerCase().includes(q) ||
          d.offline_reason.toLowerCase().includes(q) ||
          d.client_name.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === "incident_count") {
          return sortAsc ? a.incident_count - b.incident_count : b.incident_count - a.incident_count;
        }
        if (sortBy === "name") {
          return sortAsc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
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

  const clients = overview?.clients || [];

  return (
    <AppLayout
      title="Analytics"
      headerRight={
        <div className="flex items-center gap-2">
          {/* Tab Switcher: Fleet Analytics | SLA & Failure Rate */}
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
              <span>Fleet Insights ({overview?.total_devices ?? 0})</span>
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
              <span>SLA &amp; Failure Rate</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleManualSync}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#0073ea] hover:bg-blue-600 text-white transition-all shadow-xs cursor-pointer disabled:opacity-60"
            title={overview?.last_sync_wib ? `Last sync: ${overview.last_sync_wib}` : "Refresh Analytics"}
          >
            <RefreshCw className={`size-3.5 ${isSyncing ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5 pb-10">
        {mainTab === "sla" ? (
          <SlaAnalyticsTab
            selectedClient={selectedClient}
            clients={clients}
            onClientChange={setSelectedClient}
          />
        ) : (
          <>
            {/* 4 Overview Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {/* Total Smartbox */}
              <div className="bg-white dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Total Smartbox
                  </span>
                  <div className="p-2 rounded-xl bg-blue-500/10 text-[#0073ea] dark:text-[#3894ff]">
                    <Cpu className="size-4" />
                  </div>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-black text-slate-900 dark:text-white font-mono">
                    {overview?.total_devices ?? 0}
                  </span>
                  <span className="text-xs text-slate-400">Device Terdaftar</span>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Putih: <strong className="text-slate-800 dark:text-slate-200">{overview?.smartbox_putih_total ?? 0}</strong>
                  </span>
                  <span>
                    Hitam: <strong className="text-slate-800 dark:text-slate-200">{overview?.smartbox_hitam_total ?? 0}</strong>
                  </span>
                </div>
              </div>

              {/* Online Sehat Terkini */}
              <div className="bg-white dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Online Sehat Terkini
                  </span>
                  <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
                    <CheckCircle2 className="size-4" />
                  </div>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                    {overview?.online_total ?? 0}
                  </span>
                  <span className="text-xs text-slate-400">
                    {overview && overview.total_devices > 0
                      ? `${((overview.online_total / overview.total_devices) * 100).toFixed(1)}%`
                      : "0%"}
                  </span>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Putih: <strong className="text-emerald-600 dark:text-emerald-400">{overview?.online_putih ?? 0}</strong>
                  </span>
                  <span>
                    Hitam: <strong className="text-emerald-600 dark:text-emerald-400">{overview?.online_hitam ?? 0}</strong>
                  </span>
                </div>
              </div>

              {/* Offline Terkini */}
              <div className="bg-white dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    Offline Terkini
                  </span>
                  <div className="p-2 rounded-xl bg-rose-500/10 text-rose-500">
                    <WifiOff className="size-4" />
                  </div>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-black text-rose-600 dark:text-rose-400 font-mono">
                    {overview?.offline_total ?? 0}
                  </span>
                  <span className="text-xs text-slate-400">
                    {overview && overview.total_devices > 0
                      ? `${((overview.offline_total / overview.total_devices) * 100).toFixed(1)}%`
                      : "0%"}
                  </span>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Putih: <strong className="text-rose-600 dark:text-rose-400">{overview?.offline_putih ?? 0}</strong>
                  </span>
                  <span>
                    Hitam: <strong className="text-rose-600 dark:text-rose-400">{overview?.offline_hitam ?? 0}</strong>
                  </span>
                </div>
              </div>

              {/* Total Incident Alerts */}
              <div className="bg-white dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Total Riwayat Insiden
                  </span>
                  <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
                    <AlertTriangle className="size-4" />
                  </div>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-black text-slate-900 dark:text-white font-mono">
                    {(overview?.total_incidents ?? 0).toLocaleString()}
                  </span>
                  <span className="text-xs text-slate-400">Events</span>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3" /> Sync:
                  </span>
                  <span className="font-mono">{overview?.last_sync_wib || "-"}</span>
                </div>
              </div>
            </div>

            {/* Trend Toolbar (Rentang Waktu + Resolusi Grafik + Client) */}
            <div className="bg-white dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Rentang Waktu:
                </span>
                <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-900/90 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                  {[
                    { d: 1, l: "24 Jam" },
                    { d: 3, l: "3 Hari" },
                    { d: 7, l: "7 Hari" },
                    { d: 14, l: "14 Hari" },
                    { d: 30, l: "30 Hari" },
                  ].map((opt) => (
                    <button
                      key={opt.d}
                      type="button"
                      onClick={() => setDays(opt.d)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        days === opt.d
                          ? "bg-[#0073ea] text-white shadow-xs"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Resolusi Grafik:
                  </span>
                  <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-900/90 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setGranularity("hour")}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        granularity === "hour"
                          ? "bg-[#0073ea] text-white shadow-xs"
                          : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      Per Jam (Hourly)
                    </button>
                    <button
                      type="button"
                      onClick={() => setGranularity("day")}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        granularity === "day"
                          ? "bg-[#0073ea] text-white shadow-xs"
                          : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      Per Hari (Daily)
                    </button>
                  </div>
                </div>

                <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs">
                  <Building2 className="size-3.5 text-slate-400" />
                  <select
                    value={selectedClient}
                    onChange={(e) => {
                      setSelectedClient(e.target.value);
                      setPage(1);
                    }}
                    className="bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none cursor-pointer"
                  >
                    <option value="all" className="bg-white dark:bg-slate-900">Semua Client</option>
                    {clients.map((c) => (
                      <option key={c} value={c} className="bg-white dark:bg-slate-900">
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Grafik 1: Tren Populasi Smartbox (Full Width + Focus Modes + Layer Checkboxes + Detailed Tooltip) */}
            <div className="bg-white dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <TrendingUp className="size-4 text-emerald-500" />
                    <span>Grafik 1: Tren Populasi Smartbox (Online vs Offline)</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Klik pada titik waktu di grafik untuk mengunci peta &amp; menganalisis daftar perangkat pada jam/hari tersebut.
                  </p>
                </div>

                {/* Focus Mode Switcher */}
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
                    Fokus Tren Offline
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
                    Fokus Tren Online
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFocusMode("all")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      focusMode === "all"
                        ? "bg-[#0073ea] text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    Semua Garis
                  </button>
                </div>
              </div>

              {/* Layer Checkboxes */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-500 dark:text-slate-400 font-semibold mr-1">Layer:</span>
                {[
                  { key: "total_offline", label: "Total Offline", color: "text-rose-500 border-rose-500/30 bg-rose-500/10" },
                  { key: "putih_offline", label: "Putih Off", color: "text-pink-500 border-pink-500/30 bg-pink-500/10" },
                  { key: "hitam_offline", label: "Hitam Off", color: "text-amber-500 border-amber-500/30 bg-amber-500/10" },
                  { key: "watchdog_relay", label: "Modem RF Surge", color: "text-orange-500 border-orange-500/30 bg-orange-500/10" },
                  { key: "modem_usb", label: "Modem USB", color: "text-purple-500 border-purple-500/30 bg-purple-500/10" },
                  { key: "power_battery", label: "Mati Lampu / Baterai", color: "text-yellow-500 border-yellow-500/30 bg-yellow-500/10" },
                  { key: "signal_loss", label: "Sinyal Drop", color: "text-sky-500 border-sky-500/30 bg-sky-500/10" },
                  { key: "thermal", label: "Suhu Panas", color: "text-red-400 border-red-400/30 bg-red-400/10" },
                  { key: "sim_error", label: "Kartu SIM", color: "text-cyan-500 border-cyan-500/30 bg-cyan-500/10" },
                  { key: "total_online", label: "Total Online", color: "text-emerald-500 border-emerald-500/30 bg-emerald-500/10" },
                ].map((layer) => (
                  <label
                    key={layer.key}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer select-none transition ${
                      visibleLayers[layer.key]
                        ? layer.color
                        : "text-slate-400 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 opacity-60"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(visibleLayers[layer.key])}
                      onChange={() => toggleLayer(layer.key)}
                      className="accent-[#0073ea] size-3 cursor-pointer"
                    />
                    <span>{layer.label}</span>
                  </label>
                ))}
              </div>

              {/* Line Chart */}
              <div className="h-[340px] w-full">
                {loadingTrend ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    Memuat grafik tren populasi...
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
                            { label: "Modem RF Surge", val: r.watchdog_relay },
                            { label: "Mati Lampu/Baterai", val: r.power_battery },
                            { label: "Sinyal/Paket Data", val: r.signal_loss },
                            { label: "Modem USB", val: r.modem_usb },
                            { label: "Suhu Panas (>75°)", val: r.thermal },
                            { label: "Kartu SIM", val: r.sim_error },
                            { label: "Mati Mendadak", val: r.silent_cut },
                          ].filter((c) => c.val && c.val.total > 0);

                          return (
                            <div className="bg-slate-950/95 text-slate-100 border border-slate-700/90 rounded-xl shadow-2xl p-3 text-[11px] max-w-xs space-y-1.5 backdrop-blur-xs">
                              <div className="font-bold text-sky-400 font-mono border-b border-slate-800 pb-1">
                                {raw.bucket_wib}
                              </div>
                              <div className="space-y-0.5 font-mono">
                                <div className="text-rose-400 font-bold">
                                  Total Offline: {raw.total_offline} device ({raw.putih_offline} Putih, {raw.hitam_offline} Hitam)
                                </div>
                                {provEntries.length > 0 && (
                                  <div className="text-slate-300 text-[10px]">
                                    SIM Offline: {provEntries.map(([k, v]) => `${k}: ${v}`).join(" | ")}
                                  </div>
                                )}
                              </div>
                              {causeRows.length > 0 && (
                                <div className="border-t border-slate-800 pt-1.5 space-y-0.5">
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Akar Masalah (Spesifik):
                                  </div>
                                  {causeRows.map((c) => (
                                    <div key={c.label} className="flex items-center justify-between gap-3 font-mono text-[10px]">
                                      <span className="text-slate-300">{c.label}</span>
                                      <span className="text-amber-300 font-semibold">
                                        {c.val.total} ({c.val.putih}P, {c.val.hitam}H)
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                              <div className="border-t border-slate-800 pt-1.5 font-mono text-emerald-400 font-semibold">
                                Total Online: {raw.total_online} device ({raw.putih_online} Putih, {raw.hitam_online} Hitam)
                              </div>
                              <div className="text-[10px] text-amber-400 font-semibold">
                                Klik titik ini untuk kunci peta &amp; daftar device
                              </div>
                            </div>
                          );
                        }}
                      />
                      {visibleLayers.total_offline && (
                        <Line type="monotone" dataKey="total_offline" name="Total Offline" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                      )}
                      {visibleLayers.putih_offline && (
                        <Line type="monotone" dataKey="putih_offline" name="Putih Offline" stroke="#f472b6" strokeWidth={1.8} strokeDasharray="4 3" dot={false} />
                      )}
                      {visibleLayers.hitam_offline && (
                        <Line type="monotone" dataKey="hitam_offline" name="Hitam Offline" stroke="#fbbf24" strokeWidth={1.8} strokeDasharray="4 3" dot={false} />
                      )}
                      {visibleLayers.watchdog_relay && (
                        <Line type="monotone" dataKey="watchdog_relay" name="Modem RF Surge" stroke="#f97316" strokeWidth={1.5} dot={false} />
                      )}
                      {visibleLayers.modem_usb && (
                        <Line type="monotone" dataKey="modem_usb" name="Modem USB" stroke="#a855f7" strokeWidth={1.5} dot={false} />
                      )}
                      {visibleLayers.power_battery && (
                        <Line type="monotone" dataKey="power_battery" name="Mati Lampu / Baterai" stroke="#eab308" strokeWidth={1.5} dot={false} />
                      )}
                      {visibleLayers.signal_loss && (
                        <Line type="monotone" dataKey="signal_loss" name="Sinyal Drop" stroke="#38bdf8" strokeWidth={1.5} dot={false} />
                      )}
                      {visibleLayers.thermal && (
                        <Line type="monotone" dataKey="thermal" name="Suhu Panas" stroke="#fb7185" strokeWidth={1.5} dot={false} />
                      )}
                      {visibleLayers.sim_error && (
                        <Line type="monotone" dataKey="sim_error" name="Kartu SIM" stroke="#06b6d4" strokeWidth={1.5} dot={false} />
                      )}
                      {visibleLayers.total_online && (
                        <Line type="monotone" dataKey="total_online" name="Total Online" stroke="#10b981" strokeWidth={2.5} dot={{ r: 2.5 }} />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Grafik 2: Tren Insiden (Full Width) */}
            <div className="bg-white dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <BarChart3 className="size-4 text-amber-500" />
                  <span>Grafik 2: Tren Insiden (Cellular, CPU–DVR, CPU–Modem)</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Distribusi alert gangguan per komponen &amp; waktu ({granularity === "hour" ? "Per Jam" : "Per Hari"})
                </p>
              </div>
              <div className="h-[260px] w-full">
                {loadingIncTrend ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    Memuat grafik insiden...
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
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderColor: "#334155",
                          borderRadius: "12px",
                          fontSize: "11px",
                          color: "#f8fafc",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Bar dataKey="cellular" name="Cellular" stackId="a" fill="#f59e0b" />
                      <Bar dataKey="cpu_dvr" name="CPU–DVR" stackId="a" fill="#ef4444" />
                      <Bar dataKey="cpu_modem" name="CPU–Modem" stackId="a" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Interactive Leaflet GIS Map */}
            <FleetGeoMap
              devices={pointDetail?.devices || []}
              bucketLabel={pointDetail?.bucket_wib}
              isLoading={loadingPoint}
              onInspectDevice={(dev) => setInspectDevice(dev)}
            />

            {/* Point Detail & Diagnostics Table */}
            <div className="bg-white dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                    <span>Detail Perangkat &amp; Diagnosa Root Cause</span>
                    {pointDetail?.bucket_wib && (
                      <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 text-[#0073ea] dark:text-[#3894ff] border border-blue-500/20">
                        {pointDetail.bucket_wib}
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Online: <strong className="text-emerald-500">{pointDetail?.online_count ?? 0}</strong> &bull; Offline:{" "}
                    <strong className="text-rose-500">{pointDetail?.offline_count ?? 0}</strong> &bull; Menampilkan{" "}
                    <strong>{filteredDevices.length}</strong> perangkat
                  </p>
                </div>

                {/* Filters */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="size-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Cari Gateway, Lokasi, Cause..."
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      className="pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 w-52 focus:outline-hidden focus:ring-2 focus:ring-[#0073ea]/30 focus:border-[#0073ea]"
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
                    <option value="all" className="bg-white dark:bg-slate-900">Semua Status</option>
                    <option value="OFFLINE" className="bg-white dark:bg-slate-900">Offline</option>
                    <option value="ONLINE" className="bg-white dark:bg-slate-900">Online</option>
                  </select>
                  <select
                    value={boxFilter}
                    onChange={(e) => {
                      setBoxFilter(e.target.value as any);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
                  >
                    <option value="all" className="bg-white dark:bg-slate-900">Semua Box</option>
                    <option value="putih" className="bg-white dark:bg-slate-900">Smartbox Putih</option>
                    <option value="hitam" className="bg-white dark:bg-slate-900">Smartbox Hitam</option>
                  </select>
                  <select
                    value={providerFilter}
                    onChange={(e) => {
                      setProviderFilter(e.target.value);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
                  >
                    <option value="all" className="bg-white dark:bg-slate-900">Semua Provider</option>
                    <option value="Telkomsel" className="bg-white dark:bg-slate-900">Telkomsel</option>
                    <option value="Indosat" className="bg-white dark:bg-slate-900">Indosat</option>
                    <option value="XL Axiata" className="bg-white dark:bg-slate-900">XL Axiata</option>
                  </select>
                  <select
                    value={causeFilter}
                    onChange={(e) => {
                      setCauseFilter(e.target.value);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
                  >
                    <option value="all" className="bg-white dark:bg-slate-900">Semua Kategori</option>
                    <option value="agent_down" className="bg-white dark:bg-slate-900">Agent Down (Host Alive)</option>
                    <option value="watchdog_relay" className="bg-white dark:bg-slate-900">RF Surge / PMIC</option>
                    <option value="power_battery" className="bg-white dark:bg-slate-900">Power / Undervoltage</option>
                    <option value="signal_loss" className="bg-white dark:bg-slate-900">Sinyal / Internet</option>
                    <option value="modem_usb" className="bg-white dark:bg-slate-900">Modem USB</option>
                    <option value="sim_error" className="bg-white dark:bg-slate-900">SIM Error</option>
                    <option value="thermal" className="bg-white dark:bg-slate-900">Thermal Overheat</option>
                    <option value="silent_cut" className="bg-white dark:bg-slate-900">Silent Cut</option>
                  </select>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase text-[11px]">
                      <th className="text-left py-2.5 px-2 cursor-pointer hover:text-[#0073ea]" onClick={() => toggleSort("name")}>
                        <span className="inline-flex items-center gap-1">Gateway / Lokasi <ArrowUpDown className="size-3" /></span>
                      </th>
                      <th className="text-center py-2.5 px-2">Box / Provider</th>
                      <th className="text-center py-2.5 px-2 cursor-pointer hover:text-[#0073ea]" onClick={() => toggleSort("status")}>
                        <span className="inline-flex items-center gap-1">Status <ArrowUpDown className="size-3" /></span>
                      </th>
                      <th className="text-center py-2.5 px-2 cursor-pointer hover:text-[#0073ea]" onClick={() => toggleSort("incident_count")}>
                        <span className="inline-flex items-center gap-1">Insiden <ArrowUpDown className="size-3" /></span>
                      </th>
                      <th className="text-left py-2.5 px-2">Diagnosa Root Cause &amp; Evidence</th>
                      <th className="text-right py-2.5 px-2">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {loadingPoint ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-400">
                          Memuat detail perangkat...
                        </td>
                      </tr>
                    ) : pagedDevices.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-400">
                          Tidak ada perangkat yang cocok dengan filter.
                        </td>
                      </tr>
                    ) : (
                      pagedDevices.map((dev) => (
                        <tr key={dev.device_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-2 max-w-[260px]">
                            <div className="font-bold font-mono text-slate-900 dark:text-white">{dev.name}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate" title={dev.location}>
                              {dev.location}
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
                                {dev.box_type === "putih" ? "Putih" : "Hitam"}
                              </span>
                              <span className="text-[10px] text-slate-400">{dev.provider}</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-center whitespace-nowrap">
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
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono font-bold text-slate-700 dark:text-slate-200">
                            {dev.incident_count}
                          </td>
                          <td className="py-2.5 px-2 max-w-[340px]">
                            <div className="space-y-1">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${getAIOpsBadgeClass(
                                  dev.evidence?.badge_color
                                )}`}
                              >
                                {dev.evidence?.badge || dev.offline_reason}
                              </span>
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
                    Halaman {page} dari {totalPages} ({filteredDevices.length} device)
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
