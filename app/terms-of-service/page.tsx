import type { Metadata } from "next";

import LegalDoc from "@/components/legal/LegalDoc";
import LegalUnavailable from "@/components/legal/LegalUnavailable";
import { fetchLegalDoc } from "@/lib/legal";

import "../legal.css";

export const metadata: Metadata = {
  title: "Terms of Service — EchoStream",
  description:
    "The terms that govern your use of EchoStream, including subscriptions, billing, acceptable use and account termination.",
};

export default async function TermsOfServicePage() {
  const markdown = await fetchLegalDoc("/terms-of-service");

  return (
    <main className="legal-page">
      {markdown ? (
        <LegalDoc markdown={markdown} />
      ) : (
        <LegalUnavailable title="Terms of Service" />
      )}
    </main>
  );
}
