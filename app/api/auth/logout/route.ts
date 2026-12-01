import { NextResponse, type NextRequest } from "next/server";

import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/auth-cookies";
import { callBackend, clearAuthCookies } from "@/lib/server/backend";

async function revoke(token: string | undefined) {
  if (!token) return;
  try {
    await callBackend("/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Best effort: the cookies are cleared either way.
  }
}

/** Revoke the session on the backend and drop both cookies. */
export async function POST(request: NextRequest) {
  let accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  if (!accessToken && refreshToken) {
    // Access token cookie already expired; refresh once so /logout can revoke.
    try {
      const refreshed = await callBackend("/refresh", {
        method: "POST",
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (refreshed.ok) {
        accessToken = (await refreshed.json()).access_token;
      }
    } catch {
      // ignore
    }
  }

  await revoke(accessToken);

  const response = NextResponse.json({ ok: true });
  clearAuthCookies(response);
  return response;
}
