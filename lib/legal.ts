/**
 * Legal documents are authored in the backend repo (`echostream/legal/*.md`)
 * and served by `GET /privacy-policy` and `GET /terms-of-service`. The site
 * renders them from there instead of keeping a copy, so editing the markdown
 * updates the web pages too.
 */

const BASE = (
  process.env.BACKEND_URL ??
  process.env.NEXT_PUBLIC_BACKEND_URL ??
  ""
).replace(/\/$/, "");

export async function fetchLegalDoc(path: string): Promise<string | null> {
  if (!BASE) return null;

  try {
    const response = await fetch(`${BASE}${path}`, {
      // Cached for an hour: a legal edit reaches the site without a deploy, and
      // an API hiccup does not take the page down.
      next: { revalidate: 3600 },
    });

    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  }
}
