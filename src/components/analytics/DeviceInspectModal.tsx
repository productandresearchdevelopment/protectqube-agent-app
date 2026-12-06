"use client";

import React, { useState } from "react";
import {
  IObservatoryPointDevice,
  useObservatoryDeviceIncidents,
  useObservatoryDeviceLogs,
} from "@/store/api/monitoring";
import {
  X,
  AlertTriangle,
  Terminal,
  Cpu,
  Radio,
  Video,
  Clock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Activity,
} from "lucide-react";
import { SmartBoxIllustration } from "@/components/ui/SummaryCard";

interface DeviceInspectModalProps {
  device: IObservatoryPointDevice | null;
  bucketUtc?: string | null;
  onClose: () => void;
}

export const DeviceInspectModal: React.FC<DeviceInspectModalProps> = ({
  device,
  bucketUtc,
  onClose,
}) => {
  const [tab, setTab] = useState<"incidents" | "snapshot">("incidents");
  const [showRawLogs, setShowRawLogs] = useState(false);

  const { data: incData, isLoading: loadingInc } = useObservatoryDeviceIncidents(device?.device_id || null);
  const { data: logsData, isLoading: loadingLogs } = useObservatoryDeviceLogs(device?.device_id || null, bucketUtc);

  if (!device) return null;

  const latestTrail = logsData?.trails?.[0] || null;
  const cpuInfo = (latestTrail?.cpu || {}) as Record<string, any>;
  const powerInfo = (latestTrail?.power || {}) as Record<string, any>;
  const nvrInfo = (latestTrail?.nvr || {}) as Record<string, any>;

  const boxLabel = device.box_type === "putih" ? "SmartBox White" : "SmartBox Black";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-3xl max-h-[85vh] flex flex-col bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header (matching Cellular / System Health detail header style) */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center shrink-0">
              <SmartBoxIllustration isWhite={device.box_type === "putih"} className="w-7 h-auto" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  {device.location || device.name}
                </h3>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                    device.status === "ONLINE"
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                      : "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30"
                  }`}
                >
                  <span className={`size-1.5 rounded-full ${device.status === "ONLINE" ? "bg-emerald-500" : "bg-rose-500"}`} />
                  {device.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                <span className="font-mono">{device.name}</span> &bull; {boxLabel} &bull; {device.client_name} &bull; {device.provider}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Diagnosis Summary Banner (immediately explains why device is offline / affected) */}
        {(device.status === "OFFLINE" || device.has_offline_history) && (
          <div
            className={`px-5 py-3 border-b flex flex-wrap items-center justify-between gap-2 text-xs ${
              device.status === "OFFLINE"
                ? "bg-rose-500/[0.06] border-rose-500/20"
                : "bg-amber-500/[0.06] border-amber-500/20"
            }`}
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`font-bold ${
                    device.status === "OFFLINE"
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-amber-600 dark:text-amber-400"
                  }`}
                >
                  {device.evidence?.badge || device.offline_reason}
                </span>
                {(device.last_log_wib && device.last_log_wib !== "-") || latestTrail?.recorded_at_wib ? (
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    &bull; Last telemetry: {device.last_log_wib && device.last_log_wib !== "-" ? device.last_log_wib : latestTrail?.recorded_at_wib}
                  </span>
                ) : null}
              </div>
              {device.offline_reason_desc && device.offline_reason_desc !== device.offline_reason && (
                <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate" title={device.offline_reason_desc}>
                  {device.offline_reason_desc}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Sub-Tabs */}
        <div className="px-5 py-2.5 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center gap-2 bg-slate-50/70 dark:bg-[#070e1c]">
          <button
            type="button"
            onClick={() => setTab("incidents")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              tab === "incidents"
                ? "bg-[#0073ea] text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <AlertTriangle className="size-3.5" />
            <span>Incidents 7d ({incData?.total_incidents ?? device.incident_count})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("snapshot")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              tab === "snapshot"
                ? "bg-[#0073ea] text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Activity className="size-3.5" />
            <span>Latest Snapshot &amp; Logs</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {tab === "incidents" ? (
            loadingInc ? (
              <div className="py-12 text-center text-xs text-slate-400">Loading 7-day incident history...</div>
            ) : incData && incData.incidents.length > 0 ? (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
                      <Radio className="size-4" />
                      <span>Cellular</span>
                    </div>
                    <span className="text-base font-black text-slate-900 dark:text-white font-mono">
                      {incData.cellular_count}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                      <Video className="size-4" />
                      <span>DVR</span>
                    </div>
                    <span className="text-base font-black text-slate-900 dark:text-white font-mono">
                      {incData.dvr_count}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-purple-600 dark:text-purple-400">
                      <Cpu className="size-4" />
                      <span>Modem USB</span>
                    </div>
                    <span className="text-base font-black text-slate-900 dark:text-white font-mono">
                      {incData.modem_count}
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {incData.incidents.map((inc) => (
                    <div key={inc.id} className="p-3 bg-white dark:bg-[#0d1629] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-rose-600 dark:text-rose-400">
                            {inc.metric_label}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">&bull; {inc.status}</span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300">{inc.description}</p>
                      </div>
                      <div className="text-right shrink-0 space-y-0.5 font-mono text-[11px]">
                        <div className="text-slate-500 dark:text-slate-400 flex items-center sm:justify-end gap-1">
                          <Clock className="size-3" />
                          <span>{inc.start_time_wib}</span>
                        </div>
                        <div className="text-amber-600 dark:text-amber-400 font-semibold">
                          Duration: {inc.duration}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                <CheckCircle2 className="size-7 text-emerald-500" />
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  No incidents recorded in the last 7 days.
                </span>
              </div>
            )
          ) : loadingLogs ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading latest telemetry snapshot...</div>
          ) : latestTrail ? (
            <div className="space-y-4">
              {/* Clean Latest Snapshot Summary */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d1629] p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 dark:text-white">Latest Telemetry Snapshot</span>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {latestTrail.recorded_at_wib}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg bg-white dark:bg-[#0a1224] border border-slate-200/80 dark:border-slate-800">
                    <div className="text-[10px] text-slate-400">CPU Usage / Temp</div>
                    <div className="font-mono font-bold text-slate-800 dark:text-white mt-0.5">
                      {cpuInfo.usage_percent != null ? `${cpuInfo.usage_percent}%` : "-"} /{" "}
                      {cpuInfo.temperature_c != null ? `${cpuInfo.temperature_c}°C` : device.temp_c || "-"}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-[#0a1224] border border-slate-200/80 dark:border-slate-800">
                    <div className="text-[10px] text-slate-400">Power Source</div>
                    <div className="font-mono font-bold text-slate-800 dark:text-white mt-0.5">
                      {powerInfo.is_mains_online === false
                        ? `Battery (${powerInfo.battery_percent ?? "-"}%)`
                        : powerInfo.undervoltage_now
                        ? "Voltage Drop"
                        : "AC Normal"}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-[#0a1224] border border-slate-200/80 dark:border-slate-800">
                    <div className="text-[10px] text-slate-400">Signal (CSQ)</div>
                    <div className="font-mono font-bold text-slate-800 dark:text-white mt-0.5">
                      {latestTrail.signal_csq !== undefined && latestTrail.signal_csq !== null
                        ? String(latestTrail.signal_csq)
                        : device.csq !== undefined && device.csq !== null && device.csq !== "-"
                        ? String(device.csq)
                        : "-"}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-[#0a1224] border border-slate-200/80 dark:border-slate-800">
                    <div className="text-[10px] text-slate-400">DVR Status</div>
                    <div className="font-mono font-bold text-slate-800 dark:text-white mt-0.5">
                      {nvrInfo.status || device.nvr_status || "-"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Active Alerts (Deduplicated, Single Block) */}
              {latestTrail.active_alerts.length > 0 && (
                <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3.5 space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    Active Alerts ({latestTrail.active_alerts.length})
                  </div>
                  {latestTrail.active_alerts.map((al, aIdx) => (
                    <div key={aIdx} className="text-xs text-slate-700 dark:text-slate-200">
                      <span className="font-mono font-semibold text-rose-600 dark:text-rose-400 uppercase mr-1.5">
                        [{al.category || "ALERT"}]
                      </span>
                      <span>{al.message}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Collapsible Raw System Logs (For Engineers) */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowRawLogs((prev) => !prev)}
                  className="w-full px-3.5 py-2.5 bg-slate-100/80 dark:bg-slate-900/80 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 transition cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Terminal className="size-3.5 text-slate-400" />
                    <span>Raw System Logs ({latestTrail.system_logs.length} lines)</span>
                  </span>
                  {showRawLogs ? <ChevronUp className="size-4 text-slate-400" /> : <ChevronDown className="size-4 text-slate-400" />}
                </button>
                {showRawLogs && (
                  <pre className="p-3.5 text-[11px] font-mono bg-slate-950 text-slate-200 overflow-x-auto max-h-64 leading-relaxed border-t border-slate-800">
                    {latestTrail.system_logs.length > 0
                      ? latestTrail.system_logs.join("\n")
                      : "No system logs in this snapshot."}
                  </pre>
                )}
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-400">
              No telemetry snapshot found prior to this timestamp.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
