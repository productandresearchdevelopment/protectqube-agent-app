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
