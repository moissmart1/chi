// A new receipt starts in US dollars for a day in Chicago (issue #141; fix
// round 1: by the day the receipt is for, not today): the rule,
// openCur(state, day, { line, kept }), and tripCurDay(state, day) it stands
// on. A made-up trip Dec 9 to 20 in Chicago: the eve (Dec 8) and the travel
// day (Dec 9) on Toronto time, Dec 15 on Denver's own clock, the rest in
// Chicago.

import test from "node:test";
import assert from "node:assert/strict";
import { openCur, tripCurDay } from "../js/views/register.js";
import { defaultRingDay } from "../js/time.js";
import { tripNow } from "../js/plan.js";

const STATE = {
  trip: { name: "Chicago 2037", start: "2037-12-09", end: "2037-12-20", tz: "America/Chicago" },
  eves: [{ date: "2037-12-08", tz: "America/Toronto" }],
  days: [
    { date: "2037-12-09", tz: "America/Toronto" },
    { date: "2037-12-10", tz: "" },
    { date: "2037-12-12", tz: "" },
    { date: "2037-12-15", tz: "America/Denver" },
  ],
  // The flight out of Toronto at 13:05 holds Dec 9 on Toronto's clock until 13:35 there.
  stops: [{ id: "s1", date: "2037-12-09", time: "13:05", title: "Flight" }],
};
const at = (iso) => Date.parse(iso);
// The day Ring up opens on at this instant, as the register reckons it (the Days clock).
const ringDay = (ms) => defaultRingDay(STATE.trip, ms, tripNow(STATE, ms).date);

test("a day in Chicago starts in US dollars", () => {
  assert.equal(openCur(STATE, "2037-12-12"), "USD");
  assert.equal(openCur(STATE, "2037-12-10"), "USD");
  assert.equal(openCur(STATE, "2037-12-20"), "USD", "the last day, with no row, is in the trip's zone");
});

test("before the trip, the eve and the Toronto travel day start in Canadian dollars", () => {
  assert.equal(openCur(STATE, "pre"), "CAD");
  assert.equal(openCur(STATE, "2037-12-08"), "CAD", "the eve");
  assert.equal(openCur(STATE, "2037-12-09"), "CAD", "on Toronto time");
});

test("a day on its own clock outside Chicago starts in Canadian dollars", () => {
  assert.equal(openCur(STATE, "2037-12-15"), "CAD");
});

test("no trip, or a day outside it: Canadian dollars", () => {
  assert.equal(openCur({}, "2037-12-12"), "CAD");
  assert.equal(openCur({ trip: { start: "2037-12-09" } }, "2037-12-12"), "CAD");
  assert.equal(openCur(STATE, "2037-12-21"), "CAD");
});

test("Dec 21 00:30 in Chicago, after the trip: Ring up opens on Dec 20, in US dollars", () => {
  const ms = at("2037-12-21T00:30:00-06:00");
  assert.equal(ringDay(ms), "2037-12-20");
  assert.equal(openCur(STATE, ringDay(ms)), "USD");
});

test("the day Ring up opens on, by the Days clock, decides", () => {
  // 11:00 in Toronto on the travel day: the Days clock is on Dec 9, Toronto's.
  assert.equal(openCur(STATE, ringDay(at("2037-12-09T11:00:00-05:00"))), "CAD");
  // The next morning in Chicago: Dec 10, US dollars.
  assert.equal(openCur(STATE, ringDay(at("2037-12-10T09:00:00-06:00"))), "USD");
  assert.equal(openCur(STATE, ringDay(at("2037-12-08T19:00:00-05:00"))), "CAD", "the eve");
});

test("an edit keeps the line's own currency, whatever its day", () => {
  assert.equal(openCur(STATE, "2037-12-12", { line: { currency: "CAD", amount: 12 } }), "CAD");
  assert.equal(openCur(STATE, "2037-12-09", { line: { currency: "USD", amount: 12 } }), "USD");
});

test("a half-typed entry keeps the currency it was typed in; an empty one follows its day", () => {
  assert.equal(openCur(STATE, "2037-12-12", { kept: { amt: "45", cur: "CAD" } }), "CAD");
  assert.equal(openCur(STATE, "2037-12-09", { kept: { amt: "4.50", cur: "USD" } }), "USD");
  assert.equal(openCur(STATE, "2037-12-12", { kept: { amt: "", cur: "CAD" } }), "USD");
});

test("tripCurDay: trip days in Chicago's zone only", () => {
  assert.equal(tripCurDay(STATE, "2037-12-12"), true);
  assert.equal(tripCurDay(STATE, "2037-12-11"), true, "no row: the trip's zone");
  assert.equal(tripCurDay(STATE, "2037-12-09"), false, "on Toronto time");
  assert.equal(tripCurDay(STATE, "2037-12-15"), false, "on Denver's clock");
  assert.equal(tripCurDay(STATE, "2037-12-08"), false, "the eve is before the trip");
  assert.equal(tripCurDay(STATE, "pre"), false);
  assert.equal(tripCurDay(STATE, "2037-12-21"), false);
});
