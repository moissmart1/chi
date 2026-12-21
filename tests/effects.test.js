// The look's small effects (js/effects.js): when the lamps are on (B1) and when the end mark is due (B3).
import { test } from "node:test";
import assert from "node:assert/strict";
import { isEvening, endMarkDue } from "../js/effects.js";
import { sunsetAt } from "../js/sun.js";
import { TRIP_CENTRE, TRIP_TZ } from "../js/trip.js";

const ct = (date, hm) => Date.parse(date + "T" + hm + ":00-06:00"); // Chicago in winter
const mins = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
const hm = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const next = (date) => new Date(Date.parse(date + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);

for (const date of ["2026-12-26", "2026-12-31", "2027-01-01"]) {
  test("the lamps on " + date + ": from that day's sunset in Chicago until 04:00 the next morning", () => {
    const sun = sunsetAt(date, TRIP_CENTRE, TRIP_TZ);
    assert.match(sun, /^\d{2}:\d{2}$/);
    assert.equal(isEvening(ct(date, hm(mins(sun) - 1))), false, "a minute before sunset");
    assert.equal(isEvening(ct(date, sun)), true, "at sunset");
    assert.equal(isEvening(ct(date, "23:59")), true, "23:59");
    assert.equal(isEvening(ct(next(date), "03:59")), true, "03:59 the next morning");
    assert.equal(isEvening(ct(next(date), "04:00")), false, "04:00");
    assert.equal(isEvening(ct(date, "12:00")), false, "noon");
  });
}

test("a place with no sunset that day (polar night) has no evening lamps after 04:00", () => {
  const north = { lat: 89.5, lng: 0 };
  assert.equal(sunsetAt("2026-12-26", north, "UTC"), "");
  for (const t of ["04:00", "12:00", "18:00", "23:59"]) assert.equal(isEvening(Date.parse("2026-12-26T" + t + ":00Z"), { at: north, tz: "UTC" }), false, t);
  assert.equal(isEvening(Date.parse("2026-12-26T03:59:00Z"), { at: north, tz: "UTC" }), true, "still last night");
});

test("the end mark: from the last day's last timed stop, never before; at noon with no timed stop", () => {
  const last = "2037-12-20";
  assert.equal(endMarkDue({ date: "2037-12-19", minutes: 23 * 60 }, last, 600), false, "the day before");
  assert.equal(endMarkDue({ date: last, minutes: 599 }, last, 600), false, "a minute before the last stop");
  assert.equal(endMarkDue({ date: last, minutes: 600 }, last, 600), true, "at it");
  assert.equal(endMarkDue({ date: "2037-12-21", minutes: 0 }, last, 600), true, "the day after");
  assert.equal(endMarkDue({ date: last, minutes: 719 }, last, null), false, "no timed stop: not before noon");
  assert.equal(endMarkDue({ date: last, minutes: 720 }, last, null), true, "no timed stop: from noon");
  assert.equal(endMarkDue(null, last, 600), false);
  assert.equal(endMarkDue({ date: last, minutes: 900 }, "", 600), false);
});
