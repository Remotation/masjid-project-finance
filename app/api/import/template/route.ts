import { NextResponse } from "next/server";
import { canImport } from "@/lib/access";
import { getActiveUser } from "@/lib/auth";
import { isImportEntity, templateFor } from "@/lib/import-templates";
import { csvBuffer, workbookBuffer } from "@/lib/sheets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const entity = url.searchParams.get("entity") ?? "";
  if (!isImportEntity(entity)) return new NextResponse("Not found", { status: 404 });

  const user = await getActiveUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  if (user.role === "donor" || !canImport(user.role, entity)) {
    return new NextResponse("Only an admin can download that template.", { status: 403 });
  }

  const template = templateFor(entity);
  const format = url.searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
  const filename = `qutbi-${entity}-template.${format}`;
  if (format === "xlsx") {
    const body = await workbookBuffer(template.headers, [template.example]);
    return new NextResponse(new Uint8Array(body), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  }
  return new NextResponse(csvBuffer(template.headers, [template.example]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
