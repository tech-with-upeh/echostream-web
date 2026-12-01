import { NextResponse } from "next/server";

import {
  applyAuthCookies,
  callBackend,
  readError,
} from "@/lib/server/backend";

/**
 * Password reset from the dashboard (code or emailed link).
 *
 * The backend returns fresh tokens when the reset succeeds, so the BFF converts
 * them into cookies instead of handing them to the page.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    mode?: "link" | "code";
    email?: string;
    token?: string;
    password?: string;
  } | null;

  if (!body?.email || !body.token || !body.password) {
    return NextResponse.json(
      { detail: "Email, reset token and new password are required." },
      { status: 400 },
    );
  }

  const path = body.mode === "link" ? "/reset-password" : "/reset-pass-code";

  try {
    const upstream = await callBackend(path, {
      method: "POST",
      body: JSON.stringify({
        email: body.email,
        token: body.token,
        password: body.password,
      }),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { detail: await readError(upstream) },
        { status: upstream.status },
      );
    }

    const result = await upstream.json();
    const response = NextResponse.json({
      ok: true,
      message: result?.message ?? "Password updated.",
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
