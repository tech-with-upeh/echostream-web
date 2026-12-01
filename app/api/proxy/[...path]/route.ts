import { NextResponse, type NextRequest } from "next/server";

import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/auth-cookies";
import {
  BACKEND_URL,
  applyAuthCookies,
  clearAuthCookies,
  type TokenPayload,
} from "@/lib/server/backend";

/**
 * Authenticated API proxy.
 *
 * `/api/proxy/payments/history` → `${BACKEND_URL}/payments/history`, with the
 * access token taken from the httpOnly cookie. On 401 the refresh cookie is
 * exchanged once and the request retried, so the browser never handles tokens.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ path: string[] }> };

async function rotate(request: NextRequest): Promise<TokenPayload | null> {
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken || !BACKEND_URL) return null;

  try {
    const response = await fetch(`${BACKEND_URL}/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (!data?.access_token || !data?.refresh_token) return null;
    return data as TokenPayload;
  } catch {
    return null;
  }
}

async function handle(request: NextRequest, context: RouteContext) {
  if (!BACKEND_URL) {
    return NextResponse.json(
      { detail: "Backend URL is not configured." },
      { status: 500 },
    );
  }

  const { path } = await context.params;
  const upstreamUrl = `${BACKEND_URL}/${path
    .map((segment) => encodeURIComponent(segment))
    .join("/")}${request.nextUrl.search}`;

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const body = hasBody ? await request.arrayBuffer() : undefined;
  const contentType =
    request.headers.get("content-type") ?? "application/json";

  const send = (accessToken?: string) =>
    fetch(upstreamUrl, {
      method: request.method,
      headers: {
        "Content-Type": contentType,
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body,
      cache: "no-store",
      redirect: "manual",
    });

  let upstream = await send(request.cookies.get(ACCESS_COOKIE)?.value);
  let rotated: TokenPayload | null = null;

  if (upstream.status === 401) {
    rotated = await rotate(request);
    if (rotated) {
      upstream = await send(rotated.access_token);
    }
  }

  const payload = await upstream.arrayBuffer();
  const response = new NextResponse(payload, {
    status: upstream.status,
    headers: {
      "content-type":
        upstream.headers.get("content-type") ?? "application/json",
    },
  });

  if (rotated) {
    applyAuthCookies(response, rotated);
  } else if (upstream.status === 401) {
    clearAuthCookies(response);
  }

  return response;
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const HEAD = handle;
export const OPTIONS = handle;
