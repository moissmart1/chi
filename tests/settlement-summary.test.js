import test from "node:test";
import assert from "node:assert/strict";
import { settlementSummary, summaryText, summaryFigures } from "../js/views/money.js";
import { tripTime } from "../js/format.js";

const AT = Date.parse("2037-12-20T20:12:33.123Z"); // Sun Dec 20, 14:12 in Chicago

function trip() {
  const train = { id: "e1", title: "Train", day: "pre", paidBy: "A", split: ["A", "B"], currency: "USD", amount: 112.5, rate: 0.75, note: "private-marker", link: "https://example.test/private-marker", addedAt: "2037-12-01T00:00:00Z" };
  const lunch = { id: "e2", title: "Lunch", day: "2037-12-12", paidBy: "B", split: ["A", "B"], currency: "CAD", amount: 45, addedAt: "2037-12-12T03:00:00Z" };
  const ramen = { id: "e3", title: "Ramen", day: "2037-12-11", paidBy: "A", split: ["A", "B"], splitMode: "parts", splitVals: [1, 3], currency: "USD", amount: 30, rate: 0.75, addedAt: "2037-12-11T03:00:00Z" };
  const payment = { id: "p1", from: "B", to: "A", cad: 2, stampedAt: "2037-12-13T00:00:00Z" };
  return {
    trip: { name: "Demo" }, me: "A", online: true, settlementProvisional: false, setAside: [],
    people: [{ name: "A", etransfer: "private-marker" }, { name: "B" }, { name: "C" }],
    loadedAt: Date.parse("2037-12-20T19:58:00Z"),
    expenses: [lunch, train, ramen, { ...train, id: "e4", title: "Removed", deleted: true }],
    payments: [payment, { ...payment, id: "p2", removed: true }],
  };
}

test("times read in Chicago time, whatever zone the phone is in", () => {
  assert.equal(tripTime(AT), "Sun Dec 20, 14:12 Chicago time");
  assert.equal(tripTime(Date.parse("2037-12-11T06:05:00Z")), "Fri Dec 11, 00:05 Chicago time");
  assert.equal(tripTime(NaN), "");
});

test("the summary uses the slip's figures, plain wording, and only settlement fields", () => {
  const state = trip();
  const s = settlementSummary(state, AT);
  assert.equal(s.provisional, false);
  assert.deepEqual(s.expenses.map((e) => e.description), ["Train", "Ramen", "Lunch"], "before the trip first, then by day");
  assert.deepEqual(s.expenses[0].sharesCadCents, { A: 7500, B: 7500 });
  assert.equal(s.payments.length, 1);
  assert.doesNotMatch(JSON.stringify(s), /private-marker|Removed/);
  const text = summaryText(s);
  assert.doesNotMatch(text, /private-marker|Removed|undefined|NaN|Provisional|\bpre\b|T\d\d:\d\d|Z\b/);
  const lines = text.split("\n");
  assert.equal(lines[0], "Demo — Settlement summary");
  assert.equal(lines[1], "Dollar amounts are CAD unless marked US$.");
  assert.equal(lines[2], "Prepared Sun Dec 20, 14:12 Chicago time");
  assert.equal(lines[3], "Last loaded Sun Dec 20, 13:58 Chicago time");
  for (const line of [
    "Before the trip · Train · A paid US$112.50 ($150.00 at 0.75 USD/CAD)",
    "  Split equally: A $75.00, B $75.00",
    "Fri Dec 11 · Ramen · A paid US$30.00 ($40.00 at 0.75 USD/CAD)",
    "  Split by parts: A $10.00, B $30.00",
    // A Canadian dollar line: no rate.
    "Sat Dec 12 · Lunch · B paid $45.00",
    "B → A  $2.00",
    "C is even",
    "Remaining transfers (simplified)",
  ]) assert.ok(lines.includes(line), line);
  assert.ok(lines.some((l) => / owes \$\d/.test(l)) && lines.some((l) => / is owed \$\d/.test(l)));
});

test("Provisional only when this phone has money lines the Sheet hasn't confirmed (#21's signal)", () => {
  const state = trip();
  // Long after the last load, nothing waiting: not provisional.
  assert.equal(settlementSummary(state, AT + 3 * 3600000).provisional, false);
  // Offline with nothing waiting: still not provisional.
  state.online = false;
  assert.equal(settlementSummary(state, AT).provisional, false);
  state.settlementProvisional = true;
  const s = settlementSummary(state, AT);
  assert.equal(s.provisional, true);
  assert.ok(summaryText(s).split("\n").includes("Provisional. Some changes haven’t synced."));
});

test("lines the Sheet can't read are named with the app's own words", () => {
  const state = trip();
  state.people = [{ name: "Mika" }];
  state.setAside = [{ kind: "expense", id: "x", title: "?", reason: "name" }];
  assert.ok(summaryText(settlementSummary(state, AT)).includes("1 line in the Sheet can’t be read (a name the app doesn’t know). It’s left out of the totals. Tell Mika."));
});

test("the figures part ignores the time lines, so a redraw with the same figures changes nothing", () => {
  const state = trip();
  const a = summaryText(settlementSummary(state, AT));
  const b = summaryText(settlementSummary({ ...state, loadedAt: state.loadedAt + 300000 }, AT + 300000));
  assert.notEqual(a, b);
  assert.equal(summaryFigures(a), summaryFigures(b));
  state.expenses[0].amount = 120;
  assert.notEqual(summaryFigures(summaryText(settlementSummary(state, AT))), summaryFigures(a));
});

// ---------- #119: US dollar lines saved with no rate ----------

const onsen = { id: "h1", title: "Onsen entry", day: "2037-12-11", paidBy: "B", split: ["A", "B", "C"], currency: "USD", amount: 30, rate: "", addedAt: "2037-12-11T05:00:00Z" };

test("#119: one held line: said after Last loaded, listed in its place in US$ with no split, every figure as without it", () => {
  const plain = summaryText(settlementSummary(trip(), AT));
  const state = { ...trip(), noRate: [onsen] };
  const s = settlementSummary(state, AT);
  assert.equal(s.held, "Not counted yet: 1 line in US$ with no rate (US$30.00). The Canadian dollar figures below leave it out.");
  const text = summaryText(s);
  assert.doesNotMatch(text, /NaN|undefined/);
  const lines = text.split("\n");
  assert.equal(lines[3], "Last loaded Sun Dec 20, 13:58 Chicago time");
  assert.equal(lines[4], "Not counted yet: 1 line in US$ with no rate (US$30.00). The Canadian dollar figures below leave it out.");
  // In its place, oldest first: after Ramen (Dec 11, 03:00), before Lunch (Dec 12).
  const i = lines.indexOf("Fri Dec 11 · Onsen entry · B paid US$30.00 (not counted yet, no rate)");
  assert.ok(i > 0);
  assert.equal(lines[i - 1], "  Split by parts: A $10.00, B $30.00");
  assert.equal(lines[i + 1], "Sat Dec 12 · Lunch · B paid $45.00", "no split line under a held line");
  // Balances, payments and transfers are those without the line.
  const tail = (t) => t.slice(t.indexOf("\nRecorded payments"));
  assert.equal(tail(text), tail(plain));
  assert.deepEqual(s.balances, settlementSummary(trip(), AT).balances);
  assert.deepEqual(s.transfers, settlementSummary(trip(), AT).transfers);
});

test("#119: two held lines are summed and said in the plural; a deleted one is not counted", () => {
  const bus = { ...onsen, id: "h2", title: "Bus", amount: 25.1, day: "pre", addedAt: "2037-12-01T00:00:00Z" };
  const gone = { ...onsen, id: "h3", title: "Gone", amount: 9, deleted: true };
  const s = settlementSummary({ ...trip(), noRate: [onsen, bus, gone] }, AT);
  assert.equal(s.held, "Not counted yet: 2 lines in US$ with no rate (US$55.10). The Canadian dollar figures below leave them out.");
  const lines = summaryText(s).split("\n");
  assert.ok(lines.includes("Before the trip · Bus · B paid US$25.10 (not counted yet, no rate)"));
  assert.ok(!lines.some((l) => /Gone/.test(l)));
});

test("#119: the figures part changes when a held line comes or goes, and a held line adds no Canadian dollar figure", () => {
  const plain = summaryText(settlementSummary(trip(), AT));
  const held = summaryText(settlementSummary({ ...trip(), noRate: [onsen] }, AT));
  assert.notEqual(summaryFigures(held), summaryFigures(plain));
  const dollarsIn = (t) => (t.match(/(?<!US)\$[\d,]+\.\d\d/g) || []).join(" ");
  assert.equal(dollarsIn(held), dollarsIn(plain));
  // No noRate at all (an older state): nothing said.
  assert.equal(settlementSummary(trip(), AT).held, "");
});

test("#119: the receipt's held words", async () => {
  const { heldWords, heldTrip, heldSummaryText } = await import("../js/views/money.js");
  assert.equal(heldWords(1), "1 line in US$ not counted yet");
  assert.equal(heldWords(2), "2 lines in US$ not counted yet");
  assert.equal(heldTrip([{ amount: 30, currency: "USD" }, { amount: 12.34, currency: "USD" }]), 4234, "in whole cents");
  assert.equal(heldTrip([{ amount: 0.1, currency: "USD" }, { amount: 0.2, currency: "USD" }]), 30, "no floating-point sum");
  assert.equal(heldSummaryText([]), "");
});

test("#100: a payment handed over in US dollars says its US$ in Recorded payments; its Canadian dollars are what count", () => {
  const state = trip();
  state.payments = [{ id: "p1", from: "B", to: "A", cad: 235, usd: 170, rate: 0.7234, stampedAt: "2037-12-13T00:00:00Z" }];
  const lines = summaryText(settlementSummary(state, AT)).split("\n");
  assert.ok(lines.includes("B → A  $235.00 (US$170.00 at US$0.7234)"));
  const dollarsOnly = trip();
  dollarsOnly.payments = [{ id: "p1", from: "B", to: "A", cad: 235, stampedAt: "2037-12-13T00:00:00Z" }];
  assert.deepEqual(settlementSummary(state, AT).balances, settlementSummary(dollarsOnly, AT).balances);
  assert.ok(summaryText(settlementSummary(dollarsOnly, AT)).split("\n").includes("B → A  $235.00"));
});
