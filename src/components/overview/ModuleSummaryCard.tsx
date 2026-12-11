"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { SmartBoxIllustration } from "@/components/ui/SummaryCard";

export interface ModuleBreakdownRow {
  label: string;
  val: number;
  black: number;
  white: number;
  dotColor: string;
  barColor: string;
  valClass: string;
  category?: string | null;
  modalTitle?: string;
}

interface ModuleSummaryCardProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconClass: string;
  detailHref: string;
  headlinePct: string;
  headlineLabel: string;
  totalDevices: number;
  fleetTotal?: number;
  offlineCount?: number;
  offlineLabel?: string;
  offlineCategory?: string;
  offlineModalTitle?: string;
  totalLabel?: string;
  rows: ModuleBreakdownRow[];
  onSelectCategory: (category: string, modalTitle: string) => void;
}

export const ModuleSummaryCard: React.FC<ModuleSummaryCardProps> = ({
  title,
  subtitle,
  icon,
  iconClass,
  detailHref,
  headlinePct,
  headlineLabel,
  totalDevices,
  fleetTotal,
  offlineCount = 0,
  offlineLabel = "— status unavailable",
  offlineCategory = "offline",
  offlineModalTitle = "Offline Devices Detail",
  totalLabel = "devices",
  rows,
  onSelectCategory,
}) => {
  const safeTotal = Math.max(
    totalDevices,
    rows.reduce((acc, r) => acc + r.val, 0),
    1
  );

  return (
    <div className="bg-white dark:bg-[#0a1224] border border-slate-200/80 dark:border-slate-800/90 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 dark:border-slate-800/70">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`size-9 rounded-xl flex items-center justify-center shrink-0 ${iconClass}`}
          >
            {icon}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {title}
            </h3>
            <p className="text-[11px] text-slate-400 truncate">{subtitle}</p>
          </div>
        </div>
        <Link
          href={detailHref}
          className="text-xs font-semibold text-slate-500 hover:text-[#ff7a59] dark:text-slate-400 dark:hover:text-[#ff7a59] inline-flex items-center gap-0.5 shrink-0 transition-colors"
        >
          Detail <ChevronRight className="size-3.5" />
        </Link>
      </div>

      {/* Headline KPI + Full-Width Segmented Bar */}
      <div className="pt-4 pb-4">
        <div className="flex items-baseline justify-between gap-2 mb-2">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
              {headlinePct}
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {headlineLabel}
            </span>
          </div>
          <span className="text-xs font-mono tabular-nums">
            {fleetTotal !== undefined ? (
              <>
                <span className="font-bold text-emerald-600 dark:text-[#00c875]">
                  {totalDevices}
                </span>
                <span className="font-semibold text-slate-500 dark:text-slate-400">
                  {" "}
                  / {fleetTotal} {totalLabel}
                </span>
              </>
            ) : (
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {totalDevices} {totalLabel}
              </span>
            )}
          </span>
        </div>

        <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800/90 overflow-hidden flex gap-0.5">
          {rows
            .filter((r) => r.val > 0)
            .map((r) => {
              const pct = (r.val / safeTotal) * 100;
              return (
                <div
                  key={r.label}
                  className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
                  style={{
                    width: `${Math.max(pct, 1.5)}%`,
                    backgroundColor: r.barColor,
                  }}
                  title={`${r.label}: ${r.val} (Black ${r.black}, White ${r.white})`}
                />
              );
            })}
        </div>
      </div>

      {/* Laser-Aligned 4-Column Breakdown (top-aligned across all cards) */}
      <div>
        <div className="grid grid-cols-[1fr_56px_56px_64px] items-center px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800/70">
          <span>Status</span>
          <span className="inline-flex items-center justify-end gap-1" title="SmartBox Black">
            <span className="inline-flex items-center justify-center w-5 h-3.5 rounded bg-slate-200/90 dark:bg-slate-800">
              <SmartBoxIllustration isWhite={false} className="w-4 h-auto" />
            </span>
            <span>Blk</span>
          </span>
          <span className="inline-flex items-center justify-end gap-1" title="SmartBox White">
            <span className="inline-flex items-center justify-center w-5 h-3.5 rounded bg-slate-200/90 dark:bg-slate-800">
              <SmartBoxIllustration isWhite={true} className="w-4 h-auto" />
            </span>
            <span>Wht</span>
          </span>
          <span className="text-right pr-4">Total</span>
        </div>

        <div className="divide-y divide-slate-100/80 dark:divide-slate-800/50 mt-0.5">
          {rows.map((r) => {
            const clickable = Boolean(r.category && r.val > 0);
            const content = (
              <>
                <span className="flex items-center gap-2 min-w-0">
                  <span className={`size-2 rounded-full shrink-0 ${r.dotColor}`} />
                  <span
                    className={`truncate ${
                      clickable
                        ? "font-medium text-slate-700 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {r.label}
                  </span>
                </span>

                <span
                  className={`text-right font-mono tabular-nums ${
                    r.black > 0
                      ? "text-slate-700 dark:text-slate-300 font-medium"
                      : "text-slate-300 dark:text-slate-700"
                  }`}
                >
                  {r.black}
                </span>

                <span
                  className={`text-right font-mono tabular-nums ${
                    r.white > 0
                      ? "text-slate-700 dark:text-slate-300 font-medium"
                      : "text-slate-300 dark:text-slate-700"
                  }`}
                >
                  {r.white}
                </span>

                <span className="flex items-center justify-end gap-1 font-mono tabular-nums">
                  <span
                    className={`font-bold ${
                      r.val > 0 ? r.valClass : "text-slate-300 dark:text-slate-700"
                    }`}
                  >
                    {r.val}
                  </span>
                  <span className="w-3.5 flex items-center justify-center">
                    {clickable && (
                      <ChevronRight className="size-3.5 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                    )}
                  </span>
                </span>
              </>
            );

            return clickable ? (
              <button
                key={r.label}
                type="button"
                onClick={() =>
                  onSelectCategory(r.category!, r.modalTitle || r.label)
                }
                className="w-full grid grid-cols-[1fr_56px_56px_64px] items-center px-2.5 py-2 text-xs text-left rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer group"
              >
                {content}
              </button>
            ) : (
              <div
                key={r.label}
                className="grid grid-cols-[1fr_56px_56px_64px] items-center px-2.5 py-2 text-xs"
              >
                {content}
              </div>
            );
          })}
        </div>
      </div>

      {/* Offline Context Footer (only shown when scoped offline causes exist for this module) */}
      {offlineCount > 0 && (
        <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800/70">
          <button
            type="button"
            onClick={() => onSelectCategory(offlineCategory, offlineModalTitle)}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 -mx-0.5 rounded-lg hover:bg-rose-50/70 dark:hover:bg-rose-950/30 transition-colors cursor-pointer group"
          >
            <span className="inline-flex items-center gap-2 min-w-0 text-xs">
              <span className="px-1.5 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold font-mono tabular-nums shrink-0">
                {offlineCount} offline
              </span>
              <span className="text-slate-500 dark:text-slate-400 truncate">
                {offlineLabel.replace(/^—\s*/, "")}
              </span>
            </span>
            <ChevronRight className="size-3.5 text-slate-400 group-hover:text-rose-500 group-hover:translate-x-0.5 transition-all shrink-0" />
          </button>
        </div>
      )}
    </div>
  );
};
