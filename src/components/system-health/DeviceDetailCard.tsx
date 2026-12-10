"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Cpu,
  Thermometer,
  Database,
  HardDrive,
  Zap,
  X,
  Clock,
  CheckCircle2,
  AlertTriangle,
  WifiOff,
  Terminal,
  Flame,
  Radio,
  ZapOff,
  HelpCircle,
  ExternalLink,
  Activity,
  Bell,
} from "lucide-react";
import { useGatewayDetail } from "@/store/api/monitoring";
import { DeviceTypeBadge } from "@/components/ui";

interface DeviceDetailCardProps {
  gatewayId: string | null;
  onClose?: () => void;
}

function getConditionVisual(label: string, severity: string) {
  const lbl = (label || "").toLowerCase();
  if (severity === "ok" || lbl === "healthy") {
    return {
      banner:
        "bg-gradient-to-r from-emerald-50 to-white dark:from-emerald-500/10 dark:to-[#0a1224] border-emerald-200 dark:border-emerald-500/30 border-l-4 border-l-[#00c875]",
      iconBox: "bg-emerald-500/15 text-emerald-600 dark:text-[#00c875]",
      titleColor: "text-emerald-800 dark:text-[#00c875]",
      icon: CheckCircle2,
    };
  }
  if (severity === "neutral" || lbl.includes("normal") || lbl.includes("no data")) {
    return {
      banner:
        "bg-gradient-to-r from-slate-100/90 to-white dark:from-slate-800/70 dark:to-[#0a1224] border-slate-200 dark:border-slate-700 border-l-4 border-l-slate-400",
      iconBox: "bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-200",
      titleColor: "text-slate-800 dark:text-slate-100",
      icon: lbl.includes("no data") ? HelpCircle : WifiOff,
    };
  }
  if (lbl.includes("agent")) {
    return {
      banner:
        "bg-gradient-to-r from-sky-50 to-white dark:from-sky-500/10 dark:to-[#0a1224] border-sky-200 dark:border-sky-500/30 border-l-4 border-l-[#0073ea]",
      iconBox: "bg-sky-500/15 text-[#0073ea] dark:text-sky-400",
      titleColor: "text-[#0073ea] dark:text-sky-400",
      icon: Terminal,
    };
  }
  const isCrit = severity === "critical";
  const banner = isCrit
    ? "bg-gradient-to-r from-rose-50 to-white dark:from-rose-500/10 dark:to-[#0a1224] border-rose-200 dark:border-rose-500/30 border-l-4 border-l-[#e2445c]"
    : "bg-gradient-to-r from-amber-50 to-white dark:from-amber-500/10 dark:to-[#0a1224] border-amber-200 dark:border-amber-500/30 border-l-4 border-l-[#fdab3d]";
  const iconBox = isCrit
    ? "bg-rose-500/15 text-rose-600 dark:text-[#e2445c]"
    : "bg-amber-500/15 text-amber-700 dark:text-[#fdab3d]";
  const titleColor = isCrit
    ? "text-rose-700 dark:text-[#e2445c]"
    : "text-amber-800 dark:text-[#fdab3d]";

  if (lbl.includes("temp")) return { banner, iconBox, titleColor, icon: Flame };
  if (
    lbl.includes("modem") ||
    lbl.includes("sim") ||
    lbl.includes("signal") ||
    lbl.includes("cellular")
  ) {
    return { banner, iconBox, titleColor, icon: Radio };
  }
  if (lbl.includes("power") || lbl.includes("volt") || lbl.includes("battery")) {
    return { banner, iconBox, titleColor, icon: ZapOff };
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

function statusPillClass(tone: "ok" | "warning" | "critical") {
  if (tone === "critical") {
    return "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-[#e2445c]";
  }
  if (tone === "warning") {
    return "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-[#fdab3d]";
  }
  return "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-[#00c875]";
}

export const DeviceDetailCard: React.FC<DeviceDetailCardProps> = ({
  gatewayId,
  onClose,
}) => {
  const { data: d, isLoading } = useGatewayDetail(gatewayId);
  const [activeTab, setActiveTab] = useState<"events" | "logs">("events");
  const [expandedEvtKey, setExpandedEvtKey] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab("events");
  }, [gatewayId]);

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
          <div className="lg:col-span-5 h-56 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
          <div className="lg:col-span-7 h-56 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
        </div>
      </div>
    );
  }

  const isOnline =
    d.status === "Online" || d.status === "Healthy" || d.service_status === "Running";
  const isOffline = !isOnline;

  const condLabel =
    d.condition_label || (isOffline ? "Last Telemetry Normal" : "Healthy");
  const condDesc =
    d.condition_desc ||
    (isOffline
      ? "Device stopped sending telemetry."
      : "All hardware, power, and storage sensors within safe range.");
  const condSeverity = d.condition_severity || (isOffline ? "neutral" : "ok");
  const visual = getConditionVisual(condLabel, condSeverity);
  const CondIcon = visual.icon;

  const snap = d.last_hardware_snapshot;
  const cpuVal =
    typeof snap?.cpu_percent === "number"
      ? snap.cpu_percent
      : typeof d.cpu_percent === "number"
        ? d.cpu_percent
        : null;
  const tempVal = typeof snap?.cpu_temp === "number" ? snap.cpu_temp : null;
  const ramVal =
    typeof snap?.ram_percent === "number"
      ? snap.ram_percent
      : typeof d.ram_percent === "number"
        ? d.ram_percent
        : null;
  const diskVal =
    typeof snap?.disk_percent === "number"
      ? snap.disk_percent
      : typeof d.sd_percent === "number"
        ? d.sd_percent
        : null;
  const storageHealthPct =
    typeof snap?.storage_health_percent === "number"
      ? snap.storage_health_percent
      : typeof d.sd_health?.health_percent === "number"
        ? d.sd_health.health_percent
        : null;
  const storageHealthLabel =
    snap?.storage_health || d.sd_health?.status || "Good";

  const cpuTone: "ok" | "warning" | "critical" =
    cpuVal !== null && cpuVal >= 90
      ? "critical"
      : cpuVal !== null && cpuVal >= 80
        ? "warning"
        : "ok";
  const tempTone: "ok" | "warning" | "critical" =
    tempVal !== null && tempVal >= 85
      ? "critical"
      : tempVal !== null && tempVal >= 75
        ? "warning"
        : "ok";
  const ramTone: "ok" | "warning" | "critical" =
    ramVal !== null && ramVal >= 90
      ? "critical"
      : ramVal !== null && ramVal >= 80
        ? "warning"
        : "ok";
  const storageTone: "ok" | "warning" | "critical" =
    storageHealthLabel === "Critical" || (diskVal !== null && diskVal >= 95)
      ? "critical"
      : storageHealthLabel === "Warning"
        ? "warning"
        : "ok";

  const isWhite =
    String(d.type || "").toLowerCase().includes("putih") ||
    String(d.type || "").toLowerCase().includes("white");
  const powerInfo = (() => {
    const ps = snap?.power_status || d.power_info?.status || "Normal";
    if (isWhite) {
      const bp = snap?.battery_percent ?? d.power_info?.battery_percent;
      if (ps === "Discharging") {
        return {
          value: bp != null ? `On Battery (${bp}%)` : "On Battery",
          sub: "Running on backup battery",
          status: "Battery",
          tone: "critical" as const,
        };
      }
      return {
        value: bp != null ? `AC Power • Battery ${bp}%` : `AC Power (${ps})`,
        sub: "AC power connected",
        status: "Normal",
        tone: "ok" as const,
      };
    }
    if (ps === "Voltage Drop" || d.power_info?.is_drop) {
      return {
        value: "Voltage Drop (< 4.63V)",
        sub: "5V adapter dipped below 4.63V",
        status: "Warning",
        tone: "warning" as const,
      };
    }
    return {
      value: "AC Normal (5V)",
      sub: "5V adapter supply stable",
      status: "Normal",
      tone: "ok" as const,
    };
  })();

  const ramGbText =
    snap?.ram_used_mb != null && snap?.ram_total_mb != null
      ? `${(snap.ram_used_mb / 1024).toFixed(1)} / ${(snap.ram_total_mb / 1024).toFixed(1)} GB`
      : null;

  const sdUsedVal =
    snap?.sd_used_gb != null && snap.sd_used_gb !== "-"
      ? snap.sd_used_gb
      : d.sd_used_gb != null && d.sd_used_gb !== "-"
        ? d.sd_used_gb
        : null;
  const sdTotalVal =
    snap?.sd_total_gb != null && snap.sd_total_gb !== "-"
      ? snap.sd_total_gb
      : d.sd_total_gb != null && d.sd_total_gb !== "-"
        ? d.sd_total_gb
        : null;
  const sdGbText =
    sdUsedVal != null && sdTotalVal != null ? `${sdUsedVal} / ${sdTotalVal} GB` : null;

  const metricCardCls = isOffline
    ? "rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/85 dark:bg-[#081020] p-4 flex flex-col justify-between"
    : "rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d162c] p-4 shadow-2xs flex flex-col justify-between";
  const powerCardCls = isOffline
    ? "col-span-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/85 dark:bg-[#081020] p-4"
    : "col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d162c] p-4 shadow-2xs";
  const metricValCls = isOffline
    ? "text-2xl font-black font-mono tabular-nums text-slate-600 dark:text-slate-300"
    : "text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white";
  const pillMutedCls = isOffline ? "opacity-75" : "";

  const evidenceBadges = d.evidence_badges || [];
  const recentLogs = d.recent_logs || [];
  const events = d.events || [];
  const isAgentDown = isOffline && condLabel === "Agent Down (Host Alive)";

  return (
    <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden font-sans">
      {/* 1. CLEAN HEADER */}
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
            <Activity className="size-5" />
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
            href={`/reports/health?search=${encodeURIComponent(d.id)}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0073ea] hover:bg-blue-600 active:scale-95 text-white shadow-xs transition-all"
            title="View full uptime & downtime history in Report System Health"
          >
            <span>Uptime &amp; Downtime</span>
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
                      ? "Last Condition Before Offline"
                      : "Status Summary"}
                </div>
                <div className={`text-base font-extrabold mt-0.5 ${visual.titleColor}`}>
                  {condLabel}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {condDesc}
                </p>
              </div>
            </div>

            {(evidenceBadges.length > 0 || condLabel === "Connection Lost") && (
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
                {condLabel === "Connection Lost" && (
                  <Link
                    href={`/cellular?search=${encodeURIComponent(d.id)}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-2xs transition-colors"
                    title="Open Cellular monitoring for this device"
                  >
                    <span>Check Cellular</span>
                    <ExternalLink className="size-3" />
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 3. CLEAN 2-COLUMN SPLIT: LEFT = HARDWARE CARDS | RIGHT = EVENTS & SCROLLABLE LOGS */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* LEFT: 2x2 + 1 FULL-WIDTH CLEAN CARDS (NO BARS, CRISP TYPOGRAPHY) */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {isOffline ? "Last Recorded Hardware" : "Hardware Status"}
              </h3>
              {isOffline && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-md border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300">
                  <Clock className="size-3" />
                  <span>Snapshot • {d.last_seen_wib || d.last_update || "-"}</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 flex-1">
              {/* Card 1: CPU Load */}
              <div className={metricCardCls}>
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <Cpu className={`size-4 ${isOffline ? "text-slate-400" : "text-emerald-500"}`} />
                    CPU Load
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${pillMutedCls} ${statusPillClass(
                      cpuTone
                    )}`}
                  >
                    {cpuTone === "critical" ? "High" : cpuTone === "warning" ? "Busy" : "Normal"}
                  </span>
                </div>
                <div className="mt-3">
                  <div className={metricValCls}>
                    {cpuVal !== null ? `${cpuVal}%` : "-"}
                  </div>
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                    {cpuTone === "critical"
                      ? "High load (≥ 90%)"
                      : cpuTone === "warning"
                        ? "Moderate load (80–89%)"
                        : "Normal load (< 80%)"}
                  </div>
                </div>
              </div>

              {/* Card 2: Temperature */}
              <div className={metricCardCls}>
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <Thermometer className={`size-4 ${isOffline ? "text-slate-400" : "text-orange-500"}`} />
                    Temperature
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${pillMutedCls} ${statusPillClass(
                      tempTone
                    )}`}
                  >
                    {tempTone === "critical" ? "Overheat" : tempTone === "warning" ? "Warm" : "Normal"}
                  </span>
                </div>
                <div className="mt-3">
                  <div className={metricValCls}>
                    {tempVal !== null ? `${tempVal.toFixed(1)}°C` : "-"}
                  </div>
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                    {tempTone === "critical"
                      ? "Critical (≥ 85°C)"
                      : tempTone === "warning"
                        ? "Elevated (75–84°C)"
                        : "Safe range (< 75°C)"}
                  </div>
                </div>
              </div>

              {/* Card 3: Memory (RAM) */}
              <div className={metricCardCls}>
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <Database className={`size-4 ${isOffline ? "text-slate-400" : "text-[#0073ea]"}`} />
                    Memory
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${pillMutedCls} ${statusPillClass(
                      ramTone
                    )}`}
                  >
                    {ramTone === "critical" ? "High" : ramTone === "warning" ? "Busy" : "Normal"}
                  </span>
                </div>
                <div className="mt-3">
                  <div className={metricValCls}>
                    {ramVal !== null ? `${ramVal}%` : "-"}
                  </div>
                  <div className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 mt-1">
                    {ramGbText ? `${ramGbText} used` : "Memory stable"}
                  </div>
                </div>
              </div>

              {/* Card 4: Storage */}
              <div className={metricCardCls}>
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <HardDrive className={`size-4 ${isOffline ? "text-slate-400" : "text-purple-500"}`} />
                    Storage
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${pillMutedCls} ${statusPillClass(
                      storageTone
                    )}`}
                  >
                    Health {storageHealthPct !== null ? `${Math.round(storageHealthPct)}%` : storageHealthLabel}
                  </span>
                </div>
                <div className="mt-3">
                  <div className={metricValCls}>
                    {diskVal !== null ? `${diskVal}%` : "-"}
                  </div>
                  <div className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 mt-1">
                    {sdGbText ? `${sdGbText} used` : "Storage usage"}
                  </div>
                </div>
              </div>

              {/* Card 5 (Full Width): Power */}
              <div className={powerCardCls}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`size-9 rounded-lg flex items-center justify-center shrink-0 ${
                        isOffline
                          ? "bg-slate-200/70 dark:bg-slate-800 text-slate-500"
                          : "bg-amber-500/10 text-amber-500"
                      }`}
                    >
                      <Zap className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-extrabold font-mono truncate ${
                          isOffline
                            ? "text-slate-600 dark:text-slate-300"
                            : "text-slate-900 dark:text-white"
                        }`}
                      >
                        {powerInfo.value}
                      </div>
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {powerInfo.sub}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-md shrink-0 ${pillMutedCls} ${statusPillClass(
                      powerInfo.tone
                    )}`}
                  >
                    {powerInfo.status}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: 2-TAB PANEL (EVENTS FOR EVERYONE | SCROLLABLE SYSTEM LOGS FOR ENGINEERS) */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d162c] overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-[#091022]">
              <div className="flex items-center gap-1.5">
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
                {activeTab === "events"
                  ? "Alert summary"
                  : "SmartBox MQTT logs"}
              </span>
            </div>

            <div className="p-4 h-[330px] overflow-y-auto overflow-x-hidden">
              {activeTab === "events" ? (
                events.length === 0 ? (
                  <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center px-4">
                    <div className="size-10 rounded-full bg-emerald-500/10 text-[#00c875] flex items-center justify-center mb-2">
                      <CheckCircle2 className="size-5" />
                    </div>
                    <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      No recent hardware incidents
                    </div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                      Device is operating normally without system alerts.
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
                <div className="h-full min-h-[200px] flex items-center justify-center text-xs font-medium text-slate-500 italic">
                  No raw logs recorded in the latest telemetry payload.
                </div>
              ) : (
                <div className="space-y-1.5 font-mono text-xs">
                  {recentLogs.map((lg, idx) => {
                    const msg = lg.message || "";
                    const isFatal = msg.includes("[FATAL]") || msg.includes("[ERR");
                    const isWarn = msg.includes("[WARN") || msg.includes("[ALERT]");
                    const rowCls = isFatal
                      ? "bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200"
                      : isWarn
                        ? "bg-amber-50/70 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-500/25 text-amber-900 dark:text-amber-200"
                        : "bg-slate-50/70 dark:bg-[#081020] border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200";
                    return (
                      <div
                        key={idx}
                        className={`flex items-start gap-2 px-3 py-1.5 rounded-lg border min-w-0 ${rowCls}`}
                      >
                        <span className="flex-1 min-w-0 whitespace-normal break-words leading-relaxed">
                          {msg}
                        </span>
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
