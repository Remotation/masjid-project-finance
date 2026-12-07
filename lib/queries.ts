import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import type { AppRole } from "@/lib/access";
import { isAppRole } from "@/lib/access";
import { db } from "@/lib/db";
import { donorTypes, donors, expenses, heads, users } from "@/lib/db/schema";
import { asMoney, budgetPosition, pledgePosition } from "@/lib/finance";
import type { ExpenseFilters } from "@/lib/filters";

export type HeadRow = {
  id: string;
  name: string;
  notes: string | null;
  budgetPaisa: number;
  sortOrder: number;
  spentPaisa: number;
  remainingPaisa: number;
  over: boolean;
};

export type DonorTypeRow = { id: string; name: string };

export type DonorRow = {
  id: string;
  name: string;
  donorTypeId: string;
  donorTypeName: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  pledgedPaisa: number;
  spentPaisa: number;
  remainingPaisa: number;
  over: boolean;
};

export type UserRow = {
  id: string;
  name: string;
  username: string;
  email: string | null;
  role: AppRole;
  active: boolean;
  donorId: string | null;
};

export type ExpenseListRow = {
  id: string;
  headId: string;
  donorId: string;
  headName: string;
  donorName: string;
  donorTypeName: string;
  amountPaisa: number;
  expenseDate: string;
  description: string;
  vendor: string | null;
  invoiceName: string | null;
  cleared: boolean;
};

export type DashboardData = {
  budgetPaisa: number;
  spentPaisa: number;
  remainingPaisa: number;
  over: boolean;
  pledgedPaisa: number;
  pledgeRemainingPaisa: number;
  pledgeOver: boolean;
  clearedPaisa: number;
  unclearedPaisa: number;
  heads: HeadRow[];
  donorCount: number;
  expenseCount: number;
};

export async function listHeadChoices() {
  return db
    .select({ id: heads.id, name: heads.name })
    .from(heads)
    .orderBy(asc(heads.sortOrder), asc(heads.name));
}

export async function listDonorChoices() {
  return db.select({ id: donors.id, name: donors.name }).from(donors).orderBy(asc(donors.name));
}

export async function listHeads(): Promise<HeadRow[]> {
  const rows = await db
    .select({
      id: heads.id,
      name: heads.name,
      notes: heads.notes,
      budgetPaisa: heads.budgetPaisa,
      sortOrder: heads.sortOrder,
      spent: sql<string>`coalesce(sum(${expenses.amountPaisa}), 0)::text`,
    })
    .from(heads)
    .leftJoin(expenses, eq(expenses.headId, heads.id))
    .groupBy(heads.id)
    .orderBy(asc(heads.sortOrder), asc(heads.name));
  return rows.map((row) => {
    const spentPaisa = asMoney(row.spent);
    const position = budgetPosition(row.budgetPaisa, spentPaisa);
    return {
      id: row.id,
      name: row.name,
      notes: row.notes,
      budgetPaisa: row.budgetPaisa,
      sortOrder: row.sortOrder,
      spentPaisa,
      remainingPaisa: position.remainingPaisa,
      over: position.over,
    };
  });
}

export async function listDonorTypes(): Promise<DonorTypeRow[]> {
  return db
    .select({ id: donorTypes.id, name: donorTypes.name })
    .from(donorTypes)
    .orderBy(asc(donorTypes.sortOrder), asc(donorTypes.name));
}

export async function listDonors(typeId?: string): Promise<DonorRow[]> {
  const rows = await db
    .select({
      id: donors.id,
      name: donors.name,
      donorTypeId: donors.donorTypeId,
      donorTypeName: donorTypes.name,
      phone: donors.phone,
      email: donors.email,
      notes: donors.notes,
      pledgedPaisa: donors.pledgedPaisa,
      spent: sql<string>`coalesce(sum(${expenses.amountPaisa}), 0)::text`,
    })
    .from(donors)
    .innerJoin(donorTypes, eq(donors.donorTypeId, donorTypes.id))
    .leftJoin(expenses, eq(expenses.donorId, donors.id))
    .where(typeId ? eq(donors.donorTypeId, typeId) : undefined)
    .groupBy(donors.id, donorTypes.name)
    .orderBy(asc(donors.name));
  return rows.map((row) => {
    const spentPaisa = asMoney(row.spent);
    const position = pledgePosition(row.pledgedPaisa, spentPaisa);
    return {
      id: row.id,
      name: row.name,
      donorTypeId: row.donorTypeId,
      donorTypeName: row.donorTypeName,
      phone: row.phone,
      email: row.email,
      notes: row.notes,
      pledgedPaisa: row.pledgedPaisa,
      spentPaisa,
      remainingPaisa: position.remainingPaisa,
      over: position.over,
    };
  });
}

export async function listUsers(filters: { role?: string; active?: "active" | "inactive" } = {}): Promise<UserRow[]> {
  const conditions = [];
  if (filters.role && isAppRole(filters.role)) conditions.push(eq(users.role, filters.role));
  if (filters.active === "active") conditions.push(eq(users.active, true));
  if (filters.active === "inactive") conditions.push(eq(users.active, false));
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      email: users.email,
      role: users.role,
      active: users.active,
      donorId: users.donorId,
    })
    .from(users)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(users.username));
  return rows.flatMap((row) => (isAppRole(row.role) ? [{ ...row, role: row.role }] : []));
}

export async function getDashboard(): Promise<DashboardData> {
  // Scalar subqueries so the totals still return when the ledger has no expenses.
  const [headRows, [totals]] = await Promise.all([
    listHeads(),
    db
      .select({
        budget: sql<string>`coalesce((select sum(${heads.budgetPaisa}) from ${heads}), 0)::text`,
        pledged: sql<string>`coalesce((select sum(${donors.pledgedPaisa}) from ${donors}), 0)::text`,
        donorCount: sql<string>`(select count(*) from ${donors})::text`,
        spent: sql<string>`coalesce((select sum(${expenses.amountPaisa}) from ${expenses}), 0)::text`,
        cleared: sql<string>`coalesce((select sum(${expenses.amountPaisa}) from ${expenses} where ${expenses.cleared}), 0)::text`,
        uncleared: sql<string>`coalesce((select sum(${expenses.amountPaisa}) from ${expenses} where not ${expenses.cleared}), 0)::text`,
        expenseCount: sql<string>`(select count(*) from ${expenses})::text`,
      })
      .from(sql`(select 1) as dashboard_totals`),
  ]);

  const budgetPaisa = asMoney(totals?.budget);
  const pledgedPaisa = asMoney(totals?.pledged);
  const spentPaisa = asMoney(totals?.spent);
  const budget = budgetPosition(budgetPaisa, spentPaisa);
  const pledge = pledgePosition(pledgedPaisa, spentPaisa);

  return {
    budgetPaisa,
    spentPaisa,
    remainingPaisa: budget.remainingPaisa,
    over: budget.over,
    pledgedPaisa,
    pledgeRemainingPaisa: pledge.remainingPaisa,
    pledgeOver: pledge.over,
    clearedPaisa: asMoney(totals?.cleared),
    unclearedPaisa: asMoney(totals?.uncleared),
    heads: headRows,
    donorCount: asMoney(totals?.donorCount),
    expenseCount: asMoney(totals?.expenseCount),
  };
}

function expenseWhere(filters: ExpenseFilters) {
  const conditions = [];
  if (filters.headId) conditions.push(eq(expenses.headId, filters.headId));
  if (filters.donorId) conditions.push(eq(expenses.donorId, filters.donorId));
  if (filters.cleared === "cleared") conditions.push(eq(expenses.cleared, true));
  if (filters.cleared === "uncleared") conditions.push(eq(expenses.cleared, false));
  if (filters.from) conditions.push(gte(expenses.expenseDate, filters.from));
  if (filters.to) conditions.push(lte(expenses.expenseDate, filters.to));
  return conditions.length > 0 ? and(...conditions) : undefined;
}

const expenseSelection = {
  id: expenses.id,
  headId: expenses.headId,
  donorId: expenses.donorId,
  headName: heads.name,
  donorName: donors.name,
  donorTypeName: donorTypes.name,
  amountPaisa: expenses.amountPaisa,
  expenseDate: expenses.expenseDate,
  description: expenses.description,
  vendor: expenses.vendor,
  invoiceName: expenses.invoiceName,
  cleared: expenses.cleared,
};

export async function listExpenses(filters: ExpenseFilters): Promise<ExpenseListRow[]> {
  return db
    .select(expenseSelection)
    .from(expenses)
    .innerJoin(heads, eq(expenses.headId, heads.id))
    .innerJoin(donors, eq(expenses.donorId, donors.id))
    .innerJoin(donorTypes, eq(donors.donorTypeId, donorTypes.id))
    .where(expenseWhere(filters))
    .orderBy(desc(expenses.expenseDate), desc(expenses.createdAt));
}

export async function getExpense(id: string) {
  const [row] = await db
    .select({
      ...expenseSelection,
      invoiceKey: expenses.invoiceKey,
      invoiceContentType: expenses.invoiceContentType,
    })
    .from(expenses)
    .innerJoin(heads, eq(expenses.headId, heads.id))
    .innerJoin(donors, eq(expenses.donorId, donors.id))
    .innerJoin(donorTypes, eq(donors.donorTypeId, donorTypes.id))
    .where(eq(expenses.id, id))
    .limit(1);
  return row ?? null;
}
