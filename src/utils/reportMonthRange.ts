const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

const FULL_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

const MONTH_NAME_TO_INDEX: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4, mei: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7, agu: 7, agustus: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9, okt: 9, oktober: 9,
  nov: 10, november: 10,
  dec: 11, december: 11, des: 11, desember: 11,
};

export interface ReportMonthOption {
  key: string;             // "YYYY-MM"
  year: number;
  monthIndex: number;      // 0..11
  monthShort: string;      // "Nov"
  monthFull: string;       // "November"
  label: string;           // "November 2026"
  daysInMonth: number;     // 28..31
  todayDay: number | null; // day of month if this is current WIB month, else null
}

function getWibToday(): { year: number; monthIndex: number; day: number } {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 3600 * 1000);
  return {
    year: wib.getUTCFullYear(),
    monthIndex: wib.getUTCMonth(),
    day: wib.getUTCDate(),
  };
}

export function buildMonthOption(year: number, monthIndex: number): ReportMonthOption {
  const today = getWibToday();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const monthShort = SHORT_MONTHS[monthIndex] ?? "Jan";
  const monthFull = FULL_MONTHS[monthIndex] ?? "January";
  const key = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
  return {
    key,
    year,
    monthIndex,
    monthShort,
    monthFull,
    label: `${monthFull} ${year}`,
    daysInMonth,
    todayDay: year === today.year && monthIndex === today.monthIndex ? today.day : null,
  };
}

function parseSingleDate(raw: string): { year: number; monthIndex: number; day: number } | null {
  const s = (raw || "").trim();
  if (!s) return null;

  // Format: YYYY-MM-DD
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    const y = Number(iso[1]);
    const m = Number(iso[2]) - 1;
    const d = Number(iso[3]);
    if (y >= 2000 && m >= 0 && m <= 11 && d >= 1 && d <= 31) {
      return { year: y, monthIndex: m, day: d };
    }
  }

  // Format: DD Mon YYYY (e.g. "01 Nov 2026")
  const dmy = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (dmy) {
    const d = Number(dmy[1]);
    const m = MONTH_NAME_TO_INDEX[dmy[2].toLowerCase()];
    const y = Number(dmy[3]);
    if (m !== undefined && y >= 2000 && d >= 1 && d <= 31) {
      return { year: y, monthIndex: m, day: d };
    }
  }

  // Format: Mon YYYY (e.g. "Nov 2026")
  const my = s.match(/^([A-Za-z]+)\s+(\d{4})/);
  if (my) {
    const m = MONTH_NAME_TO_INDEX[my[1].toLowerCase()];
    const y = Number(my[2]);
    if (m !== undefined && y >= 2000) {
      return { year: y, monthIndex: m, day: 1 };
    }
  }

  return null;
}

export function extractMonthKeyFromDateStr(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  const parsed = parseSingleDate(dateStr);
  if (!parsed) return null;
  return `${parsed.year}-${String(parsed.monthIndex + 1).padStart(2, "0")}`;
}

export function parseReportDateRangeMonths(
  periodStr?: string | null,
  breakdownDates?: Array<{ date?: string }>,
): ReportMonthOption[] {
  const raw = (periodStr || "").trim();
  if (raw) {
    const parts = raw.split(/\s+[-–]\s+/);
    if (parts.length >= 2) {
      const start = parseSingleDate(parts[0]);
      const end = parseSingleDate(parts[parts.length - 1]);
      if (start && end) {
        const startTotal = start.year * 12 + start.monthIndex;
        const endTotal = end.year * 12 + end.monthIndex;
        const lo = Math.min(startTotal, endTotal);
        const hi = Math.max(startTotal, endTotal);
        // Cap sanity at 36 months
        const clampedHi = Math.min(hi, lo + 35);
        const months: ReportMonthOption[] = [];
        for (let cur = lo; cur <= clampedHi; cur++) {
          months.push(buildMonthOption(Math.floor(cur / 12), cur % 12));
        }
        if (months.length > 0) return months;
      }
    } else {
      const single = parseSingleDate(raw);
      if (single) return [buildMonthOption(single.year, single.monthIndex)];
    }
  }

  if (breakdownDates && breakdownDates.length > 0) {
    const seen = new Map<string, ReportMonthOption>();
    for (const row of breakdownDates) {
      const parsed = parseSingleDate(row.date || "");
      if (parsed) {
        const opt = buildMonthOption(parsed.year, parsed.monthIndex);
        if (!seen.has(opt.key)) seen.set(opt.key, opt);
      }
    }
    if (seen.size > 0) {
      return Array.from(seen.values()).sort((a, b) => a.key.localeCompare(b.key));
    }
  }

  const today = getWibToday();
  return [buildMonthOption(today.year, today.monthIndex)];
}

export function matchesEventDateInMonth(
  evText: string,
  dayNum: number,
  month: ReportMonthOption,
): boolean {
  const s = (evText || "").trim();
  if (!s) return false;
  const padDay = String(dayNum).padStart(2, "0");
  const padMon = String(month.monthIndex + 1).padStart(2, "0");
  const isoDate = `${month.year}-${padMon}-${padDay}`;
  const dmyPad = `${padDay} ${month.monthShort} ${month.year}`;
  const dmyShort = `${dayNum} ${month.monthShort} ${month.year}`;
  const dmPad = `${padDay} ${month.monthShort}`;

  return (
    s.includes(isoDate) ||
    s.toLowerCase().includes(dmyPad.toLowerCase()) ||
    s.toLowerCase().includes(dmyShort.toLowerCase()) ||
    s.toLowerCase().startsWith(dmPad.toLowerCase())
  );
}

const WIB_OFFSET_MS = 7 * 3600 * 1000;

function parseWibTimestampMs(raw?: string | null): number | null {
  const s = (raw || "").trim();
  if (!s) return null;

  // ISO: YYYY-MM-DD HH:MM(:SS)? or YYYY-MM-DDTHH:MM(:SS)?
  const iso = s.match(
    /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/,
  );
  if (iso) {
    const y = Number(iso[1]);
    const mo = Number(iso[2]) - 1;
    const d = Number(iso[3]);
    const hh = iso[4] !== undefined ? Number(iso[4]) : 0;
    const mm = iso[5] !== undefined ? Number(iso[5]) : 0;
    const ss = iso[6] !== undefined ? Number(iso[6]) : 0;
    return Date.UTC(y, mo, d, hh, mm, ss) - WIB_OFFSET_MS;
  }

  // DMY: DD Mon YYYY HH:MM(:SS)?
  const dmy = s.match(
    /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/,
  );
  if (dmy) {
    const d = Number(dmy[1]);
    const mo = MONTH_NAME_TO_INDEX[dmy[2].toLowerCase()];
    const y = Number(dmy[3]);
    if (mo !== undefined) {
      const hh = dmy[4] !== undefined ? Number(dmy[4]) : 0;
      const mm = dmy[5] !== undefined ? Number(dmy[5]) : 0;
      const ss = dmy[6] !== undefined ? Number(dmy[6]) : 0;
      return Date.UTC(y, mo, d, hh, mm, ss) - WIB_OFFSET_MS;
    }
  }

  return null;
}

function formatWibIso(ms: number): string {
  const wib = new Date(ms + WIB_OFFSET_MS);
  const y = wib.getUTCFullYear();
  const mo = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const d = String(wib.getUTCDate()).padStart(2, "0");
  const hh = String(wib.getUTCHours()).padStart(2, "0");
  const mm = String(wib.getUTCMinutes()).padStart(2, "0");
  const ss = String(wib.getUTCSeconds()).padStart(2, "0");
  return `${y}-${mo}-${d} ${hh}:${mm}:${ss}`;
}

function formatClippedDuration(totalMinutes: number): string {
  const mins = Math.max(1, Math.round(totalMinutes));
  if (mins >= 1439) return "24h";
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${mins}m`;
}

/**
 * International SLA standard day-scoped incident filter & window clipper:
 * - Keeps every incident whose [start_time, end_time] interval overlaps the selected WIB day.
 * - Clips cross-midnight / multi-day incidents to [00:00:00, 23:59:59] (or Now if ongoing today)
 *   so the daily incident list reconciles 100% with that day's uptime/downtime bar & table.
 */
export function filterAndClipEventsForDay<
  T extends {
    start_time?: string | null;
    end_time?: string | null;
    date_str?: string | null;
    duration?: string | null;
    duration_minutes?: number | null;
    status?: string | null;
  },
>(events: T[], dayNum: number, month: ReportMonthOption): T[] {
  const padDay = String(dayNum).padStart(2, "0");
  const padMon = String(month.monthIndex + 1).padStart(2, "0");
  const isoDay = `${month.year}-${padMon}-${padDay}`;
  const dayStartMs = Date.UTC(month.year, month.monthIndex, dayNum, 0, 0, 0) - WIB_OFFSET_MS;
  const dayEndMs = Date.UTC(month.year, month.monthIndex, dayNum, 23, 59, 59) - WIB_OFFSET_MS;
  const nowMs = Date.now();
  const isSelectedToday = month.todayDay === dayNum;

  const result: T[] = [];

  for (const ev of events) {
    const stMs =
      parseWibTimestampMs(ev.start_time) ??
      parseWibTimestampMs(ev.date_str);

    if (stMs === null) {
      const ds = String(ev.date_str || ev.start_time || "");
      if (matchesEventDateInMonth(ds, dayNum, month)) {
        result.push(ev);
      }
      continue;
    }

    const endRaw = String(ev.end_time || "").trim();
    const isOngoing =
      !endRaw ||
      endRaw === "-" ||
      /ongoing|now|present/i.test(endRaw) ||
      String(ev.status || "").toLowerCase() === "active";

    let etMs: number;
    if (isOngoing) {
      etMs = Math.max(stMs, nowMs);
    } else {
      const parsedEnd = parseWibTimestampMs(endRaw);
      if (parsedEnd !== null) {
        etMs = Math.max(stMs, parsedEnd);
      } else {
        const durFallbackMin = Number(ev.duration_minutes || 1);
        etMs = stMs + Math.max(1, durFallbackMin) * 60_000;
      }
    }

    // Check overlap with [dayStartMs, dayEndMs]
    if (stMs > dayEndMs) continue;
    if (etMs < dayStartMs) continue;
    // Exclude an incident that ended right at 00:00:00 of selectedDay
    if (stMs < dayStartMs && etMs <= dayStartMs) continue;

    // Strictly inside selectedDay -> keep original untouched
    if (stMs >= dayStartMs && etMs <= dayEndMs) {
      result.push(ev);
      continue;
    }

    // Cross-midnight / multi-day incident -> clip to selectedDay window
    const clipStartMs = Math.max(stMs, dayStartMs);
    const effectiveDayCapMs = isOngoing && isSelectedToday ? Math.min(dayEndMs, nowMs) : dayEndMs;
    const clipEndMs = Math.min(etMs, effectiveDayCapMs);
    if (clipEndMs < clipStartMs) continue;

    const clipDurMin = Math.max(1, Math.round((clipEndMs - clipStartMs) / 60_000));
    const clipEndStr =
      isOngoing && isSelectedToday ? "Now (Ongoing)" : formatWibIso(clipEndMs);

    result.push({
      ...ev,
      start_time: formatWibIso(clipStartMs),
      end_time: clipEndStr,
      date_str: isoDay,
      duration: formatClippedDuration(clipDurMin),
      duration_minutes: clipDurMin,
    });
  }

  return result;
}
