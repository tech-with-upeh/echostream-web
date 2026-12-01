"use client";

/**
 * The dashboard gate lives in `proxy.ts`, which redirects requests without a
 * session cookie before the page renders. This component stays as a no-op
 * wrapper so layouts keep a single place to add client-side checks later.
 */
export default function DashboardAuthGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
