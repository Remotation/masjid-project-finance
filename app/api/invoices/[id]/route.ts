import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isUuid } from "@/lib/filters";
import { getExpense } from "@/lib/queries";
import { readInvoice } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return new NextResponse("Unauthorized", { status: 401 });

  const { id } = await context.params;
  if (!isUuid(id)) return new NextResponse("Not found", { status: 404 });

  const expense = await getExpense(id);
  if (!expense?.invoiceKey) return new NextResponse("No invoice on this expense.", { status: 404 });

  try {
    const body = await readInvoice(expense.invoiceKey);
    const download = new URL(request.url).searchParams.get("download") === "1";
    const filename = (expense.invoiceName || "invoice").replace(/["\r\n]/g, "");
    return new NextResponse(new Uint8Array(body), {
      headers: {
        "Content-Type": expense.invoiceContentType || "application/octet-stream",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error(error);
    return new NextResponse("Invoice file is missing from storage.", { status: 404 });
  }
}
