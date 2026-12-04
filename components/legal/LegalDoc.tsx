"use client";

import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Renders the markdown served by the backend's legal endpoints.
 *
 * `remark-gfm` is required: the privacy policy uses GFM tables.
 */
export default function LegalDoc({ markdown }: { markdown: string }) {
  return (
    <article className="legal-doc">
      <Markdown remarkPlugins={[remarkGfm]}>{markdown}</Markdown>
    </article>
  );
}
