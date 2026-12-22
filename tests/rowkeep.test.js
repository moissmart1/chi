// Days keeps a row's node when only its leave-by words, distances or ticket line changed (js/views/days.js
// withoutLead): the ticket line is taken out by MARK before rows are compared. Version 13 gave the line
// data-whose and data-state, which MARK no longer matched, so the row was drawn again (review item 6).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../js/views/days.js", import.meta.url), "utf8");
const MARK = new Function("return " + /const MARK = (\/.+\/[a-z]*);/.exec(src)[1])();

test("MARK takes out the ticket line as ticket.js draws it, with or without its data- attributes", () => {
  const lines = [
    '<div class="r-fx tk-mark is-whose is-tk" data-whose="mine" data-state="here"><span class="wh-l"><span class="seal s20">M</span><span class="wh-w"><u>Yours</u> · 12A</span></span></div>',
    '<div class="r-fx tk-mark" data-state="signal"><span>Ticket · needs signal once</span></div>',
    '<div class="r-fx tk-mark"><span>Ticket used</span></div>',
  ];
  for (const line of lines) {
    const row = '<div class="r" data-id="s1"><div class="r-b"><b class="r-n">A stop</b>' + line + "</div></div>";
    assert.equal(row.replace(MARK, ""), '<div class="r" data-id="s1"><div class="r-b"><b class="r-n">A stop</b></div></div>', line);
  }
});

// The leave-by line changes its words and its class each minute (plain, is-close, is-late): LEAD takes both
// out, so the row keeps its node and Days copies the new class across (js/views/days.js, the row keep).
const LEAD = new Function("return " + /const LEAD = (\/.+\/[a-z]*);/.exec(src)[1])();
test("LEAD takes out the leave-by line's words and its class, plain, close or late", () => {
  const row = (cls, words) => '<div class="r is-next" data-id="s2"><div class="r-nx"><span class="r-nw">Next</span><b class="' + cls + '">' + words + '</b><i class="r-in">in 4 min</i></div></div>';
  const bare = '<div class="r is-next" data-id="s2"><div class="r-nx"><span class="r-nw">Next</span><b class="r-lv"></b><i class="r-in">in 4 min</i></div></div>';
  assert.equal(row("r-lv", "Leave by 12:50").replace(LEAD, "$1$2$3"), bare);
  assert.equal(row("r-lv is-close", "Leave now").replace(LEAD, "$1$2$3"), bare);
  assert.equal(row("r-lv is-late", "About 4 min late").replace(LEAD, "$1$2$3"), bare);
  assert.ok(/lead\.className !== next\.className\) lead\.className = next\.className/.test(src), "the kept row takes the new class");
});

test("from cutting it close to late, a minute on: the row is kept and its line swaps is-close for is-late", async () => {
  await import("./stand-in-dom.mjs");
  const { ticketEl } = await import("../js/views/ticket.js");
  const { hereLine } = await import("../js/plan.js");
  // A made-up stop at 14:00, 0.8 mi along the grid (20 min walk): 13:38 is close, 13:41 is late.
  const stop = { id: "s2", date: "2037-12-28", time: "14:00", title: "A made-up stop", lat: 41.8826, lng: -87.6233 };
  const here = { lat: stop.lat + 1350 / 111320, lng: stop.lng, acc: 10 };
  const page = (minutes) => {
    const hereNext = hereLine(stop, minutes, here);
    return ticketEl({ day: { date: stop.date, city: "Old Town", title: "A day" }, number: 1, count: 1, state: "today", header: { line: null, city: "Old Town", route: null, title: "A day" }, stops: [stop], stays: [], total: 0, stay: null, nextId: "s2", minutes, hereNext, tripName: "Test trip" }).querySelector(".is-next .r-lv");
  };
  const close = page(13 * 60 + 38);
  const late = page(13 * 60 + 41);
  assert.equal(close.className, "r-lv is-close");
  assert.equal(late.className, "r-lv is-late");
  assert.equal(close.textContent, "Leave now. 2 min to spare");
  assert.equal(late.textContent, "About 1 min late. Leave now");
});
