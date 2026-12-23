// Version 13, the newspaper (the owner's pick C1 in black and red, 2026-12-22): a day is a page, not a
// transfer slip. Drawn into the stand-in page; how it looks on screen is css/look-sunday.css and
// tests/e2e/newspaper.e2e.cjs. Made-up days, stops, people and codes.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
  sunset: "16:27",
  rate: "$1 USD = C$1.39",
  ...over,
});
// Without the marks that hold words together on a line (js/format.js held, tests/held.test.js).
const text = (n) => (n ? n.textContent.replace(/\u00a0/g, " ").replace(/\u2060/g, "") : null);
const kids = (n) => n.children.map((c) => c.className.split(" ")[0]);
// A ticket mark's words, without its seal's letters.
const words = (m) => (m ? text(m.querySelector(".wh-w") || m) : null);
// What the page prints, section by section (lane D): each section's parts in order.
const parts = (tk) => tk.children.flatMap((sec) => kids(sec));

test("the day's top (version 16): nothing over the stops; the heading is the date and the owner's words for the day, and only those", () => {
  const tk = ticketEl(model({ day: { date: "2037-12-28", city: "Old Town", title: "A walk + a museum + a show", main: " Museum day " } }));
  assert.deepEqual(kids(tk.children[0]), ["tk-head"], "the head is the heading alone");
  assert.equal(text(tk.querySelector(".tk-day")), "Mon Dec 28 Museum day");
  assert.equal(tk.querySelector(".tk-day").tag, "h2");
  // No name typed: the date alone. Never a place, a route, the day's title or a stop's name in its stead.
  assert.equal(text(ticketEl(model()).querySelector(".tk-day")), "Mon Dec 28");
  for (const c of ["tk-band", "tk-kick", "num", "tk-route", "tk-title", "tk-facts", "d-welcome"]) assert.equal(tk.querySelectorAll("." + c).length, 0, c);
});

test("the heading is never made from the plan: js/views/ticket.js reads no place, route or title of the day", () => {
  const src = readFileSync(new URL("../js/views/ticket.js", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "");
  for (const w of [/from_?[eE]n\b/, /to_?[eE]n\b/, /\.city\b/, /\bh\.title\b/, /\bday\.title\b/, /\.route\b/]) assert.doesNotMatch(src, w);
  const at = src.indexOf('"tk-head"');
  assert.ok(at > 0);
  assert.doesNotMatch(src.slice(at, src.indexOf("secHead.append", at)), /stop/, "nor a stop's name");
});

test("the facts are one quiet line at the end of the page, after Tonight: sunset, the two clocks, the dollar", () => {
  const live = { here: "Chicago 12:40", home: "Toronto 13:40" };
  const tk = ticketEl(model({ stay: { id: "st1", name: "The Test Inn" } }), live);
  const last = tk.children[tk.children.length - 1];
  assert.equal(last.className, "d-sec d-facts");
  assert.deepEqual(last.querySelector(".tk-quiet").children.map((n) => n.className + ": " + text(n)), ["tk-sun: Sunset 16:27", "tk-here: Chicago 12:40", "tk-home: Toronto 13:40", "tk-rate: $1 USD = C$1.39"]);
  // The day's spending joins it only when there is some (never while Money is hidden: days.js total 0); no counts of anything.
  assert.match(text(ticketEl(model({ total: 1200 }), live).querySelector(".tk-spent")), /^US\$12\.00 spent$/);
  assert.doesNotMatch(text(tk), /\d+ stops?\b|\d+ bookings?\b|\bNight \d/);
  // A look-only link: no dollar and no spending. Nothing at all: no empty line.
  assert.equal(ticketEl(model({ viewer: true, total: 1200 }), live).querySelectorAll(".tk-rate, .tk-spent").length, 0);
  assert.equal(ticketEl(model({ sunset: "", rate: "" })).querySelector(".d-facts").children.length, 0);
});

test("the slip is gone: no vertical date, no perforation, no fare box, no foot, no punch, no meal strip", () => {
  const tk = ticketEl(model({ meals: [{ meal: "lunch", status: "", time: "", name: "A diner", picks: [{ name: "A diner", order: "", walk: "" }] }], mealNow: { next: "lunch", past: [] } }));
  for (const c of ["tk-vd", "tk-perf", "tk-kind", "tk-foot", "tk-date", "tk-stampline", "r-hole", "ms", "insp"]) assert.equal(tk.querySelectorAll("." + c).length, 0, c);
  assert.deepEqual(parts(tk), ["tk-head", "d-part", "d-part", "d-part", "tk-add", "tk-quiet"]);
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
  // Used: its stub is (days.js sets used from stubUsed, review item 1).
  const tk = ticketEl(model({ tix: { ...tix, s1: { ...tix.s1, used: true } } }));
  const marks = tk.querySelectorAll(".tk-mark").map(words);
  assert.deepEqual(marks, ["Ticket used", "Booked · TEST12"]);
  const ahead = ticketEl(model({ tix, state: "ahead", nextId: null, minutes: null })).querySelectorAll(".tk-mark").map(words);
  assert.deepEqual(ahead, ["Yours · on this phone", "Booked · TEST12"]);
});

test("meals are rows among the stops, in time order, with their first pick", () => {
  const meals = [
    { meal: "breakfast", status: "included", time: "07:00", name: "", picks: [] },
    { meal: "lunch", status: "", time: "", name: "Corner Griddle", picks: [{ name: "Corner Griddle", order: "The house special", walk: "8 min" }] },
    { meal: "dinner", status: "", time: "", name: "Noodle Bar", picks: [{ name: "Noodle Bar", order: "", walk: "" }] },
  ];
  const tk = ticketEl(model({ meals, mealNow: { next: "lunch", past: ["breakfast"] } }));
  // In their sheets (lane D): breakfast and the walk in the morning, lunch and the plaza after noon, dinner and the show at night.
  const all = tk.querySelectorAll(".rows").flatMap((r) => r.children);
  const order = all.map((n) => n.dataset.id || n.dataset.meal);
  assert.deepEqual(order, ["breakfast", "s1", "lunch", "s2", "dinner", "s3"]);
  const lunch = all[2];
  assert.equal(lunch.tag, "button");
  assert.equal(text(lunch.querySelector(".r-ml-l")), "Lunch");
  assert.equal(text(lunch.querySelector(".r-ml-k")), "Suggestion");
  assert.equal(text(lunch.querySelector(".r-ml-n")), "SuggestionCorner Griddle");
  // The name's last word goes with the leader and the count's room; the words before it have the whole width.
  assert.equal(text(lunch.querySelector(".r-ml-n .r-ml-z")), "Griddle");
  assert.equal(all[4].querySelector(".r-ml-z").textContent, "Bar");
  assert.equal(text(lunch.querySelector(".r-ml-s")), "The house special. 8 min.");
  const breakfast = all[0];
  assert.equal(breakfast.tag, "div", "a meal with nothing to pick opens nothing");
  assert.ok(breakfast.className.split(" ").includes("is-done"));
});

test("your next ticket is a block before the rows; Before you go is one line, a button, after the first sheet of stops", () => {
  const tk = ticketEl(model({ nt: { id: "s3", label: "Your next ticket", title: "Late show", line: "20:00 · Seat 4", aria: "Show your ticket: Late show" } }));
  const nt = tk.querySelector(".tk-nt");
  assert.equal(nt.dataset.stop, "s3");
  assert.equal(text(nt), "Your next ticketLate show20:00 · Seat 4Show");
  assert.deepEqual(parts(tk).slice(0, 4), ["tk-head", "tk-nt", "d-part", "d-part"]);
  const ahead = (before, over = {}) => ticketEl(model({ state: "ahead", nextId: null, number: 1, before, ...over }));
  const first = ahead({ open: 3, due: "Sat Dec 5", late: false });
  assert.deepEqual(kids(first.querySelector(".d-later")), ["d-part", "tk-pre", "d-part", "d-part", "tk-add"]);
  const pre = first.querySelector(".tk-pre");
  assert.equal(pre.tag, "button");
  assert.equal(text(pre), "Before you go. 3 bookings still open First due Sat Dec 5›");
  assert.ok(pre.children[0].className.split(" ").includes("vh"), "its label is for a screen reader");
  assert.equal(pre.children[pre.children.length - 1].at["aria-hidden"], "true");
  assert.equal(text(ahead({ open: 1, due: "Sat Dec 5", late: true }).querySelector(".tk-pre")), "Before you go. 1 booking still open First was due Sat Dec 5›");
  assert.equal(text(ahead({ open: 2, due: "", late: false }).querySelector(".tk-pre")), "Before you go. 2 bookings still open›");
  // A first day with nothing planned yet: after its one line.
  assert.deepEqual(kids(ahead({ open: 2, due: "" }, { stops: [] }).querySelector(".d-later")), ["rows", "tk-pre", "tk-add"]);
  // A look-only link: neither.
  const v = ticketEl(model({ viewer: true, nt: { id: "s3", label: "x", title: "y", line: "" }, before: { open: 1, due: "" } }));
  assert.equal(v.querySelectorAll(".tk-nt").length + v.querySelectorAll(".tk-pre").length, 0);
});

test("Tonight: the stay's name and what the card holds; which night of how many is the hotel card's to say", () => {
  const tk = ticketEl(model({ stay: { id: "st1", name: "The Test Inn" } }));
  const st = tk.querySelector(".tk-stay");
  assert.equal(st.dataset.stay, "st1");
  assert.equal(text(st.querySelector(".tk-stay-l")), "Tonight");
  assert.equal(text(st.querySelector(".tk-stay-w")), "The Test Inn. Address, map and compass.");
  const v = ticketEl(model({ viewer: true, stay: { id: "st1", name: "The Test Inn" } })).querySelector(".tk-stay");
  assert.equal(v.tag, "div");
  assert.equal(text(v.querySelector(".tk-stay-w")), "The Test Inn.");
});

test("the next stop says how its ticket or booking stands, as every other stop does (review I1)", () => {
  const mark = (t) => words(ticketEl(model({ tix: { s2: t } })).querySelector(".is-next .tk-mark"));
  assert.equal(mark({ kind: "pics", label: "Ticket", saved: true, whose: { kind: "mine", seat: "14C", count: 1 } }), "Yours · 14C");
  assert.equal(mark({ kind: "pics", label: "Ticket", saved: false, whose: { kind: "mine", seat: "", count: 1 } }), "Yours · needs signal once");
  assert.equal(mark({ kind: "pics", label: "Ticket", saved: false }), "Ticket · needs signal once");
  assert.equal(mark({ kind: "pics", label: "Ticket", saved: true, whose: { kind: "none", seat: "", count: 0 } }), "None for you yet");
  assert.equal(mark({ kind: "bk", bk: { n: 0, saved: true, ref: "TEST34", name: "" } }), "Booked · TEST34");
  assert.equal(mark({ kind: "bk", other: "Aron", bk: { n: 0, saved: true, ref: "TEST34", name: "" } }), "Aron’s booking · TEST34");
  assert.equal(mark({ kind: "bk", other: "Aron", bk: { n: 2, saved: true, ref: "", name: "" } }), "Aron’s booking · 2 pages");
  assert.equal(mark({ kind: "bk", other: "Aron", bk: { n: 0, saved: true, ref: "", name: "" } }), "Aron’s booking");
  assert.equal(mark({ kind: "bk", later: "boarding", bk: { n: 0, saved: true, ref: "", name: "" } }), "Boarding pass comes at check-in");
});

test("the page's sections are real elements, always there, in order: head, next, later, tonight, facts; the foot is the page's (lane D)", () => {
  const secs = (tk) => tk.children.map((c) => String(c.tagName || c.tag).toLowerCase() + "." + c.className);
  const want = ["section.d-sec d-head", "section.d-sec d-next", "section.d-sec d-later", "section.d-sec d-tonight", "section.d-sec d-facts"];
  const stay = { id: "st1", name: "The Test Inn" };
  // A normal day, with your next ticket and tonight's stay.
  const day = ticketEl(model({ stay, nt: { id: "s3", label: "Your next ticket", title: "Late show", line: "20:00", aria: "" } }));
  assert.deepEqual(secs(day), want);
  assert.deepEqual(kids(day.querySelector(".d-head")), ["tk-head"]);
  assert.deepEqual(kids(day.querySelector(".d-next")), ["tk-nt"]);
  assert.deepEqual(kids(day.querySelector(".d-later")), ["d-part", "d-part", "d-part", "tk-add"]);
  assert.deepEqual(kids(day.querySelector(".d-tonight")), ["tk-stay"]);
  assert.ok(day.querySelector(".d-later").querySelector(".is-next"), "the next stop is among the day's rows");
  // An empty day: every section still there, the empty ones with nothing in them.
  const empty = ticketEl(model({ stops: [], nextId: null }));
  assert.deepEqual(secs(empty), want);
  assert.equal(empty.querySelector(".d-next").children.length + empty.querySelector(".d-tonight").children.length, 0);
  assert.equal(text(empty.querySelector(".d-later").querySelector(".r-none")), "Nothing planned yet.");
  // The evening before: its strip is in the next section, before the day's rows.
  const eve = ticketEl(model({ eve: { date: "2037-12-27", stops: [stop("e1", "21:00", "Late arrival", { date: "2037-12-27" })] } }));
  assert.deepEqual(secs(eve), want);
  assert.ok(kids(eve.querySelector(".d-next")).includes("eve"), "the eve strip is in the next section");
  // New Year's Day.
  const ny = ticketEl(model({ day: { date: "2038-01-01", city: "Old Town", title: "" }, stops: [stop("n1", "11:00", "Brunch", { date: "2038-01-01" })], nextId: "n1", minutes: 9 * 60 }));
  assert.deepEqual(secs(ny), want);
});

test("a closed stop's row says whose its ticket is, as version 12 did: a seal (your picture when there is one) and Yours, All of us or None for you yet, and a page count", () => {
  const at = (t, over = {}) => ticketEl(model({ state: "ahead", nextId: null, minutes: null, tix: { s1: t }, ...over })).querySelectorAll(".r").find((r) => r.dataset.id === "s1").querySelector(".tk-mark");
  const pic = { kind: "pics", label: "Ticket", saved: true };
  // Yours: your seal, with your picture from its blob: address.
  const mine = at({ ...pic, whose: { kind: "mine", seat: "", count: 1 }, seal: { name: "Test Person", url: "blob:test/1" } });
  assert.equal(words(mine), "Yours · on this phone");
  assert.ok(mine.querySelector(".is-me"), "your seal");
  assert.equal(mine.querySelector(".has-pic").querySelector("img").src, "blob:test/1", "your picture in the seal");
  assert.equal(words(at({ ...pic, whose: { kind: "mine", seat: "Row 4", count: 1 } })), "Yours · Row 4");
  // For everyone: one code, a code beside codes of their own, and pages.
  const all = at({ ...pic, whose: { kind: "all", seat: "", count: 0 } });
  assert.equal(words(all), "One code for all of us");
  assert.ok(all.querySelector(".is-all"), "the all-of-us seal");
  assert.equal(words(at({ ...pic, whose: { kind: "all", seat: "", count: 2 } })), "A code for all of us");
  assert.equal(words(at({ ...pic, kind: "pages", label: "2 pages", whose: { kind: "all", seat: "", count: 0 } })), "2 pages for all of us");
  // Only others have codes: a dashed seal.
  const none = at({ ...pic, whose: { kind: "none", seat: "", count: 0 } });
  assert.equal(words(none), "None for you yet");
  assert.ok(none.querySelector(".is-none"));
  // A ticket with no one's name on it keeps its plain words.
  assert.equal(words(at({ ...pic })), "Ticket on this phone");
});

test("a stop gone by whose ticket is not on this phone says it needs signal, as version 12 did, never Ticket used", () => {
  const at = (t) => words(ticketEl(model({ tix: { s1: t } })).querySelectorAll(".r").find((r) => r.dataset.id === "s1").querySelector(".tk-mark"));
  assert.equal(at({ kind: "pics", label: "Ticket", saved: false, whose: { kind: "mine", seat: "", count: 1 } }), "Yours · needs signal once");
  assert.equal(at({ kind: "pics", label: "Ticket", saved: false, whose: { kind: "all", seat: "", count: 0 } }), "All of us · needs signal once");
  assert.equal(at({ kind: "pics", label: "Ticket", saved: false }), "Ticket · needs signal once");
  // On the phone, and its stub used, it is used.
  assert.equal(at({ kind: "pics", label: "Ticket", saved: true, used: true, whose: { kind: "mine", seat: "", count: 1 } }), "Ticket used");
  assert.equal(at({ kind: "pics", label: "Ticket", saved: false, used: true }), "Ticket · needs signal once");
});

test("Tonight says whether the booking's pages are on this phone or need signal once; of a number alone it says nothing (the hotel card does)", () => {
  const stay = { id: "st1", name: "The Test Inn" };
  const words = (tag) => text(ticketEl(model({ stay, stayTag: tag })).querySelector(".tk-stay-w"));
  const night = { state: "on", n: 3, total: 6 };
  assert.equal(words({ kind: "pics", saved: true, ...night }), "The Test Inn. Booking on this phone. Address, map and compass.");
  assert.equal(words({ kind: "pics", saved: false, ...night }), "The Test Inn. Booking needs signal once. Address, map and compass.");
  assert.equal(words({ kind: "bk", ...night }), "The Test Inn. Address, map and compass.");
  // A look-only link: none of it.
  assert.equal(text(ticketEl(model({ viewer: true, stay, stayTag: { kind: "pics", saved: true, ...night } })).querySelector(".tk-stay-w")), "The Test Inn.");
});

// Lane D, the menu's structure (the owner's pick, 2026-12-22: menu B).
test("the day's rows are in sheets with their own heads, Morning, Afternoon, Evening, only those with rows; Add a stop after them", () => {
  const tk = ticketEl(model());
  const later = tk.querySelector(".d-later");
  assert.deepEqual(kids(later), ["d-part", "d-part", "d-part", "tk-add"]);
  const parts = later.querySelectorAll(".d-part");
  assert.deepEqual(parts.map((p) => [p.dataset.part, text(p.querySelector(".d-part-h")), p.querySelector(".rows").children.map((r) => r.dataset.id)]), [
    ["morning", "Morning", ["s1"]],
    ["afternoon", "Afternoon", ["s2"]],
    ["evening", "Evening", ["s3"]],
  ]);
  assert.equal(parts[0].querySelector(".d-part-h").tag, "h3");
  // The next stop stays in its own sheet, in its place.
  assert.ok(parts[1].querySelector(".is-next"));
  // A day with only an evening: one sheet.
  const one = ticketEl(model({ stops: [stop("e1", "19:00", "Dinner show")], nextId: "e1" })).querySelector(".d-later");
  assert.deepEqual(one.querySelectorAll(".d-part").map((p) => p.dataset.part), ["evening"]);
  // An empty day: no sheet, its one line.
  const empty = ticketEl(model({ stops: [], nextId: null })).querySelector(".d-later");
  assert.equal(empty.querySelectorAll(".d-part").length, 0);
  assert.equal(text(empty.querySelector(".r-none")), "Nothing planned yet.");
});

test("a row's head line: the time at its right as well (.r-tm, read once, from .r-t), then the name, last; the dotted leader is the look's (.r-n::after)", () => {
  const r = ticketEl(model()).querySelectorAll(".r").find((x) => x.dataset.id === "s1");
  const n = r.querySelector(".r-n");
  assert.deepEqual(n.children.map((c) => c.className), ["r-tm"]);
  assert.equal(text(n.querySelector(".r-tm")), "09:00");
  assert.equal(n.querySelector(".r-tm").at["aria-hidden"], "true");
  assert.equal(typeof n.lastChild === "string" ? n.lastChild : n.lastChild.textContent, "Morning walk", "the name is the line's last text, as before");
  assert.equal(text(r.querySelector(".r-t")), "09:00");
  // No time: nothing at the right.
  const u = ticketEl(model({ stops: [stop("u1", "", "Free time")], nextId: null, state: "ahead", minutes: null })).querySelectorAll(".r").find((x) => x.dataset.id === "u1");
  assert.equal(u.querySelector(".r-n").querySelectorAll(".r-tm").length, 0);
});

test("a ticket line says whose and how it stands as data too, for the look: data-whose mine/all/none, data-state here/signal/used", () => {
  const at = (t, over = {}) => ticketEl(model({ tix: { s1: t }, ...over })).querySelectorAll(".r").find((r) => r.dataset.id === "s1").querySelector(".tk-mark");
  const pic = { kind: "pics", label: "Ticket", saved: true };
  const ahead = { state: "ahead", nextId: null, minutes: null };
  const d = (m) => [m.dataset.whose || "", m.dataset.state || ""];
  assert.deepEqual(d(at({ ...pic, whose: { kind: "mine", seat: "", count: 1 } }, ahead)), ["mine", "here"]);
  assert.deepEqual(d(at({ ...pic, saved: false, whose: { kind: "all", seat: "", count: 0 } }, ahead)), ["all", "signal"]);
  assert.deepEqual(d(at({ ...pic, whose: { kind: "none", seat: "", count: 0 } }, ahead)), ["none", "here"]);
  assert.deepEqual(d(at({ ...pic, used: true, whose: { kind: "mine", seat: "", count: 1 } })), ["mine", "used"], "its stub is used");
  assert.deepEqual(d(at({ ...pic, whose: { kind: "mine", seat: "", count: 1 } })), ["mine", "here"], "s1 has gone by today, its stub not used yet");
  assert.deepEqual(d(at({ ...pic, saved: false, used: true, whose: { kind: "mine", seat: "", count: 1 } })), ["mine", "signal"], "not on the phone: not used");
  assert.deepEqual(d(at({ ...pic }, ahead)), ["", "here"]);
});

test("review item 1: a ticket is used only once its stub is (2 h after, days.js sets tix.used from stubUsed); a stop just gone by keeps its seat (a late flight)", () => {
  const mine = { kind: "pics", label: "Ticket", saved: true, whose: { kind: "mine", seat: "12A", count: 1 } };
  const row = (t) => ticketEl(model({ tix: { s1: t } })).querySelectorAll(".r").find((r) => r.dataset.id === "s1");
  const gone = row(mine);
  assert.ok(gone.className.split(" ").includes("is-done"), "s1 has gone by today");
  const m = gone.querySelector(".tk-mark");
  assert.equal(words(m), "Yours · 12A", "the seat stays while the stub is not used");
  assert.equal(m.dataset.state, "here");
  const used = row({ ...mine, used: true }).querySelector(".tk-mark");
  assert.equal(words(used), "Ticket used");
  assert.equal(used.dataset.state, "used");
  // Not on this phone says so even when used: signal first.
  assert.equal(row({ ...mine, saved: false, used: true }).querySelector(".tk-mark").dataset.state, "signal");
});

test("the next stop's leave-by line: plain, cutting it close (is-close) or late (is-late), never both", () => {
  const lv = (hereNext) => ticketEl(model({ hereNext })).querySelector(".is-next .r-lv").className;
  const dist = "0.8 mi · 20 min walk";
  assert.equal(lv(null), "r-lv", "today's line, no position");
  assert.equal(lv({ dist, lead: "Leave by 12:50, in 10 min.", late: false, close: false }), "r-lv");
  assert.equal(lv({ dist, lead: "Leave now. 3 min to spare.", late: false, close: true }), "r-lv is-close");
  assert.equal(lv({ dist, lead: "About 4 min late. Leave now.", late: true, close: false }), "r-lv is-late");
  // Late wins should a caller ever say both.
  assert.equal(lv({ dist, lead: "About 4 min late. Leave now.", late: true, close: true }), "r-lv is-late");
});
