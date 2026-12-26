// Hidden stops (a surprise, 2026-12-25): the structural check for the whole
// bug class. A hidden stop carries a marker ("HID-...") in every Hidden value
// cell. Every action dispatch_ knows (read out of backend/Actions.js here, so
// an action added later joins the sweep by itself) is called by every holder
// that may not see the stop before its reveal, with arguments aimed at the
// hidden stop where it takes one: no answer may hold a marker. Then, after
// the same sweep by the people who may see it, the planner timer and a pull,
// no table but Hidden and no Script Property may hold one. The answer half is
// run again with the net switched off for load, history and the stop writes:
// those are clean by construction, not only by the net. Every value is made up.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createFakeBackend } = require("./fake-backend.cjs");

const SEED = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "seed.json"), "utf8"));
const PLAN = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "plan.json"), "utf8"));
const SHARED = "test-key";
const HID = "hidstop00001";
const REVEAL = "2037-12-12T17:15:00-06:00";
const BEFORE_MS = Date.parse(REVEAL) - 5 * 3600000;
const MARK = "HID-";

// Every Hidden value cell holds its own marker (the links and pictures as https addresses).
const ROW = {
  stop_id: HID, hidden_from: "Aron", reveal_at: REVEAL,
  title: "HID-title", place: "HID-place", detail: "HID-detail", getting_there: "HID-getting_there", travel_min: 75, note: "HID-note",
  lat: "41.8899", lng: "-87.6101", link: "https://example.test/HID-link", photo: "https://example.test/HID-photo.jpg",
  tk_ref: "HID-tk_ref", tk_name: "HID-tk_name", tk_seat: "HID-tk_seat", tk_how: "HID-tk_how", tk_manage: "https://example.test/HID-tk_manage", hold: "HID-hold",
};
const COVER = { id: HID, date: "2037-12-12", time: "19:00", title: "Mystery Outing", detail: "Dress warm", place: "Somewhere in town", travelMin: 20, lat: "41.87", lng: "-87.62", fromPlanner: true };
// The stop as a seeing phone has it (not its planner-led title and time): sent back whole, only who is on the ticket changed.
const RESTATED = {
  tkPeople: "Two of us", place: "HID-place", detail: "HID-detail", gettingThere: "HID-getting_there", travelMin: 75, note: "HID-note",
  link: "https://example.test/HID-link", photo: "https://example.test/HID-photo.jpg", tkRef: "HID-tk_ref", tkName: "HID-tk_name",
  tkSeat: "HID-tk_seat", tkHow: "HID-tk_how", tkManage: "https://example.test/HID-tk_manage", hold: "HID-hold",
};
const HEAD = ["stop_id", "date", "time", "what", "booked", "fixed", "notes"];
const prow = (o) => HEAD.map((h) => (o[h] === undefined ? "" : o[h]));

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const png = () => Buffer.concat([PNG_SIG, Buffer.alloc(292, 7)]).toString("base64");
let tn = 0;
const pic = (over = {}) => ({ id: "swptkt" + String(++tn).padStart(6, "0"), stop: HID, who: "", seat: "", page: 1, mime: "image/png", w: 300, h: 300, data: png(), ...over });

// Every action name dispatch_ knows, from its own source: each `action === "x"`
// and `case "x":` in it, the lists it checks, and the photo actions.
function actionNames(world) {
  const src = fs.readFileSync(path.join(__dirname, "..", "backend", "Actions.js"), "utf8");
  const start = src.indexOf("function dispatch_(");
  const end = src.indexOf("\n}\n", start);
  const body = src.slice(start, end);
  const names = new Set();
  for (const m of body.matchAll(/action === "(\w+)"/g)) names.add(m[1]);
  for (const m of body.matchAll(/case "(\w+)":/g)) names.add(m[1]);
  for (const list of [world.CHECK_ACTIONS_, world.CLAUDE_ACTIONS_, world.VIEWER_ACTIONS_, world.PHOTO_ACTIONS_]) for (const n of list) names.add(n);
  return [...names].sort();
}

// led: the trip follows the planner and it leads the hidden stop; false: no planner, the stop is the app's own.
function world({ led = true } = {}) {
  const t = { ms: BEFORE_MS };
  const planner = led ? {
    plannerId: "fakePlanner_made_up_000000000000",
    plannerTabs: { Plan: [HEAD, prow({ stop_id: HID, date: "2037-12-12", time: "19:00", what: "Mystery Outing" })] },
    props: { PLAN_FOLLOW: "on" },
  } : {};
  const cover = led ? COVER : { ...COVER, fromPlanner: false };
  const fake = createFakeBackend({
    ...SEED, ...PLAN,
    stops: PLAN.stops.concat([cover]),
    hidden: [ROW],
    ...planner,
  }, { clock: () => new Date(t.ms).toISOString() });
  const keys = { Mika: fake.personKey("Mika"), Aron: fake.personKey("Aron"), Tess: fake.personKey("Tess"), Nana: fake.viewerKey("Nana") };
  const as = (key, extra = {}) => (action, args) => fake({ key, action, args, ...extra });
  const who = {
    Mika: as(keys.Mika), Tess: as(keys.Tess), Aron: as(keys.Aron), Nana: as(keys.Nana),
    // The shared key and the check key are never the person on them: Tess here is not seeing.
    shared: as(SHARED, { actor: "Tess" }), check: as(fake.CHECK_KEY),
  };
  return { t, fake, keys, who };
}

// Arguments aimed at the hidden stop, per action; anything else gets { id }.
function argsFor(action, w, ids) {
  const stopLog = w.fake.tables.Log.filter((r) => r.kind === "stop" && r.ref === HID).map((r) => r.id).pop();
  const map = {
    load: [{}],
    history: [{}, { ref: HID }],
    updateStop: [
      { id: HID, patch: { time: "19:30" } },
      { id: HID, patch: { title: "HID-title", time: "19:40" } },
      { id: HID, patch: { note: "a new note" } },
      // A seeing phone that sends the whole stop as it has it: every value restated, a new time.
      { id: HID, patch: RESTATED },
    ],
    deleteStop: [{ id: HID }],
    restoreStop: [{ id: HID }],
    addStop: [{ stop: { id: HID, date: "2037-12-12", title: "Another" } }],
    undo: [{ logId: stopLog }, { logId: ids.ticketLog }],
    ticket: [{ id: ids.ticket }],
    removeTicket: [{ id: ids.ticket }],
    setTicketRole: [{ id: ids.ticket, role: "booking" }],
    addTicket: [{ ticket: pic() }, { ticket: pic({ id: ids.ticket, stop: "planstop1203" }) }],
    syncPlan: [{}, { auto: true }, { dry: true }],
    setDay: [{ date: "2037-12-12", patch: { title: "A day" } }],
    listTicketFile: [{ handle: "h0000000000000000" }],
  };
  return map[action] || [{ id: HID }];
}

// One holder through every action; each answer's text is handed to seen().
async function sweep(w, names, holder, seen) {
  for (const action of names) {
    for (const args of argsFor(action, w, w.ids)) {
      const env = await w.who[holder](action, args);
      seen(action, args, env);
      w.t.ms += 20000; // past the planner's gaps, as phones asking over time
    }
  }
}

async function seeded() {
  const w = world();
  // Mika (she may see it) puts a ticket picture on the hidden stop first.
  const add = await w.who.Mika("addTicket", { ticket: pic() });
  assert.equal(add.ok, true, JSON.stringify(add));
  w.ids = { ticket: add.data.ticket.id, ticketLog: add.data.logId };
  return w;
}

test("the sweep reads every action dispatch_ knows, the stop writes and the reads among them", () => {
  const names = actionNames(world().fake.world);
  for (const n of ["load", "rev", "history", "updateStop", "deleteStop", "restoreStop", "addStop", "undo", "ticket", "addTicket", "removeTicket", "setTicketRole", "syncPlan", "planDiff", "planDiffs", "listTickets", "listTicketFile", "locate", "links", "claudeLink", "migrate", "addExpense", "setDay", "photos"]) {
    assert.ok(names.includes(n), n);
  }
  assert.ok(names.length >= 45, String(names.length));
});

test("before the reveal no answer to Aron, a look-only link, the shared key or the check key holds a hidden value, whatever the action", async () => {
  const w = await seeded();
  const names = actionNames(w.fake.world);
  for (const holder of ["Aron", "Nana", "shared", "check"]) {
    await sweep(w, names, holder, (action, args, env) => {
      assert.equal(JSON.stringify(env).includes(MARK), false, holder + " " + action + " " + JSON.stringify(args) + " -> " + JSON.stringify(env).slice(0, 400));
    });
  }
});

test("after every holder's sweep (those who see it too, and the connector), the timer and a pull, no table but Hidden and no property holds a hidden value", async () => {
  const w = await seeded();
  const names = actionNames(w.fake.world);
  let seenByMika = false;
  for (const holder of ["Mika", "Tess", "Aron", "Nana", "shared", "check"]) {
    await sweep(w, names, holder, (action, args, env) => {
      if (holder === "Mika" && JSON.stringify(env).includes(MARK)) seenByMika = true;
    });
  }
  for (const action of names) for (const args of argsFor(action, w, w.ids)) await w.fake.claude(action, args);
  assert.ok(seenByMika, "Mika's answers do carry the real values: the sweep reached them");
  assert.equal(w.fake.tables.Stops.find((r) => r.id === HID).tk_people, "Two of us", "the restated stop was saved: the one change only");
  w.fake.world.tickPlanner();
  w.t.ms += 400000;
  w.fake.planner.tabs.Plan = [HEAD, prow({ stop_id: HID, date: "2037-12-12", time: "19:00", what: "Secret Evening" })];
  const pull = await w.who.Mika("syncPlan", {});
  assert.equal(pull.ok, true, JSON.stringify(pull));
  w.fake.world.tickPlanner();
  const stored = JSON.stringify([w.fake.props, Object.fromEntries(Object.entries(w.fake.tables).filter(([tab]) => tab !== "Hidden"))]);
  assert.equal(stored.includes(MARK), false, "a hidden value was stored: " + (stored.match(/.{0,120}HID-.{0,60}/) || [""])[0]);
  assert.equal(JSON.stringify(w.fake.consoleLines.concat(w.fake.logged)).includes(MARK), false, "nor logged");
});

test("with the net switched off, load, history and the stop writes are clean by construction", async () => {
  const w = await seeded();
  // The net off: hiddenFinish_ still shows a seeing holder's stop, but scrubs nothing.
  w.fake.world.hiddenScrub = (value) => ({ value, hits: 0 });
  const names = ["load", "history", "updateStop", "deleteStop", "restoreStop", "addStop", "undo"];
  for (const holder of ["Aron", "Nana", "shared", "check"]) {
    await sweep(w, names, holder, (action, args, env) => {
      assert.equal(JSON.stringify(env).includes(MARK), false, holder + " " + action + " " + JSON.stringify(args) + " -> " + JSON.stringify(env).slice(0, 400));
    });
  }
  // The net really is off: Mika's own expense with the hidden title reaches Aron as typed.
  const e = await w.who.Mika("addExpense", { expense: { id: "swpexp000001", day: "2037-12-12", title: "HID-title deposit", amount: 40, currency: "USD", paidBy: "Mika", split: ["Mika", "Aron", "Tess"] } });
  assert.equal(e.ok, true, JSON.stringify(e));
  assert.ok(JSON.stringify(await w.who.Aron("load")).includes("HID-title deposit"));
});

// Fix round 1, M7: a write that lands. A holder who may not see the stop moves its time (the app's own
// stop, no planner): the answer, the Stops row and the Log hold only the cover, with the net on and off.
test("a non-seer's allowed write on the hidden stop (its time) lands, and its answer holds only the cover, net on or off", async () => {
  for (const net of [true, false]) {
    const w = world({ led: false });
    if (!net) w.fake.world.hiddenScrub = (value) => ({ value, hits: 0 });
    for (const [k, time] of [["Aron", "19:30"], ["shared", "19:45"]]) {
      const r = await w.who[k]("updateStop", { id: HID, patch: { time } });
      assert.equal(r.ok, true, k + " " + JSON.stringify(r));
      assert.deepEqual([r.data.stop.time, r.data.stop.title], [time, "Mystery Outing"], k);
      assert.equal("hidden" in r.data.stop, false, k + ": not told it is hidden");
      assert.equal(JSON.stringify(r).includes(MARK), false, k + " (net " + net + ")");
      assert.equal(w.fake.tables.Stops.find((x) => x.id === HID).time, time, k + ": saved");
    }
    assert.equal(JSON.stringify([w.fake.tables.Stops, w.fake.tables.Log]).includes(MARK), false);
    // Mika's answer to the same write shows her the real stop.
    const m = await w.who.Mika("updateStop", { id: HID, patch: { time: "20:00" } });
    assert.equal(m.data.stop.title, "HID-title");
  }
});
