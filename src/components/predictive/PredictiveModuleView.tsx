"use client";

import React, { useState, useMemo } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import {
  usePredictiveDashboard,
  triggerPredictiveRefresh,
  PredictiveModuleKey,
  IPredictiveDeviceItem,
} from "@/store/api/monitoring";
import { PredictiveDeviceModal } from "@/components/predictive/PredictiveDeviceModal";
import {
  FilterHeader,
  DeviceTypeBadge,
  ClientFilterDropdown,
  TypeFilterDropdown,
} from "@/components/ui";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
} from "recharts";
import {
  Sparkles,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  RefreshCw,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  WifiOff,
  SlidersHorizontal,
  ChevronRight as ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

interface PredictiveModuleViewProps {
  moduleKey: PredictiveModuleKey;
}

const MODULE_TITLES: Record<PredictiveModuleKey, string> = {
  system_health: "Predictive System Health",
  cellular: "Predictive Cellular",
  dvr: "Predictive DVR & Recording",
};

function severityBadge(sev: string) {
  const s = (sev || "").toLowerCase();
  if (s === "critical") {
    return "bg-rose-50 dark:bg-rose-500/15 text-[#e2445c] border-rose-200 dark:border-rose-500/30";
  }
  if (s === "warning") {
    return "bg-amber-50 dark:bg-amber-500/15 text-[#fdab3d] border-amber-200 dark:border-amber-500/30";
  }
  return "bg-emerald-50 dark:bg-emerald-500/15 text-[#00c875] border-emerald-200 dark:border-emerald-500/30";
}

function probBarColor(sev: string) {
  const s = (sev || "").toLowerCase();
  if (s === "critical") return "bg-[#e2445c]";
  if (s === "warning") return "bg-[#fdab3d]";
  return "bg-[#00c875]";
}

function formatKeySymptoms(moduleKey: PredictiveModuleKey, telem: Record<string, any> = {}): string {
  if (moduleKey === "system_health") {
    const parts: string[] = [];
    if (telem.cpu_temp_c != null) parts.push(`CPU ${telem.cpu_temp_c}°C`);
    if (telem.ram_usage_pct != null) parts.push(`RAM ${telem.ram_usage_pct}%`);
    if (telem.root_storage_pct != null) parts.push(`Disk ${telem.root_storage_pct}%`);
    if (telem.undervoltage_count_24h > 0) parts.push(`UV ${telem.undervoltage_count_24h}x`);
    return parts.length ? parts.join(" • ") : "Pola tren 72 jam terakhir";
  }
  if (moduleKey === "cellular") {
    const parts: string[] = [];
    if (telem.csq != null) parts.push(`CSQ ${telem.csq}/31`);
    if (telem.ping_ms != null) parts.push(`Ping ${telem.ping_ms}ms`);
    if (telem.packet_loss_pct != null && telem.packet_loss_pct > 0) parts.push(`Loss ${telem.packet_loss_pct}%`);
    if (telem.modem_down_ratio != null && telem.modem_down_ratio > 0) {
      parts.push(`Modem Down ${Math.round(telem.modem_down_ratio * 100)}%`);
    }
    return parts.length ? parts.join(" • ") : "Pola sinyal 48 jam terakhir";
  }
  const parts: string[] = [];
  if (telem.hdd_health_pct != null) parts.push(`HDD ${telem.hdd_health_pct}%`);
  if (telem.hdd_temp_c != null) parts.push(`${telem.hdd_temp_c}°C`);
  if (telem.bad_sector_count != null && telem.bad_sector_count > 0) parts.push(`BadSec ${telem.bad_sector_count}`);
  if (telem.nvr_down_ratio != null && telem.nvr_down_ratio > 0) {
    parts.push(`NVR Down ${Math.round(telem.nvr_down_ratio * 100)}%`);
  }
  return parts.length ? parts.join(" • ") : "Pola NVR/HDD 72 jam terakhir";
}

export const PredictiveModuleView: React.FC<PredictiveModuleViewProps> = ({ moduleKey }) => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [clientFilter, setClientFilter] = useState("All Clients");
  const [typeFilter, setTypeFilter] = useState("All Types");
  // Default focus on gateways that actually need attention (Critical + Warning)
  const [severity, setSeverity] = useState("Attention");
  const [sortBy, setSortBy] = useState("prob_pct");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedGatewayId, setSelectedGatewayId] = useState<string | null>(null);

  const resolvedVariant = useMemo(() => {
    const low = typeFilter.toLowerCase();
    if (low.includes("hitam") || low.includes("black")) return "SmartBox Black";
    if (low.includes("putih") || low.includes("white")) return "SmartBox White";
    return "All Variants";
  }, [typeFilter]);

  const { data, isLoading, isFetching } = usePredictiveDashboard({
    module: moduleKey,
    search,
    client: clientFilter,
    variant: resolvedVariant,
    severity,
    sortBy,
    sortOrder,
    page,
    pageSize,
  });

  const summary = data?.summary || {
    total: 0,
    critical: 0,
    warning: 0,
    normal: 0,
    avg_risk_pct: 0,
    smartbox_black: 0,
    smartbox_white: 0,
  };
  const mlStatus = data?.ml_status;
  const modInfo = data?.module;
  const devices = data?.devices || [];
  const pagination = data?.pagination || {
    total_items: 0,
    total_pages: 1,
    current_page: 1,
    page_size: pageSize,
    showing_start: 0,
    showing_end: 0,
  };

  const attentionTotal = summary.critical + summary.warning;
  const healthyPct = summary.total ? Math.round((summary.normal / summary.total) * 100) : 0;

  const donutData = useMemo(
    () => [
      { name: "Critical", value: summary.critical, color: "#e2445c" },
      { name: "Warning", value: summary.warning, color: "#fdab3d" },
      { name: "Normal", value: summary.normal, color: "#00c875" },
    ],
    [summary.critical, summary.warning, summary.normal]
  );

  const handleSort = (col: string) => {
    if (sortBy === col) {
      setSortOrder((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(col);
      setSortOrder(col === "prob_pct" || col === "severity" ? "desc" : "asc");
    }
    setPage(1);
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      const res = await triggerPredictiveRefresh();
      await queryClient.invalidateQueries({ queryKey: ["predictiveDashboard"] });
      if (res?.status === "ml_offline") {
        toast.error("CatBoost ML Engine belum termuat.");
      } else {
        toast.success(`Prediksi diperbarui (${res?.total_evaluated ?? 0} gateway).`);
      }
    } catch (err: any) {
      toast.error(err?.message || "Gagal memperbarui prediksi ML");
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleExportCsv = () => {
    if (!devices.length) {
      toast.info("Tidak ada data untuk di-export.");
      return;
    }
    const headers = [
      "Gateway ID",
      "Location",
      "Client",
      "Variant",
      "Risk (%)",
      "Severity",
      "Horizon",
      "Indikator Gejala",
      "Rekomendasi Teknisi",
      "Last Data (WIB)",
    ];
    const rows = devices.map((d: IPredictiveDeviceItem) => [
      d.gateway_id,
      `"${(d.location || "").replace(/"/g, '""')}"`,
      `"${(d.client_name || "").replace(/"/g, '""')}"`,
      d.variant,
      d.prob_pct,
      d.severity,
      d.horizon,
      `"${formatKeySymptoms(moduleKey, d.telemetry).replace(/"/g, '""')}"`,
      `"${(d.top_action || "").replace(/"/g, '""')}"`,
      d.last_telemetry_wib,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `predictive_${moduleKey}_watchlist.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppLayout
      title={MODULE_TITLES[moduleKey]}
      headerRight={
        <FilterHeader
          inline
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder="Search Gateway ID or Location..."
          onExportClick={handleExportCsv}
          exportLabel="Export CSV"
          actions={
            <div className="flex items-center gap-2">
              <ClientFilterDropdown
                value={clientFilter}
                onChange={(val) => {
                  setClientFilter(val);
                  setPage(1);
                }}
                options={data?.client_options || []}
              />
              <TypeFilterDropdown
                value={typeFilter}
                onChange={(val) => {
                  setTypeFilter(val);
                  setPage(1);
                }}
              />
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={isRefreshing || isFetching}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold bg-[#0073ea] hover:bg-[#0060c2] disabled:opacity-60 text-white transition-colors shadow-xs cursor-pointer"
              >
                <RefreshCw
                  className={`size-3.5 ${isRefreshing || isFetching ? "animate-spin" : ""}`}
                />
                <span className="hidden xl:inline">
                  {isRefreshing ? "Syncing..." : "Sync ML"}
                </span>
              </button>
            </div>
          }
        />
      }
    >
      <div className="space-y-4 pb-4 font-sans">
        {/* Compact Status & Horizon Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-200 dark:border-sky-500/30">
              <Sparkles className="w-3.5 h-3.5" />
              Prediksi {modInfo?.horizon || "24–96 jam"} ke depan
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg border ${
                mlStatus?.online
                  ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/25"
                  : "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/25"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  mlStatus?.online ? "bg-emerald-500 animate-pulse" : "bg-rose-500"
                }`}
              />
              {mlStatus?.online ? `Model Aktif • ${summary.total} Gateway` : "ML Engine Offline"}
            </span>
          </div>

          {mlStatus?.last_sync && (
            <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 px-2.5 py-1 rounded-lg">
              <Clock className="w-3.5 h-3.5" />
              <span>Update Prediksi: {mlStatus.last_sync}</span>
            </div>
          )}
        </div>

        {/* ML Offline Warning Banner */}
        {mlStatus && !mlStatus.online && (
          <div className="flex items-start gap-3 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-300">
            <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">CatBoost ML Engine belum termuat.</span>{" "}
              {mlStatus.error || "Klik Sync ML untuk memuat ulang model."}
            </div>
          </div>
        )}

        {/* 4 Action-Oriented KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              label: "Perlu Perhatian (Prioritas)",
              value: attentionTotal,
              sub: `Diprediksi bermasalah dalam ${modInfo?.horizon || "24–96 jam"}`,
              icon: ShieldAlert,
              color: "text-[#0073ea]",
              bg: "bg-blue-50 dark:bg-blue-500/15",
              filterValue: "Attention",
            },
            {
              label: "Risiko Kritis (Segera Cek)",
              value: summary.critical,
              sub: `Peluang gagal ≥ ${modInfo?.crit_threshold ?? 80}%`,
              icon: AlertCircle,
              color: "text-[#e2445c]",
              bg: "bg-rose-50 dark:bg-rose-500/15",
              filterValue: "Critical",
            },
            {
              label: "Risiko Waspada (Pantau)",
              value: summary.warning,
              sub: `Peluang gagal ${modInfo?.warn_threshold ?? 65}–${(modInfo?.crit_threshold ?? 80) - 0.1}%`,
              icon: AlertTriangle,
              color: "text-[#fdab3d]",
              bg: "bg-amber-50 dark:bg-amber-500/15",
              filterValue: "Warning",
            },
            {
              label: "Kondisi Aman (Normal)",
              value: summary.normal,
              sub: `${healthyPct}% dari ${summary.total} gateway sehat`,
              icon: CheckCircle2,
              color: "text-[#00c875]",
              bg: "bg-emerald-50 dark:bg-emerald-500/15",
              filterValue: "Normal",
            },
          ].map((card) => {
            const Icon = card.icon;
            const isSelected = severity === card.filterValue;
            return (
              <button
                key={card.label}
                type="button"
                onClick={() => {
                  setSeverity((prev) =>
                    prev === card.filterValue ? "All Severities" : card.filterValue
                  );
                  setPage(1);
                }}
                className={`text-left rounded-2xl p-4 bg-white dark:bg-[#0f172a] border transition-all shadow-xs hover:shadow-md cursor-pointer ${
                  isSelected
                    ? "border-[#0073ea] ring-2 ring-[#0073ea]/20"
                    : "border-slate-200 dark:border-slate-800"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {card.label}
                  </span>
                  <div className={`w-8 h-8 rounded-lg ${card.bg} ${card.color} flex items-center justify-center`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white font-mono">
                  {isLoading ? "—" : card.value.toLocaleString()}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {card.sub}
                </div>
              </button>
            );
          })}
        </div>

        {/* Visual Analytics Row: Donut Risk Distribution + Human-Readable Top Causes */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          {/* Left: Donut Chart */}
          <div className="lg:col-span-5 bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Ringkasan Kesehatan Prediktif ({modInfo?.title || moduleKey})
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Avg Risk: <strong className="font-mono text-slate-800 dark:text-slate-200">{summary.avg_risk_pct}%</strong>
              </span>
            </div>

            <div className="flex items-center gap-4">
              <div className="relative w-36 h-36 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={60}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {donutData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        borderColor: "#334155",
                        borderRadius: "8px",
                        fontSize: "11px",
                        color: "#fff",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xl font-extrabold text-slate-900 dark:text-white font-mono">
                    {healthyPct}%
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">Aman</span>
                </div>
              </div>

              <div className="flex-1 space-y-2.5 text-xs">
                {[
                  { label: "Risiko Kritis", count: summary.critical, color: "bg-[#e2445c]", text: "text-[#e2445c]" },
                  { label: "Risiko Waspada", count: summary.warning, color: "bg-[#fdab3d]", text: "text-[#fdab3d]" },
                  { label: "Kondisi Aman", count: summary.normal, color: "bg-[#00c875]", text: "text-[#00c875]" },
                ].map((item) => {
                  const pct = summary.total ? ((item.count / summary.total) * 100).toFixed(1) : "0.0";
                  return (
                    <div key={item.label} className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
                        <span className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
                        {item.label}
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {item.count}{" "}
                        <span className={`text-[10px] font-semibold ${item.text}`}>({pct}%)</span>
                      </span>
                    </div>
                  );
                })}
                <div className="pt-1 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  SmartBox Black: <b>{summary.smartbox_black}</b> • White: <b>{summary.smartbox_white}</b>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Human-Readable Top Risk Drivers */}
          <div className="lg:col-span-7 bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0073ea]" />
                <span>Faktor Utama yang Dipantau Model Prediksi</span>
              </div>
              <span className="text-[11px] text-slate-400">Bobot pengaruh prediksi</span>
            </div>

            <div className="space-y-2.5">
              {(modInfo?.top_features || []).map((f) => {
                const numericWeight = parseFloat(String(f.weight).replace(/[^\d.]/g, "")) || 15;
                return (
                  <div key={f.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="min-w-0 pr-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {f.name}
                        </span>
                        <span className="hidden sm:inline text-[11px] text-slate-400 ml-2">
                          — {f.desc}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] font-bold text-[#0073ea] shrink-0">
                        {f.weight}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0073ea]"
                        style={{ width: `${Math.min(100, numericWeight * 2.4)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Actionable Watchlist Table */}
        <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Daftar Prioritas Gateway Berisiko
              </h2>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {pagination.total_items} unit
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { key: "Attention", label: `Perlu Perhatian (${attentionTotal})` },
                { key: "Critical", label: `Critical (${summary.critical})` },
                { key: "Warning", label: `Warning (${summary.warning})` },
                { key: "All Severities", label: `Semua (${summary.total})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setSeverity(tab.key);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    severity === tab.key
                      ? "bg-[#0073ea] text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">
                    <button
                      onClick={() => handleSort("location")}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      Lokasi / Gateway <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3">
                    <button
                      onClick={() => handleSort("client_name")}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      Client <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3 min-w-[155px]">
                    <button
                      onClick={() => handleSort("prob_pct")}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      Peluang Gagal <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3">Indikator Gejala</th>
                  <th className="py-3 px-3">Tindakan Teknisi</th>
                  <th className="py-3 px-4 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      Memuat hasil prediksi CatBoost...
                    </td>
                  </tr>
                ) : devices.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      {mlStatus?.is_syncing
                        ? "Sedang menghitung prediksi CatBoost untuk seluruh gateway... data akan muncul otomatis sebentar lagi."
                        : severity === "Attention"
                          ? "Bagus! Tidak ada gateway berisiko Critical atau Warning saat ini. Klik tab 'Semua' untuk melihat seluruh armada."
                          : "Tidak ada gateway yang cocok dengan filter saat ini."}
                    </td>
                  </tr>
                ) : (
                  devices.map((row) => (
                    <tr
                      key={row.gateway_id}
                      onClick={() => setSelectedGatewayId(row.gateway_id)}
                      className="hover:bg-blue-50/40 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {row.location}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {row.gateway_id}
                          {row.vpn_ip ? ` • ${row.vpn_ip}` : ""}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                        {row.client_name}
                      </td>
                      <td className="py-3 px-3">
                        <DeviceTypeBadge
                          type={row.variant.includes("White") ? "SmartBox Putih" : "SmartBox Hitam"}
                        />
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${severityBadge(
                              row.severity
                            )}`}
                          >
                            {row.prob_pct.toFixed(1)}%
                          </span>
                          <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${probBarColor(row.severity)}`}
                              style={{ width: `${Math.min(100, Math.max(4, row.prob_pct))}%` }}
                            />
                          </div>
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          {row.severity} • Horizon {row.horizon}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                        {formatKeySymptoms(moduleKey, row.telemetry)}
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-200 max-w-xs">
                        <div className="line-clamp-2 leading-snug">{row.top_action}</div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0073ea]">
                          SOP <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <div>
              Menampilkan{" "}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {pagination.showing_start}–{pagination.showing_end}
              </span>{" "}
              dari{" "}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {pagination.total_items}
              </span>{" "}
              gateway
            </div>

            <div className="flex items-center gap-2">
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="text-xs px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200"
              >
                {[10, 15, 25, 50].map((sz) => (
                  <option key={sz} value={sz}>
                    {sz} / page
                  </option>
                ))}
              </select>

              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={pagination.current_page <= 1}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-xs px-2">
                {pagination.current_page} / {pagination.total_pages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(pagination.total_pages, p + 1))}
                disabled={pagination.current_page >= pagination.total_pages}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Detail Modal */}
      <PredictiveDeviceModal
        gatewayId={selectedGatewayId}
        activeModule={moduleKey}
        onClose={() => setSelectedGatewayId(null)}
      />
    </AppLayout>
  );
};
