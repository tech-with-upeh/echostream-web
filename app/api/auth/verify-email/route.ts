import { NextResponse } from "next/server";

import {
  applyAuthCookies,
  callBackend,
  readError,
} from "@/lib/server/backend";

/**
 * Confirm an email-verification token.
 *
 * The backend issues a session on success; the BFF turns it into httpOnly
 * cookies so the verification link signs the user straight in.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    token?: string;
  } | null;

  if (!body?.token) {
    return NextResponse.json(
      { detail: "Verification token is required." },
      { status: 400 },
    );
  }

  try {
    const upstream = await callBackend(
      `/verify-email?token=${encodeURIComponent(body.token)}`,
      { method: "GET" },
    );

    if (!upstream.ok) {
      return NextResponse.json(
        { detail: await readError(upstream) },
        { status: upstream.status },
      );
    }

    const result = await upstream.json();
    if (result?.status !== "success") {
      return NextResponse.json(
        { detail: result?.message ?? "Unable to verify your email." },
        { status: 400 },
      );
    }

    const response = NextResponse.json({
      ok: true,
      message: result?.message ?? "Email verified.",
    });
    if (result?.access_token && result?.refresh_token) {
      applyAuthCookies(response, result);
    }
    return response;
  } catch {
    return NextResponse.json(
      { detail: "Unable to reach EchoStream. Please try again." },
      { status: 502 },
    );
  }
}
