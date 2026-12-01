import { NextResponse, type NextRequest } from "next/server";

import { REFRESH_COOKIE } from "@/lib/auth-cookies";

/**
 * Whether the browser holds a session cookie. Presence only — the backend still
 * validates the token on every request.
 */
export async function GET(request: NextRequest) {
  return NextResponse.json({
    authenticated: Boolean(request.cookies.get(REFRESH_COOKIE)?.value),
  });
}
