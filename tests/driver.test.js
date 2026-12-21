import test from "node:test";
import assert from "node:assert/strict";
import { noBreakRuns } from "../js/views/driver.js";

test("noBreakRuns keeps a house number whole: 123-45 is one run that never breaks at its hyphens (#95)", () => {
  assert.deepEqual(noBreakRuns("Suite 9-9-9 Made-up Avenue"), [
    { text: "Suite ", nb: false },
    { text: "9-9-9", nb: true },
    { text: " Made-up Avenue", nb: false },
  ]);
  assert.deepEqual(noBreakRuns("Unit 2, 9-9-9 Made-up Avenue, floor 3").filter((r) => r.nb).map((r) => r.text), ["9-9-9"]);
});

test("noBreakRuns: the other dashes a phone types", () => {
  for (const dash of ["-", "‐", "−", "–"]) {
    assert.deepEqual(noBreakRuns("Lake 1" + dash + "2"), [{ text: "Lake ", nb: false }, { text: "1" + dash + "2", nb: true }], dash);
  }
  // Two numbers: two runs; a lone number (3) is not a run.
  assert.deepEqual(noBreakRuns("1-2 floor 3 4-5-6").filter((r) => r.nb).map((r) => r.text), ["1-2", "4-5-6"]);
});

test("noBreakRuns: a run too long to be a house number stays breakable (review M3)", () => {
  assert.deepEqual(noBreakRuns("1234-5678-9012-3"), [{ text: "1234-5678-9012-3", nb: true }], "16 letters: still one word");
  const long = "1234-5678-9012-3456-7890";
  assert.deepEqual(noBreakRuns("Lake " + long), [{ text: "Lake ", nb: false }, { text: long, nb: false }]);
});

test("noBreakRuns: a text with no numbers is one run; empty and not-text give none", () => {
  assert.deepEqual(noBreakRuns("Made-up Inn Lakeside"), [{ text: "Made-up Inn Lakeside", nb: false }]);
  assert.deepEqual(noBreakRuns(""), []);
  assert.deepEqual(noBreakRuns(undefined), []);
  // The runs put back together are the text, unchanged.
  const t = "9-9-9 Made-up Avenue, floor 3";
  assert.equal(noBreakRuns(t).map((r) => r.text).join(""), t);
});

test("driverWords: a stay keeps the driver's words; given words are used", async () => {
  const { driverWords } = await import("../js/views/driver.js");
  const plain = { to: "To the driver", ask: ["Please take me", "to this address."], foot: "Hold the phone up to the driver." };
  assert.deepEqual(driverWords({ mark: "Stay", title: "Made-up Inn", name: "Made-up Inn", address: "9 Made-up Avenue" }), plain);
  assert.deepEqual(driverWords(null), plain);
  assert.deepEqual(driverWords({ to: " ", ask: [], foot: "" }), plain, "blank words fall back");
  assert.deepEqual(driverWords({ to: "To the desk", ask: ["We are", "looking for this."], foot: "Show this at the door." }), {
    to: "To the desk", ask: ["We are", "looking for this."], foot: "Show this at the door.",
  });
  assert.deepEqual(driverWords({ ask: ["one", "", "two", "three"] }).ask, ["one", "two"], "two lines at most");
});
