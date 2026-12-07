"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { AuthError } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshDonors, refreshHeads } from "@/lib/cache-tags";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireFreshAdmin, requireFreshUser, signIn } from "@/lib/auth";
import { db } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db/errors";
import { donorTypes, donors, expenses, heads } from "@/lib/db/schema";
import { isUuid } from "@/lib/filters";
import { isIsoDate } from "@/lib/dates";
import { parseRupeesToPaisa } from "@/lib/money";
import { deleteInvoice, saveInvoice } from "@/lib/storage";

export type ActionState = { error: string | null };

const blank: ActionState = { error: null };

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function redirectTo(path: string, saved: string): never {
  const url = new URL(path, "http://localhost");
  url.searchParams.set("saved", saved);
  redirect(`${url.pathname}${url.search}`);
}

function safeReturn(value: FormDataEntryValue | null, fallback: string): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (value.startsWith("/expenses") || value.startsWith("/heads") || value.startsWith("/donors")) {
    return value;
  }
  return fallback;
}

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await signIn("credentials", {
      username: text(formData, "username"),
      password: text(formData, "password"),
      redirectTo: "/",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "That username or password is not valid." };
    }
    throw error;
  }
  return blank;
}

const headSchema = z.object({
  name: z.string().trim().min(1, "Enter a head name.").max(120, "Name is too long."),
});

async function nameTaken(name: string, exceptId?: string) {
  const rows = await db
    .select({ id: heads.id })
    .from(heads)
    .where(
      exceptId
        ? and(sql`lower(${heads.name}) = ${name.toLowerCase()}`, ne(heads.id, exceptId))
        : sql`lower(${heads.name}) = ${name.toLowerCase()}`
    )
    .limit(1);
  return rows.length > 0;
}

export async function createHead(formData: FormData) {
  await requireFreshAdmin();
  const parsed = headSchema.safeParse({ name: text(formData, "name") });
  if (!parsed.success) redirect(`/heads?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Check the form.")}`);
  const amount = parseRupeesToPaisa(text(formData, "budget"), { allowZero: true });
  if (!amount.ok) redirect(`/heads?error=${encodeURIComponent(amount.error)}`);
  if (await nameTaken(parsed.data.name)) {
    redirect("/heads?error=" + encodeURIComponent("A head with that name already exists."));
  }
  const [maxRow] = await db
    .select({ max: sql<number>`coalesce(max(${heads.sortOrder}), 0)::int` })
    .from(heads);
  try {
    await db.insert(heads).values({
      name: parsed.data.name,
      budgetPaisa: amount.paisa,
      sortOrder: (maxRow?.max ?? 0) + 1,
    });
  } catch (error) {
    if (isUniqueViolation(error)) redirect("/heads?error=" + encodeURIComponent("A head with that name already exists."));
    throw error;
  }
  revalidatePath("/");
  revalidatePath("/heads");
  refreshHeads();
  redirectTo("/heads", "head");
}

export async function updateHead(formData: FormData) {
  await requireFreshAdmin();
  const id = text(formData, "id");
  if (!isUuid(id)) redirect("/heads?error=" + encodeURIComponent("That head was not found."));
  const parsed = headSchema.safeParse({ name: text(formData, "name") });
  if (!parsed.success) redirect(`/heads?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Check the form.")}`);
  const amount = parseRupeesToPaisa(text(formData, "budget"), { allowZero: true });
  if (!amount.ok) redirect(`/heads?error=${encodeURIComponent(amount.error)}`);
  if (await nameTaken(parsed.data.name, id)) {
    redirect("/heads?error=" + encodeURIComponent("A head with that name already exists."));
  }
  const updated = await db
    .update(heads)
    .set({ name: parsed.data.name, budgetPaisa: amount.paisa, updatedAt: new Date() })
    .where(eq(heads.id, id))
    .returning({ id: heads.id });
  if (updated.length === 0) redirect("/heads?error=" + encodeURIComponent("That head was not found."));
  revalidatePath("/");
  revalidatePath("/heads");
  refreshHeads();
  redirectTo("/heads", "head");
}

export async function deleteHead(formData: FormData) {
  await requireFreshAdmin();
  const id = text(formData, "id");
  if (!isUuid(id)) redirect("/heads?error=" + encodeURIComponent("That head was not found."));
  const [countRow] = await db
    .select({ count: sql<string>`count(*)::text` })
    .from(expenses)
    .where(eq(expenses.headId, id));
  if (Number(countRow?.count ?? 0) > 0) {
    redirect(
      "/heads?error=" +
        encodeURIComponent("This head has expenses. Move or delete them before removing the head.")
    );
  }
  await db.delete(heads).where(eq(heads.id, id));
  revalidatePath("/");
  revalidatePath("/heads");
  refreshHeads();
  redirectTo("/heads", "deleted");
}

const donorSchema = z.object({
  name: z.string().trim().min(1, "Enter the donor's name.").max(120),
  phone: z.string().trim().max(40),
  email: z.union([z.string().trim().email("Enter a valid email, or leave it blank."), z.literal("")]),
  notes: z.string().trim().max(1000),
});

function donorFields(formData: FormData) {
  return donorSchema.safeParse({
    name: text(formData, "name"),
    phone: text(formData, "phone"),
    email: text(formData, "email"),
    notes: text(formData, "notes"),
  });
}

async function donorNameTaken(name: string, exceptId?: string) {
  const rows = await db
    .select({ id: donors.id })
    .from(donors)
    .where(
      exceptId
        ? and(sql`lower(btrim(${donors.name})) = ${name.trim().toLowerCase()}`, ne(donors.id, exceptId))
        : sql`lower(btrim(${donors.name})) = ${name.trim().toLowerCase()}`
    )
    .limit(1);
  return rows.length > 0;
}

async function donorTypeOrRedirect(id: string) {
  if (!isUuid(id)) redirect("/donors?error=" + encodeURIComponent("Choose a donor type."));
  const [row] = await db.select({ id: donorTypes.id }).from(donorTypes).where(eq(donorTypes.id, id)).limit(1);
  if (!row) redirect("/donors?error=" + encodeURIComponent("Choose a donor type."));
  return row.id;
}

export async function createDonor(formData: FormData) {
  await requireFreshAdmin();
  const parsed = donorFields(formData);
  if (!parsed.success) {
    redirect(`/donors?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Check the form.")}`);
  }
  const amount = parseRupeesToPaisa(text(formData, "pledged"), { allowZero: true });
  if (!amount.ok) redirect(`/donors?error=${encodeURIComponent(amount.error)}`);
  const donorTypeId = await donorTypeOrRedirect(text(formData, "donorTypeId"));
  if (await donorNameTaken(parsed.data.name)) {
    redirect("/donors?error=" + encodeURIComponent("A donor with that name already exists."));
  }
  try {
  await db.insert(donors).values({
    name: parsed.data.name,
    donorTypeId,
    phone: parsed.data.phone || null,
    email: parsed.data.email || null,
    notes: parsed.data.notes || null,
    pledgedPaisa: amount.paisa,
  });
  } catch (error) {
    if (isUniqueViolation(error)) redirect("/donors?error=" + encodeURIComponent("A donor with that name already exists."));
    throw error;
  }
  revalidatePath("/donors");
  revalidatePath("/");
  refreshDonors();
  redirectTo("/donors", "donor");
}

export async function updateDonor(formData: FormData) {
  await requireFreshAdmin();
  const id = text(formData, "id");
  if (!isUuid(id)) redirect("/donors?error=" + encodeURIComponent("That donor was not found."));
  const parsed = donorFields(formData);
  if (!parsed.success) {
    redirect(`/donors?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Check the form.")}`);
  }
  const amount = parseRupeesToPaisa(text(formData, "pledged"), { allowZero: true });
  if (!amount.ok) redirect(`/donors?error=${encodeURIComponent(amount.error)}`);
  const donorTypeId = await donorTypeOrRedirect(text(formData, "donorTypeId"));
  if (await donorNameTaken(parsed.data.name, id)) {
    redirect("/donors?error=" + encodeURIComponent("A donor with that name already exists."));
  }
  let updated;
  try {
  updated = await db
    .update(donors)
    .set({
      name: parsed.data.name,
      donorTypeId,
      phone: parsed.data.phone || null,
      email: parsed.data.email || null,
      notes: parsed.data.notes || null,
      pledgedPaisa: amount.paisa,
      updatedAt: new Date(),
    })
    .where(eq(donors.id, id))
    .returning({ id: donors.id });
  } catch (error) {
    if (isUniqueViolation(error)) redirect("/donors?error=" + encodeURIComponent("A donor with that name already exists."));
    throw error;
  }
  if (updated.length === 0) redirect("/donors?error=" + encodeURIComponent("That donor was not found."));
  revalidatePath("/donors");
  revalidatePath("/");
  refreshDonors();
  redirectTo("/donors", "donor");
}

export async function deleteDonor(formData: FormData) {
  await requireFreshAdmin();
  const id = text(formData, "id");
  if (!isUuid(id)) redirect("/donors?error=" + encodeURIComponent("That donor was not found."));
  const [countRow] = await db
    .select({ count: sql<string>`count(*)::text` })
    .from(expenses)
    .where(eq(expenses.donorId, id));
  if (Number(countRow?.count ?? 0) > 0) {
    redirect(
      "/donors?error=" +
        encodeURIComponent("This donor funds existing expenses. Those expenses have to be removed first.")
    );
  }
  await db.delete(donors).where(eq(donors.id, id));
  revalidatePath("/donors");
  revalidatePath("/");
  refreshDonors();
  redirectTo("/donors", "deleted");
}

const expenseText = z.object({
  description: z.string().trim().min(1, "Enter a description.").max(500),
  vendor: z.string().trim().max(160),
});

async function readExpenseFields(formData: FormData) {
  const headId = text(formData, "headId");
  const donorId = text(formData, "donorId");
  const expenseDate = text(formData, "expenseDate");
  const copy = expenseText.safeParse({
    description: text(formData, "description"),
    vendor: text(formData, "vendor"),
  });
  if (!isUuid(headId)) return { ok: false as const, error: "Choose a head." };
  if (!isUuid(donorId)) return { ok: false as const, error: "Choose a donor." };
  if (!isIsoDate(expenseDate)) return { ok: false as const, error: "Choose a valid date." };
  if (!copy.success) {
    return { ok: false as const, error: copy.error.issues[0]?.message ?? "Check the form." };
  }
  const amount = parseRupeesToPaisa(text(formData, "amount"), { allowZero: false });
  if (!amount.ok) return { ok: false as const, error: amount.error };

  const [head] = await db.select({ id: heads.id }).from(heads).where(eq(heads.id, headId)).limit(1);
  const [donor] = await db.select({ id: donors.id }).from(donors).where(eq(donors.id, donorId)).limit(1);
  if (!head) return { ok: false as const, error: "That head no longer exists." };
  if (!donor) return { ok: false as const, error: "That donor no longer exists." };

  const file = formData.get("invoice");
  return {
    ok: true as const,
    value: {
      headId,
      donorId,
      expenseDate,
      description: copy.data.description,
      vendor: copy.data.vendor || null,
      amountPaisa: amount.paisa,
      cleared: formData.get("cleared") === "on",
      file: file instanceof File && file.size > 0 ? file : null,
    },
  };
}

export async function createExpense(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireFreshUser();
  const parsed = await readExpenseFields(formData);
  if (!parsed.ok) return { error: parsed.error };
  const rawRequestId = text(formData, "clientRequestId");
  if (rawRequestId && !isUuid(rawRequestId)) {
    return { error: "This form is out of date. Refresh the page and try again." };
  }
  const clientRequestId = rawRequestId || null;
  if (clientRequestId) {
    const [existing] = await db
      .select({ id: expenses.id })
      .from(expenses)
      .where(eq(expenses.clientRequestId, clientRequestId))
      .limit(1);
    if (existing) redirectTo("/expenses", "expense");
  }

  let stored: { key: string; name: string; contentType: string } | null = null;
  try {
    if (parsed.value.file) stored = await saveInvoice(parsed.value.file);
    await db.insert(expenses).values({
      headId: parsed.value.headId,
      donorId: parsed.value.donorId,
      amountPaisa: parsed.value.amountPaisa,
      expenseDate: parsed.value.expenseDate,
      description: parsed.value.description,
      vendor: parsed.value.vendor,
      cleared: parsed.value.cleared,
      invoiceKey: stored?.key ?? null,
      invoiceName: stored?.name ?? null,
      invoiceContentType: stored?.contentType ?? null,
      clientRequestId,
    });
  } catch (error) {
    if (isUniqueViolation(error) && clientRequestId) {
      if (stored) await deleteInvoice(stored.key);
      redirectTo("/expenses", "expense");
    }
    if (stored) await deleteInvoice(stored.key);
    console.error(error);
    return { error: error instanceof Error ? error.message : "Could not save the expense." };
  }

  revalidatePath("/");
  revalidatePath("/expenses");
  revalidatePath("/heads");
  revalidatePath("/donors");
  redirectTo("/expenses", "expense");
}

export async function updateExpense(
  id: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireFreshUser();
  if (!isUuid(id)) return { error: "That expense was not found." };
  const parsed = await readExpenseFields(formData);
  if (!parsed.ok) return { error: parsed.error };

  const [existing] = await db.select().from(expenses).where(eq(expenses.id, id)).limit(1);
  if (!existing) return { error: "That expense was not found." };

  let stored: { key: string; name: string; contentType: string } | null = null;
  try {
    if (parsed.value.file) stored = await saveInvoice(parsed.value.file);
    await db
      .update(expenses)
      .set({
        headId: parsed.value.headId,
        donorId: parsed.value.donorId,
        amountPaisa: parsed.value.amountPaisa,
        expenseDate: parsed.value.expenseDate,
        description: parsed.value.description,
        vendor: parsed.value.vendor,
        cleared: parsed.value.cleared,
        invoiceKey: stored?.key ?? existing.invoiceKey,
        invoiceName: stored?.name ?? existing.invoiceName,
        invoiceContentType: stored?.contentType ?? existing.invoiceContentType,
        updatedAt: new Date(),
      })
      .where(eq(expenses.id, id));
  } catch (error) {
    if (stored) await deleteInvoice(stored.key);
    console.error(error);
    return { error: error instanceof Error ? error.message : "Could not update the expense." };
  }

  if (stored && existing.invoiceKey && existing.invoiceKey !== stored.key) {
    await deleteInvoice(existing.invoiceKey);
  }

  revalidatePath("/");
  revalidatePath("/expenses");
  revalidatePath(`/expenses/${id}`);
  revalidatePath("/heads");
  revalidatePath("/donors");
  redirectTo("/expenses", "expense");
}

export async function toggleCleared(formData: FormData) {
  await requireFreshUser();
  const id = text(formData, "id");
  if (!isUuid(id)) redirect("/expenses?error=" + encodeURIComponent("That expense was not found."));
  const [existing] = await db
    .select({ cleared: expenses.cleared })
    .from(expenses)
    .where(eq(expenses.id, id))
    .limit(1);
  if (!existing) redirect("/expenses?error=" + encodeURIComponent("That expense was not found."));
  await db
    .update(expenses)
    .set({ cleared: !existing.cleared, updatedAt: new Date() })
    .where(eq(expenses.id, id));
  revalidatePath("/");
  revalidatePath("/expenses");
  revalidatePath("/heads");
  revalidatePath("/donors");
  redirectTo(safeReturn(formData.get("returnTo"), "/expenses"), "cleared");
}

export async function deleteExpense(formData: FormData) {
  await requireFreshUser();
  const id = text(formData, "id");
  if (!isUuid(id)) redirect("/expenses?error=" + encodeURIComponent("That expense was not found."));
  const [existing] = await db
    .select({ invoiceKey: expenses.invoiceKey })
    .from(expenses)
    .where(eq(expenses.id, id))
    .limit(1);
  if (!existing) redirect("/expenses?error=" + encodeURIComponent("That expense was not found."));
  await db.delete(expenses).where(eq(expenses.id, id));
  await deleteInvoice(existing.invoiceKey);
  revalidatePath("/");
  revalidatePath("/expenses");
  revalidatePath("/heads");
  revalidatePath("/donors");
  redirectTo("/expenses", "deleted");
}
