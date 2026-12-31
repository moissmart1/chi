// Shared tools for the click-through tests (*.e2e.cjs), run by run.cjs.
//
// The fake backend lives in Node (ruling R3): tests/fake-backend.cjs runs the
// real backend action code over in-memory tables, and the page reaches it
// through a function bridged in with page.exposeFunction. So data survives a
// reload, two pages can share one backend, and tests can look at the tables
// or act as "another phone" by calling backend.handle(...) directly.

const fs = require("fs");
const path = require("path");
const { createFakeBackend } = require("../fake-backend.cjs");
const steps = require("./steps.cjs");

// MAT_PORT picks the port (default 4173). Two checkouts testing at once need two ports:
// on one port the second run would be served the first one's files.
const PORT = Number(process.env.MAT_PORT) || 4173;
const ORIGIN = "http://localhost:" + PORT;
const SEED = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "fixtures", "seed.json"), "utf8"));
// A small plan (days, stops, stays) to lay over the seed: WITH_PLAN.
const PLAN = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "fixtures", "plan.json"), "utf8"));
const WITH_PLAN = { ...SEED, ...PLAN };
// 2037-12-12 13:20 in Chicago (the trip's zone, UTC−6 all December).
const NOON12 = Date.parse("2037-12-12T13:20:00-06:00");
// When seed items without an addedAt / stampedAt were made: before the trip,
// so they are never "new" to a viewer who has looked since.
const SEEDED_AT = "2037-11-20T00:00:00.000Z";

const copy = (v) => JSON.parse(JSON.stringify(v));

// "YYYY-MM-DD" in the trip's zone (Chicago) at this instant.
const tripDate = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));

// backend = { handle(body) -> Promise<envelope>, fake, requests, failWith, now }.
// failWith: null (normal), "network" (handle rejects, so the page's call
// fails as if there were no signal), or any other string (handle resolves
// { ok: false, error: <that string>, message: "test" }).
// now: the backend's clock in ms (starts at `now`, default the real time).
// Every write is dated backend.now; it only moves when a test moves it, so
// use advance(page, backend, ms) to move it together with the page's clock.
// Seed items with no addedAt / stampedAt are dated SEEDED_AT instead.
// An explicit `clock` (() => ISO string) replaces backend.now for writes.
function makeBackend(seed, { clock, now = Date.now() } = {}) {
  let seeding = true;
  const backend = {
    fake: null,
    requests: null,
    failWith: null,
    now,
    async handle(body) {
      if (backend.failWith === "network") throw new Error("network");
      if (backend.failWith) return { ok: false, error: backend.failWith, message: "test" };
      return backend.fake(body);
    },
  };
  const writeTime = clock || (() => new Date(backend.now).toISOString());
  backend.fake = createFakeBackend(copy(seed || {}), { clock: () => (seeding ? SEEDED_AT : writeTime()) });
  backend.requests = backend.fake.requests;
  seeding = false;
  return backend;
}

// Opens the app on `page` against a fake backend and returns that backend.
// - seed / backend: build a backend from `seed`, or use the one given (pass
//   the same backend to two pages to share it).
// - key, me, how: put into localStorage as chi.key / chi.me / chi.how; null
//   leaves it unset. how defaults to "1" (the how-this-works lines already
//   seen), so only first-open tests see them.
// - storage: more localStorage keys. Every key is only written when not set
//   already, so a reload keeps whatever the app stored. "chi.where": "off"
//   means Location Off chosen in You, so its You mark (chi.whereOff "you",
//   #138) goes with it; pass "chi.whereOff": null for the old Not now's plain
//   off (asked again on its next day).
// - hash: appended to the address (for example "#k=test-key").
// - own: a person's name: the phone opens on that person's own link (a
//   personal key made on the backend, kept as backend.ownKeys[name], so two
//   pages on one backend share it) in place of the shared key; me is then
//   theirs (security, 2026-11-18).
// - chi.arrived is seeded as ["off"] (the arrival board never plays, js/app.js moments); a case about it passes "chi.arrived": "" in storage.
// - chi.punch is seeded as "off" (the new-day punch never plays, js/app.js moments); a case about it passes "chi.punch": "" in storage.
// - chi.readyOnce is set by default (a phone that has been ready once, #184 B: no notice at the head of Days); pass null in storage for a first open.
// - tab: the screen the app last showed, put into localStorage as chi.tab,
//   with chi.tabDay the trip (Chicago) date of nowMs (as if it was shown today), so
//   the app opens on it. Default "money"; "days" for the Days screen; null
//   writes neither (the app then decides, from whatever `storage` holds).
// Time: the page's clock is installed and paused at nowMs, and a backend
// built here starts its clock (backend.now) at nowMs too. Neither moves on
// its own: call advance(page, backend, ms) to move both together, so the
// backend never dates a write ahead of (or behind) what the page shows.
// - shell: true (the default) tells the page it can open with no signal, as an
//   installed phone can (MAT_TEST_SHELL, read by js/views/ready.js only beside
//   the fake backend): the line "This phone" (issue 84) then reads as on a
//   real phone (green when every picture is kept) instead of "Setting up",
//   since the runner blocks the service worker. false: the real answer (no
//   worker: Setting up), for the cases that test those states.
// - tips: false (the default) keeps the paper tags (#97, js/views/tips.js) from coming up
//   (MAT_TEST_NOTIPS, read by js/app.js only beside the fake backend), so no other case meets them;
//   tips.e2e.cjs passes tips: true.
// - pop: false (the default) keeps the stamp that comes up on open (stamp zero, each day's stamp)
//   from coming up (MAT_TEST_NOPOP, read by js/app.js only beside the fake backend);
//   true turns it on, for the cases that are about it.
// - viewer: a name: the phone opens on that name's look-only link (issue 103, viewerKey below), no chi.me.
// - money: true (the default) shows money and the planner's payments, whatever js/config.js ships
//   (MAT_TEST_MONEY, read there only beside the fake backend); false hides both (money-off.e2e.cjs);
//   null leaves the switches as shipped (money-shipped.e2e.cjs).
async function open(page, { seed = SEED, key = "test-key", me = "Mika", how = "1", nowMs = NOON12, storage = {}, backend, hash = "", tab = "money", own = null, viewer = null, shell = true, pop = false, tips = false, look = true, money = true } = {}) {
  const be = backend || makeBackend(seed, { now: nowMs });
  if (own) {
    key = ownKey(be, own);
    me = own;
  }
  if (viewer) {
    key = viewerKey(be, viewer);
    me = null;
  }

  const log = steps.logOf(page);
  // look: false opens the app without its look layer (css/look-sunday.css and css/paper-sheets.css answer empty): the transfer
  // look, for the cases about that look's own forms (the punch, the drawn seals) and the swappable check.
  if (!look) await page.route(/\/css\/(look-sunday|paper-sheets)\.css(\?|$)/, (route) => route.fulfill({ contentType: "text/css", body: "" }));
  // Each step is written down for the failure message (tests/e2e/steps.cjs) and has a limit of its own.
  const step = (name, work, ms = steps.STEP_MS) => steps.step(log, name, work, ms);
  if (shell) await step("init", () => page.addInitScript(() => (globalThis.MAT_TEST_SHELL = true)));
  // The stamp that comes up on open (js/app.js popBusy, only beside the fake backend) is off by default,
  // so no other case meets it; stamppop.e2e.cjs passes pop: true.
  if (!pop) await step("init", () => page.addInitScript(() => (globalThis.MAT_TEST_NOPOP = true)));
  if (!tips) await step("init", () => page.addInitScript(() => (globalThis.MAT_TEST_NOTIPS = true)));
  if (typeof money === "boolean") await step("init", () => page.addInitScript((on) => (globalThis.MAT_TEST_MONEY = on), money));
  await step("exposeFunction", () => page.exposeFunction("__matBridge", async (body) => {
    try {
      return { env: await be.handle(body) };
    } catch {
      return { network: true };
    }
  }));
  await step("init", () => page.addInitScript(() => {
    globalThis.MAT_FAKE_API = async (body) => {
      const r = await globalThis.__matBridge(body);
      if (!r || r.network) throw new Error("No signal");
      return r.env;
    };
  }));

  const kept = { "chi.key": key, "chi.me": me, "chi.how": how, "chi.tab": tab, "chi.tabDay": tab === null ? null : tripDate(nowMs), "chi.readyOnce": "1", "chi.arrived": '["off"]', "chi.punch": "off" };
  const youOff = storage["chi.where"] === "off" && !("chi.whereOff" in storage) ? { "chi.whereOff": "you" } : {};
  const entries = Object.entries({ ...kept, ...youOff, ...storage })
    .filter(([, v]) => v !== null && v !== undefined)
    .map(([k, v]) => [k, String(v)]);
  // Seeded once per tab (a sessionStorage mark): a reload after the app took
  // the trip off the phone (a refused key, Forget this phone) must not put
  // the key back.
  const mark = "e2e.seeded." + ++seedCount;
  await step("init", () => page.addInitScript(([pairs, mark]) => {
    try {
      if (sessionStorage.getItem(mark) !== null) return;
      sessionStorage.setItem(mark, "1");
    } catch {
      // no session storage: seed as before
    }
    try {
      for (const [k, v] of pairs) if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
    } catch {
      // about:blank and the like have no storage
    }
  }, [entries, mark]));

  // Install a minute early, then pause at nowMs: install starts the clock
  // running in real time, so installing at nowMs itself lets a slow machine
  // tick past nowMs before pauseAt and Playwright throws "Cannot fast-forward
  // to the past". The margin makes the order impossible to reverse.
  await step("clock.install", () => page.clock.install({ time: nowMs - 60000 }));
  await step("clock.pauseAt", () => page.clock.pauseAt(nowMs));
  // Each step has a limit of its own and says which one ran out (review I5,
  // 2026-11-29): a load that hangs would otherwise end as the case's own
  // 30-second time-out, with nothing to say where it stopped.
  try {
    await step("goto", () => page.goto(ORIGIN + "/" + hash, { timeout: GOTO_MS }), 0);
  } catch (e) {
    throw new Error("the app did not load within " + GOTO_MS / 1000 + " s: " + e.message.split("\n")[0]);
  }
  // Initial geometry is measured with the faces the page has requested.
  await step("fonts.ready", () => stepLimit(page.evaluate(() => document.fonts.ready.then(() => true)), FONTS_MS, "the fonts did not settle within " + FONTS_MS / 1000 + " s"), 0);
  // MAT_E2E_STEPS: the page's own times since its navigation began (first paint, the app's first draw).
  if (log && process.env.MAT_E2E_STEPS) {
    const t = await page.evaluate(() => {
      if (!globalThis.__matPaint) return null;
      const [paints, navs] = globalThis.__matPaint();
      const paint = paints.find((e) => e.name === "first-contentful-paint");
      const nav = navs[0];
      return { fcp: paint ? Math.round(paint.startTime) : null, dcl: nav ? Math.round(nav.domContentLoadedEventEnd) : null, load: nav ? Math.round(nav.loadEventEnd) : null };
    }).catch(() => null);
    if (t) log.steps.push({ name: "page: fcp " + t.fcp + " ms, DOM ready " + t.dcl + " ms, load " + t.load + " ms", at: Date.now() - log.t0, ms: 0, mark: true });
  }
  return be;
}
const GOTO_MS = 15000;
const FONTS_MS = 10000;
// A promise, or an error naming the step once ms have passed (Node's own timer, whatever the page's clock does).
function stepLimit(promise, ms, message) {
  let t;
  return Promise.race([promise, new Promise((_, reject) => (t = setTimeout(() => reject(new Error(message)), ms)))]).finally(() => clearTimeout(t));
}

let seedCount = 0;

// Person `name`'s own key on this backend (made once, as issueLinks would).
function ownKey(backend, name) {
  backend.ownKeys = backend.ownKeys || {};
  if (!backend.ownKeys[name]) backend.ownKeys[name] = backend.fake.personKey(name);
  return backend.ownKeys[name];
}

// `name`'s look-only link on this backend (issue 103; made once, as the owner's phone would).
function viewerKey(backend, name) {
  backend.viewerKeys = backend.viewerKeys || {};
  if (!backend.viewerKeys[name]) backend.viewerKeys[name] = backend.fake.viewerKey(name);
  return backend.viewerKeys[name];
}

// The first refusal of a key that opened the trip on this phone is doubted
// for a minute (2026-12-10, KEY_DOUBTED in js/store.js); a case about what a
// believed refusal does starts from a first one a minute ago, on the page's
// clock, so the next refusal is believed at once.
async function refusedAMinuteAgo(page) {
  await page.evaluate(() => localStorage.setItem("chi.keyDoubt", String(Date.now() - 60000)));
}

// Moves the page's clock (running any timers due) and the backend's clock
// forward together by `ms`.
// The backend's first: the page's own 20-second check runs inside the page's move, and on a slow machine it
// reached a backend still at the old time, with no other check to come (v24 gate, 2026-12-31: hidden's reveal).
async function advance(page, backend, ms) {
  backend.now += ms;
  await page.clock.fastForward(ms);
}

// Polls `check` (sync or async, run in Node) until it returns something
// truthy, and returns that. Throws Error(message) after `timeout` ms.
// Uses Node's own timers, so it works whatever the page's clock is doing.
async function until(check, message, timeout = 5000) {
  const end = Date.now() + timeout;
  let last;
  for (;;) {
    try {
      const v = await check();
      if (v) return v;
    } catch (e) {
      last = e;
    }
    if (Date.now() > end) throw new Error(message + (last ? " (" + last.message + ")" : ""));
    await new Promise((r) => setTimeout(r, 40));
  }
}

// Waits until a sheet or panel (any element that slides in and out on a class)
// has come to rest: its class says open (or shut, with open: false), nothing
// on it or inside it is still running a finite transition or animation on
// the page's own timeline, and its box is the same on two looks in a row.
// Waiting for the class alone is not enough: the class goes on as the slide
// starts, and a tap aimed then lands where the control was, not where it is
// (the hotel card's Done was 415 px below where it comes to rest, under the
// screen; CI 2026-11-21, and the register's keys in line.e2e before that).
// Infinite animations and scroll-driven ones (the Days rail's fan) never end
// and are not the slide, so they are left out.
// An element that is not there at all counts as shut. message: what the
// failure says (default: the selector opens or closes and comes to rest).
async function atRest(page, selector, { open: isOpen = true, cls = "is-open", timeout = 5000, message } = {}) {
  let last = null;
  await until(async () => {
    const now = await page.evaluate(([sel, cls, isOpen]) => {
      const el = document.querySelector(sel);
      if (!el) return isOpen ? null : "gone";
      if (el.classList.contains(cls) !== isOpen) return null;
      const moving = el.getAnimations({ subtree: true }).some((a) => a.playState === "running" && a.timeline === document.timeline && a.effect && a.effect.getTiming().iterations !== Infinity);
      if (moving) return null;
      const b = el.getBoundingClientRect();
      return [b.left, b.top, b.width, b.height].join(",");
    }, [selector, cls, isOpen]);
    const same = now !== null && now === last;
    last = now;
    return same;
  }, (message || selector + (isOpen ? " opens" : " closes")) + " (and comes to rest)", timeout);
}

// Waits until every finite animation and transition on `selector` and inside it (its ::before and
// ::after included: Element.getAnimations({ subtree: true }) covers them) has ended: none running or
// waiting to start. The real end of a motion, however slow the machine; a fixed wait before a check of
// an end or rest state is a race (effects-c1 A1 and C2 on the gate, 2026-12-21; tests/e2e-waits.test.js).
// Endless ones (a blinking lamp) are left out. The element must be there.
async function ended(page, selector, message, timeout = 5000) {
  await until(() => page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return false;
    // Only animations on the document's timeline: a scroll-linked one (animation-timeline, the menu's day
    // change) is always "running" and rests when the scroll does (as atRest).
    return !el.getAnimations({ subtree: true }).some((a) => (a.playState === "running" || a.pending) && a.timeline === document.timeline && a.effect && a.effect.getTiming().iterations !== Infinity);
  }, selector), (message || selector) + " (its motion ends)", timeout);
}

// Waits until the strip of tickets (#rail) stands on `day` (1-based): the
// counter says that day and the strip has glided all the way onto its ticket.
// A square or an arrow starts a smooth glide, and the counter changes before
// it ends. A click aimed at the arriving ticket during the glide races it:
// Playwright passes the moment the target holds still for one frame and
// scrolls it into view itself, and a scroll of the strip in the glide's first
// half can cut the glide short and snap the strip back to the day it left. The
// click then lands on a neighbour, which only selects that day (stay.e2e, CI
// 2026-11-28, run 46118348947). A test that means to race the glide does so
// on purpose, in one page.evaluate (stay.e2e's "a click on the day a square
// is gliding to").
// A glide that stops short with no scrollend is finished by Days once the rail has stood still for 150 ms
// on the page's clock (js/views/days.js armRest): so once the rail has stood still for 300 ms of real time,
// off the day or on it with no rest from Days yet, the page's clock is moved on 200 ms, as time passes on a
// phone (v12 gate, 2026-12-22).
async function railOn(page, day, timeout = 5000) {
  const on = () => page.evaluate((d) => {
    const rail = document.getElementById("rail");
    const count = document.getElementById("dayCount");
    const pages = rail ? rail.querySelectorAll(".pg") : [];
    if (!pages[d - 1] || pages.length < 2 || !count || !count.textContent.startsWith("Day " + d + " ")) return false;
    // Days itself says it has come to rest on this day (js/views/days.js atRest, goDay), and by Days' own measure (2 px).
    if (rail.dataset.rest !== String(d - 1)) return false;
    const step = pages[1].offsetLeft - pages[0].offsetLeft;
    return step > 0 && Math.abs(rail.scrollLeft - (d - 1) * step) <= 2;
  }, day);
  const at = () => page.evaluate(() => { const r = document.getElementById("rail"); return r ? r.scrollLeft : null; });
  let was = null;
  let since = 0;
  await until(async () => {
    if (await on()) return true;
    const now = await at();
    if (now !== was) [was, since] = [now, Date.now()];
    else if (Date.now() - since >= 300) {
      await page.clock.runFor(200).catch(() => {});
      since = Date.now();
    }
    return on();
  }, "the strip comes to rest on day " + day, timeout);
}

// The trimmed textContent of the first match, or null when there is none.
function text(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    return el ? el.textContent.replace(/\s+/g, " ").trim() : null;
  }, selector);
}

// Waits for `selector`'s text to equal `expected` (a string) or match it (a RegExp).
async function expectText(page, selector, expected, timeout) {
  let got;
  const ok = (t) => (expected instanceof RegExp ? expected.test(t || "") : t === expected);
  try {
    await until(async () => ok((got = await text(page, selector))), "", timeout);
  } catch {
    throw new Error(selector + ": expected " + JSON.stringify(String(expected)) + ", got " + JSON.stringify(got));
  }
}

// Whether the first match is present and drawn (not hidden, has a size).
function visible(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el || el.closest("[hidden]")) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
  }, selector);
}

// Whether the day's clocks are on screen: in the look (css/look-sunday.css) they are on the line of
// facts at the foot of the day's page (.tk-here, .tk-home, their times filled in; version 16); in the transfer look on the board strip (the given selector).
function clocksShown(page, strip = "#vDays .brd.clk") {
  return page.evaluate((sel) => {
    const drawn = (el) => !!el && !el.closest("[hidden]") && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0 && getComputedStyle(el).visibility !== "hidden";
    if (getComputedStyle(document.documentElement).getPropertyValue("--look").trim() === "sunday") {
      const line = [".tk-here", ".tk-home"].map((q) => document.querySelector("#rail .d-facts " + q));
      return line.every((n) => drawn(n) && / \d{2}:\d{2}$/.test(n.textContent));
    }
    return drawn(document.querySelector(sel));
  }, strip);
}

// The key that moves focus to the next control. Safari's Tab skips buttons and
// links unless "Press Tab to highlight each item" is on; Option-Tab reaches them,
// as a Safari keyboard user presses it. Chrome's Tab reaches them by itself.
const tabKey = (page) => (page.context().browser().browserType().name() === "webkit" ? "Alt+Tab" : "Tab");

// A look colour by its token name, as the browser reports it: tok("--print") is
// "rgb(r, g, b)", read from css/base.css :root with the look layer's :root
// (css/look-sunday.css) over it; tok(name, { look: false }) for a page opened
// with open's look: false. A test asserts that a thing is painted in a token,
// never the look's own figures, so a new look stylesheet replaces the look
// without touching a test.
function rootOf(file) {
  const css = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "..", "css", file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const out = {};
  const re = /:root\s*\{([^}]*)\}/g;
  for (let m; (m = re.exec(css)); ) {
    for (const part of m[1].split(";")) {
      const at = part.indexOf(":");
      if (at > 0 && part.trim().startsWith("--")) out[part.slice(0, at).trim()] = part.slice(at + 1).trim();
    }
  }
  return out;
}
// The look on (css/look-sunday.css over css/base.css), and the transfer look alone (open's look: false).
const ROOTS = {};
function tok(name, { look = true } = {}) {
  const key = look ? "look" : "base";
  if (!ROOTS[key]) ROOTS[key] = { ...rootOf("base.css"), ...(look ? rootOf("look-sunday.css") : {}) };
  const root = ROOTS[key];
  let v = root[name];
  for (let i = 0; i < 5 && v && /^var\((--[\w-]+)\)$/.test(v); i++) v = root[/^var\((--[\w-]+)\)$/.exec(v)[1]];
  const h = /^#([0-9a-f]{6})$/i.exec(v || "");
  if (!h) throw new Error("tok: " + name + " is no plain colour in the stylesheets' :root (" + v + ")");
  const n = (k) => parseInt(h[1].slice(k, k + 2), 16);
  return "rgb(" + n(0) + ", " + n(2) + ", " + n(4) + ")";
}

// A stop opens as a page of its own over Days (version 13, part 2: #stopPage, js/views/ticket.js stopPageEl):
// a tap on the stop's row (.r-b) opens it, Close (.sp-x) or Escape puts it away. The row keeps its
// own words; everything an open stop had (the ticket key, booking slip, keys, note, facts) is now in
// "#stopPage .sp-in". stopPageOf(id) is that page's selector; openStop waits until the page shows
// that stop, closeStop until it is put away. openStop's click is dispatched (the undo bar or the next
// ticket's slot may lie over the row); with the page already open on that stop it does nothing, and a
// page open on another stop is closed first.
const stopPageOf = (id) => '#stopPage .sp-in[data-id="' + id + '"]';
async function openStop(page, id) {
  const shown = () => page.evaluate(() => { const p = document.getElementById("stopPage"); const n = p && !p.hidden && p.querySelector(".sp-in"); return n ? n.dataset.id : null; });
  const now = await shown();
  if (now === id) return;
  if (now) {
    await page.dispatchEvent("#stopPage .sp-x", "click");
    await until(async () => (await shown()) === null, "the stop's page closes");
  }
  await page.dispatchEvent('#rail .r[data-id="' + id + '"] .r-b', "click");
  await until(async () => (await shown()) === id, "the stop's page opens");
}
async function closeStop(page) {
  await page.click("#stopPage .sp-x");
  await until(() => page.evaluate(() => { const p = document.getElementById("stopPage"); return !p || p.hidden; }), "the stop's page closes");
}
// Waits until every live picture of the stops in `stops` is in this phone's keep (IndexedDB chi-tickets).
// A row's words say it one stop at a time and only while the stop is drawn; this reads the keep itself.
async function picturesKept(page, stops, timeout = 10000) {
  await until(() => page.evaluate((stops) => new Promise((resolve) => {
    const all = ((globalThis.__matTest && globalThis.__matTest.store.state.tickets) || []).filter((t) => !t.gone);
    if (!stops.every((id) => all.some((t) => t.stop === id))) return resolve(false);
    const want = all.filter((t) => stops.includes(t.stop)).map((t) => t.id);
    const r = indexedDB.open("chi-tickets", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("pics");
    r.onsuccess = () => {
      const db = r.result;
      const q = db.transaction("pics", "readonly").objectStore("pics").getAllKeys();
      q.onsuccess = () => { db.close(); resolve(want.every((id) => q.result.includes(id))); };
      q.onerror = () => { db.close(); resolve(false); };
    };
    r.onerror = () => resolve(false);
  }), stops), "every picture is on this phone", timeout);
}

// How a part of a stop's row prints (`sel` inside `row`, or the row itself): `grey`, its text is in the look's
// colour for what has gone by (var(--done), resolved in the row, never typed here); `opacity`, its own and every
// ancestor's up to and with the row, multiplied. A past row is grey at opacity 1, never faded. Throws when the
// part is missing or the look defines no --done.
const printed = (page, row, sel = "") => page.evaluate(([r, s]) => {
  const row = document.querySelector(r);
  const part = s ? row.querySelector(s) : row;
  if (!getComputedStyle(row).getPropertyValue("--done").trim()) throw new Error("the look defines no --done");
  const probe = row.appendChild(document.createElement("span"));
  probe.style.color = "var(--done)";
  const done = getComputedStyle(probe).color;
  probe.remove();
  let opacity = 1;
  for (let e = part; e; e = e === row ? null : e.parentElement) opacity *= Number(getComputedStyle(e).opacity);
  return { grey: getComputedStyle(part).color === done, opacity };
}, [row, sel]);
const GONE = { grey: true, opacity: 1 }; // told by its colour
const FULL = { grey: false, opacity: 1 }; // at full strength

// The slide to a tapped seal has really ended. Until it has, the ticket finishes going to the person
// tapped (js/views/stub.js arrived), so a case that moves the pages by script before then is sent back
// there. Call it before the tap; call what it returns after: const ended = await slideEnds(page, "Mika").
// The end is the pages' own scrollend on that person's page (one left over from the slide before is not it).
// With no scrollend in the engine it is no scroll for longer than SLIDE_STILL_MS (200, js/views/stub.js), in
// real time; then the page's clock, which a case may have stopped, is moved on for the ticket to see it too.
const SLIDE_STILL_MS = 200;
async function slideEnds(page, who) {
  const native = await page.evaluate((who) => {
    const pp = document.querySelector("#tix .pp");
    const n = [...pp.querySelectorAll(".pp-pg")].findIndex((p) => p.dataset.who === who);
    const slide = (globalThis.__slide = { moves: 0, ended: false });
    pp.addEventListener("scroll", () => slide.moves++, { passive: true });
    pp.addEventListener("scrollend", () => {
      if (Math.abs(pp.scrollLeft - n * pp.clientWidth) <= 2) slide.ended = true;
    });
    return "onscrollend" in pp;
  }, who);
  return async () => {
    if (native) return until(() => page.evaluate(() => globalThis.__slide.ended), "the slide to " + who + "'s page ends");
    let moves = 0;
    let since = Date.now();
    await until(async () => {
      const now = await page.evaluate(() => globalThis.__slide.moves);
      if (now !== moves) since = Date.now();
      moves = now;
      return moves > 0 && Date.now() - since > SLIDE_STILL_MS + 50;
    }, "the slide to " + who + "'s page stands still");
    await page.clock.runFor(SLIDE_STILL_MS + 50);
  };
}

// What a finger can hit of each shown element of sel: from its middle, out to where a tap no longer lands on it.
// A pill may be drawn 36 or 38 px tall and still answer over 44 (a ::before reaches past it), so its own box is not
// the measure. The part under another key does not count, as it would not for a finger. Bring it into sight first.
const touchBoxes = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length).map((e) => {
  const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const on = (px, py) => { const h = document.elementFromPoint(px, py); return !!h && (h === e || e.contains(h)); };
  const out = (dx, dy) => { let n = 0; while (n < 400 && on(x + dx * (n + 0.5), y + dy * (n + 0.5))) n += 0.5; return n; };
  return { e: e.id ? "#" + e.id : (e.className + " " + e.textContent.trim().slice(0, 18)).trim(), w: Math.round(out(-1, 0) + out(1, 0)), h: Math.round(out(0, -1) + out(0, 1)), drawn: Math.round(r.height * 10) / 10 };
}), sel);

// The drawn letters of a line of type, against the same line with nothing cutting it. A box measured says nothing
// here: a box can be the right size and still shave the tail of a g or a y (version 16, the day's name in the head).
// `upTo`: the outermost thing round it that may cut (the line itself and all between are let go for the second picture).
// { same: the two pictures match, ink: any letters drawn at all, below: clear pixels under the lowest ink to `floor` }
async function lettersWhole(page, sel, { upTo = sel, floor = null } = {}) {
  const at = await page.evaluate(([sel, floor]) => {
    const r = document.querySelector(sel).getBoundingClientRect();
    const f = floor ? document.querySelector(floor).getBoundingClientRect().bottom : r.bottom + 8;
    return { x: Math.floor(r.left), y: Math.floor(r.top) - 2, width: Math.ceil(r.width), height: Math.round(f) - Math.floor(r.top) + 2 };
  }, [sel, floor]);
  const cut = await page.screenshot({ clip: at });
  await page.evaluate(([sel, upTo]) => {
    const top = document.querySelector(sel).closest(upTo);
    globalThis.__let = [];
    for (let e = document.querySelector(sel); e; e = e === top ? null : e.parentElement) {
      globalThis.__let.push([e, e.style.cssText]);
      for (const [k, v] of [["overflow", "visible"], ["contain", "none"], ["clip-path", "none"]]) e.style.setProperty(k, v, "important");
    }
  }, [sel, upTo]);
  const free = await page.screenshot({ clip: at });
  await page.evaluate(() => { for (const [e, s] of globalThis.__let) e.style.cssText = s; });
  // The rows of the second picture with ink in them, read in the page (nothing here reads a PNG).
  const rows = await page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const img = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const dark = [];
    for (let y = 0; y < c.height; y++) { let n = 0; for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; if (d[i] + d[i + 1] + d[i + 2] < 420) n++; } if (n) dark.push(y); }
    return { h: c.height, dark };
  }, free.toString("base64"));
  return { same: cut.equals(free), ink: rows.dark.length > 0, below: (rows.h - 1 - rows.dark[rows.dark.length - 1]) * at.height / rows.h };
}

// A word printed in a round ring: its drawn letters (the spacing after the last one is not ink) against the ring's
// inner edge. { word, ring: their widths, air: the least room from a corner of the capitals to the ring, off: how far
// the word's middle stands from the ring's }. Below 0 air a letter runs out of the ring.
const wordInRing = (page, sel) => page.evaluate((sel) => {
  const ring = document.querySelector(sel), cs = getComputedStyle(ring);
  const words = document.createRange();
  words.selectNodeContents(ring);
  const w = words.getBoundingClientRect(), r = ring.getBoundingClientRect();
  const right = w.right - (parseFloat(cs.letterSpacing) || 0), mid = r.left + r.width / 2;
  const inner = r.width / 2 - parseFloat(cs.borderTopWidth);
  const caps = parseFloat(cs.fontSize) * 0.74; // the height of a capital in both looks' faces
  const px = (n) => Math.round(n * 10) / 10;
  return { word: px(right - w.left), ring: px(inner * 2), air: px(inner - Math.hypot(Math.max(mid - w.left, right - mid), caps / 2)), off: px(Math.abs((w.left + right) / 2 - mid)) };
}, sel);

// A finger's tap at the middle of a thing, where it stands. page.click() first scrolls its target into view, which
// moves the page under a head that sticks; a finger does not.
async function touch(page, sel) {
  const b = await page.locator(sel).first().boundingBox();
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
}

// A phone whose screens run under the clock and the camera: `top` points of inset there, 34 at the foot (none with 0).
// The real thing in Chrome; WebKit has no such switch, so there the sheets are served with the inset written in.
async function inset(page, top) {
  const name = page.context().browser().browserType().name();
  if (name === "chromium") {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, bottom: top ? 34 : 0 } });
    return;
  }
  await page.route(/\/css\/[a-z-]+\.css(\?|$)/, async (route) => {
    const r = await route.fetch();
    const body = (await r.text()).replaceAll("env(safe-area-inset-top, 0px)", top + "px").replaceAll("env(safe-area-inset-bottom, 0px)", (top ? 34 : 0) + "px");
    await route.fulfill({ response: r, body });
  });
}

module.exports = { touch, inset, wordInRing, lettersWhole, touchBoxes, slideEnds, printed, GONE, FULL, picturesKept, stopPageOf, openStop, closeStop, tok, tabKey, PORT, ORIGIN, SEED, PLAN, WITH_PLAN, NOON12, SEEDED_AT, makeBackend, open, ownKey, viewerKey, advance, refusedAMinuteAgo, until, atRest, ended, railOn, text, expectText, visible, clocksShown };
