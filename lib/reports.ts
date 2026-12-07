import { and, asc, eq, gte, lte, sql, type SQL } from "drizzle-orm";
import { asMoney } from "@/lib/finance";
import { db } from "@/lib/db";
import { donorTypes, donors, expenses, heads } from "@/lib/db/schema";
import {
  addReportTotals,
  groupTotals,
  showIdleDonors,
  showIdleHeads,
  type ReportFilters,
  type ReportGroup,
  type ReportLine,
  type ReportTotals,
} from "@/lib/report-model";

export type ExpenseReport = {
  groups: ReportGroup[];
  grand: ReportTotals;
};

function activityPredicates(filters: ReportFilters, side: "head" | "donor"): SQL[] {
  const predicates: SQL[] = [];
  if (filters.from) predicates.push(gte(expenses.expenseDate, filters.from));
  if (filters.to) predicates.push(lte(expenses.expenseDate, filters.to));
  if (filters.status === "cleared") predicates.push(eq(expenses.cleared, true));
  if (filters.status === "uncleared") predicates.push(eq(expenses.cleared, false));
  if (side === "head" && filters.donorId) predicates.push(eq(expenses.donorId, filters.donorId));
  if (side === "donor" && filters.headId) predicates.push(eq(expenses.headId, filters.headId));
  return predicates;
}

const lineSelection = {
  id: expenses.id,
  date: expenses.expenseDate,
  amountPaisa: expenses.amountPaisa,
  cleared: expenses.cleared,
  description: expenses.description,
  vendor: expenses.vendor,
  headId: expenses.headId,
  headName: heads.name,
  donorId: expenses.donorId,
  donorName: donors.name,
  donorTypeName: donorTypes.name,
  hasInvoice: sql<boolean>`${expenses.invoiceKey} is not null`,
};

function bucketLines(lines: ReportLine[]): Map<string, ReportLine[]> {
  const buckets = new Map<string, ReportLine[]>();
  for (const line of lines) {
    const key = line.headId;
    const list = buckets.get(key);
    if (list) list.push(line);
    else buckets.set(key, [line]);
  }
  return buckets;
}

function keepGroup(lineCount: number, idle: boolean, explicitlySelected: boolean): boolean {
  return lineCount > 0 || idle || explicitlySelected;
}

export async function headWiseReport(filters: ReportFilters): Promise<ExpenseReport> {
  const activity = activityPredicates(filters, "head");
  const idle = showIdleHeads(filters);

  const [grouped, lineRows] = await Promise.all([
    db
      .select({
        id: heads.id,
        name: heads.name,
        assignedPaisa: heads.budgetPaisa,
        spent: sql<string>`coalesce(sum(${expenses.amountPaisa}), 0)::text`,
        cleared: sql<string>`coalesce(sum(${expenses.amountPaisa}) filter (where ${expenses.cleared}), 0)::text`,
        uncleared: sql<string>`coalesce(sum(${expenses.amountPaisa}) filter (where not ${expenses.cleared}), 0)::text`,
        lineCount: sql<string>`count(${expenses.id})::text`,
      })
      .from(heads)
      .leftJoin(expenses, and(eq(expenses.headId, heads.id), ...activity))
      .where(filters.headId ? eq(heads.id, filters.headId) : undefined)
      .groupBy(heads.id)
      .orderBy(asc(heads.sortOrder), asc(heads.name)),
    db
      .select(lineSelection)
      .from(expenses)
      .innerJoin(heads, eq(expenses.headId, heads.id))
      .innerJoin(donors, eq(expenses.donorId, donors.id))
      .innerJoin(donorTypes, eq(donors.donorTypeId, donorTypes.id))
      .where(and(...activity, filters.headId ? eq(expenses.headId, filters.headId) : undefined))
      .orderBy(asc(heads.sortOrder), asc(heads.name), asc(expenses.expenseDate), asc(expenses.id)),
  ]);

  const linesByHead = bucketLines(lineRows);
  const groups: ReportGroup[] = [];
  for (const row of grouped) {
    const lineCount = Number(row.lineCount);
    if (!keepGroup(lineCount, idle, row.id === filters.headId)) continue;
    const spentPaisa = asMoney(row.spent);
    const clearedPaisa = asMoney(row.cleared);
    const unclearedPaisa = asMoney(row.uncleared);
    const totals = groupTotals(row.assignedPaisa, spentPaisa, clearedPaisa, unclearedPaisa, lineCount);
    groups.push({
      id: row.id,
      name: row.name,
      category: null,
      assignedPaisa: totals.assignedPaisa,
      spentPaisa: totals.spentPaisa,
      clearedPaisa: totals.clearedPaisa,
      unclearedPaisa: totals.unclearedPaisa,
      remainingPaisa: totals.remainingPaisa,
      lines: linesByHead.get(row.id) ?? [],
    });
  }

  return { groups, grand: addReportTotals(groups) };
}

export async function donorWiseReport(filters: ReportFilters): Promise<ExpenseReport> {
  const activity = activityPredicates(filters, "donor");
  const idle = showIdleDonors(filters);
  const donorWhere = and(
    filters.donorId ? eq(donors.id, filters.donorId) : undefined,
    filters.donorTypeId ? eq(donors.donorTypeId, filters.donorTypeId) : undefined
  );

  const [grouped, lineRows] = await Promise.all([
    db
      .select({
        id: donors.id,
        name: donors.name,
        category: donorTypes.name,
        assignedPaisa: donors.pledgedPaisa,
        spent: sql<string>`coalesce(sum(${expenses.amountPaisa}), 0)::text`,
        cleared: sql<string>`coalesce(sum(${expenses.amountPaisa}) filter (where ${expenses.cleared}), 0)::text`,
        uncleared: sql<string>`coalesce(sum(${expenses.amountPaisa}) filter (where not ${expenses.cleared}), 0)::text`,
        lineCount: sql<string>`count(${expenses.id})::text`,
      })
      .from(donors)
      .innerJoin(donorTypes, eq(donors.donorTypeId, donorTypes.id))
      .leftJoin(expenses, and(eq(expenses.donorId, donors.id), ...activity))
      .where(donorWhere)
      .groupBy(donors.id, donorTypes.name)
      .orderBy(asc(donors.name)),
    db
      .select(lineSelection)
      .from(expenses)
      .innerJoin(heads, eq(expenses.headId, heads.id))
      .innerJoin(donors, eq(expenses.donorId, donors.id))
      .innerJoin(donorTypes, eq(donors.donorTypeId, donorTypes.id))
      .where(and(...activity, donorWhere))
      .orderBy(asc(donors.name), asc(expenses.expenseDate), asc(expenses.id)),
  ]);

  const linesByDonor = new Map<string, ReportLine[]>();
  for (const line of lineRows) {
    const list = linesByDonor.get(line.donorId);
    if (list) list.push(line);
    else linesByDonor.set(line.donorId, [line]);
  }

  const groups: ReportGroup[] = [];
  for (const row of grouped) {
    const lineCount = Number(row.lineCount);
    if (!keepGroup(lineCount, idle, row.id === filters.donorId)) continue;
    const totals = groupTotals(row.assignedPaisa, asMoney(row.spent), asMoney(row.cleared), asMoney(row.uncleared), lineCount);
    groups.push({
      id: row.id,
      name: row.name,
      category: row.category,
      assignedPaisa: totals.assignedPaisa,
      spentPaisa: totals.spentPaisa,
      clearedPaisa: totals.clearedPaisa,
      unclearedPaisa: totals.unclearedPaisa,
      remainingPaisa: totals.remainingPaisa,
      lines: linesByDonor.get(row.id) ?? [],
    });
  }

  return { groups, grand: addReportTotals(groups) };
}
