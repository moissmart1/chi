/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// Following the whole planner (2026-12-24): the Plan tab's notes, the
// Itinerary, Activities and Eats tabs, renames that clear what was written for
// the old name, private bits kept out, the planner timer and locate staying in
// the trip's city. Pure helpers from Pure.js, then the pull through the fake
// backend (the real Actions.js) and its fake planner. Every value is made up:
// venues, streets, numbers, ids and the sheet id.
const test = require("node:test");
const assert = require("node:assert/strict");
const P = require("../backend/Pure.js");
const { createFakeBackend, CHECK_KEY } = require("./fake-backend.cjs");

const DAYS = ["2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"];
const HEAD = ["stop_id", "date", "time", "what", "booked", "fixed", "notes"];
const prow = (o) => HEAD.map((h) => (o[h] === undefined ? "" : o[h]));

// ---------- the Plan tab rows, shaped like the real ones ----------

const COCOA = { stop_id: "testplan0001", date: "2026-12-30", time: "16:30", what: "Hot chocolate: Cocoa Nook", notes: "830 N Maplewood Ave, on the shopping street. Open 9:00-19:00. Backup: Bean Shed, 400 N Maplewood Ave. Leave for the arena by 17:45" };
const OLIVE = { stop_id: "testplan0002", date: "2026-12-30", time: "13:15", what: "Lunch: Olivetto", booked: "yes", fixed: "yes", notes: "302 N Fernwood St, West Side. Table for 2. Leave the glasshouse by 12:30 (19 min in all, Green Line to Pretend)" };
const DEEP = { stop_id: "testplan0003", date: "2026-12-29", time: "19:00", what: "Deep dish #2: Pie Barn - the big one", notes: "2207 N Cloverleaf Ave. Order at the counter." };
const PARK = { stop_id: "testplan0004", date: "2026-12-28", time: "10:00", what: "Option: Lakeside walk", notes: "1655 N Sheffield" };
const BARE = { stop_id: "testplan0005", date: "2026-12-27", time: "09:00", what: "Breakfast counter", notes: "Party of 4 People. Quick bite." };
const PLAN_ROWS = [COCOA, OLIVE, DEEP, PARK, BARE];

// ---------- addresses and venues (R3) ----------

test("planAddress: the first street address of every Plan row, in the shapes the planner writes", () => {
  const want = { testplan0001: "830 N Maplewood Ave", testplan0002: "302 N Fernwood St", testplan0003: "2207 N Cloverleaf Ave", testplan0004: "1655 N Sheffield", testplan0005: "" };
  for (const r of PLAN_ROWS) assert.equal(P.planAddress(r.notes), want[r.stop_id], r.stop_id);
  assert.equal(P.planAddress("Bean Shed, 400 N Maplewood Ave."), "400 N Maplewood Ave");
  assert.equal(P.planAddress("Suite 12 400 S Example Blvd"), "400 S Example Blvd", "a number before the address is not it");
  assert.equal(P.planAddress("880 Pretend Rd"), "880 Pretend Rd", "the kind of street without a direction, three digits or more");
  assert.equal(P.planAddress("12 E Made Up Way."), "12 E Made Up Way");
  for (const none of ["13:15 Lunch: Olivetto", "Open 9:00-19:00", "Table for 2 People", "19 min in all", "$40 Two drinks", "Deep dish #2: Pie Barn", "", null]) assert.equal(P.planAddress(none), "", String(none));
});

test("planVenue: a title less its Word(s): prefix, its trailing ' - …' and its [tags]; planPlace builds venue, address, Chicago", () => {
  assert.equal(P.planVenue(COCOA.what), "Cocoa Nook");
  assert.equal(P.planVenue(OLIVE.what), "Olivetto");
  assert.equal(P.planVenue(DEEP.what), "Pie Barn");
  assert.equal(P.planVenue(PARK.what), "Lakeside walk");
  assert.equal(P.planVenue("Dinner: Spot [BOOKED]"), "Spot");
  assert.equal(P.planVenue("Plain stop"), "Plain stop");
  assert.equal(P.planPlace(COCOA.what, P.planAddress(COCOA.notes)), "Cocoa Nook, 830 N Maplewood Ave, Chicago");
  assert.equal(P.planPlace(OLIVE.what, P.planAddress(OLIVE.notes)), "Olivetto, 302 N Fernwood St, Chicago");
  assert.equal(P.planPlace(BARE.what, ""), "");
  assert.ok(P.planPlace("x".repeat(80), "1 N Long St").length <= 200);
});

test("planTitleKey: case, spacing and curly or straight quotes are no rename", () => {
  assert.equal(P.planTitleKey("Lou’s  Pie"), P.planTitleKey(" lou's pie "));
  assert.equal(P.planTitleKey("“Big” Show"), P.planTitleKey("\"big\" show"));
  assert.notEqual(P.planTitleKey("Ghost Cocoa"), P.planTitleKey("Hot chocolate: Hearth Cocoa"));
});

// ---------- A1: private bits out ----------

const PRIVATE = ["11112222", "333444", "TOCK-R-XXXXXX", "555666777", "12-34567/ZZ9", "99887766", "321.09", "C$456", "87.65", "12.34", "Link card", "Card on file"];
const SCRUBBED = [
  ["Hotel stay. Grandstay conf 11112222. Breakfast included.", "Hotel stay. Breakfast included."],
  ["OpenTable conf 333444, window seat.", "window seat."],
  ["Tock conf TOCK-R-XXXXXX. Arrive 10 min early.", "Arrive 10 min early."],
  ["Tickets: order #555666777. Doors at 7.", "Doors at 7."],
  ["Ticketmaster order 12-34567/ZZ9 (mobile tickets).", "mobile tickets."],
  ["Grandstay #99887766 on file. Late checkout asked.", "Late checkout asked."],
  ["US$321.09 for two (about C$456). Great view.", "Great view."],
  ["Paid US$9 (about C$12.34). Coat check.", "Coat check."],
  ["2 General Admission, US$87.65.", "2 General Admission."],
  ["Card on file is a one-time Link card. Arrive early.", "Arrive early."],
  ["$12.50 at the door.", "$12.50 at the door."],
  ["US$11 adult; US$7 student with ID at the desk.", "US$11 adult; US$7 student with ID at the desk."],
  ["Try the ribs, about US$15-25 each.", "Try the ribs, about US$15-25 each."],
  ["Deep dish #2 is the classic.", "Deep dish #2 is the classic."],
  ["Booking required. Order at the counter.", "Booking required. Order at the counter."],
  ["First line, conf 123456.\nSecond line stays.", "First line.\nSecond line stays."],
];

test("planScrub (A1): confirmation, order and reservation numbers, paid amounts with their conversions and card lines go; prices still to pay stay", () => {
  for (const [given, want] of SCRUBBED) assert.equal(P.planScrub(given), want, given);
  const all = P.planScrub(SCRUBBED.map((x) => x[0]).join(" "));
  for (const bit of PRIVATE) assert.equal(all.includes(bit), false, bit);
  assert.equal(P.planScrub(""), "");
  assert.equal(P.planScrub(null), "");
});

test("planFromRows reads each stop's notes scrubbed, and null when the header has no notes column", () => {
  const r = P.planFromRows([HEAD, prow({ ...OLIVE, notes: OLIVE.notes + " OpenTable conf 333444." })], DAYS);
  assert.equal(r.notes.testplan0002, OLIVE.notes + ".");
  assert.equal(P.planFromRows([HEAD.slice(0, 6), prow(OLIVE).slice(0, 6)], DAYS).notes, null);
});

// ---------- the Itinerary tab (R3) ----------

function itinerary(cells) {
  // Rows 1–5 a title and blanks, row 6 the days in C–I, rows 7–12 other lines, rows 13+ time bands.
  const rows = [["Trip itinerary"], [], [], [], [], ["", "DATE", "Dec 26", "Dec 27", "Dec 28", "Dec 29", "Dec 30", "Dec 31", "Jan 1"]];
  rows.push(["", "AREA", "Made-up area", "", "", "", "", "Riverside", ""]);
  while (rows.length < 12) rows.push([]);
  const bands = ["08:00 - 12:00\nMorning", "12:00 - 14:00\nLunch", "14:00 - 18:00\nAfternoon", "18:00 - 23:00\nEvening"];
  bands.forEach((label, i) => {
    const row = ["", label];
    DAYS.forEach((d, j) => row.push((cells[d] && cells[d][i]) || ""));
    rows.push(row);
  });
  return rows;
}
const ITIN = itinerary({
  "2026-12-30": [
    "09:00 Breakfast at the hotel\nquick one",
    "13:15 Lunch: Olivetto, 302 N Fernwood St (West Side) [BOOKED] - regular indoor table for 2. Leave the glasshouse by 12:30 (Green Line to Pretend, 19 min in all).",
    "16:30 Ghost Cocoa hot chocolate, 77 E Oldname St. Leave by 17:45, walk 10 min.\n17:00 extra line\n20:00 Arena show - last entry 20:00",
    "",
  ],
  "2026-12-28": ["Morning stroll first\n10:00 Lakeside walk along the shore path. Bus 146 back, 20 min.", "", "", ""],
});

test("itineraryFromRows: the days from row 6, the time bands from row 13; each timed line with the lines after it", () => {
  const got = P.itineraryFromRows(ITIN, DAYS).byDate;
  assert.deepEqual(Object.keys(got).sort(), ["2026-12-28", "2026-12-30"]);
  assert.deepEqual(got["2026-12-30"].map((e) => e.time), ["09:00", "13:15", "16:30", "17:00", "20:00"]);
  assert.equal(got["2026-12-30"][0].text, "09:00 Breakfast at the hotel quick one");
  assert.deepEqual(got["2026-12-28"].map((e) => [e.time, e.text.slice(0, 12)]), [["", "Morning stro"], ["10:00", "10:00 Lakesi"]]);
  assert.deepEqual(P.itineraryFromRows(null, DAYS).byDate, {});
  assert.deepEqual(P.itineraryFromRows([["no days here"]], DAYS).byDate, {});
});

test("itineraryEntry: the line at the stop's time when it shares the venue's words, else the best title match; a stale line at that time is not taken", () => {
  const e = P.itineraryFromRows(ITIN, DAYS).byDate["2026-12-30"];
  assert.match(P.itineraryEntry(e, "13:15", OLIVE.what), /^13:15 Lunch: Olivetto/);
  assert.match(P.itineraryEntry(e, "12:45", OLIVE.what), /^13:15 Lunch: Olivetto/, "a time moved in the Plan tab: found by its title");
  assert.equal(P.itineraryEntry(e, "16:30", "Hot chocolate: Hearth Cocoa"), "", "the 16:30 line is the old name's: better blank than wrong");
  assert.equal(P.itineraryEntry(e, "21:00", "Something else"), "");
});

test("planEntryBody, planDetail and planDirections: the text less time and title, detail cut at a sentence, directions from the travel sentences", () => {
  const e = P.itineraryFromRows(ITIN, DAYS).byDate["2026-12-30"];
  const body = P.planEntryBody(P.itineraryEntry(e, "13:15", OLIVE.what), OLIVE.what);
  assert.equal(body, "302 N Fernwood St (West Side) - regular indoor table for 2. Leave the glasshouse by 12:30 (Green Line to Pretend, 19 min in all).");
  assert.equal(P.planDetail(body), "302 N Fernwood St (West Side) - regular indoor table for 2.");
  assert.ok(P.planDetail("a".repeat(200)).length <= 120);
  assert.equal(P.planDetail("First part is long " + "x".repeat(90) + "; second part. Next."), "First part is long " + "x".repeat(90));
  assert.equal(P.planDirections([OLIVE.notes, body]), "Leave the glasshouse by 12:30 (19 min in all, Green Line to Pretend)");
  assert.equal(P.planDirections(["Table for 2.", body]), "Leave the glasshouse by 12:30 (Green Line to Pretend, 19 min in all).");
  assert.equal(P.planDirections([COCOA.notes]), "", "\"Leave for the arena by\" is the way to the next stop, not to this one");
  assert.equal(P.planDirections(["Open late. Great cocoa."]), "");
  assert.ok(P.planDirections(["Take the bus. ".repeat(40)]).length <= 300);
});

// ---------- the Activities and Eats tabs ----------

const ACTIVITIES = [["Activities"], [], [], [], ["", "Area", "Activity", "Type", "Booking?", "Priority", "Cost", "Status", "Day", "Link", "Notes"],
  ["", "North", "Lakeside walk", "Outdoor", "", "", "", "", "Dec 28", "https://example.test/lake", "Start at 12 N Shoreline Dr. Bus 146."],
  ["", "Loop", "Glass museum", "Museum", "", "", "", "", "", "https://example.test/glass", "50 E Pane Ave"]];
const EATS = [["Eats"], ["", "Notes", "Place", "Link", "Day"], ["", "Tock conf TOCK-R-XXXXXX. 18 W Crust Ln.", "Pie Barn", "https://example.test/pie", "Dec 29"]];

test("planPlacesFromRows: columns found by name in either tab's header row, notes scrubbed; planPlaceFor matches a name in the title or the venue in the name, on its day", () => {
  const acts = P.planPlacesFromRows(ACTIVITIES, DAYS);
  assert.deepEqual(acts.map((a) => [a.name, a.link, a.day]), [["Lakeside walk", "https://example.test/lake", "2026-12-28"], ["Glass museum", "https://example.test/glass", ""]]);
  const eats = P.planPlacesFromRows(EATS, DAYS);
  assert.deepEqual(eats, [{ name: "Pie Barn", link: "https://example.test/pie", notes: "18 W Crust Ln.", day: "2026-12-29" }]);
  const all = acts.concat(eats);
  assert.equal(P.planPlaceFor(all, "2026-12-28", PARK.what).name, "Lakeside walk");
  assert.equal(P.planPlaceFor(all, "2026-12-29", DEEP.what).name, "Pie Barn");
  assert.equal(P.planPlaceFor(all, "2026-12-30", DEEP.what), null, "another day's row is not this stop's");
  assert.equal(P.planPlaceFor(all, "2026-12-31", "Visit: Glass museum annex"), null, "a name inside the title on no shared day is not enough");
  assert.equal(P.planPlaceFor(all, "2026-12-31", "Visit: Glass museum").name, "Glass museum", "the name is the venue");
  assert.deepEqual(P.planPlacesFromRows([["nothing"]], DAYS), []);
});

// ---------- the rules together (planFill) ----------

const SRC = { entries: P.itineraryFromRows(ITIN, DAYS).byDate["2026-12-30"], places: P.planPlacesFromRows(ACTIVITIES, DAYS).concat(P.planPlacesFromRows(EATS, DAYS)) };
const OWN = { title: "Lunch: Olivetto", note: "", place: "Olivetto, West Side", detail: "Our own researched line", gettingThere: "Our own directions", travelMin: 19, photo: "https://img.example.test/o.jpg", lat: "41.1", lng: "-87.1", link: "", noteFromPlanner: false };
const fill = (p, cur, src = SRC) => P.planFill({ date: "2026-12-30", time: "13:15", note: null, ...p }, cur, src);

test("R1: the Plan tab's address wins over the app's own place, and the pin goes with the old place (R4)", () => {
  const f = fill({ title: OLIVE.what, note: OLIVE.notes }, OWN);
  assert.equal(f.fields.place, "Olivetto, 302 N Fernwood St, Chicago");
  assert.deepEqual([f.fields.lat, f.fields.lng], ["", ""]);
  // Hand-written detail and directions stay while the title is the same.
  assert.deepEqual([f.fields.detail, f.fields.gettingThere, f.fields.travelMin, f.fields.photo], [OWN.detail, OWN.gettingThere, 19, OWN.photo]);
  assert.deepEqual(f.notices.map((n) => n.kind), ["directions"], "directions kept while the place changed: a line asks for a look");
  // The same pull again: nothing changes, no line.
  const again = fill({ title: OLIVE.what, note: OLIVE.notes }, { ...OWN, ...f.fields, noteFromPlanner: f.noteLed });
  assert.deepEqual(again.fields, f.fields);
  assert.deepEqual(again.notices, []);
});

test("A3: the Itinerary, Activities and Eats tabs only fill what is empty after the Plan tab", () => {
  // No address in the Plan notes: the Itinerary's would fill an empty place, never the app's own.
  const kept = fill({ title: OLIVE.what, note: "Table for 2." }, OWN);
  assert.equal(kept.fields.place, OWN.place);
  assert.deepEqual([kept.fields.lat, kept.fields.lng], [OWN.lat, OWN.lng]);
  const empty = fill({ title: OLIVE.what, note: "Table for 2." }, { ...OWN, place: "", detail: "", gettingThere: "" });
  assert.equal(empty.fields.place, "Olivetto, 302 N Fernwood St, Chicago");
  assert.equal(empty.fields.detail, "302 N Fernwood St (West Side) - regular indoor table for 2.");
  assert.equal(empty.fields.gettingThere, "Leave the glasshouse by 12:30 (Green Line to Pretend, 19 min in all).");
  // The Plan notes' directions win over the Itinerary's for an empty field.
  const plan = fill({ title: OLIVE.what, note: OLIVE.notes }, { ...OWN, gettingThere: "" });
  assert.equal(plan.fields.gettingThere, "Leave the glasshouse by 12:30 (19 min in all, Green Line to Pretend)");
  // A link only from Activities/Eats, only when the app has none.
  const park = P.planFill({ title: PARK.what, date: "2026-12-28", time: "10:00", note: null }, { ...OWN, title: PARK.what, link: "" }, { entries: [], places: SRC.places });
  assert.equal(park.fields.link, "https://example.test/lake");
  const ownLink = P.planFill({ title: PARK.what, date: "2026-12-28", time: "10:00", note: null }, { ...OWN, title: PARK.what, link: "https://own.example.test/x" }, { entries: [], places: SRC.places });
  assert.equal(ownLink.fields.link, "https://own.example.test/x");
});

test("R2: a rename clears place, detail, directions, minutes, photo and pin unless the same pull supplies them, and says so", () => {
  const ghost = { ...OWN, title: "Ghost Cocoa hot chocolate", place: "Ghost Cocoa, 77 E Oldname St", detail: "The old shop's line", gettingThere: "Walk to the old shop", note: "" };
  const f = P.planFill({ title: "Hot chocolate: Hearth Cocoa", date: "2026-12-30", time: "16:30", note: "" }, ghost, SRC);
  assert.deepEqual([f.fields.place, f.fields.detail, f.fields.gettingThere, f.fields.travelMin, f.fields.photo, f.fields.lat, f.fields.lng], ["", "", "", 0, "", "", ""]);
  assert.deepEqual(f.notices, [{ kind: "renamed", message: "Changed in the planner from Ghost Cocoa hot chocolate to Hot chocolate: Hearth Cocoa. Details and directions were cleared." }]);
  // Supplied in the same pull: the planner's replaces it.
  const g = P.planFill({ title: "Hot chocolate: Hearth Cocoa", date: "2026-12-30", time: "16:30", note: "12 N Hearth Ave. Walk 5 min from the hotel." }, ghost, SRC);
  assert.equal(g.fields.place, "Hearth Cocoa, 12 N Hearth Ave, Chicago");
  assert.equal(g.fields.gettingThere, "Walk 5 min from the hotel.");
  assert.equal(g.fields.detail, "", "no Itinerary line for the new name");
  assert.match(g.notices[0].message, /Details and directions were cleared\.$/, "the detail and photo had no replacement");
  // Case, spacing and quotes only: no rename.
  const same = P.planFill({ title: "lunch:  OLIVETTO", date: "2026-12-30", time: "13:15", note: null }, OWN, { entries: [], places: [] });
  assert.deepEqual(same.fields.detail, OWN.detail);
  assert.deepEqual(same.notices, []);
});

test("A2: an empty planner note keeps the app's own note; it clears one the planner gave, or on a rename; a planner note wins and is marked", () => {
  const own = { ...OWN, note: "Our hand note" };
  assert.deepEqual([fill({ title: OLIVE.what, note: "" }, own).fields.note, fill({ title: OLIVE.what, note: "" }, own).noteLed], ["Our hand note", false]);
  assert.deepEqual([fill({ title: OLIVE.what, note: "" }, { ...own, noteFromPlanner: true }).fields.note, fill({ title: OLIVE.what, note: "" }, { ...own, noteFromPlanner: true }).noteLed], ["", false]);
  assert.equal(fill({ title: "Lunch: Somewhere new", note: "" }, own).fields.note, "", "renamed");
  const led = fill({ title: OLIVE.what, note: "Planner words." }, own);
  assert.deepEqual([led.fields.note, led.noteLed], ["Planner words.", true]);
  assert.deepEqual([fill({ title: OLIVE.what, note: null }, own).fields.note, fill({ title: OLIVE.what, note: null }, own).noteLed], ["Our hand note", false], "no notes column: left as it is");
  assert.equal(fill({ title: OLIVE.what, note: "w ".repeat(700) }, own).fields.note.length <= P.PLAN_NOTE_MAX_, true);
});

test("R6: validateStop takes a planner note up to 1000 letters; a phone's own new note stays at 300, a long one it leaves as it is passes", () => {
  const stop = { id: "testplan0002", date: "2026-12-30", title: "Lunch: Olivetto", note: "n".repeat(900) };
  assert.equal(P.validateStop(stop, DAYS).ok, false);
  assert.equal(P.validateStop(stop, DAYS, { planner: true }).ok, true);
  assert.equal(P.validateStop(stop, DAYS, { keptNote: "n".repeat(900) }).ok, true);
  assert.equal(P.validateStop({ ...stop, note: "m".repeat(301) }, DAYS, { keptNote: "n".repeat(900) }).ok, false);
  assert.equal(P.validateStop({ ...stop, note: "n".repeat(1001) }, DAYS, { planner: true }).ok, false);
});

// ---------- through the pull ----------

const KEY = "test-key";
const PLANNER_ID = "fakePlannerSheet_0123456789abcdefXYZ";
const CHI_ROWS = {
  Trip: [["name", "Made-up trip"], ["start", "2026-12-26"], ["end", "2027-01-01"], ["home", "CAD"], ["currency", "USD"], ["tz", "America/Chicago"]].map(([key, value]) => ({ key, value })),
  People: [{ name: "Mo", initials: "MO", order: 1, etransfer: "", simplify: true, email: "", photo: "" }, { name: "Izzah", initials: "IZ", order: 2, etransfer: "", simplify: true, email: "", photo: "" }],
  Days: DAYS.map((date) => ({ date, city: "Chicago", title: "" })),
};
const GHOST = { id: "testplan0001", date: "2026-12-30", time: "16:30", title: "Ghost Cocoa hot chocolate", detail: "The old shop's line", gettingThere: "Walk to the old shop", travelMin: 8, place: "Ghost Cocoa, 77 E Oldname St", booked: false, link: "https://ghost.example.test", photo: "https://img.example.test/ghost.jpg", note: "", lat: "41.89", lng: "-87.62", fromPlanner: true };
const OLIVE_STOP = { id: "testplan0002", date: "2026-12-30", time: "13:15", title: "Lunch: Olivetto", booked: true, fixed: true, detail: "Our own researched line", gettingThere: "", place: "", note: "", fromPlanner: true };

function linked({ stops = [GHOST, OLIVE_STOP], plan, tabs = {}, follow = true, props = {}, lockFails, hidden = [] } = {}) {
  const at = { now: "2026-12-24T15:00:00.000Z" };
  const plannerTabs = { Plan: plan || [HEAD, prow({ ...COCOA, what: "Ghost Cocoa hot chocolate", notes: "" }), prow({ ...OLIVE, notes: "" })], Itinerary: ITIN, Activities: ACTIVITIES, Eats: EATS, ...tabs };
  const fake = createFakeBackend({ seedRows: CHI_ROWS, plannerId: PLANNER_ID, plannerTabs, stops, hidden, props: { ...(follow ? { PLAN_FOLLOW: "on" } : {}), ...props } }, { clock: () => at.now, lockFails });
  const call = (action, args = {}, actor = "Mo") => fake({ key: KEY, actor, action, args });
  call.fake = fake;
  call.at = at;
  return call;
}
const later = (call, seconds) => { call.at.now = new Date(Date.parse(call.at.now) + seconds * 1000).toISOString(); };
const stored = (call, id) => call.fake.tables.Stops.find((r) => r.id === id);
const setPlan = (call, ...rows) => { call.fake.planner.tabs.Plan = [HEAD, ...rows.map(prow)]; };
function clean(call) {
  assert.deepEqual(call.fake.planner.writes, [], "nothing was written to the planner");
  assert.equal(call.fake.planner.calls.some((c) => c.op !== "read"), false, "only reads reached the planner");
  assert.equal(call.fake.planner.calls.some((c) => c.appLock), false, "never read under the app's lock");
}

test("Ghost Cocoa → Hearth Cocoa: a rename in the planner leaves none of the old shop's place, detail, directions, photo or pin, and the list says so", async () => {
  const call = linked();
  const first = await call("syncPlan", {});
  assert.equal(first.ok, true, JSON.stringify(first));
  assert.equal(stored(call, GHOST.id).place, GHOST.place, "same name: the app's own place stays");
  later(call, 20);
  // The planner renames the stop; its Itinerary line at 16:30 still names the old shop.
  setPlan(call, { ...COCOA, what: "Hot chocolate: Hearth Cocoa", notes: "" }, { ...OLIVE, notes: "" });
  const r = await call("syncPlan", {});
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.data.changed, 1);
  const row = stored(call, GHOST.id);
  assert.deepEqual([row.title, row.place, row.detail, row.getting_there, row.travel_min, row.photo, row.lat, row.lng], ["Hot chocolate: Hearth Cocoa", "", "", "", 0, "", "", ""]);
  const line = "Changed in the planner from Ghost Cocoa hot chocolate to Hot chocolate: Hearth Cocoa. Details and directions were cleared.";
  assert.deepEqual(r.data.problems.filter((p) => p.id === GHOST.id).map((p) => p.message), [line]);
  const load = (await call("load")).data;
  assert.deepEqual(load.planProblems.list.filter((p) => p.id === GHOST.id).map((p) => [p.message, p.row]), [[line, 2]]);
  const shown = load.stops.find((s) => s.id === GHOST.id);
  assert.deepEqual([shown.place, shown.detail, shown.gettingThere, shown.photo], ["", "", "", ""]);
  // The line stays on later pulls (an app write in between makes them full pulls), and goes after three days.
  later(call, 20);
  assert.equal((await call("updateStop", { id: OLIVE_STOP.id, patch: { detail: "Edited here" } })).ok, true);
  later(call, 70);
  const next = await call("syncPlan", { auto: true });
  assert.deepEqual(next.data.problems.filter((p) => p.id === GHOST.id).map((p) => p.message), [line]);
  later(call, 3 * 24 * 3600 + 60);
  assert.equal((await call("updateStop", { id: OLIVE_STOP.id, patch: { detail: "Edited again" } })).ok, true);
  const gone = await call("syncPlan", { auto: true });
  assert.deepEqual(gone.data.problems.filter((p) => p.id === GHOST.id), []);
  clean(call);
});

test("new stops come in with the planner's note, place, detail, directions and link; the note is marked the planner's", async () => {
  const call = linked({ plan: [HEAD, ...PLAN_ROWS.map(prow)] });
  const r = await call("syncPlan", {});
  assert.equal(r.ok, true, JSON.stringify(r));
  const park = stored(call, PARK.stop_id);
  assert.deepEqual([park.title, park.place, park.note, park.link, park.note_planner, park.planner], [PARK.what, "Lakeside walk, 1655 N Sheffield, Chicago", "1655 N Sheffield", "https://example.test/lake", "yes", "yes"]);
  assert.equal(park.detail, "along the shore path. Bus 146 back, 20 min.");
  assert.equal(park.getting_there, "Bus 146 back, 20 min.");
  const deep = stored(call, DEEP.stop_id);
  assert.deepEqual([deep.place, deep.link], ["Pie Barn, 2207 N Cloverleaf Ave, Chicago", "https://example.test/pie"]);
  const bare = stored(call, BARE.stop_id);
  assert.deepEqual([bare.place, bare.detail, bare.getting_there], ["", "", ""], "nothing found: blank, never guessed");
  // OLIVE was the app's already: its hand detail stays; the Plan notes give place, directions and note.
  const olive = stored(call, OLIVE.stop_id);
  assert.deepEqual([olive.detail, olive.place, olive.getting_there, olive.note_planner], ["Our own researched line", "Olivetto, 302 N Fernwood St, Chicago", "Leave the glasshouse by 12:30 (19 min in all, Green Line to Pretend)", "yes"]);
  clean(call);
});

test("A1 through the pull: nothing stripped reaches the Stops tab, the Log, planProblems, load or any Script Property", async () => {
  const dirty = "Grandstay conf 11112222. OpenTable conf 333444. Tock conf TOCK-R-XXXXXX. Tickets: order #555666777. Ticketmaster order 12-34567/ZZ9. Grandstay #99887766 on file. US$321.09 for two (about C$456). Paid US$9 (about C$12.34). 2 General Admission, US$87.65. Card on file is a one-time Link card. 302 N Fernwood St. $12.50 at the door.";
  const call = linked({ plan: [HEAD, prow({ ...COCOA, what: "Hot chocolate: Hearth Cocoa", notes: dirty }), prow({ ...OLIVE, notes: dirty })], tabs: { Eats: [["", "Place", "Notes", "Link"], ["", "Olivetto", dirty, ""]] } });
  const r = await call("syncPlan", {});
  assert.equal(r.ok, true, JSON.stringify(r));
  const load = await call("load");
  const everywhere = JSON.stringify([call.fake.tables, call.fake.props, r, load]);
  for (const bit of PRIVATE) assert.equal(everywhere.includes(bit), false, bit);
  assert.match(stored(call, OLIVE.stop_id).note, /\$12\.50 at the door\./, "a price still to pay stays");
  clean(call);
});

test("A2 through the pull and the guard: a planner note can't be changed on a phone; an empty planner note clears only the planner's; a long planner note never blocks another edit", async () => {
  const long = "Planner words. ".repeat(60).trim();
  const call = linked({ plan: [HEAD, prow({ ...COCOA, what: GHOST.title, notes: "" }), prow({ ...OLIVE, notes: long })], stops: [{ ...GHOST, note: "Our hand note" }, OLIVE_STOP] });
  await call("syncPlan", {});
  assert.equal(stored(call, GHOST.id).note, "Our hand note", "empty planner note: the hand note stays");
  assert.equal(stored(call, OLIVE.stop_id).note, long);
  const refused = await call("updateStop", { id: OLIVE.stop_id, patch: { note: "mine" } });
  assert.deepEqual([refused.ok, refused.error], [false, "planner_led"]);
  const detail = await call("updateStop", { id: OLIVE.stop_id, patch: { detail: "A new line" } });
  assert.equal(detail.ok, true, JSON.stringify(detail));
  assert.equal((await call("updateStop", { id: GHOST.id, patch: { note: "Our new hand note" } })).ok, true, "the app's own note is the app's");
  later(call, 20);
  setPlan(call, { ...COCOA, what: GHOST.title, notes: "" }, { ...OLIVE, notes: "" });
  await call("syncPlan", {});
  assert.deepEqual([stored(call, OLIVE.stop_id).note, stored(call, OLIVE.stop_id).note_planner], ["", ""]);
  assert.equal(stored(call, GHOST.id).note, "Our new hand note");
  clean(call);
});

test("A4: syncPlan { dry: true } lists each change field by field, before and after, and writes nothing", async () => {
  const call = linked({ follow: false, plan: [HEAD, prow({ ...COCOA, what: "Hot chocolate: Hearth Cocoa", notes: "" }), prow({ ...OLIVE, notes: OLIVE.notes }), prow(PARK)] });
  // The check key, as the session runs it (it never reads a personal link).
  const dry = (args) => call.fake({ key: CHECK_KEY, action: "syncPlan", args });
  const tables = JSON.stringify(call.fake.tables);
  const props = JSON.stringify(call.fake.props);
  const r = await dry({ dry: true });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(JSON.stringify(call.fake.tables), tables, "no table changed");
  const { PLAN_DRY_AT, ...rest } = call.fake.props;
  assert.equal(PLAN_DRY_AT, call.at.now);
  assert.equal(JSON.stringify(rest), props, "no other property");
  const d = r.data;
  assert.equal(d.dry, true);
  assert.equal(d.following, false);
  const ghost = d.edits.find((e) => e.id === GHOST.id);
  assert.deepEqual(ghost.changes.title, [GHOST.title, "Hot chocolate: Hearth Cocoa"]);
  assert.deepEqual(ghost.changes.place, [GHOST.place, ""]);
  assert.deepEqual(ghost.changes.photo, [GHOST.photo, ""]);
  assert.deepEqual(ghost.changes.lat, [GHOST.lat, ""]);
  assert.equal(ghost.notices.length, 1);
  const olive = d.edits.find((e) => e.id === OLIVE.stop_id);
  assert.deepEqual(olive.changes.place, ["", "Olivetto, 302 N Fernwood St, Chicago"]);
  assert.deepEqual(olive.changes.noteFromPlanner, [false, true]);
  assert.equal(olive.changes.detail, undefined, "hand detail kept");
  assert.deepEqual(d.adds.map((a) => [a.id, a.fields.place]), [[PARK.stop_id, "Lakeside walk, 1655 N Sheffield, Chicago"]]);
  assert.equal((await dry({ dry: true })).error, "too_soon");
  assert.equal((await dry({ dry: "yes" })).error, "bad_input");
  later(call, 20);
  // Then the pull does what it said.
  call.fake.props.PLAN_FOLLOW = "on";
  await call("syncPlan", {});
  assert.equal(stored(call, OLIVE.stop_id).place, "Olivetto, 302 N Fernwood St, Chicago");
  assert.equal(stored(call, GHOST.id).place, "");
  clean(call);
});

test("an old Sheet with no note_planner column says migrate before any read", async () => {
  const call = createFakeBackend({ seedRows: CHI_ROWS, plannerId: PLANNER_ID, plannerTabs: { Plan: [HEAD] }, stops: [], props: { PLAN_FOLLOW: "on" }, missingColumns: ["Stops.note_planner"] });
  const r = await call({ key: KEY, actor: "Mo", action: "syncPlan", args: {} });
  assert.equal(r.error, "needs_migrate");
  assert.equal(call.planner.calls.length, 0);
});

// ---------- R7: the planner timer ----------

test("tickPlanner: off does nothing; on, it pulls like a phone's auto ask, keeps the same gaps, moves rev only on a change, then locates", async () => {
  const off = linked({ follow: false });
  assert.equal(JSON.stringify(off.fake.world.tickPlanner()), JSON.stringify({ pulled: null, located: null }));
  assert.equal(off.fake.planner.calls.length, 0);

  const call = linked();
  call.fake.geocoder.answer = (q) => (q.startsWith("Olivetto, 302 N Fernwood St, Chicago") ? { lat: 41.885, lng: -87.649 } : null);
  setPlan(call, { ...COCOA, what: GHOST.title, notes: "" }, { ...OLIVE, notes: OLIVE.notes });
  const rev0 = (await call("rev")).rev;
  const one = call.fake.world.tickPlanner();
  assert.equal(one.pulled.ok, true, JSON.stringify(one.pulled));
  assert.deepEqual([one.pulled.data.changed, one.pulled.data.same], [1, 1], "the lunch takes its notes; the cocoa stop is the same");
  assert.equal(stored(call, OLIVE.stop_id).lat, "41.885", "located after the pull, by the planner's place alone");
  assert.ok((await call("rev")).rev > rev0);
  const logged = call.fake.tables.Log.filter((l) => l.via === "planner").map((l) => l.who);
  assert.ok(logged.length > 0 && logged.every((w) => w === "Mo"), "in the trip's first person's name, via the planner");
  // Within a minute, the planner changed: skipped, as a phone's auto ask is (PLAN_PULLED_AT).
  later(call, 30);
  setPlan(call, { ...COCOA, what: GHOST.title, notes: "Open late." }, { ...OLIVE, notes: OLIVE.notes });
  const rev1 = (await call("rev")).rev;
  const two = call.fake.world.tickPlanner();
  assert.equal(two.pulled.data.skipped, true);
  assert.equal((await call("rev")).rev, rev1, "nothing changed: rev stays");
  // A phone pulled just before: the timer's ask waits its minute too.
  later(call, 61);
  assert.equal((await call("syncPlan", { auto: true })).ok, true);
  later(call, 10);
  assert.equal(call.fake.world.tickPlanner().pulled.data.skipped, true);
  // Five minutes on, an unchanged planner: no lock for the pull, rev stays.
  later(call, 300);
  const rev2 = (await call("rev")).rev;
  const three = call.fake.world.tickPlanner();
  assert.equal(three.pulled.data.unchanged, true);
  assert.equal((await call("rev")).rev, rev2);
  clean(call);
});

test("tickPlanner: the app's lock busy means no write and no throw; a pull it overlaps is dropped as a phone's would be", async () => {
  let busy = false;
  const call = linked({ lockFails: () => busy });
  setPlan(call, { ...COCOA, what: "Hot chocolate: Hearth Cocoa", notes: "" }, { ...OLIVE, notes: "" });
  busy = true;
  const r = call.fake.world.tickPlanner();
  assert.equal(r.pulled.error, "busy");
  assert.equal(stored(call, GHOST.id).title, GHOST.title, "nothing written");
  busy = false;
  // Another pull landed whose reads ended after this one's began: dropped.
  const read = call.fake.world.plannerTab_;
  call.fake.world.plannerTab_ = (tab) => {
    const rows = read(tab);
    call.fake.props.PLAN_READ_AT = new Date(Date.parse(call.at.now) + 1000).toISOString();
    return rows;
  };
  later(call, 61);
  assert.equal(call.fake.world.tickPlanner().pulled.data.skipped, true);
  assert.equal(stored(call, GHOST.id).title, GHOST.title);
  call.fake.world.plannerTab_ = read;
  clean(call);
});

test("tickPlanner's locate never spends the geocoder on a row it has tried every way today; a new place starts afresh", async () => {
  const call = linked({ stops: [{ ...OLIVE_STOP, place: "Nowhere known" }], plan: [HEAD, prow({ ...OLIVE, notes: "" })] });
  const asked = [];
  call.fake.geocoder.answer = (q) => { asked.push(q); return null; };
  // Days and stays are located already, so only the stop asks.
  call.fake.tables.Days.forEach((d) => { d.lat = "41.88"; d.lng = "-87.63"; });
  for (let i = 0; i < 5; i++) {
    call.fake.world.tickPlanner();
    later(call, 300);
  }
  assert.deepEqual(asked, ["Nowhere known Chicago", "Lunch: Olivetto Chicago"], "each form once, then it waits for tomorrow");
  // The planner gives it an address: its place changes and locate tries again at once.
  setPlan(call, { ...OLIVE, notes: OLIVE.notes });
  call.fake.geocoder.answer = (q) => { asked.push(q); return q === "Olivetto, 302 N Fernwood St, Chicago" ? { lat: 41.885, lng: -87.649 } : null; };
  call.fake.world.tickPlanner();
  assert.equal(asked[2], "Olivetto, 302 N Fernwood St, Chicago");
  assert.equal(stored(call, OLIVE.stop_id).lat, "41.885");
});

// ---------- R5: locate stays in the trip's city (chi#30) ----------

test("locate: a day's answer far from every other located day and the stay is refused; it also asks '<city>, Chicago'", async () => {
  const call = linked({ follow: false, stops: [] });
  const mo = call.fake.personKey("Mo");
  call.fake.tables.Days.forEach((d) => {
    if (d.date !== "2026-12-31") { d.lat = "41.88"; d.lng = "-87.63"; }
    else d.city = "Downtown / Riverfront";
  });
  const asked = [];
  call.fake.geocoder.answer = (q) => {
    asked.push(q);
    return q === "Downtown / Riverfront" ? { lat: 32.51, lng: -93.75 } : q === "Downtown / Riverfront, Chicago" ? { lat: 41.887, lng: -87.627 } : null;
  };
  const one = await call.fake({ key: mo, action: "locate", args: {} });
  assert.equal(one.ok, true, JSON.stringify(one));
  const dec31 = () => call.fake.tables.Days.find((d) => d.date === "2026-12-31");
  assert.equal(dec31().lat, "", "a city 1,000 km away is another place of that name");
  const two = await call.fake({ key: mo, action: "locate", args: {} });
  assert.equal(two.data.found, 1);
  assert.equal(dec31().lat, "41.887");
  assert.deepEqual(asked, ["Downtown / Riverfront", "Downtown / Riverfront, Chicago"]);
});

// A stop in another city (its own zone in Stops.tz, an airport at home): the
// day's city is not added to its question, and an answer in the trip's city
// is another place of that name (2026-12-24: the home airport's stop was
// pinned in River North, "<place> <day's city>" answered with the day's pin).
test("locate: a stop in another zone asks its place alone, never with the day's city, and refuses an answer in the trip's city", async () => {
  const AWAY = { id: "testaway0001", date: "2026-12-26", time: "07:30", title: "At Harbour Field (07:30 home time)", place: "Harbour Field Airport (HFA), Lakeport", tz: "America/Toronto", detail: "", gettingThere: "", note: "", fromPlanner: true };
  const BACK = { id: "testaway0002", date: "2027-01-01", time: "21:05", title: "Land at Harbour Field (21:05 home time)", place: "Harbour Field Airport (HFA), Lakeport", tz: "America/Toronto", detail: "", gettingThere: "", note: "", fromPlanner: true };
  const NOPLACE = { id: "testaway0003", date: "2026-12-26", time: "10:00", title: "Flight to the trip (10:00 home time)", place: "", tz: "America/Toronto", detail: "", gettingThere: "", note: "", fromPlanner: true };
  const call = linked({ follow: false, stops: [AWAY, BACK, NOPLACE] });
  const mo = call.fake.personKey("Mo");
  call.fake.tables.Days.forEach((d) => { d.lat = "41.8924"; d.lng = "-87.6341"; });
  call.fake.tables.Days.find((d) => d.date === "2026-12-26").city = "Lakeport → Chicago (River North)";
  call.fake.tables.Days.find((d) => d.date === "2027-01-01").city = "Chicago → Lakeport";
  const asked = [];
  const answers = {
    // What the geocoder makes of the day's city: the trip's own neighbourhood.
    "Harbour Field Airport (HFA), Lakeport Lakeport → Chicago (River North)": { lat: 41.8924, lng: -87.6341 },
    "At Harbour Field (07:30 home time) Lakeport → Chicago (River North)": { lat: 41.8924, lng: -87.6341 },
    "Flight to the trip (10:00 home time) Lakeport → Chicago (River North)": { lat: 41.8924, lng: -87.6341 },
    "Harbour Field Airport (HFA), Lakeport": { lat: 43.6201, lng: -79.3902 },
  };
  call.fake.geocoder.answer = (q) => { asked.push(q); return Object.prototype.hasOwnProperty.call(answers, q) ? answers[q] : null; };
  const pin = async (id) => { const s = (await call("load")).data.stops.find((x) => x.id === id); return [s.lat, s.lng]; };
  const r = await call.fake({ key: mo, action: "locate", args: {} });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(await pin(AWAY.id), ["43.6201", "-79.3902"], "its own city, though 700 km from the day");
  assert.deepEqual(await pin(BACK.id), ["43.6201", "-79.3902"]);
  assert.deepEqual(await pin(NOPLACE.id), ["", ""], "no place: nothing to ask");
  assert.deepEqual(asked.filter((q) => /River North|Chicago → Lakeport/.test(q)), [], asked.join(" | "));
  // An answer for the away place that lands in the trip's city is refused.
  stored(call, AWAY.id).lat = "";
  stored(call, AWAY.id).lng = "";
  answers["Harbour Field Airport (HFA), Lakeport"] = { lat: 41.9, lng: -87.64 };
  const again = await call.fake({ key: mo, action: "locate", args: {} });
  assert.equal(again.ok, true, JSON.stringify(again));
  assert.deepEqual(await pin(AWAY.id), ["", ""], "a pin in the trip's city is not the other city's airport");
});

// ---------- review fixes (2026-12-24, round 1) ----------

test("review 1: planScrub removes every reference shape, on the next line too, and in a link; 'Order deep-dish pizza' stays", () => {
  const gone = [
    ["Skyway conf KXJQRT. Window seat.", "Window seat."],
    ["Confirmation number is 12345678. Bring ID.", "Bring ID."],
    ["Confirmation: 12 345 678. Doors at 7.", "Doors at 7."],
    ["Booking ID 99887766. Two beds.", "Two beds."],
    ["PNR ABC123. Seats together.", "Seats together."],
    ["Ticket 0142233445566. Gate opens early.", "Gate opens early."],
    ["Record locator QWERTY. Bags checked.", "Bags checked."],
    ["Confirmation number:\n12345678\nWindow table.", "Window table."],
    ["Manage at https://book.example.test/r?conf=123456&lang=en now.", "Manage at https://book.example.test/r?lang=en now."],
  ];
  for (const [given, want] of gone) assert.equal(P.planScrub(given), want, given);
  for (const kept of ["Order deep-dish pizza.", "Order at the counter.", "Booking required.", "Ticket counter on the left."]) assert.equal(P.planScrub(kept), kept, kept);
});

test("review 1: amounts already paid go whatever else the sentence says; number-then-currency too; door and desk prices stay", () => {
  const gone = [
    ["2 adult tickets, US$64.00. Great seats.", "2 adult tickets. Great seats."],
    ["Paid US$100.00 at the box office. Row C.", "Row C."],
    ["Prepaid $85 each. Coats allowed.", "Coats allowed."],
    ["Total 400 USD for the room. Late checkout.", "Late checkout."],
    ["Deposit of 575 CAD made. Quiet room.", "Quiet room."],
    ["£40 paid online. Arrive early.", "Arrive early."],
    ["Dinner for two, $120. Window table.", "Dinner for two. Window table."],
  ];
  for (const [given, want] of gone) assert.equal(P.planScrub(given), want, given);
  for (const kept of ["$12.50 at the door.", "US$11 adult; US$7 student with ID at the desk.", "Try the ribs, about US$15-25 each."]) assert.equal(P.planScrub(kept), kept, kept);
});

test("review 2: planAddress refuses bus routes, seats, sides, gates, concourses, unknown suffix-less names and times; skips an origin; prefers the one nearest the venue", () => {
  for (const none of ["22 N Clark", "Take the 22 N Clark bus.", "Row 12 E Seat 4", "105 W Side", "3 E Gates", "1939 E Concourse", "20 N American", "5 PM Dr", "4321 N Madeupname"]) assert.equal(P.planAddress(none), "", none);
  assert.equal(P.planAddress("4321 N Sheffield"), "4321 N Sheffield", "a known street with no suffix, three digits or more");
  assert.equal(P.planAddress("Leave the hotel, 410 N Example St by 6. Venue is 1901 W Sample St."), "1901 W Sample St", "the hotel is where they come from");
  assert.equal(P.planAddress("Bus from 10 W Start Ave. Then 77 S End Ave."), "77 S End Ave");
  assert.equal(P.planAddress("Backup: Bean Shed, 400 N Maplewood Ave."), "");
  assert.equal(P.planAddress("Pie Hut at 12 W First Ave; Pie Barn at 88 W Second Ave.", "Deep dish #2: Pie Barn"), "88 W Second Ave", "nearest the venue");
});

test("review 3: an Itinerary line found by title must lead with the venue, so another entry that mentions it is not taken", () => {
  const e = [
    { time: "11:00", text: "11:00 Conservatory, 300 N Glasshouse Ave. Then walk to Olivetto for lunch." },
    { time: "13:15", text: "13:15 Lunch: Olivetto, 302 N Fernwood St." },
  ];
  assert.match(P.itineraryEntry(e, "13:30", OLIVE.what), /^13:15 Lunch: Olivetto/);
  assert.equal(P.itineraryEntry(e.slice(0, 1), "13:30", OLIVE.what), "", "only the Conservatory line mentions it: not taken");
});

test("review 4: the first pull keeps a hand place with the same street address, and its pin, with no notice; a meet-at line of the hand note stays", () => {
  const hand = { ...OWN, place: "Olivetto, 302 North Fernwood Street, Chicago, IL 60607", gettingThere: "Our own directions" };
  const f = fill({ title: OLIVE.what, note: OLIVE.notes }, hand);
  assert.equal(f.fields.place, hand.place);
  assert.deepEqual([f.fields.lat, f.fields.lng], [OWN.lat, OWN.lng]);
  assert.deepEqual(f.notices, []);
  const met = fill({ title: OLIVE.what, note: "Planner words." }, { ...OWN, note: "Our hand words.\nMeet at: the north door\nmore" });
  assert.equal(met.fields.note, "Planner words.\nMeet at: the north door");
  const again = fill({ title: OLIVE.what, note: "Planner words, changed." }, { ...OWN, note: met.fields.note, noteFromPlanner: true });
  assert.equal(again.fields.note, "Planner words, changed.\nMeet at: the north door", "it stays on later pulls");
  assert.equal(fill({ title: "Lunch: Elsewhere", note: "New." }, { ...OWN, note: met.fields.note, noteFromPlanner: true }).fields.note, "New.", "a rename: the old place's meeting spot goes");
});

test("review 5: a rename clears the link too; the Activities or Eats row gives a new one", () => {
  const ghost = { ...OWN, title: "Ghost Cocoa hot chocolate", link: "https://ghost.example.test" };
  assert.equal(P.planFill({ title: "Hot chocolate: Hearth Cocoa", date: "2026-12-30", time: "16:30", note: "" }, ghost, SRC).fields.link, "");
  const park = P.planFill({ title: PARK.what, date: "2026-12-28", time: "10:00", note: null }, { ...OWN, title: "Option: Old walk", link: "https://old.example.test" }, { entries: [], places: SRC.places });
  assert.equal(park.fields.link, "https://example.test/lake");
});

test("review 6: planPlaceFor wants the name to be the venue, or to match on the row's own day", () => {
  const places = [{ name: "Pizza", link: "https://example.test/p", notes: "", day: "" }, { name: "Olive", link: "https://example.test/o", notes: "", day: "" }, { name: "Glass museum", link: "", notes: "", day: "2026-12-31" }];
  assert.equal(P.planPlaceFor(places, "2026-12-29", "Deep dish #1: Pizza Palace"), null);
  assert.equal(P.planPlaceFor(places, "2026-12-30", "Dinner: Olive Garden"), null);
  assert.equal(P.planPlaceFor(places, "2026-12-30", "Lunch: Olive").name, "Olive");
  assert.equal(P.planPlaceFor(places, "2026-12-31", "Visit: Glass museum annex").name, "Glass museum", "contained, on its day");
});

test("review minor: directions skip 'Expect a line', 'Min spend' and 'Leave for …'; they keep the way here", () => {
  assert.equal(P.planDirections(["Expect a line at the door. Min spend applies. Leave for the arena by 17:45."]), "");
  assert.equal(P.planDirections(["Expect a line. Red Line to Made Up, then walk 5 min."]), "Red Line to Made Up, then walk 5 min.");
});

test("review minor: syncPlan { dry: true } is for the check key and the trip's first person on their own link only; a real pull is not for the check key", async () => {
  const call = linked();
  const izzah = call.fake.personKey("Izzah");
  const mo = call.fake.personKey("Mo");
  const no = await call.fake({ key: izzah, action: "syncPlan", args: { dry: true } });
  assert.deepEqual([no.ok, no.error], [false, "bad_input"]);
  const shared = await call.fake({ key: KEY, actor: "Mo", action: "syncPlan", args: { dry: true } });
  assert.deepEqual([shared.ok, shared.error], [false, "bad_input"]);
  const check = await call.fake({ key: CHECK_KEY, action: "syncPlan", args: { dry: true } });
  assert.equal(check.ok, true, JSON.stringify(check));
  later(call, 20);
  assert.equal((await call.fake({ key: mo, action: "syncPlan", args: { dry: true } })).ok, true);
  const real = await call.fake({ key: CHECK_KEY, action: "syncPlan", args: {} });
  assert.deepEqual([real.ok, real.error], [false, "bad_input"], "a real pull stays off the check key");
  assert.equal(JSON.stringify(stored(call, GHOST.id)), JSON.stringify(stored(call, GHOST.id)));
  clean(call);
});

// ---------- review fixes (2026-12-24, round 2) ----------

test("review 2-3: scrub leaks: currency before or after the number, any case after conf or confirmation, and several ticket numbers", () => {
  const gone = [
    ["USD 400 paid. Late checkout.", "Late checkout."],
    ["Tickets USD64. Row C.", "Row C."],
    ["Snacks 64$. Row C.", "Row C."],
    ["Snacks 64 US$. Row C.", "Row C."],
    ["conf kxjqrt. Window seat.", "Window seat."],
    ["confirmation Kxj4rt. Window seat.", "Window seat."],
    ["Conf ABCD. Window seat.", "Window seat."],
    ["PNRs ABCDEF. Seats together.", "Seats together."],
    ["Ticket numbers 0142233445566 and 0142233445577. Gate opens early.", "Gate opens early."],
  ];
  for (const [given, want] of gone) assert.equal(P.planScrub(given), want, given);
});

test("review 2-4: a paid clause goes, not the sentence: an address, a door price and a locker stay", () => {
  assert.equal(P.planScrub("302 N Fernwood St, West Side, table for two, about $30 each."), "302 N Fernwood St, West Side, table for two, about $30 each.");
  assert.equal(P.planScrub("No deposit needed, $15 cover at the door."), "No deposit needed, $15 cover at the door.");
  assert.equal(P.planScrub("Total time 2 h; $5 locker."), "Total time 2 h.", "a clause left as one word goes (follow-up 1)");
  assert.equal(P.planScrub("302 N Fernwood St, paid US$40 online, window table."), "302 N Fernwood St, window table.");
  assert.equal(P.planScrub("Seats 1,200 strong, $1,200 paid."), "Seats 1,200 strong.");
});

test("review 2-5: no address after a month, since, over or table, or with two digits and no direction", () => {
  for (const none of ["Dec 31 State St parade", "Jan 1 Lake Shore Dr", "Since 1893 State St", "over 100 Michigan Ave shops", "Table 12 Oak St", "We are 25 Example St fans"]) assert.equal(P.planAddress(none), "", none);
});

test("review 2-5: two addresses and none beside the venue: none, and the list says so; one after the venue or 'at' wins", () => {
  assert.equal(P.planAddress("Parking at 25 E Ohio St. Venue two blocks north."), "");
  assert.equal(P.planAddress("Not 400 N Michigan; it is 830 N Michigan."), "830 N Michigan");
  assert.equal(P.planAddress("Next to 900 N Michigan Shops, at 940 N Michigan."), "940 N Michigan");
  assert.equal(P.planAddress("Cocoa Nook 830 N Halsted. Also try 400 N Wells.", "Hot chocolate: Cocoa Nook"), "830 N Halsted");
  assert.equal(P.planAddress("Try 400 N Wells or 830 N Halsted.", "Hot chocolate: Cocoa Nook"), "", "two, neither beside the venue");
  const f = P.planFill({ title: "Hot chocolate: Cocoa Nook", date: "2026-12-30", time: "16:30", note: "Try 400 N Wells or 830 N Halsted." }, { ...OWN, title: "Hot chocolate: Cocoa Nook", place: "Cocoa Nook, River North" }, { entries: [], places: [] });
  assert.equal(f.fields.place, "Cocoa Nook, River North");
  assert.deepEqual(f.problems, ["Two addresses in the planner for this stop; place not changed."]);
});

test("review 2-5: the two-addresses line reaches the pull's list, and goes when the planner is fixed", async () => {
  const call = linked({ stops: [{ ...OLIVE_STOP, place: "Olivetto, West Side" }], plan: [HEAD, prow({ ...OLIVE, notes: "Try 400 N Wells or 830 N Halsted." })], tabs: { Itinerary: [], Activities: [], Eats: [] } });
  const r = await call("syncPlan", {});
  assert.deepEqual(r.data.problems.map((p) => [p.id, p.message, p.row]), [[OLIVE.stop_id, "Two addresses in the planner for this stop; place not changed.", 2]]);
  assert.equal(stored(call, OLIVE.stop_id).place, "Olivetto, West Side");
  later(call, 20);
  setPlan(call, { ...OLIVE, notes: OLIVE.notes });
  const fixed = await call("syncPlan", {});
  assert.deepEqual(fixed.data.problems, []);
  clean(call);
});

// ---------- follow-up after version 17 (2026-12-24) ----------

test("follow-up 1: a fee they may still pay keeps its amount; a clause an amount leaves without its noun goes whole", () => {
  for (const kept of [
    "Free to cancel until 19:30 Dec 30; later or no-show US$25 per person.",
    "Free to cancel until 19:30; later or no-show US$25 per person",
    "Cancellation penalty US$40 a person.",
    "There is a charge if you are late: $15.",
  ]) assert.equal(P.planScrub(kept), kept, kept);
  assert.equal(P.planScrub("Quiet room; US$75 for the suite. Breakfast at 8."), "Quiet room. Breakfast at 8.");
  assert.equal(P.planScrub("Great view, tickets are US$30 per adult, bring a coat."), "Great view, bring a coat.");
  assert.equal(P.planScrub("Walk 15 min; $3 coffee on the way."), "Walk 15 min; coffee on the way.");
});

test("follow-up 2: the backstop: a reference or paid word with a long number, a code after PNR or an amount drops the sentence; fees and door prices stay", () => {
  for (const gone of [
    "conf from Hotelco: 778899",
    "Confirmation sent, number 778899",
    "PNR from Air Co is ZZ9PLZ",
    "Order number is in the email: 100000001",
    "Paid in advance, $64 each",
    "Paid, about $64",
    "Booking ref below: 12345678",
    "Locator for the train is QX7RT2.",
  ]) assert.equal(P.planScrub(gone + (/[.!?]$/.test(gone) ? "" : ".") + " Arrive early."), "Arrive early.", gone);
  for (const kept of [
    "Free to cancel until 19:30; later or no-show US$25 per person",
    "$16.99 at the door",
    "US$15 adult; US$10 student with ID at the desk",
    "Order at the counter, $5 each.",
    "Deposit paid; no-show fee US$25 per person.",
    "Confirmation email comes the day before.",
  ]) assert.equal(P.planScrub(kept), kept, kept);
});

// ---------- follow-up: a long detail or directions no longer blocks a stop (2026-12-24) ----------

const BAGS = { stop_id: "testplan0006", date: "2026-12-30", time: "10:00", what: "Drop bags: Sample Inn Riverside", notes: "Sample Inn Riverside, 410 N Maplewood Ave, 8 min walk from Pretend/Station. Hotelco conf 11112222" };
const LUNCH = { stop_id: "testplan0007", date: "2026-12-30", time: "13:30", what: "Lunch: Twin Oaks Grill", notes: "2207 N Cloverleaf Ave, Made-up Park. Booked: table for 2 at 13:30 (moved from 13:00), Tock conf TOCK-R-AB12CD34, no card. Cancel any time before; restaurant asks for 24 h notice. Leave the Glass Museum by 12:20 (45 min door to door, about 25 min to spare). Weekday lunch special until 15:00" };
const LONG_ITIN = itinerary({
  "2026-12-30": [
    "10:00 Drop bags: Sample Inn Riverside - the front desk holds bags from 7:00, ask for the luggage room by the lifts, then coffee across the street at the corner cafe, which opens early, has seats by the window, and sells pastries until they run out",
    "13:30 Lunch: Twin Oaks Grill - walk 10 min from the Brown Line stop, take the side entrance on the alley because the front door is under repair this month, the host stand is upstairs past the bar, ask for the window booth and the lunch special menu, and leave by 15:00 for the next stop, a short bus ride along the main road towards the lake, where the bus stops at the corner by the park gate and the walk from there takes about 6 min along the path",
    "",
    "",
  ],
});
const BAGS_STOP = { id: BAGS.stop_id, date: BAGS.date, time: BAGS.time, title: BAGS.what, place: "", note: "", detail: "Typed by hand into the Sheet: " + "bags go to the luggage room and the desk gives a tag for each one, ".repeat(2), gettingThere: "", fromPlanner: true };
const LUNCH_STOP = { id: LUNCH.stop_id, date: LUNCH.date, time: LUNCH.time, title: LUNCH.what, place: "", note: "", detail: "", gettingThere: "Typed by hand: " + "take the Brown Line two stops, then walk past the market hall and the old theatre, ".repeat(4), fromPlanner: true };

test("follow-up: a derived detail or directions is cut at a sentence, semicolon or word to fit, with no dangling punctuation; nothing sensible leaves it empty", () => {
  const d = P.planDetail("First part of the line, which runs on and on past the window seats and the long bar, then turns (towards the back room where");
  assert.ok(d.length <= 120, d);
  assert.doesNotMatch(d, /[,;:(\u2013\u2014-]\s*…?$/, d);
  assert.doesNotMatch(d, /\([^)]*$/, "no open bracket left: " + d);
  assert.equal(P.planDetail("Short one; " + "x".repeat(130)), "Short one");
  assert.equal(P.planDetail("y".repeat(130)), "", "one long word: nothing sensible fits");
  const there = P.planDirections(["Walk 10 min from the station, " + "past the shops and the square, ".repeat(12) + "to the door."]);
  assert.ok(there.length <= 300 && there.length > 100, there);
  assert.doesNotMatch(there, /[,;:]\s*…?$/, there);
});

test("follow-up: the drop-bags and lunch stops take their scrubbed note and place even when a detail or directions would be too long; the list names only that field", async () => {
  const call = linked({ stops: [BAGS_STOP, LUNCH_STOP], plan: [HEAD, prow(BAGS), prow(LUNCH)], tabs: { Itinerary: LONG_ITIN, Activities: [], Eats: [] } });
  const r = await call("syncPlan", {});
  assert.equal(r.ok, true, JSON.stringify(r));
  const bags = stored(call, BAGS.stop_id);
  const lunch = stored(call, LUNCH.stop_id);
  assert.equal(bags.note, "Sample Inn Riverside, 410 N Maplewood Ave, 8 min walk from Pretend/Station.");
  assert.equal(bags.place, "Sample Inn Riverside, 410 N Maplewood Ave, Chicago");
  assert.equal(bags.detail, BAGS_STOP.detail, "the hand-typed detail is left as it was");
  assert.equal(lunch.note.includes("TOCK-R-AB12CD34"), false);
  assert.match(lunch.note, /^2207 N Cloverleaf Ave, Made-up Park\. Booked: table for 2 at 13:30 \(moved from 13:00\), no card\./);
  assert.equal(lunch.place, "Twin Oaks Grill, 2207 N Cloverleaf Ave, Chicago");
  assert.equal(lunch.getting_there, LUNCH_STOP.gettingThere, "the hand-typed directions are left as they were");
  assert.ok(lunch.detail.length > 0 && lunch.detail.length <= 120, lunch.detail);
  for (const s of [bags, lunch]) for (const k of Object.keys(s)) assert.equal(String(s[k]).includes("11112222"), false, k);
  const lines = r.data.problems.map((p) => [p.id, p.message]);
  assert.deepEqual(lines, [
    [BAGS.stop_id, "Keep the detail under 120 letters. Only that was left as it was."],
    [LUNCH.stop_id, "Keep the directions under 300 letters. Only that was left as it was."],
  ]);
  clean(call);
});

test("follow-up review: per person, a person, fee and late alone do not keep a paid price; no-show, cancel, penalty and charge if do", () => {
  for (const [given, amount] of [
    ["Tasting menu US$200 per person, prepaid.", "200"],
    ["US$200 per person, card charged Dec 2.", "200"],
    ["Tickets US$64 a person.", "64"],
    ["2 tickets, US$32 per person.", "32"],
    ["Late checkout US$50, already paid.", "50"],
    ["Booking fee US$12.40.", "12.40"],
    ["Late check-in fee $20.", "20"],
  ]) {
    const got = P.planScrub(given + " Arrive early.");
    assert.equal(got.includes(amount), false, given + " -> " + got);
    assert.match(got, /Arrive early\.$/, given);
  }
  for (const kept of [
    "Free to cancel until 19:30 Dec 30; later or no-show US$25 per person.",
    "Cancellation penalty US$40 a person.",
    "$16.99 at the door.",
    "US$15 adult; US$10 student with ID at the desk.",
  ]) assert.equal(P.planScrub(kept), kept, kept);
});

// ---------- the timer's fingerprint (gmail.com: 90 min of trigger time a day) ----------

function ticking(opts = {}) {
  const lock = { busy: false, asked: 0 };
  const call = linked({ ...opts, lockFails: () => { lock.asked++; return lock.busy; } });
  call.fake.tables.Days.forEach((d) => { d.lat = "41.88"; d.lng = "-87.63"; });
  call.fake.geocoder.answer = () => ({ lat: 41.885, lng: -87.649 });
  call.lock = lock;
  return call;
}
const reads = (call) => call.fake.planner.calls.filter((c) => c.op === "read").length;

test("tickPlanner fingerprint: an unchanged planner, with nothing left to locate, stops after one read of each tab: no lock, no write, rev stays; the run's milliseconds are logged", async () => {
  const call = ticking();
  setPlan(call, { ...COCOA, what: GHOST.title, notes: "" }, { ...OLIVE, notes: OLIVE.notes });
  const r0 = reads(call);
  const one = call.fake.world.tickPlanner();
  assert.equal(one.pulled.ok, true, JSON.stringify(one.pulled));
  assert.equal(reads(call) - r0, 5, "Plan, Tickets, Itinerary, Activities and Eats, each read once");
  assert.equal(typeof call.fake.props.PLAN_TICK_PRINT, "string");
  later(call, 300);
  const props = JSON.stringify(call.fake.props);
  const rev = (await call("rev")).rev;
  const locks = call.lock.asked;
  const r1 = reads(call);
  const two = call.fake.world.tickPlanner();
  assert.equal(JSON.stringify(two), JSON.stringify({ pulled: null, located: null, unchanged: true }));
  assert.equal(reads(call) - r1, 5);
  assert.equal(call.lock.asked, locks, "no lock");
  assert.equal(JSON.stringify(call.fake.props), props, "no Script Property written");
  assert.equal((await call("rev")).rev, rev);
  assert.ok(call.fake.consoleLines.some((l) => /^tickPlanner \d+ ms \(unchanged\)$/.test(l)), call.fake.consoleLines.join("\n"));
  assert.ok(call.fake.consoleLines.some((l) => /^tickPlanner \d+ ms \(pulled\)$/.test(l)));
  clean(call);
});

test("tickPlanner fingerprint: a changed planner pulls; a phone write (REV) forces one pull, then quiet; a new day runs locate alone", async () => {
  const call = ticking();
  setPlan(call, { ...COCOA, what: GHOST.title, notes: "" }, { ...OLIVE, notes: "" });
  call.fake.world.tickPlanner();
  later(call, 300);
  setPlan(call, { ...COCOA, what: "Hot chocolate: Hearth Cocoa", notes: "" }, { ...OLIVE, notes: "" });
  const two = call.fake.world.tickPlanner();
  assert.equal(two.pulled.ok, true);
  assert.equal(two.pulled.data.changed, 1);
  assert.equal(stored(call, GHOST.id).title, "Hot chocolate: Hearth Cocoa");
  later(call, 300);
  assert.equal(call.fake.world.tickPlanner().unchanged, true);
  // A phone writes (REV moves): one pull puts back anything the planner leads, and locate runs.
  const add = await call("addStop", { stop: { id: "teastop00001", date: "2026-12-30", title: "Tea", place: "Tea Room, 100 N Pretend St, Chicago" } });
  assert.equal(add.ok, true, JSON.stringify(add));
  later(call, 300);
  const r0 = call.fake.planner.calls.length;
  const three = call.fake.world.tickPlanner();
  assert.equal(three.pulled.ok, true, "REV moved: one pull");
  assert.equal(three.located.data.found, 1);
  assert.equal(stored(call, "teastop00001").lat, "41.885");
  assert.equal(call.fake.planner.calls.length - r0, 5, "still one read of each tab");
  later(call, 300);
  assert.equal(call.fake.world.tickPlanner().unchanged, true, "then quiet again: its own writes do not start another pull");
  // A new day: locate may try again, the planner is the same: locate alone.
  later(call, 86400);
  const four = call.fake.world.tickPlanner();
  assert.equal(four.pulled, null, "the planner and REV are the same: no pull");
  assert.equal(four.located.ok, true);
  later(call, 300);
  assert.equal(call.fake.world.tickPlanner().unchanged, true);
  clean(call);
});

test("tickPlanner fingerprint: a pull that fails is tried again on the next tick; the fingerprint is saved only when a pull lands", async () => {
  const call = ticking();
  setPlan(call, { ...COCOA, what: "Hot chocolate: Hearth Cocoa", notes: "" }, { ...OLIVE, notes: "" });
  call.lock.busy = true;
  const one = call.fake.world.tickPlanner();
  assert.equal(one.pulled.error, "busy");
  assert.equal(call.fake.props.PLAN_TICK_PRINT, undefined, "not saved after a failed pull");
  call.lock.busy = false;
  later(call, 300);
  const two = call.fake.world.tickPlanner();
  assert.equal(two.pulled.ok, true, "the same planner is pulled again");
  assert.equal(stored(call, GHOST.id).title, "Hot chocolate: Hearth Cocoa");
  const saved = call.fake.props.PLAN_TICK_PRINT;
  assert.match(saved, /^[0-9a-f]{64}\|\d+$/, "the fingerprint and the REV after its own write");
  // A Plan tab that cannot be read: nothing saved, and the next tick reads it again.
  later(call, 300);
  const read = call.fake.world.plannerTab_;
  call.fake.world.plannerTab_ = (tab) => { if (tab === "Plan") throw new Error("down"); return read(tab); };
  const three = call.fake.world.tickPlanner();
  assert.equal(three.pulled.ok, false);
  assert.equal(call.fake.props.PLAN_TICK_PRINT, saved);
  call.fake.world.plannerTab_ = read;
  clean(call);
});

test("tickPlanner fingerprint: a new backend stamp forces one full pull", async () => {
  const call = ticking();
  setPlan(call, { ...COCOA, what: GHOST.title, notes: "" }, { ...OLIVE, notes: "" });
  call.fake.world.tickPlanner();
  later(call, 300);
  assert.equal(call.fake.world.tickPlanner().unchanged, true);
  call.fake.world.BACKEND_STAMP = "0123abcdef";
  later(call, 300);
  const after = call.fake.world.tickPlanner();
  assert.equal(after.unchanged, undefined);
  assert.equal(after.pulled.ok, true);
  later(call, 300);
  assert.equal(call.fake.world.tickPlanner().unchanged, true, "and then it is quiet again");
  clean(call);
});

test("tickPlanner fingerprint review B: two ticks in a row after a pull that changed things and located a stop: the second is idle", async () => {
  const call = ticking();
  setPlan(call, { ...COCOA, what: "Hot chocolate: Hearth Cocoa", notes: "" }, { ...OLIVE, notes: OLIVE.notes });
  const one = call.fake.world.tickPlanner();
  assert.equal(one.pulled.data.changed > 0, true);
  const two = call.fake.world.tickPlanner();
  assert.equal(two.unchanged, true, JSON.stringify(two));
  clean(call);
});

test("tickPlanner review A: a phone pull that lands, cut short, between the timer's read and its write: the timer's older data is dropped", async () => {
  const call = linked();
  const read = call.fake.world.plannerTab_;
  let phoneRan = false;
  let afterPhone = null;
  let phoneLeft = null;
  call.fake.world.plannerTab_ = (tab) => {
    const rows = read(tab);
    if (tab === "Eats" && !phoneRan) {
      phoneRan = true;
      // The planner changes after the timer read it; a phone pulls the new
      // rows and is cut short (one write allowed), then the timer goes on.
      setPlan(call, { ...COCOA, what: "Hot chocolate: Hearth Cocoa", notes: "" }, { ...OLIVE, notes: OLIVE.notes });
      later(call, 2);
      const max = call.fake.world.PLAN_MAX_WRITES_;
      call.fake.world.PLAN_MAX_WRITES_ = 1;
      call.fake({ key: KEY, actor: "Mo", action: "syncPlan", args: {} }).then((r) => { afterPhone = r; });
      call.fake.world.PLAN_MAX_WRITES_ = max;
      phoneLeft = JSON.stringify(call.fake.tables.Stops);
      later(call, 2);
    }
    return rows;
  };
  const stops = () => JSON.stringify(call.fake.tables.Stops);
  later(call, 61);
  const before = stops();
  const t = call.fake.world.tickPlanner();
  await Promise.resolve();
  assert.equal(phoneRan, true);
  assert.equal(afterPhone.ok, true, JSON.stringify(afterPhone));
  assert.equal(afterPhone.data.more, true, "the phone's pull was cut short");
  assert.notEqual(stops(), before, "the phone wrote");
  assert.equal(t.pulled.data.skipped, true, "the timer's read began before the phone's landed: dropped");
  assert.equal(stops(), phoneLeft, "the timer put none of its older values back over the phone's");
  call.fake.world.plannerTab_ = read;
  clean(call);
});

// ---------- the card on file line (Stops.hold, 2026-12-26): never the planner's to write or clear ----------

test("a pull never writes or clears a stop's card on file line: a rename keeps it and asks for a look; a pull with no rename says nothing", async () => {
  const terms = "US$10 a person if cancelled after 17:00 the day before";
  const line = "Renamed in the planner. Check its card on file line: it was written for the old name.";
  const call = linked({ stops: [{ ...GHOST, hold: terms }, OLIVE_STOP] });
  const said = (r) => r.data.problems.filter((p) => p.message === line).map((p) => p.id);
  // Same name, a new time: written, the line untouched, nothing said.
  setPlan(call, { ...COCOA, what: GHOST.title, time: "16:45", notes: "" }, { ...OLIVE, notes: "Card on file, US$99 if cancelled" });
  const first = await call("syncPlan", {});
  assert.equal(first.ok, true, JSON.stringify(first));
  assert.equal(stored(call, GHOST.id).time, "16:45");
  assert.equal(stored(call, GHOST.id).hold, terms);
  assert.deepEqual(said(first), []);
  assert.ok(!stored(call, OLIVE.stop_id).hold, "the planner's own words never fill it");
  later(call, 20);
  setPlan(call, { ...COCOA, what: "Hot chocolate: Hearth Cocoa", notes: "" }, { ...OLIVE, notes: "" });
  const r = await call("syncPlan", {});
  assert.equal(stored(call, GHOST.id).title, "Hot chocolate: Hearth Cocoa");
  assert.equal(stored(call, GHOST.id).hold, terms);
  assert.deepEqual(said(r), [GHOST.id]);
  // Taken off by the planner: the cell stays with the row.
  later(call, 20);
  setPlan(call, { ...OLIVE, notes: "" });
  await call("syncPlan", {});
  assert.ok(stored(call, GHOST.id).deleted_at);
  assert.equal(stored(call, GHOST.id).hold, terms);
  // The list says so, on later pulls too, and never the terms.
  const off = "Taken off by the planner; it had a card on file line.";
  const list = async () => (await call("load")).data.planProblems.list.filter((p) => p.id === GHOST.id);
  assert.deepEqual((await list()).map((p) => [p.message, p.what]), [[off, "Hot chocolate: Hearth Cocoa"]]);
  later(call, 20);
  setPlan(call, { ...OLIVE, time: "13:30", notes: "" });
  await call("syncPlan", {});
  assert.deepEqual((await list()).map((p) => p.message), [off]);
  assert.equal(call.fake.props.PLAN_NOTICES.includes("US$"), false);
  // Listed again under the same id: back with its line, and the notice goes.
  later(call, 20);
  setPlan(call, { ...COCOA, what: "Hot chocolate: Hearth Cocoa", notes: "" }, { ...OLIVE, notes: "" });
  await call("syncPlan", {});
  assert.equal(stored(call, GHOST.id).deleted_at, "");
  assert.equal(stored(call, GHOST.id).hold, terms);
  assert.deepEqual((await list()).map((p) => p.message).filter((m) => m === off), []);
  clean(call);
});

test("no column a pull would write is ever the card on file line, whatever the planner changes", () => {
  const { stops } = P.planFromRows([HEAD, prow({ ...COCOA, what: "Hot chocolate: Hearth Cocoa", notes: "Moved. 1 N Example St" })], DAYS);
  const cur = P.stopFromRow({ id: GHOST.id, date: GHOST.date, time: "12:00", title: GHOST.title, hold: "US$10 a person", planner: "yes" });
  const jobs = P.planJobs({ stops, problems: [] }, { linked: false }, [{ stop: cur, led: true, tkLed: false }], DAYS, false, { byDate: {}, places: [] });
  assert.equal(jobs.edits.length, 1, JSON.stringify(jobs));
  assert.equal("hold" in jobs.edits[0].cols, false);
  assert.ok(jobs.edits[0].notices.some((n) => n.kind === "hold"));
});

test("a stop taken off with no card on file line, or a surprise not yet open, leaves no line about it", async () => {
  for (const [stop, hidden] of [[GHOST, []], [{ ...GHOST, hold: "US$10 a person" }, [{ stop_id: GHOST.id, hidden_from: "Izzah", reveal_at: "2026-12-30T17:00:00-06:00", title: "Made-up surprise" }]]]) {
    const call = linked({ stops: [stop, OLIVE_STOP], hidden });
    setPlan(call, { ...OLIVE, notes: "" });
    const r = await call("syncPlan", {});
    assert.ok(stored(call, GHOST.id).deleted_at);
    assert.deepEqual(r.data.problems.filter((p) => p.id === GHOST.id), []);
    assert.equal((call.fake.props.PLAN_NOTICES || "").includes("holdoff"), false);
  }
});
