"use client";

import React, { useState, useMemo, useEffect } from "react";
import { MonthSwitcher } from "@/components/reports/MonthSwitcher";
import {
  parseReportDateRangeMonths,
  extractMonthKeyFromDateStr,
  filterAndClipEventsForDay,
} from "@/utils/reportMonthRange";
import {
  Calendar,
  CheckCircle2,
  Award,
  Package,
  Video,
  Wifi,
  AlertTriangle,
  X,
  FileDown,
  Loader2,
  Terminal,
} from "lucide-react";
import {
  useSLAReportGatewayDetail,
  exportSLADetailPdfUrl,
  downloadReportFile,
  useHealthIncidentEvidence,
  useDVRIncidentEvidence,
  useCellularIncidentEvidence,
} from "@/store/api/monitoring";
import { SmartBoxIsometricIllustration } from "@/components/ui/SmartBoxIllustration";
import { parseReportPeriod, MONTH_NAMES } from "@/lib/reportPeriodUtils";

/* ─── Helpers ─────────────────────────────────────────────────────────────── */

const formatMinsToHm = (min?: number | null) => {
  const m = Math.max(0, Math.round(Number(min || 0)));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h > 0 && rem > 0) return `${h}h ${rem}m`;
  if (h > 0) return `${h}h`;
  return `${rem}m`;
};

const getSlaTextColor = (pct: number) => {
  if (pct >= 98.0) return "text-[#00c875]";
  if (pct >= 95.0) return "text-[#fdab3d]";
  return "text-[#e2445c]";
};

const normalizeDeviceText = (text?: string) => {
  if (!text) return "-";
  return text
    .replace(/\bGateway\b/g, "Device")
    .replace(/\bgateway\b/g, "device")
    .replace(/menit/gi, "m")
    .replace(/jam/gi, "h")
    .trim();
};

const formatIncidentTime = (startStr?: string, endStr?: string) => {
  if (!startStr) return { dateStr: "-", timeStr: "-" };
  const sParts = startStr.trim().split(" ");
  const sDate = sParts[0];
  const sTime = sParts[1] ? sParts[1].slice(0, 5) : "";

  let startDateLabel = sDate;
  if (sDate.includes("-")) {
    const [y, m, d] = sDate.split("-");
    const monthName = MONTH_NAMES[parseInt(m, 10) - 1] || m;
    startDateLabel = `${parseInt(d, 10)} ${monthName} ${y}`;
  }

  if (
    !endStr ||
    endStr === "-" ||
    /present|now|ongoing|active|sekarang/i.test(endStr)
  ) {
    return {
      dateStr: startDateLabel,
      timeStr: sTime ? `${sTime} – Ongoing` : "Ongoing",
    };
  }

  const eParts = endStr.trim().split(" ");
  const eTime = eParts[1] ? eParts[1].slice(0, 5) : "";
  return {
    dateStr: startDateLabel,
    timeStr: sTime ? `${sTime} – ${eTime || endStr}` : endStr,
  };
};

type PillarTab = "device" | "dvr" | "network";

const classifyEventPillar = (ev: any): PillarTab => {
  const m = String(ev.metric || "").toLowerCase();
  const c = String(ev.category || "").toLowerCase();
  const t = `${ev.title || ""} ${ev.description || ""}`.toLowerCase();
  if (
    m.includes("dvr") ||
    m.includes("record") ||
    m.includes("cam") ||
    c.includes("dvr") ||
    c.includes("cctv") ||
    t.includes("nvr") ||
    t.includes("recording") ||
    t.includes("camera")
  ) {
    return "dvr";
  }
  if (
    m.includes("cellular") ||
    m.includes("modem") ||
    c.includes("cellular") ||
    c.includes("modem") ||
    t.includes("cellular") ||
    t.includes("modem") ||
    t.includes("sim ") ||
    t.includes("csq")
  ) {
    return "network";
  }
  return "device";
};

/* ─── Executive Incident Evidence Modal (Matching Health, DVR & Cellular) ─── */

function SLAIncidentEvidenceModal({
  gatewayId,
  location,
  pillar,
  event,
  onClose,
}: {
  gatewayId: string;
  location?: string;
  pillar: PillarTab;
  event: any;
  onClose: () => void;
}) {
  const isStillActive =
    (event.status || "").toLowerCase() === "active" ||
    /ongoing|now|present/i.test(event.end_time || "");

  const startTime = event.start_time || null;
  const endTime = isStillActive ? null : event.end_time || null;

  const healthEv = useHealthIncidentEvidence(
    pillar === "device" ? gatewayId : null,
    pillar === "device" ? startTime : null,
    pillar === "device" ? endTime : null,
  );
  const dvrEv = useDVRIncidentEvidence(
    pillar === "dvr" ? gatewayId : null,
    pillar === "dvr" ? startTime : null,
    pillar === "dvr" ? endTime : null,
  );
  const celEv = useCellularIncidentEvidence(
    pillar === "network" ? gatewayId : null,
    pillar === "network" ? startTime || undefined : undefined,
    pillar === "network" ? endTime || undefined : undefined,
  );

  const activeQuery =
    pillar === "device" ? healthEv : pillar === "dvr" ? dvrEv : celEv;
  const evidence: any = activeQuery.data;
  const isLoading = activeQuery.isLoading;

  const rawLogs: any[] = evidence?.system_logs || [];
  const sysLogs = rawLogs.map((item: any) =>
    typeof item === "string"
      ? { line: item, is_error: /error|fail|offline|terputus|not_record|critical/i.test(item) }
      : { line: item?.line || String(item || ""), is_error: Boolean(item?.is_error) },
  );

  const title = normalizeDeviceText(event.title || event.description || "Incident");
  const fallbackSub = normalizeDeviceText(event.description || event.cause || event.category || "");
  const pillarName =
    pillar === "device" ? "Device System" : pillar === "dvr" ? "DVR Surveillance" : "Cellular Network";

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#0c1527] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full max-h-[88vh] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-base text-slate-900 dark:text-white leading-tight">
                {title}
              </h3>
              {isStillActive ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-[#e2445c] animate-pulse shrink-0">
                  Active
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-[#00c875] shrink-0">
                  Resolved
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {event.category || pillarName}
              {location ? ` · ${location}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="size-7 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700">
          {/* 3-Column Time Strip */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800/70">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">
                Start
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 font-mono mt-0.5 block">
                {event.start_time || "-"}
              </span>
            </div>
            <div className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800/70">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">
                End
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 font-mono mt-0.5 block">
                {isStillActive ? "Ongoing" : event.end_time || "-"}
              </span>
            </div>
            <div className="px-3 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
              <span className="text-[10px] uppercase tracking-wider text-amber-600 dark:text-amber-400 font-semibold block">
                Duration
              </span>
              <span className="text-xs font-extrabold text-[#f59e0b] font-mono mt-0.5 block">
                {event.duration || "-"}
              </span>
            </div>
          </div>

          {/* 1-line Real Forensic Evidence */}
          <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#081020] border border-slate-200/80 dark:border-slate-700/70 text-xs font-mono text-slate-700 dark:text-slate-300 break-words leading-relaxed">
            <span className="font-sans font-bold text-slate-500 dark:text-slate-400 mr-1.5">
              Evidence:
            </span>
            {isLoading
              ? "Loading telemetry evidence..."
              : evidence?.evidence_summary || fallbackSub || "No telemetry summary available."}
          </div>

          {/* System Logs */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Terminal className="size-3.5" />
                System Logs
              </span>
              {sysLogs.length > 0 && (
                <span className="text-[10px] font-mono text-slate-400">
                  {sysLogs.length} {sysLogs.length === 1 ? "line" : "lines"}
                </span>
              )}
            </div>
            <div className="p-3 rounded-xl bg-slate-900 dark:bg-[#070e1d] border border-slate-800 text-[11px] font-mono space-y-1.5 max-h-48 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700">
              {isLoading ? (
                <div className="text-slate-400">Loading device logs...</div>
              ) : sysLogs.length > 0 ? (
                sysLogs.map((item, idx) => (
                  <div
                    key={idx}
                    className={`break-words leading-relaxed ${
                      item.is_error ? "text-rose-400 font-semibold" : "text-slate-300"
                    }`}
                  >
                    {item.line}
                  </div>
                ))
              ) : (
                <div className="text-slate-400 italic">
                  No raw system logs recorded within this incident window.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Main Executive SLA Report Detail Card ───────────────────────────────── */

interface SLAReportDetailCardProps {
  gatewayId: string | null;
  dateRange?: string;
  onClose?: () => void;
}

export function SLAReportDetailCard({
  gatewayId,
  dateRange,
  onClose,
}: SLAReportDetailCardProps) {
  const { data: d, isLoading } = useSLAReportGatewayDetail(gatewayId, dateRange);
  const [activeTab, setActiveTab] = useState<PillarTab>("device");
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any | null>(null);

  const activeDailyBreakdown = useMemo(() => {
    const raw = (d?.daily_breakdown as any[]) || [];
    return raw.filter((r) => Number(r.observation_min || 0) > 0 || Number(r.day || 0) >= 1);
  }, [d?.daily_breakdown]);

  const availableMonths = useMemo(
    () => parseReportDateRangeMonths(dateRange || d?.period, activeDailyBreakdown),
    [dateRange, d?.period, activeDailyBreakdown],
  );
  const [activeMonthIdx, setActiveMonthIdx] = useState(0);
  useEffect(() => {
    setActiveMonthIdx(Math.max(0, availableMonths.length - 1));
    setSelectedDay(null);
  }, [availableMonths]);
  const activeMonth = availableMonths[Math.min(activeMonthIdx, Math.max(0, availableMonths.length - 1))] || availableMonths[0];

  const periodInfo = useMemo(() => {
    const base = parseReportPeriod(d?.period || dateRange);
    return {
      ...base,
      daysInMonth: activeMonth?.daysInMonth ?? base.daysInMonth,
      todayDay: activeMonth?.todayDay ?? -1,
    };
  }, [d?.period, dateRange, activeMonth]);

  const breakdownByDay = useMemo(() => {
    const map = new Map<number, any>();
    for (const r of activeDailyBreakdown) {
      const mKey = extractMonthKeyFromDateStr(r.date);
      if (activeMonth && mKey && mKey !== activeMonth.key) continue;
      map.set(Number(r.day), r);
    }
    return map;
  }, [activeDailyBreakdown, activeMonth]);

  const filteredBreakdown = useMemo(() => {
    const inMonth = activeDailyBreakdown.filter((r) => {
      const mKey = extractMonthKeyFromDateStr(r.date);
      return !activeMonth || !mKey || mKey === activeMonth.key;
    });
    if (selectedDay === null) return inMonth;
    return inMonth.filter((r) => Number(r.day) === selectedDay);
  }, [activeDailyBreakdown, activeMonth, selectedDay]);

  const eventsByPillar = useMemo(() => {
    const all = (d?.trouble_events as any[]) || [];
    const grouped: Record<PillarTab, any[]> = { device: [], dvr: [], network: [] };
    for (const ev of all) {
      grouped[classifyEventPillar(ev)].push(ev);
    }
    return grouped;
  }, [d?.trouble_events]);

  const filteredEvents = useMemo(() => {
    const list = eventsByPillar[activeTab] || [];
    if (selectedDay === null) return list;
    if (activeMonth) {
      return filterAndClipEventsForDay(list, selectedDay, activeMonth);
    }
    return list.filter((ev) => {
      const ds = ev.date_str || (ev.start_time || "").slice(0, 10);
      return ds.endsWith(`-${String(selectedDay).padStart(2, "0")}`);
    });
  }, [eventsByPillar, activeTab, selectedDay, activeMonth]);

  const getRowMetrics = (row: any, tab: PillarTab) => {
    if (tab === "device") {
      const up = Number(row.uptime_min ?? row.cpu_modem_uptime_min ?? 0);
      const dn = Number(row.downtime_min ?? row.cpu_modem_downtime_min ?? 0);
      const sr = Number(Number(row.success_rate ?? row.cpu_modem_success_rate ?? 100).toFixed(1));
      return { up, dn, sr };
    }
    if (tab === "dvr") {
      const up = Number(row.rec_uptime_min ?? row.cpu_dvr_uptime_min ?? 0);
      const dn = Number(row.rec_downtime_min ?? row.cpu_dvr_downtime_min ?? 0);
      const sr = Number(Number(row.rec_success_rate ?? row.cpu_dvr_success_rate ?? 100).toFixed(1));
      return { up, dn, sr };
    }
    const up = Number(row.cellular_uptime_min ?? 0);
    const dn = Number(row.cellular_downtime_min ?? 0);
    const sr = Number(Number(row.cellular_success_rate ?? 100).toFixed(1));
    return { up, dn, sr };
  };

  const handleExportPdf = async () => {
    if (!gatewayId) return;
    try {
      setIsExportingPdf(true);
      const url = exportSLADetailPdfUrl(gatewayId, dateRange);
      const locSlug = (d?.location || gatewayId)
        .replace(/[^\w\s-]/g, "")
        .trim()
        .replace(/\s+/g, "_");
      await downloadReportFile(url, `SLA_Detail_${locSlug}.pdf`);
    } catch (err) {
      console.error("Export SLA detail PDF error:", err);
    } finally {
      setIsExportingPdf(false);
    }
  };

  if (!gatewayId) return null;

  if (isLoading || !d) {
    return (
      <div className="bg-white dark:bg-[#070e1d] rounded-2xl border border-slate-200 dark:border-slate-800/90 shadow-sm p-8 flex items-center justify-center gap-2.5 text-sm text-slate-500">
        <Loader2 className="size-4 animate-spin text-[#0073ea]" />
        Loading SLA detail report...
      </div>
    );
  }

  const isWhite =
    (d.type || "").toLowerCase().includes("putih") ||
    (d.type || "").toLowerCase().includes("white");
  const isOnline = (d.status || "").toLowerCase() === "online";
  const slaPct = Number(d.sla_uptime_pct ?? 0);
  const failPct = Number(d.sla_failure_rate_pct ?? 0);
  const totalIncidents = (d.trouble_events || []).length;
  const effectivePeriodStr = d.period || dateRange || "-";

  const pillarLabel =
    activeTab === "device" ? "Device" : activeTab === "dvr" ? "DVR" : "Cellular";

  return (
    <div className="bg-white dark:bg-[#070e1d] text-slate-800 dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-800/90 shadow-sm p-4 sm:p-5 space-y-4 font-sans">
      {/* 1. Clean Minimal Header */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight truncate">
            {d.location || d.id}
          </h2>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
              isOnline
                ? "bg-[#00c875]/15 text-[#00c875]"
                : "bg-[#e2445c]/15 text-[#e2445c]"
            }`}
          >
            <span
              className={`size-1.5 rounded-full ${
                isOnline ? "bg-[#00c875]" : "bg-[#e2445c]"
              }`}
            />
            {isOnline ? "Online" : "Offline"}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={isExportingPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-500/10 hover:bg-blue-500/20 text-[#0073ea] dark:text-[#00d2ff] border border-blue-500/25 transition-colors cursor-pointer disabled:opacity-60"
          >
            {isExportingPdf ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <FileDown className="size-3.5" />
            )}
            <span>{isExportingPdf ? "Exporting..." : "Export PDF"}</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
              title="Close"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Top Executive Row: Left Device Profile + Right SLA Bento */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Device Profile Card */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/50 dark:bg-[#0b1325] p-4 flex flex-col justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="shrink-0">
              <SmartBoxIsometricIllustration
                isWhite={isWhite}
                className="w-16 h-14"
              />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                {d.location || d.id}
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                {d.id} &middot; {isWhite ? "SmartBox White" : "SmartBox Black"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-3 border-t border-slate-200/70 dark:border-slate-800/70">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Client
              </div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5 truncate">
                {d.customer || "-"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Hardware
              </div>
              <div
                className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5 truncate"
                title={d.hardware_model || "-"}
              >
                {d.hardware_model || "-"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Device Status
              </div>
              <div className="text-xs font-semibold mt-0.5 flex items-center gap-1.5">
                <span
                  className={`size-1.5 rounded-full ${
                    d.smartbox_status === "Online" ? "bg-[#00c875]" : "bg-[#e2445c]"
                  }`}
                />
                <span className={d.smartbox_status === "Online" ? "text-[#00c875]" : "text-[#e2445c]"}>
                  {d.smartbox_status || "Offline"}
                </span>
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                DVR Status
              </div>
              <div className="text-xs font-semibold mt-0.5 flex items-center gap-1.5">
                {!d.dvr_status || d.dvr_status === "-" ? (
                  <span className="text-slate-400 dark:text-slate-500">—</span>
                ) : d.dvr_status === "Not Installed" ? (
                  <span className="text-slate-500 dark:text-slate-400">Not Installed</span>
                ) : (
                  <>
                    <span
                      className={`size-1.5 rounded-full ${
                        d.smartbox_status !== "Online"
                          ? "bg-slate-400 dark:bg-slate-500"
                          : d.dvr_status === "Connected" || d.dvr_status === "Online"
                            ? "bg-[#00c875]"
                            : "bg-[#e2445c]"
                      }`}
                    />
                    <span
                      className={
                        d.smartbox_status !== "Online"
                          ? "text-slate-500 dark:text-slate-400"
                          : d.dvr_status === "Connected" || d.dvr_status === "Online"
                            ? "text-[#00c875]"
                            : "text-[#e2445c]"
                      }
                    >
                      {d.dvr_status}
                    </span>
                  </>
                )}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Cellular Status
              </div>
              <div className="text-xs font-semibold mt-0.5 flex items-center gap-1.5">
                {!d.network_status || d.network_status === "-" ? (
                  <span className="text-slate-400 dark:text-slate-500">—</span>
                ) : (
                  <>
                    <span
                      className={`size-1.5 rounded-full ${
                        d.smartbox_status !== "Online"
                          ? "bg-slate-400 dark:bg-slate-500"
                          : d.network_status === "Connected" || d.network_status === "Online"
                            ? "bg-[#00c875]"
                            : "bg-[#e2445c]"
                      }`}
                    />
                    <span
                      className={
                        d.smartbox_status !== "Online"
                          ? "text-slate-500 dark:text-slate-400"
                          : d.network_status === "Connected" || d.network_status === "Online"
                            ? "text-[#00c875]"
                            : "text-[#e2445c]"
                      }
                    >
                      {d.network_status}
                    </span>
                  </>
                )}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Target SLA
              </div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums mt-0.5">
                98.0%
              </div>
            </div>
          </div>
        </div>

        {/* Right: Row 1 (Overall SLA Hero + Period + Total Incidents) + Row 2 (3 Pillar Cards) */}
        <div className="lg:col-span-8 flex flex-col gap-3">
          {/* Row 1 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Overall SLA Hero */}
            <div className="rounded-xl border border-amber-500/40 bg-amber-50/35 dark:bg-amber-950/20 p-4 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="size-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                    <Award className="size-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Overall SLA
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Combined Device, DVR &amp; Cellular
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div
                    className={`text-2xl font-extrabold tracking-tight tabular-nums leading-none ${getSlaTextColor(slaPct)}`}
                  >
                    {slaPct.toFixed(2)}%
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-1">
                    {slaPct >= 98.0 ? "Achieved" : "Not Achieved"}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5 mt-3.5">
                <div className="rounded-lg bg-white dark:bg-[#070e1d] border border-slate-200/70 dark:border-slate-800 px-3 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    SLA Uptime
                  </div>
                  <div className="text-sm font-bold tabular-nums text-[#00c875] mt-0.5">
                    {slaPct.toFixed(2)}%
                  </div>
                </div>
                <div className="rounded-lg bg-white dark:bg-[#070e1d] border border-slate-200/70 dark:border-slate-800 px-3 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Failure Rate
                  </div>
                  <div
                    className={`text-sm font-bold tabular-nums mt-0.5 ${
                      failPct > 2.0 ? "text-[#e2445c]" : "text-slate-500"
                    }`}
                  >
                    {failPct.toFixed(2)}%
                  </div>
                </div>
              </div>
            </div>

            {/* Period + Total Incidents */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] p-3.5 flex flex-col justify-between">
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <span>Period</span>
                  <Calendar className="size-3.5 text-slate-400" />
                </div>
                <div className="mt-2">
                  <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                    {effectivePeriodStr}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                    {d.period_hours || `${activeDailyBreakdown.length} days`}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] p-3.5 flex flex-col justify-between">
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <span>Total Incidents</span>
                  <AlertTriangle
                    className={`size-3.5 ${totalIncidents > 0 ? "text-amber-500" : "text-[#00c875]"}`}
                  />
                </div>
                <div className="mt-2">
                  <div
                    className={`text-lg font-extrabold tracking-tight tabular-nums leading-tight ${
                      totalIncidents > 0 ? "text-amber-500" : "text-[#00c875]"
                    }`}
                  >
                    {totalIncidents}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    All Subsystems
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Row 2: 3 Clickable Pillar Cards (Device, DVR, Network) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                key: "device" as PillarTab,
                label: "Device",
                icon: Package,
                iconCls: "text-blue-500",
                pct: Number(d.smartbox_uptime_pct ?? 0),
                up: d.smartbox_uptime_duration || "0m",
                down: d.smartbox_offline_duration || "0m",
              },
              {
                key: "dvr" as PillarTab,
                label: "DVR",
                icon: Video,
                iconCls: "text-emerald-500",
                pct: d.dvr_uptime_pct == null ? null : Number(d.dvr_uptime_pct),
                up: d.dvr_uptime_duration || "0m",
                down: d.dvr_offline_duration || "0m",
              },
              {
                key: "network" as PillarTab,
                label: "Cellular",
                icon: Wifi,
                iconCls: "text-purple-500",
                pct: Number(d.network_uptime_pct ?? 0),
                up: d.network_uptime_duration || "0m",
                down: d.network_offline_duration || "0m",
              },
            ].map((p) => {
              const IconComp = p.icon;
              const isSelected = activeTab === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(p.key);
                    setSelectedDay(null);
                  }}
                  className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                    isSelected
                      ? "border-[#0073ea]/60 bg-blue-50/35 dark:bg-blue-950/20 shadow-xs"
                      : "border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] hover:border-slate-300 dark:hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    <span>{p.label}</span>
                    <IconComp className={`size-3.5 ${p.iconCls}`} />
                  </div>
                  <div
                    className={`text-lg font-extrabold tracking-tight tabular-nums mt-1.5 ${
                      p.pct == null ? "text-slate-400 dark:text-slate-500" : getSlaTextColor(p.pct)
                    }`}
                  >
                    {p.pct == null ? "Not Installed" : `${p.pct.toFixed(1)}%`}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] tabular-nums">
                    {p.pct == null ? (
                      <span className="text-slate-400 dark:text-slate-500">Excluded from SLA</span>
                    ) : (
                      <>
                        <span className="text-[#00c875] font-semibold">Up {p.up}</span>
                        <span
                          className={
                            p.down !== "0m" && p.down !== "0h"
                              ? "text-[#e2445c] font-semibold"
                              : "text-slate-400"
                          }
                        >
                          Down {p.down}
                        </span>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Unified Tabbed Analytics Container */}
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/40 dark:bg-[#091122] p-3.5 sm:p-4 space-y-4">
        {/* 3-Tab Pill Bar */}
        <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900/80">
          {(
            [
              { key: "device" as PillarTab, label: "Device", icon: Package },
              { key: "dvr" as PillarTab, label: "DVR", icon: Video },
              { key: "network" as PillarTab, label: "Cellular", icon: Wifi },
            ]
          ).map((t) => {
            const Icon = t.icon;
            const cnt = eventsByPillar[t.key].length;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setActiveTab(t.key);
                  setSelectedDay(null);
                }}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? "bg-[#0073ea] text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Icon className="size-3.5" />
                <span>{t.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-300/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {cnt}
                </span>
              </button>
            );
          })}
        </div>

        {/* Full-Width Daily Uptime & Downtime Bar Chart */}
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Daily Uptime &amp; Downtime: {pillarLabel}
              </span>
            </div>
            <div className="flex items-center sm:justify-center">
              <MonthSwitcher
                months={availableMonths}
                activeIndex={activeMonthIdx}
                onChange={(idx) => {
                  setActiveMonthIdx(idx);
                  setSelectedDay(null);
                }}
              />
            </div>
            <div className="flex items-center sm:justify-end gap-3 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[#00c875]" />
                Uptime
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[#e2445c]" />
                Downtime
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[#0073ea]" />
                Today
              </span>
            </div>
          </div>

          <div
            className="grid gap-1.5"
            style={{
              gridTemplateColumns: `repeat(${periodInfo.daysInMonth}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: periodInfo.daysInMonth }, (_, i) => {
              const dayNum = i + 1;
              const row = breakdownByDay.get(dayNum);
              const isToday = dayNum === periodInfo.todayDay;
              const isSelected = selectedDay === dayNum;
              const hasData = Boolean(row && Number(row.observation_min || 0) > 0);
              const { up, dn } = hasData ? getRowMetrics(row, activeTab) : { up: 0, dn: 0 };
              const totM = Math.max(up + dn, 1);
              const dnPct = hasData && dn > 0 ? Math.max(8, Math.min(100, (dn / totM) * 100)) : 0;

              return (
                <div
                  key={dayNum}
                  className="relative flex flex-col items-center gap-1"
                  onMouseEnter={() => setHoveredDay(dayNum)}
                  onMouseLeave={() => setHoveredDay(null)}
                >
                  <span
                    className={`text-[10px] font-mono leading-none px-1 py-0.5 rounded ${
                      isToday
                        ? "bg-blue-500/15 text-[#0073ea] dark:text-blue-400 font-bold"
                        : hasData
                          ? "text-slate-600 dark:text-slate-300 font-semibold"
                          : "text-slate-400/70"
                    }`}
                  >
                    {String(dayNum).padStart(2, "0")}
                  </span>
                  <button
                    type="button"
                    disabled={!hasData}
                    onClick={() =>
                      setSelectedDay((prev) => (prev === dayNum ? null : dayNum))
                    }
                    className={`w-full h-14 rounded-md overflow-hidden flex flex-col transition-all ${
                      hasData ? "cursor-pointer hover:brightness-105" : "cursor-default"
                    } ${
                      isSelected
                        ? "ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-[#0b1325]"
                        : isToday
                          ? "ring-1 ring-blue-500"
                          : ""
                    }`}
                  >
                    {!hasData ? (
                      <div className="w-full h-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 rounded-md" />
                    ) : (
                      <>
                        {dnPct > 0 && (
                          <div className="w-full bg-[#e2445c]" style={{ height: `${dnPct}%` }} />
                        )}
                        <div className="w-full bg-[#00c875] flex-1" />
                      </>
                    )}
                  </button>

                  {hoveredDay === dayNum && hasData && row && (
                    <div className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap rounded-lg bg-slate-900 text-white px-2.5 py-1.5 text-[10px] shadow-lg border border-slate-700">
                      <div className="font-bold">{row.date}</div>
                      <div className="text-emerald-400">Up: {formatMinsToHm(up)}</div>
                      <div className="text-rose-400">Down: {formatMinsToHm(dn)}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
            <span>
              Click a date (01 &ndash; {periodInfo.daysInMonth}) to filter incidents.
            </span>
            {selectedDay !== null && (
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="text-blue-500 hover:underline font-semibold cursor-pointer"
              >
                Clear date filter
              </button>
            )}
          </div>
        </div>

        {/* Side-by-Side Daily Breakdown + Incident History */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Daily Breakdown */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-2.5 min-h-[38px] border-b border-slate-100 dark:border-slate-800/80">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Daily Breakdown: {pillarLabel}
              </span>
              <span className="text-[11px] text-slate-400 tabular-nums">
                Target SLA: 98.0%
              </span>
            </div>
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-slate-50/95 dark:bg-[#0d162c] border-b border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-500">
                  <tr>
                    <th className="py-2 px-3 text-left font-semibold">Date</th>
                    <th className="py-2 px-2.5 text-center font-semibold">Uptime</th>
                    <th className="py-2 px-2.5 text-center font-semibold">Downtime</th>
                    <th className="py-2 px-2.5 text-center font-semibold">SLA</th>
                    <th className="py-2 px-3 text-center font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 tabular-nums">
                  {filteredBreakdown.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">
                        No daily breakdown data available.
                      </td>
                    </tr>
                  ) : (
                    filteredBreakdown.map((r: any) => {
                      const { up, dn, sr } = getRowMetrics(r, activeTab);
                      const ok = sr >= 98.0;
                      return (
                        <tr
                          key={r.date}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className="font-semibold text-slate-800 dark:text-slate-100">
                              {r.date}
                            </span>{" "}
                            <span className="text-[10px] text-slate-400">{r.day_name}</span>
                          </td>
                          <td className="py-2 px-2.5 text-center font-semibold text-[#00c875] whitespace-nowrap">
                            {formatMinsToHm(up)}
                          </td>
                          <td
                            className={`py-2 px-2.5 text-center font-semibold whitespace-nowrap ${
                              dn > 0 ? "text-[#e2445c]" : "text-slate-400"
                            }`}
                          >
                            {formatMinsToHm(dn)}
                          </td>
                          <td className="py-2 px-2.5 text-center whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <div className="w-10 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className={`h-full ${
                                    ok ? "bg-[#00c875]" : sr >= 95 ? "bg-[#fdab3d]" : "bg-[#e2445c]"
                                  }`}
                                  style={{ width: `${Math.min(100, sr)}%` }}
                                />
                              </div>
                              <span className={`font-bold ${getSlaTextColor(sr)}`}>
                                {sr.toFixed(1)}%
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                ok
                                  ? "bg-emerald-500/15 text-[#00c875]"
                                  : "bg-rose-500/15 text-[#e2445c]"
                              }`}
                            >
                              {ok ? "Achieved" : "Not Achieved"}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Incident History */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-2.5 min-h-[38px] border-b border-slate-100 dark:border-slate-800/80">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Incident History: {pillarLabel} ({filteredEvents.length})
              </span>
              {filteredEvents.length > 0 && (
                <span className="text-[11px] text-slate-400">
                  Click row for evidence
                </span>
              )}
            </div>
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-slate-50/95 dark:bg-[#0d162c] border-b border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-500">
                  <tr>
                    <th className="py-2 px-2.5 text-center font-semibold w-9">No.</th>
                    <th className="py-2 px-2.5 text-left font-semibold">Time</th>
                    <th className="py-2 px-2.5 text-left font-semibold">Incident</th>
                    <th className="py-2 px-2.5 text-center font-semibold">Duration</th>
                    <th className="py-2 px-3 text-center font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 tabular-nums">
                  {filteredEvents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center">
                        <div className="inline-flex items-center gap-1.5 text-[#00c875] font-semibold">
                          <CheckCircle2 className="size-4" />
                          No {pillarLabel.toLowerCase()} incidents recorded.
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredEvents.map((ev: any, idx: number) => {
                      const { dateStr, timeStr } = formatIncidentTime(ev.start_time, ev.end_time);
                      const isActive =
                        (ev.status || "").toLowerCase() === "active" ||
                        /ongoing|now|present/i.test(ev.end_time || "");
                      const title = normalizeDeviceText(ev.title || ev.description || "Incident");
                      const sub = normalizeDeviceText(ev.description || ev.cause || ev.category || "");
                      return (
                        <tr
                          key={`${ev.start_time}-${idx}`}
                          onClick={() => setSelectedEvent(ev)}
                          className="hover:bg-blue-50/50 dark:hover:bg-blue-950/25 transition-colors cursor-pointer"
                          title="Click to inspect telemetry evidence"
                        >
                          <td className="py-2 px-2.5 text-center text-slate-400 font-semibold">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-2.5 whitespace-nowrap">
                            <div className="font-semibold text-slate-800 dark:text-slate-100">
                              {dateStr}
                            </div>
                            <div className="text-[10px] text-slate-400">{timeStr}</div>
                          </td>
                          <td className="py-2 px-2.5">
                            <div className="font-bold text-slate-800 dark:text-slate-100 truncate max-w-[210px]">
                              {title}
                            </div>
                            {sub && sub !== title && (
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                                {sub}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2.5 text-center whitespace-nowrap">
                            <span className="inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                              {ev.duration || "-"}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isActive
                                  ? "bg-rose-500/15 text-[#e2445c]"
                                  : "bg-emerald-500/15 text-[#00c875]"
                              }`}
                            >
                              {isActive ? "Active" : "Resolved"}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Incident Evidence Modal */}
      {selectedEvent && d?.id && (
        <SLAIncidentEvidenceModal
          gatewayId={d.id}
          location={d.location}
          pillar={activeTab}
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
        />
      )}
    </div>
  );
}
