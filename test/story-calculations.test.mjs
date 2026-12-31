import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { parseCompanyDataset, processCompanyDataset } from "../src/data/filings.ts";
import {
  buildJourney,
  buildSeries,
  findLoanPair,
  findRevisions,
  findSharpestFall,
  formatMoney,
  profitMargin,
} from "../src/data/story.ts";

const source = JSON.parse(
  await readFile(new URL("../public/filings.json", import.meta.url), "utf8"),
);
const story = processCompanyDataset(parseCompanyDataset(source));
const series = buildSeries(story);
const year = (fy) => series.find((point) => point.financialYear === fy);
const close = (a, b, tolerance = 0.05) =>
  assert.ok(Math.abs(a - b) < tolerance, `${a} is not close to ${b}`);

test("money is shown in lakh or crore without changing the value", () => {
  assert.equal(formatMoney(8.91), "₹8.91 lakh");
  assert.equal(formatMoney(638), "₹6.38 crore");
  assert.equal(formatMoney(1124.6), "₹11.246 crore");
  assert.equal(formatMoney(18.4), "₹18.4 lakh");
  assert.equal(formatMoney(-22.6), "−₹22.6 lakh");
});

test("a missing year stays null, never zero", () => {
  const missing = year("2020-21");
  assert.equal(missing.revenue, null);
  assert.equal(missing.profit, null);
  assert.equal(missing.margin, null);
  assert.equal(series.length, 9);
});

test("losses stay negative and margins are derived", () => {
  assert.equal(year("2016-17").profit, -3.1);
  close(year("2016-17").margin, -16.8);
  close(year("2019-20").margin, -11.4);
  close(year("2023-24").margin, 8.64);
  assert.equal(profitMargin(0, 5), null);
});

test("sharpest fall is FY 2023-24 and skips the gap", () => {
  const fall = findSharpestFall(series);
  assert.equal(fall.before.financialYear, "2022-23");
  assert.equal(fall.unusual.financialYear, "2023-24");
  assert.equal(fall.unusual.revenue, 8.91);
  assert.equal(fall.after.financialYear, "2024-25");
  close(fall.revenueChange, -98.6);
  close(fall.profitChange, -98.6);
});

test("revision differences are revised minus original", () => {
  const [revision] = findRevisions(story);
  assert.equal(revision.original.raw.id, "S1166");
  assert.equal(revision.revised.raw.id, "S1171");
  close(revision.revenueDelta, 10, 1e-9);
  close(revision.profitDelta, -1.7, 1e-9);
});

test("loan filings are flagged as out of order", () => {
  assert.equal(findLoanPair(story).outOfOrder, true);
});

test("the journey keeps every original record exactly once", () => {
  const keys = buildJourney(story).flatMap((entry) =>
    entry.type === "event" ? entry.filings.map((f) => f.key) : [],
  );
  assert.equal(keys.length, 19);
  assert.equal(new Set(keys).size, 19);
});

test("the journey groups repeats and marks the missing year in place", () => {
  const journey = buildJourney(story);
  const event = (key) => journey.find((entry) => entry.key === key);
  assert.equal(event("accounts-2018-19").filings.length, 2);
  assert.equal(event("accounts-2021-22").filings.length, 2);
  assert.equal(event("accounts-2021-22").lead.raw.id, "S1171");
  const order = journey.map((entry) => entry.key);
  assert.ok(order.indexOf("accounts-2019-20") < order.indexOf("gap-2020-21"));
  assert.ok(order.indexOf("gap-2020-21") < order.indexOf("accounts-2021-22"));
});
