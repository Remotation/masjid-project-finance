import { and, asc, eq, gte, lte, sql, type SQL } from "drizzle-orm";
import { asMoney } from "@/lib/finance";
import { db } from "@/lib/db";
import { donorTypes, donors, expenses, heads, subheads } from "@/lib/db/schema";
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

export const REPORT_GROUP_PAGE = 40;
export const REPORT_INLINE_LIMIT = 200;
export const REPORT_LINE_PAGE = 100;

export type ReportQuery = {
  groupPage?: number;
  linePage?: number;
  /** Every group summary, and no expense lines. Used by exports. */
  summaryOnly?: boolean;
};

export type ExpenseReport = {
  groups: ReportGroup[];
  grand: ReportTotals;
  groupPage: number;
  groupPages: number;
  groupTotal: number;
  inlineLines: boolean;
  pagedLines: ReportLine[];
  linePage: number;
  linePages: number;
  lineTotal: number;
};

function activityPredicates(filters: ReportFilters, side: "head" | "donor"): SQL[] {
  const predicates: SQL[] = [];
  if (filters.from) predicates.push(gte(expenses.expenseDate, filters.from));
  if (filters.to) predicates.push(lte(expenses.expenseDate, filters.to));
  if (filters.status === "cleared") predicates.push(eq(expenses.cleared, true));
  if (filters.status === "uncleared") predicates.push(eq(expenses.cleared, false));
  if (side === "head" && filters.donorId) predicates.push(eq(expenses.donorId, filters.donorId));
  if (side === "donor" && filters.headId) predicates.push(eq(expenses.headId, filters.headId));
  if (filters.subheadId) predicates.push(eq(expenses.subheadId, filters.subheadId));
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
  subheadId: expenses.subheadId,
  subheadName: subheads.name,
  donorId: expenses.donorId,
  donorName: donors.name,
  donorTypeName: donorTypes.name,
  hasInvoice: sql<boolean>`${expenses.invoiceKey} is not null`,
};

function keepGroup(lineCount: number, idle: boolean, explicitlySelected: boolean): boolean {
  return lineCount > 0 || idle || explicitlySelected;
}

function pageOf<T>(rows: T[], page: number | undefined, pageSize: number, all: boolean): { page: number; pages: number; slice: T[] } {
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = all ? 1 : Math.min(Math.max(1, page ?? 1), pages);
  const slice = all ? rows : rows.slice((current - 1) * pageSize, current * pageSize);
  return { page: current, pages, slice };
}

async function loadLines(where: SQL | undefined, side: "head" | "donor", limit?: number, offset?: number): Promise<ReportLine[]> {
  const order =
    side === "head"
      ? [asc(heads.sortOrder), asc(heads.name), asc(expenses.expenseDate), asc(expenses.id)]
      : [asc(donors.name), asc(expenses.expenseDate), asc(expenses.id)];
  const query = db
    .select(lineSelection)
    .from(expenses)
    .innerJoin(heads, eq(expenses.headId, heads.id))
    .leftJoin(subheads, eq(expenses.subheadId, subheads.id))
    .innerJoin(donors, eq(expenses.donorId, donors.id))
    .innerJoin(donorTypes, eq(donors.donorTypeId, donorTypes.id))
    .where(where)
    .orderBy(...order);
  if (limit == null) return query;
  return query.limit(limit).offset(offset ?? 0);
}

async function present(
  all: ReportGroup[],
  query: ReportQuery,
  side: "head" | "donor",
  where: SQL | undefined
): Promise<ExpenseReport> {
  const grand = addReportTotals(all);
  const groupsPage = pageOf(all, query.groupPage, REPORT_GROUP_PAGE, query.summaryOnly === true);
  const lineTotal = grand.lineCount;
  const linePages = Math.max(1, Math.ceil(lineTotal / REPORT_LINE_PAGE));
  const linePage = Math.min(Math.max(1, query.linePage ?? 1), linePages);
  const inlineLines = query.summaryOnly !== true && lineTotal > 0 && lineTotal <= REPORT_INLINE_LIMIT;
  const groups = groupsPage.slice;

  if (query.summaryOnly || lineTotal === 0) {
    return {
      groups,
      grand,
      groupPage: groupsPage.page,
      groupPages: groupsPage.pages,
      groupTotal: all.length,
      inlineLines: false,
      pagedLines: [],
      linePage,
      linePages,
      lineTotal,
    };
  }

  if (inlineLines) {
    const lineRows = await loadLines(where, side);
    const buckets = new Map<string, ReportLine[]>();
    for (const line of lineRows) {
      const key = side === "head" ? line.headId : line.donorId;
      const list = buckets.get(key);
      if (list) list.push(line);
      else buckets.set(key, [line]);
    }
    for (const group of groups) group.lines = buckets.get(group.id) ?? [];
    return {
      groups,
      grand,
      groupPage: groupsPage.page,
      groupPages: groupsPage.pages,
      groupTotal: all.length,
      inlineLines: true,
      pagedLines: [],
      linePage,
      linePages,
      lineTotal,
    };
  }

  const pagedLines = await loadLines(where, side, REPORT_LINE_PAGE, (linePage - 1) * REPORT_LINE_PAGE);
  return {
    groups,
    grand,
    groupPage: groupsPage.page,
    groupPages: groupsPage.pages,
    groupTotal: all.length,
    inlineLines: false,
    pagedLines,
    linePage,
    linePages,
    lineTotal,
  };
}

export async function headWiseReport(filters: ReportFilters, query: ReportQuery = {}): Promise<ExpenseReport> {
  const activity = activityPredicates(filters, "head");
  const idle = showIdleHeads(filters);
  const grouped = await db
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
    .orderBy(asc(heads.sortOrder), asc(heads.name));

  const all: ReportGroup[] = [];
  for (const row of grouped) {
    const lineCount = Number(row.lineCount);
    if (!keepGroup(lineCount, idle, row.id === filters.headId)) continue;
    const totals = groupTotals(row.assignedPaisa, asMoney(row.spent), asMoney(row.cleared), asMoney(row.uncleared), lineCount);
    all.push({
      id: row.id,
      name: row.name,
      category: null,
      assignedPaisa: totals.assignedPaisa,
      spentPaisa: totals.spentPaisa,
      clearedPaisa: totals.clearedPaisa,
      unclearedPaisa: totals.unclearedPaisa,
      remainingPaisa: totals.remainingPaisa,
      lineCount,
      lines: [],
    });
  }

  const where = and(...activity, filters.headId ? eq(expenses.headId, filters.headId) : undefined);
  return present(all, query, "head", where);
}

export async function donorWiseReport(filters: ReportFilters, query: ReportQuery = {}): Promise<ExpenseReport> {
  const activity = activityPredicates(filters, "donor");
  const idle = showIdleDonors(filters);
  const donorWhere = and(
    filters.donorId ? eq(donors.id, filters.donorId) : undefined,
    filters.donorTypeId ? eq(donors.donorTypeId, filters.donorTypeId) : undefined
  );
  const grouped = await db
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
    .orderBy(asc(donors.name));

  const all: ReportGroup[] = [];
  for (const row of grouped) {
    const lineCount = Number(row.lineCount);
    if (!keepGroup(lineCount, idle, row.id === filters.donorId)) continue;
    const totals = groupTotals(row.assignedPaisa, asMoney(row.spent), asMoney(row.cleared), asMoney(row.uncleared), lineCount);
    all.push({
      id: row.id,
      name: row.name,
      category: row.category,
      assignedPaisa: totals.assignedPaisa,
      spentPaisa: totals.spentPaisa,
      clearedPaisa: totals.clearedPaisa,
      unclearedPaisa: totals.unclearedPaisa,
      remainingPaisa: totals.remainingPaisa,
      lineCount,
      lines: [],
    });
  }

  return present(all, query, "donor", and(...activity, donorWhere));
}

/** Batches of report lines for a streamed export. */
export async function* iterateReportLines(
  side: "head" | "donor",
  filters: ReportFilters,
  batchSize = 1_000
): AsyncGenerator<ReportLine[]> {
  const activity = activityPredicates(filters, side);
  const where =
    side === "head"
      ? and(...activity, filters.headId ? eq(expenses.headId, filters.headId) : undefined)
      : and(
          ...activity,
          filters.donorId ? eq(expenses.donorId, filters.donorId) : undefined,
          filters.donorTypeId ? eq(donors.donorTypeId, filters.donorTypeId) : undefined
        );
  let offset = 0;
  while (true) {
    const rows = await loadLines(where, side, batchSize, offset);
    if (rows.length === 0) return;
    yield rows;
    if (rows.length < batchSize) return;
    offset += rows.length;
  }
}
