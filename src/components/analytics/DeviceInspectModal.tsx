"use client";

import React, { useState } from "react";
import {
  IObservatoryPointDevice,
  useObservatoryDeviceIncidents,
  useObservatoryDeviceLogs,
} from "@/store/api/monitoring";
import { X, AlertTriangle, Terminal, Cpu, Radio, Video, Clock, CheckCircle2 } from "lucide-react";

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
  const [tab, setTab] = useState<"incidents" | "logs">("incidents");

  const { data: incData, isLoading: loadingInc } = useObservatoryDeviceIncidents(device?.device_id || null);
  const { data: logsData, isLoading: loadingLogs } = useObservatoryDeviceLogs(device?.device_id || null, bucketUtc);

  if (!device) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-4xl max-h-[85vh] flex flex-col bg-white dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-slate-900 dark:text-white font-mono">
                {device.name}
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                  device.status === "ONLINE"
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                    : "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30"
                }`}
              >
                {device.status}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/10 text-[#0073ea] dark:text-[#3894ff] border border-blue-500/20">
                {device.box_label}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
              {device.location} &bull; {device.client_name} &bull; {device.provider}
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

        {/* Sub-Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center gap-2 bg-slate-50/70 dark:bg-[#070e1c]">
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
            <span>Riwayat Insiden ({incData?.total_incidents ?? device.incident_count})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("logs")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              tab === "logs"
                ? "bg-[#0073ea] text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Terminal className="size-3.5" />
            <span>Raw Telemetry Logs &amp; Alerts</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {tab === "incidents" ? (
            loadingInc ? (
              <div className="py-12 text-center text-xs text-slate-400">Memuat riwayat insiden...</div>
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
                      <span>CPU–DVR</span>
                    </div>
                    <span className="text-base font-black text-slate-900 dark:text-white font-mono">
                      {incData.dvr_count}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-purple-600 dark:text-purple-400">
                      <Cpu className="size-4" />
                      <span>CPU–Modem</span>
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
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25">
                            {inc.metric_label}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">{inc.status}</span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 font-medium">{inc.description}</p>
                      </div>
                      <div className="text-right shrink-0 space-y-0.5 font-mono text-[11px]">
                        <div className="text-slate-500 dark:text-slate-400 flex items-center sm:justify-end gap-1">
                          <Clock className="size-3" />
                          <span>{inc.start_time_wib}</span>
                        </div>
                        <div className="text-amber-600 dark:text-amber-400 font-semibold">
                          Durasi: {inc.duration}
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
                  Tidak ada riwayat insiden tercatat untuk perangkat ini.
                </span>
              </div>
            )
          ) : loadingLogs ? (
            <div className="py-12 text-center text-xs text-slate-400">Memuat raw telemetry logs...</div>
          ) : logsData && logsData.trails.length > 0 ? (
            <div className="space-y-4">
              {logsData.trails.map((trail, idx) => (
                <div key={idx} className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-100 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                      Snapshot #{idx + 1} &mdash; {trail.recorded_at_wib}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {trail.system_logs.length} log lines &bull; {trail.active_alerts.length} alerts
                    </span>
                  </div>
                  {trail.active_alerts.length > 0 && (
                    <div className="p-3 bg-rose-500/5 border-b border-slate-200 dark:border-slate-800 space-y-1">
                      {trail.active_alerts.map((al, aIdx) => (
                        <div key={aIdx} className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                          [{al.category || "ALERT"}] {al.message}
                        </div>
                      ))}
                    </div>
                  )}
                  <pre className="p-3.5 text-[11px] font-mono bg-slate-950 text-slate-200 overflow-x-auto max-h-60 leading-relaxed">
                    {trail.system_logs.length > 0
                      ? trail.system_logs.join("\n")
                      : "Tidak ada system_logs pada snapshot ini."}
                  </pre>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-400">
              Tidak ada data log telemetri sebelum waktu ini.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
