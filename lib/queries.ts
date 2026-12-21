import { unstable_cache } from "next/cache";
import { and, asc, desc, eq, gte, inArray, lte, or, sql } from "drizzle-orm";
import type { AppRole } from "@/lib/access";
import { isAppRole } from "@/lib/access";
import { db } from "@/lib/db";
import { donorTypes, donors, expenses, heads, subheads, users } from "@/lib/db/schema";
import { asMoney, budgetPosition, pledgePosition } from "@/lib/finance";
import type { ExpenseFilters } from "@/lib/filters";
import { clampPage, likePattern, LIST_PAGE_SIZE, pageOffset } from "@/lib/paging";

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

export type SubheadRow = {
  id: string;
  name: string;
  expenseCount: number;
  spentPaisa: number;
};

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
  subheadId: string | null;
  donorId: string;
  headName: string;
  subheadName: string | null;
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

export const listHeadChoices = unstable_cache(
  async () =>
    db
      .select({ id: heads.id, name: heads.name })
      .from(heads)
      .orderBy(asc(heads.sortOrder), asc(heads.name)),
  ["head-choices"],
  { tags: ["heads"], revalidate: 300 }
);

export const listSubheadChoices = unstable_cache(
  async () =>
    db
      .select({ id: subheads.id, name: subheads.name })
      .from(subheads)
      .orderBy(asc(subheads.name)),
  ["subhead-choices"],
  { tags: ["subheads"], revalidate: 300 }
);

export async function searchChoices(kind: "heads" | "donors", term: string, limit = 20) {
  const pattern = term ? likePattern(term) : "";
  if (kind === "heads") {
    return db
      .select({ id: heads.id, name: heads.name })
      .from(heads)
      .where(term ? sql`${heads.name} ilike ${pattern} escape '\\'` : undefined)
      .orderBy(asc(heads.sortOrder), asc(heads.name))
      .limit(limit);
  }
  return db
    .select({ id: donors.id, name: donors.name })
    .from(donors)
    .where(term ? sql`${donors.name} ilike ${pattern} escape '\\'` : undefined)
    .orderBy(asc(donors.name))
    .limit(limit);
}

export async function lookupChoice(kind: "heads" | "donors" | "subheads", id: string) {
  if (kind === "heads") {
    const [row] = await db.select({ name: heads.name }).from(heads).where(eq(heads.id, id)).limit(1);
    return row?.name;
  }
  if (kind === "subheads") {
    const [row] = await db.select({ name: subheads.name }).from(subheads).where(eq(subheads.id, id)).limit(1);
    return row?.name;
  }
  const [row] = await db.select({ name: donors.name }).from(donors).where(eq(donors.id, id)).limit(1);
  return row?.name;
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

export const listDonorTypes = unstable_cache(
  async (): Promise<DonorTypeRow[]> =>
    db
      .select({ id: donorTypes.id, name: donorTypes.name })
      .from(donorTypes)
      .orderBy(asc(donorTypes.sortOrder), asc(donorTypes.name)),
  ["donor-types"],
  { tags: ["donor-types"], revalidate: 300 }
);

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

function expenseWhere(filters: ExpenseFilters, q = "") {
  const conditions = [];
  if (filters.headId) conditions.push(eq(expenses.headId, filters.headId));
  if (filters.subheadId) conditions.push(eq(expenses.subheadId, filters.subheadId));
  if (filters.donorId) conditions.push(eq(expenses.donorId, filters.donorId));
  if (filters.cleared === "cleared") conditions.push(eq(expenses.cleared, true));
  if (filters.cleared === "uncleared") conditions.push(eq(expenses.cleared, false));
  if (filters.from) conditions.push(gte(expenses.expenseDate, filters.from));
  if (filters.to) conditions.push(lte(expenses.expenseDate, filters.to));
  if (q) {
    const pattern = likePattern(q);
    conditions.push(
      sql`(${expenses.description} ilike ${pattern} escape '\\' or coalesce(${expenses.vendor}, '') ilike ${pattern} escape '\\')`
    );
  }
  return conditions.length > 0 ? and(...conditions) : undefined;
}

export type ExpenseSort = "date" | "amount";

function expenseOrder(sort: ExpenseSort, dir: "asc" | "desc") {
  const amount = dir === "asc" ? asc(expenses.amountPaisa) : desc(expenses.amountPaisa);
  const date = dir === "asc" ? asc(expenses.expenseDate) : desc(expenses.expenseDate);
  const id = dir === "asc" ? asc(expenses.id) : desc(expenses.id);
  return sort === "amount" ? [amount, date, id] : [date, id];
}

const expenseFrom = () =>
  db
    .select(expenseSelection)
    .from(expenses)
    .innerJoin(heads, eq(expenses.headId, heads.id))
    .leftJoin(subheads, eq(expenses.subheadId, subheads.id))
    .innerJoin(donors, eq(expenses.donorId, donors.id))
    .innerJoin(donorTypes, eq(donors.donorTypeId, donorTypes.id));

export async function listExpensePage(
  filters: ExpenseFilters,
  input: { page: number; q?: string; sort?: ExpenseSort; dir?: "asc" | "desc" } = { page: 1 }
): Promise<{ rows: ExpenseListRow[]; total: number; page: number }> {
  const where = expenseWhere(filters, input.q ?? "");
  const [countRow] = await db.select({ count: sql<string>`count(*)::text` }).from(expenses).where(where);
  const total = Number(countRow?.count ?? 0);
  const page = clampPage(input.page, total);
  const rows = await expenseFrom()
    .where(where)
    .orderBy(...expenseOrder(input.sort ?? "date", input.dir ?? "desc"))
    .limit(LIST_PAGE_SIZE)
    .offset(pageOffset(page));
  return { rows, total, page };
}

export async function expenseBatch(filters: ExpenseFilters, offset: number, limit: number, q = ""): Promise<ExpenseListRow[]> {
  return expenseFrom()
    .where(expenseWhere(filters, q))
    .orderBy(desc(expenses.expenseDate), desc(expenses.id))
    .limit(limit)
    .offset(offset);
}

const expenseSelection = {
  id: expenses.id,
  headId: expenses.headId,
  subheadId: expenses.subheadId,
  donorId: expenses.donorId,
  headName: heads.name,
  subheadName: subheads.name,
  donorName: donors.name,
  donorTypeName: donorTypes.name,
  amountPaisa: expenses.amountPaisa,
  expenseDate: expenses.expenseDate,
  description: expenses.description,
  vendor: expenses.vendor,
  invoiceName: expenses.invoiceName,
  cleared: expenses.cleared,
};

export async function listHeadPage(input: { page: number; q?: string; sort?: "name" | "budget"; dir?: "asc" | "desc" }) {
  const q = input.q ?? "";
  const where = q ? sql`${heads.name} ilike ${likePattern(q)} escape '\\'` : undefined;
  const [countRow] = await db.select({ count: sql<string>`count(*)::text` }).from(heads).where(where);
  const total = Number(countRow?.count ?? 0);
  const page = clampPage(input.page, total);
  const order =
    input.sort === "budget"
      ? input.dir === "asc"
        ? asc(heads.budgetPaisa)
        : desc(heads.budgetPaisa)
      : input.dir === "desc"
        ? desc(heads.name)
        : asc(heads.name);
  const idRows = await db
    .select({ id: heads.id })
    .from(heads)
    .where(where)
    .orderBy(order, asc(heads.id))
    .limit(LIST_PAGE_SIZE)
    .offset(pageOffset(page));
  if (idRows.length === 0) return { rows: [] as HeadRow[], total, page };
  const ids = idRows.map((row) => row.id);
  const detail = await db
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
    .where(inArray(heads.id, ids))
    .groupBy(heads.id);
  const byId = new Map(detail.map((row) => [row.id, row]));
  const rows: HeadRow[] = [];
  for (const id of ids) {
    const row = byId.get(id);
    if (!row) continue;
    const spentPaisa = asMoney(row.spent);
    const position = budgetPosition(row.budgetPaisa, spentPaisa);
    rows.push({
      id: row.id,
      name: row.name,
      notes: row.notes,
      budgetPaisa: row.budgetPaisa,
      sortOrder: row.sortOrder,
      spentPaisa,
      remainingPaisa: position.remainingPaisa,
      over: position.over,
    });
  }
  return { rows, total, page };
}

export async function listSubheadPage(input: { page: number; q?: string; dir?: "asc" | "desc" }) {
  const q = input.q ?? "";
  const where = q ? sql`${subheads.name} ilike ${likePattern(q)} escape '\\'` : undefined;
  const [countRow] = await db.select({ count: sql<string>`count(*)::text` }).from(subheads).where(where);
  const total = Number(countRow?.count ?? 0);
  const page = clampPage(input.page, total);
  const order = input.dir === "desc" ? desc(subheads.name) : asc(subheads.name);
  const idRows = await db
    .select({ id: subheads.id })
    .from(subheads)
    .where(where)
    .orderBy(order, asc(subheads.id))
    .limit(LIST_PAGE_SIZE)
    .offset(pageOffset(page));
  if (idRows.length === 0) return { rows: [] as SubheadRow[], total, page };
  const ids = idRows.map((row) => row.id);
  const detail = await db
    .select({
      id: subheads.id,
      name: subheads.name,
      expenseCount: sql<string>`count(${expenses.id})::text`,
      spent: sql<string>`coalesce(sum(${expenses.amountPaisa}), 0)::text`,
    })
    .from(subheads)
    .leftJoin(expenses, eq(expenses.subheadId, subheads.id))
    .where(inArray(subheads.id, ids))
    .groupBy(subheads.id);
  const byId = new Map(detail.map((row) => [row.id, row]));
  const rows: SubheadRow[] = [];
  for (const id of ids) {
    const row = byId.get(id);
    if (!row) continue;
    rows.push({
      id: row.id,
      name: row.name,
      expenseCount: Number(row.expenseCount),
      spentPaisa: asMoney(row.spent),
    });
  }
  return { rows, total, page };
}

export async function listDonorPage(input: {
  page: number;
  typeId?: string;
  q?: string;
  sort?: "name" | "pledged";
  dir?: "asc" | "desc";
}) {
  const q = input.q ?? "";
  const where = and(
    input.typeId ? eq(donors.donorTypeId, input.typeId) : undefined,
    q ? sql`${donors.name} ilike ${likePattern(q)} escape '\\'` : undefined
  );
  const [countRow] = await db.select({ count: sql<string>`count(*)::text` }).from(donors).where(where);
  const total = Number(countRow?.count ?? 0);
  const page = clampPage(input.page, total);
  const order =
    input.sort === "pledged"
      ? input.dir === "asc"
        ? asc(donors.pledgedPaisa)
        : desc(donors.pledgedPaisa)
      : input.dir === "desc"
        ? desc(donors.name)
        : asc(donors.name);
  const idRows = await db
    .select({ id: donors.id })
    .from(donors)
    .where(where)
    .orderBy(order, asc(donors.id))
    .limit(LIST_PAGE_SIZE)
    .offset(pageOffset(page));
  if (idRows.length === 0) return { rows: [] as DonorRow[], total, page };
  const ids = idRows.map((row) => row.id);
  const detail = await db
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
    .where(inArray(donors.id, ids))
    .groupBy(donors.id, donorTypes.name);
  const byId = new Map(detail.map((row) => [row.id, row]));
  const rows: DonorRow[] = [];
  for (const id of ids) {
    const row = byId.get(id);
    if (!row) continue;
    const spentPaisa = asMoney(row.spent);
    const position = pledgePosition(row.pledgedPaisa, spentPaisa);
    rows.push({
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
    });
  }
  return { rows, total, page };
}

export async function listUserPage(input: {
  page: number;
  role?: string;
  active?: "active" | "inactive";
  q?: string;
  dir?: "asc" | "desc";
}) {
  const conditions = [];
  if (input.role && isAppRole(input.role)) conditions.push(eq(users.role, input.role));
  if (input.active === "active") conditions.push(eq(users.active, true));
  if (input.active === "inactive") conditions.push(eq(users.active, false));
  if (input.q) {
    const pattern = likePattern(input.q);
    conditions.push(or(sql`${users.name} ilike ${pattern} escape '\\'`, sql`${users.username} ilike ${pattern} escape '\\'`));
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const [countRow] = await db.select({ count: sql<string>`count(*)::text` }).from(users).where(where);
  const total = Number(countRow?.count ?? 0);
  const page = clampPage(input.page, total);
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
    .where(where)
    .orderBy(input.dir === "desc" ? desc(users.username) : asc(users.username))
    .limit(LIST_PAGE_SIZE)
    .offset(pageOffset(page));
  return {
    rows: rows.flatMap((row) => (isAppRole(row.role) ? [{ ...row, role: row.role }] : [])),
    total,
    page,
  };
}

export async function donorBatch(typeId: string | undefined, offset: number, limit: number) {
  const page = await listDonorPage({ page: Math.floor(offset / limit) + 1, typeId });
  return page.rows;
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
    .leftJoin(subheads, eq(expenses.subheadId, subheads.id))
    .innerJoin(donors, eq(expenses.donorId, donors.id))
    .innerJoin(donorTypes, eq(donors.donorTypeId, donorTypes.id))
    .where(eq(expenses.id, id))
    .limit(1);
  return row ?? null;
}
