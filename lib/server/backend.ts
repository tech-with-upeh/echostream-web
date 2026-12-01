import { NextResponse } from "next/server";

import {
  ACCESS_COOKIE,
  ACCESS_MAX_AGE,
  REFRESH_COOKIE,
  REFRESH_MAX_AGE,
  authCookieOptions,
} from "@/lib/auth-cookies";

/**
 * Server-side backend calls for the BFF route handlers.
 *
 * `BACKEND_URL` is preferred (server-only); `NEXT_PUBLIC_BACKEND_URL` is the
 * fallback so existing deployments keep working.
 */
export const BACKEND_URL = (
  process.env.BACKEND_URL ??
  process.env.NEXT_PUBLIC_BACKEND_URL ??
  ""
).replace(/\/$/, "");

export type TokenPayload = {
  access_token: string;
  refresh_token: string;
  token_type?: string;
};

export function applyAuthCookies(response: NextResponse, tokens: TokenPayload) {
  response.cookies.set(
    ACCESS_COOKIE,
    tokens.access_token,
    authCookieOptions(ACCESS_MAX_AGE),
  );
  response.cookies.set(
    REFRESH_COOKIE,
    tokens.refresh_token,
    authCookieOptions(REFRESH_MAX_AGE),
  );
}

export function clearAuthCookies(response: NextResponse) {
  response.cookies.set(ACCESS_COOKIE, "", authCookieOptions(0));
  response.cookies.set(REFRESH_COOKIE, "", authCookieOptions(0));
}

export async function callBackend(path: string, init: RequestInit = {}) {
  if (!BACKEND_URL) {
    throw new Error("BACKEND_URL is not configured.");
  }
  return fetch(`${BACKEND_URL}${path}`, {
    ...init,
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...init.headers },
  });
}

/** Pull a human-readable message out of a FastAPI error body. */
export async function readError(response: Response): Promise<string> {
  const data = await response.json().catch(() => null);
  const detail = (data as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const first = detail[0] as { msg?: unknown } | undefined;
    if (typeof first?.msg === "string") return first.msg;
  }
  return "Something went wrong. Please try again.";
}
