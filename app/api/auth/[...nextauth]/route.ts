import { NextRequest, NextResponse } from "next/server";
import { handlers } from "@/lib/auth";

const closed = new Set(["register", "signup", "sign-up", "signin-up"]);

function rejectClosed(request: NextRequest) {
  const action = request.nextUrl.pathname.split("/").filter(Boolean).pop() ?? "";
  if (closed.has(action)) {
    return NextResponse.json({ error: "Registration is closed." }, { status: 404 });
  }
  return null;
}

export function GET(request: NextRequest) {
  return rejectClosed(request) ?? handlers.GET(request);
}

export function POST(request: NextRequest) {
  return rejectClosed(request) ?? handlers.POST(request);
}
