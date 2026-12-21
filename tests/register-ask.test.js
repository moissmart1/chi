// Ring it up asks "US$ or $?" (issue #90): the rule, curAsk(d, state), line
// by line. A made-up trip Dec 9 to 20 in Chicago whose Dec 9 is on Eastern
// time.

import test from "node:test";
import assert from "node:assert/strict";
import { curAsk } from "../js/views/register.js";

const STATE = {
  trip: { name: "Chicago 2037", start: "2037-12-09", end: "2037-12-20", tz: "America/Chicago" },
  days: [
    { date: "2037-12-09", tz: "America/New_York" },
    { date: "2037-12-10", tz: "" },
    { date: "2037-12-12", tz: "" },
  ],
};

// A new entry of $120.00 on Sat Dec 12, the currency key untouched.
const draft = (over = {}) => ({
  amt: "120", cur: "CAD", curTouched: false, day: "2037-12-12", editId: null, orig: null,
  split: ["Mika", "Aron", "Tess"], mode: null, parts: {}, exact: {}, ...over,
});

test("a new Canadian dollar entry on a day in Chicago asks, whatever its size, cents or not", () => {
  assert.equal(curAsk(draft(), STATE), true);
  assert.equal(curAsk(draft({ amt: "500" }), STATE), true);
  assert.equal(curAsk(draft({ amt: "4.50" }), STATE), true, "a US and a Canadian figure look alike: cents say nothing");
  assert.equal(curAsk(draft({ amt: "0.01" }), STATE), true);
});

test("1: a US dollar entry never asks", () => {
  assert.equal(curAsk(draft({ cur: "USD" }), STATE), false);
});

test("2: the currency key pressed during the entry: no question", () => {
  assert.equal(curAsk(draft({ curTouched: true }), STATE), false);
});

test("4: nothing typed: no question", () => {
  assert.equal(curAsk(draft({ amt: "" }), STATE), false);
  assert.equal(curAsk(draft({ amt: "0" }), STATE), false);
  assert.equal(curAsk(draft({ amt: "." }), STATE), false);
});

test("6: before the trip, Dec 9 on Eastern, and a day past the end never ask", () => {
  assert.equal(curAsk(draft({ day: "pre" }), STATE), false);
  assert.equal(curAsk(draft({ day: "2037-12-09" }), STATE), false, "Dec 9 is on Eastern time");
  assert.equal(curAsk(draft({ day: "2037-12-08" }), STATE), false, "the eve is before the trip");
  assert.equal(curAsk(draft({ day: "2037-12-21" }), STATE), false);
  assert.equal(curAsk(draft({ day: "2037-12-10" }), STATE), true, "Dec 10 has a row in the trip's zone");
  assert.equal(curAsk(draft({ day: "2037-12-20" }), STATE), true, "the last day, with no row, is the trip's zone");
});

test("6: no trip, or no dates, never asks", () => {
  assert.equal(curAsk(draft(), { trip: null, days: [] }), false);
  assert.equal(curAsk(draft(), { trip: { start: "2037-12-09" }, days: [] }), false);
  assert.equal(curAsk(draft(), {}), false);
});

test("7: an edit asks only when its amount was changed in this opening", () => {
  const orig = { amount: 65, currency: "CAD" };
  assert.equal(curAsk(draft({ editId: "e1", orig, amt: "65" }), STATE), false, "amount unchanged");
  assert.equal(curAsk(draft({ editId: "e1", orig, amt: "65.00" }), STATE), false, "the same cents");
  assert.equal(curAsk(draft({ editId: "e1", orig, amt: "70" }), STATE), true, "amount changed");
  assert.equal(curAsk(draft({ editId: "e1", orig: { amount: 65.5, currency: "CAD" }, amt: "65" }), STATE), true, "cents dropped is a change");
});

test("7: an edit of a US dollar line never asks", () => {
  const orig = { amount: 120, currency: "USD" };
  assert.equal(curAsk(draft({ editId: "e1", orig, cur: "USD", amt: "150" }), STATE), false);
  assert.equal(curAsk(draft({ editId: "e1", orig, cur: "CAD", curTouched: true, amt: "150" }), STATE), false, "switched to Canadian dollars with the key");
});

test("an uneven split asks the same: parts and exact amounts are not the currency", () => {
  assert.equal(curAsk(draft({ mode: "exact", exact: { Mika: "60", Aron: "40", Tess: "20" } }), STATE), true);
  assert.equal(curAsk(draft({ mode: "exact", exact: { Mika: "59.50", Aron: "40", Tess: "20.50" } }), STATE), true);
  assert.equal(curAsk(draft({ mode: "parts", parts: { Mika: 2, Aron: 1, Tess: 1 } }), STATE), true);
});

// The words line (#149 B).
import { whoWords } from "../js/views/register.js";
const flat = (parts) => parts.map((p) => (typeof p === "string" ? p : p.b !== undefined ? p.b : p.out)).join("");
const NAMES = ["Mika", "Aron", "Tess"];

test("#149 whoWords: everyone in", () => {
  const p = whoWords("Tess", NAMES, NAMES, "equal");
  assert.equal(flat(p), "Tess paid · split Mika, Aron, Tess");
  assert.deepEqual(p[0], { b: "Tess" });
});
test("#149 whoWords: one out, two out, one only", () => {
  assert.equal(flat(whoWords("Tess", ["Aron", "Tess"], NAMES, "equal")), "Tess paid · split Aron, Tess · not Mika");
  assert.deepEqual(whoWords("Tess", ["Aron", "Tess"], NAMES, "equal").at(-1), { out: "not Mika" });
  assert.equal(flat(whoWords("Tess", ["Tess"], NAMES, "equal")), "Tess paid · for Tess only · not Mika, Aron");
  assert.equal(flat(whoWords("Tess", ["Aron"], NAMES, "equal")), "Tess paid · for Aron only · not Mika, Tess");
});
test("#149 whoWords: names come in the trip's order, not the split's", () => {
  assert.equal(flat(whoWords("Tess", ["Tess", "Mika"], NAMES, "equal")), "Tess paid · split Mika, Tess · not Aron");
});
test("#149 whoWords: uneven", () => {
  assert.equal(flat(whoWords("Tess", NAMES, NAMES, "parts")), "Tess paid · split unevenly: Mika, Aron, Tess");
  assert.equal(flat(whoWords("Tess", ["Aron", "Tess"], NAMES, "exact")), "Tess paid · split unevenly: Aron, Tess · not Mika");
});
test("#149 whoWords: more than four in the split is a count", () => {
  const five = ["A", "B", "C", "D", "E", "F"];
  assert.equal(flat(whoWords("A", five.slice(0, 5), five, "equal")), "A paid · split 5 ways · not F");
  assert.equal(flat(whoWords("A", five, five, "equal")), "A paid · split 6 ways");
});
