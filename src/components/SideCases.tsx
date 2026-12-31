import { ArrowUpRight } from "lucide-react";
import type { CompanyStoryData } from "../data/filings";
import { findLoanPair, findRevisions, formatMoney, fyLabel } from "../data/story";

interface Finding {
  readonly title: string;
  readonly label: "Unusual pattern" | "Missing information";
  readonly found: string;
  readonly matters: string;
  readonly unknown: string;
  readonly keys: readonly string[];
}

function buildFindings(story: CompanyStoryData): Finding[] {
  const findings: Finding[] = [];
  for (const revision of findRevisions(story)) {
    findings.push({
      title: `Revised ${fyLabel(revision.financialYear)} accounts`,
      label: "Unusual pattern",
      found: `${revision.original.raw.id} reports ${formatMoney(revision.original.accounts!.revenueLakhs)} revenue; the revised ${revision.revised.raw.id} reports ${formatMoney(revision.revised.accounts!.revenueLakhs)}.`,
      matters: "Original and revised figures should not be mixed.",
      unknown: "Why the figures changed.",
      keys: [revision.original.key, revision.revised.key],
    });
  }
  for (const year of story.missingFinancialYears) {
    findings.push({
      title: `Missing ${fyLabel(year)} accounts`,
      label: "Missing information",
      found: "No Accounts filing for this year is in the supplied records.",
      matters: "The gap is unknown information, not zero revenue.",
      unknown: "Whether a filing exists elsewhere, and what happened that year.",
      keys: [],
    });
  }
  const loan = findLoanPair(story);
  if (loan?.outOfOrder) {
    findings.push({
      title: "Loan repayment dated before registration",
      label: "Unusual pattern",
      found: `${loan.repayment.raw.id} (repaid) is dated ${loan.repayment.raw.filed}; ${loan.registration.raw.id} (registered) is dated ${loan.registration.raw.filed}.`,
      matters: "The dates should be checked before assuming a loan history.",
      unknown: "Whether a date is wrong, these are different loans, or a filing is missing.",
      keys: [loan.repayment.key, loan.registration.key],
    });
  }
  for (const group of story.duplicateGroups) {
    findings.push({
      title: `Duplicate filing ID ${group.id}`,
      label: "Unusual pattern",
      found: `It appears ${group.records.length} times (source positions ${group.records.map((r) => r.sourceIndex).join(" and ")}), with dates written as ${group.records.map((r) => r.raw.filed).join(" and ")}.`,
      matters: "A repeated record could be counted twice.",
      unknown: "Whether it is a repeat, a correction or a separate submission.",
      keys: group.records.map((r) => r.key),
    });
  }
  return findings;
}

export function SideCases({
  story,
  onEvidence,
}: {
  story: CompanyStoryData;
  onEvidence: (keys: readonly string[], context: string) => void;
}) {
  return (
    <div className="side-cases">
      <h3>Other things worth noticing</h3>
      {buildFindings(story).map((finding) => (
        <details key={finding.title}>
          <summary>
            <span className={`tag ${finding.label === "Missing information" ? "is-missing" : ""}`}>{finding.label}</span>
            <span>{finding.title}</span>
          </summary>
          <dl>
            <div><dt>What we found</dt><dd>{finding.found}</dd></div>
            <div><dt>Why it matters</dt><dd>{finding.matters}</dd></div>
            <div><dt>What we don’t know</dt><dd>{finding.unknown}</dd></div>
          </dl>
          {finding.keys.length > 0 ? (
            <button type="button" className="text-button" onClick={() => onEvidence(finding.keys, finding.title)}>
              Inspect original records <ArrowUpRight size={14} />
            </button>
          ) : (
            <p className="hint">There is no filing to open for this.</p>
          )}
        </details>
      ))}
    </div>
  );
}
