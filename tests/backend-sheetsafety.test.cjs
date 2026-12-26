/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The trip Sheet is kept safe across app versions. This app was rebuilt on a
// newer base (the Japan app's), but it must keep working on the Sheet the
// Chicago app already made and filled: its tabs carry columns in another
// order, and columns this code may not know. Every write that changes an
// existing row writes only the cells it means to; migrate (ensureColumns_)
// and setup only ever add a missing tab or column, at the end; nothing ever
// drops, renames, moves or blanks a column. Made-up data throughout.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const P = require("../backend/Pure.js");
const { createFakeBackend } = require("./fake-backend.cjs");
const PLAN = require("./fixtures/plan.json");

const KEY = "test-key";
const BACKEND = path.join(__dirname, "..", "backend");

// The tabs and columns of the Sheet the Chicago app (its version 10) made, in
// its own column order: what the live Sheet has, as setup and migrate left it.
const CHICAGO_SHEET = {
  Trip: ["key", "value"],
  People: ["name", "initials", "order", "etransfer", "simplify", "email", "photo"],
  Days: ["date", "city", "title", "line_jp", "line_en", "line_colour", "from_jp", "from_en", "to_jp", "to_en", "lat", "lng"],
  Stops: ["id", "date", "time", "title", "detail", "getting_there", "travel_min", "fixed", "place", "sign_jp", "booked", "link", "photo", "note", "deleted_at", "tk_ref", "tk_name", "tk_people", "tk_seat", "lat", "lng", "planner", "tk_planner", "moved_from"],
  Stays: ["id", "name", "name_jp", "address_jp", "first_night", "last_night", "note", "place", "link", "photo", "deleted_at", "lat", "lng"],
  Expenses: ["id", "day", "title", "amount", "currency", "rate", "paid_by", "split", "split_mode", "split_vals", "note", "kind", "receipt", "added_by", "added_at", "deleted_at", "planner_id"],
  Settlements: ["id", "from", "to", "cad", "stamped_by", "stamped_at", "seed", "rot", "removed_at"],
  Log: ["id", "at", "who", "via", "action", "kind", "ref", "summary", "before", "after", "undoes", "undone_by"],
  Todos: ["id", "item", "book_by", "status", "note", "link", "claimed_by", "ticked_by", "ticked_at", "ticked_item", "planner_written", "planner_was", "gone"],
  StampDefs: ["id", "date", "name_ja", "name_en", "place", "motif", "ink", "shape"],
  Stamps: ["id", "def", "who", "at", "seed", "gone", "here"],
  Tickets: ["id", "stop", "who", "seat", "page", "mime", "w", "h", "size", "chunks", "by", "at", "gone"],
  TicketData: ["ticket", "n", "data"],
};

// What migrate adds to that Sheet: new tabs and new columns, at the end. Nothing else.
const MIGRATE_ADDS = [
  "Days.tz", "Days.kind", "Days.main",
  "Stops.name_jp", "Stops.address_jp", "Stops.tk_later", "Stops.boards", "Stops.tk_how", "Stops.tk_manage", "Stops.tz", "Stops.ride", "Stops.note_planner", "Stops.hold",
  "Stays.tk_ref", "Stays.tk_name", "Stays.tk_people", "Stays.tk_room", "Stays.address_en", "Stays.phone", "Stays.self_checkin", "Stays.entry",
  "Settlements.usd", "Settlements.rate",
  "Todos.who",
  "Tickets.planner_id", "Tickets.stay", "Tickets.role", "Tickets.paper",
  ...P.TABS.Papers.map((c) => "Papers." + c),
  ...P.TABS.Meals.map((c) => "Meals." + c),
  ...P.TABS.Bags.map((c) => "Bags." + c),
  // Hidden stops (a surprise, 2026-12-25): a new tab, made whole by migrate.
  ...P.TABS.Hidden.map((c) => "Hidden." + c),
];

// The three columns the Chicago app's plan sync keeps on each stop, and one
// typed by hand into every tab, which no version of the code knows.
const same = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m);
const STOP_KEEP = ["planner", "tk_planner", "moved_from"];
const HAND = "typed_by_hand";

// ---- the real Sheets.js over a stand-in spreadsheet ----

// A spreadsheet in memory, cells as Sheets keeps them, with every call the
// code makes on it recorded. tabs: { name: [header row, ...rows] }.
function fakeSpreadsheet(tabs) {
  const log = [];
  const sheets = {};
  const make = (name, rows) => {
    const grid = rows.map((r) => r.slice());
    let maxRows = Math.max(grid.length, 1000);
    let maxCols = Math.max(0, ...grid.map((r) => r.length));
    const width = () => Math.max(0, ...grid.map((r) => r.reduce((w, v, i) => (v !== "" && v !== undefined ? i + 1 : w), 0)));
    const at = (r, c) => (grid[r - 1] && grid[r - 1][c - 1] !== undefined ? grid[r - 1][c - 1] : "");
    const put = (r, c, v) => {
      while (grid.length < r) grid.push([]);
      grid[r - 1][c - 1] = v;
    };
    const range = (r, c, nr = 1, nc = 1) => ({
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => at(r + i, c + j))),
      setValues: (vals) => {
        log.push({ op: "setValues", tab: name, r, c, nr, nc });
        vals.forEach((row, i) => row.forEach((v, j) => put(r + i, c + j, v)));
        return range(r, c, nr, nc);
      },
      setValue: (v) => {
        log.push({ op: "setValue", tab: name, r, c });
        put(r, c, v);
        return range(r, c, nr, nc);
      },
      setNumberFormat: () => range(r, c, nr, nc),
      setNumberFormats: () => range(r, c, nr, nc),
      setFontWeight: () => range(r, c, nr, nc),
    });
    sheets[name] = {
      grid,
      getLastRow: () => grid.reduce((last, row, i) => (row.some((v) => v !== "" && v !== undefined) ? i + 1 : last), 0),
      getLastColumn: width,
      getMaxRows: () => maxRows,
      getMaxColumns: () => maxCols,
      insertRowsAfter: (_, n) => { maxRows += n; },
      insertColumnsAfter: (_, n) => { maxCols += n; },
      getRange: range,
      setFrozenRows: () => {},
      deleteRows: () => log.push({ op: "deleteRows", tab: name }),
      deleteColumn: () => log.push({ op: "deleteColumn", tab: name }),
      deleteColumns: () => log.push({ op: "deleteColumns", tab: name }),
    };
  };
  Object.keys(tabs).forEach((t) => make(t, tabs[t]));
  const ss = {
    getSheetByName: (n) => sheets[n] || null,
    insertSheet: (n) => {
      log.push({ op: "insertSheet", tab: n });
      make(n, []);
      return sheets[n];
    },
    getSheets: () => Object.values(sheets),
    deleteSheet: () => log.push({ op: "deleteSheet" }),
  };
  return { ss, sheets, log };
}

function realSheets(tabs) {
  const book = fakeSpreadsheet(tabs);
  const world = vm.createContext({ SpreadsheetApp: { getActiveSpreadsheet: () => book.ss } });
  vm.runInContext(fs.readFileSync(path.join(BACKEND, "Pure.js"), "utf8"), world);
  vm.runInContext(fs.readFileSync(path.join(BACKEND, "Sheets.js"), "utf8"), world);
  return { world, ...book };
}

// The Chicago Sheet, each tab with a hand-typed column at its end and one row
// whose every cell holds something; Stops with a stop the planner leads.
function chicagoTabs() {
  const tabs = {};
  for (const tab of Object.keys(CHICAGO_SHEET)) {
    const head = CHICAGO_SHEET[tab].concat([HAND]);
    tabs[tab] = [head, head.map((h) => (h === "id" ? "chicagorow01" : h === HAND ? "kept " + tab : "v-" + h))];
  }
  tabs.Stops[1] = CHICAGO_SHEET.Stops.map((h) => ({ id: "chistop0001", date: "2026-12-28", title: "Made-up gallery", planner: "yes", tk_planner: "yes", moved_from: "2026-12-27" }[h] || "")).concat(["by hand"]);
  return tabs;
}

test("migrate on the Chicago Sheet adds exactly the new tabs and columns, at the end, and touches no cell it did not add", () => {
  const tabs = chicagoTabs();
  const before = JSON.parse(JSON.stringify(tabs));
  const { world, sheets, log } = realSheets(tabs);
  const added = world.ensureColumns_();
  assert.deepEqual([...added], MIGRATE_ADDS);
  for (const tab of Object.keys(before)) {
    const grid = sheets[tab].grid;
    const head = before[tab][0];
    // Every column that was there is still there, in its place, with every value.
    assert.deepEqual(grid[0].slice(0, head.length), head, tab + " header");
    assert.deepEqual(grid[1].slice(0, head.length), before[tab][1], tab + " row");
    // New columns only after the old ones; their cells in the data row stay empty.
    const mine = added.filter((a) => a.startsWith(tab + ".")).map((a) => a.slice(tab.length + 1));
    same(grid[0].slice(head.length), mine, tab + " new columns");
    assert.ok(grid[1].slice(head.length).every((v) => v === "" || v === undefined), tab + " new cells blank");
  }
  assert.equal(log.filter((l) => /^delete/.test(l.op)).length, 0, "nothing deleted");
  assert.ok(log.filter((l) => l.op !== "insertSheet").every((l) => l.r === 1), "only row 1 (headers) written");
  // A second run adds nothing.
  assert.deepEqual([...world.ensureColumns_()], []);
});

test("an edit writes only its own cells, by header, on the Chicago column order", () => {
  const { world, sheets, log } = realSheets(chicagoTabs());
  world.ensureColumns_();
  log.length = 0;
  const after = world.updateWhere_("Stops", "id", "chistop0001", P.stopToRow({ title: "Made-up museum", date: "2026-12-29" }));
  const head = sheets.Stops.grid[0];
  const row = sheets.Stops.grid[1];
  assert.equal(row[head.indexOf("title")], "Made-up museum");
  assert.equal(row[head.indexOf("date")], "2026-12-29");
  for (const [k, v] of [["planner", "yes"], ["tk_planner", "yes"], ["moved_from", "2026-12-27"], [HAND, "by hand"]]) assert.equal(row[head.indexOf(k)], v, k);
  assert.equal(after.planner, "yes");
  // Single cells only: never a whole row over an existing one.
  assert.ok(log.every((l) => l.op === "setValue"), JSON.stringify(log));
});

test("a new row goes below the last, by header: the other rows and the unknown columns of the new one are left alone", () => {
  const { world, sheets, log } = realSheets(chicagoTabs());
  world.ensureColumns_();
  const was = sheets.Stops.grid[1].slice();
  world.appendObj_("Stops", { ...P.stopToRow({ id: "chistop0002", date: "2026-12-30", title: "Made-up diner" }), deleted_at: "" });
  const head = sheets.Stops.grid[0];
  assert.deepEqual(sheets.Stops.grid[1], was);
  const fresh = sheets.Stops.grid[2];
  assert.equal(fresh[head.indexOf("id")], "chistop0002");
  assert.equal(fresh[head.indexOf("title")], "Made-up diner");
  assert.equal(fresh[head.indexOf("planner")], "");
  assert.equal(fresh[head.indexOf(HAND)], "");
  assert.deepEqual(log.filter((l) => l.op === "setValues").map((l) => l.r), [3]);
});

test("no backend code rewrites a whole row over an existing one, deletes a column or a sheet with data, or clears a tab", () => {
  for (const name of fs.readdirSync(BACKEND).filter((f) => f.endsWith(".js"))) {
    const src = fs.readFileSync(path.join(BACKEND, name), "utf8");
    assert.doesNotMatch(src, /deleteColumns?\(/, name);
    assert.doesNotMatch(src, /\.clear(Contents|Content)?\(\)/, name);
    assert.doesNotMatch(src, /\.setName\(/, name);
    // setValues only in Sheets.js (appends below the last row) and setup's seed of an empty tab.
    if (name !== "Sheets.js" && name !== "Setup.js") assert.doesNotMatch(src, /\.setValues\(/, name);
  }
  const setup = fs.readFileSync(path.join(BACKEND, "Setup.js"), "utf8");
  assert.match(setup, /function seedIfEmpty_\(tab, objs\) \{\s*var sh = sheet_\(tab\);\s*if \(sh\.getLastRow\(\) >= 2\) return;/);
  // The one sheet setup deletes is an empty Sheet1.
  assert.match(setup, /plain\.getLastRow\(\) === 0 && plain\.getLastColumn\(\) === 0[^\n]*deleteSheet\(plain\)/);
});

// ---- every stop write the backend offers, through the real Actions.js ----

function trip() {
  const extraColumns = {};
  for (const tab of Object.keys(P.TABS)) extraColumns[tab] = tab === "Stops" ? STOP_KEEP.concat([HAND]) : [HAND];
  const fake = createFakeBackend({ ...PLAN, extraColumns }, { clock: () => "2037-12-01T00:00:00.000Z" });
  const call = (action, args = {}) => fake({ key: KEY, actor: "Mika", action, args });
  call.fake = fake;
  // Every stop row carries the planner's three marks and a hand-typed note.
  fake.tables.Stops.forEach((r, i) => {
    r.planner = i % 2 ? "yes" : "";
    r.tk_planner = "yes";
    r.moved_from = "2037-12-1" + (i % 3);
    r[HAND] = "note " + r.id;
  });
  for (const tab of Object.keys(fake.tables)) if (tab !== "Stops") fake.tables[tab].forEach((r, i) => { r[HAND] = tab + " " + i; });
  return call;
}

// What each stop row holds in the kept columns, by id.
const kept = (call) => Object.fromEntries(call.fake.tables.Stops.map((r) => [r.id, STOP_KEEP.concat([HAND]).map((k) => r[k])]));

test("a stop's planner, tk_planner and moved_from survive every stop write: add, edit, move, ticket facts, remove, put back, undo, plan take and locate", async () => {
  const call = trip();
  const start = kept(call);
  const seeded = Math.max(0, ...call.fake.tables.Log.map((r) => Number(r.id)));
  const id = "planstop1203";
  const ok = async (action, args) => {
    const r = await call(action, args);
    assert.equal(r.ok, true, action + ": " + JSON.stringify(args) + " " + JSON.stringify(r));
    return r;
  };
  await ok("updateStop", { id, patch: { title: "Made-up tower", detail: "Up top" } });
  await ok("updateStop", { id, patch: { date: "2037-12-11", time: "18:30" } });
  await ok("updateStop", { id, patch: { tkRef: "REF-0001", tkSeat: "Row 3" } });
  await ok("updateStop", { id, patch: { place: "Made-up place" } });
  // Undo the last edit (only an item's newest change can be undone), then
  // remove the stop, put it back and undo that.
  const newest = async (n) => (await call("history")).data.entries.filter((e) => e.kind === "stop" && e.id > seeded && !e.undoneBy && !e.undoes).sort((a, b) => b.id - a.id).slice(0, n);
  for (const e of await newest(1)) await ok("undo", { logId: e.id });
  await ok("deleteStop", { id });
  await ok("restoreStop", { id });
  for (const e of await newest(1)) await ok("undo", { logId: e.id });
  await ok("restoreStop", { id });
  // Take from the planner sends was with an edit or a removal (#157); both undone.
  const s = (await call("load")).data.stops.find((x) => x.id === "planstop1201");
  await ok("updateStop", { id: s.id, patch: { time: "11:15" }, was: { date: s.date, time: s.time, title: s.title } });
  const t = (await call("load")).data.stops.find((x) => x.id === "planstop1202");
  await ok("deleteStop", { id: t.id, was: { date: t.date, time: t.time, title: t.title } });
  for (const e of await newest(2)) await ok("undo", { logId: e.id });
  // A new stop: the others are untouched, its own kept cells are empty.
  await ok("addStop", { stop: { id: "newstop00001", date: "2037-12-12", time: "", title: "Made-up bakery" } });
  // locate writes a stop's coordinates.
  call.fake.geocoder.answer = () => ({ lat: 41.9, lng: -87.6 });
  assert.equal((await call.fake({ key: call.fake.personKey("Mika"), action: "locate", args: {} })).ok, true);
  const end = kept(call);
  for (const sid of Object.keys(start)) assert.deepEqual(end[sid], start[sid], sid);
  assert.deepEqual(end.newstop00001, ["", "", "", ""]);
});

test("a hand-typed column in any tab keeps its values through the other writes too", async () => {
  const call = trip();
  const before = Object.fromEntries(Object.keys(call.fake.tables).map((t) => [t, call.fake.tables[t].map((r) => r[HAND])]));
  const ex = await call("addExpense", { expense: { id: "chiexp000001", day: "2037-12-11", title: "Made-up lunch", amount: 1200, currency: "USD", paidBy: "Mika", split: ["Mika", "Aron"], kind: "food" } });
  assert.equal(ex.ok, true, JSON.stringify(ex));
  for (const [action, args] of [
    ["updateExpense", { id: "chiexp000001", patch: { title: "Made-up brunch" } }],
    ["deleteExpense", { id: "chiexp000001" }],
    ["saveStay", { stay: { ...PLAN.stays[0], note: "Made-up note" } }],
    ["setDay", { date: "2037-12-11", patch: { title: "Made-up day" } }],
  ]) {
    const r = await call(action, args);
    assert.equal(r.ok, true, action + ": " + JSON.stringify(r));
  }
  for (const tab of Object.keys(before)) {
    call.fake.tables[tab].slice(0, before[tab].length).forEach((r, i) => assert.equal(r[HAND], before[tab][i], tab + " row " + i));
  }
});

test("migrate on a version 20 Sheet (the Hidden tab there, no hold column) adds exactly Stops.hold and Hidden.hold, last, and a second run nothing", () => {
  const tabs = Object.fromEntries(Object.entries(P.TABS).map(([tab, cols]) => [tab, [cols.filter((c) => c !== "hold")]]));
  assert.equal(tabs.Hidden[0].length, P.TABS.Hidden.length - 1);
  const { world, sheets } = realSheets(tabs);
  assert.deepEqual([...world.ensureColumns_()], ["Stops.hold", "Hidden.hold"]);
  for (const tab of ["Stops", "Hidden"]) same(sheets[tab].grid[0], P.TABS[tab], tab);
  assert.deepEqual([...world.ensureColumns_()], []);
});
