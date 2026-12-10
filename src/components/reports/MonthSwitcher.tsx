"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReportMonthOption } from "@/utils/reportMonthRange";

interface MonthSwitcherProps {
  months: ReportMonthOption[];
  activeIndex: number;
  onChange: (nextIndex: number) => void;
}

export const MonthSwitcher: React.FC<MonthSwitcherProps> = ({
  months,
  activeIndex,
  onChange,
}) => {
  const safeIdx = Math.max(0, Math.min(activeIndex, Math.max(0, months.length - 1)));
  const current = months[safeIdx];
  const canPrev = safeIdx > 0;
  const canNext = safeIdx < months.length - 1;

  if (!current) return null;

  return (
    <div className="inline-flex items-center gap-1.5 select-none">
      <button
        type="button"
        disabled={!canPrev}
        onClick={() => canPrev && onChange(safeIdx - 1)}
        title={canPrev ? `Previous: ${months[safeIdx - 1].label}` : "Start of selected range"}
        className={`inline-flex items-center justify-center size-6 rounded-md border transition-colors ${
          canPrev
            ? "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            : "border-slate-100 dark:border-slate-800/70 bg-slate-50/70 dark:bg-slate-900/30 text-slate-300 dark:text-slate-700 cursor-not-allowed"
        }`}
        aria-label="Previous month"
      >
        <ChevronLeft className="size-3.5" />
      </button>

      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 min-w-[108px] text-center tabular-nums">
        {current.label}
      </span>

      <button
        type="button"
        disabled={!canNext}
        onClick={() => canNext && onChange(safeIdx + 1)}
        title={canNext ? `Next: ${months[safeIdx + 1].label}` : "End of selected range"}
        className={`inline-flex items-center justify-center size-6 rounded-md border transition-colors ${
          canNext
            ? "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            : "border-slate-100 dark:border-slate-800/70 bg-slate-50/70 dark:bg-slate-900/30 text-slate-300 dark:text-slate-700 cursor-not-allowed"
        }`}
        aria-label="Next month"
      >
        <ChevronRight className="size-3.5" />
      </button>
    </div>
  );
};
