"use server";

import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { refreshDonors, refreshHeads, refreshSubheads } from "@/lib/cache-tags";
import { redirect } from "next/navigation";
import { canImport, isAppRole } from "@/lib/access";
import { requireFreshAdmin, requireFreshUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db/errors";
import { donorTypes, donors, expenses, heads, subheads, users } from "@/lib/db/schema";
import type { ImportChange, ImportContext, ImportPreviewRow } from "@/lib/import-validate";
import { validateRecords } from "@/lib/import-validate";
import { entityPath, isImportEntity, type ImportEntityName } from "@/lib/import-templates";
import { gridFromUpload, recordsFromUploadGrid } from "@/lib/sheets";

export type PublicImportRow = {
  row: number;
  status: "ok" | "error";
  action: string;
  summary: string;
  message: string;
};

export type ImportFormState = {
  error: string | null;
  rows: PublicImportRow[];
};

const initialRows: PublicImportRow[] = [];

function publish(row: ImportPreviewRow): PublicImportRow {
  return {
    row: row.row,
    status: row.status,
    action: row.action,
    summary: row.summary,
    message: row.message,
  };
}

async function loadContext(actorId: string, tx: Pick<typeof db, "select"> = db): Promise<ImportContext> {
  const [headRows, subheadRows, donorRows, typeRows, userRows] = await Promise.all([
    tx.select({ id: heads.id, name: heads.name }).from(heads),
    tx.select({ id: subheads.id, name: subheads.name }).from(subheads),
    tx.select({ id: donors.id, name: donors.name }).from(donors),
    tx.select({ id: donorTypes.id, name: donorTypes.name }).from(donorTypes),
    tx.select({ id: users.id, username: users.username, role: users.role, active: users.active }).from(users),
  ]);
  return {
    heads: headRows,
    subheads: subheadRows,
    donors: donorRows,
    types: typeRows,
    actorId,
    users: userRows.flatMap((row) => (isAppRole(row.role) ? [{ ...row, role: row.role }] : [])),
  };
}

async function applyChange(change: ImportChange, tx: typeof db) {
  if (change.entity === "heads" && change.action === "create") {
    const [maxRow] = await tx.select({ max: sql<number>`coalesce(max(${heads.sortOrder}), 0)::int` }).from(heads);
    await tx.insert(heads).values({
      name: change.name,
      budgetPaisa: change.budgetPaisa,
      notes: change.notes,
      sortOrder: (maxRow?.max ?? 0) + 1,
    });
    return;
  }
  if (change.entity === "heads" && change.action === "update") {
    await tx
      .update(heads)
      .set({ name: change.name, budgetPaisa: change.budgetPaisa, notes: change.notes, updatedAt: new Date() })
      .where(sql`${heads.id} = ${change.id}`);
    return;
  }
  if (change.entity === "subheads" && change.action === "create") {
    await tx.insert(subheads).values({ name: change.name });
    return;
  }
  if (change.entity === "subheads" && change.action === "update") {
    await tx
      .update(subheads)
      .set({ name: change.name, updatedAt: new Date() })
      .where(sql`${subheads.id} = ${change.id}`);
    return;
  }
  if (change.entity === "donors" && change.action === "create") {
    await tx.insert(donors).values({
      name: change.name,
      donorTypeId: change.typeId,
      phone: change.phone,
      email: change.email,
      notes: change.notes,
      pledgedPaisa: change.pledgedPaisa,
    });
    return;
  }
  if (change.entity === "donors" && change.action === "update") {
    await tx
      .update(donors)
      .set({
        name: change.name,
        donorTypeId: change.typeId,
        phone: change.phone,
        email: change.email,
        notes: change.notes,
        pledgedPaisa: change.pledgedPaisa,
        updatedAt: new Date(),
      })
      .where(sql`${donors.id} = ${change.id}`);
    return;
  }
  if (change.entity === "expenses") {
    await tx.insert(expenses).values({
      headId: change.headId,
      subheadId: change.subheadId,
      donorId: change.donorId,
      amountPaisa: change.amountPaisa,
      expenseDate: change.expenseDate,
      description: change.description,
      vendor: change.vendor,
      cleared: change.cleared,
    });
    return;
  }
  if (change.entity === "users" && change.action === "create") {
    await tx.insert(users).values({
      name: change.name,
      username: change.username,
      email: change.email,
      role: change.role,
      active: change.active,
      passwordHash: await bcrypt.hash(change.password, 12),
    });
    return;
  }
  if (change.entity === "users" && change.action === "update") {
    await tx
      .update(users)
      .set({
        name: change.name,
        username: change.username,
        email: change.email,
        role: change.role,
        active: change.active,
        ...(change.password ? { passwordHash: await bcrypt.hash(change.password, 12) } : {}),
        updatedAt: new Date(),
      })
      .where(sql`${users.id} = ${change.id}`);
  }
}

export async function importFile(
  entity: string,
  _prev: ImportFormState,
  formData: FormData
): Promise<ImportFormState> {
  if (!isImportEntity(entity)) return { error: "That import is not available.", rows: initialRows };
  const actor = entity === "expenses" ? await requireFreshUser() : await requireFreshAdmin();
  if (!canImport(actor.role, entity)) {
    return { error: "Only an admin can import that.", rows: initialRows };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a CSV or Excel file.", rows: initialRows };
  if (file.size > 2_000_000) return { error: "Import files must be 2 MB or smaller.", rows: initialRows };
  const lower = file.name.toLowerCase();
  if (!lower.endsWith(".csv") && !lower.endsWith(".xlsx")) {
    return { error: "Upload a .csv or .xlsx file.", rows: initialRows };
  }

  let records: Record<string, string>[] = [];
  try {
    records = recordsFromUploadGrid(await gridFromUpload(file));
  } catch (error) {
    console.error(error);
    return { error: "The file could not be read.", rows: initialRows };
  }
  if (records.length === 0) return { error: "The file has headers but no data rows.", rows: initialRows };
  if (records.length > 500) return { error: "Import up to 500 rows at a time.", rows: initialRows };

  const preview = validateRecords(entity, records, await loadContext(actor.id));
  const intent = String(formData.get("intent") ?? "preview");
  if (intent !== "commit") return { error: null, rows: preview.map(publish) };

  const validCount = preview.filter((row) => row.status === "ok").length;
  if (validCount === 0) {
    return { error: "Nothing to import. Fix the rows in the file and check it again.", rows: preview.map(publish) };
  }

  let applied = 0;
  try {
    await db.transaction(async (tx) => {
      for (const record of records) {
        const [row] = validateRecords(entity, [record], await loadContext(actor.id, tx as unknown as typeof db));
        if (!row?.change) continue;
        await applyChange(row.change, tx as unknown as typeof db);
        applied += 1;
      }
    });
  } catch (error) {
    console.error(error);
    if (isUniqueViolation(error)) {
      return {
        error: "A duplicate name stopped the import. Nothing was saved.",
        rows: preview.map(publish),
      };
    }
    return { error: "The import was rolled back because a row could not be saved.", rows: preview.map(publish) };
  }

  revalidatePath("/");
  revalidatePath("/heads");
  revalidatePath("/subheads");
  revalidatePath("/donors");
  revalidatePath("/expenses");
  revalidatePath("/users");
  refreshHeads();
  refreshSubheads();
  refreshDonors();
  redirect(`${entityPath(entity as ImportEntityName)}?saved=imported&count=${applied}`);
}
