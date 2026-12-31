import type { CompanyStoryData, ProcessedFiling } from "../data/filings";
import { formatMoney, formatNumber } from "../data/story";

function EvidenceRecord({
  filing,
  highlighted,
}: {
  filing: ProcessedFiling;
  highlighted: boolean;
}) {
  const raw = filing.raw;
  const extra = Object.entries(raw).filter(
    ([key]) => !["id", "form", "filed", "financial_year"].includes(key),
  );

  return (
    <article id={`evidence-${filing.key}`} className={`evidence-record ${highlighted ? "is-highlighted" : ""}`}>
      <div className="evidence-heading">
        <div>
          <span className="evidence-id">{raw.id}{highlighted && " · selected"}</span>
          <h3>{raw.form}</h3>
        </div>
        <span className="hint">Source index {filing.sourceIndex}</span>
      </div>
      <dl>
        <div><dt>Filing date as written</dt><dd>{raw.filed}</dd></div>
        <div><dt>Parsed date</dt><dd>{filing.filedISO ?? "Not readable"}</dd></div>
        <div><dt>Financial year</dt><dd>{raw.financial_year ?? "Not applicable"}</dd></div>
        {extra.map(([key, value]) => (
          <div key={key}>
            <dt>{key.replaceAll("_", " ")}</dt>
            <dd>
              {Array.isArray(value)
                ? value.join(", ")
                : typeof value === "object"
                  ? JSON.stringify(value)
                  : String(value)}
            </dd>
          </div>
        ))}
      </dl>
      {filing.accounts && (
        <p className="normalised">
          <b>Reported:</b> revenue {formatNumber(filing.accounts.sourceRevenue)} {filing.accounts.sourceUnit}, profit{" "}
          {formatNumber(filing.accounts.sourceProfit)} {filing.accounts.sourceUnit}.<br />
          <b>Converted for comparison:</b> {formatMoney(filing.accounts.revenueLakhs)} revenue,{" "}
          {formatMoney(filing.accounts.profitLakhs)} profit.
        </p>
      )}
    </article>
  );
}

export function EvidenceExplorer({
  story,
  selectedKeys,
  showAll,
  context,
  canReturn,
  onShowAll,
  onReturn,
}: {
  story: CompanyStoryData;
  selectedKeys: readonly string[];
  showAll: boolean;
  context: string;
  canReturn: boolean;
  onShowAll: () => void;
  onReturn: () => void;
}) {
  const selected = new Set(selectedKeys);
  const visible = showAll
    ? story.filings
    : story.filings.filter((filing) => selected.has(filing.key));
  const total = story.rawFilings.length;

  return (
    <div className="evidence-explorer" id="evidence" tabIndex={-1} aria-labelledby="evidence-title">
      <p className="eyebrow">Evidence explorer</p>
      <h3 id="evidence-title">Read the original records.</h3>
      <p>Source values are shown as filed. Converted values are labelled separately.</p>

      <div className="evidence-toolbar">
        <p aria-live="polite">
          {showAll
            ? `All ${total} original records`
            : visible.length
              ? `${visible.length} selected record${visible.length === 1 ? "" : "s"}${context ? ` · ${context}` : ""}`
              : "Choose any evidence link to open its filing here."}
        </p>
        <div>
          {canReturn && (
            <button type="button" className="button-secondary" onClick={onReturn}>
              ← Back to where you were
            </button>
          )}
          {!showAll && (
            <button type="button" className="button-secondary" onClick={onShowAll}>
              Show all {total} records
            </button>
          )}
        </div>
      </div>

      <div className="evidence-grid">
        {visible.map((filing) => (
          <EvidenceRecord key={filing.key} filing={filing} highlighted={selected.has(filing.key)} />
        ))}
      </div>
    </div>
  );
}
