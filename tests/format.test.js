import test from "node:test";
import assert from "node:assert/strict";
import { tripHourDay, tripMoney, dollars, typed, tripTime, dayHead, issuer, pt, clock, sentence, changeText, tripSpan, dayShort, ownerName, allOf, theOthers, codeForAll } from "../js/format.js";

test("issue 103: allOf and theOthers follow the number of people, 0 to 6", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((n) => allOf(n)), ["everyone", "everyone", "both", "all three", "all four", "all five", "all six", "everyone"]);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((n) => theOthers(n)), ["the others", "the others", "the other one", "the other two", "the other three", "the other four", "the other five", "the others"]);
  assert.equal(allOf(undefined), "everyone");
  assert.equal(theOthers(2.5), "the others");
});

test("US dollars (never a bare $) and Canadian dollars, from cents", () => {
  assert.equal(tripMoney(14500), "US$145.00");
  assert.equal(tripMoney(285000), "US$2,850.00");
  assert.equal(tripMoney(0), "US$0.00");
  assert.equal(tripMoney(-1250), "-US$12.50");
  assert.equal(dollars(13063), "$130.63");
  assert.equal(dollars(5), "$0.05");
  assert.equal(dollars(394901), "$3,949.01");
  assert.equal(dollars(0), "$0.00");
});

test("tripTime: a moment on the trip's clock (Chicago, UTC−6), whatever zone the phone is in", () => {
  assert.equal(tripTime(Date.parse("2026-12-31T23:59:00-06:00")), "Thu Dec 31, 23:59 Chicago time");
  assert.equal(tripTime(Date.parse("2027-01-01T06:05:00Z")), "Fri Jan 1, 00:05 Chicago time");
  assert.equal(tripTime(NaN), "");
});

test("#6: ownerName is the first person by order, or the organiser with no trip", () => {
  assert.equal(ownerName([{ name: "Riko" }, { name: "Sora" }]), "Riko");
  for (const none of [undefined, null, [], [null], [{}], [{ name: "" }], [{ name: " " }], [{ name: 7 }]]) assert.equal(ownerName(none), "the organiser");
});

test("typed shows the figure as entered", () => {
  assert.equal(typed({ amount: 42, currency: "USD" }), "US$42.00");
  assert.equal(typed({ amount: 12.5, currency: "USD" }), "US$12.50");
  assert.equal(typed({ amount: 130, currency: "CAD" }), "$130.00");
  assert.equal(typed({ amount: 12.5, currency: "CAD" }), "$12.50");
});

test("dayHead", () => {
  assert.deepEqual(dayHead("pre", []), { en: "Before the trip", city: "" });
  assert.deepEqual(dayHead("2037-12-11", [{ date: "2037-12-11", city: "Lakeside" }]), { en: "Fri Dec 11", city: "Lakeside" });
  assert.deepEqual(dayHead("2037-12-10", [{ date: "2037-12-10", city: "" }]), { en: "Thu Dec 10", city: "" });
  assert.deepEqual(dayHead("2037-12-13", []), { en: "Sun Dec 13", city: "" });
});

test("issuer is the first letters of the names in order", () => {
  assert.equal(issuer([{ name: "Mika" }, { name: "Aron" }, { name: "Tess" }]), "MAT");
});

test("tripSpan", () => {
  assert.equal(tripSpan({ start: "2037-12-10", end: "2037-12-20" }), "Dec 10 to 20");
  assert.equal(tripSpan({ start: "2037-12-28", end: "2038-01-03" }), "Dec 28 to Jan 3");
});

test("pt wraps punctuation in spans", () => {
  assert.equal(pt("US$1,450.00"), 'US<span class="pt">$</span>1<span class="pt">,</span>450<span class="pt">.</span>00');
  assert.equal(pt("$1.50"), '<span class="pt">$</span>1<span class="pt">.</span>50');
});

test("pt escapes its input before wrapping", () => {
  const out = pt('<script>alert("x")</script> & \'y\'.');
  assert.equal(out, '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;<span class="pt">.</span>');
  assert.ok(!out.includes("<script"));
});

test("clock is the phone's local time", () => {
  const ms = new Date(2037, 11, 12, 13, 20, 59).getTime();
  assert.equal(clock(ms), "13:20");
  assert.equal(clock(new Date(2037, 11, 12, 7, 5).getTime()), "07:05");
});

test("sentence", () => {
  assert.equal(sentence({ kind: "owed", who: "Aron", cents: 25030 }), "Aron owes you $250.30.");
  assert.equal(sentence({ kind: "owed", who: null, cents: 57657 }), "You’re owed $576.57.");
  assert.equal(sentence({ kind: "owe", who: "Mika", cents: 28829 }), "You owe Mika $288.29.");
  assert.equal(sentence({ kind: "owe", who: null, cents: 600 }), "You owe $6.00.");
  assert.equal(sentence({ kind: "square", who: null, cents: 0 }), "You’re square.");
  assert.equal(sentence({ kind: "even", who: null, cents: 0 }), "You’re even overall.");
});

test("changeText", () => {
  const dinner = { title: "Dinner", amount: 145, currency: "USD" };
  assert.equal(changeText({ action: "add", kind: "expense", item: dinner }), "Added Dinner US$145.00.");
  assert.equal(changeText({ action: "edit", kind: "expense", item: dinner }), "Changed Dinner.");
  assert.equal(changeText({ action: "delete", kind: "expense", item: dinner }), "Deleted Dinner.");
  assert.equal(changeText({ action: "restore", kind: "expense", item: dinner }), "Brought back Dinner.");
  const pay = { from: "Aron", to: "Mika", cad: 250 };
  assert.equal(changeText({ action: "stamp", kind: "payment", item: pay }), "Stamped $250.00 to Mika.");
  assert.equal(changeText({ action: "unstamp", kind: "payment", item: pay }), "Stamp removed.");
  assert.equal(changeText({ action: "restamp", kind: "payment", item: pay }), "Stamp put back.");
  assert.equal(changeText({ action: "undo", kind: "expense", item: dinner }), "Undone.");
});

test("dayShort is the register's day: weekday and date, or Before", () => {
  assert.equal(dayShort("2037-12-12"), "Sat 12");
  assert.equal(dayShort("2037-12-10"), "Thu 10");
  assert.equal(dayShort("2038-01-01"), "Fri 1");
  assert.equal(dayShort("pre"), "Before");
});

test("changeText for a stop", () => {
  const sky = { title: "Shibuya Sky", date: "2037-12-12" };
  assert.equal(changeText({ action: "add", kind: "stop", item: sky }), "Added Shibuya Sky.");
  assert.equal(changeText({ action: "edit", kind: "stop", item: sky }), "Changed Shibuya Sky.");
  assert.equal(changeText({ action: "delete", kind: "stop", item: sky }), "Removed Shibuya Sky.");
  assert.equal(changeText({ action: "restore", kind: "stop", item: sky }), "Put back Shibuya Sky.");
  assert.equal(changeText({ action: "undo", kind: "stop", item: sky }), "Undone.");
});

test("changeText: a stay's booking edited or a stay added says the stay's name", () => {
  assert.equal(changeText({ kind: "stay", action: "edit", item: { name: "Tsubame-so Guest House" } }), "Changed Tsubame-so Guest House.");
  assert.equal(changeText({ kind: "stay", action: "add", item: { name: "Lakeside Airport Inn" } }), "Added Lakeside Airport Inn.");
  assert.equal(changeText({ kind: "stay", action: "undo", item: { name: "x" } }), "Undone.");
});

test("#94: the undo bar's line for a paper for the whole trip", () => {
  const item = { id: "paper0000001", title: "eSIM" };
  assert.equal(changeText({ kind: "paper", action: "add", item }), "Added a document: eSIM.");
  assert.equal(changeText({ kind: "paper", action: "edit", item }), "Changed eSIM.");
  assert.equal(changeText({ kind: "paper", action: "delete", item }), "Removed eSIM.");
  assert.equal(changeText({ kind: "paper", action: "undo", item }), "Undone.");
});

test("one code for the whole trip: two people read Both of us, three or more keep ALL and the number", () => {
  assert.equal(codeForAll(2), "Both of us");
  assert.equal(codeForAll(3), "ALL THREE");
  assert.deepEqual([0, 1, 4, 5, 6, 7].map(codeForAll), ["ALL", "ALL", "ALL FOUR", "ALL FIVE", "ALL SIX", "ALL 7"]);
});

test("tripHourDay: a hidden stop's reveal, short, on the trip's clock whatever zone the phone is in; empty when not a time", () => {
  assert.equal(tripHourDay(Date.parse("2037-12-30T17:15:00-06:00")), "17:15 Wed");
  assert.equal(tripHourDay(Date.parse("2037-12-30T23:15:00Z")), "17:15 Wed");
  assert.equal(tripHourDay(Date.parse("2037-12-31T05:59:00Z")), "23:59 Wed");
  assert.equal(tripHourDay(NaN), "");
});
