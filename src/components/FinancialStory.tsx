import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  formatMoney,
  formatPercent,
  fyLabel,
  type RevisionComparison,
  type SharpestFall,
  type YearPoint,
} from "../data/story";
import { RevenueChart, type Metric } from "./RevenueChart";

const METRICS: ReadonlyArray<[Metric, string, string]> = [
  ["revenue", "Revenue", "Sales or service income before any costs are taken off."],
  ["profit", "Profit or loss", "What is left after costs. Bars below zero are losses."],
  ["margin", "Profit margin", "Calculated by us: profit as a share of revenue."],
];

function signed(value: number): string {
  return `${value > 0 ? "+" : ""}${formatMoney(value)}`;
}

export function FinancialStory({
  series,
  fall,
  revisions,
  selected,
  onSelect,
  onEvidence,
  onInvestigate,
}: {
  series: readonly YearPoint[];
  fall: SharpestFall | null;
  revisions: readonly RevisionComparison[];
  selected: string | null;
  onSelect: (financialYear: string) => void;
  onEvidence: (keys: readonly string[], context: string) => void;
  onInvestigate: () => void;
}) {
  const [metric, setMetric] = useState<Metric>("revenue");
  const point =
    series.find((candidate) => candidate.financialYear === selected) ??
    series.find((candidate) => candidate === fall?.unusual) ??
    series.at(-1);
  const losses = series.filter((p) => p.profit !== null && p.profit < 0);
  const highlighted = [
    ...(fall ? [fall.unusual.financialYear] : []),
    ...(point ? [point.financialYear] : []),
  ];

  return (
    <section className="band band-cream band-divided" id="financials" aria-labelledby="financials-title">
      <div className="wrap">
        <header className="section-heading">
          <p className="eyebrow">Understand and see the pattern · the financial story</p>
          <h2 id="financials-title">Growth, losses, and one year that stands out.</h2>
          <p>Choose a year to see its exact figures and the filing behind them.</p>
        </header>

        <figure className="chart-card" id="chart" tabIndex={-1}>
          <div className="segmented" role="group" aria-label="Choose what the chart shows">
            {METRICS.map(([id, label]) => (
              <button type="button" key={id} aria-pressed={metric === id} onClick={() => setMetric(id)}>
                {label}
              </button>
            ))}
          </div>
          <figcaption>{METRICS.find(([id]) => id === metric)?.[2]}</figcaption>
          <RevenueChart
            series={series}
            metric={metric}
            highlighted={highlighted}
            selected={point?.financialYear ?? null}
            onSelect={onSelect}
          />

          {point && (
            <div className="readout" aria-live="polite">
              <h3>{fyLabel(point.financialYear)}</h3>
              {point.filing && point.revenue !== null && point.profit !== null ? (
                <>
                  <dl>
                    <div><dt>Revenue</dt><dd>{formatMoney(point.revenue)}</dd></div>
                    <div>
                      <dt>{point.profit < 0 ? "Loss" : "Profit"}</dt>
                      <dd className={point.profit < 0 ? "is-loss" : ""}>{formatMoney(Math.abs(point.profit))}</dd>
                    </div>
                    <div>
                      <dt>Margin (calculated)</dt>
                      <dd>{point.margin === null ? "Not calculable" : formatPercent(point.margin)}</dd>
                    </div>
                  </dl>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => onEvidence([point.filing!.key], `Chart: ${fyLabel(point.financialYear)}`)}
                  >
                    Check filing {point.filing.raw.id}{point.isRevised ? " (revised)" : ""} <ArrowUpRight size={14} />
                  </button>
                </>
              ) : (
                <p>No accounts filing is in these records. It is not counted as zero.</p>
              )}
            </div>
          )}

          <details className="table-toggle">
            <summary>View every year as a table</summary>
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Accounts table">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Year</th>
                    <th scope="col">Revenue</th>
                    <th scope="col">Profit / loss</th>
                    <th scope="col">Margin</th>
                    <th scope="col">Filing</th>
                  </tr>
                </thead>
                <tbody>
                  {series.map((row) =>
                    row.filing && row.revenue !== null && row.profit !== null ? (
                      <tr key={row.financialYear}>
                        <th scope="row">{row.financialYear}</th>
                        <td>{formatMoney(row.revenue)}</td>
                        <td className={row.profit < 0 ? "is-loss" : ""}>{formatMoney(row.profit)}</td>
                        <td>{row.margin === null ? "—" : formatPercent(row.margin)}</td>
                        <td>
                          <button
                            type="button"
                            className="text-button"
                            onClick={() => onEvidence([row.filing!.key], `Accounts table: ${fyLabel(row.financialYear)}`)}
                          >
                            {row.filing.raw.id}{row.isRevised ? " · revised" : ""}
                          </button>
                        </td>
                      </tr>
                    ) : (
                      <tr key={row.financialYear} className="is-missing">
                        <th scope="row">{row.financialYear}</th>
                        <td colSpan={4}>No accounts record</td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          </details>
        </figure>

        {fall && (
          <aside className="discovery">
            <p className="eyebrow">The unusual year</p>
            <p className="discovery-figure">{formatMoney(fall.unusual.revenue)}</p>
            <div>
              <h3>{fyLabel(fall.unusual.financialYear)} revenue was {formatPercent(Math.abs(fall.revenueChange))} below the year before.</h3>
              <p>
                The years around it report {formatMoney(fall.before.revenue)}
                {fall.after && <> and {formatMoney(fall.after.revenue)}</>}. A move
                this large in both directions is worth checking before drawing any
                conclusion about the business.
              </p>
              <button type="button" className="button-primary" onClick={onInvestigate}>
                Follow the clues
              </button>
            </div>
          </aside>
        )}

        <div className="notes">
          {losses.length > 0 && (
            <article>
              <h3>Losses</h3>
              <p>
                {losses.map((p) => `${fyLabel(p.financialYear)} lost ${formatMoney(Math.abs(p.profit!))}`).join("; ")}.
                The filings give no reason.
              </p>
            </article>
          )}
          <article>
            <h3>Revenue is not profit</h3>
            <p>Revenue is what was earned from sales. Profit is what remained after costs. Neither shows cash in the bank.</p>
          </article>
        </div>

        {revisions.map((revision) => (
          <div className="revision" key={revision.financialYear}>
            <h3>{fyLabel(revision.financialYear)} was filed twice with different figures</h3>
            <div className="revision-pair">
              {([["Original", revision.original], ["Revised, used here", revision.revised]] as const).map(
                ([label, filing]) => (
                  <button
                    type="button"
                    key={filing.key}
                    onClick={() => onEvidence([revision.original.key, revision.revised.key], `Original and revised ${fyLabel(revision.financialYear)} accounts`)}
                  >
                    <span>{label} · {filing.raw.id}</span>
                    <strong>{formatMoney(filing.accounts!.revenueLakhs)} revenue</strong>
                    <small>{formatMoney(filing.accounts!.profitLakhs)} profit</small>
                  </button>
                ),
              )}
            </div>
            <p>
              Difference: revenue {signed(revision.revenueDelta)}, profit {signed(revision.profitDelta)}.
              The records do not say why it was revised.
            </p>
          </div>
        ))}

        <details className="glossary">
          <summary>Plain-language financial guide</summary>
          <dl>
            <div><dt>Financial year (FY)</dt><dd>A reporting period such as 2023–24. It is not the filing date.</dd></div>
            <div><dt>Revenue</dt><dd>Reported sales or service income before costs. It does not mean cash received.</dd></div>
            <div><dt>Profit and loss</dt><dd>Money left after reported costs. A negative profit is a loss.</dd></div>
            <div><dt>Profit margin</dt><dd>Profit divided by revenue. A 9% margin means ₹9 kept from every ₹100.</dd></div>
            <div><dt>Lakh and crore</dt><dd>A lakh is 1,00,000. A crore is 100 lakh.</dd></div>
            <div><dt>Primary and revised filing</dt><dd>The primary filing is the one compared. A later “Revised” filing becomes primary; the original is kept.</dd></div>
          </dl>
        </details>
      </div>
    </section>
  );
}
