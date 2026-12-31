import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  parseCompanyDataset,
  processCompanyDataset,
} from "../src/data/filings.ts";

const jsonText = await readFile(
  new URL("../public/filings.json", import.meta.url),
  "utf8",
);
const sourceData = JSON.parse(jsonText);
const story = processCompanyDataset(parseCompanyDataset(sourceData));

test("rawFilings preserves all 19 original records unchanged", () => {
  assert.equal(story.rawFilings.length, 19);
  assert.deepEqual(story.rawFilings, sourceData.filings);
  assert.deepEqual(story.dataset.filings, sourceData.filings);
});

test("reports 19 records, 18 distinct IDs, and duplicate S1081 indices", () => {
  assert.equal(story.rawFilings.length, 19);
  assert.equal(new Set(story.rawFilings.map((filing) => filing.id)).size, 18);
  assert.deepEqual(
    story.duplicateGroups.map((group) => ({
      id: group.id,
      sourceIndexes: group.records.map((record) => record.sourceIndex),
    })),
    [{ id: "S1081", sourceIndexes: [6, 7] }],
  );
});

test("FY 2021-22 selects the revised filing as primary", () => {
  const group = story.accountsByYear.find(
    (candidate) => candidate.financialYear === "2021-22",
  );
  assert.ok(group);
  assert.deepEqual(
    group.filings.map((filing) => ({
      id: filing.raw.id,
      sourceIndex: filing.sourceIndex,
      revenueLakhs: filing.accounts?.revenueLakhs,
      profitLakhs: filing.accounts?.profitLakhs,
      note: filing.raw.note ?? null,
    })),
    [
      {
        id: "S1166",
        sourceIndex: 12,
        revenueLakhs: 402.9,
        profitLakhs: 31.5,
        note: null,
      },
      {
        id: "S1171",
        sourceIndex: 13,
        revenueLakhs: 412.9,
        profitLakhs: 29.8,
        note: "Revised",
      },
    ],
  );
  assert.equal(group.primary.raw.id, "S1171");
  assert.equal(group.primary.sourceIndex, 13);
  assert.equal(group.isRevised, true);
});

test("normalizes every available financial year to lakhs", () => {
  const expected = [
    ["2016-17", "S1014", 18.4, -3.1],
    ["2017-18", "S1042", 96.4, 4.1],
    ["2018-19", "S1081", 214.7, 18.2],
    ["2019-20", "S1129", 198.3, -22.6],
    ["2021-22", "S1171", 412.9, 29.8],
    ["2022-23", "S1204", 638, 54],
    ["2023-24", "S1239", 8.91, 0.77],
    ["2024-25", "S1266", 1124.6, 102.3],
  ];
  assert.equal(story.accountsByYear.length, expected.length);
  expected.forEach(([financialYear, primaryId, revenue, profit], index) => {
    const group = story.accountsByYear[index];
    assert.equal(group.financialYear, financialYear);
    assert.equal(group.primary.raw.id, primaryId);
    assert.ok(
      Math.abs((group.primary.accounts?.revenueLakhs ?? NaN) - revenue) <
        1e-9,
    );
    assert.ok(
      Math.abs((group.primary.accounts?.profitLakhs ?? NaN) - profit) <
        1e-9,
    );
  });
});

test("detects FY 2020-21 missing and latest accounts as FY 2024-25", () => {
  assert.ok(story.missingFinancialYears.includes("2020-21"));
  assert.equal(story.latestAccounts?.raw.financial_year, "2024-25");
  assert.equal(story.latestAccounts?.raw.id, "S1266");
});

test("chronologically orders repayment before registration", () => {
  const loanTimeline = story.timeline.filter(
    (event) =>
      event.filing.raw.form === "Loan repaid" ||
      event.filing.raw.form === "Loan registered",
  );
  assert.deepEqual(
    loanTimeline.map((event) => ({
      sourceIndex: event.filing.sourceIndex,
      form: event.filing.raw.form,
      dateISO: event.dateISO,
    })),
    [
      {
        sourceIndex: 14,
        form: "Loan repaid",
        dateISO: "2019-06-30",
      },
      {
        sourceIndex: 8,
        form: "Loan registered",
        dateISO: "2020-01-20",
      },
    ],
  );
});

test("timeline preserves both duplicate S1081 records", () => {
  const duplicateTimeline = story.timeline.filter(
    (event) => event.filing.raw.id === "S1081",
  );
  assert.deepEqual(
    duplicateTimeline.map((event) => ({
      sourceIndex: event.filing.sourceIndex,
      key: event.filing.key,
      dateISO: event.dateISO,
    })),
    [
      {
        sourceIndex: 6,
        key: "S1081-6",
        dateISO: "2019-10-29",
      },
      {
        sourceIndex: 7,
        key: "S1081-7",
        dateISO: "2019-10-29",
      },
    ],
  );
});

test("preserves original units for the unusual revenue years", () => {
  const sourceUnits = ["2022-23", "2023-24", "2024-25"].map(
    (financialYear) =>
      story.accountsByYear.find(
        (group) => group.financialYear === financialYear,
      )?.primary.accounts?.sourceUnit,
  );
  assert.deepEqual(sourceUnits, ["crores", "lakhs", "lakhs"]);
  const fy202324 = story.accountsByYear.find(
    (group) => group.financialYear === "2023-24",
  );
  assert.equal(fy202324?.primary.accounts?.sourceRevenue, 8.91);
  assert.equal(fy202324?.primary.accounts?.revenueLakhs, 8.91);
});

test("reports no invalid dates and no Accounts records that cannot normalize", () => {
  assert.deepEqual(
    story.filings
      .filter((filing) => filing.filedISO === null)
      .map((filing) => filing.sourceIndex),
    [],
  );
  assert.deepEqual(
    story.filings
      .filter(
        (filing) =>
          filing.raw.form === "Accounts" && filing.accounts === null,
      )
      .map((filing) => filing.sourceIndex),
    [],
  );
  assert.equal(
    story.filings.filter((filing) => filing.raw.form === "Accounts").length,
    10,
  );
});
