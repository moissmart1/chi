// Version 13, part 2: a stop opens as a page of its own (js/views/ticket.js stopPageEl), not a row that
// grows. Drawn into the stand-in page; how it looks is css/look-sunday.css and tests/e2e/stoppage.e2e.cjs.
// Made-up stops, times, people and codes; real public Chicago places only.
import test from "node:test";
import assert from "node:assert/strict";
import "./stand-in-dom.mjs";
import { ticketEl, stopPageEl } from "../js/views/ticket.js";

const stop = (id, time, title, more = {}) => ({ id, date: "2037-12-28", time, title, ...more });
const NEXT = stop("s2", "14:00", "Picasso sculpture", {
  place: "Daley Plaza",
  gettingThere: "Blue Line, the sign says Forest Park.",
  detail: "Meet by the fountain.",
  note: "Bring the small bag.",
  photo: "https://upload.wikimedia.org/test/plaza.jpg",
});
const stops = [stop("s1", "09:00", "Morning walk"), NEXT, stop("s3", "20:00", "Late show", { fixed: true })];
const model = (over = {}) => ({
  day: { date: "2037-12-28", city: "Loop", title: "A walk + a show" },
  number: 3,
  count: 7,
  state: "today",
  header: { line: null, city: "Loop", route: null, title: "A walk + a show" },
  stops,
  stays: [],
  total: 0,
  stay: null,
  nextId: "s2",
  minutes: 13 * 60 + 10,
  today: "2037-12-28",
  tripName: "Test trip",
  ...over,
});
const mine = { kind: "one", label: "1 code", saved: true, bk: null, later: "", whose: { kind: "mine", seat: "", count: 1 } };
// Without the marks that hold words together on a line (js/format.js held, tests/held.test.js).
const text = (n) => (n ? n.textContent.replace(/\u00a0/g, " ").replace(/\u2060/g, "") : null);
const kids = (n) => n.children.map((c) => c.className.split(" ")[0]);
const keys = (p) => { const b = p.querySelector(".sp-btns"); return b ? b.children.map(text) : []; };

test("the next stop's page: its time with Next and the leave-by line, its name, its place, the photo and its history line", () => {
  const p = stopPageEl(NEXT, model());
  assert.equal(p.className, "sp-in");
  assert.equal(p.dataset.id, "s2");
  assert.equal(text(p.querySelector(".sp-time b")), "14:00");
  assert.match(text(p.querySelector(".sp-nx")), /^Next/);
  assert.equal(text(p.querySelector(".sp-name")), "Picasso sculpture");
  assert.equal(p.querySelector(".sp-name").tag, "h2");
  assert.equal(text(p.querySelector(".sp-where")), "Daley Plaza");
  assert.equal(text(p.querySelector(".sp-ph figcaption")), "Photo: Wikimedia Commons");
  assert.ok(p.querySelector(".nug"), "the history line, read from the place");
  assert.deepEqual(kids(p).slice(0, 5), ["sp-time", "sp-name", "sp-where", "sp-ph", "nug"]);
});

test("what the Sheet says is a list of facts, and the four keys stand after it", () => {
  const p = stopPageEl(NEXT, model());
  assert.deepEqual(p.querySelectorAll(".sp-facts dt").map(text), ["The plan", "Getting there", "Note"]);
  assert.deepEqual(p.querySelectorAll(".sp-facts dd").map(text), ["Meet by the fountain.", "Blue Line, the sign says Forest Park.", "Bring the small bag."]);
  assert.deepEqual(keys(p), ["Directions", "Map", "Copy meeting details", "Edit"]);
  assert.ok(p.querySelector(".r-map").className.includes("is-fill"), "with no ticket, Directions is the filled key");
  assert.equal(p.querySelector(".sp-tk"), null);
});

test("a ticket on this phone: a box that says so, with Show ticket filled and Directions plain", () => {
  const p = stopPageEl(NEXT, model({ tix: { s2: mine } }));
  const t = p.querySelector(".sp-tk");
  assert.ok(t);
  assert.equal(text(t.querySelector(".tk-lab")), "Ticket");
  assert.equal(text(t.querySelector(".sp-tk-s")), "Yours is on this phone. It works with no signal.");
  assert.equal(text(t.querySelector(".r-tk")), "Show ticket");
  assert.ok(t.querySelector(".r-tk").className.includes("is-fill"));
  assert.ok(!p.querySelector(".r-map").className.includes("is-fill"));
  const notYet = stopPageEl(NEXT, model({ tix: { s2: { ...mine, saved: false } } }));
  assert.match(text(notYet.querySelector(".sp-tk-s")), /needs signal once/);
});

test("a stop gone by says Done, a fixed one still to come says Fixed time; neither says Next", () => {
  const gone = stopPageEl(stops[0], model());
  assert.equal(text(gone.querySelector(".sp-time .tk-lab")), "Done");
  const fixed = stopPageEl(stops[2], model());
  assert.equal(text(fixed.querySelector(".sp-time .tk-lab")), "Fixed time");
  for (const p of [gone, fixed]) assert.equal(p.querySelector(".sp-nx"), null);
});

test("Lost? stands at the foot when the group is out for this stop, with its meeting spot", () => {
  const p = stopPageEl(NEXT, model({ out: "s2", outSpot: "the fountain" }));
  const lost = p.querySelector(".sp-lost");
  assert.ok(lost);
  assert.equal(text(lost), "Lost? Meet at the fountain. Send the meeting place");
  assert.deepEqual(kids(p).slice(-2), ["r-lost", "r-tk0n"]);
  assert.equal(text(p.querySelector(".r-tk0n")), "This sends the stop’s name, time and meeting place. It does not send where you are.");
  assert.equal(stopPageEl(NEXT, model()).querySelector(".sp-lost"), null);
});

test("a look-only link: the name, the place, the photo, the history line and Map, nothing that changes or copies", () => {
  const p = stopPageEl(NEXT, model({ viewer: true, tix: { s2: mine } }));
  assert.deepEqual(keys(p), ["Map ↗\uFE0E"]);
  for (const c of ["sp-tk", "sp-facts", "r-msg", "r-edit", "sp-lost"]) assert.equal(p.querySelectorAll("." + c).length, 0, c);
});

test("a place that is a link is not printed as words, and a map link is one key, not two", () => {
  const p = stopPageEl(stop("s9", "10:00", "Cloud Gate", { place: "https://maps.example.test/x" }), model({ nextId: null }));
  assert.equal(p.querySelector(".sp-where"), null);
  assert.deepEqual(keys(p), ["Directions", "Copy meeting details", "Edit"]);
});

test("a row on the day's page never grows: no open part inside it, and a tap on it opens a page", () => {
  const tk = ticketEl(model({ tix: { s2: mine } }), {});
  assert.equal(tk.querySelectorAll(".r-more").length, 0);
  for (const r of tk.querySelectorAll(".r")) {
    const b = r.querySelector(".r-b");
    if (b) assert.equal(b.at["aria-haspopup"], "dialog");
    for (const c of ["r-btns", "r-edit", "r-msg", "r-ph"]) assert.equal(r.querySelectorAll("." + c).length, 0, c);
  }
});

test("a stop with no time: its page prints no time (no lone dash), and its time line is marked is-untimed (the designer's request 7)", () => {
  const free = stop("s4", "", "Buy gloves");
  const p = stopPageEl(free, model({ stops: [...stops, free], state: "used" }));
  const when = p.querySelector(".sp-time");
  assert.ok(when.className.split(" ").includes("is-untimed"));
  assert.equal(when.querySelector("b"), null, "no time printed");
  assert.equal(text(when).includes("—"), false);
  assert.equal(text(when), "Done");
  assert.ok(!stopPageEl(NEXT, model()).querySelector(".sp-time").className.includes("is-untimed"), "a timed stop is not marked");
});

test("Lost? with a meeting spot that already ends in a full stop: one full stop, on the stop's page and the row, in the words and the name", () => {
  const spot = "12 Quill St. In Lantern Park, between the pond and the hedge.";
  const p = stopPageEl(NEXT, model({ out: "s2", outSpot: spot }));
  const lost = p.querySelector(".sp-lost");
  assert.equal(text(lost), "Lost? Meet at " + spot + " Send the meeting place");
  assert.equal(lost.at["aria-label"], "Meet at " + spot + " Lost? Send the meeting place. It does not send where you are.");
  const row = ticketEl(model({ out: "s2", outSpot: spot }));
  const rl = row.querySelector(".r-lost");
  assert.equal(rl.at["aria-label"], "Meet at " + spot + " Lost? Send the meeting place. It does not send where you are.");
  for (const n of [lost, rl]) assert.equal(/\.\./.test(n.at["aria-label"] + text(n)), false, "no doubled full stop");
});


test("review item 1: on the stop's page a ticket for a stop just gone by still says it is yours, with the seat; Used. only once tix.used; not on the phone says so first", () => {
  const morning = stop("s1", "09:00", "Morning walk");
  const t = { kind: "one", label: "1 code", saved: true, bk: null, later: "", whose: { kind: "mine", seat: "12A", count: 1 } };
  const say = (tix) => text(stopPageEl(morning, model({ tix: { s1: tix } })).querySelector(".sp-tk-s"));
  assert.equal(say(t), "Yours is on this phone (12A). It works with no signal.");
  assert.equal(say({ ...t, used: true }), "Used.");
  assert.equal(say({ ...t, used: true, saved: false }), "Not on this phone yet. It needs signal once, then works with none.");
});

// A late flight (the seven-day rehearsal): a stop with a ticket is not Done until its stub is used.
test("a passed stop with a ticket does not read Done until its stub is used; a stop with no ticket reads Done once passed", () => {
  const past = stops.find((s) => s.id !== NEXT.id && s.time && s.time < NEXT.time);
  assert.ok(past, "a stop earlier than the next one today");
  const lab = (m) => text(stopPageEl(past, m).querySelector(".sp-time .tk-lab"));
  assert.equal(lab(model()), "Done", "no ticket: Done once passed");
  assert.equal(lab(model({ tix: { [past.id]: { ...mine, used: false } } })), null, "a ticket 45 minutes past its time: not Done");
  assert.equal(lab(model({ tix: { [past.id]: { ...mine, used: true } } })), "Done", "2 hours past: Done");
});

test("another traveller's booking: the slip says whose, and the page says where your own is, the airline too for a flight", () => {
  const bk = { n: 0, saved: true, ref: "TEST12", name: "" };
  const page = (s, other) => stopPageEl(s, model({ stops: [s], nextId: null, tix: { [s.id]: { kind: "bk", other, bk } } }));
  const table = stop("s5", "19:00", "Supper table");
  const p = page(table, "Aron");
  assert.equal(text(p.querySelector(".r-bk small")), "Aron’s booking");
  assert.equal(p.querySelector(".r-bk").at["aria-label"], "Aron’s booking, reference TEST12. Open");
  assert.equal(text(p.querySelector(".r-tk0n")), "This is Aron’s booking. Yours is in your own email.");
  assert.equal(p.querySelectorAll(".r-why").length, 1, "only the Directions caption, which the Days view shows on one page only");
  assert.equal(text(page(stop("s6", "07:00", "Flight AC 123 home"), "Aron").querySelector(".r-tk0n")), "This is Aron’s booking. Yours is in your own email or the airline’s app.");
  const own = page(table, undefined);
  assert.equal(text(own.querySelector(".r-bk small")), "Booking");
  assert.equal(own.querySelector(".r-tk0n"), null);
});

// Hidden stops (a surprise, 2026-12-25): the owner's phone (and anyone's who may see it) gets the real
// stop with `hidden`; one more fact says who it is hidden from, until when (the trip's clock) and the
// cover they see. Names repeated, never a pronoun. A phone that may not see it gets no `hidden`: no line.
test("a stop that is a surprise: a Surprise fact after the note, with who, until when and the cover; none without hidden", () => {
  const surprise = (hidden) => stop("s7", "19:00", "River Cruise", { note: "Bring scarves.", hidden: { cover: "Mystery Outing", fields: [], ...hidden } });
  const facts = (s) => {
    const p = stopPageEl(s, model({ stops: [s], nextId: null }));
    return p.querySelectorAll(".sp-facts dt").map(text).map((k, i) => [k, text(p.querySelectorAll(".sp-facts dd")[i])]);
  };
  // 2037-12-30 is a Wednesday; 17:15 in Chicago is 23:15 UTC.
  assert.deepEqual(facts(surprise({ from: ["Aron"], revealAt: "2037-12-30T17:15:00-06:00" })), [
    ["Note", "Bring scarves."],
    ["Surprise", "Hidden from Aron until 17:15 Wed. Aron sees “Mystery Outing”."],
  ]);
  assert.equal(facts(surprise({ from: ["Aron", "Tess"], revealAt: "2037-12-30T23:15:00Z" }))[1][1], "Hidden from Aron and Tess until 17:15 Wed. Aron and Tess see “Mystery Outing”.");
  assert.equal(facts(surprise({ from: ["Aron", "Tess", "Nia"], revealAt: "2037-12-30T23:15:00Z" }))[1][1], "Hidden from Aron, Tess and Nia until 17:15 Wed. Aron, Tess and Nia see “Mystery Outing”.");
  assert.equal(facts(surprise({ from: ["Aron"], revealAt: "" }))[1][1], "Hidden from Aron. The reveal time can’t be read: fix reveal_at in the Sheet.");
  assert.equal(facts(surprise({ from: [], revealAt: "2037-12-30T23:15:00Z" }))[1][1], "Hidden from everyone else until 17:15 Wed: a name in hidden_from is not on the trip. Everyone else sees “Mystery Outing”.");
  assert.deepEqual(facts(stop("s8", "19:00", "River Cruise", { note: "Bring scarves." })).map((f) => f[0]), ["Note"], "no hidden, no line");
  // Typed words go in as text, never as markup.
  assert.equal(facts(surprise({ from: ["<b>Aron</b>"], revealAt: "", cover: "<i>x</i>" }))[1][1], "Hidden from <b>Aron</b>. The reveal time can’t be read: fix reveal_at in the Sheet.");
});

// A card on file or a cancellation fee (Stops.hold, 2026-12-26): made-up terms.
const TERMS = "US$10 a person if cancelled after 17:00 the day before";
const rowOf = (m, id) => ticketEl(m).querySelectorAll(".r").find((r) => r.dataset.id === id);

test("a card on file: its terms in a box of their own on the stop's page, after the booking's slip and before the facts; none without one or on a look-only link", () => {
  const s = { ...NEXT, hold: TERMS };
  const bk = { kind: "bk", bk: { n: 0, saved: true, ref: "TEST12", name: "" }, label: "", saved: true, later: "", whose: null };
  const p = stopPageEl(s, model({ tix: { s2: bk } }));
  assert.equal(text(p.querySelector(".sp-hold small")), "Card on file");
  assert.equal(text(p.querySelector(".sp-hold p")), TERMS);
  const order = kids(p);
  assert.ok(order.indexOf("r-bk") < order.indexOf("sp-hold") && order.indexOf("sp-hold") < order.indexOf("sp-facts"), order.join(" "));
  // Terms that open with the label print as given, and say it once.
  for (const t of ["Card on file · " + TERMS, "card on file"]) assert.equal(text(stopPageEl({ ...NEXT, hold: t }, model()).querySelector(".sp-hold")), t);
  for (const none of [NEXT, { ...NEXT, hold: "" }, { ...NEXT, hold: "  " }]) assert.equal(stopPageEl(none, model()).querySelector(".sp-hold"), null);
  assert.equal(stopPageEl(s, model({ viewer: true })).querySelector(".sp-hold"), null);
});

test("a card on file on the day's row: one box saying so, beside a booking's box and under a ticket's line; none without one or on a look-only link", () => {
  const s = { ...stops[2], hold: TERMS };
  const day = (over = {}) => model({ stops: [stops[0], NEXT, s], ...over });
  const alone = rowOf(day(), "s3");
  assert.deepEqual(alone.querySelectorAll(".r-hold").map(text), ["Card on file"]);
  assert.equal(alone.querySelector(".r-b .r-hold") !== null, true, "in the part a screen reader reads as the row");
  const bk = { kind: "bk", bk: { n: 0, saved: true, ref: "TEST12", name: "" }, label: "", saved: true, later: "", whose: null };
  const booked = rowOf(day({ tix: { s3: bk } }), "s3");
  assert.deepEqual(booked.querySelector(".r-holdl").children.map(text), ["Booked · TEST12", "Card on file"]);
  const ticket = rowOf(day({ tix: { s3: mine } }), "s3");
  assert.deepEqual(ticket.querySelector(".r-holdl").children.map(text), ["Card on file"]);
  assert.equal(ticket.querySelectorAll(".tk-mark").length, 1);
  // The Days view sets a changed mark in place of the old one unless the row says it stands elsewhere.
  assert.notEqual(booked.querySelector(".r-holdl").className, ticket.querySelector(".r-holdl").className);
  assert.equal(ticketEl(day()).querySelectorAll(".r-hold").length, 1, "no other row has one");
  assert.equal(ticketEl(day({ viewer: true })).querySelectorAll(".r-hold, .r-holdl").length, 0);
});
