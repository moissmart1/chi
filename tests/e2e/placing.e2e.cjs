// Where the day's page stands, on long days (the rehearsal of 2026-12-23: the made-up trip's short days had hidden
// all three): the way back to the hotel is on the screen after midnight; a plan that changed in the Sheet while the
// app was shut does not leave Next half under the head, nor move what someone is reading; the new day's edition,
// put away late in the day, leaves the page on Next. Every name, place and time is made up.

const assert = require("node:assert/strict");
const { WITH_PLAN, makeBackend, open, advance, until } = require("./helpers.cjs");

const at = (iso) => Date.parse(iso + ":00-06:00");
const PHONE = { width: 393, height: 852 };
const WORDS = "Two lines of what to know about this one, long enough to wrap on a phone, and then a little more of it, as a real plan has: where to queue, what to carry and when the doors shut.";
const day = (d, times) => times.map((time, i) => ({ id: "longstop" + d + String(i + 1).padStart(2, "0"), date: "2037-12-" + d, time, title: "Made up place number " + (i + 1) + " by the river", detail: WORDS, gettingThere: "Four stops on a made up line. " + WORDS, travelMin: 20, place: "Made up place " + (i + 1) }));
const D12 = ["00:10", "09:00", "10:30", "12:00", "13:30", "15:00", "16:30", "18:00", "20:30"];
const D13 = ["09:30", "12:00", "15:30"];
const D20 = ["00:05", "00:15", "11:00", "12:30", "15:00"];
const ID = (n) => "longstop12" + String(n).padStart(2, "0");
const seed = () => ({ ...WITH_PLAN, stops: [...WITH_PLAN.stops.filter((s) => s.date !== "2037-12-12" && s.date !== "2037-12-20"), ...day("12", D12), ...day("13", D13), ...day("20", D20)], stays: [...WITH_PLAN.stays.filter((s) => s.id !== "planstay0002"), { id: "planstay0002", name: "Niseko lodge", firstNight: "2037-12-13", lastNight: "2037-12-19" }] });

const ready = (page) => until(() => page.evaluate(() => globalThis.__matTest && globalThis.__matTest.started === true && document.querySelectorAll("#rail .pg .tk").length === 11), "the days draw");
const phone = async (page, now, { backend = makeBackend(seed(), { now }), storage = {} } = {}) => {
  await open(page, { backend, nowMs: now, tab: "days", own: "Mika", storage: { "chi.where": "off", ...storage } });
  await ready(page);
  return backend;
};
// The page as a person sees it: how far down it is, the head's foot, the slip, Next, and the rows not wholly under the head.
const look = (page) => page.evaluate(() => {
  const v = document.getElementById("vDays"), foot = document.querySelector("#vDays > .bar").getBoundingClientRect().bottom;
  const slip = document.querySelector(".door-slip:not([hidden])");
  const nx = document.querySelector("#rail .r.is-next");
  const mid = innerWidth / 2;
  const pg = [...document.querySelectorAll("#rail .pg")].find((p) => { const r = p.getBoundingClientRect(); return r.left < mid && r.right > mid; });
  const up = (n) => (n ? Math.round((n.getBoundingClientRect().top - foot) * 10) / 10 : null);
  const nav = document.getElementById("nav").getBoundingClientRect().top;
  const rows = [...pg.querySelectorAll(".r[data-id]")].filter((r) => r.getBoundingClientRect().bottom > foot + 1);
  return {
    top: Math.round(v.scrollTop), date: pg.dataset.date, slip: slip ? slip.querySelector(".door-h span").textContent : null, slipTop: up(slip),
    next: nx ? nx.dataset.id : null, nextTop: up(nx), nextFoot: nx ? nav - nx.getBoundingClientRect().bottom : null,
    tonight: ((b) => (b ? { top: up(b), foot: nav - b.getBoundingClientRect().bottom } : null))(pg.querySelector(".tk-stay")),
    first: rows.length ? rows[0].dataset.id : null, at: Object.fromEntries(rows.map((r) => [r.dataset.id, up(r)])),
  };
});
// A finger drags the page by this much: a real one in Chrome; WebKit has none to give, so the touch is told and the view scrolled.
const chrome = (page) => page.context().browser().browserType().name() === "chromium";
async function drag(page, by) {
  const before = (await look(page)).top;
  if (chrome(page)) {
    const c = await page.context().newCDPSession(page);
    await page.evaluate(() => { globalThis.__ends = 0; document.getElementById("vDays").addEventListener("scrollend", () => { globalThis.__ends += 1; }); });
    for (let i = 0; i < 6; i++) {
      const left = by - ((await look(page)).top - before);
      if (Math.abs(left) <= 20) break; // a drag this short is within a finger's slop: Chrome may scroll it late, after what follows
      await c.send("Input.synthesizeScrollGesture", { x: 200, y: by > 0 ? 560 : 250, yDistance: -Math.sign(left) * Math.min(400, Math.abs(left)), speed: 2000, preventFling: true, gestureSourceType: "touch" });
      // The gesture answers before its last pixels are scrolled: over only once the page says so.
      await until(() => page.evaluate((n) => globalThis.__ends > n, i), "the drag has ended");
    }
    await c.detach();
  } else {
    await page.evaluate((by) => {
      const v = document.getElementById("vDays");
      v.dispatchEvent(new Event("touchstart", { bubbles: true }));
      v.scrollTop += by;
      v.dispatchEvent(new Event("touchend", { bubbles: true }));
    }, by);
  }
  await until(async () => Math.abs((await look(page)).top - before - by) <= 20, "the page scrolls by " + by);
  await page.waitForTimeout(250); // the scroll's own end, in real time
  await page.clock.runFor(300);
}
// Two of the page's own frames, in real time. A finger's move answers once the page has had the touch, but Chrome
// scrolls the view for it in a later frame: read at once, or 100 ms on, the view could still be short of the
// finger's last moves (CI 2026-12-24, run 51643389563: 20 px short, then the rest arrived during the load and
// was taken for the app scrolling). The page's requestAnimationFrame is the test clock's, which stands still, so
// the frames are waited for in a world of the test's own, where it is the browser's.
async function frames(cdp) {
  const { frameTree } = await cdp.send("Page.getFrameTree");
  const { executionContextId } = await cdp.send("Page.createIsolatedWorld", { frameId: frameTree.frame.id, worldName: "frames" });
  await cdp.send("Runtime.evaluate", { contextId: executionContextId, awaitPromise: true, expression: "new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))" });
}
// The saved plan is on the screen and the load is held back; let() lets it answer.
async function reopened(page, backend, change) {
  await page.evaluate(() => globalThis.__matTest.store.refresh && globalThis.__matTest.store.refresh());
  change(backend.fake.tables.Stops);
  const handle = backend.handle;
  let go;
  const gate = new Promise((ok) => (go = ok));
  let asked = 0;
  backend.handle = async (body) => {
    if (body.action === "load") { asked += 1; await gate; }
    return handle(body);
  };
  await page.reload();
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the saved plan draws");
  await until(() => asked > 0, "the load has gone out");
  await page.waitForTimeout(250); // the opening's own scroll has been told of (real time)
  await page.clock.runFor(300);
  return async (seen) => {
    go();
    await until(() => page.evaluate(seen), "the new plan draws");
    await page.waitForTimeout(150);
    await page.clock.runFor(300);
  };
}
const drop = (rows, id) => { const r = rows.find((x) => x.id === id); assert.ok(r, "the Sheet has " + id); r.deleted_at = "2037-12-12T00:00:00.000Z"; };
const move = (rows, id, time) => { const r = rows.find((x) => x.id === id); assert.ok(r, "the Sheet has " + id); r.time = time; };
const GONE = (id) => "!document.querySelector('#rail .r[data-id=\"" + id + "\"]')";
// A later load: the Sheet changed while the app is open.
const later = async (page, backend, change) => {
  change(backend.fake.tables.Stops);
  await page.evaluate(() => globalThis.__matTest.store.refresh());
  await page.waitForTimeout(150);
  await page.clock.runFor(300);
};
const tab = async (page, name) => {
  await page.click('#nav button[data-tab="' + name + '"]');
  await page.clock.runFor(500);
  await page.waitForTimeout(100);
};
const setHidden = (page, hidden) => page.evaluate((h) => {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") });
  document.dispatchEvent(new Event("visibilitychange"));
}, hidden);
const same = (a, b, what) => assert.ok(a !== null && b !== null && Math.abs(a - b) <= 1.5, what + ": " + a + " and " + b);

module.exports = [
  {
    name: "after midnight on a long day the page opens on Back to the hotel, not on tomorrow's first stop: a later night, and the last day",
    viewport: { width: 390, height: 664 }, // Safari with its bars: Next does not fit under the slip
    async run({ page, newPhone }) {
      for (const [p, now, date] of [[page, "2037-12-12T00:20", "2037-12-12"], [await newPhone(), "2037-12-20T00:20", "2037-12-20"]]) {
        await phone(p, at(now));
        const g = await look(p);
        assert.deepEqual([g.date, g.slip, g.top], [date, "Back to the hotel", 0], JSON.stringify(g));
        assert.ok(g.slipTop >= 0 && g.slipTop < 60, "whole, right under the head: " + g.slipTop);
        // The day is long: Next is not on this screen, which is what took the page away from the slip.
        assert.ok(g.nextFoot < 0, "Next runs past the foot: " + JSON.stringify(g));
      }
    },
  },
  {
    name: "open at 23:50: midnight comes on the clock's tick and nothing being read moves; put away at 23:50 and back at 00:25, the page is on Back to the hotel",
    viewport: { width: 390, height: 664 },
    async run({ page, newPhone }) {
      const be = await phone(page, at("2037-12-12T23:50"));
      const none = await look(page);
      assert.deepEqual([none.date, none.slip, none.next], ["2037-12-12", null, null]);
      await drag(page, -300);
      const was = await look(page);
      await advance(page, be, 10 * 60000 + 20000);
      await page.clock.runFor(16000);
      await until(async () => (await look(page)).slip === "Tonight" || (await look(page)).slip === "Back to the hotel", "the slip has come");
      const now = await look(page);
      assert.equal(now.first, was.first);
      same(now.at[was.first], was.at[was.first], "the row being read, over midnight");
      const two = await newPhone();
      const be2 = await phone(two, at("2037-12-12T23:50"));
      await drag(two, -300);
      await setHidden(two, true);
      await advance(two, be2, 35 * 60000);
      await setHidden(two, false);
      await two.clock.runFor(500);
      await until(async () => (await look(two)).date === "2037-12-13", "the new day comes up");
      const g = await look(two);
      assert.deepEqual([g.slip, g.top], ["Back to the hotel", 0], JSON.stringify(g));
    },
  },
  {
    name: "the plan changed in the Sheet while the app was shut (a stop gone, another moved): untouched, the page is placed again and stands as a fresh opening would",
    viewport: PHONE,
    async run({ page, newPhone }) {
      const now = at("2037-12-12T15:30");
      const be = await phone(page, now);
      assert.equal((await look(page)).next, ID(7));
      const land = await reopened(page, be, (rows) => { drop(rows, ID(3)); drop(rows, ID(5)); move(rows, ID(9), "21:15"); });
      assert.ok((await look(page)).top > 0, "the saved plan is placed on Next");
      await land(GONE(ID(3)));
      const g = await look(page);
      const fresh = await newPhone();
      await phone(fresh, now, { backend: be });
      const want = await look(fresh);
      assert.equal(g.next, ID(7));
      assert.ok(g.nextTop >= 0, "Next is below the head: " + JSON.stringify(g));
      same(g.nextTop, want.nextTop, "as a fresh opening");
      // Nothing moves on the clock's tick, nor on a later load.
      await advance(page, be, 61000);
      await page.clock.runFor(16000);
      same((await look(page)).nextTop, g.nextTop, "a minute later");
    },
  },
  {
    name: "the same with the page already scrolled by hand: the first row being read stays where it was; and one that becomes Next is not left half under the head",
    viewport: PHONE,
    async run({ page, newPhone }) {
      const now = at("2037-12-12T15:30");
      const be = await phone(page, now);
      const land = await reopened(page, be, (rows) => { drop(rows, ID(3)); move(rows, ID(4), "12:15"); });
      await drag(page, -240);
      const was = await look(page);
      assert.ok(was.first > ID(3) && was.first < ID(7), "a row gone by is being read: " + JSON.stringify(was));
      await land(GONE(ID(3)));
      const g = await look(page);
      assert.equal(g.first, was.first);
      same(g.at[was.first], was.at[was.first], "the row being read");
      assert.ok(g.top < was.top - 50, "the page above it is shorter: " + was.top + " to " + g.top);

      const two = await newPhone();
      const be2 = await phone(two, now);
      const land2 = await reopened(two, be2, (rows) => { drop(rows, ID(3)); drop(rows, ID(7)); });
      // The row after Next is read, its first lines gone under the head.
      const from = await look(two);
      await drag(two, Math.round(from.at[ID(8)] + 60));
      const cut = await look(two);
      assert.ok(cut.first === ID(8) && cut.at[ID(8)] < -20, "half under the head: " + JSON.stringify(cut));
      await land2(GONE(ID(7)));
      const h = await look(two);
      assert.equal(h.next, ID(8));
      assert.ok(h.nextTop >= 0 && h.nextFoot >= 0, "brought down whole: " + JSON.stringify(h));
      assert.ok(h.top > 200, "and the page is not sent back to its top: " + h.top);
    },
  },
  {
    name: "a later load brings a stop above the first row: a page at its top stays there, on Back to the hotel at 00:20 and by day",
    viewport: { width: 390, height: 664 },
    async run({ page, newPhone }) {
      const night = at("2037-12-12T00:20");
      const be = await phone(page, night);
      await later(page, be, () => {});
      await later(page, be, (rows) => move(rows, ID(5), "00:05"));
      const g = await look(page);
      assert.equal(g.first, ID(5), "the stop is above the first row");
      assert.deepEqual([g.slip, g.top], ["Back to the hotel", 0], JSON.stringify(g));

      const two = await newPhone();
      const be2 = await phone(two, at("2037-12-12T15:30"));
      await later(two, be2, () => {});
      await drag(two, -(await look(two)).top);
      // What a finger's slop left of it (up to 20 px).
      await two.evaluate(() => { document.getElementById("vDays").scrollTop = 0; });
      await two.waitForTimeout(100);
      await two.clock.runFor(300);
      assert.equal((await look(two)).top, 0, "the reader is at the top");
      await later(two, be2, (rows) => move(rows, ID(9), "00:05"));
      const h = await look(two);
      assert.deepEqual([h.first, h.top], [ID(9), 0], JSON.stringify(h));
    },
  },
  {
    // Four cases since the v24 gate (2026-12-31): five phones in one took over 30 s on a slow machine.
    name: "the changed plan lands while Tickets is up: back on Days the page stands as a fresh opening would",
    viewport: PHONE,
    async run({ page, newPhone }) {
      const now = at("2037-12-12T15:30");
      const be = await phone(page, now);
      const land = await reopened(page, be, (rows) => { drop(rows, ID(3)); drop(rows, ID(5)); });
      await tab(page, "tickets");
      await land(GONE(ID(3)));
      await tab(page, "days");
      const g = await look(page);
      const fresh = await newPhone();
      await phone(fresh, now, { backend: be });
      const want = await look(fresh);
      assert.equal(g.next, ID(7));
      assert.ok(g.nextTop >= 0, "Next is below the head: " + JSON.stringify(g));
      same(g.nextTop, want.nextTop, "as a fresh opening");
    },
  },
  {
    name: "the changed plan lands while Tickets is up: moved before leaving, the reader's row stays",
    viewport: PHONE,
    async run({ page }) {
      const now = at("2037-12-12T15:30");
      const be2 = await phone(page, now);
      const land2 = await reopened(page, be2, (rows) => drop(rows, ID(3)));
      await drag(page, -240);
      const was = await look(page);
      await tab(page, "tickets");
      await land2(GONE(ID(3)));
      await tab(page, "days");
      const h = await look(page);
      assert.ok(was.first > ID(3) && was.first < ID(7) && h.first === was.first, "the same row: " + JSON.stringify([was, h]));
      same(h.at[h.first], was.at[was.first], "the row being read");
    },
  },
  {
    name: "the changed plan lands while Tickets is up: moved so that the row after Next is cut by the head, and that one Next now, it is brought down whole",
    viewport: PHONE,
    async run({ page }) {
      const now = at("2037-12-12T15:30");
      const be3 = await phone(page, now);
      const land3 = await reopened(page, be3, (rows) => { drop(rows, ID(3)); drop(rows, ID(7)); });
      await drag(page, Math.round((await look(page)).at[ID(8)] + 60));
      assert.ok((await look(page)).at[ID(8)] < -20, "half under the head");
      await tab(page, "tickets");
      await land3(GONE(ID(7)));
      await tab(page, "days");
      const k = await look(page);
      assert.ok(k.next === ID(8) && k.nextTop >= 0 && k.nextFoot >= 0 && k.top > 200, "Next brought down whole, no more: " + JSON.stringify(k));
    },
  },
  {
    name: "the changed plan lands while Tickets is up: at 00:20, on the slip",
    viewport: PHONE,
    async run({ page }) {
      const be4 = await phone(page, at("2037-12-12T00:20"));
      const land4 = await reopened(page, be4, (rows) => { drop(rows, ID(3)); move(rows, ID(5), "00:05"); });
      await tab(page, "tickets");
      await land4(GONE(ID(3)));
      await later(page, be4, (rows) => move(rows, ID(6), "00:06"));
      await tab(page, "days");
      const n = await look(page);
      assert.deepEqual([n.slip, n.top, n.first], ["Back to the hotel", 0, ID(5)], JSON.stringify(n));
    },
  },
  {
    name: "in the evening what is still to come goes before the arrival slip; with nothing left today the page rests on Tonight, the slip or the line at the day's foot, on an opening and after Open today's page",
    viewport: PHONE,
    async run({ page, newPhone }) {
      // The first evening of a stay, one stop to come: Next, whole.
      const s = seed();
      s.stops.push({ ...s.stops.find((x) => x.id === "longstop1303"), id: "longstop1304", time: "19:30" });
      const now = at("2037-12-13T19:00");
      await phone(page, now, { backend: makeBackend(s, { now }) });
      const g = await look(page);
      assert.deepEqual([g.slip, g.next], ["Tonight", "longstop1304"]);
      assert.ok(g.nextTop >= 0 && g.nextFoot >= 0, "Next is whole on the screen: " + JSON.stringify(g));
      // The same evening, all over: the slip.
      const two = await newPhone();
      await phone(two, at("2037-12-13T23:50"));
      const h = await look(two);
      assert.deepEqual([h.slip, h.next, h.top], ["Tonight", null, 0], JSON.stringify(h));
      // A later evening, all over: no slip, the Tonight line at the day's foot, whole.
      const check = (k) => {
        assert.deepEqual([k.slip, k.next, k.date], [null, null, "2037-12-12"]);
        assert.ok(k.tonight && k.tonight.top >= 0 && k.tonight.foot >= 0, "Tonight is whole on the screen: " + JSON.stringify(k));
      };
      const three = await newPhone();
      await phone(three, at("2037-12-12T23:50"));
      check(await look(three));
      const four = await newPhone();
      await phone(four, at("2037-12-12T23:50"), { storage: { "chi.punch": "" } });
      await four.clock.runFor(1);
      await until(() => four.evaluate(() => !!document.getElementById("edGo")), "the edition comes");
      await four.click("#edGo");
      await four.clock.runFor(400);
      check(await look(four));
    },
  },
  {
    name: "the changed plan lands under a resting finger: Next is brought down whole once it lifts; or with another day in view: back on today, as a fresh opening would, and for a reader who had scrolled only Next brought down whole",
    viewport: PHONE,
    async run({ page, newPhone }) {
      const now = at("2037-12-12T15:30");
      const change = (rows) => { drop(rows, ID(3)); drop(rows, ID(5)); };
      const be = await phone(page, now);
      const land = await reopened(page, be, change);
      const real = chrome(page) ? await page.context().newCDPSession(page) : null;
      if (real) await real.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 200, y: 600 }] });
      else await page.evaluate(() => document.getElementById("vDays").dispatchEvent(new Event("touchstart", { bubbles: true })));
      await land(GONE(ID(3)));
      const held = await look(page);
      assert.ok(held.nextTop < 0, "nothing moves under the finger: " + JSON.stringify(held));
      if (real) await real.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      else await page.evaluate(() => document.getElementById("vDays").dispatchEvent(new Event("touchend", { bubbles: true })));
      await page.clock.runFor(1500);
      const g = await look(page);
      assert.ok(g.next === ID(7) && g.nextTop >= 0 && g.nextFoot >= 0, "Next is whole: " + JSON.stringify(g));

      // Another day in view as it lands; back by its date.
      const onto = async (p, date) => {
        await p.evaluate((d) => [...document.querySelectorAll("#rail .pg")].forEach((x, i) => { if (x.dataset.date === d) document.querySelectorAll("#pager .sq")[i].click(); }), date);
        // The glides run in real time and the page's clock stands still: they end before it is moved on.
        let last = null, same = 0;
        await until(async () => {
          const g = await look(p);
          const rests = await p.evaluate(() => "rest" in document.getElementById("rail").dataset);
          same = g.date === date && rests && g.top === last ? same + 1 : 0;
          last = g.top;
          await p.waitForTimeout(80);
          return same >= 4;
        }, "at rest on the page of " + date);
        await p.clock.runFor(1000);
      };
      const two = await newPhone();
      const be2 = await phone(two, now);
      const land2 = await reopened(two, be2, change);
      await onto(two, "2037-12-13");
      await land2(GONE(ID(3)));
      await onto(two, "2037-12-12");
      const fresh = await newPhone();
      await phone(fresh, now, { backend: be2 });
      const want = await look(fresh);
      const h = await look(two);
      assert.ok(h.next === ID(7) && h.nextTop >= 0, "Next is below the head: " + JSON.stringify(h));
      same(h.nextTop, want.nextTop, "as a fresh opening");

      const three = await newPhone();
      const be3 = await phone(three, now);
      const land3 = await reopened(three, be3, (rows) => { drop(rows, ID(3)); drop(rows, ID(7)); });
      await drag(three, -240);
      const was = await look(three);
      await onto(three, "2037-12-13");
      await land3(GONE(ID(7)));
      await onto(three, "2037-12-12");
      const k = await look(three);
      assert.ok(k.next === ID(8) && k.nextTop >= 0, "Next is not cut: " + JSON.stringify([was, k]));
    },
  },
  {
    name: "a finger on the page while the new plan lands: the page is not scrolled under it",
    viewport: PHONE,
    async run({ page }) {
      const be = await phone(page, at("2037-12-12T15:30"));
      const land = await reopened(page, be, (rows) => drop(rows, ID(9)));
      const real = chrome(page) ? await page.context().newCDPSession(page) : null;
      if (real) {
        await real.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 200, y: 600 }] });
        for (let y = 590; y >= 480; y -= 10) await real.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 200, y }] });
        await frames(real); // the scroll the moves made has reached the page
      } else await page.evaluate(() => { const v = document.getElementById("vDays"); v.dispatchEvent(new Event("touchstart", { bubbles: true })); v.scrollTop += 100; });
      const was = await look(page);
      await page.evaluate(() => {
        const v = document.getElementById("vDays"), d = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop");
        globalThis.__sets = 0;
        Object.defineProperty(v, "scrollTop", { configurable: true, get() { return d.get.call(this); }, set(x) { globalThis.__sets += 1; d.set.call(this, x); } });
      });
      await land(GONE(ID(9)));
      assert.equal(await page.evaluate(() => globalThis.__sets), 0, "nothing scrolls the page");
      same((await look(page)).at[was.first], was.at[was.first], "the row under the finger");
      if (real) await real.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    },
  },
  {
    name: "Open today's page: before the day's first stop, the top; late in the day, on Next as any opening; on the first evening of a stay, on the slip",
    viewport: PHONE,
    async run({ page, newPhone }) {
      const edition = async (p, now) => {
        const be = await phone(p, at(now), { storage: { "chi.punch": "" } });
        await p.clock.runFor(1);
        await until(() => p.evaluate(() => !!document.getElementById("edGo")), "the edition comes");
        await p.click("#edGo");
        await p.clock.runFor(400);
        await until(() => p.evaluate(() => !document.getElementById("edition")), "the edition lifts away");
        return be;
      };
      const be = await edition(page, "2037-12-12T15:30");
      const g = await look(page);
      assert.equal(g.next, ID(7));
      assert.ok(g.top > 0 && g.nextTop >= 0 && g.nextFoot >= 0, "Next is whole on the screen: " + JSON.stringify(g));
      await page.reload();
      await ready(page);
      await page.clock.runFor(1);
      same(g.nextTop, (await look(page)).nextTop, "as any opening that day");
      // The first load after it leaves it there.
      await page.evaluate(() => globalThis.__matTest.store.checkRev().catch(() => {}));
      same(g.nextTop, (await look(page)).nextTop, "after a check");
      assert.ok(be);

      const early = await newPhone();
      const s = seed();
      s.stops = s.stops.filter((x) => x.id !== ID(1));
      await phone(early, at("2037-12-12T08:30"), { backend: makeBackend(s, { now: at("2037-12-12T08:30") }), storage: { "chi.punch": "" } });
      await early.clock.runFor(1);
      await until(() => early.evaluate(() => !!document.getElementById("edGo")), "the edition comes");
      await early.click("#edGo");
      await early.clock.runFor(400);
      const e = await look(early);
      assert.deepEqual([e.top, e.next], [0, ID(2)], "nothing is over: the top");

      const eve = await newPhone();
      await edition(eve, "2037-12-13T20:00");
      const n = await look(eve);
      assert.deepEqual([n.slip, n.top], ["Tonight", 0], JSON.stringify(n));
    },
  },
];
