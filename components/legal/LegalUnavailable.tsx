export default function LegalUnavailable({ title }: { title: string }) {
  return (
    <div className="legal-unavailable">
      <p>We couldn&apos;t load the {title} just now. Please refresh in a moment.</p>
      <p>
        If it keeps happening, email{" "}
        <a href="mailto:support@echostreams.app">support@echostreams.app</a>.
      </p>
    </div>
  );
}
