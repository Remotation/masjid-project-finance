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

async function spentBy(column: "head" | "donor") {
  const idColumn = column === "head" ? expenses.headId : expenses.donorId;
  const rows = await db
    .select({
      id: idColumn,
      total: sql<string>`coalesce(sum(${expenses.amountPaisa}), 0)::text`,
    })
    .from(expenses)
    .groupBy(idColumn);
  return new Map(rows.map((row) => [row.id, asMoney(row.total)]));
}

export async function listHeads(): Promise<HeadRow[]> {
  const [rows, spent] = await Promise.all([
    db.select().from(heads).orderBy(asc(heads.sortOrder), asc(heads.name)),
    spentBy("head"),
  ]);
  return rows.map((row) => {
    const spentPaisa = spent.get(row.id) ?? 0;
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
  const [rows, spent] = await Promise.all([
    db
      .select({
        id: donors.id,
        name: donors.name,
        donorTypeId: donors.donorTypeId,
        donorTypeName: donorTypes.name,
        phone: donors.phone,
        email: donors.email,
        notes: donors.notes,
        pledgedPaisa: donors.pledgedPaisa,
      })
      .from(donors)
      .innerJoin(donorTypes, eq(donors.donorTypeId, donorTypes.id))
      .where(typeId ? eq(donors.donorTypeId, typeId) : undefined)
      .orderBy(asc(donors.name)),
    spentBy("donor"),
  ]);
  return rows.map((row) => {
    const spentPaisa = spent.get(row.id) ?? 0;
    const position = pledgePosition(row.pledgedPaisa, spentPaisa);
    return {
      ...row,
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
  const [headRows, donorRows, [money], [donorCount], [expenseCount]] = await Promise.all([
    listHeads(),
    listDonors(),
    db
      .select({
        spent: sql<string>`coalesce(sum(${expenses.amountPaisa}), 0)::text`,
        cleared: sql<string>`coalesce(sum(case when ${expenses.cleared} then ${expenses.amountPaisa} else 0 end), 0)::text`,
        uncleared: sql<string>`coalesce(sum(case when not ${expenses.cleared} then ${expenses.amountPaisa} else 0 end), 0)::text`,
      })
      .from(expenses),
    db.select({ count: sql<string>`count(*)::text` }).from(donors),
    db.select({ count: sql<string>`count(*)::text` }).from(expenses),
  ]);

  const budgetPaisa = headRows.reduce((sum, head) => sum + head.budgetPaisa, 0);
  const pledgedPaisa = donorRows.reduce((sum, donor) => sum + donor.pledgedPaisa, 0);
  const spentPaisa = asMoney(money?.spent);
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
    clearedPaisa: asMoney(money?.cleared),
    unclearedPaisa: asMoney(money?.uncleared),
    heads: headRows,
    donorCount: asMoney(donorCount?.count),
    expenseCount: asMoney(expenseCount?.count),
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
