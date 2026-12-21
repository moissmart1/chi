// Sunset on the folio line: checked against a published table.
import { test } from "node:test";
import assert from "node:assert/strict";
import { sunsetAt } from "../js/sun.js";
import { TRIP_CENTRE, TRIP_TZ } from "../js/trip.js";

const mins = (hm) => { const [h, m] = hm.split(":").map(Number); return h * 60 + m; };

// timeanddate.com, Sun in Chicago, December 2026 and January 2027, read 2026-12-21:
// Dec 26 4:25 pm, Dec 31 4:29 pm, Jan 1 4:30 pm.
for (const [date, published] of [["2026-12-26", "16:25"], ["2026-12-31", "16:29"], ["2027-01-01", "16:30"]]) {
  test("sunset in Chicago on " + date + " is within 2 minutes of the published " + published, () => {
    const got = sunsetAt(date, TRIP_CENTRE, TRIP_TZ);
    assert.match(got, /^\d\d:\d\d$/);
    assert.ok(Math.abs(mins(got) - mins(published)) <= 2, got + " vs " + published);
  });
}

test("sunset is printed on the given zone's clock", () => {
  const chi = sunsetAt("2026-12-26", TRIP_CENTRE, "America/Chicago");
  const tor = sunsetAt("2026-12-26", TRIP_CENTRE, "America/Toronto");
  assert.equal(mins(tor) - mins(chi), 60);
});

test("no date or place gives no sunset", () => {
  assert.equal(sunsetAt("", TRIP_CENTRE, TRIP_TZ), "");
  assert.equal(sunsetAt("2026-12-26", null, TRIP_TZ), "");
  // Polar night: no sunset at all.
  assert.equal(sunsetAt("2026-12-21", { lat: 80, lng: 0 }, "UTC"), "");
});
