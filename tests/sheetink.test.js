// The ink each sheet prints in (js/views/sheetink.js): today's, or a given day's, chosen from js/dayinks.js.
// Made-up trip.
import test from "node:test";
import assert from "node:assert/strict";
import { inkFor, todayInk, dateInk, paintInk } from "../js/views/sheetink.js";
import { dayInk } from "../js/dayinks.js";

const D = ["2037-12-26", "2037-12-27", "2037-12-28", "2037-12-29"];

test("a day of the trip takes its own ink; before the trip the first day's; after it the last day's", () => {
  assert.equal(inkFor(D, "2037-12-26"), dayInk(1));
  assert.equal(inkFor(D, "2037-12-28"), dayInk(3));
  assert.equal(inkFor(D, "2037-12-20"), dayInk(1));
  assert.equal(inkFor(D, "2038-01-05"), dayInk(4));
  assert.equal(inkFor(D, ""), dayInk(1));
  assert.equal(inkFor([], "2037-12-26"), "");
});

test("a day the trip skips takes the day before it's ink", () => {
  assert.equal(inkFor(["2037-12-26", "2037-12-28"], "2037-12-27"), dayInk(1));
});

test("today's ink comes from the trip's clock; a day's ink from its date", () => {
  const s = { trip: {}, days: D.map((date) => ({ date })) };
  assert.equal(todayInk(s, Date.UTC(2037, 11, 28, 18)), dayInk(3));
  assert.equal(todayInk(s, Date.UTC(2037, 0, 1)), dayInk(1));
  assert.equal(todayInk({ days: [] }, Date.UTC(2037, 11, 28)), "");
  assert.equal(dateInk(s, "2037-12-29"), dayInk(4));
});

test("paintInk sets --spot on the sheet, and clears it with no ink", () => {
  const props = {};
  const node = { style: { setProperty: (k, v) => (props[k] = v), removeProperty: (k) => delete props[k] } };
  paintInk(node, dayInk(2));
  assert.equal(props["--spot"], dayInk(2));
  paintInk(node, "");
  assert.equal("--spot" in props, false);
  paintInk(null, dayInk(1)); // nothing to paint: no throw
});

test("paintInk leaves a stand-in page with no style methods as it is (the views' unit tests)", () => {
  assert.doesNotThrow(() => paintInk({ style: {} }, dayInk(2)));
  assert.doesNotThrow(() => paintInk({ style: {} }, ""));
  assert.doesNotThrow(() => paintInk(null, dayInk(2)));
});
