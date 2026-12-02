"use client";

import React, { useState } from "react";
import {
  X,
  Cpu,
  Radio,
  Video,
  Copy,
  Check,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Wrench,
  Clock,
  Activity,
  Server,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  usePredictiveDeviceDetail,
  PredictiveModuleKey,
} from "@/store/api/monitoring";
import { toast } from "sonner";

interface PredictiveDeviceModalProps {
  gatewayId: string | null;
  activeModule: PredictiveModuleKey;
  onClose: () => void;
}

function severityBadgeStyle(sev: string) {
  const s = (sev || "").toLowerCase();
  if (s === "critical") {
    return "bg-rose-50 dark:bg-rose-500/15 text-[#e2445c] border-rose-200 dark:border-rose-500/30";
  }
  if (s === "warning") {
    return "bg-amber-50 dark:bg-amber-500/15 text-[#fdab3d] border-amber-200 dark:border-amber-500/30";
  }
  return "bg-emerald-50 dark:bg-emerald-500/15 text-[#00c875] border-emerald-200 dark:border-emerald-500/30";
}

function severityBarColor(sev: string) {
  const s = (sev || "").toLowerCase();
  if (s === "critical") return "bg-[#e2445c]";
  if (s === "warning") return "bg-[#fdab3d]";
  return "bg-[#00c875]";
}

export const PredictiveDeviceModal: React.FC<PredictiveDeviceModalProps> = ({
  gatewayId,
  activeModule,
  onClose,
}) => {
  const { data, isLoading, isError } = usePredictiveDeviceDetail(gatewayId);
  const [copied, setCopied] = useState(false);

  if (!gatewayId) return null;

  const handleCopySop = () => {
    if (!data) return;
    const lines = [
      `[SOP TEKNISI — PREDICTIVE MAINTENANCE]`,
      `Gateway   : ${data.gateway_id} (${data.variant})`,
      `Lokasi    : ${data.location}`,
      `Client    : ${data.client_name}`,
      `Last Data : ${data.last_telemetry_wib}`,
      ``,
      `Skor Risiko CatBoost:`,
      `- System Health (72-96h): ${data.predictions.system_health?.prob_pct ?? 0}% (${data.predictions.system_health?.severity ?? "Normal"})`,
      `- Cellular (24-48h)     : ${data.predictions.cellular?.prob_pct ?? 0}% (${data.predictions.cellular?.severity ?? "Normal"})`,
      `- DVR & Storage (72-96h): ${data.predictions.dvr?.prob_pct ?? 0}% (${data.predictions.dvr?.severity ?? "Normal"})`,
      ``,
      `Rekomendasi Tindakan:`,
      ...(data.recommendations.length > 0
        ? data.recommendations.map(
            (r, idx) => `${idx + 1}. [${r.module} - ${r.severity}] ${r.action}`
          )
        : ["1. Kondisi stabil — lanjutkan pemantauan berkala."]),
    ];
    navigator.clipboard.writeText(lines.join("\n"));
    setCopied(true);
    toast.success("SOP Teknisi berhasil disalin ke clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  const trend = data?.trend_48h || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0b1224]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Server className="w-4 h-4 text-[#0073ea] shrink-0" />
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {data?.location || gatewayId}
              </h3>
              {data && (
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${severityBadgeStyle(
                    data.overall_severity
                  )}`}
                >
                  Overall: {data.overall_severity}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {data?.gateway_id || gatewayId}
              </span>
              {data?.client_name && data.client_name !== "-" && (
                <span>• Client: {data.client_name}</span>
              )}
              {data?.variant && <span>• {data.variant}</span>}
              {data?.last_telemetry_wib && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {data.last_telemetry_wib}
                </span>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {isLoading ? (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              Memuat detail prediksi & tren 48 jam...
            </div>
          ) : isError || !data ? (
            <div className="py-12 text-center text-sm text-rose-500">
              Gagal memuat detail prediksi untuk gateway ini.
            </div>
          ) : (
            <>
              {/* 3 CatBoost Module Risk Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  {
                    key: "system_health" as const,
                    label: "System Health",
                    icon: Cpu,
                    pred: data.predictions.system_health,
                  },
                  {
                    key: "cellular" as const,
                    label: "Cellular",
                    icon: Radio,
                    pred: data.predictions.cellular,
                  },
                  {
                    key: "dvr" as const,
                    label: "DVR & Recording",
                    icon: Video,
                    pred: data.predictions.dvr,
                  },
                ].map((m) => {
                  const Icon = m.icon;
                  const pct = Number(m.pred?.prob_pct ?? 0);
                  const sev = m.pred?.severity || "Normal";
                  const isFocused = m.key === activeModule;
                  return (
                    <div
                      key={m.key}
                      className={`rounded-xl p-3.5 border transition-all ${
                        isFocused
                          ? "border-[#0073ea] bg-blue-50/40 dark:bg-blue-500/10 shadow-xs"
                          : "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                          <Icon className="w-3.5 h-3.5 text-[#0073ea]" />
                          <span>{m.label}</span>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${severityBadgeStyle(
                            sev
                          )}`}
                        >
                          {sev}
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-baseline justify-between">
                        <span className="text-2xl font-extrabold text-slate-900 dark:text-white font-mono">
                          {pct.toFixed(1)}%
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Horizon: {m.pred?.horizon || "-"}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${severityBarColor(sev)}`}
                          style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 48h Telemetry Trend Chart */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#0073ea]" />
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      Tren Telemetri 48 Jam Terakhir (PostgreSQL Real MQTT)
                    </h4>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {trend.length} sampel jam
                  </span>
                </div>

                {trend.length === 0 ? (
                  <div className="h-44 flex items-center justify-center text-xs text-slate-400">
                    Belum ada histori telemetri 48 jam terakhir di database.
                  </div>
                ) : (
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={trend} margin={{ top: 5, right: 16, left: -12, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
                        <XAxis
                          dataKey="time"
                          tick={{ fontSize: 10, fill: "#64748b" }}
                          minTickGap={24}
                        />
                        <YAxis tick={{ fontSize: 10, fill: "#64748b" }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#0f172a",
                            borderColor: "#334155",
                            borderRadius: "10px",
                            fontSize: "11px",
                            color: "#fff",
                          }}
                        />
                        {activeModule === "system_health" && (
                          <>
                            <Line
                              type="monotone"
                              dataKey="cpu_temp"
                              name="CPU Temp (°C)"
                              stroke="#e2445c"
                              strokeWidth={2}
                              dot={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="ram_pct"
                              name="RAM (%)"
                              stroke="#0073ea"
                              strokeWidth={2}
                              dot={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="disk_pct"
                              name="Disk (%)"
                              stroke="#fdab3d"
                              strokeWidth={1.5}
                              dot={false}
                            />
                          </>
                        )}
                        {activeModule === "cellular" && (
                          <>
                            <Line
                              type="monotone"
                              dataKey="csq"
                              name="Signal CSQ"
                              stroke="#00c875"
                              strokeWidth={2}
                              dot={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="ping_ms"
                              name="Ping (ms)"
                              stroke="#0073ea"
                              strokeWidth={2}
                              dot={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="packet_loss"
                              name="Packet Loss (%)"
                              stroke="#e2445c"
                              strokeWidth={1.5}
                              dot={false}
                            />
                          </>
                        )}
                        {activeModule === "dvr" && (
                          <>
                            <Line
                              type="monotone"
                              dataKey="hdd_health"
                              name="HDD Health (%)"
                              stroke="#00c875"
                              strokeWidth={2}
                              dot={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="hdd_temp"
                              name="HDD Temp (°C)"
                              stroke="#fdab3d"
                              strokeWidth={2}
                              dot={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="cpu_temp"
                              name="CPU Temp (°C)"
                              stroke="#e2445c"
                              strokeWidth={1.5}
                              dot={false}
                            />
                          </>
                        )}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Technician SOP Recommendations */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-4">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-[#0073ea]" />
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      Rekomendasi Tindakan & SOP Teknisi
                    </h4>
                  </div>
                  <button
                    onClick={handleCopySop}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0073ea] hover:bg-[#0060c2] text-white transition-colors"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? "Tersalin" : "Salin SOP Teknisi"}</span>
                  </button>
                </div>

                {data.recommendations.length === 0 ? (
                  <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 rounded-lg px-3 py-2.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Tidak ada indikasi risiko tinggi. Lanjutkan pemantauan berkala.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {data.recommendations.map((rec, idx) => {
                      const isCrit = (rec.severity || "").toLowerCase() === "critical";
                      const isWarn = (rec.severity || "").toLowerCase() === "warning";
                      return (
                        <div
                          key={idx}
                          className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-xs ${
                            isCrit
                              ? "bg-rose-50/70 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/25"
                              : isWarn
                                ? "bg-amber-50/70 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/25"
                                : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          {isCrit ? (
                            <AlertCircle className="w-4 h-4 text-[#e2445c] shrink-0 mt-0.5" />
                          ) : isWarn ? (
                            <AlertTriangle className="w-4 h-4 text-[#fdab3d] shrink-0 mt-0.5" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4 text-[#00c875] shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100">
                              <span>{rec.module}</span>
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded-full border ${severityBadgeStyle(
                                  rec.severity
                                )}`}
                              >
                                {rec.severity}
                              </span>
                            </div>
                            <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">
                              {rec.action}
                            </p>
                            {rec.detail && (
                              <p className="mt-0.5 text-slate-600 dark:text-slate-300 leading-relaxed">
                                {rec.detail}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
