import {
  formatMoney,
  formatPercent,
  fyLabel,
  type YearPoint,
} from "../data/story";

export type Metric = "revenue" | "profit" | "margin";

const METRIC_NAMES: Record<Metric, string> = {
  revenue: "Revenue",
  profit: "Profit or loss",
  margin: "Profit margin",
};

function describe(point: YearPoint, metric: Metric): string {
  const value = point[metric];
  if (value === null) return "no accounts filing";
  if (metric === "margin") return formatPercent(value);
  if (metric === "profit") {
    return `${formatMoney(Math.abs(value))} ${value < 0 ? "loss" : "profit"}`;
  }
  return formatMoney(value);
}

/** Round axis step (1, 2 or 5 times a power of ten). */
function niceStep(range: number): number {
  const raw = range / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 5, 10].find((m) => m * power >= raw) ?? 10) * power;
}

function axisLabel(value: number, metric: Metric): string {
  if (value === 0) return "0";
  return metric === "margin" ? `${value}%` : formatMoney(value);
}

/**
 * Column chart with a true zero line. Each column is a button, so exact values
 * are available by mouse, touch and keyboard.
 */
export function RevenueChart({
  series,
  metric,
  highlighted,
  selected,
  onSelect,
}: {
  series: readonly YearPoint[];
  metric: Metric;
  highlighted: readonly string[];
  selected: string | null;
  onSelect: (financialYear: string) => void;
}) {
  const values = series.flatMap((point) => {
    const value = point[metric];
    return value === null ? [] : [value];
  });
  if (values.length === 0) return <p>No figures are available to chart.</p>;

  const step = niceStep(Math.max(...values, 0) - Math.min(...values, 0) || 1);
  const top = Math.ceil(Math.max(...values, 0) / step) * step;
  const bottom = Math.floor(Math.min(...values, 0) / step) * step;
  const range = top - bottom || 1;
  const position = (value: number) => ((value - bottom) / range) * 100;
  const zero = position(0);
  const ticks = Array.from(
    { length: Math.round(range / step) + 1 },
    (_, index) => bottom + index * step,
  );

  return (
    <div className="chart" role="group" aria-label={`${METRIC_NAMES[metric]} by financial year`}>
      <div className="chart-axis" aria-hidden="true">
        <div className="chart-plot">
          {ticks.map((tick) => (
            <span key={tick} style={{ bottom: `${position(tick)}%` }}>
              {axisLabel(tick, metric)}
            </span>
          ))}
        </div>
      </div>
      <div className="chart-area">
        <div className="chart-grid chart-plot" aria-hidden="true">
          {ticks.map((tick) => (
            <span
              key={tick}
              className={tick === 0 ? "is-zero" : ""}
              style={{ bottom: `${position(tick)}%` }}
            />
          ))}
        </div>
        <div className="chart-columns">
          {series.map((point) => {
            const value = point[metric];
            const marked = highlighted.includes(point.financialYear);
            const negative = value !== null && value < 0;
            return (
              <button
                type="button"
                key={point.financialYear}
                className={[
                  "chart-column",
                  marked ? "is-marked" : "",
                  selected === point.financialYear ? "is-selected" : "",
                  value === null ? "is-missing" : "",
                ].join(" ")}
                aria-pressed={selected === point.financialYear}
                aria-label={`${fyLabel(point.financialYear)}: ${describe(point, metric)}${marked ? ", highlighted" : ""}`}
                title={`${fyLabel(point.financialYear)}: ${describe(point, metric)}`}
                onClick={() => onSelect(point.financialYear)}
              >
                <span className="chart-plot">
                  {value === null ? (
                    <span className="chart-gap"><em>No filing</em></span>
                  ) : (
                    <>
                      <span
                        className={`chart-bar ${negative ? "is-negative" : ""}`}
                        style={{
                          bottom: `${negative ? position(value) : zero}%`,
                          height: `${(Math.abs(value) / range) * 100}%`,
                        }}
                      />
                      {marked && (
                        <span
                          className="chart-value"
                          style={{ bottom: `${negative ? zero : position(value)}%` }}
                        >
                          {metric === "margin" ? formatPercent(value) : formatMoney(value)}
                        </span>
                      )}
                    </>
                  )}
                </span>
                <span className="chart-year">{point.financialYear.slice(2).replace("-", "–")}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
