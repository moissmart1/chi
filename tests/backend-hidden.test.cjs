// Hidden stops (a surprise, 2026-12-25): a stop whose row in the Hidden tab
// lays real values over a cover for everyone but the people it is hidden
// from, until its reveal. Pure helpers from Pure.js, then the real backend
// (Pure.js, Actions.js, Mcp.js) through the fake, on a clock the test moves.
// Every value here is made up: a hidden "River Cruise" covered as "Mystery
// Outing", people Mika (the owner), Aron and Tess, the person at home Nana.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createFakeBackend } = require("./fake-backend.cjs");
const P = require("../backend/Pure.js");

const SEED = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "seed.json"), "utf8"));
const PLAN = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "plan.json"), "utf8"));
const SHARED = "test-key";
const NAMES = ["Mika", "Aron", "Tess"];
const HID = "hidstop00001";
const REVEAL = "2037-12-12T17:15:00-06:00";
const REVEAL_MS = Date.parse(REVEAL);
const BEFORE_MS = REVEAL_MS - 5 * 3600000;
const AFTER_MS = REVEAL_MS + 3600000;
const FIELDS = ["title", "place", "detail", "gettingThere", "travelMin", "note", "lat", "lng", "link", "photo", "tkRef", "tkName", "tkSeat", "tkHow", "tkManage", "hold"];

const SEER = "This stop is a surprise until its reveal time. Change it in the trip Sheet’s Hidden tab.";
const OTHER = "This stop is a surprise for now. It can’t be changed here yet.";
const UNDO_SEER = "This change reaches the surprise’s details, so it can’t be undone before its reveal time.";
const KEPT = "This stop’s details are kept in the trip Sheet’s Hidden tab. They change there.";
const NO_TICKET = "That ticket picture isn’t there any more.";

// The cover, as the Stops tab holds it.
const COVER = { id: HID, date: "2037-12-12", time: "19:00", title: "Mystery Outing", detail: "Dress warm", place: "Somewhere in town", travelMin: 20 };
// The Hidden row, as typed into the Sheet.
const ROW = {
  stop_id: HID, hidden_from: "Aron", reveal_at: REVEAL, title: "River Cruise", place: "Dock 9, Pier Road", detail: "Boarding at the blue gate",
  getting_there: "Bus 12, the sign says Harbour, 35 min", travel_min: 75, note: "Bring the warm scarves", lat: "41.8899", lng: "-87.6101",
  link: "https://example.test/river-cruise", photo: "https://example.test/river-cruise.jpg", tk_ref: "RC-48213", tk_name: "Mira Sample",
  tk_seat: "Deck 2", tk_how: "Show the code at the gate", tk_manage: "https://example.test/manage-cruise",
  hold: "US$10 a person if the cruise is cancelled late",
};
// Bits of every Hidden value: none may reach a non-seeing answer, a table but Hidden, or a property.
const SECRETS = ["River Cruise", "Dock 9", "RC-48213", "river-cruise", "blue gate", "Bus 12", "warm scarves", "Mira Sample", "Deck 2", "Show the code", "manage-cruise", "41.8899", "the cruise is cancelled"];
const leaks = (v) => {
  const j = JSON.stringify(v).toLowerCase();
  return SECRETS.filter((s) => j.includes(s.toLowerCase()));
};

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const png = (bytes = 300) => Buffer.concat([PNG_SIG, Buffer.alloc(Math.max(0, bytes - 8), 7)]).toString("base64");
let tn = 0;
const pic = (over = {}) => ({ id: "hidtkt" + String(++tn).padStart(6, "0"), stop: HID, who: "", seat: "", page: 1, mime: "image/png", w: 300, h: 300, data: png(), ...over });

// A trip with a personal key for Mika, Aron and Tess, a look-only link for
// Nana, the shared key and the check key, on a clock the test moves (t.ms).
function world({ hidden = [ROW], stops = [COVER], seed = {}, ms = BEFORE_MS } = {}) {
  const t = { ms };
  const fake = createFakeBackend({ ...SEED, ...PLAN, stops: PLAN.stops.concat(stops), hidden, ...seed }, { clock: () => new Date(t.ms).toISOString() });
  const keys = { Mika: fake.personKey("Mika"), Aron: fake.personKey("Aron"), Tess: fake.personKey("Tess"), Nana: fake.viewerKey("Nana") };
  const as = (key, action, args = {}, extra = {}) => fake({ key, action, args, ...extra });
  const who = {
    Mika: (a, g) => as(keys.Mika, a, g),
    Aron: (a, g) => as(keys.Aron, a, g),
    Tess: (a, g) => as(keys.Tess, a, g),
    Nana: (a, g) => as(keys.Nana, a, g),
    shared: (a, g) => as(SHARED, a, g, { actor: "Tess" }),
    check: (a, g) => as(fake.CHECK_KEY, a, g),
  };
  // Everything a request may change: every property and every table.
  const snap = () => JSON.stringify([fake.props, fake.tables]);
  // Every table but Hidden, and every property: where no Hidden value may ever be.
  const stored = () => [fake.props, Object.fromEntries(Object.entries(fake.tables).filter(([tab]) => tab !== "Hidden"))];
  return { t, fake, keys, who, snap, stored };
}
const stopOf = (env) => env.data.stops.find((s) => s.id === HID);
const NOT_SEEING = ["Aron", "Nana", "shared", "check"];

// ---------- 1. pure ----------

test("hiddenFromRows: a row read, cleaned as a stop, its words for the net; the first row for a stop wins", () => {
  const [h, ...rest] = P.hiddenFromRows([ROW, { ...ROW, title: "Second row" }, { ...ROW, stop_id: "  " }], NAMES);
  assert.equal(rest.length, 0, "the duplicate and the row with no stop are no rows");
  assert.equal(h.id, HID);
  assert.deepEqual(h.from, ["Aron"]);
  assert.equal(h.fromOk, true);
  assert.equal(h.revealAt, REVEAL);
  assert.equal(h.revealMs, REVEAL_MS);
  assert.deepEqual(Object.keys(h.over).sort(), FIELDS.slice().sort());
  assert.equal(h.over.title, "River Cruise");
  assert.equal(h.over.travelMin, 75);
  assert.deepEqual([h.over.lat, h.over.lng], ["41.8899", "-87.6101"]);
  assert.equal(h.over.tkSeat, "Deck 2");
  for (const t of ["River Cruise", "Dock 9, Pier Road", "RC-48213", "https://example.test/river-cruise"]) assert.ok(h.texts.includes(t), t);
  assert.equal(h.texts.includes("Deck 2"), false, "a seat is not a text the net looks for");
  assert.ok(h.texts.every((t) => t.length >= 5));
  const long = P.hiddenFromRows([{ stop_id: HID, hidden_from: "Aron", title: "River Cruise with the long name" }], NAMES)[0];
  assert.ok(long.texts.includes("River Cruise with th"), "a long title's first 20 letters too");
});

test("hiddenFromRows: an empty cell keeps the Stops value; lat and lng only as a pair; a place with no pair blanks the pin", () => {
  const only = P.hiddenFromRows([{ stop_id: HID, hidden_from: "Aron", reveal_at: REVEAL, title: "River Cruise" }], NAMES)[0];
  assert.deepEqual(Object.keys(only.over), ["title"]);
  const half = P.hiddenFromRows([{ stop_id: HID, hidden_from: "Aron", title: "River Cruise", lat: "41.8899" }], NAMES)[0];
  assert.deepEqual(Object.keys(half.over), ["title"], "one coordinate is no pin");
  const place = P.hiddenFromRows([{ stop_id: HID, hidden_from: "Aron", place: "Dock 9, Pier Road", lat: "41.8899", lng: "east" }], NAMES)[0];
  assert.deepEqual(place.over, { place: "Dock 9, Pier Road", lat: "", lng: "" });
  const link = P.hiddenFromRows([{ stop_id: HID, hidden_from: "Aron", link: "not a link" }], NAMES)[0];
  assert.deepEqual(link.over, { link: "" }, "cleaned as a stop's link is");
});

test("hiddenFromRows: a reveal_at that can't be read never opens; a bad or empty hidden_from hides from everyone but the owner", () => {
  for (const bad of ["", "2037-12-12 17:15", "2037-12-12T17:15:00", "tomorrow", "2037-13-40T17:15:00-06:00", "2037-12-12T17:15:00+6"]) {
    const h = P.hiddenFromRows([{ ...ROW, reveal_at: bad }], NAMES)[0];
    assert.equal(h.revealMs, null, bad);
    assert.equal(h.revealAt, "", bad);
    assert.equal(P.hiddenOpen(h, Date.parse("2099-01-01T00:00:00Z")), false, bad);
  }
  const z = P.hiddenFromRows([{ ...ROW, reveal_at: "2037-12-12T23:15Z" }], NAMES)[0];
  assert.equal(z.revealMs, Date.parse("2037-12-12T23:15Z"));
  assert.equal(P.hiddenOpen(z, z.revealMs - 1), false);
  assert.equal(P.hiddenOpen(z, z.revealMs), true);
  for (const bad of ["", " , ", "Aron, Zed", "aron"]) {
    const h = P.hiddenFromRows([{ ...ROW, hidden_from: bad }], NAMES)[0];
    assert.equal(h.fromOk, false, JSON.stringify(bad));
    assert.equal(P.hiddenSees(h, { kind: "person", name: "Mika" }, "Mika"), true, "the owner");
    for (const n of ["Aron", "Tess"]) assert.equal(P.hiddenSees(h, { kind: "person", name: n }, "Mika"), false, n);
    assert.deepEqual(P.hiddenOver({ id: HID, title: "Mystery Outing" }, h, true).hidden.from, [], "the owner's phone is told no names (hidden from everyone else)");
  }
  const two = P.hiddenFromRows([{ ...ROW, hidden_from: " Aron ,Tess, " }], NAMES)[0];
  assert.deepEqual([two.from, two.fromOk], [["Aron", "Tess"], true]);
});

test("hiddenSees for every holder; hiddenOver lays the row on and says so only when told", () => {
  const h = P.hiddenFromRows([ROW], NAMES)[0];
  const sees = (holder) => P.hiddenSees(h, holder, "Mika");
  assert.equal(sees({ kind: "person", name: "Mika" }), true);
  assert.equal(sees({ kind: "person", name: "Tess" }), true);
  assert.equal(sees({ kind: "person", name: "Aron" }), false);
  assert.equal(sees({ kind: "claude", name: "Aron" }), true, "the connector, under any name");
  for (const kind of ["viewer", "shared", "check", "timer"]) assert.equal(sees({ kind, name: "Mika" }), false, kind);
  assert.equal(sees(null), false);
  const cover = P.stopFromRow({ id: HID, title: "Mystery Outing", place: "Somewhere in town", time: "19:00" });
  const quiet = P.hiddenOver(cover, h, false);
  assert.equal(quiet.title, "River Cruise");
  assert.equal(quiet.time, "19:00");
  assert.equal("hidden" in quiet, false);
  assert.equal(cover.title, "Mystery Outing", "a copy: the stop given is not changed");
  const told = P.hiddenOver(cover, h, true);
  assert.deepEqual(told.hidden, { from: ["Aron"], revealAt: REVEAL, cover: "Mystery Outing", fields: FIELDS });
  assert.equal("hidden" in P.logSnap_("stop", told), false, "never kept in a Log cell");
});

test("hiddenScrub: every free-text string, any case, longest first; keys, numbers and other strings untouched; a copy", () => {
  const v = { "River Cruise": "river cruise at sea", title: "river cruise deluxe at RIVER CRUISE", list: [1, { note: "x River Cruise Deluxe y" }, { n: 2, what: "nothing" }], n: 48213, b: true, z: null };
  const r = P.hiddenScrub(v, ["River Cruise", "River Cruise Deluxe", "", "Dock 9"]);
  assert.deepEqual(r.value, { "River Cruise": "river cruise at sea", title: "… at …", list: [1, { note: "x … y" }, { n: 2, what: "nothing" }], n: 48213, b: true, z: null });
  assert.equal(r.hits, 3);
  assert.equal(v.list[1].note, "x River Cruise Deluxe y", "the value given is not changed");
  assert.deepEqual(P.hiddenScrub("plain", []), { value: "plain", hits: 0 });
  assert.deepEqual(P.hiddenScrub("İstanbul River Cruise", ["River Cruise"]), { value: "…", hits: 1 }, "a string whose lower case has another length is blanked whole");
});

test("hiddenDue: a kept time that has come", () => {
  assert.equal(P.hiddenDue(String(REVEAL_MS), REVEAL_MS), true);
  assert.equal(P.hiddenDue(String(REVEAL_MS), REVEAL_MS - 1), false);
  for (const none of [null, "", "soon", undefined]) assert.equal(P.hiddenDue(none, REVEAL_MS), false, String(none));
});

test("the Hidden tab: its columns, not a plan tab, nothing seeded", () => {
  assert.deepEqual(P.TABS.Hidden, ["stop_id", "hidden_from", "reveal_at", "title", "place", "detail", "getting_there", "travel_min", "note", "lat", "lng", "link", "photo", "tk_ref", "tk_name", "tk_seat", "tk_how", "tk_manage", "hold"]);
  assert.equal(P.PLAN_TABS_.includes("Hidden"), false);
  assert.equal(P.setupSeedRows().Hidden, undefined);
  // The value columns carry the Stops column names, so a Hidden row is cleaned as a Stops row.
  for (const [col] of P.HIDDEN_COLS_) assert.ok(P.TABS.Stops.includes(col), col);
});

// ---------- 2-4. load, history and the connector ----------

test("before the reveal: Aron, a look-only link, the shared key and the check key get the cover, nothing hidden", async () => {
  const w = world();
  for (const k of NOT_SEEING) {
    const load = await w.who[k]("load");
    assert.equal(load.ok, true, k + " " + JSON.stringify(load));
    assert.deepEqual(leaks(load), [], k + " load");
    assert.equal(stopOf(load).title, "Mystery Outing", k);
    assert.equal(stopOf(load).place, "Somewhere in town", k);
    assert.ok(load.data.stops.every((s) => !("hidden" in s)), k);
    const history = await w.who[k]("history");
    assert.deepEqual(leaks(history), [], k + " history");
  }
  const aron = stopOf(await w.who.Aron("load"));
  assert.deepEqual([aron.travelMin, aron.lat, aron.tkRef, aron.tkSeat], [20, "", "", ""], "the cover's own values");
});

test("before the reveal: Mika (the owner) and Tess get the real stop and what it is hidden as; so does the connector", async () => {
  const w = world();
  for (const k of ["Mika", "Tess"]) {
    const st = stopOf(await w.who[k]("load"));
    assert.deepEqual([st.title, st.place, st.detail, st.travelMin, st.lat, st.lng, st.tkRef, st.tkSeat, st.time], ["River Cruise", "Dock 9, Pier Road", "Boarding at the blue gate", 75, "41.8899", "-87.6101", "RC-48213", "Deck 2", "19:00"], k);
    assert.deepEqual(st.hidden, { from: ["Aron"], revealAt: REVEAL, cover: "Mystery Outing", fields: FIELDS }, k);
  }
  const claude = stopOf(await w.fake.claude("load"));
  assert.equal(claude.title, "River Cruise");
  const rpc = { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_trip", arguments: {} } };
  const trip = JSON.parse(w.fake.mcp(rpc, { t: "claude-token" }).result.content[0].text);
  assert.equal(trip.stops.find((s) => s.id === HID).title, "River Cruise");
});

test("a hidden_from that can't be read hides the stop from everyone but the owner", async () => {
  const w = world({ hidden: [{ ...ROW, hidden_from: "Aron, Zed" }] });
  assert.equal(stopOf(await w.who.Mika("load")).title, "River Cruise");
  for (const k of ["Aron", "Tess"]) {
    const load = await w.who[k]("load");
    assert.equal(stopOf(load).title, "Mystery Outing", k);
    assert.deepEqual(leaks(load), [], k);
  }
});

test("after the reveal everyone gets the real stop and nothing says hidden; a look-only link only its allowlist, the check key no booking", async () => {
  const w = world({ ms: AFTER_MS });
  for (const k of ["Mika", "Aron", "Tess", "shared"]) {
    const st = stopOf(await w.who[k]("load"));
    assert.deepEqual([st.title, st.place, st.travelMin, st.tkRef], ["River Cruise", "Dock 9, Pier Road", 75, "RC-48213"], k);
    assert.equal("hidden" in st, false, k);
  }
  const nana = stopOf(await w.who.Nana("load"));
  assert.deepEqual(Object.keys(nana).sort(), Object.keys(P.stopFromRow({})).sort());
  assert.deepEqual([nana.title, nana.place, nana.travelMin, nana.lat], ["River Cruise", "Dock 9, Pier Road", 75, "41.8899"]);
  assert.deepEqual([nana.note, nana.gettingThere, nana.tkRef, nana.link], ["", "", "", ""], "only what the allowlist names");
  const check = stopOf(await w.who.check("load"));
  assert.equal(check.title, "River Cruise");
  assert.deepEqual([check.tkRef, check.tkName, check.tkHow, check.tkManage], ["", "", "", ""]);
  assert.equal(check.tkSeat, "Deck 2");
  // Exactly at the reveal it is open.
  w.t.ms = REVEAL_MS;
  assert.equal(stopOf(await w.who.Aron("load")).title, "River Cruise");
  w.t.ms = REVEAL_MS - 1;
  assert.equal(stopOf(await w.who.Aron("load")).title, "Mystery Outing");
});

// ---------- 5. the 20-second check moves REV at the reveal ----------

test("rev: the first person's check at or after the reveal moves REV once; a second phone does not move it again", async () => {
  const w = world({ ms: REVEAL_MS - 120000 });
  const typed = (await w.who.Aron("rev")).rev; // the Hidden row is new to the look: it moves once
  w.t.ms = REVEAL_MS - 1000;
  const r = (await w.who.Aron("rev")).rev;
  assert.equal(r, typed, "nothing written, not yet the reveal: the same");
  assert.equal(w.fake.props.HIDDEN_NEXT, String(REVEAL_MS));
  w.t.ms = REVEAL_MS;
  assert.equal((await w.who.Aron("rev")).rev, r + 1, "the first check at the reveal");
  assert.equal((await w.who.Tess("rev")).rev, r + 1, "a second phone: the same");
  assert.equal((await w.who.Aron("rev")).rev, r + 1);
  assert.equal(w.fake.props.HIDDEN_NEXT, "", "no reveal left to wait for");
  assert.equal(stopOf(await w.who.Aron("load")).title, "River Cruise");
  w.t.ms = REVEAL_MS + 120000;
  assert.equal((await w.who.Mika("rev")).rev, r + 1, "a later look: nothing changed");
  assert.deepEqual(leaks(w.fake.props), []);
});

test("rev: a Hidden row typed later moves REV at the next look; no rows move nothing; the check key and a look-only link write nothing", async () => {
  const w = world({ hidden: [] });
  const r0 = (await w.who.Aron("rev")).rev;
  assert.equal(w.fake.props.HIDDEN_PRINT, undefined, "no rows, no print kept");
  assert.equal(w.fake.props.HIDDEN_NEXT, undefined);
  w.t.ms += 61000;
  assert.equal((await w.who.Aron("rev")).rev, r0, "still no rows: nothing moves");
  w.fake.primitives.appendObj_("Hidden", ROW);
  const before = w.snap();
  for (const k of ["check", "Nana"]) assert.equal((await w.who[k]("rev")).rev, r0, k);
  assert.equal(w.snap(), before, "neither wrote a property");
  w.t.ms += 61000;
  assert.equal((await w.who.Aron("rev")).rev, r0 + 1, "the next look sees the typed row");
  w.t.ms += 61000;
  assert.equal((await w.who.Aron("rev")).rev, r0 + 1);
  w.fake.tables.Hidden[0].note = "Bring the thick gloves";
  w.t.ms += 61000;
  assert.equal((await w.who.Aron("rev")).rev, r0 + 2, "an edit to the row moves it too");
  assert.deepEqual(leaks(w.fake.props), []);
});

// ---------- 6. the planner timer, and the pull ----------

const HEAD = ["stop_id", "date", "time", "what", "booked", "fixed", "notes"];
const prow = (o) => HEAD.map((h) => (o[h] === undefined ? "" : o[h]));
const OTHER_STOP = { id: "hidstop00002", date: "2037-12-12", time: "10:00", title: "Morning market", lat: "41.88", lng: "-87.63", fromPlanner: true };
const OTHER_ROW = { stop_id: "hidstop00002", date: "2037-12-12", time: "10:00", what: "Morning market" };
const COVER_ROW = { stop_id: HID, date: "2037-12-12", time: "19:00", what: "Mystery Outing" };

// The trip following the planner's Plan tab, the hidden stop led by it.
function planned({ ms = BEFORE_MS, props = {}, hidden = [ROW] } = {}) {
  const w = world({
    ms, hidden,
    stops: [{ ...COVER, lat: "41.87", lng: "-87.62", fromPlanner: true }, OTHER_STOP],
    seed: { plannerId: "fakePlanner_made_up_000000000000", plannerTabs: { Plan: [HEAD, prow(COVER_ROW), prow(OTHER_ROW)] }, props: { PLAN_FOLLOW: "on", ...props } },
  });
  // Only the two planned stops, and every day and stay already on the map: locate has nothing to ask.
  w.fake.tables.Stops = w.fake.tables.Stops.filter((r) => r.id === HID || r.id === "hidstop00002");
  w.fake.tables.Days.forEach((d) => { d.lat = "41.88"; d.lng = "-87.63"; });
  w.fake.tables.Stays.forEach((s) => { s.lat = "41.88"; s.lng = "-87.63"; });
  return w;
}

test("tickPlanner after the reveal's REV move runs one pull, then is unchanged; no table but Hidden and no property holds a hidden value", async () => {
  const w = planned({ ms: REVEAL_MS - 600000 });
  await w.who.Aron("rev");
  const first = w.fake.world.tickPlanner();
  assert.equal(first.pulled.ok, true, JSON.stringify(first.pulled));
  w.t.ms += 300000;
  const quiet = w.fake.world.tickPlanner();
  assert.equal(quiet.pulled, null, "nothing changed: no pull");
  w.t.ms = REVEAL_MS;
  const r = (await w.who.Aron("rev")).rev;
  const pulled = w.fake.world.tickPlanner();
  assert.ok(pulled.pulled && pulled.pulled.ok && !pulled.pulled.data.unchanged && !pulled.pulled.data.skipped, "one full pull after the move: " + JSON.stringify(pulled.pulled));
  assert.equal((await w.who.Aron("rev")).rev, r, "the pull changed nothing");
  w.t.ms += 300000;
  assert.equal(w.fake.world.tickPlanner().pulled, null, "then unchanged again");
  assert.deepEqual(leaks(w.stored()), []);
});

// ---------- 7-8. writes: the guard ----------

test("before the reveal no app edit changes any of the sixteen fields: Mika is told where, Aron only that it is a surprise; nothing is written", async () => {
  const w = world();
  for (const patch of [{ title: "River Cruise Deluxe" }, { place: "Dock 10" }, { note: "Bring hats" }, { detail: "Dress up" }, { travelMin: 30 }, { link: "https://example.test/other" }, { tkRef: "ZZ-1" }, { hold: "Another fee" }]) {
    for (const [k, msg] of [["Mika", SEER], ["Tess", SEER], ["Aron", OTHER]]) {
      const before = w.snap();
      const r = await w.who[k]("updateStop", { id: HID, patch });
      assert.deepEqual([r.ok, r.error, r.message], [false, "hidden", msg], k + " " + JSON.stringify(patch));
      assert.equal(w.snap(), before, "nothing written: " + k + " " + JSON.stringify(patch));
    }
  }
  // The connector sees the stop and is refused as Mika is.
  const claude = await w.fake.claude("updateStop", { id: HID, patch: { title: "River Cruise Deluxe" } });
  assert.deepEqual([claude.ok, claude.error, claude.message], [false, "hidden", SEER]);
});

test("before the reveal a time change saves; its Log row and History hold only the cover; the answer shows Mika the real stop", async () => {
  const w = world();
  const r = await w.who.Mika("updateStop", { id: HID, patch: { time: "19:30" } });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.data.stop.time, "19:30");
  assert.equal(r.data.stop.title, "River Cruise");
  assert.deepEqual(r.data.stop.hidden, { from: ["Aron"], revealAt: REVEAL, cover: "Mystery Outing", fields: FIELDS });
  const log = w.fake.tables.Log[w.fake.tables.Log.length - 1];
  assert.equal(log.ref, HID);
  assert.deepEqual(leaks([log.summary, log.before, log.after]), []);
  assert.match(log.summary, /Mystery Outing/);
  // A phone that restates the real title (and says it saw it) saves the time only.
  const again = await w.who.Mika("updateStop", { id: HID, patch: { title: "River Cruise", time: "19:45" }, was: { date: "2037-12-12", time: "19:30", title: "River Cruise" } });
  assert.equal(again.ok, true, JSON.stringify(again));
  const row = w.fake.tables.Stops.find((s) => s.id === HID);
  assert.deepEqual([row.title, row.time], ["Mystery Outing", "19:45"]);
  // Aron's own time change: saved, his answer is the cover.
  const aron = await w.who.Aron("updateStop", { id: HID, patch: { time: "20:00" } });
  assert.equal(aron.ok, true, JSON.stringify(aron));
  assert.deepEqual(leaks(aron), []);
  assert.equal(aron.data.stop.title, "Mystery Outing");
  assert.equal("hidden" in aron.data.stop, false);
  assert.deepEqual(leaks(w.stored()), []);
});

test("after the reveal: a restated real title with a new time saves; a changed overridden field is kept in the Sheet; a field the row leaves alone changes", async () => {
  const { note, ...noNote } = ROW;
  const w = world({ ms: AFTER_MS, hidden: [noNote] });
  const r = await w.who.Aron("updateStop", { id: HID, patch: { title: "River Cruise", time: "20:00" }, was: { date: "2037-12-12", time: "19:00", title: "River Cruise" } });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.data.stop.title, "River Cruise");
  assert.equal(w.fake.tables.Stops.find((s) => s.id === HID).title, "Mystery Outing");
  const kept = await w.who.Mika("updateStop", { id: HID, patch: { title: "River Cruise Deluxe" } });
  assert.deepEqual([kept.ok, kept.error, kept.message], [false, "hidden", KEPT]);
  const noted = await w.who.Aron("updateStop", { id: HID, patch: { note: "Meet at the gate" } });
  assert.equal(noted.ok, true, JSON.stringify(noted));
  assert.equal(w.fake.tables.Stops.find((s) => s.id === HID).note, "Meet at the gate");
  // Before that reveal the same note would have been refused.
  const early = world({ hidden: [noNote] });
  const refused = await early.who.Mika("updateStop", { id: HID, patch: { note: "Meet at the gate" } });
  assert.deepEqual([refused.error, refused.message], ["hidden", SEER]);
});

// ---------- 9. undo ----------

// A Log row of the hidden stop, put in the Log as the app would have (seeded: from before the cover).
function seedLog(w, row) {
  const id = Number(w.fake.props.LOGSEQ || 0) + 1;
  w.fake.primitives.appendObj_("Log", { id, at: "2037-11-30T00:00:00.000Z", who: "Mika", via: "app", action: "edit", kind: "stop", ref: HID, undoes: "", undone_by: "", ...row });
  w.fake.props.LOGSEQ = String(id);
  return id;
}

test("before the reveal a stop change that reaches the hidden fields is not undone, by anyone; nothing is written", async () => {
  const w = world();
  // From before the cover was put in: its before holds the real values.
  const id = seedLog(w, { summary: "changed River Cruise: name", before: JSON.stringify({ ...COVER, title: "River Cruise", place: "Dock 9, Pier Road" }), after: JSON.stringify(COVER) });
  for (const [k, msg] of [["Mika", UNDO_SEER], ["Tess", UNDO_SEER], ["Aron", OTHER], ["shared", OTHER]]) {
    const before = w.snap();
    const r = await w.who[k]("undo", { logId: id });
    assert.deepEqual([r.ok, r.error, r.message], [false, "hidden", msg], k);
    assert.equal(w.snap(), before, k);
  }
  const claude = await w.fake.claude("undo", { logId: id });
  assert.deepEqual([claude.ok, claude.error], [false, "hidden"]);
});

// Fix round 1, M2: Mo can undo his own time change; the Log holds the cover on both sides by construction.
test("fix M2: before the reveal a change of fields Hidden does not decide (the time) is undone; one whose undo would write a hidden field back is not", async () => {
  const w = world();
  const own = await w.who.Mika("updateStop", { id: HID, patch: { time: "19:30" } });
  assert.equal(own.ok, true, JSON.stringify(own));
  const r = await w.who.Mika("undo", { logId: own.data.logId });
  assert.equal(r.ok, true, JSON.stringify(r));
  const row = w.fake.tables.Stops.find((x) => x.id === HID);
  assert.deepEqual([row.time, row.title], ["19:00", "Mystery Outing"]);
  assert.deepEqual(leaks(w.stored()), []);
  assert.deepEqual(leaks(await w.who.Aron("history")), []);
  // Only the time changed in that old row, but its before holds the real name: an undo would write it back.
  const w2 = world();
  const old = seedLog(w2, { summary: "changed River Cruise: time", before: JSON.stringify({ ...COVER, title: "River Cruise", time: "18:00" }), after: JSON.stringify({ ...COVER, title: "River Cruise" }) });
  const before = w2.snap();
  const no = await w2.who.Mika("undo", { logId: old });
  assert.deepEqual([no.ok, no.error, no.message], [false, "hidden", UNDO_SEER]);
  assert.equal(w2.snap(), before);
  // An added stop's undo (before is nothing) reaches every field.
  const w3 = world();
  const add = seedLog(w3, { action: "add", summary: "added Mystery Outing", before: "", after: JSON.stringify(COVER) });
  assert.equal((await w3.who.Mika("undo", { logId: add })).error, "hidden");
});

// ---------- 10. ticket pictures ----------

test("a ticket picture on the hidden stop is hidden with it: Aron's load, ticket, its writes and undo; Mika has all of it; after the reveal Aron does too", async () => {
  const w = world();
  const add = await w.who.Mika("addTicket", { ticket: pic() });
  assert.equal(add.ok, true, JSON.stringify(add));
  const id = add.data.ticket.id;
  const logId = add.data.logId;
  assert.ok((await w.who.Mika("load")).data.tickets.some((t) => t.id === id));
  assert.ok((await w.who.Tess("load")).data.tickets.some((t) => t.id === id));
  for (const k of ["Aron", "shared", "check", "Nana"]) {
    const load = await w.who[k]("load");
    assert.equal((load.data.tickets || []).some((t) => t.id === id), false, k);
  }
  for (const k of ["Aron", "shared"]) {
    const before = w.snap();
    for (const [action, args] of [["ticket", { id }], ["removeTicket", { id }], ["setTicketRole", { id, role: "booking" }], ["undo", { logId }]]) {
      const r = await w.who[k](action, args);
      assert.deepEqual([r.ok, r.error, r.message], [false, "not_found", NO_TICKET], k + " " + action);
    }
    const mine = await w.who[k]("addTicket", { ticket: pic() });
    assert.deepEqual([mine.ok, mine.error, mine.message], [false, "hidden", OTHER], k + " addTicket");
    // Resent with the id of the hidden stop's picture, aimed at another stop: still nothing.
    const resent = await w.who[k]("addTicket", { ticket: pic({ id, stop: "planstop1203" }) });
    assert.equal(resent.ok, false, k + " resent add");
    assert.deepEqual(leaks(resent), []);
    assert.equal(w.snap(), before, k);
  }
  assert.equal((await w.who.Mika("ticket", { id })).ok, true);
  assert.equal((await w.who.Mika("setTicketRole", { id, role: "booking" })).ok, true);
  w.t.ms = AFTER_MS;
  assert.ok((await w.who.Aron("load")).data.tickets.some((t) => t.id === id));
  assert.equal((await w.who.Aron("ticket", { id })).ok, true);
  assert.equal((await w.who.Aron("addTicket", { ticket: pic() })).ok, true);
});

// ---------- 11. planner notices ----------

test("the planner renames the cover: Stops and the Log go cover to cover, and no notice for the hidden stop is kept or served before the reveal", async () => {
  const old = { id: HID, kind: "renamed", message: "Changed in the planner from River Cruise to Mystery Outing. Details and directions were cleared.", what: "Mystery Outing", row: 2, at: new Date(BEFORE_MS - 3600000).toISOString() };
  const w = planned({
    props: {
      PLAN_NOTICES: JSON.stringify([old]),
      PLAN_PROBLEMS: JSON.stringify({ at: old.at, list: [{ id: HID, message: old.message, row: 2, what: old.what }], more: 0 }),
    },
  });
  for (const k of ["Aron", "Mika", "Tess", "shared", "check"]) {
    const load = await w.who[k]("load");
    assert.equal(load.data.planProblems.list.some((p) => p.id === HID), false, k + " the old notice is served to nobody");
    if (k !== "Mika" && k !== "Tess") assert.deepEqual(leaks(load), [], k);
  }
  w.fake.planner.tabs.Plan = [HEAD, prow({ ...COVER_ROW, what: "Secret Evening" }), prow(OTHER_ROW)];
  const sync = await w.who.Mika("syncPlan", {});
  assert.equal(sync.ok, true, JSON.stringify(sync));
  assert.equal(sync.data.changed, 1);
  assert.equal(sync.data.problems.some((p) => p.id === HID), false);
  assert.equal(w.fake.tables.Stops.find((s) => s.id === HID).title, "Secret Evening");
  const log = w.fake.tables.Log[w.fake.tables.Log.length - 1];
  assert.deepEqual([log.ref, log.via], [HID, "planner"]);
  assert.match(log.summary, /Mystery Outing|Secret Evening/);
  assert.deepEqual(leaks([log.summary, log.before, log.after]), []);
  for (const prop of ["PLAN_NOTICES", "PLAN_PROBLEMS"]) {
    assert.equal(w.fake.props[prop].includes(HID), false, prop + " holds no line for the hidden stop");
  }
  assert.deepEqual(leaks(w.stored()), []);
  // Aron's phone compares a pull's answer with load's list (js/store.js): the same lines.
  w.t.ms += 16000;
  const his = await w.who.Aron("syncPlan", {});
  assert.equal(his.ok, true, JSON.stringify(his));
  const listed = (await w.who.Aron("load")).data.planProblems;
  assert.deepEqual(his.data.problems.map((p) => p.id + "|" + p.message), listed.list.map((p) => p.id + "|" + p.message));
  assert.equal(stopOf(await w.who.Aron("load")).title, "Secret Evening");
  assert.equal(stopOf(await w.who.Mika("load")).title, "River Cruise", "the Hidden row is untouched: Mika's view does not change");
  // After the reveal the stop's notices come back as any stop's.
  assert.equal(P.hiddenOpen(P.hiddenFromRows([ROW], NAMES)[0], AFTER_MS), true);
});

// ---------- the net ----------

test("the net: words of the hidden stop typed elsewhere (an expense, a day) are kept out of a non-seeing answer, never out of a seeing one", async () => {
  const w = world();
  const e = await w.who.Mika("addExpense", { expense: { id: "hidexp000001", day: "2037-12-12", title: "River Cruise deposit", amount: 40, currency: "USD", paidBy: "Mika", split: NAMES } });
  assert.equal(e.ok, true, JSON.stringify(e));
  assert.equal(e.data.expense.title, "River Cruise deposit", "Mika sees what she typed");
  for (const k of ["Aron", "shared", "check"]) {
    const load = await w.who[k]("load");
    assert.deepEqual(leaks(load), [], k);
    assert.deepEqual(leaks(await w.who[k]("history")), [], k + " history");
  }
  const aron = (await w.who.Aron("load")).data.expenses.find((x) => x.id === "hidexp000001");
  assert.equal(aron.title, "… deposit");
  assert.equal((await w.who.Tess("load")).data.expenses.find((x) => x.id === "hidexp000001").title, "River Cruise deposit");
  assert.ok(w.fake.consoleLines.some((l) => l === "hidden: kept a value out of load"), "said in the log, with no value");
  assert.deepEqual(leaks(w.fake.consoleLines), []);
  w.t.ms = AFTER_MS;
  assert.equal((await w.who.Aron("load")).data.expenses.find((x) => x.id === "hidexp000001").title, "River Cruise deposit");
});

// ---------- fix round 1 (independent review, 2026-12-25) ----------

test("fix C1: History drops the hidden stop's lines and its pictures' lines for a holder who may not see it, whatever their words", async () => {
  const w = world();
  // A planner rename from before the cover: its old name is not the Hidden title, so the net cannot know it.
  seedLog(w, { via: "planner", summary: "renamed Harbour Night to Mystery Outing", before: JSON.stringify({ ...COVER, title: "Harbour Night" }), after: JSON.stringify(COVER) });
  const t = await w.who.Mika("addTicket", { ticket: pic() });
  assert.equal(t.ok, true, JSON.stringify(t));
  const tid = t.data.ticket.id;
  const refs = (env) => env.data.entries.map((e) => e.ref);
  for (const k of ["Aron", "shared", "check"]) {
    const h = await w.who[k]("history");
    assert.equal(h.ok, true, k + JSON.stringify(h));
    assert.equal(refs(h).includes(HID), false, k + ": the stop's lines");
    assert.equal(refs(h).includes(tid), false, k + ": its picture's line");
    assert.equal(JSON.stringify(h).includes("Harbour Night"), false, k);
    assert.equal(refs(await w.who[k]("history", { ref: HID })).length, 0, k + " asking for the stop by id");
  }
  for (const k of ["Mika", "Tess"]) {
    const h = await w.who[k]("history");
    assert.ok(refs(h).includes(HID) && refs(h).includes(tid), k + " sees them");
  }
  assert.ok(refs(await w.fake.claude("history")).includes(HID), "the connector sees them");
  w.t.ms = AFTER_MS;
  const after = await w.who.Aron("history");
  assert.ok(refs(after).includes(HID) && refs(after).includes(tid), "after the reveal Aron does");
});

test("fix I1: the net touches free text only: a non-seer's trip, people and other stops and stays are the same with and without the Hidden row", async () => {
  // A name on the hidden booking shared with another booking, how to get in shared too, and a place inside the trip's zone name.
  const row = { ...ROW, tk_name: "Mira Sample", tk_how: "Show the code at the gate", place: "Chicago" };
  const other = { id: "hidstop00003", date: "2037-12-12", time: "11:00", title: "Museum visit", tkRef: "MV-55120", tkName: "Mira Sample", tkHow: "Show the code at the gate" };
  const stays = PLAN.stays.map((y, i) => (i === 0 ? { ...y, tkName: "Mira Sample", tkRef: "ST-77310" } : y));
  const withRow = world({ hidden: [row], stops: [COVER, other], seed: { stays } });
  const without = world({ hidden: [], stops: [COVER, other], seed: { stays } });
  for (const k of ["Aron", "shared", "check"]) {
    const a = (await withRow.who[k]("load")).data;
    const b = (await without.who[k]("load")).data;
    assert.ok(JSON.stringify(b.trip).includes("Chicago"), "the trip's zone holds the place's word");
    assert.deepEqual(a.trip, b.trip, k + " trip");
    assert.deepEqual(a.people, b.people, k + " people");
    assert.deepEqual(a.stops.filter((s) => s.id !== HID), b.stops.filter((s) => s.id !== HID), k + " other stops");
    assert.deepEqual(a.stays, b.stays, k + " stays");
  }
  assert.equal(P.hiddenFromRows([row], NAMES)[0].texts.some((t) => t === "Mira Sample" || t === "Show the code at the gate"), false, "a booking name and how to get in are not texts for the net");
  // A free-text key is still netted; an id, a date, a zone, a link never.
  const r = P.hiddenScrub({ title: "River Cruise deposit", id: "River Cruise", tz: "America/River Cruise", link: "https://example.test/River Cruise", entries: [{ summary: "added River Cruise" }] }, ["River Cruise"]);
  assert.deepEqual(r.value, { title: "… deposit", id: "River Cruise", tz: "America/River Cruise", link: "https://example.test/River Cruise", entries: [{ summary: "added …" }] });
  assert.deepEqual(P.hiddenScrub({ trip: { title: "River Cruise" }, people: [{ note: "River Cruise" }] }, ["River Cruise"]).hits, 0, "never in trip or people");
});

test("fix I2: a Hidden tab that is there but cannot be read fails closed: only the owner and the connector are answered", async () => {
  const w = world({ seed: { missingColumns: ["Hidden.reveal_at"] } });
  const t = await w.who.Mika("addTicket", { ticket: pic() });
  assert.equal(t.ok, true, "the owner may still add one: " + JSON.stringify(t));
  const tid = t.data.ticket.id;
  for (const k of ["Aron", "Tess", "Nana", "shared", "check"]) {
    const r = await w.who[k]("load");
    assert.deepEqual([r.ok, r.error], [false, "server"], k + " load");
  }
  for (const [action, args] of [["ticket", { id: tid }], ["history", {}], ["removeTicket", { id: tid }], ["updateStop", { id: HID, patch: { time: "19:30" } }]]) {
    const before = w.snap();
    const r = await w.who.Aron(action, args);
    assert.deepEqual([r.ok, r.error], [false, "server"], "Aron " + action);
    assert.equal(w.snap(), before, "Aron " + action + " wrote nothing");
  }
  assert.equal((await w.who.Aron("rev")).ok, true, "the 20-second check still answers");
  const mika = await w.who.Mika("load");
  assert.equal(mika.ok, true);
  assert.ok(mika.data.tickets.some((x) => x.id === tid));
  assert.equal((await w.fake.claude("load")).ok, true);
  assert.ok(w.fake.consoleLines.concat(w.fake.logged || []).some((l) => /Hidden tab can.t be read/.test(l)), "the owner's log says why");
  // No Hidden tab at all (before migrate): nothing is hidden, everyone is answered.
  const none = world({ hidden: [], seed: { missingTabs: ["Hidden"] } });
  assert.equal((await none.who.Aron("load")).ok, true);
});

test("fix M1: when the hidden check fails after a write has landed, the write is answered; a read keeps the server sentence", async () => {
  const w = world();
  w.fake.world.hiddenScrub = () => { throw new Error("made-up failure"); };
  const e = await w.who.Aron("addExpense", { expense: { id: "hidexp000009", day: "2037-12-12", title: "Snacks", amount: 12, currency: "USD", paidBy: "Aron", split: NAMES } });
  assert.equal(e.ok, true, JSON.stringify(e));
  assert.ok(w.fake.tables.Expenses.some((x) => x.id === "hidexp000009"));
  for (const action of ["load", "history"]) assert.deepEqual([(await w.who.Aron(action)).ok, (await w.who.Aron(action)).error], [false, "server"], action);
});

// ---------- the card on file line (Stops.hold, 2026-12-26) ----------

const COVER_HOLD = "US$7 cover line, typed before it was hidden";

test("a hidden stop's card on file line: none on the cover, even one typed on the Stops row; the Hidden row's for who may see it, and for everyone but a viewer after the reveal", async () => {
  const w = world({ stops: [{ ...COVER, hold: COVER_HOLD }] });
  assert.equal(w.fake.tables.Stops.find((s) => s.id === HID).hold, COVER_HOLD, "the cell is there");
  for (const k of NOT_SEEING) {
    const env = await w.who[k]("load");
    assert.equal(stopOf(env).hold, "", k);
    for (const t of [COVER_HOLD, ROW.hold]) assert.equal(JSON.stringify(env).includes(t), false, k);
  }
  for (const k of ["Mika", "Tess"]) assert.equal(stopOf(await w.who[k]("load")).hold, ROW.hold, k);
  assert.equal(stopOf(await w.fake.claude("load", {})).hold, ROW.hold, "the connector");
  // The answer to a write is as the load: a time change from the person it is hidden from, on a phone that sends the line back as it has it.
  const r = await w.who.Aron("updateStop", { id: HID, patch: { time: "19:30", hold: "" } });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.data.stop.hold, "");
  assert.equal(w.fake.tables.Stops.find((s) => s.id === HID).hold, COVER_HOLD, "and the cell is left alone");
  for (const t of [COVER_HOLD, ROW.hold]) assert.equal(JSON.stringify(await w.who.Aron("history", {})).includes(t), false);
  for (const t of [COVER_HOLD, ROW.hold]) assert.equal(JSON.stringify(await w.who.Aron("history", { ref: HID })).includes(t), false);
  w.t.ms = AFTER_MS;
  for (const k of ["Aron", "shared", "Mika"]) assert.equal(stopOf(await w.who[k]("load")).hold, ROW.hold, k + " after the reveal");
  for (const k of ["Nana", "check"]) assert.equal(stopOf(await w.who[k]("load")).hold, "", k + " never");
});

test("a Hidden row with no card on file line: the Stops row's is only for who may see the stop until the reveal", async () => {
  const w = world({ stops: [{ ...COVER, hold: COVER_HOLD }], hidden: [{ ...ROW, hold: "" }] });
  for (const k of NOT_SEEING) assert.equal(stopOf(await w.who[k]("load")).hold, "", k);
  assert.equal(stopOf(await w.who.Mika("load")).hold, COVER_HOLD);
  w.t.ms = AFTER_MS;
  assert.equal(stopOf(await w.who.Aron("load")).hold, COVER_HOLD);
});

test("a surprise and a plain stop with the same card on file words: the plain stop's line and detail reach the hidden-from person whole", async () => {
  const same = "Card on file";
  const other = { id: "holdplain001", date: "2037-12-12", time: "12:00", title: "Made-up cantina", detail: "Card on file, table for 2", hold: "Card on file · US$10 a person if cancelled late" };
  const twin = { id: "holdplain002", date: "2037-12-12", time: "13:00", title: "Made-up bar", hold: same };
  const w = world({ stops: [COVER, other, twin], hidden: [{ ...ROW, hold: same }] });
  const env = await w.who.Aron("load");
  const get = (id) => env.data.stops.find((s) => s.id === id);
  assert.deepEqual([get(other.id).hold, get(other.id).detail, get(twin.id).hold], [other.hold, other.detail, same]);
  assert.equal(stopOf(env).hold, "");
  assert.deepEqual(leaks(env), []);
});

test("the connector can't change a surprise's card on file line before the reveal, nor after it when the Hidden row decides it", async () => {
  const w = world({ stops: [{ ...COVER, hold: COVER_HOLD }] });
  const change = () => w.fake.mcp({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "change_stop", arguments: { id: HID, hold: "Another fee" } } }, { t: "claude-token" }).result;
  for (const [ms, msg] of [[BEFORE_MS, SEER], [AFTER_MS, KEPT]]) {
    w.t.ms = ms;
    const r = change();
    assert.deepEqual([r.isError, r.content[0].text], [true, msg]);
    assert.equal(w.fake.tables.Stops.find((s) => s.id === HID).hold, COVER_HOLD);
  }
});

test("removing, restoring and undoing a surprise: no answer to the person it is hidden from has a card on file line", async () => {
  const w = world({ stops: [{ ...COVER, hold: COVER_HOLD }] });
  const clean = (r, what) => {
    assert.equal(r.ok, true, what + " " + JSON.stringify(r));
    assert.equal(r.data.stop.hold, "", what);
    for (const t of [COVER_HOLD, ROW.hold]) assert.equal(JSON.stringify(r).includes(t), false, what);
  };
  const time = await w.who.Aron("updateStop", { id: HID, patch: { time: "19:30" } });
  clean(time, "change");
  clean(await w.who.Aron("undo", { logId: time.data.logId }), "undo");
  clean(await w.who.Aron("deleteStop", { id: HID }), "delete");
  clean(await w.who.Aron("restoreStop", { id: HID }), "restore");
  assert.equal(w.fake.tables.Stops.find((s) => s.id === HID).hold, COVER_HOLD, "the cell stays");
});

test("a Hidden tab that can't be read: a removal that landed answers with no card on file line", async () => {
  const w = world({ stops: [{ ...COVER, hold: COVER_HOLD }], seed: { missingColumns: ["Hidden.reveal_at"] } });
  const r = await w.who.Aron("deleteStop", { id: HID });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(w.fake.tables.Stops.find((s) => s.id === HID).deleted_at, "it landed");
  assert.equal(r.data.stop.hold, "");
  assert.equal(JSON.stringify(r).includes(COVER_HOLD), false);
});
