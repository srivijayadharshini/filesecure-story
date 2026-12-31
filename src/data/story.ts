/**
 * Story-level calculations. Pure functions only: every figure shown in the
 * interface is derived here (or in filings.ts) from the supplied records.
 */
import {
  toLakhs,
  type CompanyStoryData,
  type FinancialYearAccounts,
  type ProcessedFiling,
} from "./filings.ts";

const numberFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const croreFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

/** Amounts of 100 lakh or more are shown in crore. Negative values keep their sign. */
export function formatMoney(lakhs: number): string {
  const sign = lakhs < 0 ? "−" : "";
  const size = Math.abs(lakhs);
  return size >= 100
    ? `${sign}₹${croreFormat.format(size / 100)} crore`
    : `${sign}₹${numberFormat.format(size)} lakh`;
}

export function formatRupees(rupees: number): string {
  return formatMoney(toLakhs(rupees, "rupees"));
}

export function formatPercent(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded < 0 ? "−" : ""}${Math.abs(rounded).toFixed(1)}%`;
}

export function formatDate(iso: string | null): string {
  if (!iso) return "Date not readable";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}

export function fyLabel(financialYear: string): string {
  return `FY ${financialYear.replace("-", "–")}`;
}

/** Profit as a percentage of revenue; null when it cannot be calculated. */
export function profitMargin(revenue: number, profit: number): number | null {
  return revenue > 0 ? (profit / revenue) * 100 : null;
}

export function percentChange(from: number, to: number): number | null {
  return from > 0 ? ((to - from) / from) * 100 : null;
}

export interface YearPoint {
  readonly financialYear: string;
  /** null when no Accounts filing is present. Never treated as zero. */
  readonly revenue: number | null;
  readonly profit: number | null;
  readonly margin: number | null;
  readonly filing: ProcessedFiling | null;
  readonly isRevised: boolean;
}

export function buildSeries(story: CompanyStoryData): YearPoint[] {
  const groups = story.accountsByYear;
  if (groups.length === 0) return [];
  const first = groups[0].yearStart;
  const last = groups[groups.length - 1].yearStart;

  return Array.from({ length: last - first + 1 }, (_, offset) => {
    const yearStart = first + offset;
    const group = groups.find((candidate) => candidate.yearStart === yearStart);
    const accounts = group?.primary.accounts ?? null;
    return {
      financialYear:
        group?.financialYear ??
        `${yearStart}-${String(yearStart + 1).slice(-2)}`,
      revenue: accounts?.revenueLakhs ?? null,
      profit: accounts?.profitLakhs ?? null,
      margin: accounts
        ? profitMargin(accounts.revenueLakhs, accounts.profitLakhs)
        : null,
      filing: group?.primary ?? null,
      isRevised: group?.isRevised ?? false,
    };
  });
}

export interface SharpestFall {
  readonly before: YearPoint & { revenue: number; profit: number };
  readonly unusual: YearPoint & { revenue: number; profit: number };
  readonly after: (YearPoint & { revenue: number; profit: number }) | null;
  readonly revenueChange: number;
  readonly profitChange: number | null;
}

function hasFigures(
  point: YearPoint | undefined,
): point is YearPoint & { revenue: number; profit: number } {
  return point !== undefined && point.revenue !== null && point.profit !== null;
}

/**
 * The largest proportional revenue fall between two consecutive financial
 * years. Years separated by a missing filing are not compared.
 */
export function findSharpestFall(
  series: readonly YearPoint[],
): SharpestFall | null {
  let result: SharpestFall | null = null;
  for (let index = 1; index < series.length; index += 1) {
    const before = series[index - 1];
    const unusual = series[index];
    if (!hasFigures(before) || !hasFigures(unusual)) continue;
    const change = percentChange(before.revenue, unusual.revenue);
    if (change === null || change >= 0) continue;
    if (result && change >= result.revenueChange) continue;
    const after = series[index + 1];
    result = {
      before,
      unusual,
      after: hasFigures(after) ? after : null,
      revenueChange: change,
      profitChange: percentChange(before.profit, unusual.profit),
    };
  }
  return result;
}

export interface RevisionComparison {
  readonly financialYear: string;
  readonly original: ProcessedFiling;
  readonly revised: ProcessedFiling;
  readonly revenueDelta: number;
  readonly profitDelta: number;
}

export function findRevisions(story: CompanyStoryData): RevisionComparison[] {
  return story.accountsByYear.flatMap((group) => {
    const revised = group.primary;
    const original = group.filings.find((f) => f.key !== revised.key);
    if (!group.isRevised || !original?.accounts || !revised.accounts) return [];
    return [
      {
        financialYear: group.financialYear,
        original,
        revised,
        revenueDelta:
          revised.accounts.revenueLakhs - original.accounts.revenueLakhs,
        profitDelta:
          revised.accounts.profitLakhs - original.accounts.profitLakhs,
      },
    ];
  });
}

export function findLoanPair(story: CompanyStoryData) {
  const registration = story.filings.find(
    (f) => f.raw.form === "Loan registered",
  );
  const repayment = story.filings.find(
    (f) =>
      f.raw.form === "Loan repaid" && f.raw.lender === registration?.raw.lender,
  );
  if (!registration?.filedISO || !repayment?.filedISO) return null;
  return {
    registration,
    repayment,
    outOfOrder: repayment.filedISO < registration.filedISO,
  };
}

export type JourneyEntry =
  | {
      readonly type: "event";
      readonly key: string;
      readonly filings: readonly ProcessedFiling[];
      readonly lead: ProcessedFiling;
      readonly title: string;
      readonly figure: string | null;
      readonly confirms: string;
      readonly warning: string | null;
      readonly major: boolean;
      /** Shown in the short "key milestones" view. */
      readonly key_milestone: boolean;
      readonly financialYear: string | null;
    }
  | {
      readonly type: "gap";
      readonly key: string;
      readonly financialYear: string;
    };

function numberField(filing: ProcessedFiling, name: string): number | null {
  const value = filing.raw[name];
  return typeof value === "number" ? value : null;
}

function textField(filing: ProcessedFiling, name: string): string | null {
  const value = filing.raw[name];
  return typeof value === "string" ? value : null;
}

/** Records that belong to one visual event. The originals are all retained. */
function eventGroupKey(filing: ProcessedFiling): string {
  const { form, financial_year, id } = filing.raw;
  // Same-year accounts (original, revised, repeated) form one event.
  if (form === "Accounts" && financial_year) return `accounts-${financial_year}`;
  return `id-${id}-${form}`;
}

function describeEvent(
  lead: ProcessedFiling,
  filings: readonly ProcessedFiling[],
  group: FinancialYearAccounts | undefined,
  outOfOrderKeys: ReadonlySet<string>,
) {
  const form = lead.raw.form;
  const name = textField(lead, "name") ?? "A director";
  const amount = numberField(lead, "amount_inr");
  const lender = textField(lead, "lender") ?? "lender not supplied";
  let title = form;
  let figure: string | null = null;
  let confirms = "A filing of this type was made on this date.";
  const warnings: string[] = [];

  if (form === "Incorporation") {
    const capital = numberField(lead, "capital_inr");
    title = "Company incorporated";
    figure = capital === null ? null : `${formatRupees(capital)} capital`;
    const directors = lead.raw.directors;
    confirms = Array.isArray(directors)
      ? `Directors named at incorporation: ${directors.join(" and ")}.`
      : "The company's incorporation is recorded.";
  } else if (form === "Accounts" && group?.primary.accounts) {
    const { revenueLakhs, profitLakhs } = group.primary.accounts;
    title = `Accounts for ${fyLabel(group.financialYear)}`;
    figure = `${formatMoney(revenueLakhs)} revenue · ${formatMoney(Math.abs(profitLakhs))} ${profitLakhs < 0 ? "loss" : "profit"}`;
    confirms = `These are the reported figures for ${fyLabel(group.financialYear)}. The filing date is later than the period it describes.`;
    if (group.isRevised) {
      warnings.push("Figures were revised; the revised filing is used.");
    }
  } else if (form === "Share allotment") {
    const shares = numberField(lead, "shares");
    const raised = numberField(lead, "raised_inr");
    title = "Shares allotted";
    figure = raised === null ? null : `${formatRupees(raised)} raised`;
    confirms =
      shares === null
        ? "A share allotment is recorded."
        : `${formatNumber(shares)} shares were allotted. This does not show who owns them today.`;
  } else if (form === "Annual return") {
    const holders = numberField(lead, "shareholders");
    title = "Annual return";
    figure = holders === null ? null : `${formatNumber(holders)} shareholders`;
    confirms = `Shareholder count reported for ${fyLabel(lead.raw.financial_year ?? "unknown")}.`;
  } else if (form === "Director joined" || form === "Director left") {
    title = `${name} ${form === "Director joined" ? "joined" : "left"} as director`;
    confirms = "A change to the board is recorded. No reason is given.";
  } else if (form === "Loan registered" || form === "Loan repaid") {
    title = form === "Loan repaid" ? "Loan repayment filed" : "Loan registered";
    figure = amount === null ? null : `${formatRupees(amount)} · ${lender}`;
    confirms = "The filing does not say what the loan was used for.";
    if (outOfOrderKeys.has(lead.key)) {
      warnings.push(
        "The repayment is dated before the registration. The records do not explain why.",
      );
    }
  }

  const ids = new Set(filings.map((f) => f.raw.id));
  if (ids.size < filings.length) {
    warnings.push(
      `Filing ID ${lead.raw.id} appears ${filings.length} times. All originals are kept.`,
    );
  }

  return { title, figure, confirms, warning: warnings.join(" ") || null };
}

export function buildJourney(story: CompanyStoryData): JourneyEntry[] {
  const grouped = new Map<string, ProcessedFiling[]>();
  for (const { filing } of story.timeline) {
    const key = eventGroupKey(filing);
    const existing = grouped.get(key);
    if (existing) existing.push(filing);
    else grouped.set(key, [filing]);
  }

  const loan = findLoanPair(story);
  const outOfOrder = new Set(
    loan?.outOfOrder ? [loan.registration.key, loan.repayment.key] : [],
  );
  const fall = findSharpestFall(buildSeries(story));
  const latestYear = story.accountsByYear.at(-1)?.financialYear;

  const entries: JourneyEntry[] = [];
  for (const [key, filings] of grouped) {
    const year = filings[0].raw.financial_year;
    const group =
      filings[0].raw.form === "Accounts"
        ? story.accountsByYear.find((g) => g.financialYear === year)
        : undefined;
    const lead = group?.primary ?? filings[0];
    const form = lead.raw.form;

    // Mark a missing accounts year just before the next year's accounts.
    if (group) {
      for (const missing of story.missingFinancialYears) {
        if (Number(missing.slice(0, 4)) === group.yearStart - 1) {
          entries.push({
            type: "gap",
            key: `gap-${missing}`,
            financialYear: missing,
          });
        }
      }
    }

    entries.push({
      type: "event",
      key,
      filings,
      lead,
      ...describeEvent(lead, filings, group, outOfOrder),
      major:
        form === "Incorporation" ||
        form === "Share allotment" ||
        (group !== undefined &&
          (group.financialYear === fall?.unusual.financialYear ||
            group.financialYear === latestYear)),
      key_milestone: form !== "Annual return",
      financialYear: group?.financialYear ?? null,
    });
  }
  return entries;
}
