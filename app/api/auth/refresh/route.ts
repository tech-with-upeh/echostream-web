import { NextResponse, type NextRequest } from "next/server";

import { REFRESH_COOKIE } from "@/lib/auth-cookies";
import {
  applyAuthCookies,
  callBackend,
  clearAuthCookies,
  readError,
} from "@/lib/server/backend";

/** Rotate the refresh token and mint a new access token. */
export async function POST(request: NextRequest) {
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) {
    return NextResponse.json(
      { detail: "Authentication required." },
      { status: 401 },
    );
  }

  try {
    const upstream = await callBackend("/refresh", {
      method: "POST",
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    if (!upstream.ok) {
      const response = NextResponse.json(
        { detail: await readError(upstream) },
        { status: upstream.status },
      );
      clearAuthCookies(response);
      return response;
    }

    const tokens = await upstream.json();
    const response = NextResponse.json({ ok: true });
    applyAuthCookies(response, tokens);
    return response;
  } catch {
    return NextResponse.json(
      { detail: "Unable to reach EchoStream. Please try again." },
      { status: 502 },
    );
  }
}
