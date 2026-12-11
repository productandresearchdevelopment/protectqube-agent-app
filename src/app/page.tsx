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
  Clock,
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

  const { data: overview, dataUpdatedAt } = useOverviewSummary();

  const lastUpdatedText = dataUpdatedAt
    ? new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Jakarta",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(dataUpdatedAt)) + " WIB"
    : null;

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
    <AppLayout
      title="Overview"
      headerRight={
        lastUpdatedText ? (
          <span
            className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 select-none"
            title="Last synced telemetry snapshot"
          >
            <Clock className="size-3.5 text-slate-400 dark:text-slate-500 shrink-0" strokeWidth={1.75} />
            <span>
              Last update:{" "}
              <span className="font-medium font-mono tabular-nums text-slate-700 dark:text-slate-200">
                {lastUpdatedText}
              </span>
            </span>
          </span>
        ) : null
      }
    >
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
              dotClass: "bg-[#ff7a59]",
              surfaceClass:
                "bg-[#fff5f0] dark:bg-[#ff7a59]/[0.12] border-[#ff7a59]/50 dark:border-[#ff7a59]/50",
              hoverClass: "",
              titleClass: "text-[#9a3412] dark:text-[#ffb49e]",
              badgeClass:
                "bg-[#ff7a59]/15 text-[#c2410c] dark:text-[#ffa38a] border-[#ff7a59]/25",
              valueClass: "text-[#c2410c] dark:text-white",
              subNumClass: "text-[#9a3412] dark:text-slate-100",
              dividerClass: "border-[#ff7a59]/15 dark:border-[#ff7a59]/20",
              blackVal: fleet?.smartbox_hitam.total ?? 0,
              whiteVal: fleet?.smartbox_putih.total ?? 0,
              href: null as string | null,
            },
            {
              title: "Device Online",
              value: onlineCount,
              badge: `${onlinePct}%`,
              dotClass: "bg-emerald-500 animate-pulse",
              surfaceClass:
                "bg-emerald-50/85 dark:bg-emerald-500/[0.11] border-emerald-400/70 dark:border-emerald-500/50",
              hoverClass: "hover:border-emerald-500 dark:hover:border-emerald-400 hover:shadow-xs",
              titleClass: "text-emerald-900 dark:text-emerald-200",
              badgeClass:
                "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
              valueClass: "text-emerald-600 dark:text-emerald-400",
              subNumClass: "text-emerald-700 dark:text-emerald-400",
              dividerClass: "border-emerald-200/70 dark:border-emerald-500/20",
              blackVal: fleet?.smartbox_hitam.online ?? 0,
              whiteVal: fleet?.smartbox_putih.online ?? 0,
              href: "/system-health?status=Online",
            },
            {
              title: "Device Offline",
              value: offlineCount,
              badge:
                totalGateways > 0
                  ? `${((offlineCount / totalGateways) * 100).toFixed(1)}%`
                  : "0%",
              dotClass: "bg-rose-500",
              surfaceClass:
                "bg-rose-50/85 dark:bg-rose-500/[0.11] border-rose-400/70 dark:border-rose-500/50",
              hoverClass: "hover:border-rose-500 dark:hover:border-rose-400 hover:shadow-xs",
              titleClass: "text-rose-900 dark:text-rose-200",
              badgeClass:
                "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25",
              valueClass: "text-rose-600 dark:text-rose-400",
              subNumClass: "text-rose-700 dark:text-rose-400",
              dividerClass: "border-rose-200/70 dark:border-rose-500/20",
              blackVal: fleet?.smartbox_hitam.offline ?? 0,
              whiteVal: fleet?.smartbox_putih.offline ?? 0,
              href: null as string | null,
              onClick: () => openDetailModal("offline", "Offline Devices Detail"),
            },
          ].map((card) => {
            const inner = (
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`size-2.5 rounded-full shrink-0 ${card.dotClass}`} />
                    <span className={`text-sm font-bold truncate ${card.titleClass}`}>
                      {card.title}
                    </span>
                    {card.badge && (
                      <span
                        className={`text-xs font-bold font-mono px-2 py-0.5 rounded-full border shrink-0 ${card.badgeClass}`}
                      >
                        {card.badge}
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-3xl font-bold tracking-tight mt-2.5 leading-none font-mono tabular-nums ${card.valueClass}`}
                  >
                    {card.value.toLocaleString()}
                  </div>
                </div>

                <div className={`pl-3.5 border-l ${card.dividerClass} space-y-1.5 shrink-0 min-w-[136px]`}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 font-medium">
                      <span className="inline-flex items-center justify-center w-6 h-4 rounded bg-white/85 dark:bg-slate-900/60 border border-black/5 dark:border-white/10">
                        <SmartBoxIllustration isWhite={false} className="w-5 h-auto" />
                      </span>
                      <span>Black</span>
                    </span>
                    <strong className={`text-sm font-mono font-bold leading-none tabular-nums ${card.subNumClass}`}>
                      {card.blackVal.toLocaleString()}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 font-medium">
                      <span className="inline-flex items-center justify-center w-6 h-4 rounded bg-white/85 dark:bg-slate-900/60 border border-black/5 dark:border-white/10">
                        <SmartBoxIllustration isWhite={true} className="w-5 h-auto" />
                      </span>
                      <span>White</span>
                    </span>
                    <strong className={`text-sm font-mono font-bold leading-none tabular-nums ${card.subNumClass}`}>
                      {card.whiteVal.toLocaleString()}
                    </strong>
                  </div>
                </div>
              </div>
            );

            const baseClass = `${card.surfaceClass} ${card.hoverClass} border-2 rounded-2xl px-4.5 py-4 transition-all`;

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
            offlineLabel="Power / Agent / Sudden"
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
            offlineLabel="Signal / SIM / Modem"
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
            iconClass="bg-[#ff7a59]/10 text-[#ff7a59]"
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
        <div className="bg-white dark:bg-[#0a1224] border border-slate-200/80 dark:border-slate-800/90 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-xl bg-[#ff7a59]/10 text-[#ff7a59] flex items-center justify-center">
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

          <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                {/* Row 1: Soft Warm-Harmonized Module Group Headers */}
                <tr className="text-[10px] font-semibold uppercase tracking-wider">
                  <th
                    rowSpan={2}
                    className="py-2.5 px-4 text-left bg-slate-50/90 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 border-r border-slate-200/80 dark:border-slate-800 border-b border-slate-200/80 dark:border-slate-800 align-middle"
                  >
                    Client
                  </th>
                  <th
                    colSpan={3}
                    className="py-2 px-3 text-center bg-[#fff4f0] dark:bg-[#ff7a59]/12 text-[#c2410c] dark:text-[#ffa38a] border-r border-slate-200/80 dark:border-slate-800 border-b border-[#ff7a59]/15 dark:border-[#ff7a59]/20"
                  >
                    Devices
                  </th>
                  <th
                    colSpan={2}
                    className="py-2 px-3 text-center bg-emerald-50/75 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-r border-slate-200/80 dark:border-slate-800 border-b border-emerald-200/60 dark:border-emerald-500/20"
                  >
                    System Health
                  </th>
                  <th
                    colSpan={2}
                    className="py-2 px-3 text-center bg-teal-50/75 dark:bg-teal-500/10 text-teal-800 dark:text-teal-300 border-r border-slate-200/80 dark:border-slate-800 border-b border-teal-200/60 dark:border-teal-500/20"
                  >
                    Cellular
                  </th>
                  <th
                    colSpan={3}
                    className="py-2 px-3 text-center bg-amber-50/80 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border-b border-amber-200/60 dark:border-amber-500/20"
                  >
                    DVR &amp; Recording
                  </th>
                </tr>

                {/* Row 2: Sub-column Headers */}
                <tr className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200/80 dark:border-slate-800">
                  <th className="py-2 px-3 text-right bg-[#fff9f6] dark:bg-[#ff7a59]/[0.05]">Total</th>
                  <th className="py-2 px-3 text-right bg-[#fff9f6] dark:bg-[#ff7a59]/[0.05]">Online</th>
                  <th className="py-2 px-3 text-right bg-[#fff9f6] dark:bg-[#ff7a59]/[0.05] border-r border-slate-200/80 dark:border-slate-800">
                    Offline
                  </th>

                  <th className="py-2 px-3 text-right bg-emerald-50/35 dark:bg-emerald-500/[0.04]">Healthy</th>
                  <th className="py-2 px-3 text-right bg-emerald-50/35 dark:bg-emerald-500/[0.04] border-r border-slate-200/80 dark:border-slate-800">
                    HW Issue
                  </th>

                  <th className="py-2 px-3 text-right bg-teal-50/35 dark:bg-teal-500/[0.04]">Connected</th>
                  <th className="py-2 px-3 text-right bg-teal-50/35 dark:bg-teal-500/[0.04] border-r border-slate-200/80 dark:border-slate-800">
                    Issue
                  </th>

                  <th className="py-2 px-3 text-right bg-amber-50/40 dark:bg-amber-500/[0.04]">Recording</th>
                  <th className="py-2 px-3 text-right bg-amber-50/40 dark:bg-amber-500/[0.04]">Not Rec</th>
                  <th className="py-2 px-3 text-right bg-amber-50/40 dark:bg-amber-500/[0.04]">DVR Down</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {clientsSummary.map((c) => {
                  const healthNormal = c.health_normal ?? c.online;
                  const healthIssue = c.health_issue ?? 0;
                  const simIssue = c.sim_issue ?? Math.max(0, c.online - c.sim_ready);
                  const dvrNotRec = c.dvr_not_recording ?? 0;
                  const dvrDisc = c.dvr_disconnected ?? 0;

                  return (
                    <tr
                      key={c.name}
                      className="text-[13px] hover:bg-slate-50/80 dark:hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white border-r border-slate-200/70 dark:border-slate-800">
                        {c.name}
                      </td>

                      {/* Devices */}
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white bg-[#ff7a59]/[0.015] dark:bg-[#ff7a59]/[0.02]">
                        {c.total}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono font-semibold tabular-nums bg-[#ff7a59]/[0.015] dark:bg-[#ff7a59]/[0.02] ${
                          c.online > 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-slate-300 dark:text-slate-700 font-normal"
                        }`}
                      >
                        {c.online}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums bg-[#ff7a59]/[0.015] dark:bg-[#ff7a59]/[0.02] border-r border-slate-200/70 dark:border-slate-800">
                        {c.offline > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              openDetailModal("offline", `${c.name} — Offline Devices`, c.name)
                            }
                            className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 transition-colors cursor-pointer"
                            title={`Click to view ${c.name} offline devices`}
                          >
                            {c.offline}
                          </button>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-700 font-normal">0</span>
                        )}
                      </td>

                      {/* System Health */}
                      <td
                        className={`py-3 px-3 text-right font-mono font-semibold tabular-nums bg-emerald-500/[0.015] dark:bg-emerald-500/[0.02] ${
                          healthNormal > 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-slate-300 dark:text-slate-700 font-normal"
                        }`}
                      >
                        {healthNormal}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums bg-emerald-500/[0.015] dark:bg-emerald-500/[0.02] border-r border-slate-200/70 dark:border-slate-800">
                        {healthIssue > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              openDetailModal("hardware_issue", `${c.name} — Hardware Issues`, c.name)
                            }
                            className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 transition-colors cursor-pointer"
                            title={`Click to view ${c.name} hardware issues`}
                          >
                            {healthIssue}
                          </button>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-700 font-normal">0</span>
                        )}
                      </td>

                      {/* Cellular */}
                      <td
                        className={`py-3 px-3 text-right font-mono font-semibold tabular-nums bg-teal-500/[0.015] dark:bg-teal-500/[0.02] ${
                          c.sim_ready > 0
                            ? "text-teal-600 dark:text-teal-400"
                            : "text-slate-300 dark:text-slate-700 font-normal"
                        }`}
                      >
                        {c.sim_ready}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums bg-teal-500/[0.015] dark:bg-teal-500/[0.02] border-r border-slate-200/70 dark:border-slate-800">
                        {simIssue > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              openDetailModal("cellular_issue", `${c.name} — Cellular Issue`, c.name)
                            }
                            className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 transition-colors cursor-pointer"
                            title={`Click to view ${c.name} cellular issues`}
                          >
                            {simIssue}
                          </button>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-700 font-normal">0</span>
                        )}
                      </td>

                      {/* DVR & Recording */}
                      <td
                        className={`py-3 px-3 text-right font-mono font-semibold tabular-nums bg-amber-500/[0.015] dark:bg-amber-500/[0.02] ${
                          c.recording_active > 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-slate-300 dark:text-slate-700 font-normal"
                        }`}
                      >
                        {c.recording_active}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums bg-amber-500/[0.015] dark:bg-amber-500/[0.02]">
                        {dvrNotRec > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              openDetailModal("dvr_not_recording", `${c.name} — Not Recording`, c.name)
                            }
                            className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 transition-colors cursor-pointer"
                            title={`Click to view ${c.name} not recording devices`}
                          >
                            {dvrNotRec}
                          </button>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-700 font-normal">0</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums bg-amber-500/[0.015] dark:bg-amber-500/[0.02]">
                        {dvrDisc > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              openDetailModal("dvr_disconnected", `${c.name} — DVR Disconnected`, c.name)
                            }
                            className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 transition-colors cursor-pointer"
                            title={`Click to view ${c.name} disconnected DVRs`}
                          >
                            {dvrDisc}
                          </button>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-700 font-normal">0</span>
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
