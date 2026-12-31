import { ArrowUpRight } from "lucide-react";
import type { CompanyStoryData } from "../data/filings";
import {
  findLoanPair,
  findRevisions,
  formatDate,
  formatMoney,
  fyLabel,
  type SharpestFall,
  type YearPoint,
} from "../data/story";

export function Takeaway({
  story,
  series,
  fall,
  onEvidence,
  onInvestigate,
  onChart,
}: {
  story: CompanyStoryData;
  series: readonly YearPoint[];
  fall: SharpestFall | null;
  onEvidence: (keys: readonly string[], context: string) => void;
  onInvestigate: () => void;
  onChart: (financialYear: string) => void;
}) {
  const start = story.filings.find((f) => f.raw.form === "Incorporation");
  const latest = series.at(-1);
  const losses = series.filter((p) => p.profit !== null && p.profit < 0);
  const revision = findRevisions(story)[0];
  const loan = findLoanPair(story);
  const max = Math.max(...series.map((p) => p.revenue ?? 0), 1);

  const links: Array<[string, readonly string[]]> = [
    ["Revenue change records", fall ? [fall.before, fall.unusual, fall.after].flatMap((p) => (p?.filing ? [p.filing.key] : [])) : []],
    ["Revised accounts records", revision ? [revision.original.key, revision.revised.key] : []],
    ["Loan date records", loan ? [loan.repayment.key, loan.registration.key] : []],
    ["Duplicate filing records", story.duplicateGroups.flatMap((g) => g.records.map((r) => r.key))],
  ];

  return (
    <section className="band band-navy" id="takeaway" aria-labelledby="takeaway-title">
      <div className="wrap">
        <header className="section-heading">
          <p className="eyebrow">Conclude · the story in one minute</p>
          <h2 id="takeaway-title">Higher reported revenue, and questions still open.</h2>
        </header>

        <div className="conclusions">
          <article>
            <h3>What we learned</h3>
            <ul>
              <li>Incorporated on {formatDate(start?.filedISO ?? null)}.</li>
              <li>Accounts are available for {story.accountsByYear.length} financial years.</li>
              {latest?.revenue != null && latest.profit != null && (
                <li>{fyLabel(latest.financialYear)} reports {formatMoney(latest.revenue)} revenue and {formatMoney(latest.profit)} profit, the latest figures.</li>
              )}
              {losses.length > 0 && <li>Losses were reported in {losses.map((p) => fyLabel(p.financialYear)).join(" and ")}.</li>}
            </ul>
          </article>
          <article className="is-attention">
            <h3>What deserves attention</h3>
            <ul>
              {fall && <li>{fyLabel(fall.unusual.financialYear)} revenue of {formatMoney(fall.unusual.revenue)}.</li>}
              {story.missingFinancialYears.length > 0 && <li>No accounts for {story.missingFinancialYears.map(fyLabel).join(", ")}.</li>}
              {revision && <li>{fyLabel(revision.financialYear)} figures were revised.</li>}
              {loan?.outOfOrder && <li>Loan repayment dated before registration.</li>}
              {story.duplicateGroups.map((g) => <li key={g.id}>Filing ID {g.id} appears {g.records.length === 2 ? "twice" : `${g.records.length} times`}.</li>)}
            </ul>
          </article>
          <article className="is-limit">
            <h3>What we cannot conclude</h3>
            <ul>
              <li>Why revenue or profit moved.</li>
              <li>That anyone did anything wrong.</li>
              <li>That nothing happened in a year with no filing.</li>
              <li>What the company makes or sells.</li>
            </ul>
          </article>
        </div>

        <h3 className="strip-title">The revenue journey, to scale</h3>
        <ol className="strip">
          {series.map((point) => (
            <li key={point.financialYear}>
              <button
                type="button"
                className={[
                  point.revenue === null ? "is-missing" : "",
                  point.profit !== null && point.profit < 0 ? "is-loss" : "",
                  point.financialYear === fall?.unusual.financialYear ? "is-unusual" : "",
                ].join(" ")}
                aria-label={`${fyLabel(point.financialYear)}: ${point.revenue === null ? "no accounts filing" : `${formatMoney(point.revenue)} revenue${point.profit !== null && point.profit < 0 ? ", loss year" : ""}`}. Show on chart.`}
                onClick={() => onChart(point.financialYear)}
              >
                <span className="strip-track">
                  {point.revenue !== null && <span style={{ height: `${(point.revenue / max) * 100}%` }} />}
                </span>
                <small>{point.financialYear.slice(2).replace("-", "–")}</small>
              </button>
            </li>
          ))}
        </ol>
        <p className="hint">Red marks a loss year. Gold marks the unusual year. A dashed space means no filing.</p>

        <div className="takeaway-links">
          {fall && (
            <button type="button" className="button-primary" onClick={onInvestigate}>
              Revisit the investigation
            </button>
          )}
          {links.filter(([, keys]) => keys.length > 0).map(([label, keys]) => (
            <button type="button" className="text-button" key={label} onClick={() => onEvidence(keys, label)}>
              {label} <ArrowUpRight size={14} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
