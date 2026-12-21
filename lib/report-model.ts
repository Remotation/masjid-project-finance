import { formatDisplayDate, isIsoDate } from "@/lib/dates";
import { isUuid } from "@/lib/filters";
import { paisaToRupees } from "@/lib/money";

/**
 * Period and totals for the expense reports.
 *
 * The shape follows a fund statement (QuickBooks Budget vs. Actual, Zoho
 * Expense by Category, and a nonprofit pledge report):
 * the budget or pledge is the assigned amount, spending is only what falls
 * in the selected period, and remaining is assigned minus that spending.
 * Cleared / not cleared splits the same period total. "Cleared" means the
 * invoice is marked paid.
 */

export const REPORT_PRESETS = [
  { id: "this-month", label: "This month" },
  { id: "last-month", label: "Last month" },
  { id: "this-quarter", label: "This quarter" },
  { id: "this-year", label: "This year" },
  { id: "all", label: "All time" },
] as const;

export type ReportPreset = (typeof REPORT_PRESETS)[number]["id"];

export type ReportStatus = "all" | "cleared" | "uncleared";

export type ReportFilters = {
  preset: ReportPreset | "custom";
  from?: string;
  to?: string;
  headId?: string;
  subheadId?: string;
  donorId?: string;
  donorTypeId?: string;
  status: ReportStatus;
};

export type ReportLine = {
  id: string;
  date: string;
  amountPaisa: number;
  cleared: boolean;
  description: string;
  vendor: string | null;
  headId: string;
  headName: string;
  subheadId: string | null;
  subheadName: string | null;
  donorId: string;
  donorName: string;
  donorTypeName: string;
  hasInvoice: boolean;
};

export type ReportGroup = {
  id: string;
  name: string;
  category: string | null;
  assignedPaisa: number;
  spentPaisa: number;
  clearedPaisa: number;
  unclearedPaisa: number;
  remainingPaisa: number;
  lineCount: number;
  lines: ReportLine[];
};

export type ReportTotals = {
  assignedPaisa: number;
  spentPaisa: number;
  clearedPaisa: number;
  unclearedPaisa: number;
  remainingPaisa: number;
  lineCount: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function isoDate(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** month is 1–12. */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function parseIsoParts(iso: string): { year: number; month: number; day: number } {
  const [year, month, day] = iso.split("-").map(Number);
  return { year, month, day };
}

export function isReportPreset(value: string): value is ReportPreset {
  return REPORT_PRESETS.some((preset) => preset.id === value);
}

/** Inclusive calendar bounds for a named period. "All time" has no bounds. */
export function presetBounds(preset: ReportPreset, today: string): { from?: string; to?: string } {
  if (preset === "all") return {};
  const { year, month } = parseIsoParts(today);
  if (preset === "this-month") {
    return { from: isoDate(year, month, 1), to: isoDate(year, month, daysInMonth(year, month)) };
  }
  if (preset === "last-month") {
    const previousMonth = month === 1 ? 12 : month - 1;
    const previousYear = month === 1 ? year - 1 : year;
    return {
      from: isoDate(previousYear, previousMonth, 1),
      to: isoDate(previousYear, previousMonth, daysInMonth(previousYear, previousMonth)),
    };
  }
  if (preset === "this-quarter") {
    const startMonth = Math.floor((month - 1) / 3) * 3 + 1;
    const endMonth = startMonth + 2;
    return { from: isoDate(year, startMonth, 1), to: isoDate(year, endMonth, daysInMonth(year, endMonth)) };
  }
  return { from: isoDate(year, 1, 1), to: isoDate(year, 12, 31) };
}

export function matchingPreset(from: string | undefined, to: string | undefined, today: string): ReportPreset | null {
  if (!from && !to) return "all";
  for (const preset of REPORT_PRESETS) {
    if (preset.id === "all") continue;
    const bounds = presetBounds(preset.id, today);
    if (bounds.from === from && bounds.to === to) return preset.id;
  }
  return null;
}

export function parseReportFilters(params: SearchParams, today: string): ReportFilters {
  const headRaw = one(params.head);
  const subheadRaw = one(params.subhead);
  const donorRaw = one(params.donor);
  const typeRaw = one(params.type);
  const statusRaw = one(params.status);
  const presetRaw = one(params.preset);
  let from = isIsoDate(one(params.from)) ? one(params.from) : undefined;
  let to = isIsoDate(one(params.to)) ? one(params.to) : undefined;
  if (from && to && from > to) {
    const swap = from;
    from = to;
    to = swap;
  }

  const status: ReportStatus = statusRaw === "cleared" || statusRaw === "uncleared" ? statusRaw : "all";
  const shared = {
    headId: isUuid(headRaw) ? headRaw : undefined,
    subheadId: isUuid(subheadRaw) ? subheadRaw : undefined,
    donorId: isUuid(donorRaw) ? donorRaw : undefined,
    donorTypeId: isUuid(typeRaw) ? typeRaw : undefined,
    status,
  };

  if (from || to) {
    return { ...shared, preset: matchingPreset(from, to, today) ?? "custom", from, to };
  }
  if (isReportPreset(presetRaw)) {
    const bounds = presetBounds(presetRaw, today);
    return { ...shared, preset: presetRaw, from: bounds.from, to: bounds.to };
  }
  return { ...shared, preset: "all" };
}

export function filtersForPreset(preset: ReportPreset, today: string, current: ReportFilters): ReportFilters {
  const bounds = presetBounds(preset, today);
  return { ...current, preset, from: bounds.from, to: bounds.to };
}

export function reportSearchParams(filters: ReportFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.preset !== "custom") params.set("preset", filters.preset);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.headId) params.set("head", filters.headId);
  if (filters.subheadId) params.set("subhead", filters.subheadId);
  if (filters.donorId) params.set("donor", filters.donorId);
  if (filters.donorTypeId) params.set("type", filters.donorTypeId);
  if (filters.status !== "all") params.set("status", filters.status);
  return params;
}

export function describePeriod(from?: string, to?: string): string {
  if (from && to) return `${formatDisplayDate(from)} – ${formatDisplayDate(to)}`;
  if (from) return `From ${formatDisplayDate(from)}`;
  if (to) return `Up to ${formatDisplayDate(to)}`;
  return "All time";
}

export function describeStatus(status: ReportStatus): string {
  if (status === "cleared") return "Cleared (paid)";
  if (status === "uncleared") return "Not cleared";
  return "Cleared and not cleared";
}

export function groupTotals(assignedPaisa: number, spentPaisa: number, clearedPaisa: number, unclearedPaisa: number, lineCount: number): ReportTotals {
  return {
    assignedPaisa,
    spentPaisa,
    clearedPaisa,
    unclearedPaisa,
    remainingPaisa: assignedPaisa - spentPaisa,
    lineCount,
  };
}

export function addReportTotals(
  groups: Pick<ReportGroup, "assignedPaisa" | "spentPaisa" | "clearedPaisa" | "unclearedPaisa" | "lineCount" | "lines">[]
): ReportTotals {
  const spentPaisa = groups.reduce((sum, group) => sum + group.spentPaisa, 0);
  const clearedPaisa = groups.reduce((sum, group) => sum + group.clearedPaisa, 0);
  const unclearedPaisa = groups.reduce((sum, group) => sum + group.unclearedPaisa, 0);
  const assignedPaisa = groups.reduce((sum, group) => sum + group.assignedPaisa, 0);
  const lineCount = groups.reduce((sum, group) => sum + (group.lineCount || group.lines.length), 0);
  return groupTotals(assignedPaisa, spentPaisa, clearedPaisa, unclearedPaisa, lineCount);
}

/** Whole percent of the assigned amount used in the report. */
export function percentUsed(assignedPaisa: number, spentPaisa: number): string {
  if (assignedPaisa <= 0) return spentPaisa > 0 ? "—" : "0%";
  return `${Math.round((spentPaisa / assignedPaisa) * 100)}%`;
}

export function paisaExport(paisa: number): number {
  return Math.round(paisaToRupees(paisa) * 100) / 100;
}

export function showIdleHeads(filters: ReportFilters): boolean {
  return !filters.donorId && !filters.subheadId && filters.status === "all";
}

export function showIdleDonors(filters: ReportFilters): boolean {
  return !filters.headId && !filters.subheadId && filters.status === "all";
}

/** Karachi wall time for the report header. */
export function formatGeneratedAt(date = new Date()): string {
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h12",
  }).format(date);
  return `${formatted}, Asia/Karachi`;
}
