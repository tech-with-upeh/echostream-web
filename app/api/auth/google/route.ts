import { NextResponse } from "next/server";

import {
  applyAuthCookies,
  callBackend,
  readError,
} from "@/lib/server/backend";

/** Exchange a Google ID token for httpOnly session cookies. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    id_token?: string;
  } | null;

  if (!body?.id_token) {
    return NextResponse.json(
      { detail: "Google token is required." },
      { status: 400 },
    );
  }

  try {
    const upstream = await callBackend("/auth/google", {
      method: "POST",
      body: JSON.stringify({ id_token: body.id_token }),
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
