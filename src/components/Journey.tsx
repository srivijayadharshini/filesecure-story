import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { formatDate, fyLabel, type JourneyEntry } from "../data/story";
import { Reveal } from "./Reveal";
import { Term } from "./Term";

export function Journey({
  entries,
  unusualYear,
  onEvidence,
  onChart,
  onInvestigate,
}: {
  entries: readonly JourneyEntry[];
  unusualYear: string | null;
  onEvidence: (keys: readonly string[], context: string) => void;
  onChart: (financialYear: string) => void;
  onInvestigate: () => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const visible = entries.filter(
    (entry) => showAll || entry.type === "gap" || entry.key_milestone,
  );
  const hidden =
    entries.length -
    entries.filter((entry) => entry.type === "gap" || entry.key_milestone).length;

  return (
    <section className="band band-cream" id="journey" aria-labelledby="journey-title">
      <div className="wrap">
        <header className="section-heading">
          <p className="eyebrow">Discover · the company’s journey</p>
          <h2 id="journey-title">From first filing to latest accounts.</h2>
          <div className="journey-intro">
            Events are in <Term term="filing date" explanation="The date written on the filing record." />{" "}
            order. Accounts describe an earlier{" "}
            <Term term="financial year" explanation="A reporting period, shown as 2023–24. It is separate from the filing date." />.
          </div>
        </header>

        {hidden > 0 && (
          <div className="segmented" role="group" aria-label="Timeline detail">
            <button type="button" aria-pressed={!showAll} onClick={() => setShowAll(false)}>
              Key milestones
            </button>
            <button type="button" aria-pressed={showAll} onClick={() => setShowAll(true)}>
              Every filing
            </button>
          </div>
        )}

        <ol className="timeline">
          {visible.map((entry) => {
            if (entry.type === "gap") {
              return (
                <li key={entry.key} className="timeline-item is-gap">
                  <div className="timeline-date">{fyLabel(entry.financialYear)}</div>
                  <div className="timeline-body">
                    <h3>No accounts filing in these records</h3>
                    <p>The year is unknown, not zero.</p>
                  </div>
                </li>
              );
            }
            const year = entry.financialYear;
            const unusual = year !== null && year === unusualYear;
            const keys = entry.filings.map((filing) => filing.key);
            const ids = [...new Set(entry.filings.map((filing) => filing.raw.id))].join(" and ");
            return (
              <li
                key={entry.key}
                className={`timeline-item ${entry.major ? "is-major" : ""} ${unusual ? "is-unusual" : ""}`}
              >
                <div className="timeline-date">
                  <span className="visually-hidden">Filed </span>
                  {formatDate(entry.lead.filedISO)}
                </div>
                <Reveal className="timeline-body">
                  {unusual && <p className="flag">Sharpest revenue fall</p>}
                  <h3>{entry.title}</h3>
                  {entry.figure && <p className="timeline-figure">{entry.figure}</p>}
                  {entry.warning && <p className="timeline-warning">{entry.warning}</p>}
                  <div className="timeline-actions">
                    <details>
                      <summary>What this confirms<span className="visually-hidden"> about {entry.title}</span></summary>
                      <p>{entry.confirms}</p>
                    </details>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => onEvidence(keys, `Timeline: ${entry.title}`)}
                    >
                      {entry.filings.length > 1 ? `${entry.filings.length} records` : "Record"} · {ids}
                      <ArrowUpRight size={14} />
                    </button>
                    {year && (
                      <button type="button" className="text-button" onClick={() => onChart(year)}>
                        See on chart<span className="visually-hidden">, {fyLabel(year)}</span>
                      </button>
                    )}
                    {unusual && (
                      <button type="button" className="text-button" onClick={onInvestigate}>
                        Follow the clues
                      </button>
                    )}
                  </div>
                </Reveal>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
