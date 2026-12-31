import { useState, type KeyboardEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import type { ProcessedFiling } from "../data/filings";
import {
  formatMoney,
  formatNumber,
  formatPercent,
  fyLabel,
  type SharpestFall,
  type YearPoint,
} from "../data/story";
import { RevenueChart, type Metric } from "./RevenueChart";

interface Clue {
  readonly step: string;
  readonly title: string;
  readonly happened: string;
  readonly unusual: string;
  readonly points: readonly YearPoint[];
  readonly metric: Metric;
  readonly concluded: string;
  readonly unknown: string;
  readonly question: string;
  readonly explanation: string;
}

function buildClues(fall: SharpestFall): Clue[] {
  const { before, unusual, after } = fall;
  const all = [before, unusual, ...(after ? [after] : [])];
  const clues: Clue[] = [
    {
      step: "The fall",
      title: "Something changed",
      happened: `Revenue went from ${formatMoney(before.revenue)} in ${fyLabel(before.financialYear)} to ${formatMoney(unusual.revenue)} in ${fyLabel(unusual.financialYear)}.`,
      unusual: `That is a ${formatPercent(Math.abs(fall.revenueChange))} fall in one year (calculated).`,
      points: [before, unusual],
      metric: "revenue",
      concluded: "The two filings report very different amounts.",
      unknown: "Why the amounts differ.",
      question: "One figure is in crore and one in lakh. Which is bigger?",
      explanation: `${formatMoney(before.revenue)} is ${formatNumber(before.revenue)} lakh. A crore is 100 lakh, so ${formatMoney(unusual.revenue)} is far smaller.`,
    },
  ];
  if (after) {
    clues.push({
      step: "The rebound",
      title: "Then it changed again",
      happened: `${fyLabel(after.financialYear)} reports ${formatMoney(after.revenue)} of revenue.`,
      unusual: `That is about ${formatNumber(Math.round(after.revenue / unusual.revenue))} times the year before (calculated).`,
      points: all,
      metric: "revenue",
      concluded: "The low figure sits between two much larger ones.",
      unknown: "Whether the business itself shrank and recovered. Filings alone cannot show that.",
      question: "Does a later high figure make the low one wrong?",
      explanation: "No. It makes the low year stand out, but it is still the reported figure and it is shown unchanged.",
    });
  }
  clues.push(
    {
      step: "The margin",
      title: "Profit moved with it",
      happened: `${fyLabel(unusual.financialYear)} profit was ${formatMoney(unusual.profit)}, down from ${formatMoney(before.profit)}.`,
      unusual: `Profit fell ${fall.profitChange === null ? "sharply" : formatPercent(Math.abs(fall.profitChange))}, close to the revenue fall, so the margin barely moved.`,
      points: all,
      metric: "margin",
      concluded: `Margins stayed similar: ${all.map((p) => (p.margin === null ? "—" : formatPercent(p.margin))).join(", ")} (calculated).`,
      unknown: "A similar margin does not tell us whether the low year reflects less business or something about how it was reported.",
      question: "If costs stayed fixed while sales collapsed, what would you expect the margin to do?",
      explanation: "Usually it would drop, often into loss. Here it did not. That is worth asking about, but it is not proof of any explanation.",
    },
    {
      step: "The verdict",
      title: "What can we conclude?",
      happened: `The accounts report a sharp fall in ${fyLabel(unusual.financialYear)}${after ? " followed by a sharp rise" : ""}.`,
      unusual: "It is the largest proportional fall between consecutive years in these records.",
      points: all,
      metric: "revenue",
      concluded: "The pattern is real in the filed figures and deserves a question to the company.",
      unknown: "The cause. Possibilities not tested by these records include a real drop in business, a change in what was reported, or an entry error.",
      question: "What would you ask for next?",
      explanation: "The full accounts with notes for these years, including the reporting period, the unit used and any explanation of revenue.",
    },
  );
  return clues;
}

export function FollowTheClues({
  fall,
  series,
  step,
  onStep,
  onEvidence,
  onChart,
  onTimeline,
}: {
  fall: SharpestFall;
  series: readonly YearPoint[];
  step: number;
  onStep: (step: number) => void;
  onEvidence: (keys: readonly string[], context: string) => void;
  onChart: (financialYear: string) => void;
  onTimeline: () => void;
}) {
  const clues = buildClues(fall);
  const index = Math.min(step, clues.length - 1);
  const clue = clues[index];
  const [revealed, setRevealed] = useState<number | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const years = clue.points.map((point) => point.financialYear);
  const last = index === clues.length - 1;
  const filings = clue.points.flatMap((point): ProcessedFiling[] =>
    point.filing ? [point.filing] : [],
  );

  const go = (next: number) => {
    onStep(Math.max(0, Math.min(clues.length - 1, next)));
    setRevealed(null);
    setPicked(null);
  };

  const onKeys = (event: KeyboardEvent<HTMLOListElement>) => {
    const move = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!move) return;
    event.preventDefault();
    const buttons = [...event.currentTarget.querySelectorAll("button")];
    const from = buttons.indexOf(event.target as HTMLButtonElement);
    const next = Math.max(0, Math.min(clues.length - 1, from + move));
    go(next);
    buttons[next]?.focus();
  };

  return (
    <div className="follow-clues">
      <ol className="stepper" aria-label="Investigation steps" onKeyDown={onKeys}>
        {clues.map((item, itemIndex) => (
          <li key={item.title} className={itemIndex < index ? "is-past" : ""}>
            <button
              type="button"
              aria-current={itemIndex === index ? "step" : undefined}
              onClick={() => go(itemIndex)}
            >
              <span>{itemIndex + 1}</span>
              {item.step}
            </button>
          </li>
        ))}
      </ol>

      <article className="clue-panel" key={index} aria-labelledby="clue-title">
        <p className="eyebrow">Clue {index + 1} of {clues.length}</p>
        <h3 id="clue-title">{clue.title}</h3>

        <div className="clue-layout">
          <div>
            <h4>What happened?</h4>
            <p className="clue-fact">{clue.happened}</p>
            <h4>What is unusual?</h4>
            <p>{clue.unusual}</p>
          </div>
          <div className="clue-chart">
            <RevenueChart
              series={series}
              metric={clue.metric}
              highlighted={years}
              selected={picked}
              onSelect={(year) => {
                setPicked(year);
                onChart(year);
              }}
            />
            <p className="hint">Highlighted years belong to this clue. Select a bar to open it on the main chart.</p>
          </div>
        </div>

        <h4>What evidence supports it?</h4>
        <ul className="evidence-chips">
          {filings.map((filing) => (
            <li key={filing.key}>
              <button type="button" onClick={() => onEvidence([filing.key], `Clue ${index + 1}: ${clue.title}`)}>
                <span>{filing.raw.id} · {fyLabel(filing.raw.financial_year ?? "")}</span>
                <strong>
                  {filing.accounts
                    ? `${formatNumber(filing.accounts.sourceRevenue)} ${filing.accounts.sourceUnit}`
                    : "No figure"}
                </strong>
                <small>revenue as filed <ArrowUpRight size={12} /></small>
              </button>
            </li>
          ))}
        </ul>

        <div className="verdict">
          <div>
            <h4>What can we conclude?</h4>
            <p>{clue.concluded}</p>
          </div>
          <div className="is-unknown">
            <h4>What remains unknown?</h4>
            <p>{clue.unknown}</p>
          </div>
        </div>

        <div className="think">
          <p><b>Think about this:</b> {clue.question}</p>
          <button
            type="button"
            className="button-secondary"
            aria-expanded={revealed === index}
            onClick={() => setRevealed(revealed === index ? null : index)}
          >
            {revealed === index ? "Hide explanation" : "Show explanation"}
          </button>
          {revealed === index && <p>{clue.explanation}</p>}
        </div>

        <div className="clue-links">
          <button type="button" className="text-button" onClick={() => onEvidence(filings.map((f) => f.key), `Clue ${index + 1}: ${clue.title}`)}>
            Open all {filings.length} records <ArrowUpRight size={14} />
          </button>
          <button type="button" className="text-button" onClick={onTimeline}>Back to the timeline</button>
          {last && (
            <a className="text-button" href="#takeaway">See the one-minute summary</a>
          )}
        </div>
      </article>

      <div className="clue-navigation">
        <button type="button" className="button-secondary" onClick={() => go(index - 1)} disabled={index === 0}>
          ← Back
        </button>
        <span aria-live="polite">Clue {index + 1} of {clues.length}</span>
        <button type="button" className="button-secondary" onClick={() => go(index + 1)} disabled={last}>
          Next →
        </button>
      </div>
    </div>
  );
}
