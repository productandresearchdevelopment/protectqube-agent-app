"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  useCellularGatewayDetail,
  ISignalHistoryPoint,
} from "@/store/api/monitoring";
import { DeviceTypeBadge } from "@/components/ui";
import {
  Radio,
  Signal,
  Smartphone,
  Usb,
  Globe,
  Wifi,
  Clock,
  CheckCircle2,
  AlertTriangle,
  WifiOff,
  Terminal,
  Bell,
  Activity,
  ExternalLink,
  X,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
} from "recharts";

interface CellularDeviceDetailCardProps {
  gatewayId: string;
  onClose?: () => void;
  onStatusSync?: (gatewayId: string, conditionLabel?: string, status?: string) => void;
}

function getConditionVisual(label: string, severity: string) {
  if (severity === "ok") {
    return {
      banner:
        "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-500/30 border-l-4 border-l-[#00c875]",
      iconBox: "bg-emerald-500/15 text-emerald-600 dark:text-[#00c875]",
      titleColor: "text-emerald-800 dark:text-[#00c875]",
      icon: CheckCircle2,
    };
  }
  const isCrit = severity === "critical";
  const isWarn = severity === "warning";
  const banner = isCrit
    ? "bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-500/30 border-l-4 border-l-[#e2445c]"
    : isWarn
      ? "bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-500/30 border-l-4 border-l-[#fdab3d]"
      : "bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700 border-l-4 border-l-slate-400";
  const iconBox = isCrit
    ? "bg-rose-500/15 text-rose-600 dark:text-[#e2445c]"
    : isWarn
      ? "bg-amber-500/15 text-amber-600 dark:text-[#fdab3d]"
      : "bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300";
  const titleColor = isCrit
    ? "text-rose-700 dark:text-[#e2445c]"
    : isWarn
      ? "text-amber-800 dark:text-[#fdab3d]"
      : "text-slate-800 dark:text-slate-100";

  const lbl = label.toLowerCase();
  if (lbl.includes("signal") || lbl.includes("internet") || lbl.includes("offline")) {
    return { banner, iconBox, titleColor, icon: WifiOff };
  }
  if (lbl.includes("modem")) {
    return { banner, iconBox, titleColor, icon: Usb };
  }
  if (lbl.includes("agent")) {
    return { banner, iconBox, titleColor, icon: Radio };
  }
  return { banner, iconBox, titleColor, icon: AlertTriangle };
}

function evidenceBadgeClass(tone: string) {
  if (tone === "critical") {
    return "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-[#e2445c] border-rose-200 dark:border-rose-500/30";
  }
  if (tone === "warning") {
    return "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-[#fdab3d] border-amber-200 dark:border-amber-500/30";
  }
  if (tone === "ok") {
    return "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-[#00c875] border-emerald-200 dark:border-emerald-500/30";
  }
  return "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700";
}

function statusPillClass(tone: "ok" | "warning" | "critical" | "neutral") {
  if (tone === "critical") {
    return "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-[#e2445c]";
  }
  if (tone === "warning") {
    return "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-[#fdab3d]";
  }
  if (tone === "neutral") {
    return "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400";
  }
  return "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-[#00c875]";
}

function classifyRsrp(val: number | null): {
  label: string;
  sub: string;
  tone: "ok" | "warning" | "critical" | "neutral";
} {
  if (val === null || Number.isNaN(val) || val === 0) {
    return {
      label: "No Signal",
      sub: "No cellular RF reading",
      tone: "neutral",
    };
  }
  if (val >= -85) {
    return {
      label: "Excellent",
      sub: "Strong signal (≥ -85 dBm)",
      tone: "ok",
    };
  }
  if (val >= -95) {
    return {
      label: "Good",
      sub: "Stable signal (-86 to -95 dBm)",
      tone: "ok",
    };
  }
  if (val >= -105) {
    return {
      label: "Fair",
      sub: "Moderate signal (-96 to -105 dBm)",
      tone: "warning",
    };
  }
  return {
    label: "Poor",
    sub: "Weak signal (< -105 dBm)",
    tone: "critical",
  };
}

const SignalChartTooltip = ({ active, payload }: any) => {
  if (!active || !payload || !payload.length) return null;
  const pt = payload[0].payload as ISignalHistoryPoint & { xKey?: string };
  const val = typeof pt.value === "number" ? Math.round(pt.value) : null;
  const q = classifyRsrp(val);
  const datePart = (pt.date || "").replace(/\s+\d{2}:\d{2}.*$/, "").trim();
  return (
    <div className="bg-slate-900/95 text-white text-xs px-3 py-2 rounded-lg shadow-lg border border-slate-700 font-sans">
      <div className="text-[11px] font-mono text-slate-400">
        {datePart ? `${datePart} • ${pt.time}` : pt.time}
      </div>
      <div className="flex items-center gap-2 mt-1">
        <span className="font-mono font-extrabold text-white">
          {val !== null ? `${val} dBm` : "-"}
        </span>
        <span
          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
            q.tone === "critical"
              ? "bg-rose-500/20 text-rose-300"
              : q.tone === "warning"
                ? "bg-amber-500/20 text-amber-300"
                : "bg-emerald-500/20 text-emerald-300"
          }`}
        >
          {q.label}
        </span>
      </div>
    </div>
  );
};

export const CellularDeviceDetailCard: React.FC<
  CellularDeviceDetailCardProps
> = ({ gatewayId, onClose, onStatusSync }) => {
  const { data: d, isLoading } = useCellularGatewayDetail(gatewayId);
  const [activeTab, setActiveTab] = useState<"signal" | "events" | "logs">(
    "signal"
  );
  const [expandedEvtKey, setExpandedEvtKey] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const nowWib = new Date(Date.now() + 7 * 3600 * 1000);
    return nowWib.toISOString().slice(0, 10);
  });

  const isOnline =
    d?.status === "Online" || d?.service_status === "Running";
  const isOffline = d ? !isOnline : false;

  // Smart default tab: Signal History when Online, Events when Offline
  useEffect(() => {
    if (!d) return;
    setActiveTab(isOffline ? "events" : "signal");
  }, [gatewayId, isOffline, Boolean(d)]);

  // Keep parent table row synced if detail snapshot is newer than last table poll
  useEffect(() => {
    if (!d || !onStatusSync) return;
    onStatusSync(gatewayId, d.condition_label ?? undefined, d.status);
  }, [gatewayId, d?.condition_label, d?.status, d?.last_update]);

  const signalHistory = useMemo(() => {
    const raw = d?.signal_strength?.history || [];
    return raw.filter(
      (p) => typeof p.value === "number" && p.value < 0 && p.value >= -140
    );
  }, [d?.signal_strength?.history]);

  // Smart default date: Today (WIB) if it has signal data, else latest date with real data
  useEffect(() => {
    const nowWib = new Date(Date.now() + 7 * 3600 * 1000);
    const todayIso = nowWib.toISOString().slice(0, 10);
    const hasToday = signalHistory.some((p) => p.date_iso === todayIso);
    if (hasToday || signalHistory.length === 0) {
      setSelectedDate(todayIso);
    } else {
      const latestIso = signalHistory.reduce(
        (maxD, p) => (p.date_iso && p.date_iso > maxD ? p.date_iso : maxD),
        ""
      );
      setSelectedDate(latestIso || todayIso);
    }
  }, [gatewayId, signalHistory]);

  // Fixed 24-hour (00:00 - 23:00) hourly slots for selectedDate; missing hours stay `null` (empty gap)
  const hourlySignalData = useMemo(() => {
    const byHour = new Map<number, ISignalHistoryPoint>();
    for (const p of signalHistory) {
      if (p.date_iso !== selectedDate) continue;
      let hr: number | null =
        typeof p.hour === "number" ? p.hour : null;
      if (hr === null && p.time) {
        const m = p.time.match(/^(\d{1,2})/);
        if (m) hr = parseInt(m[1], 10);
      }
      if (hr !== null && hr >= 0 && hr <= 23) {
        byHour.set(hr, p);
      }
    }

    const displayDate = (() => {
      if (!selectedDate) return "";
      const [y, m, day] = selectedDate.split("-");
      const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const mi = parseInt(m, 10) - 1;
      return `${day} ${months[mi] || m} ${y}`;
    })();

    return Array.from({ length: 24 }, (_, hr) => {
      const hh = `${String(hr).padStart(2, "0")}:00`;
      const pt = byHour.get(hr);
      return {
        hour: hr,
        time: hh,
        xKey: `${selectedDate} ${hh}`,
        date: displayDate,
        date_iso: selectedDate,
        value: pt ? pt.value : null,
      };
    });
  }, [signalHistory, selectedDate]);

  const hasDataForSelectedDate = useMemo(
    () => hourlySignalData.some((p) => p.value !== null),
    [hourlySignalData]
  );

  const signalStats = useMemo(() => {
    const vals = hourlySignalData
      .map((p) => p.value)
      .filter((v): v is number => typeof v === "number");
    if (vals.length === 0) {
      return { best: "-", avg: "-", lowest: "-" };
    }
    const maxV = Math.round(Math.max(...vals));
    const minV = Math.round(Math.min(...vals));
    const avgV = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
    return {
      best: `${maxV} dBm`,
      avg: `${avgV} dBm`,
      lowest: `${minV} dBm`,
    };
  }, [hourlySignalData]);

  if (!gatewayId) return null;

  if (isLoading || !d) {
    return (
      <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="h-5 w-48 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 h-60 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
          <div className="lg:col-span-7 h-60 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
        </div>
      </div>
    );
  }

  const snap = d.last_cellular_snapshot;
  const condLabel =
    d.condition_label || (isOffline ? "Last Cellular Normal" : "Connected");
  const condDesc =
    d.condition_desc ||
    (isOffline
      ? "Device stopped sending cellular telemetry."
      : "Cellular modem, SIM, and signal are operating normally.");
  const condSeverity = d.condition_severity || (isOffline ? "neutral" : "ok");
  const visual = getConditionVisual(condLabel, condSeverity);
  const CondIcon = visual.icon;

  // Real last-recorded or live metrics (NEVER fake values!)
  const rawModemStatus = (snap?.cpu_modem || d.cpu_modem?.status || "").trim();
  const isModemConnected = rawModemStatus === "Connected";
  const rawSimStatus = (snap?.sim_status || d.network_sim?.sim_status || "").trim();
  const simLow = rawSimStatus.toLowerCase();
  const isNoQuota = Boolean(snap?.is_quota_empty) || simLow.includes("quota");
  const isSimReady =
    !isNoQuota &&
    (simLow.includes("ready") ||
      simLow.includes("aktif") ||
      simLow.includes("active") ||
      simLow.includes("inserted"));

  const lastValid = d.last_valid_cellular;
  const isCellularLinkDown = isOffline || !isModemConnected || !isSimReady;

  const rsrpNum: number | null = (() => {
    if (typeof snap?.rsrp_num === "number" && snap.rsrp_num < 0) return snap.rsrp_num;
    const rawStr = snap?.signal_rsrp || "";
    const m = rawStr.match(/-?\d+/);
    if (m) {
      const n = parseInt(m[0], 10);
      if (n < 0 && n >= -140) return n;
    }
    if (typeof d.signal_strength?.rsrp === "number" && d.signal_strength.rsrp < 0) {
      return d.signal_strength.rsrp;
    }
    // If modem/SIM is currently disconnected, show last recorded real signal from DB
    if (isCellularLinkDown && typeof lastValid?.rsrp === "number" && lastValid.rsrp < 0) {
      return lastValid.rsrp;
    }
    return null;
  })();
  const isSignalSnapshot = isCellularLinkDown && rsrpNum !== null && (isOffline || !isModemConnected || !isSimReady);
  const rsrpInfo = classifyRsrp(rsrpNum);

  const rawProvider = (snap?.provider || d.network_sim?.operator || d.provider || "").trim();
  const hasLiveProvider = Boolean(rawProvider && !["-", "N/A", "No SIM"].includes(rawProvider));
  const providerDisp = hasLiveProvider
    ? rawProvider
    : (isCellularLinkDown && lastValid?.provider ? lastValid.provider : "No SIM");
  const isProviderSnapshot = isCellularLinkDown && providerDisp !== "No SIM";

  const simPillLabel = isNoQuota
    ? "No Quota"
    : isSimReady
      ? "Ready"
      : rawSimStatus && rawSimStatus !== "-"
        ? rawSimStatus
        : "Not Detected";
  const simTone: "ok" | "warning" | "critical" | "neutral" = isNoQuota
    ? "critical"
    : isSimReady
      ? "ok"
      : "critical";

  const rawModemModel = (snap?.modem_model || d.modem || "").trim();
  const modemModelDisp =
    rawModemModel &&
    rawModemModel !== "-" &&
    !rawModemModel.toLowerCase().includes("not detected") &&
    !rawModemModel.toLowerCase().includes("tidak")
      ? rawModemModel
      : d.cpu_modem?.port || "USB Modem";

  const rawDataStatus = (snap?.data_status || "").trim();
  const isDataBlocked =
    isNoQuota || rawDataStatus.toLowerCase() === "no internet";
  const dataActive = !isDataBlocked && isModemConnected && isSimReady;
  const cellularIp =
    snap?.cellular_ip || d.data_traffic?.cellular_ip || d.ip_address || "-";

  const netType = snap?.network_type || d.network_sim?.network_type || "4G LTE";
  const apn = snap?.apn || "";
  const iccid = snap?.iccid || d.network_sim?.iccid || "";
  const imei = snap?.imei || "";
  const quotaGb = snap?.quota_main_gb ?? d.network_sim?.quota_main_gb;

  const evidenceBadges = d.evidence_badges || [];
  const recentLogs = d.recent_logs || [];
  const events = d.events || [];

  const metricCardCls = isOffline
    ? "rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/85 dark:bg-[#081020] p-4 flex flex-col justify-between"
    : "rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d162c] p-4 shadow-2xs flex flex-col justify-between";
  const fullCardCls = isOffline
    ? "col-span-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/85 dark:bg-[#081020] p-4"
    : "col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d162c] p-4 shadow-2xs";
  const bigValCls = isOffline
    ? "text-2xl font-black font-mono tabular-nums text-slate-600 dark:text-slate-300"
    : "text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white";
  const medValCls = isOffline
    ? "text-lg font-black text-slate-600 dark:text-slate-300 truncate"
    : "text-lg font-black text-slate-900 dark:text-white truncate";
  const pillMutedCls = isOffline ? "opacity-75" : "";
  const isAgentDown = isOffline && condLabel === "Agent Down (Host Alive)";

  return (
    <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden font-sans">
      {/* 1. CLEAN 1-LINE HEADER */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#070d1c]">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${
              isOnline
                ? "bg-emerald-500/15 text-emerald-600 dark:text-[#00c875]"
                : isAgentDown
                  ? "bg-sky-500/15 text-sky-600 dark:text-sky-400"
                  : "bg-rose-500/15 text-rose-600 dark:text-[#e2445c]"
            }`}
          >
            <Signal className="size-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                {d.location}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  isOnline
                    ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-[#00c875] border-emerald-200 dark:border-emerald-500/30"
                    : isAgentDown
                      ? "bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30"
                      : "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-[#e2445c] border-rose-200 dark:border-rose-500/30"
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${
                    isOnline
                      ? "bg-[#00c875] animate-pulse"
                      : isAgentDown
                        ? "bg-sky-500"
                        : "bg-[#e2445c]"
                  }`}
                />
                {isOnline ? "Online" : isAgentDown ? "Agent Down" : "Offline"}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex-wrap font-mono">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {d.id}
              </span>
              <DeviceTypeBadge type={d.type} />
              {(d.customer || d.client_name) && (
                <>
                  <span>•</span>
                  <span className="font-sans font-semibold text-slate-700 dark:text-slate-200">
                    {d.customer || d.client_name}
                  </span>
                </>
              )}
              <span>•</span>
              <span>VPN IP: {d.vpn_ip || "-"}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3" />
                {isOffline ? "Last Active:" : "Updated:"}{" "}
                {d.last_seen_wib || d.last_update || "-"}
                {isOffline && d.offline_duration && (
                  <span className="text-rose-600 dark:text-[#e2445c] font-bold">
                    ({d.offline_duration} ago)
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href={`/reports/cellular?search=${encodeURIComponent(d.id)}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0073ea] hover:bg-blue-600 active:scale-95 text-white shadow-xs transition-all"
            title="View full cellular SLA & signal report"
          >
            <span>Cellular Report</span>
            <ExternalLink className="size-3.5" />
          </Link>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              title="Close Detail"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* 2. CONDITION SUMMARY BANNER */}
        <div className={`rounded-xl border p-4 shadow-2xs ${visual.banner}`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div
                className={`size-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${visual.iconBox}`}
              >
                <CondIcon className="size-5" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isAgentDown
                    ? "Agent Status (Host Alive)"
                    : isOffline
                      ? "Last Cellular Condition Before Offline"
                      : "Cellular Status Summary"}
                </div>
                <div className={`text-base font-extrabold mt-0.5 ${visual.titleColor}`}>
                  {condLabel}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {condDesc}
                </p>
              </div>
            </div>

            {evidenceBadges.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 lg:justify-end lg:max-w-[440px]">
                {evidenceBadges.map((b, idx) => (
                  <span
                    key={idx}
                    className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border ${evidenceBadgeClass(
                      b.tone
                    )}`}
                  >
                    {b.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 3. CLEAN 2-COLUMN SPLIT: LEFT = CELLULAR CARDS | RIGHT = SIGNAL HISTORY, EVENTS & LOGS */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* LEFT: 2x2 + 1 FULL-WIDTH CLEAN CARDS */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 px-0.5 flex-wrap">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {isOffline ? "Last Recorded Cellular" : "Cellular Status"}
              </h3>
              {(isOffline || (isCellularLinkDown && lastValid)) && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-md border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300">
                  <Clock className="size-3" />
                  <span>
                    {isOffline
                      ? `Snapshot • ${d.last_seen_wib || d.last_update || "-"}`
                      : `Last valid: ${lastValid?.time_wib} (${lastValid?.ago} ago)`}
                  </span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 flex-1">
              {/* Card 1: Signal Strength */}
              <div
                className={
                  isSignalSnapshot
                    ? "rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/85 dark:bg-[#081020] p-4 flex flex-col justify-between"
                    : metricCardCls
                }
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <Signal className={`size-4 ${isSignalSnapshot ? "text-slate-400" : "text-emerald-500"}`} />
                    Signal
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${isSignalSnapshot ? "opacity-75" : ""} ${statusPillClass(
                      rsrpInfo.tone
                    )}`}
                  >
                    {rsrpInfo.label}
                  </span>
                </div>
                <div className="mt-3">
                  <div
                    className={
                      isSignalSnapshot
                        ? "text-2xl font-black font-mono tabular-nums text-slate-600 dark:text-slate-300"
                        : bigValCls
                    }
                  >
                    {rsrpNum !== null ? `${rsrpNum} dBm` : "-"}
                  </div>
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                    {isSignalSnapshot && lastValid
                      ? `Last recorded (${lastValid.ago} ago)`
                      : rsrpInfo.sub}
                  </div>
                </div>
              </div>

              {/* Card 2: SIM & Provider */}
              <div
                className={
                  isProviderSnapshot
                    ? "rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/85 dark:bg-[#081020] p-4 flex flex-col justify-between"
                    : metricCardCls
                }
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <Smartphone className={`size-4 ${isProviderSnapshot || isOffline ? "text-slate-400" : "text-[#0073ea]"}`} />
                    SIM &amp; Provider
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${pillMutedCls} ${statusPillClass(
                      simTone
                    )}`}
                  >
                    {simPillLabel}
                  </span>
                </div>
                <div className="mt-3">
                  <div
                    className={
                      isProviderSnapshot
                        ? "text-lg font-black text-slate-600 dark:text-slate-300 truncate"
                        : medValCls
                    }
                    title={providerDisp}
                  >
                    {providerDisp}
                  </div>
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate">
                    {isProviderSnapshot
                      ? (lastValid
                          ? `Last active (${lastValid.ago} ago)`
                          : "Last known before lost")
                      : quotaGb != null
                        ? `Quota: ${quotaGb} GB`
                        : isNoQuota
                          ? "Data quota exhausted"
                          : isSimReady
                            ? "SIM card active"
                            : "Check SIM card slot"}
                  </div>
                </div>
              </div>

              {/* Card 3: Modem USB */}
              <div className={metricCardCls}>
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <Usb className={`size-4 ${isOffline ? "text-slate-400" : "text-purple-500"}`} />
                    Modem USB
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${pillMutedCls} ${statusPillClass(
                      isModemConnected ? "ok" : "critical"
                    )}`}
                  >
                    {isModemConnected ? "OK" : "Fault"}
                  </span>
                </div>
                <div className="mt-3">
                  <div className={medValCls}>
                    {isModemConnected ? "Connected" : "Disconnected"}
                  </div>
                  <div
                    className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate"
                    title={modemModelDisp}
                  >
                    {modemModelDisp}
                  </div>
                </div>
              </div>

              {/* Card 4: Internet / Data */}
              <div className={metricCardCls}>
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <Globe className={`size-4 ${isOffline ? "text-slate-400" : "text-teal-500"}`} />
                    Internet / Data
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${pillMutedCls} ${statusPillClass(
                      dataActive ? "ok" : "critical"
                    )}`}
                  >
                    {dataActive ? "Active" : "Down"}
                  </span>
                </div>
                <div className="mt-3">
                  <div className={medValCls}>
                    {dataActive ? "Connected" : "No Internet"}
                  </div>
                  <div
                    className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate"
                    title={`Cellular SIM IP (ppp0): ${cellularIp}`}
                  >
                    {dataActive
                      ? `SIM IP: ${cellularIp}`
                      : snap?.no_internet_reason === "quota_empty" || isNoQuota
                        ? `Quota empty${cellularIp !== "-" ? ` • IP ${cellularIp}` : ""}`
                        : snap?.no_internet_reason === "ppp_down"
                          ? "PPP link down"
                          : snap?.no_internet_reason === "ping_timeout"
                            ? `Ping timeout 100%${cellularIp !== "-" ? ` • IP ${cellularIp}` : ""}`
                            : `SIM IP: ${cellularIp}`}
                  </div>
                </div>
              </div>

              {/* Card 5: Network Latency */}
              <div className={metricCardCls}>
                {(() => {
                  const pingVal =
                    d.network_sim?.ping_ms ?? d.data_traffic?.ping_ms ?? null;
                  const lossVal =
                    d.network_sim?.packet_loss_pct ??
                    d.data_traffic?.packet_loss_pct ??
                    null;
                  const hasPing = typeof pingVal === "number" && pingVal > 0;
                  const latTone: "ok" | "warning" | "critical" | "neutral" = !hasPing
                    ? "neutral"
                    : pingVal <= 100
                      ? "ok"
                      : pingVal <= 250
                        ? "warning"
                        : "critical";
                  const latLabel = !hasPing
                    ? "N/A"
                    : pingVal <= 100
                      ? "Fast"
                      : pingVal <= 250
                        ? "Fair"
                        : "Slow";
                  return (
                    <>
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                          <Activity className={`size-4 ${isOffline ? "text-slate-400" : "text-amber-500"}`} />
                          Ping &amp; Loss
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${pillMutedCls} ${statusPillClass(
                            latTone
                          )}`}
                        >
                          {latLabel}
                        </span>
                      </div>
                      <div className="mt-3">
                        <div className={bigValCls}>
                          {hasPing ? `${Math.round(pingVal)} ms` : "-"}
                        </div>
                        <div className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate">
                          {typeof lossVal === "number"
                            ? `Packet Loss: ${lossVal}%`
                            : "Ping latency"}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Card 6: Network Type / Details */}
              <div className={metricCardCls}>
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <Wifi className={`size-4 ${isOffline ? "text-slate-400" : "text-[#0073ea]"}`} />
                    Network Info
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${pillMutedCls} ${statusPillClass(
                      dataActive ? "ok" : "warning"
                    )}`}
                  >
                    {dataActive ? "Ready" : "Check"}
                  </span>
                </div>
                <div className="mt-3">
                  <div className={medValCls} title={`${netType}${apn ? ` • APN: ${apn}` : ""}`}>
                    {netType}
                  </div>
                  <div
                    className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate"
                    title={iccid && iccid !== "-" ? `ICCID: ${iccid}` : imei && imei !== "-" ? `IMEI: ${imei}` : ""}
                  >
                    {apn
                      ? `APN: ${apn}`
                      : iccid && iccid !== "-"
                        ? `ICCID: ${iccid}`
                        : `Port: ${d.cpu_modem?.port || "/dev/ttyUSB"}`}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: 3-TAB PANEL (SIGNAL HISTORY | EVENTS | SYSTEM LOGS) */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d162c] overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-[#091022] flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setActiveTab("signal")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    activeTab === "signal"
                      ? "bg-[#0073ea] text-white shadow-2xs"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                  }`}
                >
                  <Activity className="size-3.5" />
                  <span>Signal History</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("events")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    activeTab === "events"
                      ? "bg-[#0073ea] text-white shadow-2xs"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                  }`}
                >
                  <Bell className="size-3.5" />
                  <span>Events ({events.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("logs")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    activeTab === "logs"
                      ? "bg-[#0073ea] text-white shadow-2xs"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                  }`}
                >
                  <Terminal className="size-3.5" />
                  <span>System Logs ({recentLogs.length})</span>
                </button>
              </div>

              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 hidden sm:inline">
                {activeTab === "signal"
                  ? "RSRP trend (dBm)"
                  : activeTab === "events"
                    ? "Cellular alert summary"
                    : "SmartBox MQTT logs"}
              </span>
            </div>

            <div className="p-4 h-[335px] overflow-y-auto overflow-x-hidden">
              {activeTab === "signal" ? (
                <div className="h-full flex flex-col">
                  {/* Compact Min / Avg / Max + Real Date Picker row */}
                  <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                    <div className="flex items-center gap-2 text-xs font-mono flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-[#00c875] font-bold">
                        Best: {signalStats.best}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-500/15 text-[#0073ea] dark:text-blue-400 font-bold">
                        Avg: {signalStats.avg}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-[#e2445c] font-bold">
                        Lowest: {signalStats.lowest}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {(() => {
                        const todayIso = new Date(Date.now() + 7 * 3600 * 1000)
                          .toISOString()
                          .slice(0, 10);
                        if (hasDataForSelectedDate && selectedDate !== todayIso) {
                          return (
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-[#fdab3d]">
                              Last data ({selectedDate})
                            </span>
                          );
                        }
                        return null;
                      })()}
                      <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="text-xs font-mono font-semibold px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 outline-none focus:border-[#0073ea] cursor-pointer"
                        title="Select date for hourly Signal History (00:00 - 23:00)"
                      />
                    </div>
                  </div>

                  {!hasDataForSelectedDate ? (
                    <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-center px-4">
                      <div className="size-10 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-2">
                        <Activity className="size-5" />
                      </div>
                      <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        No signal data on {selectedDate}
                      </div>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                        Try selecting another date to view hourly RSRP history.
                      </p>
                    </div>
                  ) : (
                    <div className="flex-1 min-h-[240px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={hourlySignalData}
                          margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#e2e8f0"
                            opacity={0.45}
                          />
                          <XAxis
                            dataKey="time"
                            tick={{ fontSize: 11, fill: "#64748b" }}
                            tickLine={false}
                            interval={1}
                            minTickGap={16}
                          />
                          <YAxis
                            domain={[-125, -45]}
                            tick={{ fontSize: 11, fill: "#64748b" }}
                            tickLine={false}
                            tickFormatter={(v) => `${v}`}
                          />
                          <Tooltip content={<SignalChartTooltip />} />
                          <ReferenceLine
                            y={-85}
                            stroke="#00c875"
                            strokeDasharray="4 4"
                            strokeOpacity={0.6}
                          />
                          <ReferenceLine
                            y={-105}
                            stroke="#e2445c"
                            strokeDasharray="4 4"
                            strokeOpacity={0.6}
                          />
                          <Line
                            type="monotone"
                            dataKey="value"
                            stroke="#0073ea"
                            strokeWidth={2.2}
                            connectNulls={false}
                            dot={{ r: 2.5, fill: "#0073ea" }}
                            activeDot={{ r: 5, fill: "#0073ea" }}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              ) : activeTab === "events" ? (
                events.length === 0 ? (
                  <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-4">
                    <div className="size-10 rounded-full bg-emerald-500/10 text-[#00c875] flex items-center justify-center mb-2">
                      <CheckCircle2 className="size-5" />
                    </div>
                    <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      No recent cellular incidents
                    </div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                      Modem, SIM, and cellular link are operating normally without alerts.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {events.map((ev, idx) => {
                      const isErr = ev.status === "error";
                      const isWarn = ev.status === "warning";
                      const evKey = String(ev.id || idx);
                      const evEvidence = (ev as { evidence?: string }).evidence;
                      const isActiveEvt =
                        Boolean((ev as { is_active?: boolean }).is_active) ||
                        ev.id === "evt-offline-active" ||
                        (idx === 0 && (isOffline || condSeverity === "critical" || condSeverity === "warning"));
                      const isExpanded = isActiveEvt || idx === 0 || expandedEvtKey === evKey;
                      const cardCls = isActiveEvt
                        ? isErr
                          ? "border-rose-200/90 dark:border-rose-500/35 border-l-4 border-l-[#e2445c] bg-rose-50/40 dark:bg-rose-950/15"
                          : "border-amber-200/90 dark:border-amber-500/35 border-l-4 border-l-[#fdab3d] bg-amber-50/40 dark:bg-amber-950/15"
                        : "border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#081020]";
                      return (
                        <div
                          key={evKey}
                          className={`flex items-start gap-2.5 p-3 rounded-xl border ${cardCls}`}
                        >
                          <span
                            className={`size-2 rounded-full mt-1.5 shrink-0 ${
                              isActiveEvt ? "animate-pulse " : ""
                            }${
                              isErr
                                ? "bg-[#e2445c]"
                                : isWarn
                                  ? "bg-[#fdab3d]"
                                  : "bg-[#00c875]"
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs font-bold text-slate-800 dark:text-slate-100 break-words leading-snug">
                                {ev.title}
                              </div>
                              {isActiveEvt ? (
                                <span
                                  className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                    isErr
                                      ? "bg-rose-100/90 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30"
                                      : "bg-amber-100/90 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30"
                                  }`}
                                >
                                  Active
                                </span>
                              ) : (
                                <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-[#00c875] border-emerald-200 dark:border-emerald-500/30">
                                  Resolved
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1 font-mono flex-wrap">
                              <span>
                                {(() => {
                                  const rawEnd = (ev as { end_time?: string | null }).end_time;
                                  if (isActiveEvt) return `${ev.time} – Present`;
                                  if (rawEnd && rawEnd !== "-" && rawEnd.toLowerCase() !== "present" && rawEnd.toLowerCase() !== "ongoing") {
                                    const sameDay =
                                      ev.time &&
                                      ev.time.length >= 10 &&
                                      rawEnd.length >= 16 &&
                                      rawEnd.slice(0, 10) === ev.time.slice(0, 10);
                                    return `${ev.time} – ${sameDay ? rawEnd.slice(11) : rawEnd}`;
                                  }
                                  return ev.time;
                                })()}
                              </span>
                              {ev.duration && (
                                <>
                                  <span>•</span>
                                  <span className="font-bold text-slate-800 dark:text-slate-100">
                                    {ev.duration}
                                  </span>
                                </>
                              )}
                              {evEvidence && !isActiveEvt && idx > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedEvtKey(isExpanded ? null : evKey)
                                  }
                                  className="ml-auto text-[11px] font-sans font-semibold text-[#0073ea] dark:text-blue-400 hover:underline cursor-pointer"
                                >
                                  {isExpanded ? "▾ Hide evidence" : "▸ Evidence"}
                                </button>
                              )}
                            </div>
                            {evEvidence && isExpanded && (
                              <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-white/90 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700/70 text-[11px] font-mono text-slate-600 dark:text-slate-300 break-words leading-relaxed">
                                <span className="font-sans font-bold text-slate-500 dark:text-slate-400 mr-1.5">
                                  Evidence:
                                </span>
                                {evEvidence}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : recentLogs.length === 0 ? (
                <div className="h-full min-h-[220px] flex items-center justify-center text-xs font-medium text-slate-400 italic">
                  No recent system logs reported by device.
                </div>
              ) : (
                <div className="space-y-1.5 font-mono text-xs leading-relaxed">
                  {recentLogs.map((log, idx) => {
                    const msg = log.message || "";
                    const isErr =
                      msg.includes("[ERR") ||
                      msg.includes("[CRIT") ||
                      msg.includes("FAIL");
                    const isWarn =
                      !isErr &&
                      (msg.includes("[WARN") || msg.includes("[ALERT"));
                    const isOk = !isErr && !isWarn && msg.includes("[MQTT OK]");
                    return (
                      <div
                        key={idx}
                        className={`px-3 py-2 rounded-lg border whitespace-normal break-words ${
                          isErr
                            ? "bg-rose-50/70 dark:bg-rose-950/25 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200"
                            : isWarn
                              ? "bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200"
                              : isOk
                                ? "bg-slate-50 dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                                : "bg-white dark:bg-[#081020] border-slate-100 dark:border-slate-800/80 text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        {msg}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
