"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useDVRGatewayDetail, useRebootDVRGateway } from "@/store/api/monitoring";
import { DeviceTypeBadge } from "@/components/ui";
import {
  Video,
  VideoOff,
  HardDrive,
  Server,
  CircleDot,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Radio,
  Terminal,
  Bell,
  Camera,
  ExternalLink,
  X,
  RotateCw,
  Loader2,
} from "lucide-react";

interface DVRDeviceDetailCardProps {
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
  if (lbl.includes("agent")) {
    return { banner, iconBox, titleColor, icon: Radio };
  }
  if (lbl.includes("camera") || lbl.includes("recording") || lbl.includes("dvr")) {
    return { banner, iconBox, titleColor, icon: VideoOff };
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

export const DVRDeviceDetailCard: React.FC<DVRDeviceDetailCardProps> = ({
  gatewayId,
  onClose,
  onStatusSync,
}) => {
  const { data: d, isLoading } = useDVRGatewayDetail(gatewayId);
  const rebootMutation = useRebootDVRGateway();
  const [activeTab, setActiveTab] = useState<"cameras" | "events" | "logs">(
    "cameras"
  );
  const [expandedEvtKey, setExpandedEvtKey] = useState<string | null>(null);
  const [showRebootModal, setShowRebootModal] = useState(false);
  const [rebootFeedback, setRebootFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const isOnline = d?.status === "Online" && !d?.is_offline;
  const isOffline = d ? !isOnline : false;
  const canRebootDvr = Boolean(d && d.has_dvr !== false);

  useEffect(() => {
    setRebootFeedback(null);
    setShowRebootModal(false);
  }, [gatewayId]);

  const handleConfirmReboot = async () => {
    if (!d) return;
    setRebootFeedback(null);
    try {
      const res = await rebootMutation.mutateAsync(d.id);
      setShowRebootModal(false);
      setRebootFeedback({
        type: "success",
        message:
          res?.message ||
          res?.data?.message ||
          `Reboot command (REBOOT_NVR) dispatched to ${d.id}.`,
      });
    } catch (err: any) {
      setShowRebootModal(false);
      setRebootFeedback({
        type: "error",
        message: err?.message || "Failed to dispatch DVR reboot command.",
      });
    }
  };

  // Keep parent DVR table row synced if detail snapshot is fresher than last table poll
  useEffect(() => {
    if (!d || !onStatusSync) return;
    onStatusSync(gatewayId, d.condition_label ?? undefined, d.status);
  }, [gatewayId, d?.condition_label, d?.status, d?.last_update]);

  // Smart default tab: Cameras grid when Online, Events when Offline
  useEffect(() => {
    if (!d) return;
    setActiveTab(isOffline ? "events" : "cameras");
  }, [gatewayId, isOffline, Boolean(d)]);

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

  const condLabel =
    d.condition_label || (isOffline ? "Last DVR Normal" : "Recording Active");
  const condDesc =
    d.condition_desc ||
    (isOffline
      ? "Device stopped sending DVR telemetry."
      : "DVR, cameras, and recording are operating normally.");
  const condSeverity = d.condition_severity || (isOffline ? "neutral" : "ok");
  const visual = getConditionVisual(condLabel, condSeverity);
  const CondIcon = visual.icon;

  const isDvrInstalled = d.has_dvr !== false && d.dvr_model !== "Not Installed";
  const dvrConnected =
    isDvrInstalled && d.cpu_dvr?.status === "Connected";
  const isDvrDisconnected = isOnline && isDvrInstalled && !dvrConnected;
  const isDvrMuted = isOffline || isDvrDisconnected;
  const hasLastKnownDvr = Boolean(d.is_last_known || d.last_connected_at);
  const camTotal = d.camera_status?.total ?? d.cameras?.length ?? 0;
  const camOnline = d.camera_status?.online ?? 0;
  const camOffline = Math.max(0, camTotal - camOnline);
  const camTone: "ok" | "warning" | "critical" | "neutral" = !isDvrInstalled || isDvrMuted
    ? "neutral"
    : camTotal === 0
      ? "neutral"
      : camOnline === camTotal
        ? "ok"
        : camOnline === 0
          ? "critical"
          : "warning";

  const recStatus = d.recording_storage?.status || "Not Recording";
  const isRecActive =
    (dvrConnected || hasLastKnownDvr) &&
    recStatus.toLowerCase().includes("recording") &&
    !recStatus.toLowerCase().includes("not") &&
    !recStatus.includes("0/");
  const recTone: "ok" | "warning" | "critical" | "neutral" = !isDvrInstalled || isDvrMuted
    ? "neutral"
    : isRecActive
      ? "ok"
      : "critical";

  const hddPct =
    typeof d.recording_storage?.percent === "number"
      ? Math.round(d.recording_storage.percent)
      : null;
  const hddUsedTb = d.recording_storage?.used_tb;
  const hddTotalTb = d.recording_storage?.total_tb;
  const hddHealthLabel = d.dvr_health?.hdd_status || d.dvr_health?.status || "Normal";
  const hddHealthLow = hddHealthLabel.toLowerCase();
  const hasHddFault =
    hddHealthLow.includes("error") ||
    hddHealthLow.includes("fail") ||
    hddHealthLow.includes("abnormal") ||
    hddHealthLow.includes("no disk") ||
    hddHealthLow.includes("no storage") ||
    hddHealthLow.includes("unformatted");
  // NVR 24/7 loop overwrite normally sits at 95-100%; only flag critical on real HDD fault
  const hddTone: "ok" | "warning" | "critical" | "neutral" = !isDvrInstalled || isDvrMuted
    ? "neutral"
    : hasHddFault
      ? "critical"
      : "ok";

  const cameras = d.cameras || [];
  const evidenceBadges = d.evidence_badges || [];
  const recentLogs = d.recent_logs || [];
  const events = d.events || [];

  const metricCardCls = isOffline
    ? "rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/85 dark:bg-[#081020] p-4 flex flex-col justify-between"
    : "rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d162c] p-4 shadow-2xs flex flex-col justify-between";
  const dvrSubCardCls = isDvrMuted
    ? "rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/85 dark:bg-[#081020] p-4 flex flex-col justify-between"
    : "rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d162c] p-4 shadow-2xs flex flex-col justify-between";
  const fullCardCls = isDvrMuted
    ? "col-span-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/85 dark:bg-[#081020] p-4"
    : "col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d162c] p-4 shadow-2xs";
  const bigValCls = isDvrMuted
    ? "text-2xl font-black font-mono tabular-nums text-slate-500 dark:text-slate-400"
    : "text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white";
  const medValCls = isOffline
    ? "text-lg font-black text-slate-600 dark:text-slate-300 truncate"
    : "text-lg font-black text-slate-900 dark:text-white truncate";
  const dvrMutedValCls = isDvrMuted
    ? "text-lg font-black text-slate-500 dark:text-slate-400 truncate"
    : "text-lg font-black text-slate-900 dark:text-white truncate";
  const pillMutedCls = isDvrMuted ? "opacity-75" : "";

  return (
    <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden font-sans">
      {/* 1. CLEAN 1-LINE HEADER */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#070d1c]">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${
              isOnline
                ? "bg-emerald-500/15 text-emerald-600 dark:text-[#00c875]"
                : "bg-rose-500/15 text-rose-600 dark:text-[#e2445c]"
            }`}
          >
            <Video className="size-5" />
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
                    : "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-[#e2445c] border-rose-200 dark:border-rose-500/30"
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${
                    isOnline ? "bg-[#00c875] animate-pulse" : "bg-[#e2445c]"
                  }`}
                />
                {isOnline ? "Online" : "Offline"}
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
              {d.ip_address && d.ip_address !== "-" && (
                <>
                  <span>•</span>
                  <span>DVR IP: {d.ip_address}</span>
                </>
              )}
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
          <button
            type="button"
            onClick={() => setShowRebootModal(true)}
            disabled={!canRebootDvr || rebootMutation.isPending}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-rose-300 dark:border-rose-500/40 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 text-rose-600 dark:text-[#e2445c] disabled:opacity-45 disabled:cursor-not-allowed active:scale-95 transition-all cursor-pointer"
            title={
              d.has_dvr === false
                ? "No DVR installed on this device"
                : "Send remote REBOOT_NVR command via MQTT"
            }
          >
            {rebootMutation.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <RotateCw className="size-3.5" />
            )}
            <span>{rebootMutation.isPending ? "Rebooting..." : "Reboot DVR"}</span>
          </button>
          <Link
            href={`/reports/dvr?search=${encodeURIComponent(d.id)}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0073ea] hover:bg-blue-600 active:scale-95 text-white shadow-xs transition-all"
            title="View full DVR & Recording SLA report"
          >
            <span>DVR Report</span>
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
        {rebootFeedback && (
          <div
            className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-xs font-semibold ${
              rebootFeedback.type === "success"
                ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-[#00c875]"
                : "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-[#e2445c]"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {rebootFeedback.type === "success" ? (
                <CheckCircle2 className="size-4 shrink-0" />
              ) : (
                <AlertTriangle className="size-4 shrink-0" />
              )}
              <span className="truncate">{rebootFeedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setRebootFeedback(null)}
              className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
              title="Dismiss"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}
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
                  {isOffline
                    ? "Last DVR Condition Before Offline"
                    : "DVR & Recording Summary"}
                </div>
                <div
                  className={`text-base font-extrabold mt-0.5 ${visual.titleColor}`}
                >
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

        {/* 3. CLEAN 2-COLUMN SPLIT: LEFT = DVR CARDS | RIGHT = CAMERA GRID, EVENTS & LOGS */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* LEFT: 2x2 + 1 FULL-WIDTH CARDS */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 px-0.5 flex-wrap">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {isOffline || isDvrDisconnected ? "Last Recorded DVR" : "DVR & Storage Status"}
              </h3>
              {isOffline && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-md border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300">
                  <Clock className="size-3" />
                  <span>
                    Snapshot • {d.last_seen_wib || d.last_update || "-"}
                  </span>
                </span>
              )}
              {isDvrDisconnected && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-md border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300">
                  <Clock className="size-3" />
                  <span>
                    {d.last_connected_at
                      ? `Last Connected • ${d.last_connected_at}`
                      : "DVR Disconnected • Last Known"}
                  </span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 flex-1">
              {/* Card 1: DVR Link */}
              <div className={metricCardCls}>
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <Server
                      className={`size-4 ${
                        isOffline
                          ? "text-slate-400"
                          : dvrConnected
                            ? "text-emerald-500"
                            : "text-rose-500"
                      }`}
                    />
                    DVR Connection
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${pillMutedCls} ${statusPillClass(
                      !isDvrInstalled
                        ? "neutral"
                        : dvrConnected
                          ? "ok"
                          : "critical"
                    )}`}
                  >
                    {!isDvrInstalled ? "N/A" : dvrConnected ? "OK" : "Down"}
                  </span>
                </div>
                <div className="mt-3">
                  <div className={medValCls}>
                    {!isDvrInstalled
                      ? "Not Installed"
                      : dvrConnected
                        ? "Connected"
                        : "Disconnected"}
                  </div>
                  <div className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate">
                    {d.ip_address && d.ip_address !== "-"
                      ? `LAN ${d.ip_address}`
                      : d.cpu_dvr?.port || "Port 80 (ISAPI)"}
                  </div>
                </div>
              </div>

              {/* Card 2: Cameras */}
              <div className={dvrSubCardCls}>
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <Camera
                      className={`size-4 ${
                        isDvrMuted ? "text-slate-400" : "text-[#0073ea]"
                      }`}
                    />
                    Cameras
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${pillMutedCls} ${statusPillClass(
                      camTone
                    )}`}
                  >
                    {isDvrDisconnected
                      ? hasLastKnownDvr
                        ? "Last Known"
                        : "Unreachable"
                      : camTotal === 0
                        ? "None"
                        : camOffline === 0
                          ? "All Up"
                          : `${camOffline} Down`}
                  </span>
                </div>
                <div className="mt-3">
                  <div className={bigValCls}>
                    {camTotal > 0 ? `${camOnline} / ${camTotal}` : "-"}
                  </div>
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                    {isDvrDisconnected
                      ? hasLastKnownDvr
                        ? `${camOnline} online • Last known before disconnect`
                        : "Last known unavailable (never connected)"
                      : camTotal > 0
                        ? `${camOnline} online • ${camOffline} offline`
                        : "No camera channels"}
                  </div>
                </div>
              </div>

              {/* Card 3: Recording */}
              <div className={dvrSubCardCls}>
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <CircleDot
                      className={`size-4 ${
                        isDvrMuted
                          ? "text-slate-400"
                          : isRecActive
                            ? "text-emerald-500"
                            : "text-rose-500"
                      }`}
                    />
                    Recording
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${pillMutedCls} ${statusPillClass(
                      recTone
                    )}`}
                  >
                    {!isDvrInstalled
                      ? "N/A"
                      : isDvrDisconnected
                        ? hasLastKnownDvr
                          ? "Last Known"
                          : "Unreachable"
                        : isRecActive
                          ? "Active"
                          : "Stopped"}
                  </span>
                </div>
                <div className="mt-3">
                  <div className={dvrMutedValCls} title={recStatus}>
                    {isDvrInstalled ? recStatus : "N/A"}
                  </div>
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                    {!isDvrInstalled
                      ? "No DVR installed"
                      : isDvrDisconnected
                        ? hasLastKnownDvr
                          ? "Last known before DVR disconnected"
                          : "DVR unreachable via LAN"
                        : isRecActive
                          ? "Continuous 24/7 recording"
                          : "Recording not active"}
                  </div>
                </div>
              </div>

              {/* Card 4: HDD Storage */}
              <div className={dvrSubCardCls}>
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <HardDrive
                      className={`size-4 ${
                        isDvrMuted ? "text-slate-400" : "text-purple-500"
                      }`}
                    />
                    HDD Storage
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${pillMutedCls} ${statusPillClass(
                      hddTone
                    )}`}
                  >
                    {isDvrDisconnected
                      ? hasLastKnownDvr
                        ? "Last Known"
                        : "Unreachable"
                      : hddHealthLabel}
                  </span>
                </div>
                <div className="mt-3">
                  <div className={bigValCls}>
                    {hddPct !== null ? `${hddPct}%` : "-"}
                  </div>
                  <div className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 mt-1">
                    {typeof hddUsedTb === "number" &&
                    typeof hddTotalTb === "number" &&
                    hddTotalTb > 0
                      ? `${hddUsedTb.toFixed(1)} / ${hddTotalTb.toFixed(1)} TB used${isDvrDisconnected ? " • Last known" : ""}`
                      : isDvrDisconnected
                        ? "Last known unavailable"
                        : `Bad sectors: ${d.dvr_health?.bad_sector ?? 0}`}
                  </div>
                </div>
              </div>

              {/* Card 5 (Full Width): NVR Hardware Info */}
              <div className={fullCardCls}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`size-9 rounded-lg flex items-center justify-center shrink-0 ${
                        isOffline
                          ? "bg-slate-200/70 dark:bg-slate-800 text-slate-500"
                          : "bg-blue-500/10 text-[#0073ea]"
                      }`}
                    >
                      <Video className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-extrabold font-mono truncate ${
                          isOffline
                            ? "text-slate-600 dark:text-slate-300"
                            : "text-slate-900 dark:text-white"
                        }`}
                      >
                        <span className="font-sans font-semibold text-xs text-slate-500 dark:text-slate-400 mr-1.5">
                          Type/Model :
                        </span>
                        {d.dvr_model || "DVR Surveillance"}
                      </div>
                      <div
                        className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5"
                        title={
                          !isDvrInstalled
                            ? "No DVR hardware installed"
                            : `HDD: ${hddHealthLabel} • Temp: ${d.dvr_health?.temperature || "-"} • Bad Sectors: ${d.dvr_health?.bad_sector ?? 0}`
                        }
                      >
                        {!isDvrInstalled
                          ? "No DVR hardware installed"
                          : `HDD: ${hddHealthLabel} • Temp: ${d.dvr_health?.temperature || "-"} • Bad Sectors: ${d.dvr_health?.bad_sector ?? 0}`}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-md shrink-0 ${pillMutedCls} ${statusPillClass(
                      dvrConnected ? "ok" : "warning"
                    )}`}
                  >
                    {dvrConnected ? "Online" : "Check DVR"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: 3-TAB PANEL (CAMERA CHANNELS GRID | EVENTS | SYSTEM LOGS) */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d162c] overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-[#091022] flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setActiveTab("cameras")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    activeTab === "cameras"
                      ? "bg-[#0073ea] text-white shadow-2xs"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                  }`}
                >
                  <Camera className="size-3.5" />
                  <span>Cameras ({cameras.length})</span>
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
                {activeTab === "cameras"
                  ? isDvrMuted
                    ? "Last known per-channel status"
                    : "Per-channel live status"
                  : activeTab === "events"
                    ? "Today's DVR & camera alerts"
                    : "SmartBox MQTT logs"}
              </span>
            </div>

            <div className="p-4 h-[335px] overflow-y-auto overflow-x-hidden">
              {activeTab === "cameras" ? (
                cameras.length === 0 ? (
                  <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-4">
                    <div className="size-10 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-2">
                      <Camera className="size-5" />
                    </div>
                    <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      No camera channels reported
                    </div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                      DVR is either not installed or unreachable from this device.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {isDvrDisconnected && (
                      <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        <Clock className="size-3.5 shrink-0" />
                        <span>
                          {d.last_connected_at
                            ? `Showing last known camera status before DVR disconnected (${d.last_connected_at}).`
                            : "DVR is currently disconnected via LAN — live camera status cannot be verified."}
                        </span>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {cameras.map((cam, idx) => {
                      const stLow = (cam.status || "").toLowerCase();
                      const isCamUp =
                        stLow === "online" || stLow === "ok" || stLow === "active";
                      const isNoVid = stLow.includes("no video") || stLow.includes("signal");
                      const isRec = Boolean(cam.is_recording) && isCamUp;

                      return (
                        <div
                          key={`${cam.channel}-${idx}`}
                          className={`rounded-xl border p-3.5 transition-colors ${
                            isDvrMuted
                              ? "border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/80 dark:bg-[#081020]"
                              : isCamUp
                                ? "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#081020]"
                                : "border-rose-200 dark:border-rose-500/30 bg-rose-50/40 dark:bg-rose-950/15"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                                  CH {cam.channel}
                                </span>
                                <span
                                  className="text-xs font-bold text-slate-900 dark:text-white truncate"
                                  title={cam.name}
                                >
                                  {cam.name || `Camera ${cam.channel}`}
                                </span>
                              </div>
                            </div>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${pillMutedCls} ${statusPillClass(
                                isDvrMuted
                                  ? "neutral"
                                  : isCamUp
                                    ? "ok"
                                    : isNoVid
                                      ? "warning"
                                      : "critical"
                              )}`}
                            >
                              {isCamUp
                                ? "Online"
                                : isNoVid
                                  ? "No Video"
                                  : "Offline"}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
                            <span
                              className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${
                                isDvrMuted
                                  ? "text-slate-400"
                                  : isRec
                                    ? "text-emerald-600 dark:text-[#00c875]"
                                    : "text-rose-600 dark:text-[#e2445c]"
                              }`}
                            >
                              <span
                                className={`size-1.5 rounded-full ${
                                  isDvrMuted
                                    ? "bg-slate-400"
                                    : isRec
                                      ? "bg-[#00c875] animate-pulse"
                                      : "bg-[#e2445c]"
                                }`}
                              />
                              {isRec ? "Recording" : "Not Recording"}
                            </span>

                            <span className="text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400 truncate">
                              {[
                                cam.resolution && cam.resolution !== "-"
                                  ? cam.resolution
                                  : null,
                                cam.fps && cam.fps > 0 ? `${cam.fps} fps` : null,
                              ]
                                .filter(Boolean)
                                .join(" • ") || "-"}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                    </div>
                  </div>
                )
              ) : activeTab === "events" ? (
                events.length === 0 ? (
                  <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-4">
                    <div
                      className={`size-10 rounded-full flex items-center justify-center mb-2 ${
                        isOffline
                          ? "bg-slate-100 dark:bg-slate-800 text-slate-400"
                          : "bg-emerald-500/10 text-[#00c875]"
                      }`}
                    >
                      {isOffline ? (
                        <Clock className="size-5" />
                      ) : (
                        <CheckCircle2 className="size-5" />
                      )}
                    </div>
                    <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      {isOffline
                        ? "No DVR events recorded today"
                        : "No DVR or camera incidents today"}
                    </div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                      {isOffline
                        ? "Device is currently offline — live DVR events cannot be collected until telemetry resumes."
                        : "DVR link, cameras, and recording have operated normally today without alerts."}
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
                        (idx === 0 && (condSeverity === "critical" || condSeverity === "warning"));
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
                    const isOk =
                      !isErr && !isWarn && msg.includes("[MQTT OK]");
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

      {/* Confirm DVR Reboot Modal */}
      {showRebootModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => !rebootMutation.isPending && setShowRebootModal(false)}
        >
          <div
            className="bg-white dark:bg-[#0c1527] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="size-8 rounded-lg bg-rose-500/15 text-rose-600 dark:text-[#e2445c] flex items-center justify-center">
                  <RotateCw className="size-4" />
                </div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Reboot DVR?
                </h3>
              </div>
              <button
                type="button"
                disabled={rebootMutation.isPending}
                onClick={() => setShowRebootModal(false)}
                className="size-7 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-slate-600 dark:text-slate-300">
              <p>
                Are you sure you want to reboot the DVR at{" "}
                <span className="font-bold text-slate-900 dark:text-white">{d.location}</span>?
              </p>
              {d.ip_address && d.ip_address !== "-" && (
                <div className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">DVR IP Address</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-100">{d.ip_address}</span>
                </div>
              )}
              <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                <p className="font-semibold text-slate-700 dark:text-slate-300">What will happen:</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  <li>The DVR unit will immediately restart.</li>
                  <li>CCTV recording and camera feeds will pause for ~1–2 minutes.</li>
                  <li>Recording will resume automatically once the DVR is back online.</li>
                </ul>
              </div>
              {isOffline && (
                <p className="text-[11px] font-medium text-amber-700 dark:text-[#fdab3d] bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 rounded-lg px-3 py-2">
                  This device is currently Offline. The reboot will only run if it is still reachable.
                </p>
              )}
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/60 dark:bg-slate-900/40">
              <button
                type="button"
                disabled={rebootMutation.isPending}
                onClick={() => setShowRebootModal(false)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={rebootMutation.isPending}
                onClick={handleConfirmReboot}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#e2445c] hover:bg-rose-600 text-white shadow-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                {rebootMutation.isPending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <RotateCw className="size-3.5" />
                )}
                <span>{rebootMutation.isPending ? "Rebooting..." : "Yes, Reboot DVR"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
