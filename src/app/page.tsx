"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AppLayout } from "@/components/layout/AppLayout";
import { SmartBoxIllustration } from "@/components/ui/SummaryCard";
import { OfflineDiagnosticsModal } from "@/components/overview/OfflineDiagnosticsModal";
import { ModuleSummaryCard } from "@/components/overview/ModuleSummaryCard";
import { useOverviewSummary } from "@/store/api/monitoring";
import {
  Radio,
  Video,
  Cpu,
  Building2,
} from "lucide-react";

export default function OverviewPage() {
  const [detailModal, setDetailModal] = useState<{
    open: boolean;
    category: string;
    title: string;
    client?: string | null;
  }>({ open: false, category: "offline", title: "Offline Devices Detail", client: null });

  const openDetailModal = (
    category: string,
    title: string,
    client: string | null = null
  ) => {
    setDetailModal({ open: true, category, title, client });
  };

  const { data: overview } = useOverviewSummary();

  const fleet = overview?.fleet;
  const sys = overview?.system_health;
  const cel = overview?.cellular;
  const dvr = overview?.dvr;
  const clientsSummary = overview?.clients_summary || [];

  const totalGateways = fleet?.total_gateways ?? 0;
  const onlineCount = fleet?.online ?? 0;
  const offlineCount = fleet?.offline ?? 0;
  const onlinePct = fleet?.online_percent ?? 0;

  const sysHealthyCount = sys?.health_distribution?.normal ?? 0;
  const celConnectedCount = cel?.connection_distribution?.connected ?? cel?.sim_ready ?? 0;
  const dvrRecordingCount = dvr?.recording_distribution?.recording ?? 0;

  const sysHealthyPct =
    onlineCount > 0 ? `${((sysHealthyCount / onlineCount) * 100).toFixed(1)}%` : "0%";
  const celConnectedPct =
    onlineCount > 0 ? `${((celConnectedCount / onlineCount) * 100).toFixed(1)}%` : "0%";
  const dvrRecordingPct =
    onlineCount > 0 ? `${((dvrRecordingCount / onlineCount) * 100).toFixed(1)}%` : "0%";

  return (
    <AppLayout title="Overview">
      <div className="space-y-5 max-w-[1600px] mx-auto pb-12 font-sans transition-colors">
        {/* ========================================================= */}
        {/* 1. TOP EXECUTIVE KPI STRIP (3 COMPACT TILES)              */}
        {/* ========================================================= */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {[
            {
              title: "Total Devices",
              value: totalGateways,
              badge: null as string | null,
              dotClass: "bg-[#0073ea]",
              badgeClass:
                "bg-blue-500/10 text-[#0073ea] dark:text-[#3894ff] border-blue-500/20",
              accentBorder: "border-l-[#0073ea]",
              cardTint: "",
              valueColor: "text-slate-900 dark:text-white",
              blackVal: fleet?.smartbox_hitam.total ?? 0,
              whiteVal: fleet?.smartbox_putih.total ?? 0,
              subNumColor: "text-slate-900 dark:text-white",
              hoverBorder: "hover:border-blue-500/40",
              href: null as string | null,
            },
            {
              title: "Device Online",
              value: onlineCount,
              badge: `${onlinePct}%`,
              dotClass: "bg-[#00c875] animate-pulse",
              badgeClass:
                "bg-emerald-500/15 text-[#00a862] dark:text-[#00c875] border-emerald-500/25",
              accentBorder: "border-l-[#00c875]",
              cardTint: "bg-gradient-to-r from-emerald-500/[0.04] to-transparent",
              valueColor: "text-[#00a862] dark:text-[#00c875]",
              blackVal: fleet?.smartbox_hitam.online ?? 0,
              whiteVal: fleet?.smartbox_putih.online ?? 0,
              subNumColor: "text-[#00a862] dark:text-[#00c875]",
              hoverBorder: "hover:border-emerald-500/50",
              href: "/system-health?status=Online",
            },
            {
              title: "Device Offline",
              value: offlineCount,
              badge:
                totalGateways > 0
                  ? `${((offlineCount / totalGateways) * 100).toFixed(1)}%`
                  : "0%",
              dotClass: "bg-[#e2445c]",
              badgeClass:
                "bg-rose-500/15 text-[#e2445c] border-rose-500/25",
              accentBorder: "border-l-[#e2445c]",
              cardTint: "bg-gradient-to-r from-rose-500/[0.04] to-transparent",
              valueColor: "text-[#e2445c]",
              blackVal: fleet?.smartbox_hitam.offline ?? 0,
              whiteVal: fleet?.smartbox_putih.offline ?? 0,
              subNumColor: "text-[#e2445c]",
              hoverBorder: "hover:border-rose-500/50",
              href: null as string | null,
              onClick: () => openDetailModal("offline", "Offline Devices Detail"),
            },
          ].map((card) => {
            const inner = (
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`size-2 rounded-full shrink-0 ${card.dotClass}`} />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                      {card.title}
                    </span>
                    {card.badge && (
                      <span
                        className={`text-[10px] font-bold font-mono px-1.5 py-0.5 rounded-md border shrink-0 ${card.badgeClass}`}
                      >
                        {card.badge}
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-3xl font-black tracking-tight mt-1.5 leading-none font-mono tabular-nums ${card.valueColor}`}
                  >
                    {card.value.toLocaleString()}
                  </div>
                </div>

                <div className="pl-3.5 border-l border-slate-200/80 dark:border-slate-800 space-y-1.5 shrink-0 min-w-[136px]">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 font-semibold">
                      <span className="inline-flex items-center justify-center w-6 h-4 rounded bg-slate-200/90 dark:bg-slate-800/90">
                        <SmartBoxIllustration isWhite={false} className="w-5 h-auto" />
                      </span>
                      <span>Black</span>
                    </span>
                    <strong className={`text-base font-mono font-black leading-none tabular-nums ${card.subNumColor}`}>
                      {card.blackVal.toLocaleString()}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 font-semibold">
                      <span className="inline-flex items-center justify-center w-6 h-4 rounded bg-slate-200/90 dark:bg-slate-800/90">
                        <SmartBoxIllustration isWhite={true} className="w-5 h-auto" />
                      </span>
                      <span>White</span>
                    </span>
                    <strong className={`text-base font-mono font-black leading-none tabular-nums ${card.subNumColor}`}>
                      {card.whiteVal.toLocaleString()}
                    </strong>
                  </div>
                </div>
              </div>
            );

            const baseClass = `bg-white dark:bg-[#0a1224] ${card.cardTint} border border-slate-200 dark:border-slate-800/90 border-l-4 ${card.accentBorder} ${card.hoverBorder} rounded-2xl px-4 py-3.5 shadow-xs transition-all`;

            if ("onClick" in card && card.onClick) {
              return (
                <button
                  key={card.title}
                  type="button"
                  onClick={card.onClick}
                  className={`${baseClass} w-full text-left cursor-pointer`}
                >
                  {inner}
                </button>
              );
            }

            return card.href ? (
              <Link key={card.title} href={card.href} className={`${baseClass} block cursor-pointer`}>
                {inner}
              </Link>
            ) : (
              <div key={card.title} className={baseClass}>
                {inner}
              </div>
            );
          })}
        </div>

        {/* ========================================================= */}
        {/* 2. 3 MODULE SUMMARY CARDS (ONLINE DEVICES BREAKDOWN)      */}
        {/* ========================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <ModuleSummaryCard
            title="System Health"
            subtitle="CPU, RAM, Temp, Storage & Power"
            icon={<Cpu className="size-4" />}
            iconClass="bg-emerald-500/10 text-[#00c875]"
            detailHref="/system-health"
            headlinePct={sysHealthyPct}
            headlineLabel="Healthy"
            totalDevices={onlineCount}
            fleetTotal={totalGateways}
            offlineCount={fleet?.offline_by_cause?.system ?? 0}
            offlineLabel="— Power / Agent / Sudden"
            offlineCategory="offline_system"
            offlineModalTitle="Offline — System / Power / Sudden"
            totalLabel="online"
            onSelectCategory={openDetailModal}
            rows={[
              {
                label: "Healthy",
                val: sysHealthyCount,
                black: sys?.variant_breakdown?.healthy?.black ?? 0,
                white: sys?.variant_breakdown?.healthy?.white ?? 0,
                dotColor: "bg-[#00c875]",
                barColor: "#00c875",
                valClass: "text-[#00c875]",
                category: null,
              },
              {
                label: "Hardware Issue",
                val: sys?.health_distribution?.warning ?? 0,
                black: sys?.variant_breakdown?.issue?.black ?? 0,
                white: sys?.variant_breakdown?.issue?.white ?? 0,
                dotColor: "bg-[#fdab3d]",
                barColor: "#fdab3d",
                valClass: "text-[#fdab3d]",
                category: "hardware_issue",
                modalTitle: "System Health — Hardware Issues",
              },
            ]}
          />

          <ModuleSummaryCard
            title="Cellular Connectivity"
            subtitle="Device ↔ Modem ↔ Cellular"
            icon={<Radio className="size-4" />}
            iconClass="bg-cyan-500/10 text-[#00d2ff]"
            detailHref="/cellular"
            headlinePct={celConnectedPct}
            headlineLabel="Connected"
            totalDevices={onlineCount}
            fleetTotal={totalGateways}
            offlineCount={fleet?.offline_by_cause?.cellular ?? 0}
            offlineLabel="— Signal / SIM / Modem"
            offlineCategory="offline_cellular"
            offlineModalTitle="Offline — Cellular / Network"
            totalLabel="online"
            onSelectCategory={openDetailModal}
            rows={[
              {
                label: "Connected",
                val: celConnectedCount,
                black: cel?.variant_breakdown?.connected?.black ?? 0,
                white: cel?.variant_breakdown?.connected?.white ?? 0,
                dotColor: "bg-[#00d2ff]",
                barColor: "#00d2ff",
                valClass: "text-[#00a862] dark:text-[#00c875]",
                category: null,
              },
              {
                label: "Modem / Cellular Issue",
                val:
                  (cel?.connection_distribution?.sim_issue ?? 0) +
                  (cel?.connection_distribution?.modem_disconnected ?? 0),
                black:
                  (cel?.variant_breakdown?.sim_issue?.black ?? 0) +
                  (cel?.variant_breakdown?.modem_disconnected?.black ?? 0),
                white:
                  (cel?.variant_breakdown?.sim_issue?.white ?? 0) +
                  (cel?.variant_breakdown?.modem_disconnected?.white ?? 0),
                dotColor: "bg-[#e2445c]",
                barColor: "#e2445c",
                valClass: "text-[#e2445c]",
                category: "cellular_issue",
                modalTitle: "Cellular — Modem / Cellular Issue",
              },
            ]}
          />

          <ModuleSummaryCard
            title="DVR & Recording"
            subtitle="Device ↔ DVR ↔ Recording"
            icon={<Video className="size-4" />}
            iconClass="bg-orange-500/10 text-[#fdab3d]"
            detailHref="/dvr-recording"
            headlinePct={dvrRecordingPct}
            headlineLabel="Recording Active"
            totalDevices={onlineCount}
            fleetTotal={totalGateways}
            offlineCount={0}
            totalLabel="online"
            onSelectCategory={openDetailModal}
            rows={[
              {
                label: "Recording Active",
                val: dvrRecordingCount,
                black: dvr?.variant_breakdown?.recording?.black ?? 0,
                white: dvr?.variant_breakdown?.recording?.white ?? 0,
                dotColor: "bg-[#00c875]",
                barColor: "#00c875",
                valClass: "text-[#00c875]",
                category: null,
              },
              {
                label: "Not Recording",
                val: dvr?.recording_distribution?.not_recording ?? 0,
                black: dvr?.variant_breakdown?.not_recording?.black ?? 0,
                white: dvr?.variant_breakdown?.not_recording?.white ?? 0,
                dotColor: "bg-[#fdab3d]",
                barColor: "#fdab3d",
                valClass: "text-[#fdab3d]",
                category: "dvr_not_recording",
                modalTitle: "DVR — Not Recording Devices",
              },
              {
                label: "DVR Disconnected",
                val: dvr?.recording_distribution?.disconnected ?? 0,
                black: dvr?.variant_breakdown?.disconnected?.black ?? 0,
                white: dvr?.variant_breakdown?.disconnected?.white ?? 0,
                dotColor: "bg-[#e2445c]",
                barColor: "#e2445c",
                valClass: "text-[#e2445c]",
                category: "dvr_disconnected",
                modalTitle: "DVR — Disconnected Devices",
              },
            ]}
          />
        </div>

        {/* ========================================================= */}
        {/* 3. SUMMARY PER CLIENT (CLEAN TABULAR LAYOUT)              */}
        {/* ========================================================= */}
        <div className="bg-white dark:bg-[#0a1224] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-xl bg-blue-500/10 text-[#0073ea] flex items-center justify-center">
                <Building2 className="size-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Summary Client
                </h3>
                <p className="text-[11px] text-slate-400">
                  Device, cellular, and recording breakdown ({clientsSummary.length} clients)
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                {/* Row 1: Color-Coded Module Group Headers */}
                <tr className="text-[10px] font-bold uppercase tracking-wider">
                  <th
                    rowSpan={2}
                    className="py-2.5 px-4 text-left bg-slate-100 dark:bg-[#0e1628] text-slate-600 dark:text-slate-300 border-r-2 border-r-slate-300 dark:border-r-slate-700 border-b border-slate-200 dark:border-slate-800 align-middle"
                  >
                    Client
                  </th>
                  <th
                    colSpan={3}
                    className="py-2 px-3 text-center bg-[#edf4ff] dark:bg-[#0c1e3d] text-blue-900 dark:text-blue-200 border-r-2 border-r-blue-300 dark:border-r-blue-700 border-b border-b-blue-200 dark:border-b-blue-800/60"
                  >
                    Devices
                  </th>
                  <th
                    colSpan={2}
                    className="py-2 px-3 text-center bg-[#e6fbf5] dark:bg-[#062422] text-teal-900 dark:text-teal-200 border-r-2 border-r-teal-300 dark:border-r-teal-700 border-b border-b-teal-200 dark:border-b-teal-800/60"
                  >
                    System Health
                  </th>
                  <th
                    colSpan={2}
                    className="py-2 px-3 text-center bg-[#edf0ff] dark:bg-[#12132e] text-indigo-950 dark:text-indigo-200 border-r-2 border-r-indigo-300 dark:border-r-indigo-700 border-b border-b-indigo-200 dark:border-b-indigo-800/60"
                  >
                    Cellular
                  </th>
                  <th
                    colSpan={3}
                    className="py-2 px-3 text-center bg-[#fff8eb] dark:bg-[#261a08] text-amber-950 dark:text-amber-200 border-b border-b-amber-200 dark:border-b-amber-800/60"
                  >
                    DVR &amp; Recording
                  </th>
                </tr>

                {/* Row 2: Sub-column Headers */}
                <tr className="text-[10px] font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2 px-3 text-right bg-blue-50/70 dark:bg-blue-500/[0.07] text-slate-600 dark:text-slate-300">
                    Total
                  </th>
                  <th className="py-2 px-3 text-right bg-blue-50/70 dark:bg-blue-500/[0.07] text-slate-600 dark:text-slate-300">
                    Online
                  </th>
                  <th className="py-2 px-3 text-right bg-blue-50/70 dark:bg-blue-500/[0.07] text-slate-600 dark:text-slate-300 border-r-2 border-r-blue-300 dark:border-r-blue-700">
                    Offline
                  </th>

                  <th className="py-2 px-3 text-right bg-teal-50/70 dark:bg-teal-500/[0.07] text-slate-600 dark:text-slate-300">
                    Healthy
                  </th>
                  <th className="py-2 px-3 text-right bg-teal-50/70 dark:bg-teal-500/[0.07] text-slate-600 dark:text-slate-300 border-r-2 border-r-teal-300 dark:border-r-teal-700">
                    HW Issue
                  </th>

                  <th className="py-2 px-3 text-right bg-indigo-50/70 dark:bg-indigo-500/[0.07] text-slate-600 dark:text-slate-300">
                    Connected
                  </th>
                  <th className="py-2 px-3 text-right bg-indigo-50/70 dark:bg-indigo-500/[0.07] text-slate-600 dark:text-slate-300 border-r-2 border-r-indigo-300 dark:border-r-indigo-700">
                    Issue
                  </th>

                  <th className="py-2 px-3 text-right bg-amber-50/70 dark:bg-amber-500/[0.07] text-slate-600 dark:text-slate-300">
                    Recording
                  </th>
                  <th className="py-2 px-3 text-right bg-amber-50/70 dark:bg-amber-500/[0.07] text-slate-600 dark:text-slate-300">
                    Not Rec
                  </th>
                  <th className="py-2 px-3 text-right bg-amber-50/70 dark:bg-amber-500/[0.07] text-slate-600 dark:text-slate-300">
                    DVR Down
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/60">
                {clientsSummary.map((c) => {
                  const healthNormal = c.health_normal ?? c.online;
                  const healthIssue = c.health_issue ?? 0;
                  const simIssue = c.sim_issue ?? Math.max(0, c.online - c.sim_ready);
                  const dvrNotRec = c.dvr_not_recording ?? 0;
                  const dvrDisc = c.dvr_disconnected ?? 0;

                  return (
                    <tr
                      key={c.name}
                      className="text-[13px] hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white border-r-2 border-r-slate-300 dark:border-r-slate-700">
                        {c.name}
                      </td>

                      {/* Devices */}
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-slate-800 dark:text-slate-100 bg-blue-500/[0.02] dark:bg-blue-500/[0.03]">
                        {c.total}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono font-bold tabular-nums bg-blue-500/[0.02] dark:bg-blue-500/[0.03] ${
                          c.online > 0
                            ? "text-emerald-600 dark:text-[#00c875]"
                            : "text-slate-400 dark:text-slate-600"
                        }`}
                      >
                        {c.online}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums bg-blue-500/[0.02] dark:bg-blue-500/[0.03] border-r-2 border-r-blue-300 dark:border-r-blue-700">
                        {c.offline > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              openDetailModal("offline", `${c.name} — Offline Devices`, c.name)
                            }
                            className="text-rose-600 dark:text-[#e2445c] underline decoration-rose-400/60 hover:decoration-rose-600 underline-offset-4 cursor-pointer"
                            title={`Click to view ${c.name} offline devices`}
                          >
                            {c.offline}
                          </button>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">0</span>
                        )}
                      </td>

                      {/* System Health */}
                      <td
                        className={`py-3 px-3 text-right font-mono font-bold tabular-nums bg-teal-500/[0.02] dark:bg-teal-500/[0.03] ${
                          healthNormal > 0
                            ? "text-emerald-600 dark:text-[#00c875]"
                            : "text-slate-400 dark:text-slate-600"
                        }`}
                      >
                        {healthNormal}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums bg-teal-500/[0.02] dark:bg-teal-500/[0.03] border-r-2 border-r-teal-300 dark:border-r-teal-700">
                        {healthIssue > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              openDetailModal("hardware_issue", `${c.name} — Hardware Issues`, c.name)
                            }
                            className="text-amber-600 dark:text-[#fdab3d] underline decoration-amber-400/60 hover:decoration-amber-600 underline-offset-4 cursor-pointer"
                            title={`Click to view ${c.name} hardware issues`}
                          >
                            {healthIssue}
                          </button>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">0</span>
                        )}
                      </td>

                      {/* Cellular */}
                      <td
                        className={`py-3 px-3 text-right font-mono font-bold tabular-nums bg-indigo-500/[0.02] dark:bg-indigo-500/[0.03] ${
                          c.sim_ready > 0
                            ? "text-sky-600 dark:text-[#00d2ff]"
                            : "text-slate-400 dark:text-slate-600"
                        }`}
                      >
                        {c.sim_ready}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums bg-indigo-500/[0.02] dark:bg-indigo-500/[0.03] border-r-2 border-r-indigo-300 dark:border-r-indigo-700">
                        {simIssue > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              openDetailModal("cellular_issue", `${c.name} — Cellular Issue`, c.name)
                            }
                            className="text-rose-600 dark:text-[#e2445c] underline decoration-rose-400/60 hover:decoration-rose-600 underline-offset-4 cursor-pointer"
                            title={`Click to view ${c.name} cellular issues`}
                          >
                            {simIssue}
                          </button>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">0</span>
                        )}
                      </td>

                      {/* DVR & Recording */}
                      <td
                        className={`py-3 px-3 text-right font-mono font-bold tabular-nums bg-amber-500/[0.02] dark:bg-amber-500/[0.03] ${
                          c.recording_active > 0
                            ? "text-emerald-600 dark:text-[#00c875]"
                            : "text-slate-400 dark:text-slate-600"
                        }`}
                      >
                        {c.recording_active}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums bg-amber-500/[0.02] dark:bg-amber-500/[0.03]">
                        {dvrNotRec > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              openDetailModal("dvr_not_recording", `${c.name} — Not Recording`, c.name)
                            }
                            className="text-amber-600 dark:text-[#fdab3d] underline decoration-amber-400/60 hover:decoration-amber-600 underline-offset-4 cursor-pointer"
                            title={`Click to view ${c.name} not recording devices`}
                          >
                            {dvrNotRec}
                          </button>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">0</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums bg-amber-500/[0.02] dark:bg-amber-500/[0.03]">
                        {dvrDisc > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              openDetailModal("dvr_disconnected", `${c.name} — DVR Disconnected`, c.name)
                            }
                            className="text-rose-600 dark:text-[#e2445c] underline decoration-rose-400/60 hover:decoration-rose-600 underline-offset-4 cursor-pointer"
                            title={`Click to view ${c.name} disconnected DVRs`}
                          >
                            {dvrDisc}
                          </button>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">0</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Unified Issue / Offline Drill-Down Modal */}
      <OfflineDiagnosticsModal
        open={detailModal.open}
        category={detailModal.category}
        title={detailModal.title}
        clientFilter={detailModal.client}
        onClose={() => setDetailModal((prev) => ({ ...prev, open: false }))}
      />
    </AppLayout>
  );
}
