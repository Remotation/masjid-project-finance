import { NextResponse } from "next/server";
import { canExport, isAppRole } from "@/lib/access";
import { getActiveUser } from "@/lib/auth";
import { formatDisplayDate, todayInKarachi } from "@/lib/dates";
import { isUuid } from "@/lib/filters";
import { parseExpenseFilters } from "@/lib/filters";
import { isImportEntity } from "@/lib/import-templates";
import { paisaToRupees } from "@/lib/money";
import { pageCount } from "@/lib/paging";
import { expenseBatch, listDonorPage, listHeadPage, listSubheadPage, listUsers } from "@/lib/queries";
import { csvBuffer, csvRowStream, workbookBuffer, xlsxRowStream } from "@/lib/sheets";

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
  const filename = `qutbi-${entity}-${todayInKarachi()}.${format}`;

  if (entity === "expenses" || entity === "donors" || entity === "heads" || entity === "subheads") {
    const headers = exportHeaders(entity);
    const batches = exportBatches(entity, url);
    if (format === "csv") {
      return new NextResponse(csvRowStream(headers, batches), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "private, no-store",
        },
      });
    }
    return new NextResponse(xlsxRowStream(headers, batches), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  const built = await buildUsers(url);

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

function exportHeaders(entity: string): string[] {
  if (entity === "heads") return ["name", "budget_rs", "spent_rs", "remaining_rs", "notes"];
  if (entity === "subheads") return ["name", "expense_count", "spent_rs"];
  if (entity === "donors") return ["name", "type", "phone", "email", "notes", "pledged_rs", "donated_rs", "remaining_rs"];
  return ["date", "head", "subhead", "donor", "donor_type", "description", "vendor", "amount_rs", "cleared"];
}

async function* exportBatches(entity: string, url: URL): AsyncGenerator<(string | number | null)[][]> {
  if (entity === "heads") {
    let page = 1;
    while (true) {
      const result = await listHeadPage({ page, q: url.searchParams.get("q") ?? "" });
      if (result.rows.length === 0) return;
      yield result.rows.map((row) => [
        row.name,
        paisaToRupees(row.budgetPaisa).toFixed(2),
        paisaToRupees(row.spentPaisa).toFixed(2),
        paisaToRupees(row.remainingPaisa).toFixed(2),
        row.notes ?? "",
      ]);
      if (page >= pageCount(result.total)) return;
      page += 1;
    }
  }
  if (entity === "subheads") {
    let page = 1;
    while (true) {
      const result = await listSubheadPage({ page, q: url.searchParams.get("q") ?? "" });
      if (result.rows.length === 0) return;
      yield result.rows.map((row) => [row.name, row.expenseCount, paisaToRupees(row.spentPaisa).toFixed(2)]);
      if (page >= pageCount(result.total)) return;
      page += 1;
    }
  }
  if (entity === "donors") {
    const type = url.searchParams.get("type") ?? "";
    let page = 1;
    while (true) {
      const result = await listDonorPage({ page, typeId: isUuid(type) ? type : undefined, q: url.searchParams.get("q") ?? "" });
      if (result.rows.length === 0) return;
      yield result.rows.map((row) => [
        row.name,
        row.donorTypeName,
        row.phone ?? "",
        row.email ?? "",
        row.notes ?? "",
        paisaToRupees(row.pledgedPaisa).toFixed(2),
        paisaToRupees(row.spentPaisa).toFixed(2),
        paisaToRupees(row.remainingPaisa).toFixed(2),
      ]);
      if (page >= pageCount(result.total)) return;
      page += 1;
    }
  }
  const filters = parseExpenseFilters({
    head: url.searchParams.get("head") ?? undefined,
    subhead: url.searchParams.get("subhead") ?? undefined,
    donor: url.searchParams.get("donor") ?? undefined,
    cleared: url.searchParams.get("cleared") ?? undefined,
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
  });
  let offset = 0;
  const batch = 1_000;
  while (true) {
    const rows = await expenseBatch(filters, offset, batch, url.searchParams.get("q") ?? "");
    if (rows.length === 0) return;
    yield rows.map((row) => [
      formatDisplayDate(row.expenseDate),
      row.headName,
      row.subheadName ?? "",
      row.donorName,
      row.donorTypeName,
      row.description,
      row.vendor ?? "",
      paisaToRupees(row.amountPaisa).toFixed(2),
      row.cleared ? "yes" : "no",
    ]);
    if (rows.length < batch) return;
    offset += rows.length;
  }
}

async function buildUsers(url: URL): Promise<{ headers: string[]; rows: (string | number | null)[][] }> {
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
