// Version 13, the newspaper (the owner's pick C1 in black and red, 2026-12-22): a day is a page, not a
// transfer slip. Drawn into the stand-in page; how it looks on screen is css/look-sunday.css and
// tests/e2e/newspaper.e2e.cjs. Made-up days, stops, people and codes.
import test from "node:test";
import assert from "node:assert/strict";
import "./stand-in-dom.mjs";
import { ticketEl } from "../js/views/ticket.js";

const stop = (id, time, title, more = {}) => ({ id, date: "2037-12-28", time, title, ...more });
const model = (over = {}) => ({
  day: { date: "2037-12-28", city: "Old Town", title: "A walk + a museum + a show" },
  number: 3,
  count: 7,
  state: "today",
  header: { line: null, city: "Old Town", route: null, title: "A walk + a museum + a show" },
  stops: [
    stop("s1", "09:00", "Morning walk"),
    stop("s2", "13:00", "Daley Plaza", { gettingThere: "Blue Line, the sign says Forest Park.", detail: "Meet by the fountain." }),
    stop("s3", "20:00", "Late show", { fixed: true }),
  ],
  stays: [],
  total: 0,
  stay: null,
  nextId: "s2",
  minutes: 12 * 60 + 40,
  tripName: "Test trip",
  sunset: "16:27",
  rate: "$1 USD = C$1.39",
  night: "Night 3 of 6",
  ...over,
});
const text = (n) => (n ? n.textContent : null);
const kids = (n) => n.children.map((c) => c.className.split(" ")[0]);

test("the page's head: a red kicker and No. 3 of 7, the title, the dateline and the day's sentence, the facts and the quiet line", () => {
  const tk = ticketEl(model(), { home: "Toronto 13:40" });
  assert.equal(tk.children[0].className, "tk-band");
  assert.equal(text(tk.querySelector(".tk-kick")), "Today · Monday");
  assert.equal(text(tk.querySelector(".num")), "No. 3 of 7");
  assert.equal(text(tk.querySelector(".tk-route")), "Old Town");
  assert.equal(text(tk.querySelector(".dl")), "Chicago, Dec. 28");
  assert.equal(text(tk.querySelector(".tk-title")), "Chicago, Dec. 28 A walk, a museum and a show. Late show at 20:00.");
  assert.deepEqual(tk.querySelector(".tk-facts").children.map(text), ["3 stops", "Night 3 of 6"]);
  assert.deepEqual(tk.querySelector(".tk-quiet").children.map(text), ["Sunset 16:27", "Toronto 13:40", "$1 USD = C$1.39"]);
});

test("a journey's title has its two places and a red arrow", () => {
  // The Sheet's city in the title's slot, its own title in the sentence (the approved drawing, n-1-pre and n-2-day-1310).
  const tk = ticketEl(model({ number: 1, day: { date: "2037-12-28", city: "Home → Chicago (Test Area)", title: "Arrive + a first walk" }, header: { line: null, city: "Home → Chicago (Test Area)", route: null, title: "Arrive + a first walk" } }));
  assert.equal(text(tk.querySelector(".tk-route")), "Home → Chicago (Test Area)");
  assert.match(text(tk.querySelector(".tk-title")), / Arrive and a first walk\. /);
  assert.equal(tk.querySelector(".tk-arr").at["aria-label"], "to");
  assert.equal(text(tk.querySelector(".tk-kick")), "Arrival day · Monday");
});

test("the slip is gone: no vertical date, no perforation, no fare box, no foot, no punch, no meal strip", () => {
  const tk = ticketEl(model({ meals: [{ meal: "lunch", status: "", time: "", name: "A diner", picks: [{ name: "A diner", order: "", walk: "" }] }], mealNow: { next: "lunch", past: [] } }));
  for (const c of ["tk-vd", "tk-perf", "tk-kind", "tk-foot", "tk-date", "tk-stampline", "r-hole", "ms", "insp"]) assert.equal(tk.querySelectorAll("." + c).length, 0, c);
  assert.deepEqual(kids(tk), ["tk-band", "tk-head", "rows", "tk-add"]);
});

test("today's next stop: Next printed once, the leave-by time, the way there, its history line and two keys", () => {
  const tk = ticketEl(model());
  const next = tk.querySelectorAll(".is-next");
  assert.equal(next.length, 1);
  const r = next[0];
  assert.equal(r.dataset.id, "s2");
  assert.equal(text(r.querySelector(".r-nw")), "Next");
  assert.equal(text(r.querySelector(".r-lv")), "");
  // "Next, in 20 min." has no leave-by part: the red part is empty and the time left follows.
  assert.equal(text(r.querySelector(".r-in")), "in 20 min");
  assert.equal(tk.querySelectorAll(".tag").length, 0, "no Next tag on the name");
  assert.equal(text(r.querySelector(".r-way")), "Blue Line, the sign says Forest Park.");
  assert.match(text(r.querySelector(".nug")), /Picasso/);
  const keys = r.querySelector(".r-keys");
  assert.deepEqual(keys.children.map(text), ["Directions", "Open the stop"]);
  assert.equal(keys.parent, r, "the keys stand outside the row's role=button");
  // No other row prints its way there or its keys.
  assert.equal(tk.querySelectorAll(".r-way").length, 1);
  assert.equal(tk.querySelectorAll(".r-keys").length, 1);
});

test("with its ticket on the phone the next stop's first key is Show ticket", () => {
  const tix = { s2: { kind: "pics", label: "Ticket", saved: true, whose: { kind: "mine", seat: "", count: 1 } } };
  const r = ticketEl(model({ tix })).querySelector(".is-next");
  assert.deepEqual(r.querySelector(".r-keys").children.map(text), ["Show ticket", "Directions"]);
});

test("the next stop leaves its history line off when the stop before it printed the same one", () => {
  const stops = [stop("a", "12:00", "Cloud Gate"), stop("b", "16:30", "Skating by Cloud Gate")];
  const tk = ticketEl(model({ stops, nextId: "b", minutes: 15 * 60 }));
  assert.equal(tk.querySelector(".is-next").querySelectorAll(".nug").length, 0);
});

test("the ticket marks under a stop's name are plain words", () => {
  const tix = {
    s1: { kind: "pics", label: "Ticket", saved: true, whose: { kind: "mine", seat: "", count: 1 } },
    s3: { kind: "bk", bk: { n: 0, saved: true, ref: "TEST12", name: "" } },
  };
  const tk = ticketEl(model({ tix }));
  const marks = tk.querySelectorAll(".tk-mark").map(text);
  assert.deepEqual(marks, ["Ticket used", "Booked · TEST12"]);
  const ahead = ticketEl(model({ tix, state: "ahead", nextId: null, minutes: null })).querySelectorAll(".tk-mark").map(text);
  assert.deepEqual(ahead, ["Ticket on this phone", "Booked · TEST12"]);
});

test("meals are rows among the stops, in time order, with their first pick", () => {
  const meals = [
    { meal: "breakfast", status: "included", time: "07:00", name: "", picks: [] },
    { meal: "lunch", status: "", time: "", name: "Corner Griddle", picks: [{ name: "Corner Griddle", order: "The house special", walk: "8 min" }] },
    { meal: "dinner", status: "", time: "", name: "Noodle Bar", picks: [{ name: "Noodle Bar", order: "", walk: "" }] },
  ];
  const tk = ticketEl(model({ meals, mealNow: { next: "lunch", past: ["breakfast"] } }));
  const order = tk.querySelector(".rows").children.map((n) => n.dataset.id || n.dataset.meal);
  assert.deepEqual(order, ["breakfast", "s1", "lunch", "s2", "dinner", "s3"]);
  const lunch = tk.querySelector(".rows").children[2];
  assert.equal(lunch.tag, "button");
  assert.equal(text(lunch.querySelector(".r-ml-l")), "Lunch");
  assert.equal(text(lunch.querySelector(".r-ml-n")), "Corner Griddle");
  assert.equal(text(lunch.querySelector(".r-ml-s")), "The house special. 8 min.");
  const breakfast = tk.querySelector(".rows").children[0];
  assert.equal(breakfast.tag, "div", "a meal with nothing to pick opens nothing");
  assert.ok(breakfast.className.split(" ").includes("is-done"));
});

test("your next ticket and Before you go are blocks in the page, before the rows", () => {
  const tk = ticketEl(model({ nt: { id: "s3", label: "Your next ticket", title: "Late show", line: "20:00 · Seat 4", aria: "Show your ticket: Late show" } }));
  const nt = tk.querySelector(".tk-nt");
  assert.equal(nt.dataset.stop, "s3");
  assert.equal(text(nt), "Your next ticketLate show20:00 · Seat 4Show");
  assert.deepEqual(kids(tk).slice(0, 4), ["tk-band", "tk-head", "tk-nt", "rows"]);
  const pre = ticketEl(model({ state: "ahead", nextId: null, number: 1, before: { open: 3, due: "Sat Dec 5", late: false } })).querySelector(".tk-pre");
  assert.equal(text(pre), "Before you go3 bookings still openThe first one is due Sat Dec 5.Open the to-do list");
  // A look-only link: neither.
  const v = ticketEl(model({ viewer: true, nt: { id: "s3", label: "x", title: "y", line: "" }, before: { open: 1, due: "" } }));
  assert.equal(v.querySelectorAll(".tk-nt").length + v.querySelectorAll(".tk-pre").length, 0);
});

test("Tonight: the stay's name, its night, and what the card holds", () => {
  const tk = ticketEl(model({ stay: { id: "st1", name: "The Test Inn" } }));
  const st = tk.querySelector(".tk-stay");
  assert.equal(st.dataset.stay, "st1");
  assert.equal(text(st.querySelector(".tk-stay-l")), "Tonight");
  assert.equal(text(st.querySelector(".tk-stay-w")), "The Test Inn. Night 3 of 6. Address, map and compass.");
  const v = ticketEl(model({ viewer: true, stay: { id: "st1", name: "The Test Inn" } })).querySelector(".tk-stay");
  assert.equal(v.tag, "div");
  assert.equal(text(v.querySelector(".tk-stay-w")), "The Test Inn. Night 3 of 6.");
});
