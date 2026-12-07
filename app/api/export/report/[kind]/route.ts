import { NextResponse } from "next/server";
import { canViewReports } from "@/lib/access";
import { getActiveUser } from "@/lib/auth";
import { todayInKarachi } from "@/lib/dates";
import { describePeriod, formatGeneratedAt, parseReportFilters } from "@/lib/report-model";
import { filterLabel, isReportKind, reportSheets, reportTitles } from "@/lib/report-export";
import { donorWiseReport, headWiseReport } from "@/lib/reports";
import { listDonorChoices, listDonorTypes, listHeadChoices } from "@/lib/queries";
import { csvDocument, workbookSheets } from "@/lib/sheets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ kind: string }> }) {
  const { kind } = await context.params;
  if (!isReportKind(kind)) return new NextResponse("Not found", { status: 404 });

  const user = await getActiveUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  if (!canViewReports(user.role)) return new NextResponse("Forbidden", { status: 403 });

  const url = new URL(request.url);
  const params = Object.fromEntries(url.searchParams.entries());
  const today = todayInKarachi();
  const filters = parseReportFilters(params, today);
  const [report, heads, donors, types] = await Promise.all([
    kind === "heads" ? headWiseReport(filters) : donorWiseReport(filters),
    listHeadChoices(),
    listDonorChoices(),
    kind === "donors" ? listDonorTypes() : Promise.resolve([]),
  ]);

  const title = kind === "heads" ? "Expense report, head-wise" : "Expense report, donor-wise";
  const titles = reportTitles({
    title,
    periodLabel: describePeriod(filters.from, filters.to),
    filterLabel: filterLabel(
      filters,
      {
        head: heads.find((head) => head.id === filters.headId)?.name,
        donor: donors.find((donor) => donor.id === filters.donorId)?.name,
        type: types.find((type) => type.id === filters.donorTypeId)?.name,
      },
      { includeCategory: kind === "donors" }
    ),
    generatedAt: formatGeneratedAt(),
  });
  const sheets = reportSheets(kind, report.groups, report.grand, titles);
  const format = url.searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
  const filename = `qutbi-${kind}-report-${today}.${format}`;

  if (format === "xlsx") {
    const body = await workbookSheets(sheets);
    return new NextResponse(new Uint8Array(body), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  const detail = sheets[1];
  return new NextResponse(csvDocument(detail.titles, detail.headers, detail.rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
