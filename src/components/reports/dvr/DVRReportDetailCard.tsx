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
  Cpu,
  Video,
  HardDrive,
  AlertTriangle,
  X,
  FileDown,
  Loader2,
  CheckCircle2,
  Disc,
  Terminal,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import {
  useDVRReportGatewayDetail,
  useDVRIncidentEvidence,
  IDVRTroubleEventItem,
  exportDVRDetailPdfUrl,
  downloadReportFile,
} from "@/store/api/monitoring";
import { SmartBoxIsometricIllustration } from "@/components/ui/SmartBoxIllustration";
import { parseReportPeriod, MONTH_NAMES } from "@/lib/reportPeriodUtils";

interface DVRReportDetailCardProps {
  gatewayId: string | null;
  dateRange?: string;
  onClose?: () => void;
}

const formatMinsToHm = (mins?: number | null) => {
  const totalM = Math.round(Math.max(0, Number(mins || 0)));
  if (totalM <= 0) return "0m";
  const h = Math.floor(totalM / 60);
  const m = totalM % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
};

const formatDurationEn = (dur?: string) => {
  if (!dur) return "-";
  return dur
    .replace(/menit/gi, "m")
    .replace(/jam/gi, "h")
    .replace(/detik/gi, "s")
    .trim();
};

const standardizeDvrIncident = (ev: IDVRTroubleEventItem) => {
  const raw = String(ev.title || ev.description || ev.cause || "").trim();
  const low = raw.toLowerCase();
  const isCpuDvr =
    ev.metric === "cpu_dvr" ||
    String(ev.category || "").toLowerCase().includes("cpu") ||
    low.includes("cpu to nvr") ||
    low.includes("nvr: offline") ||
    low.includes("nvr disconnected");

  if (isCpuDvr) {
    return {
      scope: "CPU – DVR",
      title: "CPU to DVR Disconnected",
      subtitle: "LAN / ISAPI communication between SmartBox and DVR lost",
    };
  }
  const camMatch = raw.match(/\b(?:camera|kamera|ch)\s*#?\s*0*(\d+)\b/i);
  const camNameMatch = raw.match(/\(([^)]+)\)/);
  const camPrefix = camMatch ? `CH ${camMatch[1]} · ` : "";
  const camNameLabel = camNameMatch ? `${camNameMatch[1]} — ` : "";

  if (low.includes("no video") || low.includes("signal loss") || low.includes("kamera offline") || low.includes("camera offline")) {
    return {
      scope: "Recording & Cameras",
      title: `${camPrefix}Camera Signal Loss`,
      subtitle: `${camNameLabel}Camera channel reported No Video / Offline on DVR`,
    };
  }
  if (low.includes("stalled") || low.includes("macet") || low.includes("not_record") || low.includes("not recording") || low.includes("recording stopped") || low.includes("tidak merekam")) {
    return {
      scope: "Recording & Cameras",
      title: `${camPrefix}Video Recording Stopped`,
      subtitle: `${camNameLabel}CCTV stream stopped writing to DVR hard drive`,
    };
  }
  const cleaned = raw
    .replace(/\bKamera\b/gi, "Camera")
    .replace(/\s+for\s+\d+h\s*\d+m|\s+for\s+\d+h|\s+for\s+\d+m/gi, "")
    .trim();
  return {
    scope: isCpuDvr ? "CPU – DVR" : "Recording & Cameras",
    title: cleaned || "DVR Disturbance",
    subtitle: "Detected during DVR telemetry monitoring",
  };
};

const formatIncidentTime = (startStr?: string, endStr?: string) => {
  if (!startStr) return { dateStr: "-", timeStr: "-" };
  const sClean = startStr.trim();
  const [sDate, sTimeRaw] = sClean.split(" ");
  const sTime = sTimeRaw ? sTimeRaw.slice(0, 5) : "";

  let dateLabel = sDate;
  if (sDate && sDate.includes("-")) {
    const [y, m, d] = sDate.split("-");
    const mName = MONTH_NAMES[parseInt(m, 10) - 1] || m;
    dateLabel = `${parseInt(d, 10)} ${mName} ${y}`;
  }

  const eLow = String(endStr || "").toLowerCase();
  if (!endStr || endStr === "-" || eLow.includes("now") || eLow.includes("ongoing") || eLow.includes("present") || eLow.includes("active")) {
    return { dateStr: dateLabel, timeStr: sTime ? `${sTime} – Ongoing` : "Ongoing" };
  }

  const eParts = endStr.trim().split(" ");
  const eTime = eParts[1] ? eParts[1].slice(0, 5) : "";
  return {
    dateStr: dateLabel,
    timeStr: sTime && eTime ? `${sTime} – ${eTime}` : sTime || "-",
  };
};

const getSlaTextColor = (pct: number) => {
  if (pct >= 98.0) return "text-[#00c875]";
  if (pct >= 85.0) return "text-[#fdab3d]";
  return "text-[#e2445c]";
};

const getSlaBarColor = (pct: number) => {
  if (pct >= 98.0) return "bg-[#00c875]";
  if (pct >= 85.0) return "bg-[#fdab3d]";
  return "bg-[#e2445c]";
};

/* ─── Clean Executive Incident Detail Modal ────────────────────────────────── */
function DVRIncidentDetailModal({
  gatewayId,
  location,
  event,
  onClose,
}: {
  gatewayId: string;
  location: string;
  event: IDVRTroubleEventItem;
  onClose: () => void;
}) {
  const std = standardizeDvrIncident(event);
  const isActive =
    String(event.status || "").toLowerCase() === "active" ||
    String(event.end_time || "").toLowerCase().includes("now") ||
    String(event.end_time || "").toLowerCase().includes("ongoing");

  const { data: evidence, isLoading } = useDVRIncidentEvidence(
    gatewayId,
    event.start_time,
    isActive ? undefined : event.end_time,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#0b1325] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800/80">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                {std.title}
              </h3>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  isActive
                    ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                    : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {isActive ? "Active" : "Resolved"}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {std.scope} &middot; {location}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Start / End / Duration */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 px-3 py-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Start
              </div>
              <div className="text-xs font-mono font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                {event.start_time || "-"}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 px-3 py-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                End
              </div>
              <div className="text-xs font-mono font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                {isActive ? "Ongoing" : event.end_time || "-"}
              </div>
            </div>
            <div className="rounded-xl border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/60 dark:bg-amber-950/20 px-3 py-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Duration
              </div>
              <div className="text-xs font-mono font-bold text-amber-700 dark:text-amber-300 mt-0.5">
                {formatDurationEn(event.duration)}
              </div>
            </div>
          </div>

          {/* 1-line real forensic Evidence */}
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0e172a] px-3.5 py-3 text-xs text-slate-700 dark:text-slate-200 font-mono leading-relaxed">
            {isLoading ? (
              <span className="inline-flex items-center gap-2 text-slate-400">
                <Loader2 className="size-3.5 animate-spin" />
                Loading telemetry evidence...
              </span>
            ) : (
              <>
                <span className="font-sans font-bold text-slate-900 dark:text-white">
                  Evidence:{" "}
                </span>
                {evidence?.evidence_summary || event.description || event.cause || std.subtitle}
              </>
            )}
          </div>

          {/* Strict DVR / NVR System Logs */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Terminal className="size-3.5" />
                System Logs
              </span>
              {evidence?.system_logs && evidence.system_logs.length > 0 && (
                <span className="text-[11px] text-slate-400 font-mono">
                  {evidence.system_logs.length} lines
                </span>
              )}
            </div>
            <div className="rounded-xl bg-[#0b1220] border border-slate-800 p-3 max-h-48 overflow-y-auto font-mono text-[11px] leading-relaxed space-y-1.5">
              {isLoading ? (
                <div className="text-slate-400">Loading DVR system logs...</div>
              ) : evidence?.system_logs && evidence.system_logs.length > 0 ? (
                evidence.system_logs.map((lg, i) => (
                  <div
                    key={i}
                    className={
                      lg.is_error
                        ? "text-rose-400"
                        : "text-slate-300"
                    }
                  >
                    {lg.line}
                  </div>
                ))
              ) : (
                <div className="text-slate-400">
                  {event.cause || event.description || "No raw DVR log lines captured in this window."}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Main Executive DVR Detail Card ───────────────────────────────────────── */
export function DVRReportDetailCard({
  gatewayId,
  dateRange,
  onClose,
}: DVRReportDetailCardProps) {
  const { data, isLoading } = useDVRReportGatewayDetail(gatewayId, dateRange);

  const [activeTab, setActiveTab] = useState<"cpu_dvr" | "recording">("cpu_dvr");
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<IDVRTroubleEventItem | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [expandedRecDays, setExpandedRecDays] = useState<Record<number, boolean>>({});

  const handleExportPdf = async () => {
    if (!gatewayId) return;
    try {
      setIsExportingPdf(true);
      const url = exportDVRDetailPdfUrl(gatewayId, dateRange);
      const locSlug = (data?.location || gatewayId)
        .replace(/[^a-zA-Z0-9_-]+/g, "_")
        .slice(0, 40);
      await downloadReportFile(url, `DVR_Report_${locSlug}.pdf`);
    } catch (err) {
      console.error("Export DVR detail PDF error:", err);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const activeDailyBreakdown = useMemo(() => {
    return (data?.daily_breakdown || []).filter(
      (r) => Number(r.observation_min || 0) > 0,
    );
  }, [data?.daily_breakdown]);

  const availableMonths = useMemo(
    () => parseReportDateRangeMonths(dateRange || data?.period, activeDailyBreakdown),
    [dateRange, data?.period, activeDailyBreakdown],
  );
  const [activeMonthIdx, setActiveMonthIdx] = useState(0);
  useEffect(() => {
    setActiveMonthIdx(Math.max(0, availableMonths.length - 1));
    setSelectedDay(null);
  }, [availableMonths]);
  const activeMonth = availableMonths[Math.min(activeMonthIdx, Math.max(0, availableMonths.length - 1))] || availableMonths[0];

  const periodInfo = useMemo(() => {
    const parsed = parseReportPeriod(dateRange || data?.period);
    return {
      ...parsed,
      daysInMonth: activeMonth?.daysInMonth ?? parsed.daysInMonth,
      todayDay: activeMonth?.todayDay ?? -1,
    };
  }, [dateRange, data?.period, activeMonth]);

  const breakdownByDay = useMemo(() => {
    const map = new Map<number, (typeof activeDailyBreakdown)[number]>();
    for (const row of activeDailyBreakdown) {
      const mKey = extractMonthKeyFromDateStr(row.date);
      if (activeMonth && mKey && mKey !== activeMonth.key) continue;
      if (row.day != null) map.set(Number(row.day), row);
    }
    return map;
  }, [activeDailyBreakdown, activeMonth]);

  const effectivePeriodStr = useMemo(() => {
    if (activeDailyBreakdown.length >= 2) {
      return `${activeDailyBreakdown[0].date} - ${activeDailyBreakdown[activeDailyBreakdown.length - 1].date}`;
    }
    if (activeDailyBreakdown.length === 1) {
      return activeDailyBreakdown[0].date;
    }
    return data?.period || dateRange || "-";
  }, [activeDailyBreakdown, data?.period, dateRange]);

  const { cpuDvrEvents, recEvents } = useMemo(() => {
    const all = data?.trouble_events || [];
    const cpu: IDVRTroubleEventItem[] = [];
    const standaloneRec: IDVRTroubleEventItem[] = [];
    for (const ev of all) {
      const m = String(ev.metric || "").toLowerCase();
      const cat = String(ev.category || "").toLowerCase();
      if (m === "cpu_dvr" || cat.includes("cpu")) {
        cpu.push(ev);
      } else {
        standaloneRec.push(ev);
      }
    }
    // Recording downtime includes both standalone recording/camera incidents AND cascaded CPU–DVR disconnects.
    // Merge both into Recording & Cameras tab (deduplicating exact same start_time) so Incident History == Not Record duration 100%.
    const seenRecStarts = new Set(standaloneRec.map((e) => String(e.start_time || "").slice(0, 16)));
    const rec: IDVRTroubleEventItem[] = [...standaloneRec];
    for (const cEv of cpu) {
      const key = String(cEv.start_time || "").slice(0, 16);
      if (!seenRecStarts.has(key)) {
        rec.push(cEv);
        seenRecStarts.add(key);
      }
    }
    rec.sort((a, b) => {
      const aAct = String(a.status || "").toLowerCase() === "active" ? 0 : 1;
      const bAct = String(b.status || "").toLowerCase() === "active" ? 0 : 1;
      if (aAct !== bAct) return aAct - bAct;
      return String(b.start_time || "").localeCompare(String(a.start_time || ""));
    });
    return { cpuDvrEvents: cpu, recEvents: rec };
  }, [data?.trouble_events]);

  const visibleEvents = useMemo(() => {
    const base = activeTab === "cpu_dvr" ? cpuDvrEvents : recEvents;
    if (selectedDay === null) return base;
    if (activeMonth) {
      return filterAndClipEventsForDay(base, selectedDay, activeMonth);
    }
    return base.filter((ev) => {
      const ds = String(ev.date_str || ev.start_time || "");
      return ds.slice(8, 10) === String(selectedDay).padStart(2, "0");
    });
  }, [activeTab, cpuDvrEvents, recEvents, selectedDay, activeMonth]);

  // Build expandable per-day Daily Recording Status Record (date -> camera channels)
  const dailyRecordingGroups = useMemo(() => {
    const baseCams =
      data?.camera_list && data.camera_list.length > 0
        ? data.camera_list
        : Array.from({ length: data?.kamera_total || 0 }, (_, idx) => ({
            id: String(idx + 1),
            channel: String(idx + 1),
            name: `Camera 0${idx + 1}`,
            resolution: "-",
            is_online: idx < (data?.kamera_online || 0),
            recording_status: idx < (data?.kamera_online || 0) ? "RECORD" : "NOT_RECORD",
          }));

    const monthRows = activeDailyBreakdown.filter((r) => {
      const mKey = extractMonthKeyFromDateStr(r.date);
      return !activeMonth || !mKey || mKey === activeMonth.key;
    });

    const targetRows =
      selectedDay !== null
        ? monthRows.filter((r) => r.day === selectedDay)
        : monthRows;

    return targetRows.map((row) => {
      const isToday = row.day === periodInfo.todayDay;
      const dayObs = Number(row.observation_min || 0);
      const recUp = Number(row.rec_uptime_min ?? row.uptime_min ?? dayObs);
      const recDown = Number(row.rec_downtime_min ?? row.downtime_min ?? 0);
      const recRate = Number(
        row.rec_success_rate ??
          row.success_rate ??
          (dayObs > 0 ? (recUp / dayObs) * 100 : 100),
      );
      const dayCpuDvrDown = Number(row.cpu_dvr_downtime_min ?? 0);
      const isDayHealthy = recDown <= 0;
      const isDayFullyDown = recUp <= 0 && dayObs > 0;
      const perCamMap = row.per_camera_recording;

      const cams = baseCams.map((c: any, idx: number) => {
        const chKey = String(c.channel || c.id || idx + 1);
        const realCam = perCamMap ? perCamMap[chKey] : undefined;
        const isCamOnline = Boolean(c.is_online);
        const camIsRec =
          String(c.recording_status || "").toUpperCase() === "RECORD";
        const camStallMin =
          typeof c.active_stall_minutes === "number" && c.active_stall_minutes > 0
            ? c.active_stall_minutes
            : null;

        let upM = recUp;
        let dnM = recDown;
        let sr = recRate;
        let status: "RECORD" | "PARTIAL" | "STOPPED" | "NO VIDEO" | "NOT RECORD" =
          "RECORD";

        if (realCam) {
          // Authoritative per-camera historical recording metrics from backend telemetry
          upM = Number(realCam.up_min ?? 0);
          dnM = Number(realCam.down_min ?? 0);
          sr = Number(realCam.sr ?? 0);
          const rawSt = String(realCam.status || "RECORD").toUpperCase();
          if (rawSt === "NO VIDEO") status = "NO VIDEO";
          else if (rawSt === "NOT RECORD") status = "NOT RECORD";
          else if (rawSt === "PARTIAL") status = "PARTIAL";
          else status = "RECORD";
          if (isToday && !isCamOnline) {
            status = "NO VIDEO";
          } else if (isToday && !camIsRec && status === "RECORD") {
            status = "STOPPED";
          }
        } else if (isDayFullyDown) {
          upM = 0;
          dnM = dayObs;
          sr = 0;
          status = isToday && !isCamOnline ? "NO VIDEO" : "NOT RECORD";
        } else if (isDayHealthy) {
          // Historical (or healthy today): never stamp today's live stall onto past 100% days!
          upM = dayObs;
          dnM = 0;
          sr = 100.0;
          if (isToday && !isCamOnline) {
            status = "NO VIDEO";
          } else if (isToday && !camIsRec) {
            status = "STOPPED";
          } else {
            status = "RECORD";
          }
        } else {
          // Partial recording day (recorded part of the day, interrupted for recDown)
          if (isToday && camStallMin !== null && dayObs > 0) {
            dnM = Math.min(dayObs, Math.max(dayCpuDvrDown, camStallMin));
            upM = Math.max(0, dayObs - dnM);
            sr = Math.round((upM / dayObs) * 1000) / 10;
          } else {
            upM = recUp;
            dnM = recDown;
            sr = recRate;
          }
          if (isToday && !isCamOnline) {
            status = "NO VIDEO";
          } else if (isToday && !camIsRec) {
            status = "STOPPED";
          } else {
            status = "PARTIAL";
          }
        }

        return {
          id: String(c.id || c.channel || idx + 1),
          channel: `CH ${c.channel || c.id || idx + 1}`,
          name: c.name || `Camera 0${idx + 1}`,
          resolution: c.resolution || "-",
          status,
          upM,
          dnM,
          sr,
        };
      });

      const liveStoppedCount = isToday
        ? cams.filter((c) => c.status === "STOPPED" || c.status === "NO VIDEO").length
        : 0;

      let dayBadgeText = `All ${cams.length} Cams Recording`;
      let dayBadgeTone: "green" | "amber" | "red" = "green";
      if (isDayFullyDown) {
        dayBadgeText = "Not Recording (All Day)";
        dayBadgeTone = "red";
      } else if (recDown > 0) {
        dayBadgeText =
          liveStoppedCount > 0
            ? `Interrupted · ${formatMinsToHm(recDown)} Not Record (Stopped)`
            : `Interrupted · ${formatMinsToHm(recDown)} Not Record`;
        dayBadgeTone = liveStoppedCount > 0 || recRate < 98.0 ? "red" : "amber";
      } else if (liveStoppedCount > 0) {
        dayBadgeText = `${cams.length - liveStoppedCount} / ${cams.length} Recording (Live Issue)`;
        dayBadgeTone = "amber";
      }

      return {
        day: row.day,
        date: row.date,
        dayName: row.day_name,
        recUp,
        recDown,
        recRate,
        dayBadgeText,
        dayBadgeTone,
        totalCams: cams.length,
        cams,
      };
    });
  }, [activeDailyBreakdown, data?.camera_list, data?.kamera_total, data?.kamera_online, selectedDay, periodInfo.todayDay]);

  const toggleRecDay = (day: number) => {
    setExpandedRecDays((prev) => ({ ...prev, [day]: !prev[day] }));
  };

  const allRecExpanded =
    dailyRecordingGroups.length > 0 &&
    dailyRecordingGroups.every((g) => Boolean(expandedRecDays[g.day]));

  const toggleExpandAllRecDays = () => {
    if (allRecExpanded) {
      setExpandedRecDays({});
    } else {
      const next: Record<number, boolean> = {};
      for (const g of dailyRecordingGroups) next[g.day] = true;
      setExpandedRecDays(next);
    }
  };

  if (!gatewayId) return null;

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-[#070e1d] rounded-2xl border border-slate-200 dark:border-slate-800/90 shadow-sm p-8 flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-500 text-sm">
          <Loader2 className="size-4 animate-spin text-blue-500" />
          <span>Loading DVR performance details...</span>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-white dark:bg-[#070e1d] rounded-2xl border border-slate-200 dark:border-slate-800/90 shadow-sm p-6 text-center text-slate-500 text-sm">
        DVR performance data for device {gatewayId} not found.
      </div>
    );
  }

  const d = data;
  const isWhite = (d.type || "").toLowerCase().includes("putih") || (d.type || "").toLowerCase().includes("white");
  const isOnline = String(d.status || "").toLowerCase() === "online";
  const isNotInstalled = d.has_dvr === false || d.dvr_model === "Not Installed";
  const cpuDvrConnected = !isNotInstalled && String(d.cpu_dvr_status || "Connected").toLowerCase() === "connected";

  const cpuPctNum = isNotInstalled ? 0 : (parseFloat(String(d.cpu_dvr_uptime_pct || "100").replace("%", "")) || 0);
  const recPctNum = isNotInstalled ? 0 : (parseFloat(String(d.rec_uptime_pct || "100").replace("%", "")) || 0);

  const camTot = d.kamera_total ?? 0;
  const camOn = d.kamera_online ?? 0;
  const camLoss = Math.max(0, camTot - camOn);
  const cameras = d.camera_list || [];

  const totalTabIncidents = activeTab === "cpu_dvr" ? cpuDvrEvents.length : recEvents.length;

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
            {d.status}
          </span>
          {isNotInstalled && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-500/15 text-slate-500 dark:text-slate-400 shrink-0">
              DVR Not Installed
            </span>
          )}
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

      {/* 2. Top Executive Row: Left Device Profile + Right 2+4 Bento Grid */}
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
                DVR Model
              </div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5 truncate" title={d.dvr_model || "-"}>
                {d.dvr_model || "-"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                CPU &ndash; DVR
              </div>
              <div className="text-xs font-semibold mt-0.5 flex items-center gap-1.5">
                <span
                  className={`size-1.5 rounded-full ${
                    cpuDvrConnected ? "bg-[#00c875]" : "bg-[#e2445c]"
                  }`}
                />
                <span className={cpuDvrConnected ? "text-[#00c875]" : "text-[#e2445c]"}>
                  {d.cpu_dvr_status || (cpuDvrConnected ? "Connected" : "Not Connected")}
                </span>
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Channels
              </div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums mt-0.5">
                {camOn} / {camTot} Online
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                HDD Capacity
              </div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums mt-0.5">
                {d.storage_capacity || "-"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                HDD Used
              </div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums mt-0.5">
                {d.storage_used_pct !== null && d.storage_used_pct !== undefined
                  ? `${d.storage_used_pct}%`
                  : "-"}
              </div>
            </div>
          </div>
        </div>

        {/* Right: 2+4 Executive Bento Grid */}
        <div className="lg:col-span-8 flex flex-col gap-3">
          {/* Row 1: 2 Hero Bento Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Hero 1: CPU – DVR */}
            <div
              onClick={() => setActiveTab("cpu_dvr")}
              className={`rounded-xl border p-4 transition-all cursor-pointer ${
                activeTab === "cpu_dvr"
                  ? "border-blue-500/50 bg-blue-50/40 dark:bg-blue-950/20 shadow-xs"
                  : "border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="size-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                    <Cpu className="size-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      CPU &ndash; DVR
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Device to DVR Link
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className={`text-2xl font-extrabold tracking-tight tabular-nums leading-none ${getSlaTextColor(cpuPctNum)}`}>
                    {d.cpu_dvr_uptime_pct || "-"}
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-1">
                    SLA
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5 mt-3.5">
                <div className="rounded-lg bg-white dark:bg-[#070e1d] border border-slate-200/70 dark:border-slate-800 px-3 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Uptime
                  </div>
                  <div className="text-sm font-bold tabular-nums text-[#00c875] mt-0.5">
                    {d.cpu_dvr_uptime || "-"}
                  </div>
                </div>
                <div className="rounded-lg bg-white dark:bg-[#070e1d] border border-slate-200/70 dark:border-slate-800 px-3 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Downtime
                  </div>
                  <div
                    className={`text-sm font-bold tabular-nums mt-0.5 ${
                      d.cpu_dvr_offline !== "0m" && d.cpu_dvr_offline !== "0h"
                        ? "text-[#e2445c]"
                        : "text-slate-400"
                    }`}
                  >
                    {d.cpu_dvr_offline || "0m"}
                  </div>
                </div>
              </div>
            </div>

            {/* Hero 2: DVR Recording */}
            <div
              onClick={() => setActiveTab("recording")}
              className={`rounded-xl border p-4 transition-all cursor-pointer ${
                activeTab === "recording"
                  ? "border-amber-500/50 bg-amber-50/40 dark:bg-amber-950/20 shadow-xs"
                  : "border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="size-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                    <Disc className="size-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      DVR Recording
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Video Write &amp; Channels
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className={`text-2xl font-extrabold tracking-tight tabular-nums leading-none ${getSlaTextColor(recPctNum)}`}>
                    {d.rec_uptime_pct || "-"}
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-1">
                    SLA
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5 mt-3.5">
                <div className="rounded-lg bg-white dark:bg-[#070e1d] border border-slate-200/70 dark:border-slate-800 px-3 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Record
                  </div>
                  <div className="text-sm font-bold tabular-nums text-[#00c875] mt-0.5">
                    {d.rec_uptime || "-"}
                  </div>
                </div>
                <div className="rounded-lg bg-white dark:bg-[#070e1d] border border-slate-200/70 dark:border-slate-800 px-3 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Not Record
                  </div>
                  <div
                    className={`text-sm font-bold tabular-nums mt-0.5 ${
                      d.rec_tidak_merekam !== "0m" && d.rec_tidak_merekam !== "0h"
                        ? "text-[#e2445c]"
                        : "text-slate-400"
                    }`}
                  >
                    {d.rec_tidak_merekam || "0m"}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Row 2: 4 Compact Telemetry Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span>Period</span>
                <Calendar className="size-3.5 text-slate-400" />
              </div>
              <div className="mt-2">
                <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                  {effectivePeriodStr}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {d.period_hours || `${activeDailyBreakdown.length} days`}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span>Cameras</span>
                <Video className="size-3.5 text-cyan-500" />
              </div>
              <div className="mt-2">
                <div className="text-base font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white leading-tight">
                  {camOn} / {camTot}
                </div>
                <div className={`text-[11px] mt-1 font-medium ${camLoss > 0 ? "text-[#e2445c]" : "text-[#00c875]"}`}>
                  {camLoss > 0 ? `${camLoss} Channel Loss` : "All Online"}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span>Storage HDD</span>
                <HardDrive className="size-3.5 text-teal-500" />
              </div>
              <div className="mt-2">
                <div className="text-base font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white leading-tight">
                  {d.storage_capacity || "-"}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  {d.storage_used_pct !== null && d.storage_used_pct !== undefined
                    ? `${d.storage_used_pct}% used (Loop 24/7)`
                    : "No HDD telemetry"}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span>Total Incidents</span>
                <AlertTriangle className={`size-3.5 ${totalTabIncidents > 0 ? "text-amber-500" : "text-[#00c875]"}`} />
              </div>
              <div className="mt-2">
                <div className={`text-base font-extrabold tracking-tight tabular-nums leading-tight ${totalTabIncidents > 0 ? "text-amber-500" : "text-[#00c875]"}`}>
                  {totalTabIncidents}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  {activeTab === "cpu_dvr" ? "CPU – DVR" : "Recording & Cameras"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Unified Tabbed Card */}
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/40 dark:bg-[#091122] p-3.5 sm:p-4 space-y-4">
        {/* Clean 2-Tab Pill Bar */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900/80">
          <button
            type="button"
            onClick={() => {
              setActiveTab("cpu_dvr");
              setSelectedDay(null);
            }}
            className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === "cpu_dvr"
                ? "bg-[#0073ea] text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Cpu className="size-3.5" />
            <span>CPU &ndash; DVR</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                activeTab === "cpu_dvr"
                  ? "bg-white/20 text-white"
                  : "bg-slate-300/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              {cpuDvrEvents.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("recording");
              setSelectedDay(null);
            }}
            className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === "recording"
                ? "bg-[#0073ea] text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Disc className="size-3.5" />
            <span>Recording &amp; Cameras</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                activeTab === "recording"
                  ? "bg-white/20 text-white"
                  : "bg-slate-300/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              {recEvents.length}
            </span>
          </button>
        </div>

        {/* Full-Width Daily Uptime & Downtime Bar Chart */}
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Daily Uptime &amp; Downtime:{" "}
                {activeTab === "cpu_dvr" ? "CPU – DVR" : "DVR Recording"}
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

              const upM = hasData
                ? Number(
                    activeTab === "cpu_dvr"
                      ? (row!.cpu_dvr_uptime_min ?? row!.uptime_min ?? 0)
                      : (row!.rec_uptime_min ?? row!.uptime_min ?? 0),
                  )
                : 0;
              const dnM = hasData
                ? Number(
                    activeTab === "cpu_dvr"
                      ? (row!.cpu_dvr_downtime_min ?? row!.downtime_min ?? 0)
                      : (row!.rec_downtime_min ?? row!.downtime_min ?? 0),
                  )
                : 0;
              const totM = Math.max(upM + dnM, 1);
              const dnPct = hasData && dnM > 0 ? Math.max(8, Math.min(100, (dnM / totM) * 100)) : 0;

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
                          <div
                            className="w-full bg-[#e2445c]"
                            style={{ height: `${dnPct}%` }}
                          />
                        )}
                        <div
                          className="w-full bg-[#00c875] flex-1"
                        />
                      </>
                    )}
                  </button>

                  {hoveredDay === dayNum && hasData && row && (
                    <div className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap rounded-lg bg-slate-900 text-white px-2.5 py-1.5 text-[10px] shadow-lg border border-slate-700">
                      <div className="font-bold">{row.date}</div>
                      <div className="text-emerald-400">Up: {formatMinsToHm(upM)}</div>
                      <div className="text-rose-400">Down: {formatMinsToHm(dnM)}</div>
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

        {/* Daily Recording Status Record (Expandable Date -> Camera Channels, shown on Recording & Cameras tab) */}
        {activeTab === "recording" && dailyRecordingGroups.length > 0 && (
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 min-h-[38px] border-b border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Daily Recording Status Record
                </span>
                <span className="text-[11px] text-slate-400">
                  ({dailyRecordingGroups.length} {dailyRecordingGroups.length === 1 ? "day" : "days"} &middot; {camTot} {camTot === 1 ? "channel" : "channels"})
                </span>
              </div>
              <button
                type="button"
                onClick={toggleExpandAllRecDays}
                className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {allRecExpanded ? "Collapse All" : "Expand All"}
              </button>
            </div>

            <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#0e172a] text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200/80 dark:border-slate-800">
                  <tr>
                    <th className="py-2 px-3.5 text-left font-semibold">Date / Camera Channel</th>
                    <th className="py-2 px-3 text-center font-semibold">Status</th>
                    <th className="py-2 px-3 text-center font-semibold">Record</th>
                    <th className="py-2 px-3 text-center font-semibold">Not Record</th>
                    <th className="py-2 px-3.5 text-center font-semibold">SLA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {dailyRecordingGroups.map((grp, gIdx) => {
                    const isLatest = gIdx === dailyRecordingGroups.length - 1;
                    const isOpen =
                      expandedRecDays[grp.day] !== undefined
                        ? expandedRecDays[grp.day]
                        : selectedDay !== null || isLatest;

                    return (
                      <React.Fragment key={grp.date}>
                        <tr
                          onClick={() => toggleRecDay(grp.day)}
                          className="cursor-pointer bg-slate-50/70 dark:bg-slate-900/40 hover:bg-slate-100/80 dark:hover:bg-slate-800/50 transition-colors"
                        >
                          <td className="py-2 px-3.5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5">
                              {isOpen ? (
                                <ChevronDown className="size-3.5 text-slate-400 shrink-0" />
                              ) : (
                                <ChevronRight className="size-3.5 text-slate-400 shrink-0" />
                              )}
                              <span>{grp.date}</span>
                              <span className="text-[11px] font-normal text-slate-400">
                                {grp.dayName}
                              </span>
                            </span>
                          </td>
                          <td className="py-2 px-3 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                grp.dayBadgeTone === "green"
                                  ? "bg-[#00c875]/15 text-[#00c875]"
                                  : grp.dayBadgeTone === "amber"
                                    ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                    : "bg-[#e2445c]/15 text-[#e2445c]"
                              }`}
                            >
                              {grp.dayBadgeText}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-center tabular-nums font-semibold text-[#00c875] whitespace-nowrap">
                            {formatMinsToHm(grp.recUp)}
                          </td>
                          <td
                            className={`py-2 px-3 text-center tabular-nums font-semibold whitespace-nowrap ${
                              grp.recDown > 0 ? "text-[#e2445c]" : "text-slate-400"
                            }`}
                          >
                            {formatMinsToHm(grp.recDown)}
                          </td>
                          <td className="py-2 px-3.5 text-center tabular-nums font-semibold whitespace-nowrap">
                            <span className={getSlaTextColor(grp.recRate)}>
                              {grp.recRate.toFixed(1)}%
                            </span>
                          </td>
                        </tr>

                        {isOpen &&
                          grp.cams.map((cam) => (
                            <tr
                              key={`${grp.date}-${cam.id}`}
                              className="bg-white dark:bg-[#0b1325] hover:bg-slate-50/50 dark:hover:bg-slate-800/20"
                            >
                              <td className="py-1.5 pl-9 pr-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1.5">
                                  {cam.channel}
                                </span>
                                <span className="font-medium">{cam.name}</span>
                                {cam.resolution !== "-" && (
                                  <span className="ml-1.5 text-[10px] text-slate-400">
                                    ({cam.resolution})
                                  </span>
                                )}
                              </td>
                              <td className="py-1.5 px-3 text-center whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                    cam.status === "RECORD"
                                      ? "bg-[#00c875]/15 text-[#00c875]"
                                      : cam.status === "PARTIAL"
                                        ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                        : "bg-[#e2445c]/15 text-[#e2445c]"
                                  }`}
                                >
                                  {cam.status === "STOPPED" ? "STOPPED (LIVE)" : cam.status}
                                </span>
                              </td>
                              <td className="py-1.5 px-3 text-center tabular-nums text-[#00c875] whitespace-nowrap">
                                {formatMinsToHm(cam.upM)}
                              </td>
                              <td
                                className={`py-1.5 px-3 text-center tabular-nums whitespace-nowrap ${
                                  cam.dnM > 0 ? "text-[#e2445c]" : "text-slate-400"
                                }`}
                              >
                                {formatMinsToHm(cam.dnM)}
                              </td>
                              <td className="py-1.5 px-3.5 text-center tabular-nums whitespace-nowrap">
                                <span className={getSlaTextColor(cam.sr)}>
                                  {cam.sr.toFixed(1)}%
                                </span>
                              </td>
                            </tr>
                          ))}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Side-by-Side Daily Breakdown + Incident History */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Daily Breakdown */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-2.5 min-h-[36px] border-b border-slate-100 dark:border-slate-800/80">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Daily Breakdown: {activeTab === "cpu_dvr" ? "CPU – DVR" : "DVR Recording"}
              </span>
              <span className="text-[11px] text-slate-400 font-medium">
                Target SLA: 98.0%
              </span>
            </div>

            <div className="overflow-y-auto max-h-[420px] flex-1">
              <table className="w-full text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#0e172a] text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200/80 dark:border-slate-800">
                  <tr>
                    <th className="py-2 px-3 text-left font-semibold">Date</th>
                    <th className="py-2 px-2.5 text-center font-semibold">
                      {activeTab === "cpu_dvr" ? "Uptime" : "Record"}
                    </th>
                    <th className="py-2 px-2.5 text-center font-semibold">
                      {activeTab === "cpu_dvr" ? "Downtime" : "Not Record"}
                    </th>
                    <th className="py-2 px-2.5 text-center font-semibold">SLA</th>
                    <th className="py-2 px-3 text-center font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {activeDailyBreakdown.map((row) => {
                    const upM = Number(
                      activeTab === "cpu_dvr"
                        ? (row.cpu_dvr_uptime_min ?? row.uptime_min ?? 0)
                        : (row.rec_uptime_min ?? row.uptime_min ?? 0),
                    );
                    const dnM = Number(
                      activeTab === "cpu_dvr"
                        ? (row.cpu_dvr_downtime_min ?? row.downtime_min ?? 0)
                        : (row.rec_downtime_min ?? row.downtime_min ?? 0),
                    );
                    const sr = Number(
                      activeTab === "cpu_dvr"
                        ? (row.cpu_dvr_success_rate ?? row.success_rate ?? 100)
                        : (row.rec_success_rate ?? row.success_rate ?? 100),
                    );
                    const isOk = sr >= 98.0;
                    const isSel = selectedDay === row.day;

                    return (
                      <tr
                        key={row.date}
                        onClick={() =>
                          setSelectedDay((prev) => (prev === row.day ? null : row.day))
                        }
                        className={`cursor-pointer transition-colors ${
                          isSel
                            ? "bg-blue-50/70 dark:bg-blue-950/30"
                            : "hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
                        }`}
                      >
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {row.date}
                          </span>{" "}
                          <span className="text-slate-400 text-[11px]">
                            {row.day_name}
                          </span>
                        </td>
                        <td className="py-2 px-2.5 text-center tabular-nums font-semibold text-[#00c875] whitespace-nowrap">
                          {formatMinsToHm(upM)}
                        </td>
                        <td
                          className={`py-2 px-2.5 text-center tabular-nums font-semibold whitespace-nowrap ${
                            dnM > 0 ? "text-[#e2445c]" : "text-slate-400"
                          }`}
                        >
                          {formatMinsToHm(dnM)}
                        </td>
                        <td className="py-2 px-2.5">
                          <div className="flex items-center justify-center gap-1.5">
                            <div className="w-10 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden shrink-0">
                              <div
                                className={`h-full ${getSlaBarColor(sr)}`}
                                style={{ width: `${Math.min(100, sr)}%` }}
                              />
                            </div>
                            <span className={`tabular-nums font-semibold ${getSlaTextColor(sr)}`}>
                              {sr.toFixed(1)}%
                            </span>
                          </div>
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              isOk
                                ? "bg-[#00c875]/15 text-[#00c875]"
                                : "bg-[#e2445c]/15 text-[#e2445c]"
                            }`}
                          >
                            {isOk ? "Achieved" : "Not Achieved"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                {activeDailyBreakdown.length > 0 && (
                  <tfoot className="sticky bottom-0 z-10 bg-slate-100 dark:bg-[#0e172a] border-t border-slate-200 dark:border-slate-700 font-semibold">
                    <tr>
                      <td className="py-2.5 px-3 text-slate-900 dark:text-white">
                        Total ({activeDailyBreakdown.length} days)
                      </td>
                      <td className="py-2.5 px-2.5 text-center tabular-nums text-[#00c875]">
                        {activeTab === "cpu_dvr" ? d.cpu_dvr_uptime : d.rec_uptime}
                      </td>
                      <td
                        className={`py-2.5 px-2.5 text-center tabular-nums ${
                          (activeTab === "cpu_dvr" ? d.cpu_dvr_offline : d.rec_tidak_merekam) !== "0m"
                            ? "text-[#e2445c]"
                            : "text-slate-400"
                        }`}
                      >
                        {activeTab === "cpu_dvr" ? d.cpu_dvr_offline : d.rec_tidak_merekam}
                      </td>
                      <td
                        className={`py-2.5 px-2.5 text-center tabular-nums ${getSlaTextColor(
                          activeTab === "cpu_dvr" ? cpuPctNum : recPctNum,
                        )}`}
                      >
                        {activeTab === "cpu_dvr" ? d.cpu_dvr_uptime_pct : d.rec_uptime_pct}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            (activeTab === "cpu_dvr" ? cpuPctNum : recPctNum) >= 98.0
                              ? "bg-[#00c875]/15 text-[#00c875]"
                              : "bg-[#e2445c]/15 text-[#e2445c]"
                          }`}
                        >
                          {(activeTab === "cpu_dvr" ? cpuPctNum : recPctNum) >= 98.0
                            ? "Achieved"
                            : "Not Achieved"}
                        </span>
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Incident History */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-2.5 min-h-[36px] border-b border-slate-100 dark:border-slate-800/80">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Incident History:{" "}
                {activeTab === "cpu_dvr" ? "CPU – DVR" : "Recording & Cameras"} (
                {visibleEvents.length})
              </span>
              {selectedDay !== null && (
                <span className="text-[11px] font-semibold text-blue-500">
                  Day {String(selectedDay).padStart(2, "0")}
                </span>
              )}
            </div>

            <div className="overflow-y-auto max-h-[420px] flex-1">
              {visibleEvents.length === 0 ? (
                <div className="h-full min-h-[180px] flex flex-col items-center justify-center p-6 text-center">
                  {activeTab === "recording" && d.rec_tidak_merekam !== "0m" && d.rec_tidak_merekam !== "0h" && selectedDay === null ? (
                    <>
                      <AlertTriangle className="size-8 text-amber-500 mb-2 opacity-80" />
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Caused by CPU &ndash; DVR Link Loss
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 max-w-xs">
                        No standalone recording alerts. Recording downtime ({d.rec_tidak_merekam}) occurred while the DVR link was disconnected.
                      </div>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="size-8 text-[#00c875] mb-2 opacity-80" />
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        All Clear
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        No {activeTab === "cpu_dvr" ? "CPU – DVR" : "recording or camera"} incidents recorded.
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <table className="w-full text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#0e172a] text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200/80 dark:border-slate-800">
                    <tr>
                      <th className="py-2 px-2.5 text-center font-semibold w-9">No.</th>
                      <th className="py-2 px-2.5 text-left font-semibold">Time</th>
                      <th className="py-2 px-2.5 text-left font-semibold">Incident</th>
                      <th className="py-2 px-2.5 text-center font-semibold">Duration</th>
                      <th className="py-2 px-2.5 text-center font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {visibleEvents.map((ev, idx) => {
                      const std = standardizeDvrIncident(ev);
                      const { dateStr, timeStr } = formatIncidentTime(ev.start_time, ev.end_time);
                      const isActive =
                        String(ev.status || "").toLowerCase() === "active" ||
                        String(ev.end_time || "").toLowerCase().includes("now") ||
                        String(ev.end_time || "").toLowerCase().includes("ongoing");

                      return (
                        <tr
                          key={`${ev.start_time}-${idx}`}
                          onClick={() => setSelectedEvent(ev)}
                          className="cursor-pointer hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors group"
                        >
                          <td className="py-2.5 px-2.5 text-center text-slate-400 font-mono">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-2.5 whitespace-nowrap">
                            <div className="font-semibold text-slate-800 dark:text-slate-100">
                              {dateStr}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">
                              {timeStr}
                            </div>
                          </td>
                          <td className="py-2.5 px-2.5">
                            <div className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1">
                              <span>{std.title}</span>
                              <ChevronRight className="size-3 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                            </div>
                            <div className="text-[11px] text-slate-400 line-clamp-1">
                              {std.subtitle}
                            </div>
                          </td>
                          <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 font-mono font-bold text-[11px]">
                              {formatDurationEn(ev.duration)}
                            </span>
                          </td>
                          <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isActive
                                  ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                  : "bg-[#00c875]/15 text-[#00c875]"
                              }`}
                            >
                              {isActive ? "Active" : "Resolved"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Incident Evidence Modal */}
      {selectedEvent && (
        <DVRIncidentDetailModal
          gatewayId={d.id}
          location={d.location || d.id}
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
        />
      )}
    </div>
  );
}
