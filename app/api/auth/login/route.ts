import { NextResponse } from "next/server";

import {
  applyAuthCookies,
  callBackend,
  readError,
} from "@/lib/server/backend";

/**
 * Exchange email + password for httpOnly session cookies.
 * The tokens never reach client JavaScript.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
  } | null;

  if (!body?.email || !body?.password) {
    return NextResponse.json(
      { detail: "Email and password are required." },
      { status: 400 },
    );
  }

  try {
    const upstream = await callBackend("/login", {
      method: "POST",
      body: JSON.stringify({ email: body.email, password: body.password }),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { detail: await readError(upstream) },
        { status: upstream.status },
      );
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
