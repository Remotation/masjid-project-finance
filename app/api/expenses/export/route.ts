import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { formatDisplayDate, todayInKarachi } from "@/lib/dates";
import { parseExpenseFilters } from "@/lib/filters";
import { paisaToRupees } from "@/lib/money";
import { listExpenses } from "@/lib/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cell(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) return new NextResponse("Unauthorized", { status: 401 });

  const url = new URL(request.url);
  const filters = parseExpenseFilters({
    head: url.searchParams.get("head") ?? undefined,
    donor: url.searchParams.get("donor") ?? undefined,
    cleared: url.searchParams.get("cleared") ?? undefined,
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
  });
  const rows = await listExpenses(filters);
  const header = [
    "Date",
    "Head",
    "Donor",
    "Description",
    "Vendor",
    "Amount (Rs)",
    "Invoice cleared",
    "Invoice file",
  ];
  const lines = [
    header.join(","),
    ...rows.map((row) =>
      [
        formatDisplayDate(row.expenseDate),
        row.headName,
        row.donorName,
        row.description,
        row.vendor ?? "",
        paisaToRupees(row.amountPaisa).toFixed(2),
        row.cleared ? "cleared" : "not cleared",
        row.invoiceName ?? "",
      ]
        .map(cell)
        .join(",")
    ),
  ];

  return new NextResponse(`\uFEFF${lines.join("\n")}\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="qutbi-expenses-${todayInKarachi()}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
