import { formatDisplayDate } from "@/lib/dates";
import { paisaExport, type ReportFilters, type ReportGroup, type ReportTotals } from "@/lib/report-model";

export type ReportKind = "heads" | "donors";

export function isReportKind(value: string): value is ReportKind {
  return value === "heads" || value === "donors";
}

export type TabularSheet = {
  name: string;
  titles: string[];
  headers: string[];
  rows: (string | number | null)[][];
};

const STATUS = (cleared: boolean) => (cleared ? "Cleared" : "Not cleared");

function moneyRow(totals: Pick<ReportTotals, "assignedPaisa" | "spentPaisa" | "clearedPaisa" | "unclearedPaisa" | "remainingPaisa">, lineCount: number) {
  return [
    paisaExport(totals.assignedPaisa),
    paisaExport(totals.spentPaisa),
    paisaExport(totals.clearedPaisa),
    paisaExport(totals.unclearedPaisa),
    paisaExport(totals.remainingPaisa),
    lineCount,
  ];
}

export function reportSheets(
  kind: ReportKind,
  groups: ReportGroup[],
  grand: ReportTotals,
  titles: string[]
): TabularSheet[] {
  if (kind === "heads") {
    return [
      {
        name: "Summary",
        titles,
        headers: ["Head", "Budget (Rs)", "Spent (Rs)", "Cleared (Rs)", "Not cleared (Rs)", "Remaining (Rs)", "Lines"],
        rows: [
          ...groups.map((group) => [group.name, ...moneyRow(group, group.lineCount || group.lines.length)]),
          ["Grand total", ...moneyRow(grand, grand.lineCount)],
        ],
      },
      {
        name: "Detail",
        titles,
        headers: ["Head", "Subhead", "Date", "Donor", "Donor type", "Description", "Vendor", "Amount (Rs)", "Status"],
        rows: groups.flatMap((group) => [
          ...group.lines.map((line) => [
            group.name,
            line.subheadName ?? "",
            formatDisplayDate(line.date),
            line.donorName,
            line.donorTypeName,
            line.description,
            line.vendor ?? "",
            paisaExport(line.amountPaisa),
            STATUS(line.cleared),
          ]),
          ["Subtotal", "", "", "", "", group.name, "", paisaExport(group.spentPaisa), ""],
        ]),
      },
    ];
  }

  return [
    {
      name: "Summary",
      titles,
      headers: ["Donor", "Category", "Pledged (Rs)", "Donated (Rs)", "Cleared (Rs)", "Not cleared (Rs)", "Remaining (Rs)", "Lines"],
        rows: [
          ...groups.map((group) => [group.name, group.category ?? "", ...moneyRow(group, group.lineCount || group.lines.length)]),
          ["Grand total", "", ...moneyRow(grand, grand.lineCount)],
        ],
    },
    {
      name: "Detail",
      titles,
      headers: ["Donor", "Category", "Date", "Head", "Subhead", "Description", "Vendor", "Amount (Rs)", "Status"],
      rows: groups.flatMap((group) => [
        ...group.lines.map((line) => [
          group.name,
          group.category ?? "",
          formatDisplayDate(line.date),
          line.headName,
          line.subheadName ?? "",
          line.description,
          line.vendor ?? "",
          paisaExport(line.amountPaisa),
          STATUS(line.cleared),
        ]),
        ["Subtotal", group.category ?? "", "", group.name, "", "", "", paisaExport(group.spentPaisa), ""],
      ]),
    },
  ];
}

export function reportTitles(input: {
  title: string;
  periodLabel: string;
  filterLabel: string;
  generatedAt: string;
}): string[] {
  return ["Qutbi Masjid Project", input.title, `Period: ${input.periodLabel}`, input.filterLabel, `Generated: ${input.generatedAt}`];
}

export function filterLabel(
  filters: ReportFilters,
  names: { head?: string; subhead?: string; donor?: string; type?: string },
  options?: { includeCategory?: boolean }
): string {
  const head = filters.headId ? (names.head ?? "Selected head") : "All heads";
  const subhead = filters.subheadId ? (names.subhead ?? "Selected subhead") : "All subheads";
  const donor = filters.donorId ? (names.donor ?? "Selected donor") : "All donors";
  const status = filters.status === "cleared" ? "Cleared" : filters.status === "uncleared" ? "Not cleared" : "All statuses";
  const parts = [`Head: ${head}`, `Subhead: ${subhead}`, `Donor: ${donor}`, `Status: ${status}`];
  if (options?.includeCategory) {
    parts.push(`Category: ${filters.donorTypeId ? (names.type ?? "Selected category") : "All categories"}`);
  }
  return parts.join(" · ");
}
