export function Term({
  term,
  explanation,
}: {
  term: string;
  explanation: string;
}) {
  return (
    <details className="inline-term">
      <summary>{term}</summary>
      <span>{explanation}</span>
    </details>
  );
}
