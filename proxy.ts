import { NextResponse, type NextRequest } from "next/server";

import { REFRESH_COOKIE } from "@/lib/auth-cookies";

/**
 * Next 16 calls this file `proxy` (formerly `middleware`).
 *
 * Optimistic gate only: it checks that a session cookie exists so the dashboard
 * never renders for an anonymous visitor. Real authorization stays in FastAPI,
 * which validates the token on every proxied request.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.get(REFRESH_COOKIE)?.value) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  const next = request.nextUrl.pathname + request.nextUrl.search;
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
