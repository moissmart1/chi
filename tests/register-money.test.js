// Ring up's money fixes from the Dec 3 pilot, rule by rule (pure, no DOM):
// the line under the amount (#143), $ and US$ (#144), "Already rung up"
// (#148). A made-up trip Dec 9 to 20 in Chicago whose Dec 9 is a travel day
// on Eastern time. Every figure is in whole cents.

import test from "node:test";
import assert from "node:assert/strict";
import { convHint, dupOf, dupText, nextCur, kindOf, openCur, curAsk, SIGN, MAX_UNITS } from "../js/views/register.js";
import { shares, expenseShares } from "../js/money.js";
import { dollars, tripMoney } from "../js/format.js";

const TRIP = { name: "Chicago 2037", start: "2037-12-09", end: "2037-12-20", tz: "America/Chicago" };
const DAYS = [{ date: "2037-12-09", tz: "America/New_York" }, { date: "2037-12-10", tz: "" }, { date: "2037-12-20", tz: "" }];
const STATE = { trip: TRIP, days: DAYS, rateToday: 0.72, expenses: [], noRate: [] };
const THREE = ["Mika", "Aron", "Tess"];

// ---- #143 ----

test("#143: the hint says what each figure is: the total in $, then each share in $", () => {
  // US$61.17 at 0.72: 6117 / 0.72 = 8495.8 cents, $84.96; a third each.
  assert.equal(convHint({ units: 6117, cur: "USD", rate: 0.72, split: THREE, mode: "equal" }), "≈ $84.96 · $28.32 each");
});

test("#143: one person (or nobody) in the split: the converted total only", () => {
  assert.equal(convHint({ units: 6117, cur: "USD", rate: 0.72, split: ["Mika"], mode: "equal" }), "≈ $84.96");
  assert.equal(convHint({ units: 6117, cur: "USD", rate: 0.72, split: [], mode: "equal" }), "≈ $84.96");
});

test("#143: a $ entry: the total in US$, each share in $", () => {
  assert.equal(convHint({ units: 6000, cur: "CAD", rate: 0.72, split: THREE, mode: "equal" }), "≈ US$43.20 · $20.00 each");
  assert.equal(convHint({ units: 6000, cur: "CAD", rate: null, split: THREE, mode: "equal" }), "$20.00 each");
});

test("#143: 'each' is rounded as the money page splits the saved line, so it is what the settlement counts", () => {
  for (const [units, cur] of [[6117, "USD"], [7200, "USD"], [8497, "CAD"], [1, "CAD"], [88889, "USD"], [1, "USD"]]) {
    const real = Object.values(expenseShares({ amount: units / 100, currency: cur, rate: 0.72, split: THREE, splitMode: "equal", splitVals: [] }));
    const hint = convHint({ units, cur, rate: 0.72, split: THREE, mode: "equal" });
    const lo = Math.min(...real);
    const hi = Math.max(...real);
    if (lo + hi === 0) continue; // a cent that turns into no Canadian cents: nothing to share
    assert.ok(hint.endsWith((lo === hi ? dollars(lo) : dollars(lo) + "–" + dollars(hi).slice(1)) + " each"), hint);
  }
  // Cents that do not divide: say both.
  assert.equal(convHint({ units: 8497, cur: "CAD", rate: null, split: THREE, mode: "equal" }), "$28.32–28.33 each");
  assert.deepEqual(Object.values(shares(8497, THREE)), [2833, 2832, 2832]);
});

test("#143: the converted total is what the saved line counts (tripCents and cadCents round it)", () => {
  // $10.01 at 0.7234: 1001 * 0.7234 = 724.1 US cents.
  assert.equal(convHint({ units: 1001, cur: "CAD", rate: 0.7234, split: ["Mika"], mode: "equal" }), "≈ US$7.24");
  // US$7.24 at 0.7234: 724 / 0.7234 = 1000.8 cents.
  assert.equal(convHint({ units: 724, cur: "USD", rate: 0.7234, split: ["Mika"], mode: "equal" }), "≈ $10.01");
});

test("#143: nothing typed says nothing; an uneven split says uneven", () => {
  assert.equal(convHint({ units: 0, cur: "USD", rate: 0.72, split: THREE, mode: "equal" }), "");
  assert.equal(convHint({ units: 6117, cur: "USD", rate: 0.72, split: THREE, mode: "parts" }), "uneven");
});

// ---- #144 ----

test("#144: Canadian dollars read $, US dollars always US$ (never a bare $)", () => {
  assert.equal(dollars(5730), "$57.30");
  assert.equal(tripMoney(4185), "US$41.85");
  assert.deepEqual(SIGN, { CAD: "$", USD: "US$" });
  assert.deepEqual(MAX_UNITS, { CAD: 1000000000, USD: 1000000000 }, "10,000,000 in either currency, in cents");
});

test("#144: the key goes $ → US$ → $", () => {
  assert.deepEqual(["CAD", "USD"].map((c) => nextCur(c)), ["USD", "CAD"]);
});

test("#144: a US$ amount's hint is in $ at the day's rate; with no rate nothing is guessed", () => {
  // 4185 / 0.7312 = 5723.4 cents.
  assert.equal(convHint({ units: 4185, cur: "USD", rate: 0.7312, split: THREE, mode: "equal" }), "≈ $57.23 · $19.07–19.08 each");
  assert.equal(convHint({ units: 4185, cur: "USD", rate: null, split: THREE, mode: "equal" }), "", "no rate: nothing guessed");
});

test("#144 with #141: a new entry starts by its day: US$ in Chicago, $ elsewhere", () => {
  assert.equal(openCur(STATE, "2037-12-10"), "USD");
  assert.equal(openCur(STATE, "2037-12-20"), "USD");
  assert.equal(openCur(STATE, "2037-12-09"), "CAD");
  assert.equal(openCur(STATE, "pre"), "CAD");
});

test("#144: #90's question is never asked of a US$ entry", () => {
  assert.equal(curAsk({ amt: "120", cur: "USD", curTouched: false, day: "2037-12-10", split: THREE, exact: {} }, STATE), false);
});

// ---- #148 ----

const line = (over) => ({ id: "x1", day: "2037-12-09", title: "Sandwiches", amount: 57.24, currency: "CAD", paidBy: "Mika", addedBy: "Mika", deleted: false, ...over });

test("#148: the same amount and currency on the same day, by anyone, is found; queued and held lines too", () => {
  const st = { ...STATE, expenses: [line({ addedBy: "Aron" })] };
  assert.equal(dupOf(st, { day: "2037-12-09", amount: 57.24, currency: "CAD" }).id, "x1");
  const queued = { ...STATE, expenses: [line({ pending: true })] };
  assert.ok(dupOf(queued, { day: "2037-12-09", amount: 57.24, currency: "CAD" }), "a line queued on this phone");
  const held = { ...STATE, noRate: [line({ currency: "USD", amount: 96, day: "2037-12-10" })] };
  assert.ok(dupOf(held, { day: "2037-12-10", amount: 96, currency: "USD" }), "a US dollar line with no rate yet");
});

test("#148: another day, amount or currency, or a deleted line, is not the same", () => {
  const st = { ...STATE, expenses: [line(), line({ id: "x2", deleted: true, amount: 10 })] };
  assert.equal(dupOf(st, { day: "2037-12-10", amount: 57.24, currency: "CAD" }), null);
  assert.equal(dupOf(st, { day: "2037-12-09", amount: 57.25, currency: "CAD" }), null);
  assert.equal(dupOf(st, { day: "2037-12-09", amount: 57.24, currency: "USD" }), null, "the same digits in US$ are another line");
  assert.equal(dupOf(st, { day: "2037-12-09", amount: 10, currency: "CAD" }), null);
});

test("#148 (I1): a US$ receipt is the same line on another phone, whatever rate either phone holds", () => {
  const st = { ...STATE, expenses: [line({ amount: 41.85, currency: "USD", rate: 0.7312 })] };
  assert.equal(dupOf(st, { day: "2037-12-09", amount: 41.85, currency: "USD" }).id, "x1");
  assert.equal(dupOf(st, { day: "2037-12-09", amount: 41.86, currency: "USD" }), null, "another US$ figure is another line");
  // Compared in whole cents: 0.1 + 0.2 is the same line as 0.3.
  const sum = { ...STATE, expenses: [line({ amount: 0.1 + 0.2, currency: "USD" })] };
  assert.ok(dupOf(sum, { day: "2037-12-09", amount: 0.3, currency: "USD" }));
});

test("#148: the question names the line, its amount and who rang it up", () => {
  assert.equal(dupText(line(), "Aron"), "Already added: Sandwiches $57.24 by Mika. Add another?");
  assert.equal(dupText(line(), "Mika"), "Already added: Sandwiches $57.24 by you. Add another?");
  assert.equal(dupText(line({ currency: "USD", amount: 96, title: "Taxi", addedBy: "", paidBy: "Tess" }), "Mika"), "Already added: Taxi US$96.00 by Tess. Add another?");
});

test("#147: a chip tagged onto a typed name keeps its kind as the name is typed further", () => {
  const onTyped = { label: "Dinner", kind: "food", title: "ramen", filled: false };
  for (const name of ["ramen", "ramen ichiran", "Ichiran", " ramen "]) assert.equal(kindOf(onTyped, name), "food", name);
  const filled = { label: "Dinner", kind: "food", title: "Dinner", filled: true };
  assert.equal(kindOf(filled, "Dinner"), "food");
  assert.equal(kindOf(filled, "Dinner at Ichiran"), "", "a chip-written name that is changed loses the kind");
  assert.equal(kindOf(null, "ramen"), "");
});
