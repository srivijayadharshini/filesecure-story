import { ArrowDown, Scale } from "lucide-react";
import type { CompanyStoryData } from "../data/filings";
import {
  formatDate,
  formatMoney,
  fyLabel,
  type SharpestFall,
  type YearPoint,
} from "../data/story";

export function Opening({
  story,
  series,
  fall,
  onInvestigate,
}: {
  story: CompanyStoryData;
  series: readonly YearPoint[];
  fall: SharpestFall | null;
  onInvestigate: () => void;
}) {
  const incorporation = story.filings.find(
    (filing) => filing.raw.form === "Incorporation",
  );
  const first = series[0];
  const latest = series.at(-1);
  const scene = fall
    ? [fall.before, fall.unusual, ...(fall.after ? [fall.after] : [])]
    : [];
  const sceneMax = Math.max(...scene.map((point) => point.revenue), 1);

  return (
    <section className="band band-navy opening" id="glance">
      <div className="wrap">
        <p className="eyebrow">A company story told through its filings</p>
        <h1>{story.company.name}</h1>

        {fall && (
          <>
            <p className="hook">
              Reported revenue fell from {formatMoney(fall.before.revenue)} to{" "}
              <mark>{formatMoney(fall.unusual.revenue)}</mark> in one year
              {fall.after && <>, then reached {formatMoney(fall.after.revenue)}</>}
              . The filings do not say why.
            </p>
            <ol className="hook-bars" aria-label="Revenue across these years, drawn to scale">
              {scene.map((point) => (
                <li
                  key={point.financialYear}
                  className={point === fall.unusual ? "is-unusual" : ""}
                >
                  <span className="hook-track" aria-hidden="true">
                    <span style={{ height: `${(point.revenue / sceneMax) * 100}%` }} />
                  </span>
                  <strong>{formatMoney(point.revenue)}</strong>
                  <small>{fyLabel(point.financialYear)}</small>
                </li>
              ))}
            </ol>
          </>
        )}

        <div className="actions">
          <a className="button-primary" href="#journey">
            Start the journey <ArrowDown size={18} />
          </a>
          {fall && (
            <button type="button" className="button-secondary" onClick={onInvestigate}>
              Investigate the fall
            </button>
          )}
        </div>

        <dl className="facts">
          <div>
            <dt>Incorporated</dt>
            <dd>{formatDate(incorporation?.filedISO ?? null)}</dd>
          </div>
          {first?.revenue != null && (
            <div>
              <dt>First reported revenue, {fyLabel(first.financialYear)}</dt>
              <dd>{formatMoney(first.revenue)}</dd>
            </div>
          )}
          {latest?.revenue != null && latest.profit != null && (
            <div>
              <dt>Latest, {fyLabel(latest.financialYear)}</dt>
              <dd>
                {formatMoney(latest.revenue)}
                <small>
                  {formatMoney(Math.abs(latest.profit))}{" "}
                  {latest.profit < 0 ? "loss" : "profit"}
                </small>
              </dd>
            </div>
          )}
        </dl>

        <p className="dataset-note">
          <Scale size={16} />
          <span>
            {story.company.note} The records also do not confirm what the company
            does; the word “Packaging” in its name is not evidence of that.
          </span>
        </p>
      </div>
    </section>
  );
}
