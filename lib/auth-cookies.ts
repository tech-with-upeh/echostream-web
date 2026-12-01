/**
 * Cookie names and options shared by the BFF route handlers and `proxy.ts`.
 *
 * Tokens live in httpOnly cookies. Nothing in the browser JS can read them,
 * which removes the XSS token-theft path that `localStorage` had.
 */

export const ACCESS_COOKIE = "echostream_access_token";
export const REFRESH_COOKIE = "echostream_refresh_token";

/** Backend: ACCESS_TOKEN_EXPIRE_MINUTES default. */
export const ACCESS_MAX_AGE = 60 * 15;
/** Backend: REFRESH_TOKEN_EXPIRE_DAYS default. */
export const REFRESH_MAX_AGE = 60 * 60 * 24 * 7;

export function authCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}
