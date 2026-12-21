// The transfer look (Mo's picks, 2026-12-21): a day is one transfer slip with
// its date large and vertical down a left column, "No. 3 of 7" on its top
// line, and only the next stop punched. Drawn into the stand-in page; how it
// looks on screen is css/days.css.
import test from "node:test";
import assert from "node:assert/strict";
import "./stand-in-dom.mjs";
import { ticketEl, slipDate } from "../js/views/ticket.js";

const stop = (id, time, title) => ({ id, date: "2037-12-28", time, title });
const model = (over = {}) => ({
  day: { date: "2037-12-28", city: "Chicago", title: "Lincoln Park" },
  number: 3,
  count: 7,
  state: "today",
  header: { line: null, city: "Chicago", route: null, title: "Lincoln Park" },
  stops: [stop("s1", "09:00", "Skydeck"), stop("s2", "12:00", "Lunch"), stop("s3", "14:00", "Zoo")],
  stays: [],
  total: 0,
  mark: "TEST",
  stay: null,
  nextId: "s2",
  minutes: 600,
  toGo: 0,
  tripName: "Test trip",
  viewer: true,
  ...over,
});
const text = (n) => (n ? n.textContent : null);

test("the slip's date reads DEC 28, and nothing for a date that is not one", () => {
  assert.equal(slipDate("2037-12-28"), "DEC 28");
  assert.equal(slipDate("2038-01-01"), "JAN 1");
  assert.equal(slipDate("pre"), "");
  assert.equal(slipDate("<b>"), "");
});

test("a day is one slip: the vertical date column, hidden from a screen reader, and No. 3 of 7", () => {
  const tk = ticketEl(model());
  assert.ok(tk.classList && tk.className.split(" ").includes("has-vd"));
  const vd = tk.querySelector(".tk-vd");
  assert.equal(text(vd), "DEC 28");
  assert.equal(vd.at["aria-hidden"], "true");
  assert.equal(tk.children.at(-1), vd, "drawn last: the band stays the slip's first child");
  assert.equal(tk.children[0].className, "tk-band");
  assert.equal(text(tk.querySelector(".num")), "No. 3 of 7");
});

test("only the next stop is punched", () => {
  const tk = ticketEl(model());
  const holes = tk.querySelectorAll(".r-hole");
  assert.equal(holes.length, 1);
  assert.equal(holes[0].parent.dataset.id, "s2");
  assert.equal(holes[0].at["aria-hidden"], "true");
  // Not today: no next stop, no punch.
  assert.equal(ticketEl(model({ state: "ahead", nextId: null })).querySelectorAll(".r-hole").length, 0);
});
