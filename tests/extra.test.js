// The New Year's Extra (look C1): when it is due, and its words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { extraDue, greetingOf, homeAheadOf, tripClock } from "../js/extra.js";

const DATES = ["2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"];
// Chicago is UTC-6 all trip.
const at = (iso) => Date.parse(iso);

test("due from 00:00 to 03:00 on New Year's Day on the trip's clock, once per phone", () => {
  assert.equal(extraDue(at("2027-01-01T05:59:50Z"), { dates: DATES }), null, "23:59:50 on Dec 31");
  assert.equal(extraDue(at("2027-01-01T06:00:00Z"), { dates: DATES }), "show", "00:00");
  assert.equal(extraDue(at("2027-01-01T08:59:00Z"), { dates: DATES }), "show", "02:59");
  assert.equal(extraDue(at("2027-01-01T09:00:00Z"), { dates: DATES }), null, "03:00: dropped");
  assert.equal(extraDue(at("2027-01-01T06:00:00Z"), { dates: DATES, mark: "2027" }), null, "shown already");
  assert.equal(extraDue(at("2027-01-01T06:00:00Z"), { dates: DATES, busy: true }), "wait", "a sheet is up");
  assert.equal(extraDue(at("2027-01-01T06:00:00Z"), { dates: DATES, mark: "2027", demo: true }), "show", "a demo can show it again");
  assert.equal(extraDue(at("2028-01-01T06:00:00Z"), { dates: DATES }), null, "not a day of this trip");
});

test("the trip's clock", () => {
  assert.deepEqual(tripClock(at("2027-01-01T06:05:00Z")), { date: "2027-01-01", minutes: 5 });
});

test("the greeting names everyone in the trip's order", () => {
  assert.equal(greetingOf(["Izzah", "Mo"]), "Happy New Year, Izzah and Mo");
  assert.equal(greetingOf(["A", "B", "C"]), "Happy New Year, A, B and C");
  assert.equal(greetingOf([]), "Happy New Year");
});

test("home ahead of the trip's clock is said; home behind or level is not", () => {
  assert.equal(homeAheadOf(at("2027-01-01T06:00:00Z"), "America/Toronto", "Toronto"), "It has been 2027 in Toronto for an hour.");
  assert.equal(homeAheadOf(at("2027-01-01T06:00:00Z"), "America/Chicago", "Chicago"), "");
  assert.equal(homeAheadOf(at("2027-01-01T06:00:00Z"), "America/Denver", "Denver"), "");
});
