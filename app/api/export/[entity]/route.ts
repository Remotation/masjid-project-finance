import { NextResponse } from "next/server";
import { canExport, isAppRole } from "@/lib/access";
import { getActiveUser } from "@/lib/auth";
import { formatDisplayDate, todayInKarachi } from "@/lib/dates";
import { isUuid } from "@/lib/filters";
import { parseExpenseFilters } from "@/lib/filters";
import { isImportEntity } from "@/lib/import-templates";
import { paisaToRupees } from "@/lib/money";
import { listDonors, listExpenses, listHeads, listUsers } from "@/lib/queries";
import { csvBuffer, workbookBuffer } from "@/lib/sheets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ entity: string }> }) {
  const { entity } = await context.params;
  if (!isImportEntity(entity)) return new NextResponse("Not found", { status: 404 });

  const user = await getActiveUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  if (user.role === "donor" || !canExport(user.role, entity)) {
    return new NextResponse("Only an admin can export that.", { status: 403 });
  }

  const url = new URL(request.url);
  const format = url.searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
  const built = await build(entity, url);
  const filename = `qutbi-${entity}-${todayInKarachi()}.${format}`;

  if (format === "xlsx") {
    const body = await workbookBuffer(built.headers, built.rows);
    return new NextResponse(new Uint8Array(body), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  return new NextResponse(csvBuffer(built.headers, built.rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

async function build(entity: string, url: URL): Promise<{ headers: string[]; rows: (string | number | null)[][] }> {
  if (entity === "heads") {
    const rows = await listHeads();
    return {
      headers: ["name", "budget_rs", "spent_rs", "remaining_rs", "notes"],
      rows: rows.map((row) => [
        row.name,
        paisaToRupees(row.budgetPaisa).toFixed(2),
        paisaToRupees(row.spentPaisa).toFixed(2),
        paisaToRupees(row.remainingPaisa).toFixed(2),
        row.notes ?? "",
      ]),
    };
  }
  if (entity === "donors") {
    const type = url.searchParams.get("type") ?? "";
    const rows = await listDonors(isUuid(type) ? type : undefined);
    return {
      headers: ["name", "type", "phone", "email", "notes", "pledged_rs", "used_rs", "remaining_rs"],
      rows: rows.map((row) => [
        row.name,
        row.donorTypeName,
        row.phone ?? "",
        row.email ?? "",
        row.notes ?? "",
        paisaToRupees(row.pledgedPaisa).toFixed(2),
        paisaToRupees(row.spentPaisa).toFixed(2),
        paisaToRupees(row.remainingPaisa).toFixed(2),
      ]),
    };
  }
  if (entity === "users") {
    const role = url.searchParams.get("role") ?? "";
    const active = url.searchParams.get("active");
    const rows = await listUsers({
      role: isAppRole(role) ? role : undefined,
      active: active === "active" || active === "inactive" ? active : undefined,
    });
    return {
      headers: ["name", "username", "email", "role", "active"],
      rows: rows.map((row) => [row.name, row.username, row.email ?? "", row.role, row.active ? "yes" : "no"]),
    };
  }
  const filters = parseExpenseFilters({
    head: url.searchParams.get("head") ?? undefined,
    donor: url.searchParams.get("donor") ?? undefined,
    cleared: url.searchParams.get("cleared") ?? undefined,
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
  });
  const rows = await listExpenses(filters);
  return {
    headers: ["date", "head", "donor", "donor_type", "description", "vendor", "amount_rs", "cleared"],
    rows: rows.map((row) => [
      formatDisplayDate(row.expenseDate),
      row.headName,
      row.donorName,
      row.donorTypeName,
      row.description,
      row.vendor ?? "",
      paisaToRupees(row.amountPaisa).toFixed(2),
      row.cleared ? "yes" : "no",
    ]),
  };
}
