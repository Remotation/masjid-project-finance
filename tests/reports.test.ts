import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addReportTotals, daysInMonth, describePeriod, filtersForPreset, groupTotals, matchingPreset, parseReportFilters, percentUsed, presetBounds, reportSearchParams } from "../lib/report-model";
import { reportSheets } from "../lib/report-export";
import type { ReportGroup } from "../lib/report-model";

const TODAY = "2026-12-07";

describe("report periods", () => {
  it("uses calendar months, quarters, and years", () => {
    assert.deepEqual(presetBounds("this-month", TODAY), { from: "2026-12-01", to: "2026-12-31" });
    assert.deepEqual(presetBounds("last-month", TODAY), { from: "2026-11-01", to: "2026-11-30" });
    assert.deepEqual(presetBounds("this-quarter", TODAY), { from: "2026-10-01", to: "2026-12-31" });
    assert.deepEqual(presetBounds("this-year", TODAY), { from: "2026-01-01", to: "2026-12-31" });
    assert.deepEqual(presetBounds("all", TODAY), {});
  });

  it("rolls the year on last month and keeps a leap day", () => {
    assert.deepEqual(presetBounds("last-month", "2026-01-15"), { from: "2025-12-01", to: "2025-12-31" });
    assert.equal(daysInMonth(2024, 2), 29);
    assert.deepEqual(presetBounds("last-month", "2024-03-10"), { from: "2024-02-01", to: "2024-02-29" });
    assert.deepEqual(presetBounds("this-quarter", "2026-05-02"), { from: "2026-04-01", to: "2026-06-30" });
  });

  it("keeps explicit dates so a shared link does not move next month", () => {
    const filters = parseReportFilters({ preset: "this-month", from: "2026-11-01", to: "2026-11-30" }, TODAY);
    assert.equal(filters.preset, "last-month");
    assert.equal(filters.from, "2026-11-01");
    assert.equal(filters.to, "2026-11-30");
  });

  it("applies a preset when the link has no dates, and ignores a bad id", () => {
    const filters = parseReportFilters(
      { preset: "this-year", head: "not-a-uuid", subhead: "not-a-uuid", status: "cleared" },
      TODAY
    );
    assert.equal(filters.from, "2026-01-01");
    assert.equal(filters.to, "2026-12-31");
    assert.equal(filters.headId, undefined);
    assert.equal(filters.subheadId, undefined);
    assert.equal(filters.status, "cleared");
    assert.equal(matchingPreset(filters.from, filters.to, TODAY), "this-year");
  });

  it("swaps a reversed range and describes it", () => {
    const filters = parseReportFilters({ from: "2026-12-31", to: "2026-12-01" }, TODAY);
    assert.equal(filters.from, "2026-12-01");
    assert.equal(filters.to, "2026-12-31");
    assert.equal(filters.preset, "this-month");
    assert.equal(describePeriod(undefined, undefined), "All time");
    assert.match(describePeriod("2026-12-01", "2026-12-31"), /Dec 2026/);
  });

  it("writes preset links with the frozen dates", () => {
    const current = parseReportFilters({}, TODAY);
    const next = filtersForPreset("this-month", TODAY, current);
    const params = reportSearchParams(next);
    assert.equal(params.get("preset"), "this-month");
    assert.equal(params.get("from"), "2026-12-01");
    assert.equal(params.get("to"), "2026-12-31");
  });
});

describe("report totals", () => {
  const masjid: ReportGroup = {
    id: "h1",
    name: "Masjid",
    category: null,
    assignedPaisa: 200_000,
    spentPaisa: 25_000,
    clearedPaisa: 20_000,
    unclearedPaisa: 5_000,
    remainingPaisa: 175_000,
    lineCount: 2,
    lines: [
      line("a", 20_000, true),
      line("b", 5_000, false),
    ],
  };
  const idle: ReportGroup = {
    id: "h2",
    name: "Offices",
    category: null,
    assignedPaisa: 50_000,
    spentPaisa: 0,
    clearedPaisa: 0,
    unclearedPaisa: 0,
    remainingPaisa: 50_000,
    lineCount: 0,
    lines: [],
  };

  it("sets remaining to the assigned amount minus spending in the report", () => {
    const totals = groupTotals(200_000, 25_000, 20_000, 5_000, 2);
    assert.equal(totals.remainingPaisa, 175_000);
    assert.equal(totals.clearedPaisa + totals.unclearedPaisa, totals.spentPaisa);
    assert.equal(percentUsed(200_000, 25_000), "13%");
    assert.equal(percentUsed(0, 100), "—");
    assert.equal(percentUsed(0, 0), "0%");
  });

  it("adds idle budgets into the grand total and does not invent spending", () => {
    const grand = addReportTotals([masjid, idle]);
    assert.equal(grand.assignedPaisa, 250_000);
    assert.equal(grand.spentPaisa, 25_000);
    assert.equal(grand.clearedPaisa, 20_000);
    assert.equal(grand.unclearedPaisa, 5_000);
    assert.equal(grand.remainingPaisa, 225_000);
    assert.equal(grand.lineCount, 2);
  });

  it("puts the same subtotal on the export detail sheet", () => {
    const [summary, detail] = reportSheets("heads", [masjid], addReportTotals([masjid]), ["Qutbi Masjid Project"]);
    assert.equal(summary.rows[0][1], 2000);
    assert.equal(summary.rows[0][2], 250);
    assert.equal(summary.rows.at(-1)?.[0], "Grand total");
    const subtotal = detail.rows.at(-1);
    assert.equal(subtotal?.[0], "Subtotal");
    assert.equal(detail.headers[1], "Subhead");
    assert.equal(detail.rows[0]?.[1], "Cement");
    assert.equal(subtotal?.[7], 250);
    assert.equal(detail.rows.filter((row) => row[8] === "Cleared").length, 1);
    assert.equal(detail.rows.filter((row) => row[8] === "Not cleared").length, 1);
  });
});

function line(id: string, amountPaisa: number, cleared: boolean): ReportGroup["lines"][number] {
  return {
    id,
    date: "2026-12-02",
    amountPaisa,
    cleared,
    description: "Work",
    vendor: null,
    headId: "h1",
    headName: "Masjid",
    subheadId: "s1",
    subheadName: "Cement",
    donorId: "d1",
    donorName: "Fatima Trust",
    donorTypeName: "Asmaullah donor",
    hasInvoice: false,
  };
}
