import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Older link. The filtered export now lives at /api/export/expenses. */
export function GET(request: Request) {
  const url = new URL(request.url);
  url.pathname = "/api/export/expenses";
  return NextResponse.redirect(url);
}
