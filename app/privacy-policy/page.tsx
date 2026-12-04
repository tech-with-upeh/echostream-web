import type { Metadata } from "next";

import LegalDoc from "@/components/legal/LegalDoc";
import LegalUnavailable from "@/components/legal/LegalUnavailable";
import { fetchLegalDoc } from "@/lib/legal";

import "../legal.css";

export const metadata: Metadata = {
  title: "Privacy Policy — EchoStream",
  description:
    "How EchoStream collects, uses, stores and protects your data, including TikTok account details and payment information.",
};

export default async function PrivacyPolicyPage() {
  const markdown = await fetchLegalDoc("/privacy-policy");

  return (
    <main className="legal-page">
      {markdown ? (
        <LegalDoc markdown={markdown} />
      ) : (
        <LegalUnavailable title="Privacy Policy" />
      )}
    </main>
  );
}
