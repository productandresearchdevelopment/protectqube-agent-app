"use client";

import React, { useState, useMemo, useEffect } from "react";
import { MonthSwitcher } from "@/components/reports/MonthSwitcher";
import {
  parseReportDateRangeMonths,
  extractMonthKeyFromDateStr,
} from "@/utils/reportMonthRange";
import {
  FileSpreadsheet,
  Calendar,
  Cpu,
  Wifi,
  XCircle,
  CheckCircle2,
  Clock,
  Radio,
  Signal,
  Thermometer,
  AlertCircle,
  AlertTriangle,
  X,
  FileDown,
  Loader2,
  ExternalLink,
  Database,
  History,
} from "lucide-react";
import {
  useCellularReportGatewayDetail,
  useCellularIncidentEvidence,
  exportCellularDetailPdfUrl,
  downloadReportFile,
} from "@/store/api/monitoring";
import { SmartBoxIsometricIllustration } from "@/components/ui/SmartBoxIllustration";
import { parseReportPeriod, MONTH_NAMES } from "@/lib/reportPeriodUtils";

const formatDurationEn = (dur?: string) => {
  if (!dur) return "-";
  return dur
    .replace(/menit/gi, "m")
    .replace(/jam/gi, "h")
    .replace(/detik/gi, "s")
    .trim();
};

const formatMinsToHm = (mins: number) => {
  const totalM = Math.round(mins || 0);
  if (totalM <= 0) return "0m";
  const h = Math.floor(totalM / 60);
  const m = totalM % 60;
  if (h === 0) return `${m}m`;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
};

const getRsrpQuality = (rsrpStr?: string) => {
  if (!rsrpStr || rsrpStr === "-" || rsrpStr === "N/A") return null;
  const num = parseFloat(rsrpStr.replace(/[^\d.-]/g, ""));
  if (isNaN(num) || num === 0) return null;
  if (num >= -80) return { label: "Excellent", color: "text-[#00c875]" };
  if (num >= -90) return { label: "Good", color: "text-[#00c875]" };
  if (num >= -100) return { label: "Fair", color: "text-[#f59e0b]" };
  return { label: "Poor", color: "text-[#e2445c]" };
};

const getPingQuality = (pingStr?: string) => {
  if (!pingStr || pingStr === "-" || pingStr === "N/A") return null;
  const num = parseFloat(pingStr.replace(/[^\d.]/g, ""));
  if (isNaN(num) || num <= 0) return null;
  if (num <= 50) return { label: "Fast", color: "text-[#00c875]" };
  if (num <= 100) return { label: "Normal", color: "text-blue-600 dark:text-blue-400" };
  return { label: "Slow", color: "text-[#f59e0b]" };
};

const formatIncidentEn = (text?: string) => {
  if (!text) return "Normal Operation (No incidents detected)";
  return text
    .replace(
      /Gateway\s+Offline\s*\/\s*Telemetry\s+Stopped/gi,
      "Device Offline",
    )
    .replace(
      /Gateway\s+Offline\s*\/\s*Telemetry\s+Disconnected/gi,
      "Device Offline",
    )
    .replace(
      /Komunikasi\s+Port\s+USB\s+Modem\s+dengan\s+CPU\s+Terputus/gi,
      "Modem USB Disconnected",
    )
    .replace(
      /Koneksi\s+Jaringan\s+Seluler\s+Terputus/gi,
      "Cellular Network Connection Disconnected",
    )
    .replace(/Aliran\s+Data\s+Internet\s+Mati/gi, "No Internet Data")
    .replace(
      /Komunikasi\s+Gateway\s+CPU\s+ke\s+NVR\s+Surveillance\s+Terputus/gi,
      "Device CPU to DVR Communication Lost",
    )
    .replace(/Gateway\s+Offline/gi, "Device Offline")
    .replace(/Gateway\s+CPU/gi, "Device CPU")
    .replace(
      /Kamera\s+Hilang\s+Sinyal\s*\/\s*No\s+Video/gi,
      "Camera Signal Loss / No Video",
    )
    .replace(
      /Kamera\s+Terputus\s*\/\s*Offline/gi,
      "Camera Disconnected / Offline",
    )
    .replace(/Gangguan\s+Jaringan/gi, "Network Disruption")
    .replace(/Gangguan/gi, "Incident")
    .replace(/selama\s+(\d+)\s*Menit/gi, "for $1m")
    .replace(/selama\s+(\d+)\s*Jam\s*(\d+)\s*Menit/gi, "for $1h $2m")
    .replace(/selama\s+(\d+)\s*Jam/gi, "for $1h")
    .replace(/(\d+)\s*Menit/gi, "$1m")
    .replace(/(\d+)\s*Jam/gi, "$1h")
    .replace(
      /Normal\s+Operation\s*\(No incidents detected\)/gi,
      "Normal Operation (No incidents detected)",
    )
      .replace(/\[MODEM-CPU:\s*TERPUTUS\]/gi, "(CPU–Modem Disconnected)")
    .replace(/Operasi\s+Normal/gi, "Normal Operation")
    .trim();
};

const getIncidentSummary = (
  text?: string,
  metric?: string,
): { title: string; subtitle: string } => {
  const raw = (text || "").toLowerCase();
  if (raw.includes("sim not detected") || raw.includes("no sim")) {
    return {
      title: "SIM Not Detected",
      subtitle: "SIM card missing or unreadable by modem",
    };
  }
  if (
    raw.includes("no internet") ||
    raw.includes("csq 99") ||
    raw.includes("aliran data")
  ) {
    return {
      title: "No Internet Data",
      subtitle: "Modem connected, but mobile data or signal lost",
    };
  }
  if (
    raw.includes("modem-cpu") ||
    raw.includes("usb port") ||
    raw.includes("usb communication") ||
    raw.includes("serial") ||
    raw.includes("terputus")
  ) {
    return {
      title: "Modem USB Disconnected",
      subtitle:
        metric === "cellular"
          ? "Cellular down because modem USB link was lost"
          : "Internal USB link between device and modem lost",
    };
  }
  if (raw.includes("voltage") || raw.includes("brownout")) {
    return {
      title: "Power Voltage Drop",
      subtitle: "Unstable power supply or undervoltage detected",
    };
  }
  if (raw.includes("offline") || raw.includes("telemetry")) {
    return {
      title: "Device Offline",
      subtitle: "No data received (power loss or device offline)",
    };
  }
  return {
    title: cleanIncidentTitle(text),
    subtitle: "Click to inspect root cause & evidence",
  };
};

const cleanIncidentTitle = (text?: string) => {
  const formatted = formatIncidentEn(text);
  return formatted
    .replace(/\s+for\s+\d+h\s*\d+m/gi, "")
    .replace(/\s+for\s+\d+h/gi, "")
    .replace(/\s+for\s+\d+m/gi, "")
    .replace(/\s+for\s+\d+s/gi, "")
    .trim();
};

const formatIncidentTime = (startStr?: string, endStr?: string) => {
  if (!startStr) return { dateStr: "-", timeStr: "-" };

  const sClean = startStr.trim();
  const sParts = sClean.split(" ");
  const sDate = sParts[0]; // e.g. "2026-11-12"
  const sTime = sParts[1] ? sParts[1].slice(0, 5) : ""; // "19:25"

  let startDateLabel = sDate;
  if (sDate.includes("-")) {
    const [y, m, d] = sDate.split("-");
    const mIdx = parseInt(m, 10) - 1;
    const monthName = MONTH_NAMES[mIdx] || m;
    startDateLabel = `${parseInt(d, 10)} ${monthName} ${y}`;
  }

  if (
    !endStr ||
    endStr === "-" ||
    endStr.toLowerCase().includes("present") ||
    endStr.toLowerCase().includes("now") ||
    endStr.toLowerCase().includes("ongoing") ||
    endStr.toLowerCase().includes("active") ||
    endStr.toLowerCase().includes("sekarang")
  ) {
    return {
      dateStr: startDateLabel,
      timeStr: sTime ? `${sTime} — Present` : "Present",
    };
  }

  const eClean = endStr.trim();
  const eParts = eClean.split(" ");
  const eDate = eParts[0];
  const eTime = eParts[1] ? eParts[1].slice(0, 5) : "";

  let endDateLabel = eDate;
  if (eDate.includes("-")) {
    const [y, m, d] = eDate.split("-");
    const mIdx = parseInt(m, 10) - 1;
    const monthName = MONTH_NAMES[mIdx] || m;
    endDateLabel = `${parseInt(d, 10)} ${monthName} ${y}`;
  }

  if (sDate === eDate) {
    return {
      dateStr: startDateLabel,
      timeStr:
        sTime && eTime
          ? `${sTime} — ${eTime}`
          : `${sTime || "00:00"} — ${eTime || "23:59"}`,
    };
  } else {
    return {
      dateStr: `${startDateLabel} – ${endDateLabel}`,
      timeStr: sTime && eTime ? `${sTime} — ${eTime}` : "-",
    };
  }
};

const getIncidentScope = (event: any): "cpu_modem" | "cellular" | "both" => {
  const metric = (event.metric || "").toLowerCase().trim();
  if (metric === "cpu_modem") return "cpu_modem";
  if (metric === "cellular") return "cellular";

  const raw = (
    event.category ||
    event.cause ||
    event.description ||
    event.title ||
    ""
  ).toLowerCase();

  if (
    raw.includes("modem-cpu") ||
    raw.includes("usb port") ||
    raw.includes("serial") ||
    raw.includes("modem")
  ) {
    return "cpu_modem";
  }

  if (
    raw.includes("sim") ||
    raw.includes("cellular") ||
    raw.includes("seluler") ||
    raw.includes("carrier") ||
    raw.includes("sinyal") ||
    raw.includes("csq") ||
    raw.includes("rsrp")
  ) {
    return "cellular";
  }

  // Pure gateway-level outages with no specific metric affect both
  return "both";
};

const parseIncidentEvidence = (event: any, gatewayData?: any) => {
  const raw =
    `${event.title || ""} ${event.description || ""} ${event.cause || ""} ${event.category || ""} ${event.metric || ""}`.toLowerCase();

  const startTimeStr = event.start_time || "the incident onset";
  const realProvider = gatewayData?.provider || "-";
  const realSignal = gatewayData?.avg_rsrp || "-";
  const realSimStatus = gatewayData?.sim_status || "-";
  const realModem = gatewayData?.modem || "-";
  const rawEvidence = event.description || event.cause || event.title || "-";

  // 1. Hardware USB CPU–Modem communication loss
  if (
    raw.includes("modem-cpu") ||
    raw.includes("usb port") ||
    raw.includes("usb communication") ||
    raw.includes("serial") ||
    raw.includes("option") ||
    raw.includes("driver") ||
    raw.includes("terputus")
  ) {
    return {
      scope: "CPU – Modem",
      scopeBadgeClass:
        "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30",
      title: "Modem USB Disconnected",
      triggerContext: `At ${startTimeStr}, internal USB communication between the device CPU and cellular modem (${realModem}) was lost. While the device remained powered on, the modem was unreachable until the link recovered.`,
      metrics: [
        { label: "Modem", value: realModem, status: "default" },
        { label: "Interface", value: "Internal USB", status: "default" },
        { label: "Modem Status", value: "Disconnected", status: "danger" },
        {
          label: "Status",
          value: event.status === "Active" ? "Ongoing" : "Recovered",
          status: event.status === "Active" ? "danger" : "success",
        },
      ],
      rootCauseReason:
        "The device processor temporarily lost serial/USB communication with the built-in cellular modem module, typically due to USB bus reset, loose cable/module contact, or modem power drop.",
      impact:
        "Cellular transmission was interrupted until internal CPU–Modem USB communication recovered.",
      rawEvidence,
    };
  }

  // 2. SIM Card issues
  if (
    raw.includes("sim not detected") ||
    raw.includes("no sim") ||
    raw.includes("cpin") ||
    raw.includes("kartu")
  ) {
    return {
      scope: "Cellular Connection",
      scopeBadgeClass:
        "bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30",
      title: "SIM Not Detected",
      triggerContext: `At ${startTimeStr}, the modem failed to detect a valid SIM card, preventing the device from registering on the mobile operator network.`,
      metrics: [
        { label: "Provider", value: "No SIM", status: "danger" },
        { label: "Modem", value: realModem, status: "default" },
        { label: "SIM Status", value: "Not Detected", status: "danger" },
        { label: "Connection", value: "No Service", status: "danger" },
      ],
      rootCauseReason:
        "The modem could not read the SIM card chip — typically caused by a missing SIM, oxidized contacts, or loose placement in the SIM tray.",
      impact:
        "The device could not authenticate on the cellular network during this period.",
      rawEvidence,
    };
  }

  // 3. No Internet Data / CSQ 99
  if (
    raw.includes("no internet") ||
    raw.includes("csq 99") ||
    raw.includes("aliran data") ||
    raw.includes("csq")
  ) {
    return {
      scope: "Cellular Connection",
      scopeBadgeClass:
        "bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30",
      title: "No Internet Data",
      triggerContext: `At ${startTimeStr}, the cellular modem remained connected to the device, but mobile data flow stopped (no carrier service / CSQ 99) until the session reconnected.`,
      metrics: [
        { label: "Provider", value: realProvider, status: "default" },
        { label: "Avg Signal", value: realSignal, status: "default" },
        { label: "SIM Status", value: realSimStatus, status: "default" },
        {
          label: "Data Flow",
          value: event.status === "Active" ? "No Data" : "Recovered",
          status: event.status === "Active" ? "danger" : "success",
        },
      ],
      rootCauseReason:
        "Carrier mobile data session dropped (PPP/QMI disconnect), temporary BTS coverage loss, or inactive/depleted SIM data quota.",
      impact:
        "Cellular internet transmission was paused until the carrier data connection re-established.",
      rawEvidence,
    };
  }

  // 4. Device Offline
  if (
    raw.includes("gateway offline") ||
    raw.includes("device offline") ||
    raw.includes("telemetry disconnected") ||
    raw.includes("telemetry stopped") ||
    raw.includes("offline")
  ) {
    return {
      scope: "Device / Power",
      scopeBadgeClass:
        "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
      title: "Device Offline",
      triggerContext: `At ${startTimeStr}, the device stopped sending telemetry to the central platform until power or connectivity recovered.`,
      metrics: [
        { label: "Provider", value: realProvider, status: "default" },
        { label: "Avg Signal", value: realSignal, status: "default" },
        { label: "SIM Status", value: realSimStatus, status: "default" },
        {
          label: "Connection",
          value: event.status === "Active" ? "Offline" : "Recovered",
          status: event.status === "Active" ? "danger" : "success",
        },
      ],
      rootCauseReason:
        "The device stopped transmitting data entirely, typically indicating a site power outage or complete loss of connectivity.",
      impact:
        "Telemetry and cellular monitoring were paused during this window.",
      rawEvidence,
    };
  }

  // 5. Default Cellular Network Disruption
  return {
    scope: "Cellular Connection",
    scopeBadgeClass:
      "bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30",
    title: cleanIncidentTitle(
      event.title || event.description || "Cellular Network Disconnected",
    ),
    triggerContext: `At ${startTimeStr}, the cellular data connection was interrupted before reconnecting automatically.`,
    metrics: [
      { label: "Provider", value: realProvider, status: "default" },
      { label: "Avg Signal", value: realSignal, status: "default" },
      { label: "SIM Status", value: realSimStatus, status: "default" },
      {
        label: "Connection",
        value: event.status === "Active" ? "Disconnected" : "Recovered",
        status: event.status === "Active" ? "danger" : "success",
      },
    ],
    rootCauseReason:
      "The cellular data connection was temporarily interrupted by the mobile network before returning to normal service.",
    impact:
      "Data packets were temporarily delayed until the cellular connection re-established.",
    rawEvidence,
  };
};

interface IncidentDetailModalProps {
  incident: any;
  gatewayData?: any;
  onClose: () => void;
}

const IncidentDetailModal: React.FC<IncidentDetailModalProps> = ({
  incident,
  gatewayData,
  onClose,
}) => {
  const evidence = parseIncidentEvidence(incident, gatewayData);
  const { data: liveEvidence, isLoading: isLoadingEvidence } =
    useCellularIncidentEvidence(
      gatewayData?.id,
      incident?.start_time,
      incident?.end_time,
    );

  const isStillActive =
    incident.status === "Active" ||
    incident.end_time === "-" ||
    incident.end_time?.toLowerCase().includes("sekarang") ||
    incident.end_time?.toLowerCase().includes("present") ||
    incident.end_time?.toLowerCase().includes("ongoing");

  const sysLogs = liveEvidence?.system_logs || [];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#0c1527] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full max-h-[88vh] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Clean Header: Title, Scope & Status */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-base text-slate-900 dark:text-white leading-tight">
                {evidence.title}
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
              {evidence.scope}
              {gatewayData?.location ? ` · ${gatewayData.location}` : ""}
            </p>
          </div>
          <button
            onClick={onClose}
            className="size-7 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* 2. Scrollable Body: Time Strip + Cause + Last Telemetry Data + Real System Log Evidence */}
        <div className="p-5 space-y-4 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700">
          {/* Compact 3-Column Time Strip */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800/70">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">
                Start
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 font-mono mt-0.5 block">
                {incident.start_time || "-"}
              </span>
            </div>
            <div className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800/70">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">
                End
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 font-mono mt-0.5 block">
                {isStillActive ? "Ongoing" : incident.end_time || "-"}
              </span>
            </div>
            <div className="px-3 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
              <span className="text-[10px] uppercase tracking-wider text-amber-600 dark:text-amber-400 font-semibold block">
                Duration
              </span>
              <span className="text-xs font-extrabold text-[#f59e0b] font-mono mt-0.5 block">
                {formatDurationEn(incident.duration)}
              </span>
            </div>
          </div>

          {/* Real Structured Evidence (matching Cellular Menu style — zero made-up prose) */}
          <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#081020] border border-slate-200/80 dark:border-slate-700/70 text-xs font-mono text-slate-700 dark:text-slate-300 break-words leading-relaxed">
            <span className="font-sans font-bold text-slate-500 dark:text-slate-400 mr-1.5">
              Evidence:
            </span>
            {isLoadingEvidence
              ? "Loading incident evidence..."
              : liveEvidence?.evidence_summary ||
                formatIncidentEn(evidence.rawEvidence)}
          </div>

          {/* System Logs (Real Cellular/Modem Logs around Incident Window) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                System Logs
              </span>
              {sysLogs.length > 0 && (
                <span className="text-[10px] font-mono text-slate-400">
                  {sysLogs.length} log {sysLogs.length === 1 ? "line" : "lines"}
                </span>
              )}
            </div>
            <div className="p-3 rounded-xl bg-slate-900 dark:bg-[#070e1d] border border-slate-800 text-[11px] font-mono space-y-1.5 max-h-48 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700">
              {sysLogs.length > 0 ? (
                sysLogs.map((item, idx) => (
                  <div
                    key={idx}
                    className={`break-words leading-relaxed ${
                      item.is_error
                        ? "text-rose-400 font-semibold"
                        : "text-slate-300"
                    }`}
                  >
                    {item.line}
                  </div>
                ))
              ) : (
                <div className="text-slate-300 break-words leading-relaxed">
                  {formatIncidentEn(evidence.rawEvidence)}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface CellularReportDetailCardProps {
  gatewayId: string | null;
  dateRange?: string;
  onClose?: () => void;
}

export const CellularReportDetailCard: React.FC<
  CellularReportDetailCardProps
> = ({ gatewayId, dateRange, onClose }) => {
  const { data, isLoading } = useCellularReportGatewayDetail(
    gatewayId,
    dateRange,
  );
  const [selectedBarDay, setSelectedBarDay] = useState<number | null>(null);
  const [dailyViewMetric, setDailyViewMetric] = useState<
    "cpu_modem" | "cellular"
  >("cpu_modem");
  const [selectedEventDate, setSelectedEventDate] = useState<string>("ALL");
  const [selectedIncident, setSelectedIncident] = useState<any | null>(null);
  const [selectedIncidentIndex, setSelectedIncidentIndex] = useState<number>(1);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const handleExportPdf = async () => {
    if (!gatewayId) return;
    try {
      setIsExportingPdf(true);
      const url = exportCellularDetailPdfUrl(gatewayId, dateRange);
      const locName = (data?.location || gatewayId).replace(
        /[^a-zA-Z0-9_-]/g,
        "_",
      );
      await downloadReportFile(url, `Cellular_Detail_${locName}.pdf`);
    } catch (err) {
      console.error("Export cellular detail PDF error:", err);
    } finally {
      setIsExportingPdf(false);
    }
  };
  const [hoveredDay, setHoveredDay] = useState<{
    day: number;
    dayNumStr: string;
    dateKey: string;
    fullDate: string;
    status: "online" | "offline" | "warning" | "future";
    uptimePct: number;
    downtimePct: number;
    visualUpPct?: number;
    visualDownPct?: number;
    eventCount: number;
    totalDurationStr: string;
    isToday: boolean;
    isFuture?: boolean;
  } | null>(null);

  const availableMonths = useMemo(
    () => parseReportDateRangeMonths(dateRange || data?.period, data?.daily_breakdown),
    [dateRange, data?.period, data?.daily_breakdown],
  );
  const [activeMonthIdx, setActiveMonthIdx] = useState(0);
  useEffect(() => {
    setActiveMonthIdx(Math.max(0, availableMonths.length - 1));
    setSelectedBarDay(null);
    setSelectedEventDate("ALL");
  }, [availableMonths]);
  const activeMonth = availableMonths[Math.min(activeMonthIdx, Math.max(0, availableMonths.length - 1))] || availableMonths[0];

  const monthBreakdown = useMemo(() => {
    const raw = data?.daily_breakdown || [];
    if (!activeMonth) return raw;
    return raw.filter((r) => {
      const mKey = extractMonthKeyFromDateStr(r.date);
      return !mKey || mKey === activeMonth.key;
    });
  }, [data?.daily_breakdown, activeMonth]);

  const periodInfo = useMemo(() => {
    const base = parseReportPeriod(data?.period || dateRange);
    if (!activeMonth) return base;
    const isCurrentMonth = activeMonth.todayDay !== null;
    const endDay = monthBreakdown.length > 0
      ? Math.max(...monthBreakdown.map((r) => Number(r.day || 0)))
      : (isCurrentMonth && activeMonth.todayDay ? activeMonth.todayDay : activeMonth.daysInMonth);
    const startDay = monthBreakdown.length > 0
      ? Math.min(...monthBreakdown.map((r) => Number(r.day || 1)))
      : 1;
    return {
      ...base,
      daysInMonth: activeMonth.daysInMonth,
      monthStr: activeMonth.monthShort,
      yearStr: String(activeMonth.year),
      todayDay: activeMonth.todayDay,
      isCurrentMonth,
      startDay,
      endDay,
      effectiveDays: Math.max(endDay, 1),
    };
  }, [data?.period, dateRange, activeMonth, monthBreakdown]);

  // Actual first active day of this gateway in the currently viewed month
  const minActiveDay = useMemo(() => {
    if (monthBreakdown.length > 0) {
      return Math.max(periodInfo.startDay, monthBreakdown[0].day);
    }
    return periodInfo.startDay;
  }, [monthBreakdown, periodInfo.startDay]);

  // Synchronized date selection handler across Timeline, Rincian SLA, and Incident History
  const handleSelectDay = (day: number | null, dateKey?: string) => {
    if (
      day === null ||
      (selectedBarDay === day && (!dateKey || selectedEventDate === dateKey))
    ) {
      setSelectedBarDay(null);
      setSelectedEventDate("ALL");
    } else {
      setSelectedBarDay(day);
      if (dateKey) {
        setSelectedEventDate(dateKey);
      } else {
        const dayNumStr = day < 10 ? `0${day}` : `${day}`;
        setSelectedEventDate(`${dayNumStr} ${periodInfo.monthStr}`);
      }
    }
  };

  const handleDropdownDateChange = (val: string) => {
    setSelectedEventDate(val);
    if (val === "ALL") {
      setSelectedBarDay(null);
    } else {
      const parts = val.trim().split(" ");
      const dNum = parseInt(parts[0], 10);
      if (!isNaN(dNum)) {
        setSelectedBarDay(dNum);
      } else {
        setSelectedBarDay(null);
      }
    }
  };

  // Generate dynamic daily status bar chart items: full month timeline (1 s/d 30/31+), bars only appear for active filtered dates
  const dailyStatusList = useMemo(() => {
    const { daysInMonth, monthStr, yearStr, todayDay, isCurrentMonth } =
      periodInfo;
    const minDay = minActiveDay;
    const maxDay = periodInfo.endDay;
    const breakdown = monthBreakdown;

    const totalDays = Math.max(daysInMonth, maxDay);
    const list = [];
    for (let day = 1; day <= totalDays; day++) {
      const dayNumStr = day < 10 ? `0${day}` : `${day}`;
      const dateKey = `${dayNumStr} ${monthStr}`;
      const fullDate = `${dayNumStr} ${monthStr} ${yearStr}`;

      // Bar is filled only if date is within selected filter range and not a future date
      const isInRange = day >= minDay && day <= maxDay;
      const isFutureDate = Boolean(
        isCurrentMonth && todayDay && day > todayDay,
      );
      const hasBar = isInRange && !isFutureDate;

      const daySla = breakdown.find((r) => r.day === day);

      let status: "online" | "offline" | "future" = !hasBar
        ? "future"
        : "online";
      let uptimePct = 100;
      let downtimePct = 0;
      let visualDownPct = 0;
      let visualUpPct = 100;
      let totalDurationStr = "0m";

      if (hasBar) {
        if (daySla) {
          const isCpu = dailyViewMetric === "cpu_modem";
          const downMin = isCpu
            ? daySla.cpu_modem_downtime_min
            : daySla.cellular_downtime_min;
          const upMin = isCpu
            ? daySla.cpu_modem_uptime_min
            : daySla.cellular_uptime_min;
          const sr = isCpu
            ? daySla.cpu_modem_success_rate
            : daySla.cellular_success_rate;

          const totalObs = upMin + downMin;
          if (totalObs > 0) {
            uptimePct = Number(((upMin / totalObs) * 100).toFixed(1));
            downtimePct = Number(((downMin / totalObs) * 100).toFixed(1));
          } else {
            uptimePct = Number(sr.toFixed(1));
            downtimePct = Number((100 - uptimePct).toFixed(1));
          }

          if (downMin > 0 || downtimePct > 0) {
            status = "offline";
            totalDurationStr = `${Math.round(downMin)}m`;
            if (downtimePct <= 0 && downMin > 0) {
              downtimePct = 0.1;
              uptimePct = 99.9;
            }
            if (uptimePct <= 0) {
              visualDownPct = 100;
              visualUpPct = 0;
            } else {
              // Ensure visible red height (minimum 6%, maximum 95%) so short downtime is clearly visible
              visualDownPct = Math.max(6, Math.min(95, downtimePct));
              visualUpPct = 100 - visualDownPct;
            }
          } else {
            status = "online";
            uptimePct = 100;
            downtimePct = 0;
            visualDownPct = 0;
            visualUpPct = 100;
            totalDurationStr = "0m";
          }
        } else {
          uptimePct = 100;
          downtimePct = 0;
          visualDownPct = 0;
          visualUpPct = 100;
          status = "online";
          totalDurationStr = "0m";
        }
      }

      list.push({
        day,
        dayNumStr,
        dateKey,
        fullDate,
        status,
        uptimePct,
        downtimePct,
        visualUpPct,
        visualDownPct,
        eventCount:
          downtimePct > 0 ||
          (daySla &&
            (dailyViewMetric === "cpu_modem"
              ? daySla.cpu_modem_downtime_min
              : daySla.cellular_downtime_min) > 0)
            ? 1
            : 0,
        totalDurationStr,
        isToday: day === todayDay,
        isFuture: !hasBar,
        isInRange,
      });
    }

    return list;
  }, [data?.daily_breakdown, periodInfo, minActiveDay, dailyViewMetric]);

  // 1. Filter trouble events strictly within the active date range
  const rangeFilteredEvents = useMemo(() => {
    const rawEvents = data?.trouble_events || [];
    const minDay = minActiveDay;
    const maxDay = periodInfo.endDay || periodInfo.effectiveDays;
    const month = periodInfo.monthStr.toLowerCase();
    const targetMonthNum =
      MONTH_NAMES.findIndex((m) => m.toLowerCase() === month) + 1;

    return rawEvents.filter((ev) => {
      const trimmed = (ev.start_time || "").trim();
      if (!trimmed) return true;

      // Handle ISO format: "YYYY-MM-DD ..."
      const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (isoMatch) {
        const dNum = parseInt(isoMatch[3], 10);
        const mNum = parseInt(isoMatch[2], 10);
        if (targetMonthNum > 0 && mNum !== targetMonthNum) {
          return false;
        }
        return dNum >= minDay && dNum <= maxDay;
      }

      // Handle legacy format: "DD MMM YYYY ..."
      const parts = trimmed.split(" ");
      if (parts.length >= 2) {
        const dNum = parseInt(parts[0], 10);
        const mStr = parts[1].toLowerCase().replace(".", "");
        const isSameMonth =
          mStr.startsWith(month.slice(0, 3)) ||
          month.startsWith(mStr.slice(0, 3));
        if (!isNaN(dNum) && isSameMonth) {
          return dNum >= minDay && dNum <= maxDay;
        }
        if (!isNaN(dNum) && !isSameMonth) {
          return false;
        }
      }
      return true;
    });
  }, [
    data?.trouble_events,
    minActiveDay,
    periodInfo.endDay,
    periodInfo.effectiveDays,
    periodInfo.monthStr,
  ]);

  // 2. Filter events matching the active metric card (cpu_modem vs cellular)
  const metricMatchedEvents = useMemo(() => {
    const list = rangeFilteredEvents.filter((ev) => {
      const metric = (ev.metric || "").toLowerCase().trim();
      if (dailyViewMetric === "cellular") {
        if (metric === "cpu_modem") return false;
        if (metric === "cellular") return true;
      } else if (dailyViewMetric === "cpu_modem") {
        if (metric === "cellular") return false;
        if (metric === "cpu_modem") return true;
      }
      const scope = getIncidentScope(ev);
      return scope === "both" || scope === dailyViewMetric;
    });

    // Deduplicate by (start_time, end_time) to guarantee no duplicated rows
    const seen = new Set<string>();
    return list.filter((ev) => {
      const timeKey = `${(ev.start_time || "").trim()}|${(ev.end_time || "").trim()}`;
      if (seen.has(timeKey)) return false;
      seen.add(timeKey);
      return true;
    });
  }, [rangeFilteredEvents, dailyViewMetric]);

  // Exact deduplicated incident count per tab so Tab Bar always shows real difference
  const tabEventCounts = useMemo(() => {
    const countFor = (target: "cpu_modem" | "cellular") => {
      const seen = new Set<string>();
      let n = 0;
      rangeFilteredEvents.forEach((ev) => {
        const metric = (ev.metric || "").toLowerCase().trim();
        let match = false;
        if (target === "cellular") {
          match =
            metric === "cellular" ||
            (metric !== "cpu_modem" &&
              (getIncidentScope(ev) === "both" ||
                getIncidentScope(ev) === "cellular"));
        } else {
          match =
            metric === "cpu_modem" ||
            (metric !== "cellular" &&
              (getIncidentScope(ev) === "both" ||
                getIncidentScope(ev) === "cpu_modem"));
        }
        if (!match) return;
        const timeKey = `${(ev.start_time || "").trim()}|${(ev.end_time || "").trim()}`;
        if (!seen.has(timeKey)) {
          seen.add(timeKey);
          n++;
        }
      });
      return n;
    };
    return {
      cpu_modem: countFor("cpu_modem"),
      cellular: countFor("cellular"),
    };
  }, [rangeFilteredEvents]);

  // Extract distinct dates from metric-matched events for dropdown
  const uniqueDates = useMemo(() => {
    const set = new Set<string>();
    metricMatchedEvents.forEach((ev) => {
      const trimmed = (ev.start_time || "").trim();
      const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
      if (isoMatch) {
        set.add(isoMatch[1]);
        return;
      }
      const parts = trimmed.split(" ");
      if (parts.length >= 2) {
        set.add(`${parts[0]} ${parts[1]}`);
      }
    });
    return Array.from(set);
  }, [metricMatchedEvents]);

  // 3. Filter trouble events by active metric and selected date
  const filteredEvents = useMemo(() => {
    let list = metricMatchedEvents;

    if (selectedBarDay !== null) {
      const dayNumStr =
        selectedBarDay < 10 ? `0${selectedBarDay}` : `${selectedBarDay}`;
      const prefix = `${dayNumStr} ${periodInfo.monthStr}`;
      const mIdx = MONTH_NAMES.findIndex(
        (m) => m.toLowerCase() === periodInfo.monthStr.toLowerCase(),
      );
      const mNum = mIdx !== -1 ? String(mIdx + 1).padStart(2, "0") : "11";
      const isoPrefix = `${periodInfo.yearStr}-${mNum}-${dayNumStr}`;
      const year = Number(periodInfo.yearStr) || new Date().getFullYear();
      const dStart = new Date(year, mIdx, selectedBarDay, 0, 0, 0);
      const dEnd = new Date(year, mIdx, selectedBarDay, 23, 59, 59, 999);

      list = list.filter((ev) => {
        const trimmed = (ev.start_time || "").trim();
        const startMatches =
          trimmed.startsWith(isoPrefix) ||
          trimmed.startsWith(prefix) ||
          trimmed.startsWith(`${selectedBarDay} ${periodInfo.monthStr}`) ||
          (ev.date_str &&
            (ev.date_str === isoPrefix || ev.date_str.startsWith(prefix)));
        if (startMatches) return true;
        if (
          ev.end_time &&
          ev.end_time !== "-" &&
          !ev.end_time.toLowerCase().includes("present")
        ) {
          const st = new Date(trimmed.replace(" ", "T"));
          const et = new Date(ev.end_time.trim().replace(" ", "T"));
          if (!isNaN(st.getTime()) && !isNaN(et.getTime())) {
            return (
              st.getTime() < dEnd.getTime() && et.getTime() > dStart.getTime()
            );
          }
        }
        return false;
      });
    } else if (selectedEventDate !== "ALL") {
      list = list.filter((ev) => {
        const trimmed = (ev.start_time || "").trim();
        return (
          trimmed.startsWith(selectedEventDate) ||
          (ev.date_str && ev.date_str === selectedEventDate)
        );
      });
    }

    // Always sort descending: Active first, then latest start_time on top
    return [...list].sort((a, b) => {
      const aActive =
        a.status === "Active" ||
        a.end_time === "-" ||
        a.end_time?.toLowerCase().includes("now") ||
        a.end_time?.toLowerCase().includes("ongoing") ||
        a.end_time?.toLowerCase().includes("active") ||
        a.end_time?.toLowerCase().includes("present");
      const bActive =
        b.status === "Active" ||
        b.end_time === "-" ||
        b.end_time?.toLowerCase().includes("now") ||
        b.end_time?.toLowerCase().includes("ongoing") ||
        b.end_time?.toLowerCase().includes("active") ||
        b.end_time?.toLowerCase().includes("present");

      if (aActive && !bActive) return -1;
      if (!aActive && bActive) return 1;

      const parseDt = (item: any) => {
        if (typeof item.epoch === "number") return item.epoch * 1000;
        const s = (item.start_time || "").trim();
        const d = new Date(s.replace(" ", "T"));
        return isNaN(d.getTime()) ? 0 : d.getTime();
      };

      return parseDt(b) - parseDt(a);
    });
  }, [
    metricMatchedEvents,
    selectedEventDate,
    selectedBarDay,
    periodInfo.monthStr,
    periodInfo.yearStr,
  ]);

  // Filter Rincian SLA to only show active days between minActiveDay and effectiveDays
  const activeDailyBreakdown = useMemo(() => {
    const allRows = data?.daily_breakdown || [];
    const minDay = minActiveDay;
    const maxDay = periodInfo.effectiveDays;
    return allRows.filter((row) => row.day >= minDay && row.day <= maxDay);
  }, [data?.daily_breakdown, minActiveDay, periodInfo.effectiveDays]);

  // Dynamic top cards metrics responding to timeline selection / active observation period
  const cellularMetrics = useMemo(() => {
    if (selectedBarDay !== null) {
      const dayRow = activeDailyBreakdown.find((r) => r.day === selectedBarDay);
      const dayEvents = filteredEvents;
      if (dayRow) {
        const obsMin =
          dayRow.observation_min ??
          (dayRow.uptime_min ?? 0) + (dayRow.downtime_min ?? 0);
        const upMin =
          dayRow.cpu_modem_uptime_min ?? dayRow.uptime_min ?? obsMin;
        const downMin =
          dayRow.cpu_modem_downtime_min ?? dayRow.downtime_min ?? 0;
        const sr =
          dayRow.cpu_modem_success_rate ??
          dayRow.success_rate ??
          (obsMin > 0 ? (upMin / obsMin) * 100 : 100);

        const netUpMin = dayRow.cellular_uptime_min ?? upMin;
        const netDownMin = dayRow.cellular_downtime_min ?? downMin;
        const netSr = dayRow.cellular_success_rate ?? sr;

        const dayStr = dayRow.date;
        const obsHrs = (obsMin / 60.0).toFixed(1);

        return {
          periodStr: dayStr,
          periodHoursStr: `Total ${obsHrs} Hours`,
          cpuModemUptime: `${Math.floor(upMin / 60)}h ${Math.round(upMin % 60)}m`,
          cpuModemUptimePct: `${sr.toFixed(1)}%`,
          cpuModemOffline: `${Math.floor(downMin / 60)}h ${Math.round(downMin % 60)}m`,
          cpuModemOfflinePct: `${(100.0 - sr).toFixed(1)}%`,
          successRate: `${sr.toFixed(1)}%`,
          successRateChecks: `(1 / 1 day)`,
          networkUptime: `${Math.floor(netUpMin / 60)}h ${Math.round(netUpMin % 60)}m`,
          networkUptimePct: `${netSr.toFixed(1)}%`,
          networkOffline: `${Math.floor(netDownMin / 60)}h ${Math.round(netDownMin % 60)}m`,
          networkOfflinePct: `${(100.0 - netSr).toFixed(1)}%`,
          eventsCount: dayEvents.length,
        };
      }
    }

    const count = activeDailyBreakdown.length;
    let totalObsMin = 0;
    let totalUpMin = 0;
    let totalDownMin = 0;
    let totalNetUpMin = 0;
    let totalNetDownMin = 0;

    activeDailyBreakdown.forEach((r) => {
      const obs =
        r.observation_min ?? (r.uptime_min ?? 0) + (r.downtime_min ?? 0);
      totalObsMin += obs;
      totalUpMin += r.cpu_modem_uptime_min ?? r.uptime_min ?? obs;
      totalDownMin += r.cpu_modem_downtime_min ?? r.downtime_min ?? 0;
      totalNetUpMin += r.cellular_uptime_min ?? r.uptime_min ?? obs;
      totalNetDownMin += r.cellular_downtime_min ?? r.downtime_min ?? 0;
    });

    const avgSr =
      totalObsMin > 0
        ? (totalUpMin / totalObsMin) * 100
        : data?.cpu_modem_uptime_pct
          ? parseFloat(data.cpu_modem_uptime_pct)
          : 100;
    const avgNetSr =
      totalObsMin > 0
        ? (totalNetUpMin / totalObsMin) * 100
        : data?.network_uptime_pct
          ? parseFloat(data.network_uptime_pct)
          : 100;

    const firstDay = activeDailyBreakdown[0];
    const lastDay = activeDailyBreakdown[activeDailyBreakdown.length - 1];
    const activeRangeStr =
      firstDay && lastDay && firstDay.date !== lastDay.date
        ? `${firstDay.date} - ${lastDay.date}`
        : firstDay?.date || periodInfo.effectivePeriodStr;

    const totalObsHrs = (totalObsMin / 60.0).toFixed(1);

    return {
      periodStr: activeRangeStr,
      periodHoursStr: data?.period_hours || `Total ${totalObsHrs} Hours`,
      cpuModemUptime:
        data?.cpu_modem_uptime ||
        `${Math.floor(totalUpMin / 60)}h ${Math.round(totalUpMin % 60)}m`,
      cpuModemUptimePct: `${avgSr.toFixed(1)}%`,
      cpuModemOffline:
        data?.cpu_modem_offline ||
        `${Math.floor(totalDownMin / 60)}h ${Math.round(totalDownMin % 60)}m`,
      cpuModemOfflinePct: `${(100.0 - avgSr).toFixed(1)}%`,
      successRate: `${avgSr.toFixed(1)}%`,
      successRateChecks: `(${count} / ${count} days)`,
      networkUptime:
        data?.network_uptime ||
        `${Math.floor(totalNetUpMin / 60)}h ${Math.round(totalNetUpMin % 60)}m`,
      networkUptimePct: `${avgNetSr.toFixed(1)}%`,
      networkOffline:
        data?.network_offline ||
        `${Math.floor(totalNetDownMin / 60)}h ${Math.round(totalNetDownMin % 60)}m`,
      networkOfflinePct: `${(100.0 - avgNetSr).toFixed(1)}%`,
      eventsCount: metricMatchedEvents.length,
    };
  }, [
    selectedBarDay,
    activeDailyBreakdown,
    filteredEvents,
    metricMatchedEvents.length,
    data,
    periodInfo.effectivePeriodStr,
  ]);

  // When a day bar is clicked, filter Rincian SLA to only that day; otherwise show all active days up to today
  const displayedBreakdown = useMemo(() => {
    if (selectedBarDay !== null) {
      return activeDailyBreakdown.filter((r) => r.day === selectedBarDay);
    }
    return activeDailyBreakdown;
  }, [activeDailyBreakdown, selectedBarDay]);

  // Compute footer summary dynamically for displayed rows
  const displayedSummary = useMemo(() => {
    const isCpu = dailyViewMetric === "cpu_modem";
    const count = displayedBreakdown.length;
    if (count === 0) return null;

    let totalUptime = 0;
    let totalDowntime = 0;
    displayedBreakdown.forEach((r) => {
      totalUptime += isCpu ? r.cpu_modem_uptime_min : r.cellular_uptime_min;
      totalDowntime += isCpu
        ? r.cpu_modem_downtime_min
        : r.cellular_downtime_min;
    });

    const totalObs = totalUptime + totalDowntime;
    const avgSuccessRate = totalObs > 0 ? (totalUptime / totalObs) * 100 : 0;
    const isSuccess = avgSuccessRate >= 98.0;

    return {
      count,
      totalObs,
      totalUptime,
      totalDowntime,
      avgSuccessRate,
      isSuccess,
    };
  }, [displayedBreakdown, dailyViewMetric]);

  if (!gatewayId) return null;

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-[#070e1d] text-slate-800 dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-800/90 shadow-xl p-8 flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-500 text-sm">
          <div className="size-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <span>Loading device performance data...</span>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-white dark:bg-[#070e1d] rounded-2xl border border-slate-200 dark:border-slate-800/90 shadow-xl p-6 text-center text-slate-500 dark:text-slate-400 text-sm">
        Performance data for device {gatewayId} not found.
      </div>
    );
  }

  const d = data;
  const isWhite = (d.type || "").includes("Putih");
  const isOffline = (d.status || "").toLowerCase() === "offline";

  return (
    <div className="bg-white dark:bg-[#070e1d] text-slate-800 dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-800/90 shadow-xl p-4 sm:p-5 space-y-4 font-sans transition-all duration-300">
      {/* 1. Clean Minimal Header */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight truncate">
            {d.location || d.id}
          </h2>
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
              isOffline
                ? "bg-rose-500/15 text-[#e2445c]"
                : "bg-[#00c875]/15 text-[#00c875]"
            }`}
          >
            {d.status}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={isExportingPdf}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all shadow-xs ${
              isExportingPdf
                ? "bg-blue-500/20 text-[#0073ea] dark:text-[#00d2ff] border-blue-500/40 cursor-wait"
                : "bg-blue-500/10 hover:bg-blue-500/20 text-[#0073ea] dark:text-[#00d2ff] border-blue-500/30 cursor-pointer active:scale-95"
            }`}
            title="Export Device Report to PDF"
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
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
              title="Close"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Top Section: Device Profile & Bento Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
        {/* Left Column (xl:col-span-4): Clean Device Profile */}
        <div className="xl:col-span-4 bg-white dark:bg-[#0a1224] border border-slate-200/90 dark:border-slate-800/90 rounded-2xl p-4 flex flex-col justify-between gap-4 shadow-xs">
          {/* Top Identity: SmartBox Illustration + Full Location Name */}
          <div className="flex items-center gap-3.5">
            <div className="shrink-0">
              <SmartBoxIsometricIllustration isWhite={isWhite} />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <h3
                className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2"
                title={d.location}
              >
                {d.location}
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="text-[11px] text-slate-500 dark:text-slate-400 font-mono"
                  title={d.id}
                >
                  {d.id}
                </span>
                <span className="text-slate-300 dark:text-slate-700">&middot;</span>
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  {isWhite ? "SmartBox White" : "SmartBox Black"}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom 2x3 Spec Grid */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-3.5 border-t border-slate-100 dark:border-slate-800/80">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-semibold">
                Client
              </div>
              <div
                className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate mt-0.5"
                title={d.customer || "-"}
              >
                {d.customer || "-"}
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-semibold">
                Provider
              </div>
              <div
                className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate mt-0.5"
                title={d.provider || "-"}
              >
                {d.provider || "-"}
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-semibold">
                Modem
              </div>
              <div
                className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate mt-0.5"
                title={d.modem || "-"}
              >
                {d.modem || "-"}
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-semibold">
                SIM Status
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={`size-2 rounded-full shrink-0 ${
                    isOffline || (d.sim_status || "").toLowerCase() !== "active"
                      ? "bg-[#e2445c]"
                      : "bg-[#00c875]"
                  }`}
                />
                <span
                  className={`text-xs font-semibold truncate ${
                    isOffline || (d.sim_status || "").toLowerCase() !== "active"
                      ? "text-[#e2445c]"
                      : "text-[#00c875]"
                  }`}
                >
                  {isOffline ? "Offline" : d.sim_status || "-"}
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-semibold">
                IP Address
              </div>
              <div
                className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 truncate mt-0.5"
                title={d.ip_address || "-"}
              >
                {d.ip_address || "-"}
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-semibold">
                SIM Card No.
              </div>
              <div
                className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 truncate mt-0.5"
                title={d.sim_number || "-"}
              >
                {d.sim_number || "-"}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (xl:col-span-8): Lively 2+4 Bento Grid */}
        <div className="xl:col-span-8 flex flex-col gap-3">
          {/* Row 1: 2 Hero Bento Cards (CPU–Modem vs Cellular Network) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            {/* Hero Bento 1: CPU – Modem */}
            {(() => {
              const ok = parseFloat(cellularMetrics.successRate || "0") >= 98.0;
              return (
                <div className="bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-800/40 rounded-2xl p-4 flex flex-col justify-between gap-3.5 shadow-xs">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="size-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Cpu className="size-4.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                          CPU – Modem
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          Device to Modem
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-2xl font-extrabold tracking-tight tabular-nums leading-none ${
                          ok
                            ? "text-emerald-600 dark:text-[#00c875]"
                            : "text-rose-600 dark:text-[#e2445c]"
                        }`}
                      >
                        {cellularMetrics.successRate}
                      </div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mt-1">
                        SLA
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-white dark:bg-[#0a1224]/90 border border-emerald-200/60 dark:border-emerald-800/40 px-3 py-2">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Uptime
                      </div>
                      <div className="text-sm font-bold text-emerald-600 dark:text-[#00c875] tabular-nums mt-0.5">
                        {cellularMetrics.cpuModemUptime}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-[#0a1224]/90 border border-rose-200/60 dark:border-rose-800/40 px-3 py-2">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Downtime
                      </div>
                      <div className="text-sm font-bold text-rose-600 dark:text-[#e2445c] tabular-nums mt-0.5">
                        {cellularMetrics.cpuModemOffline}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Hero Bento 2: Cellular Network */}
            {(() => {
              const ok =
                parseFloat(cellularMetrics.networkUptimePct || "0") >= 98.0;
              return (
                <div className="bg-teal-50/50 dark:bg-teal-950/20 border border-teal-200/70 dark:border-teal-800/40 rounded-2xl p-4 flex flex-col justify-between gap-3.5 shadow-xs">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="size-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Radio className="size-4.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                          Cellular Connection
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          SIM &amp; Mobile Internet
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-2xl font-extrabold tracking-tight tabular-nums leading-none ${
                          ok
                            ? "text-emerald-600 dark:text-[#00c875]"
                            : "text-rose-600 dark:text-[#e2445c]"
                        }`}
                      >
                        {cellularMetrics.networkUptimePct}
                      </div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mt-1">
                        SLA
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-white dark:bg-[#0a1224]/90 border border-emerald-200/60 dark:border-emerald-800/40 px-3 py-2">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Uptime
                      </div>
                      <div className="text-sm font-bold text-emerald-600 dark:text-[#00c875] tabular-nums mt-0.5">
                        {cellularMetrics.networkUptime}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-[#0a1224]/90 border border-rose-200/60 dark:border-rose-800/40 px-3 py-2">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Downtime
                      </div>
                      <div className="text-sm font-bold text-rose-600 dark:text-[#e2445c] tabular-nums mt-0.5">
                        {cellularMetrics.networkOffline}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Row 2: 4 Clean Bento Telemetry Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {/* Tile 1: Period */}
            <div className="bg-white dark:bg-[#0a1224] border border-slate-200/90 dark:border-slate-800/90 rounded-2xl p-3.5 flex flex-col justify-between shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Period
                </span>
                <div className="size-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                  <Calendar className="size-3.5" />
                </div>
              </div>
              <div className="mt-2.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                  {cellularMetrics.periodStr}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {cellularMetrics.periodHoursStr}
                </div>
              </div>
            </div>

            {/* Tile 2: Avg Signal & Ping */}
            {(() => {
              const rsrpQual = getRsrpQuality(d.avg_rsrp);
              const hasPing =
                d.avg_response_time &&
                d.avg_response_time !== "-" &&
                d.avg_response_time !== "N/A";
              return (
                <div className="bg-white dark:bg-[#0a1224] border border-slate-200/90 dark:border-slate-800/90 rounded-2xl p-3.5 flex flex-col justify-between shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                      Avg Signal
                    </span>
                    <div className="size-7 rounded-lg bg-blue-500/12 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Signal className="size-3.5" />
                    </div>
                  </div>
                  <div className="mt-2.5">
                    <div className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums leading-tight">
                      {d.avg_rsrp || "-"}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {rsrpQual ? (
                        <span className={`font-semibold ${rsrpQual.color}`}>
                          {rsrpQual.label}
                        </span>
                      ) : (
                        <span>{isOffline ? "Last Recorded" : "-"}</span>
                      )}
                      {hasPing ? ` · ${d.avg_response_time}` : ""}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Tile 3: Modem Temp */}
            {(() => {
              const tempNum = parseFloat(
                String(d.avg_modem_temp || "").replace(/[^\d.]/g, ""),
              );
              const isHigh = !isNaN(tempNum) && tempNum >= 65;
              return (
                <div className="bg-white dark:bg-[#0a1224] border border-slate-200/90 dark:border-slate-800/90 rounded-2xl p-3.5 flex flex-col justify-between shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                      Avg Modem Temp
                    </span>
                    <div
                      className={`size-7 rounded-lg flex items-center justify-center shrink-0 ${
                        isHigh
                          ? "bg-rose-500/12 text-[#e2445c]"
                          : "bg-orange-500/12 text-orange-500"
                      }`}
                    >
                      <Thermometer className="size-3.5" />
                    </div>
                  </div>
                  <div className="mt-2.5">
                    <div
                      className={`text-base font-extrabold tracking-tight tabular-nums leading-tight ${
                        isHigh
                          ? "text-[#e2445c]"
                          : "text-slate-900 dark:text-white"
                      }`}
                    >
                      {d.avg_modem_temp || "-"}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {(d.temp_range || "-").replace(/Suhu/gi, "Temperature")}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Tile 4: Total Incidents (synced with active tab) */}
            <div className="bg-white dark:bg-[#0a1224] border border-slate-200/90 dark:border-slate-800/90 rounded-2xl p-3.5 flex flex-col justify-between shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  Total Incidents
                </span>
                <div className="size-7 rounded-lg bg-amber-500/15 text-[#f59e0b] flex items-center justify-center shrink-0">
                  <AlertCircle className="size-3.5" />
                </div>
              </div>
              <div className="mt-2.5">
                <div className="text-base font-extrabold text-[#f59e0b] tracking-tight tabular-nums leading-tight">
                  {cellularMetrics.eventsCount}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {dailyViewMetric === "cpu_modem" ? "CPU – Modem" : "Cellular Connection"}
                  {selectedBarDay !== null ? " · Selected Date" : ""}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Unified Tabbed Detail Card (Tab Bar + Daily Uptime & Downtime + Breakdown & Incidents) */}
      <div className="bg-white dark:bg-[#0a1224] border border-slate-200/90 dark:border-slate-800/90 rounded-2xl overflow-hidden shadow-xs">
        {/* Card Header: 2-Tab Bar */}
        <div className="p-2 bg-slate-50/90 dark:bg-[#070e1d]/70 border-b border-slate-200/90 dark:border-slate-800/90">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setDailyViewMetric("cpu_modem")}
              className={`flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                dailyViewMetric === "cpu_modem"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-800/60"
              }`}
            >
              <Cpu className="size-4 shrink-0" />
              <span>CPU – Modem</span>
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${
                  dailyViewMetric === "cpu_modem"
                    ? "bg-white/20 text-white"
                    : "bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                }`}
              >
                {tabEventCounts.cpu_modem}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDailyViewMetric("cellular")}
              className={`flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                dailyViewMetric === "cellular"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-800/60"
              }`}
            >
              <Wifi className="size-4 shrink-0" />
              <span>Cellular Connection</span>
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${
                  dailyViewMetric === "cellular"
                    ? "bg-white/20 text-white"
                    : "bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                }`}
              >
                {tabEventCounts.cellular}
              </span>
            </button>
          </div>
        </div>

        {/* Card Body: Daily Uptime & Downtime (Full Width) + Daily Breakdown & Incident History Below */}
        <div className="p-4 space-y-4">
          {/* Full-Width Daily Uptime & Downtime Card (compact sleek proportions matching Report DVR) */}
          <div className="bg-white dark:bg-[#0b1325] border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2 mb-3">
              <div className="flex items-baseline gap-2">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  Daily Uptime &amp; Downtime:{" "}
                  {dailyViewMetric === "cpu_modem"
                    ? "CPU – Modem"
                    : "Cellular Connection"}
                </h4>
              </div>

              <div className="flex items-center sm:justify-center">
                <MonthSwitcher
                  months={availableMonths}
                  activeIndex={activeMonthIdx}
                  onChange={(idx) => {
                    setActiveMonthIdx(idx);
                    setSelectedBarDay(null);
                    setSelectedEventDate("ALL");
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

            {/* Daily Bar Chart */}
            <div>
              {/* Dynamic Columns Grid */}
              <div
                className="grid gap-1.5"
                style={{
                  gridTemplateColumns: `repeat(${dailyStatusList.length}, minmax(0, 1fr))`,
                }}
              >
                {dailyStatusList.map((item) => {
                  const isSelected = selectedBarDay === item.day;
                  const hasData = !item.isFuture && item.isInRange;

                  return (
                    <div
                      key={item.day}
                      onClick={() => {
                        if (!hasData) return;
                        handleSelectDay(item.day, item.dateKey);
                      }}
                      onMouseEnter={() => hasData && setHoveredDay(item)}
                      onMouseLeave={() => setHoveredDay(null)}
                      className={`flex flex-col items-center gap-1 ${
                        hasData ? "cursor-pointer group" : "cursor-default"
                      }`}
                      title={
                        !hasData
                          ? `${item.fullDate}`
                          : `${item.fullDate}: Uptime ${item.uptimePct}%`
                      }
                    >
                      {/* 1. DATE LABELS ON TOP */}
                      <span
                        className={`text-[10px] font-mono leading-none px-1 py-0.5 rounded select-none ${
                          item.isToday
                            ? "bg-blue-500/15 text-[#0073ea] dark:text-blue-400 font-bold"
                            : isSelected
                              ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold"
                              : hasData
                                ? "text-slate-600 dark:text-slate-300 font-semibold"
                                : "text-slate-400/70"
                        }`}
                      >
                        {item.dayNumStr}
                      </span>

                      {/* 2. COMPACT PROPORTIONAL BARS (h-14 matching Report DVR) */}
                      <div
                        className={`w-full h-14 rounded-md overflow-hidden flex flex-col transition-all ${
                          hasData ? "group-hover:brightness-105" : ""
                        } ${
                          isSelected
                            ? "ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-[#0b1325]"
                            : item.isToday && hasData
                              ? "ring-1 ring-blue-500"
                              : ""
                        }`}
                      >
                        {hasData ? (
                          <>
                            {item.visualDownPct > 0 && (
                              <div
                                style={{ height: `${item.visualDownPct}%` }}
                                className="w-full bg-[#e2445c] shrink-0"
                                title={`Downtime: ${item.downtimePct}% (${item.totalDurationStr})`}
                              />
                            )}
                            {item.visualUpPct > 0 && (
                              <div
                                className="w-full flex-1 bg-[#00c875]"
                                title={`Uptime: ${item.uptimePct}%`}
                              />
                            )}
                          </>
                        ) : (
                          <div className="w-full h-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 rounded-md" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Hover / Selected Day Real-Time Info Bar */}
              <div className="mt-2.5 flex items-center justify-between text-[11px] min-h-5">
                {hoveredDay ? (
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {hoveredDay.fullDate}
                      {hoveredDay.isToday && (
                        <span className="ml-1.5 px-1.5 py-0.2 rounded text-[10px] font-bold bg-blue-500/20 text-blue-500">
                          Today
                        </span>
                      )}
                      :
                    </span>
                    {(hoveredDay.downtimePct ?? 0) > 0 ? (
                      <span className="font-medium inline-flex items-center gap-1.5">
                        <span className="text-[#00c875] font-semibold">
                          Uptime {hoveredDay.uptimePct}%
                        </span>
                        <span className="text-slate-400 dark:text-slate-600">
                          |
                        </span>
                        <span className="text-[#e2445c] font-semibold">
                          Downtime {hoveredDay.downtimePct}% (
                          {hoveredDay.totalDurationStr})
                        </span>
                      </span>
                    ) : (
                      <span className="text-[#00c875] font-semibold">
                        Normal Online (100% Uptime)
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between w-full">
                    <span>
                      {selectedBarDay !== null ? (
                        <span className="text-amber-500 dark:text-amber-400 font-semibold">
                          Active filter: Date{" "}
                          {selectedBarDay < 10
                            ? `0${selectedBarDay}`
                            : selectedBarDay}{" "}
                          {periodInfo.monthStr}
                        </span>
                      ) : (
                        `Hover or click a date (${dailyStatusList[0]?.dayNumStr || "01"} - ${dailyStatusList[dailyStatusList.length - 1]?.dayNumStr || periodInfo.effectiveDays}) to inspect details.`
                      )}
                    </span>

                    {selectedBarDay !== null && (
                      <button
                        onClick={() => handleSelectDay(null)}
                        className="text-blue-500 hover:underline text-[11px] font-semibold cursor-pointer"
                      >
                        Reset Filter
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4. Bottom 2-Column Section: Daily Breakdown (Left) & Incident History (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left Column (lg:col-span-6): Daily Breakdown */}
            <div className="lg:col-span-6 bg-slate-50/70 dark:bg-[#070e1d]/70 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-4 flex flex-col">
              {/* Clean Header */}
              <div className="min-h-[36px] pb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800/60">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    Daily Breakdown:{" "}
                    {dailyViewMetric === "cpu_modem"
                      ? "CPU – Modem"
                      : "Cellular Connection"}
                  </h4>
              {selectedBarDay !== null && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full">
                  <span>
                    {selectedBarDay < 10
                      ? `0${selectedBarDay}`
                      : selectedBarDay}{" "}
                    {periodInfo.monthStr}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectDay(null);
                    }}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    title="Show all days"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              )}
            </div>

            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Target SLA: <strong className="text-slate-700 dark:text-slate-300">98.0%</strong>
            </div>
          </div>

            {/* Table (Columns: Date, Uptime, Downtime, SLA, Status) */}
            <div className="overflow-x-auto mt-2.5 max-h-[420px] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700 rounded-lg border border-slate-200/70 dark:border-slate-800/70 bg-white dark:bg-[#0a1224]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-[#0c162b]">
                  <tr className="text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800/80 font-semibold">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3 text-right">Uptime</th>
                    <th className="py-2.5 px-3 text-right">Downtime</th>
                    <th className="py-2.5 px-3 text-right">SLA</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                  {displayedBreakdown.map((row) => {
                    const isCpu = dailyViewMetric === "cpu_modem";
                    const upMin = isCpu
                      ? row.cpu_modem_uptime_min
                      : row.cellular_uptime_min;
                    const downMin = isCpu
                      ? row.cpu_modem_downtime_min
                      : row.cellular_downtime_min;
                    const sr = isCpu
                      ? row.cpu_modem_success_rate
                      : row.cellular_success_rate;
                    const status = isCpu
                      ? row.cpu_modem_status_sla
                      : row.cellular_status_sla;
                    const isSuccess =
                      status === "Tercapai" ||
                      status === "Achieved" ||
                      sr >= 98.0;
                    const isSelected = selectedBarDay === row.day;
                    const srColor =
                      sr >= 98.0
                        ? "text-emerald-600 dark:text-[#00c875]"
                        : sr >= 80.0
                          ? "text-amber-600 dark:text-[#f59e0b]"
                          : "text-rose-600 dark:text-[#e2445c]";
                    const barColor =
                      sr >= 98.0
                        ? "bg-[#00c875]"
                        : sr >= 80.0
                          ? "bg-[#f59e0b]"
                          : "bg-[#e2445c]";

                    return (
                      <tr
                        key={row.day}
                        onClick={() =>
                          handleSelectDay(
                            row.day,
                            `${row.day < 10 ? `0${row.day}` : row.day} ${periodInfo.monthStr}`,
                          )
                        }
                        className={`transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-blue-50/90 dark:bg-blue-500/15"
                            : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        }`}
                        title="Click to filter this date"
                      >
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {row.date}
                          </span>
                          <span className="ml-1.5 text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                            {row.day_name}
                          </span>
                        </td>
                        <td
                          className="py-2.5 px-3 text-right tabular-nums font-semibold whitespace-nowrap"
                          title={`${upMin.toLocaleString("en-US")} minutes`}
                        >
                          {upMin > 0 ? (
                            <span className="text-emerald-600 dark:text-[#00c875]">
                              {formatMinsToHm(upMin)}
                            </span>
                          ) : (
                            <span className="text-slate-400">0m</span>
                          )}
                        </td>
                        <td
                          className="py-2.5 px-3 text-right tabular-nums font-semibold whitespace-nowrap"
                          title={`${downMin.toLocaleString("en-US")} minutes`}
                        >
                          {downMin > 0 ? (
                            <span className="text-rose-600 dark:text-[#e2445c]">
                              {formatMinsToHm(downMin)}
                            </span>
                          ) : (
                            <span className="text-slate-400">0m</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            <div className="hidden sm:block w-12 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${barColor}`}
                                style={{ width: `${Math.min(100, Math.max(0, sr))}%` }}
                              />
                            </div>
                            <span className={`tabular-nums font-bold ${srColor}`}>
                              {sr.toFixed(1)}%
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          {isSuccess ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-[#00c875]">
                              Achieved
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/15 text-rose-600 dark:text-[#e2445c]">
                              Not Achieved
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {displayedBreakdown.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-6 text-center text-slate-500 dark:text-slate-400 text-xs"
                      >
                        No daily breakdown data available for the selected date.
                      </td>
                    </tr>
                  )}
                </tbody>
                {displayedSummary && (
                  <tfoot className="sticky bottom-0 z-10 bg-slate-100 dark:bg-[#0c162b] font-bold text-xs border-t border-slate-200 dark:border-slate-700">
                    <tr>
                      <td className="py-2.5 px-3 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        <span className="text-blue-600 dark:text-blue-400 mr-1.5">
                          Total
                        </span>
                        <span className="font-semibold text-slate-500 dark:text-slate-400 text-[11px]">
                          {displayedSummary.count} Days (
                          {formatMinsToHm(displayedSummary.totalObs)})
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-emerald-600 dark:text-[#00c875] whitespace-nowrap">
                        {formatMinsToHm(displayedSummary.totalUptime)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-rose-600 dark:text-[#e2445c] whitespace-nowrap">
                        {formatMinsToHm(displayedSummary.totalDowntime)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-slate-900 dark:text-white">
                        {displayedSummary.avgSuccessRate.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {displayedSummary.isSuccess ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-[#00c875]">
                            Achieved
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/15 text-rose-600 dark:text-[#e2445c]">
                            Not Achieved
                          </span>
                        )}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
        </div>

        {/* Right Column (lg:col-span-6): Incident History */}
        <div className="lg:col-span-6 bg-slate-50/70 dark:bg-[#070e1d]/70 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-4 flex flex-col justify-between">
          <div>
            {/* Clean Header */}
            <div className="min-h-[36px] pb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800/60">
              <div className="flex items-center gap-2">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  Incident History:{" "}
                  {dailyViewMetric === "cpu_modem"
                    ? "CPU – Modem"
                    : "Cellular Connection"}{" "}
                  ({filteredEvents.length})
                </h4>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  Date:
                </span>
                <select
                  value={selectedEventDate}
                  onChange={(e) => handleDropdownDateChange(e.target.value)}
                  className="text-[11px] font-medium bg-white dark:bg-[#070e1d] border border-slate-300 dark:border-slate-700 rounded-md px-2 py-0.5 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="ALL">All Dates</option>
                  {uniqueDates.map((dateStr) => {
                    return (
                      <option key={dateStr} value={dateStr}>
                        {dateStr}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto mt-2.5 max-h-[420px] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700 rounded-lg border border-slate-200/70 dark:border-slate-800/70 bg-white dark:bg-[#0a1224]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-[#0c162b]">
                  <tr className="text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800/80 font-semibold">
                    <th className="py-2.5 px-2 text-center w-8">No.</th>
                    <th className="py-2.5 px-2.5 min-w-[105px]">Time</th>
                    <th className="py-2.5 px-2.5 min-w-[140px]">Incident</th>
                    <th className="py-2.5 px-2.5 text-center">Duration</th>
                    <th className="py-2.5 px-2.5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/40 text-[11px]">
                  {filteredEvents.map((event, idx) => {
                    const isStillActive =
                      event.status === "Active" ||
                      event.end_time === "-" ||
                      event.end_time?.toLowerCase().includes("now") ||
                      event.end_time?.toLowerCase().includes("ongoing") ||
                      event.end_time?.toLowerCase().includes("active") ||
                      event.end_time?.toLowerCase().includes("sekarang") ||
                      event.end_time?.toLowerCase().includes("present");
                    const timeInfo = formatIncidentTime(
                      event.start_time,
                      event.end_time,
                    );
                    const isModemOutage =
                      (event.metric === "cpu_modem" ||
                        (event.description &&
                          event.description.toLowerCase().includes("modem")) ||
                        (event.title &&
                          event.title.toLowerCase().includes("modem"))) &&
                      !event.description
                        ?.toLowerCase()
                        .includes("gateway offline") &&
                      !event.title
                        ?.toLowerCase()
                        .includes("gateway offline");

                    const summary = getIncidentSummary(
                      dailyViewMetric === "cellular" && isModemOutage
                        ? "Modem USB Disconnected"
                        : event.title ||
                            event.description ||
                            event.cause ||
                            "Incident",
                      dailyViewMetric,
                    );

                    return (
                      <tr
                        key={event.no || idx}
                        onClick={() => {
                          setSelectedIncident(event);
                          setSelectedIncidentIndex(idx + 1);
                        }}
                        className="hover:bg-slate-100/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group"
                        title="Click row to view root cause & telemetry evidence"
                      >
                        <td className="py-2.5 px-2 text-center text-slate-500 dark:text-slate-400 font-mono align-middle">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-2.5 text-slate-700 dark:text-slate-300 font-mono whitespace-nowrap align-middle">
                          <div className="font-semibold text-slate-900 dark:text-white font-sans text-xs">
                            {timeInfo.dateStr}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                            {timeInfo.timeStr}
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 align-middle">
                          <div className="font-semibold text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors text-xs">
                            {summary.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {summary.subtitle}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap align-middle">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md font-bold text-xs bg-amber-500/10 dark:bg-amber-500/20 text-[#f59e0b] border border-amber-500/30">
                            {formatDurationEn(event.duration)}
                          </span>
                          {selectedBarDay !== null &&
                            event.start_time &&
                            event.end_time &&
                            event.end_time !== "-" &&
                            (() => {
                              const mIdx = MONTH_NAMES.findIndex(
                                (m) =>
                                  m.toLowerCase() ===
                                  periodInfo.monthStr.toLowerCase(),
                              );
                              if (mIdx === -1) return null;
                              const year =
                                Number(periodInfo.yearStr) ||
                                new Date().getFullYear();
                              const dStart = new Date(
                                year,
                                mIdx,
                                selectedBarDay,
                                0,
                                0,
                                0,
                              );
                              const dEnd = new Date(
                                year,
                                mIdx,
                                selectedBarDay,
                                23,
                                59,
                                59,
                                999,
                              );
                              const st = new Date(
                                event.start_time.replace(" ", "T"),
                              );
                              const et = new Date(
                                event.end_time.replace(" ", "T"),
                              );
                              if (isNaN(st.getTime()) || isNaN(et.getTime()))
                                return null;
                              const oStart = Math.max(
                                st.getTime(),
                                dStart.getTime(),
                              );
                              const oEnd = Math.min(
                                et.getTime(),
                                dEnd.getTime(),
                              );
                              if (oEnd > oStart) {
                                const oMin = Math.round(
                                  (oEnd - oStart) / 60000,
                                );
                                const totMin = Math.round(
                                  (et.getTime() - st.getTime()) / 60000,
                                );
                                if (totMin > oMin) {
                                  const dayStr =
                                    selectedBarDay < 10
                                      ? `0${selectedBarDay}`
                                      : `${selectedBarDay}`;
                                  return (
                                    <div
                                      className="text-[9px] text-amber-500/90 dark:text-amber-400/90 font-medium mt-0.5"
                                      title={`Incident spans across midnight: ${oMin}m on Date ${dayStr}, ${totMin - oMin}m on adjacent day`}
                                    >
                                      ({oMin}m on Date {dayStr})
                                    </div>
                                  );
                                }
                              }
                              return null;
                            })()}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap align-middle">
                          {isStillActive ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/15 text-[#e2445c] border border-rose-500/30 animate-pulse">
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-[#00c875] border border-emerald-500/30">
                              Resolved
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredEvents.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-12 text-center text-slate-500 dark:text-slate-400 text-xs"
                      >
                        No incident history available for the selected date.
                        {selectedEventDate !== "ALL" && (
                          <button
                            onClick={() => handleSelectDay(null)}
                            className="block mx-auto mt-2 text-blue-500 hover:underline font-semibold cursor-pointer"
                          >
                            Show All Incident History
                          </button>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
          </div>
        </div>
      </div>

      {/* Incident Detail Modal Popup */}
      {selectedIncident && (
        <IncidentDetailModal
          incident={selectedIncident}
          gatewayData={d}
          onClose={() => setSelectedIncident(null)}
        />
      )}
    </div>
  );
};
