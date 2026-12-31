export type FinancialUnit = "rupees" | "lakhs" | "crores";

export interface RawFiling {
  readonly id: string;
  readonly form: string;
  readonly filed: string;
  readonly financial_year: string | null;
  readonly [key: string]: unknown;
}

export interface CompanyDataset {
  readonly note: string;
  readonly company: string;
  readonly filings: readonly RawFiling[];
}

export interface NormalizedAccounts {
  readonly sourceUnit: FinancialUnit;
  readonly sourceRevenue: number;
  readonly sourceProfit: number;
  readonly revenueLakhs: number;
  readonly profitLakhs: number;
}

export interface ProcessedFiling {
  readonly key: string;
  readonly sourceIndex: number;
  readonly raw: RawFiling;
  readonly filedISO: string | null;
  readonly accounts: NormalizedAccounts | null;
}

export interface StoryFiling {
  readonly key: string;
  readonly records: readonly ProcessedFiling[];
  readonly representative: ProcessedFiling;
}

export interface FinancialYearAccounts {
  readonly financialYear: string;
  readonly yearStart: number;
  readonly filings: readonly ProcessedFiling[];
  readonly primary: ProcessedFiling;
  readonly isRevised: boolean;
  readonly unitChangedFromPrevious: boolean;
}

export type DataObservationKind = "pattern" | "missing";

export interface DataObservation {
  readonly kind: DataObservationKind;
  readonly title: string;
  readonly detail: string;
  readonly filingKeys: readonly string[];
}

export interface CompanyInfo {
  readonly name: string;
  readonly note: string;
}

export interface TimelineEvent {
  readonly dateISO: string | null;
  readonly filing: ProcessedFiling;
}

export interface DuplicateFilingGroup {
  readonly id: string;
  readonly records: readonly ProcessedFiling[];
}

export type DataQualityFindingKind =
  | "duplicate"
  | "revision"
  | "unusual-change"
  | "date-inconsistency"
  | "missing-record";

export interface DataQualityFinding {
  readonly kind: DataQualityFindingKind;
  readonly title: string;
  readonly detail: string;
  readonly filingKeys: readonly string[];
  readonly sourceIndexes: readonly number[];
}

export interface CompanyStoryData {
  readonly company: CompanyInfo;
  readonly rawFilings: readonly RawFiling[];
  readonly filings: readonly ProcessedFiling[];
  readonly timeline: readonly TimelineEvent[];
  readonly duplicateGroups: readonly DuplicateFilingGroup[];
  readonly missingFinancialYears: readonly string[];
  readonly dataQualityFindings: readonly DataQualityFinding[];
  readonly dataset: CompanyDataset;
  readonly records: readonly ProcessedFiling[];
  readonly storyFilings: readonly StoryFiling[];
  readonly accountsByYear: readonly FinancialYearAccounts[];
  readonly observations: readonly DataObservation[];
  readonly missingAccountYears: readonly string[];
  readonly latestAccounts: ProcessedFiling | null;
}

const UNIT_TO_LAKHS: Readonly<Record<FinancialUnit, number>> = {
  rupees: 1 / 100_000,
  lakhs: 1,
  crores: 100,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRawFiling(value: unknown): value is RawFiling {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.form === "string" &&
    typeof value.filed === "string" &&
    (typeof value.financial_year === "string" ||
      value.financial_year === null)
  );
}

function isCompanyDataset(value: unknown): value is CompanyDataset {
  return (
    isRecord(value) &&
    typeof value.note === "string" &&
    typeof value.company === "string" &&
    Array.isArray(value.filings) &&
    value.filings.every(isRawFiling)
  );
}

export function parseCompanyDataset(value: unknown): CompanyDataset {
  if (!isCompanyDataset(value)) {
    throw new Error("The company filings file has an unsupported data shape.");
  }

  return value;
}

export function parseFilingDate(value: string): string | null {
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const slashMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  const year = isoMatch?.[1] ?? slashMatch?.[3];
  const month = isoMatch?.[2] ?? slashMatch?.[2];
  const day = isoMatch?.[3] ?? slashMatch?.[1];

  if (!year || !month || !day) {
    return null;
  }

  const yearNumber = Number(year);
  const monthNumber = Number(month);
  const dayNumber = Number(day);
  const date = new Date(Date.UTC(yearNumber, monthNumber - 1, dayNumber));

  if (
    date.getUTCFullYear() !== yearNumber ||
    date.getUTCMonth() !== monthNumber - 1 ||
    date.getUTCDate() !== dayNumber
  ) {
    return null;
  }

  return `${year}-${month}-${day}`;
}

export function toLakhs(amount: number, unit: FinancialUnit): number {
  if (!Number.isFinite(amount)) {
    throw new RangeError("Financial amounts must be finite numbers.");
  }

  return amount * UNIT_TO_LAKHS[unit];
}

export function formatLakhs(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCroresFromLakhs(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 3,
  }).format(value / 100);
}

function isFinancialUnit(value: unknown): value is FinancialUnit {
  return value === "rupees" || value === "lakhs" || value === "crores";
}

function getNormalizedAccounts(raw: RawFiling): NormalizedAccounts | null {
  if (raw.form !== "Accounts") {
    return null;
  }

  const unit = raw.unit;
  const revenue = raw.revenue;
  const profit = raw.profit;

  if (
    !isFinancialUnit(unit) ||
    typeof revenue !== "number" ||
    !Number.isFinite(revenue) ||
    typeof profit !== "number" ||
    !Number.isFinite(profit)
  ) {
    return null;
  }

  return {
    sourceUnit: unit,
    sourceRevenue: revenue,
    sourceProfit: profit,
    revenueLakhs: toLakhs(revenue, unit),
    profitLakhs: toLakhs(profit, unit),
  };
}

function getFingerprint(filing: ProcessedFiling): string | null {
  if (!filing.filedISO) {
    return null;
  }

  const canonicalEntries = Object.keys(filing.raw)
    .sort()
    .map((key) => [
      key,
      key === "filed" ? filing.filedISO : filing.raw[key],
    ]);

  return JSON.stringify(canonicalEntries);
}

function groupEquivalentFilings(
  filings: readonly ProcessedFiling[],
): StoryFiling[] {
  const groups = new Map<string, ProcessedFiling[]>();

  for (const filing of filings) {
    const fingerprint = getFingerprint(filing);
    const key = fingerprint ?? `source-${filing.sourceIndex}`;
    const group = groups.get(key);

    if (group) {
      group.push(filing);
    } else {
      groups.set(key, [filing]);
    }
  }

  return [...groups.values()].map((records) => ({
    key: records[0].key,
    records,
    representative: records[0],
  }));
}

function parseFinancialYear(value: string | null): number | null {
  if (!value) {
    return null;
  }

  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }

  return Number(match[1]);
}

function isRevised(filing: ProcessedFiling): boolean {
  return (
    typeof filing.raw.note === "string" &&
    filing.raw.note.toLowerCase().includes("revised")
  );
}

function compareFilingsChronologically(
  first: ProcessedFiling,
  second: ProcessedFiling,
): number {
  if (first.filedISO && second.filedISO) {
    return (
      first.filedISO.localeCompare(second.filedISO) ||
      first.sourceIndex - second.sourceIndex
    );
  }

  if (first.filedISO) {
    return -1;
  }

  if (second.filedISO) {
    return 1;
  }

  return first.sourceIndex - second.sourceIndex;
}

function makeAccountsByYear(
  records: readonly ProcessedFiling[],
): FinancialYearAccounts[] {
  const groups = new Map<string, ProcessedFiling[]>();

  for (const record of records) {
    const year = record.raw.financial_year;
    if (record.accounts && year) {
      const group = groups.get(year);
      if (group) {
        group.push(record);
      } else {
        groups.set(year, [record]);
      }
    }
  }

  const sortedGroups = [...groups.entries()]
    .map(([financialYear, filings]) => ({
      financialYear,
      yearStart: parseFinancialYear(financialYear),
      filings: filings.sort(compareFilingsChronologically),
    }))
    .filter(
      (
        group,
      ): group is {
        financialYear: string;
        yearStart: number;
        filings: ProcessedFiling[];
      } => group.yearStart !== null,
    )
    .sort((first, second) => first.yearStart - second.yearStart);

  return sortedGroups.map((group, index) => {
    const primary =
      [...group.filings].sort(
        (first, second) =>
          Number(isRevised(second)) - Number(isRevised(first)) ||
          compareFilingsChronologically(second, first),
      )[0];
    const previous = sortedGroups[index - 1]?.filings[0];

    return {
      financialYear: group.financialYear,
      yearStart: group.yearStart,
      filings: group.filings,
      primary,
      isRevised: isRevised(primary),
      unitChangedFromPrevious:
        previous !== undefined &&
        previous.accounts?.sourceUnit !== primary.accounts?.sourceUnit,
    };
  });
}

function makeTimeline(
  records: readonly ProcessedFiling[],
): TimelineEvent[] {
  return [...records]
    .sort(compareFilingsChronologically)
    .map((filing) => ({
      dateISO: filing.filedISO,
      filing,
    }));
}

function makeDuplicateGroups(
  records: readonly ProcessedFiling[],
): DuplicateFilingGroup[] {
  const groups = new Map<string, ProcessedFiling[]>();

  for (const record of records) {
    const group = groups.get(record.raw.id);
    if (group) {
      group.push(record);
    } else {
      groups.set(record.raw.id, [record]);
    }
  }

  return [...groups.entries()]
    .filter(([, filings]) => filings.length > 1)
    .map(([id, filings]) => ({
      id,
      records: filings,
    }));
}

function makeDataQualityFindings(
  records: readonly ProcessedFiling[],
  duplicateGroups: readonly DuplicateFilingGroup[],
  accountsByYear: readonly FinancialYearAccounts[],
  missingAccountYears: readonly string[],
): DataQualityFinding[] {
  const findings: DataQualityFinding[] = [];
  const indexesFor = (filings: readonly ProcessedFiling[]) =>
    filings.map((filing) => filing.sourceIndex);

  for (const group of duplicateGroups) {
    findings.push({
      kind: "duplicate",
      title: `Duplicate filing ID ${group.id}`,
      detail:
        "The supplied dataset contains multiple records with this filing ID. Every original record remains available through the grouped processed filings.",
      filingKeys: group.records.map((record) => record.key),
      sourceIndexes: indexesFor(group.records),
    });

    const parsedDates = new Set(
      group.records.map((record) => record.filedISO),
    );
    const sourceDates = new Set(
      group.records.map((record) => record.raw.filed),
    );
    if (parsedDates.size === 1 && sourceDates.size > 1) {
      findings.push({
        kind: "date-inconsistency",
        title: `Duplicate filing ID ${group.id} uses inconsistent date formats`,
        detail:
          "Records with the same filing ID contain different source date strings that parse to the same calendar date.",
        filingKeys: group.records.map((record) => record.key),
        sourceIndexes: indexesFor(group.records),
      });
    }
  }

  for (const group of accountsByYear) {
    if (group.isRevised) {
      findings.push({
        kind: "revision",
        title: `${group.financialYear} has a revised accounts filing`,
        detail:
          "The revised filing is the primary accounts version for this financial year. Earlier filings remain available for comparison.",
        filingKeys: group.filings.map((filing) => filing.key),
        sourceIndexes: indexesFor(group.filings),
      });
    }

    if (group.unitChangedFromPrevious) {
      const previousIndex = accountsByYear.indexOf(group) - 1;
      const previousYear = accountsByYear[previousIndex];
      const related = [
        ...(previousYear?.filings ?? []),
        ...group.filings,
      ];
      findings.push({
        kind: "unusual-change",
        title: `Reported units change in ${group.financialYear}`,
        detail:
          "The primary accounts filing uses a different financial unit from the previous available year. The source units and original figures remain available for traceability.",
        filingKeys: related.map((filing) => filing.key),
        sourceIndexes: indexesFor(related),
      });
    }

    const signChangeIndex = accountsByYear.indexOf(group) - 1;
    const previousSignYear = accountsByYear[signChangeIndex];
    const previous = previousSignYear?.primary.accounts;
    const current = group.primary.accounts;
    if (
      previous &&
      current &&
      ((previous.revenueLakhs < 0 && current.revenueLakhs >= 0) ||
        (previous.revenueLakhs >= 0 && current.revenueLakhs < 0) ||
        (previous.profitLakhs < 0 && current.profitLakhs >= 0) ||
        (previous.profitLakhs >= 0 && current.profitLakhs < 0))
    ) {
      findings.push({
        kind: "unusual-change",
        title: `Financial values change sign in ${group.financialYear}`,
        detail:
          "Revenue or profit changes from negative to non-negative, or vice versa, between consecutive available accounts years.",
        filingKeys: [
          ...(previousSignYear?.primary
            ? [previousSignYear.primary.key]
            : []),
          group.primary.key,
        ],
        sourceIndexes: [
          ...(previousSignYear?.primary
            ? [previousSignYear.primary.sourceIndex]
            : []),
          group.primary.sourceIndex,
        ],
      });
    }
  }

  for (const record of records) {
    if (record.filedISO === null) {
      findings.push({
        kind: "date-inconsistency",
        title: `Unparseable filing date for ${record.raw.id}`,
        detail:
          "The supplied filing date could not be parsed into a valid calendar date. The original date string remains available in the source record.",
        filingKeys: [record.key],
        sourceIndexes: [record.sourceIndex],
      });
    }
  }

  const loanRegistrations = records.filter(
    (record) => record.raw.form === "Loan registered" && record.filedISO,
  );
  const loanRepayments = records.filter(
    (record) => record.raw.form === "Loan repaid" && record.filedISO,
  );
  for (const repayment of loanRepayments) {
    const matchingRegistration = loanRegistrations.find(
      (registration) =>
        registration.raw.lender === repayment.raw.lender &&
        registration.filedISO &&
        repayment.filedISO &&
        registration.filedISO > repayment.filedISO,
    );
    if (matchingRegistration) {
      findings.push({
        kind: "date-inconsistency",
        title: "Loan filing dates appear out of sequence",
        detail:
          "A repayment is dated before a registration for the same lender. The supplied records do not explain this ordering.",
        filingKeys: [repayment.key, matchingRegistration.key],
        sourceIndexes: [
          repayment.sourceIndex,
          matchingRegistration.sourceIndex,
        ],
      });
    }
  }

  if (missingAccountYears.length > 0) {
    findings.push({
      kind: "missing-record",
      title: "No accounts filing appears for some financial years",
      detail: `No Accounts record is present in this dataset for ${missingAccountYears.join(", ")}.`,
      filingKeys: [],
      sourceIndexes: [],
    });
  }

  const accountsWithoutUsableFigures = records.filter(
    (record) =>
      record.raw.form === "Accounts" &&
      (!record.accounts || !record.raw.financial_year),
  );
  if (accountsWithoutUsableFigures.length > 0) {
    findings.push({
      kind: "missing-record",
      title: "Some accounts records lack usable comparison fields",
      detail:
        "An accounts record is missing a supported unit, numeric revenue or profit, or a financial year.",
      filingKeys: accountsWithoutUsableFigures.map((record) => record.key),
      sourceIndexes: indexesFor(accountsWithoutUsableFigures),
    });
  }

  return findings;
}

function makeObservations(
  records: readonly ProcessedFiling[],
  storyFilings: readonly StoryFiling[],
  accountsByYear: readonly FinancialYearAccounts[],
  missingAccountYears: readonly string[],
): DataObservation[] {
  const observations: DataObservation[] = [];

  for (const storyFiling of storyFilings) {
    if (storyFiling.records.length > 1) {
      observations.push({
        kind: "pattern",
        title: `Duplicate filing record ${storyFiling.representative.raw.id}`,
        detail:
          "The source contains multiple records with the same filing details and an equivalent filing date. They are grouped in the story but remain available individually as source evidence.",
        filingKeys: storyFiling.records.map((record) => record.key),
      });
    }
  }

  for (const group of accountsByYear) {
    if (group.isRevised) {
      observations.push({
        kind: "pattern",
        title: `${group.financialYear} includes a revised accounts filing`,
        detail:
          "The revised filing is used as the default figure for the story. The earlier filing remains available for comparison.",
        filingKeys: group.filings.map((filing) => filing.key),
      });
    }

    if (group.unitChangedFromPrevious) {
      const previousYear = accountsByYear.find(
        (candidate) => candidate.yearStart === group.yearStart - 1,
      );
      observations.push({
        kind: "pattern",
        title: `Reported units change between ${previousYear?.financialYear ?? "the previous available year"} and ${group.financialYear}`,
        detail:
          "The source uses different units for these accounts. Values are normalized to lakhs for comparisons; the original values and units remain available in the filing evidence.",
        filingKeys: [
          ...(previousYear?.filings.map((filing) => filing.key) ?? []),
          ...group.filings.map((filing) => filing.key),
        ],
      });
    }
  }

  const loanRegistrations = records.filter(
    (record) => record.raw.form === "Loan registered" && record.filedISO,
  );
  const loanRepayments = records.filter(
    (record) => record.raw.form === "Loan repaid" && record.filedISO,
  );

  for (const repayment of loanRepayments) {
    const matchingRegistration = loanRegistrations.find(
      (registration) =>
        registration.raw.lender === repayment.raw.lender &&
        registration.filedISO &&
        repayment.filedISO &&
        registration.filedISO > repayment.filedISO,
    );

    if (matchingRegistration) {
      observations.push({
        kind: "pattern",
        title: "Loan filing dates appear out of sequence",
        detail:
          "A repayment record is dated before a registration record for the same lender. The supplied records do not explain this ordering, so no loan sequence is inferred.",
        filingKeys: [repayment.key, matchingRegistration.key],
      });
    }
  }

  if (missingAccountYears.length > 0) {
    observations.push({
      kind: "missing",
      title: "No accounts filing appears for some financial years",
      detail: `No Accounts record is present in this dataset for ${missingAccountYears.join(", ")}. This describes the supplied data only; it does not establish whether other filings exist.`,
      filingKeys: [],
    });
  }

  const accountsWithoutUsableFigures = records.filter(
    (record) =>
      record.raw.form === "Accounts" &&
      (!record.accounts || !record.raw.financial_year),
  );

  if (accountsWithoutUsableFigures.length > 0) {
    observations.push({
      kind: "missing",
      title: "Some accounts records lack usable comparison fields",
      detail:
        "An accounts record is missing a supported financial unit, numeric revenue or profit, or a financial year. Its original source record is still preserved below.",
      filingKeys: accountsWithoutUsableFigures.map((record) => record.key),
    });
  }

  return observations;
}

export function processCompanyDataset(
  dataset: CompanyDataset,
): CompanyStoryData {
  const records = dataset.filings.map((raw, sourceIndex) => ({
    key: `${raw.id}-${sourceIndex}`,
    sourceIndex,
    raw,
    filedISO: parseFilingDate(raw.filed),
    accounts: getNormalizedAccounts(raw),
  }));
  const storyFilings = groupEquivalentFilings(records);
  const accountsByYear = makeAccountsByYear(records);
  const timeline = makeTimeline(records);
  const duplicateGroups = makeDuplicateGroups(records);
  const firstYear = accountsByYear[0]?.yearStart;
  const lastYear = accountsByYear.at(-1)?.yearStart;
  const reportedYears = new Set(accountsByYear.map((group) => group.yearStart));
  const missingAccountYears: string[] = [];

  if (firstYear !== undefined && lastYear !== undefined) {
    for (let year = firstYear; year <= lastYear; year += 1) {
      if (!reportedYears.has(year)) {
        missingAccountYears.push(`${year}-${String(year + 1).slice(-2)}`);
      }
    }
  }

  return {
    company: {
      name: dataset.company,
      note: dataset.note,
    },
    rawFilings: dataset.filings,
    filings: records,
    timeline,
    duplicateGroups,
    missingFinancialYears: missingAccountYears,
    dataQualityFindings: makeDataQualityFindings(
      records,
      duplicateGroups,
      accountsByYear,
      missingAccountYears,
    ),
    dataset,
    records,
    storyFilings,
    accountsByYear,
    observations: makeObservations(
      records,
      storyFilings,
      accountsByYear,
      missingAccountYears,
    ),
    missingAccountYears,
    latestAccounts: accountsByYear.at(-1)?.primary ?? null,
  };
}

export function describeFiling(filing: ProcessedFiling): string {
  const raw = filing.raw;
  const financialYear = raw.financial_year
    ? ` for FY ${raw.financial_year}`
    : "";

  if (filing.accounts) {
    return `${formatLakhs(filing.accounts.revenueLakhs)} lakh revenue and ${formatLakhs(filing.accounts.profitLakhs)} lakh profit (normalized from ${filing.accounts.sourceUnit})${financialYear}`;
  }

  if (raw.form === "Incorporation") {
    return `Company incorporated${typeof raw.capital_inr === "number" ? ` with reported capital of ₹${new Intl.NumberFormat("en-IN").format(raw.capital_inr)}` : ""}`;
  }

  if (raw.form === "Share allotment") {
    return `Share allotment recorded${typeof raw.shares === "number" ? `: ${new Intl.NumberFormat("en-IN").format(raw.shares)} shares` : ""}${typeof raw.raised_inr === "number" ? ` and ₹${new Intl.NumberFormat("en-IN").format(raw.raised_inr)} raised` : ""}`;
  }

  if (raw.form === "Annual return" && typeof raw.shareholders === "number") {
    return `${new Intl.NumberFormat("en-IN").format(raw.shareholders)} shareholders reported${financialYear}`;
  }

  if (
    (raw.form === "Director joined" || raw.form === "Director left") &&
    typeof raw.name === "string"
  ) {
    return `${raw.name} ${raw.form === "Director joined" ? "joined" : "left"} as a director`;
  }

  if (
    (raw.form === "Loan registered" || raw.form === "Loan repaid") &&
    typeof raw.amount_inr === "number"
  ) {
    return `${raw.form === "Loan registered" ? "Loan registered" : "Loan repaid"}: ₹${new Intl.NumberFormat("en-IN").format(raw.amount_inr)}${typeof raw.lender === "string" ? ` with ${raw.lender}` : ""}`;
  }

  return `${raw.form} filed${financialYear}`;
}
