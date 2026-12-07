import { NextResponse } from "next/server";
import { canEnterExpenses } from "@/lib/access";
import { getActiveUser } from "@/lib/auth";
import { searchChoices } from "@/lib/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getActiveUser();
  if (!user || !canEnterExpenses(user.role)) return new NextResponse("Unauthorized", { status: 401 });
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind") === "heads" ? "heads" : "donors";
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 80);
  const rows = await searchChoices(kind, q, 20);
  return NextResponse.json(rows);
}
