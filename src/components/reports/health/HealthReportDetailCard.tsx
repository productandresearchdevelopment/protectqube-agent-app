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
  Activity,
  Cpu,
  HardDrive,
  MemoryStick,
  Thermometer,
  AlertTriangle,
  X,
  FileDown,
  Loader2,
  Terminal,
  ChevronRight,
  ChevronDown,
  Maximize2,
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  useHealthReportGatewayDetail,
  useHealthIncidentEvidence,
  IHealthReportEvent,
  exportHealthDetailPdfUrl,
  downloadReportFile,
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

const standardizeHealthIncident = (ev: IHealthReportEvent) => {
  const raw = normalizeDeviceText(ev.title || ev.description || ev.cause || "");
  const low = raw.toLowerCase();
  if (
    low.includes("device offline") ||
    low.includes("telemetry disconnected") ||
    low.includes("telemetry stopped") ||
    low.includes("blackout")
  ) {
    return {
      title: "Device Offline / Telemetry Lost",
      subtitle: "SmartBox stopped reporting telemetry (power loss or total disconnect)",
    };
  }
  if (low.includes("undervoltage") || low.includes("power") || low.includes("adaptor")) {
    return { title: "Power / Voltage Anomaly", subtitle: raw };
  }
  if (low.includes("temp") || low.includes("suhu") || low.includes("overheat")) {
    return { title: "High Operating Temperature", subtitle: raw };
  }
  if (low.includes("storage") || low.includes("disk") || low.includes("flash")) {
    return { title: "Storage Health / Capacity Alert", subtitle: raw };
  }
  return {
    title: raw || "Device System Incident",
    subtitle: normalizeDeviceText(ev.description || ev.cause || ev.category || "Device system event"),
  };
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

/* ─── Trend Tooltip (Avg + Peak) ──────────────────────────────────────────── */

const TrendTooltip = ({ active, payload, label, unit, color }: any) => {
  if (!active || !payload?.length) return null;
  const pt = payload[0]?.payload || {};
  const avgVal = pt.value;
  const peakVal = pt.peak;
  return (
    <div className="bg-slate-900/95 text-white text-[11px] px-2.5 py-2 rounded-lg shadow-lg border border-slate-700 font-sans space-y-1">
      <div className="text-slate-400 text-[10px] tabular-nums font-medium">{label}</div>
      <div className="flex items-center justify-between gap-3 tabular-nums">
        <span className="inline-flex items-center gap-1.5 text-slate-300">
          <span className="size-1.5 rounded-full" style={{ backgroundColor: color }} />
          Avg
        </span>
        <span className="font-bold">
          {avgVal}
          {unit}
        </span>
      </div>
      {peakVal !== undefined && peakVal !== null && (
        <div className="flex items-center justify-between gap-3 tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span
              className="w-2.5 border-t-2 border-dashed"
              style={{ borderColor: color }}
            />
            Peak
          </span>
          <span className="font-bold text-amber-300">
            {peakVal}
            {unit}
          </span>
        </div>
      )}
    </div>
  );
};

/* ─── Interactive Telemetry Trend Inspector Modal ─────────────────────────── */

type TrendMetricKey = "cpu" | "ram" | "storage" | "temp";

interface TrendMetricMeta {
  key: TrendMetricKey;
  title: string;
  shortLabel: string;
  color: string;
  grad: string;
  unit: string;
  domain: [number, number];
  raw: any[];
}

function TelemetryTrendModal({
  location,
  metric,
  initialDay,
  onClose,
}: {
  location?: string;
  metric: TrendMetricMeta;
  initialDay: number | null;
  onClose: () => void;
}) {
  const { minDate, maxDate, initialDate, calYear, calMonth, daysWithData } =
    useMemo(() => {
      const keys = Array.from(
        new Set(
          (metric.raw || [])
            .map((p) => String(p.date_key || "").slice(0, 10))
            .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)),
        ),
      ).sort();
      const minD = keys[0] || "";
      const maxD = keys[keys.length - 1] || "";
      let initD = "";
      if (initialDay !== null) {
        const dd = String(initialDay).padStart(2, "0");
        initD = keys.find((k) => k.endsWith(`-${dd}`)) || "";
      }
      const refStr = maxD || minD;
      const now = new Date();
      const yr = refStr ? parseInt(refStr.slice(0, 4), 10) : now.getFullYear();
      const mo = refStr ? parseInt(refStr.slice(5, 7), 10) - 1 : now.getMonth();
      return {
        minDate: minD,
        maxDate: maxD,
        initialDate: initD,
        calYear: yr,
        calMonth: mo,
        daysWithData: new Set(keys),
      };
    }, [metric.raw, initialDay]);

  const [fromDate, setFromDate] = useState<string>(initialDate || minDate);
  const [toDate, setToDate] = useState<string>(initialDate || maxDate);
  const [pickingEnd, setPickingEnd] = useState<boolean>(false);
  const [calendarOpen, setCalendarOpen] = useState<boolean>(false);
  const [granularity, setGranularity] = useState<"hourly" | "daily">("hourly");

  const isSingleDay = Boolean(fromDate && toDate && fromDate === toDate);
  const isFiltered = Boolean(
    (fromDate && fromDate !== minDate) || (toDate && toDate !== maxDate),
  );

  const formatShortDate = (iso: string) => {
    if (!iso || iso.length < 10) return "-";
    const [y, m, d] = iso.split("-");
    const mName = MONTH_NAMES[parseInt(m, 10) - 1] || m;
    return `${parseInt(d, 10)} ${mName} ${y}`;
  };

  const rangeLabel = !fromDate
    ? "All Period"
    : isSingleDay
      ? formatShortDate(fromDate)
      : `${formatShortDate(fromDate)} – ${formatShortDate(toDate || fromDate)}`;

  const handleDayPick = (iso: string) => {
    if (!pickingEnd) {
      setFromDate(iso);
      setToDate(iso);
      setPickingEnd(true);
    } else {
      if (iso < fromDate) {
        setToDate(fromDate);
        setFromDate(iso);
      } else {
        setToDate(iso);
      }
      setPickingEnd(false);
      setCalendarOpen(false);
    }
  };

  const calendarCells = useMemo(() => {
    const firstDow = new Date(calYear, calMonth, 1).getDay(); // 0=Sun..6=Sat
    const startOffset = (firstDow + 6) % 7; // Monday-first
    const totalDays = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: ({ day: number; iso: string } | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [calYear, calMonth]);

  const series = useMemo(() => {
    const raw = Array.isArray(metric.raw) ? metric.raw : [];
    const filtered = raw.filter((p) => {
      const dk = String(p.date_key || "").slice(0, 10);
      if (!dk) return true;
      if (fromDate && dk < fromDate) return false;
      if (toDate && dk > toDate) return false;
      return true;
    });

    if (granularity === "daily" && !isSingleDay) {
      const byDay = new Map<
        string,
        { label: string; vals: number[]; peaks: number[] }
      >();
      for (const p of filtered) {
        const dk = String(p.date_key || p.day || "");
        const lbl =
          String(p.date || "").split(" ").slice(0, 2).join(" ") || dk;
        if (!byDay.has(dk)) {
          byDay.set(dk, { label: lbl, vals: [], peaks: [] });
        }
        const entry = byDay.get(dk)!;
        const v = Number(p.value || 0);
        entry.vals.push(v);
        entry.peaks.push(Number(p.peak ?? v));
      }
      return Array.from(byDay.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([, b]) => ({
          label: b.label,
          value: Number(
            (b.vals.reduce((s, x) => s + x, 0) / b.vals.length).toFixed(1),
          ),
          peak: Number(Math.max(...b.peaks).toFixed(1)),
        }));
    }

    return filtered.map((p) => {
      const v = Number(Number(p.value || 0).toFixed(1));
      return {
        label: isSingleDay ? p.time || p.date : p.date || p.time || "",
        value: v,
        peak: Number(Number(p.peak ?? v).toFixed(1)),
      };
    });
  }, [metric.raw, fromDate, toDate, granularity, isSingleDay]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#0c1527] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-4xl w-full shadow-2xl overflow-visible animate-in zoom-in-95 duration-150 flex flex-col font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="size-2.5 rounded-full shrink-0"
                style={{ backgroundColor: metric.color }}
              />
              <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-tight truncate">
                {metric.title}
              </h3>
            </div>
            {location && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {location}
              </p>
            )}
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

        {/* Single Control Bar + Chart Only */}
        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Single Interactive Date Range Calendar Picker */}
            <div className="relative flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCalendarOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer tabular-nums"
              >
                <Calendar className="size-3.5 text-[#0073ea] shrink-0" />
                <span>{rangeLabel}</span>
                <ChevronDown
                  className={`size-3.5 text-slate-400 transition-transform ${
                    calendarOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {isFiltered && (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate(minDate);
                    setToDate(maxDate);
                    setPickingEnd(false);
                  }}
                  className="text-xs font-semibold text-[#0073ea] hover:underline cursor-pointer"
                >
                  Reset
                </button>
              )}

              {calendarOpen && (
                <div className="absolute left-0 top-full mt-2 z-50 w-72 rounded-xl bg-white dark:bg-[#0d162c] border border-slate-200 dark:border-slate-700 shadow-xl p-3.5 animate-in fade-in zoom-in-95 duration-100">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {MONTH_NAMES[calMonth]} {calYear}
                    </span>
                    <span className="text-[10px] font-medium text-slate-400">
                      {pickingEnd ? "Pick end date" : "Pick start date"}
                    </span>
                  </div>
                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400 mb-1.5">
                    {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((w) => (
                      <div key={w}>{w}</div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {calendarCells.map((cell, i) => {
                      if (!cell) return <div key={`empty-${i}`} />;
                      const hasData = daysWithData.has(cell.iso);
                      const isStart = cell.iso === fromDate;
                      const isEnd = cell.iso === toDate;
                      const inRange =
                        fromDate &&
                        toDate &&
                        cell.iso > fromDate &&
                        cell.iso < toDate;
                      return (
                        <button
                          key={cell.iso}
                          type="button"
                          disabled={!hasData}
                          onClick={() => handleDayPick(cell.iso)}
                          className={`h-7 rounded-md text-xs font-semibold tabular-nums transition-all ${
                            isStart || isEnd
                              ? "bg-[#0073ea] text-white font-bold shadow-2xs"
                              : inRange
                                ? "bg-blue-500/15 text-[#0073ea] dark:text-blue-300"
                                : hasData
                                  ? "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  : "text-slate-300 dark:text-slate-600 cursor-not-allowed"
                          }`}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setFromDate(minDate);
                        setToDate(maxDate);
                        setPickingEnd(false);
                        setCalendarOpen(false);
                      }}
                      className="font-semibold text-[#0073ea] hover:underline cursor-pointer"
                    >
                      All Period
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPickingEnd(false);
                        setCalendarOpen(false);
                      }}
                      className="font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Legend + Hourly / Daily Toggle */}
            <div className="flex items-center gap-4">
              <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-3 h-0.5 rounded-full"
                    style={{ backgroundColor: metric.color }}
                  />
                  Avg
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-3 border-t-2 border-dashed"
                    style={{ borderColor: metric.color }}
                  />
                  Peak
                </span>
              </div>

              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setGranularity("hourly")}
                  className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                    granularity === "hourly" || isSingleDay
                      ? "bg-white dark:bg-[#0b1325] text-[#0073ea] shadow-2xs"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  Hourly
                </button>
                <button
                  type="button"
                  disabled={isSingleDay}
                  onClick={() => setGranularity("daily")}
                  className={`px-3 py-1 rounded-md transition-all ${
                    isSingleDay
                      ? "text-slate-300 dark:text-slate-600 cursor-not-allowed"
                      : granularity === "daily"
                        ? "bg-white dark:bg-[#0b1325] text-[#0073ea] shadow-2xs cursor-pointer"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  }`}
                >
                  Daily
                </button>
              </div>
            </div>
          </div>

          {/* Big Clean Chart */}
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-[#081020] p-4">
            <div className="h-80 w-full">
              {series.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={series}
                    margin={{ top: 8, right: 12, left: -14, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient id={`${metric.grad}Modal`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={metric.color} stopOpacity={0.28} />
                        <stop offset="95%" stopColor={metric.color} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.14} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: "#94a3b8" }}
                      tickLine={false}
                      axisLine={false}
                      minTickGap={24}
                    />
                    <YAxis
                      domain={metric.domain}
                      tick={{ fontSize: 10, fill: "#94a3b8" }}
                      tickLine={false}
                      axisLine={false}
                      unit={metric.unit}
                    />
                    <Tooltip
                      content={
                        <TrendTooltip unit={metric.unit} color={metric.color} />
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke={metric.color}
                      strokeWidth={2.2}
                      fill={`url(#${metric.grad}Modal)`}
                      dot={series.length <= 16 ? { r: 3, fill: metric.color } : false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="peak"
                      stroke={metric.color}
                      strokeWidth={1.6}
                      strokeDasharray="4 3"
                      strokeOpacity={0.75}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  No telemetry data recorded for the selected date range.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Executive Incident Evidence Modal (Matching Cellular & DVR) ─────────── */

function HealthIncidentDetailModal({
  gatewayId,
  location,
  event,
  onClose,
}: {
  gatewayId: string;
  location?: string;
  event: IHealthReportEvent;
  onClose: () => void;
}) {
  const std = standardizeHealthIncident(event);
  const isStillActive =
    (event.status || "").toLowerCase() === "active" ||
    /ongoing|now|present/i.test(event.end_time || "");

  const { data: evidence, isLoading } = useHealthIncidentEvidence(
    gatewayId,
    event.start_time || null,
    isStillActive ? null : event.end_time || null,
  );

  const sysLogs = evidence?.system_logs || [];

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
                {std.title}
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
              {event.category || "Device System"}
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
              : evidence?.evidence_summary ||
                normalizeDeviceText(event.description || event.cause || std.subtitle)}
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
                  No additional device log lines recorded within this window.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Main Component (Pixel-Matched to Cellular & DVR Report Detail Cards) ── */

interface HealthReportDetailCardProps {
  gatewayId: string | null;
  dateRange?: string;
  onClose?: () => void;
}

export function HealthReportDetailCard({
  gatewayId,
  dateRange,
  onClose,
}: HealthReportDetailCardProps) {
  const { data: d, isLoading } = useHealthReportGatewayDetail(gatewayId, dateRange);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const [activeIncident, setActiveIncident] = useState<IHealthReportEvent | null>(null);
  const [expandedMetric, setExpandedMetric] = useState<TrendMetricKey | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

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

  const filteredEvents = useMemo(() => {
    const all = d?.events || [];
    if (selectedDay === null) return all;
    if (activeMonth) {
      return filterAndClipEventsForDay(all, selectedDay, activeMonth);
    }
    return all.filter((ev) => {
      const ds = ev.date_str || (ev.start_time || "").slice(0, 10);
      return ds.endsWith(`-${String(selectedDay).padStart(2, "0")}`);
    });
  }, [d?.events, selectedDay, activeMonth]);

  const { cpuSeries, ramSeries, sdSeries, tempSeries } = useMemo(() => {
    const build = (pts?: any[]) => {
      const arr = Array.isArray(pts) ? pts : [];
      const filtered =
        selectedDay !== null
          ? arr.filter((p) => {
              if (p.day !== undefined && Number(p.day) === selectedDay) return true;
              const dk = String(p.date_key || p.date || "");
              return dk.endsWith(`-${String(selectedDay).padStart(2, "0")}`);
            })
          : arr;
      return filtered.map((p) => {
        const v = Number(Number(p.value || 0).toFixed(1));
        return {
          label: selectedDay !== null ? p.time || p.date : p.date || p.time || "",
          value: v,
          peak: Number(Number(p.peak ?? v).toFixed(1)),
          min: Number(Number(p.min ?? v).toFixed(1)),
        };
      });
    };
    return {
      cpuSeries: build(d?.cpu_trend),
      ramSeries: build(d?.ram_trend),
      sdSeries: build(d?.sd_trend),
      tempSeries: build(d?.temp_trend),
    };
  }, [d?.cpu_trend, d?.ram_trend, d?.sd_trend, d?.temp_trend, selectedDay]);

  const handleExportPdf = async () => {
    if (!gatewayId) return;
    try {
      setIsExportingPdf(true);
      const url = exportHealthDetailPdfUrl(gatewayId, dateRange);
      const locSlug = (d?.location || gatewayId)
        .replace(/[^\w\s-]/g, "")
        .trim()
        .replace(/\s+/g, "_");
      await downloadReportFile(url, `Health_Detail_${locSlug}.pdf`);
    } catch (err) {
      console.error("Export health detail PDF error:", err);
    } finally {
      setIsExportingPdf(false);
    }
  };

  if (!gatewayId) return null;

  if (isLoading || !d) {
    return (
      <div className="bg-white dark:bg-[#070e1d] rounded-2xl border border-slate-200 dark:border-slate-800/90 shadow-sm p-8 flex items-center justify-center gap-2.5 text-sm text-slate-500">
        <Loader2 className="size-4 animate-spin text-[#0073ea]" />
        Loading device health report...
      </div>
    );
  }

  const isWhite =
    (d.type || "").toLowerCase().includes("putih") ||
    (d.type || "").toLowerCase().includes("white");
  const isOnline =
    !d.is_offline && (d.status || "").toLowerCase() !== "offline";
  const uptimeNum =
    parseFloat(String(d.uptime_pct || "0").replace("%", "")) || 0;
  const sdLife = Number(d.sd_life_pct ?? 0);
  const sdStatus = d.sd_health_status || "Good";
  const tempAvg = Number(d.temp_avg ?? 0);
  const tempMax = Number(d.temp_max ?? 0);
  const totalIncidents = (d.events || []).length;
  const effectivePeriodStr = d.period || dateRange || "-";

  return (
    <div className="bg-white dark:bg-[#070e1d] text-slate-800 dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-800/90 shadow-sm p-4 sm:p-5 space-y-4 font-sans">
      {/* 1. Clean Minimal Header (Identical to Cellular & DVR) */}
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
                Device Status
              </div>
              <div className="text-xs font-semibold mt-0.5 flex items-center gap-1.5">
                <span
                  className={`size-1.5 rounded-full ${
                    isOnline ? "bg-[#00c875]" : "bg-[#e2445c]"
                  }`}
                />
                <span className={isOnline ? "text-[#00c875]" : "text-[#e2445c]"}>
                  {isOnline ? "Online" : "Offline"}
                </span>
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                CPU
              </div>
              <div
                className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5 truncate"
                title={d.cpu_spec || "-"}
              >
                {d.cpu_spec || "-"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                RAM
              </div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums mt-0.5 truncate">
                {d.ram_spec || "-"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Storage
              </div>
              <div
                className="text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums mt-0.5 truncate"
                title={d.sd_spec || "-"}
              >
                {d.sd_spec || "-"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Modem
              </div>
              <div
                className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5 truncate"
                title={d.modem_spec || "-"}
              >
                {d.modem_spec || "-"}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Row 1 (Device Uptime Hero + Storage/Health/Temp compact cards) + Row 2 (4 compact tiles) */}
        <div className="lg:col-span-8 flex flex-col gap-3">
          {/* Row 1: Left = Device Uptime Hero | Right = Storage Usage, Storage Health, Temperature tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Hero: Device Uptime (Uptime & Downtime only) */}
            <div className="rounded-xl border border-blue-500/40 bg-blue-50/35 dark:bg-blue-950/20 p-4 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="size-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                    <Activity className="size-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Device Uptime
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Availability &amp; Target 98.0%
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div
                    className={`text-2xl font-extrabold tracking-tight tabular-nums leading-none ${getSlaTextColor(uptimeNum)}`}
                  >
                    {d.uptime_pct || "-"}
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-1">
                    {uptimeNum >= 98.0 ? "Achieved" : "Not Achieved"}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5 mt-3.5">
                <div className="rounded-lg bg-white dark:bg-[#070e1d] border border-slate-200/70 dark:border-slate-800 px-3 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Uptime
                  </div>
                  <div className="text-sm font-bold tabular-nums text-[#00c875] mt-0.5">
                    {d.uptime_duration || "-"}
                  </div>
                </div>
                <div className="rounded-lg bg-white dark:bg-[#070e1d] border border-slate-200/70 dark:border-slate-800 px-3 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Downtime
                  </div>
                  <div
                    className={`text-sm font-bold tabular-nums mt-0.5 ${
                      d.downtime_duration &&
                      d.downtime_duration !== "0m" &&
                      d.downtime_duration !== "0h"
                        ? "text-[#e2445c]"
                        : "text-slate-400"
                    }`}
                  >
                    {d.downtime_duration || "0m"}
                  </div>
                </div>
              </div>
            </div>

            {/* Right beside Device Uptime: CPU (Avg Usage + Avg Temp) & Storage (Avg Usage + Health) */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] p-3.5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <span>CPU</span>
                  <Cpu className="size-3.5 text-blue-500 shrink-0" />
                </div>
                <div className="mt-2">
                  <div
                    className={`text-lg font-extrabold tracking-tight tabular-nums leading-tight ${
                      Number(d.cpu_avg || 0) >= 80
                        ? "text-[#e2445c]"
                        : Number(d.cpu_avg || 0) >= 60
                          ? "text-[#fdab3d]"
                          : "text-slate-900 dark:text-white"
                    }`}
                  >
                    {d.cpu_avg}%
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Avg Usage
                  </div>
                </div>
                <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/70 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Avg Temp</span>
                  <span
                    className={`font-bold tabular-nums ${
                      tempAvg >= 70
                        ? "text-[#e2445c]"
                        : tempAvg >= 60
                          ? "text-[#fdab3d]"
                          : "text-[#00c875]"
                    }`}
                  >
                    {tempAvg}&deg;C
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] p-3.5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <span>Storage</span>
                  <HardDrive className="size-3.5 text-amber-500 shrink-0" />
                </div>
                <div className="mt-2">
                  <div
                    className={`text-lg font-extrabold tracking-tight tabular-nums leading-tight ${
                      Number(d.sd_avg || 0) >= 90
                        ? "text-[#e2445c]"
                        : Number(d.sd_avg || 0) >= 75
                          ? "text-[#fdab3d]"
                          : "text-slate-900 dark:text-white"
                    }`}
                  >
                    {d.sd_avg}%
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Avg Usage
                  </div>
                </div>
                <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/70 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Health</span>
                  <span
                    className={`font-bold tabular-nums ${
                      sdLife >= 90
                        ? "text-[#00c875]"
                        : sdLife >= 75
                          ? "text-[#fdab3d]"
                          : "text-[#e2445c]"
                    }`}
                  >
                    {sdLife}% ({sdStatus})
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Row 2: 3 Clean Telemetry Tiles (Period, Avg RAM, Total Incidents) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                <span>Avg RAM</span>
                <MemoryStick className="size-3.5 text-teal-500" />
              </div>
              <div className="mt-2">
                <div
                  className={`text-base font-extrabold tracking-tight tabular-nums leading-tight ${
                    Number(d.ram_avg || 0) >= 85
                      ? "text-[#e2445c]"
                      : Number(d.ram_avg || 0) >= 70
                        ? "text-[#fdab3d]"
                        : "text-slate-900 dark:text-white"
                  }`}
                >
                  {d.ram_avg}%
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Memory Usage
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
                  className={`text-base font-extrabold tracking-tight tabular-nums leading-tight ${
                    totalIncidents > 0 ? "text-amber-500" : "text-[#00c875]"
                  }`}
                >
                  {totalIncidents}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Device &amp; System
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Unified Analytics Container (Identical to Cellular & DVR) */}
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/40 dark:bg-[#091122] p-3.5 sm:p-4 space-y-4">
        {/* Full-Width Daily Uptime & Downtime Bar Chart */}
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Daily Uptime &amp; Downtime: Device System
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
                ? Number(row!.cpu_modem_uptime_min ?? row!.uptime_min ?? 0)
                : 0;
              const dnM = hasData
                ? Number(row!.cpu_modem_downtime_min ?? row!.downtime_min ?? 0)
                : 0;
              const totM = Math.max(upM + dnM, 1);
              const dnPct =
                hasData && dnM > 0 ? Math.max(8, Math.min(100, (dnM / totM) * 100)) : 0;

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
                        <div className="w-full bg-[#00c875] flex-1" />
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
              Click a date (01 &ndash; {periodInfo.daysInMonth}) to filter incidents and hourly trends.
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
                Daily Breakdown: Device Uptime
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
                      const upMin = Number(r.cpu_modem_uptime_min ?? r.uptime_min ?? 0);
                      const downMin = Number(r.cpu_modem_downtime_min ?? r.downtime_min ?? 0);
                      const sr = Number(
                        Number(r.cpu_modem_success_rate ?? r.success_rate ?? 100).toFixed(1),
                      );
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
                            {formatMinsToHm(upMin)}
                          </td>
                          <td
                            className={`py-2 px-2.5 text-center font-semibold whitespace-nowrap ${
                              downMin > 0 ? "text-[#e2445c]" : "text-slate-400"
                            }`}
                          >
                            {formatMinsToHm(downMin)}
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
                              <span
                                className={`font-bold ${
                                  ok ? "text-[#00c875]" : sr >= 95 ? "text-[#fdab3d]" : "text-[#e2445c]"
                                }`}
                              >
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
                Incident History: Device &amp; System ({filteredEvents.length})
              </span>
              <span className="text-[10px] text-slate-400">
                Click row for evidence
              </span>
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
                          No device or system incidents recorded.
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredEvents.map((ev, idx) => {
                      const std = standardizeHealthIncident(ev);
                      const { dateStr, timeStr } = formatIncidentTime(ev.start_time, ev.end_time);
                      const isActive =
                        (ev.status || "").toLowerCase() === "active" ||
                        /ongoing|now|present/i.test(ev.end_time || "");
                      return (
                        <tr
                          key={`${ev.start_time}-${idx}`}
                          onClick={() => setActiveIncident(ev)}
                          className="hover:bg-blue-50/50 dark:hover:bg-blue-950/20 transition-colors cursor-pointer group"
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
                            <div className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1">
                              <span className="truncate max-w-[200px]">{std.title}</span>
                              <ChevronRight className="size-3 text-slate-300 group-hover:text-[#0073ea] shrink-0 transition-colors" />
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                              {std.subtitle}
                            </div>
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

        {/* 2x2 Real Hourly Telemetry Trend Charts — Bottom Section (Avg Solid + Peak Dashed + View Details Modal) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            {
              key: "cpu" as TrendMetricKey,
              title: "CPU Load (%)",
              series: cpuSeries,
              color: "#0073ea",
              grad: "healthCpuGrad",
              unit: "%",
              domain: [0, 100] as [number, number],
              avgVal: `${d.cpu_avg}%`,
              peakVal: `${d.cpu_max}%`,
            },
            {
              key: "ram" as TrendMetricKey,
              title: "RAM Usage (%)",
              series: ramSeries,
              color: "#14b8a6",
              grad: "healthRamGrad",
              unit: "%",
              domain: [0, 100] as [number, number],
              avgVal: `${d.ram_avg}%`,
              peakVal: `${d.ram_max}%`,
            },
            {
              key: "storage" as TrendMetricKey,
              title: "Storage Usage (%)",
              series: sdSeries,
              color: "#f59e0b",
              grad: "healthSdGrad",
              unit: "%",
              domain: [0, 100] as [number, number],
              avgVal: `${d.sd_avg}%`,
              peakVal: `${d.sd_max}%`,
            },
            {
              key: "temp" as TrendMetricKey,
              title: "CPU Temperature (°C)",
              series: tempSeries,
              color: "#e2445c",
              grad: "healthTempGrad",
              unit: "°C",
              domain: [20, 100] as [number, number],
              avgVal: `${tempAvg}°C`,
              peakVal: `${tempMax}°C`,
            },
          ].map((chart) => (
            <div
              key={chart.title}
              className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1325] p-3.5"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="size-2 rounded-full shrink-0"
                    style={{ backgroundColor: chart.color }}
                  />
                  <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {chart.title}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                  <span>
                    Avg <strong className="text-slate-700 dark:text-slate-200">{chart.avgVal}</strong>
                  </span>
                  <span>&middot;</span>
                  <span>
                    Peak <strong className="text-slate-700 dark:text-slate-200">{chart.peakVal}</strong>
                  </span>
                  {selectedDay !== null && (
                    <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-[#0073ea] font-semibold">
                      Day {String(selectedDay).padStart(2, "0")}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setExpandedMetric(chart.key)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 hover:bg-blue-500/15 dark:bg-slate-800 dark:hover:bg-blue-500/20 text-slate-600 hover:text-[#0073ea] dark:text-slate-300 dark:hover:text-[#00d2ff] transition-colors cursor-pointer"
                    title="Inspect detailed trend"
                  >
                    <Maximize2 className="size-2.5" />
                    <span>Details</span>
                  </button>
                </div>
              </div>
              <div className="h-32 w-full">
                {chart.series.length > 1 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={chart.series}
                      margin={{ top: 4, right: 6, left: -22, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id={chart.grad} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={chart.color} stopOpacity={0.28} />
                          <stop offset="95%" stopColor={chart.color} stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 9, fill: "#94a3b8" }}
                        tickLine={false}
                        axisLine={false}
                        minTickGap={28}
                      />
                      <YAxis
                        domain={chart.domain}
                        tick={{ fontSize: 9, fill: "#94a3b8" }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip content={<TrendTooltip unit={chart.unit} color={chart.color} />} />
                      <Area
                        type="monotone"
                        dataKey="value"
                        stroke={chart.color}
                        strokeWidth={2}
                        fill={`url(#${chart.grad})`}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="peak"
                        stroke={chart.color}
                        strokeWidth={1.3}
                        strokeDasharray="3 3"
                        strokeOpacity={0.65}
                        dot={false}
                        isAnimationActive={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-[11px] text-slate-400">
                    No hourly samples recorded for this selection
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Telemetry Trend Inspector Modal (Single Metric Only) */}
      {expandedMetric && (() => {
        const modalMetrics: Record<TrendMetricKey, TrendMetricMeta> = {
          cpu: {
            key: "cpu",
            title: "CPU Load (%)",
            shortLabel: "CPU Load",
            color: "#0073ea",
            grad: "healthCpuGrad",
            unit: "%",
            domain: [0, 100],
            raw: d.cpu_trend || [],
          },
          ram: {
            key: "ram",
            title: "RAM Usage (%)",
            shortLabel: "RAM Usage",
            color: "#14b8a6",
            grad: "healthRamGrad",
            unit: "%",
            domain: [0, 100],
            raw: d.ram_trend || [],
          },
          storage: {
            key: "storage",
            title: "Storage Usage (%)",
            shortLabel: "Storage",
            color: "#f59e0b",
            grad: "healthSdGrad",
            unit: "%",
            domain: [0, 100],
            raw: d.sd_trend || [],
          },
          temp: {
            key: "temp",
            title: "CPU Temperature (°C)",
            shortLabel: "CPU Temp",
            color: "#e2445c",
            grad: "healthTempGrad",
            unit: "°C",
            domain: [20, 100],
            raw: d.temp_trend || [],
          },
        };
        return (
          <TelemetryTrendModal
            location={d.location}
            metric={modalMetrics[expandedMetric]}
            initialDay={selectedDay}
            onClose={() => setExpandedMetric(null)}
          />
        );
      })()}

      {/* Incident Evidence Modal */}
      {activeIncident && (
        <HealthIncidentDetailModal
          gatewayId={gatewayId}
          location={d.location}
          event={activeIncident}
          onClose={() => setActiveIncident(null)}
        />
      )}
    </div>
  );
}
