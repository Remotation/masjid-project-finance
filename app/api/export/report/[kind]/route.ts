import { NextResponse } from "next/server";
import { canViewReports } from "@/lib/access";
import { getActiveUser } from "@/lib/auth";
import { formatDisplayDate, todayInKarachi } from "@/lib/dates";
import { describePeriod, formatGeneratedAt, paisaExport, parseReportFilters } from "@/lib/report-model";
import { filterLabel, isReportKind, reportSheets, reportTitles } from "@/lib/report-export";
import { donorWiseReport, headWiseReport, iterateReportLines } from "@/lib/reports";
import { listDonorTypes, listHeadChoices, listSubheadChoices, lookupChoice } from "@/lib/queries";
import { csvRowStream, workbookSheets } from "@/lib/sheets";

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
  const [report, heads, subheads, donorName, types] = await Promise.all([
    kind === "heads" ? headWiseReport(filters, { summaryOnly: true }) : donorWiseReport(filters, { summaryOnly: true }),
    listHeadChoices(),
    listSubheadChoices(),
    filters.donorId ? lookupChoice("donors", filters.donorId) : Promise.resolve(undefined),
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
        subhead: subheads.find((subhead) => subhead.id === filters.subheadId)?.name,
        donor: donorName,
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
    const detailRows: (string | number | null)[][] = [];
    for await (const batch of lineBatches(kind, filters)) detailRows.push(...batch);
    const body = await workbookSheets([sheets[0], { ...sheets[1], rows: detailRows }]);
    return new NextResponse(new Uint8Array(body), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  const detail = sheets[1];
  return new NextResponse(csvRowStream(detail.headers, lineBatches(kind, filters)), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

async function* lineBatches(kind: "heads" | "donors", filters: Parameters<typeof headWiseReport>[0]) {
  const side = kind === "heads" ? "head" : "donor";
  for await (const batch of iterateReportLines(side, filters)) {
    yield batch.map((line) =>
      kind === "heads"
        ? [
            line.headName,
            line.subheadName ?? "",
            formatDisplayDate(line.date),
            line.donorName,
            line.donorTypeName,
            line.description,
            line.vendor ?? "",
            paisaExport(line.amountPaisa),
            line.cleared ? "Cleared" : "Not cleared",
          ]
        : [
            line.donorName,
            line.donorTypeName,
            formatDisplayDate(line.date),
            line.headName,
            line.subheadName ?? "",
            line.description,
            line.vendor ?? "",
            paisaExport(line.amountPaisa),
            line.cleared ? "Cleared" : "Not cleared",
          ]
    );
  }
}
