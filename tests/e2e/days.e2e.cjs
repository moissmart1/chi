// Days: a rail of eleven day tickets, the day counter and the squares.
// The plan is tests/fixtures/plan.json over the seed; the clock is 13:20 on
// Dec 12 in Chicago, Day 3.

const assert = require("node:assert/strict");
const { WITH_PLAN, NOON12, makeBackend, open, advance, until, atRest, text, expectText, railOn } = require("./helpers.cjs");

async function ready(page, opts = {}) {
  const backend = await open(page, { seed: WITH_PLAN, tab: "days", ...opts });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg").length === 11), "the tickets draw");
  return backend;
}

const tk = (date) => '#rail .pg[data-date="' + date + '"]';

// The date of the ticket the rail is showing (its middle nearest the rail's),
// once it sits squarely in view: within 2 px, as Days itself takes it (offDay, js/views/days.js).
function inView(page) {
  return page.evaluate(() => {
    const rail = document.getElementById("rail").getBoundingClientRect();
    const mid = rail.left + rail.width / 2;
    let best = null;
    for (const pg of document.querySelectorAll("#rail .pg")) {
      const r = pg.getBoundingClientRect();
      const off = Math.abs(r.left + r.width / 2 - mid);
      if (!best || off < best.off) best = { date: pg.dataset.date, off, left: r.left };
    }
    return best && best.off <= 2 && best.left >= rail.left - 2 && best.left < rail.right ? best.date : null;
  });
}

// The stop names, without the Next tag the next stop carries.
const rowTitles = (page, date) => page.evaluate((sel) => [...document.querySelectorAll(sel + " .r[data-id] .r-n")].map((n) => n.lastChild.textContent), tk(date));
const rowText = (page, id) => text(page, '.r[data-id="' + id + '"]');

// Changing day keeps the reader's place (the owner, 2026-11-28): two long days,
// Dec 12 (Day 3, today) with ten stops and Dec 13 (Day 4) with nine, both
// taller than the screen, Dec 12 the taller.
const hhmm = (min) => String(Math.floor(min / 60)).padStart(2, "0") + ":" + String(min % 60).padStart(2, "0");
const stopsOn = (date, n, tag, every = 60) => Array.from({ length: n }, (_, i) => ({
  id: tag + "stop" + String(i + 1).padStart(5, "0"),
  date,
  time: hhmm(6 * 60 + 15 + i * every),
  title: "Stop " + (i + 1),
  detail: "A line of detail for stop " + (i + 1),
  gettingThere: "Take the Yamanote line two stops, then walk five minutes.",
  travelMin: 10,
}));
// A long day, a short one, a long one: Dec 12 (fifteen stops), Dec 13 (seven), Dec 14 (fifteen).
const LONG_SHORT_LONG = { ...WITH_PLAN, stops: [...WITH_PLAN.stops.filter((s) => !["2037-12-12", "2037-12-13", "2037-12-14"].includes(s.date)), ...stopsOn("2037-12-12", 15, "ten"), ...stopsOn("2037-12-13", 7, "two"), ...stopsOn("2037-12-14", 16, "tnx")] };
// Today, then two longer days: Dec 12 (ten stops), Dec 14 and Dec 15 (twenty each).
const THEN_LONGER = { ...WITH_PLAN, stops: [...WITH_PLAN.stops.filter((s) => !["2037-12-12", "2037-12-14", "2037-12-15"].includes(s.date)), ...stopsOn("2037-12-12", 10, "ten"), ...stopsOn("2037-12-14", 20, "twa", 40), ...stopsOn("2037-12-15", 20, "twb", 40)] };
const TWO_LONG = { ...WITH_PLAN, stops: [...WITH_PLAN.stops.filter((s) => s.date !== "2037-12-12" && s.date !== "2037-12-13"), ...stopsOn("2037-12-12", 10, "ten"), ...stopsOn("2037-12-13", 9, "nine")] };
// How far the Days view is scrolled, and how far a day's page ends above the
// view's bottom edge (the same for every day scrolled as far as it goes).
const place = (page, date) => page.evaluate((sel) => {
  const v = document.getElementById("vDays");
  const pg = document.querySelector(sel);
  return { top: v.scrollTop, gap: Math.round(v.getBoundingClientRect().bottom - pg.getBoundingClientRect().bottom) };
}, tk(date));
// The rail's scrollend held back from Days from now on (a glide that has
// arrived but not yet told of its rest), and every rail.scrollTo counted.
const holdRest = (page) => page.evaluate(() => {
  const rail = document.getElementById("rail");
  Object.assign(globalThis, { __holding: true, __held: 0, __scrolls: 0 });
  window.addEventListener("scrollend", (ev) => {
    if (!globalThis.__holding || ev.target !== rail) return;
    ev.stopPropagation();
    globalThis.__held++;
  }, true);
  const scroll = rail.scrollTo.bind(rail);
  rail.scrollTo = (...a) => {
    globalThis.__scrolls++;
    return scroll(...a);
  };
});
// A second tap (repeat) on the day being glided to, landing after the glide
// reached it but before its scrollend (#123 review, 2026-11-29). The held
// rest is then sent only if the repeat left the glide alone: a scroll issued
// again to where the rail already stands sends no scrollend at all in
// Chromium. Returns how many scrolls the repeat issued.
async function lateRepeat(page, date, repeat) {
  await until(async () => (await inView(page)) === date && (await page.evaluate(() => globalThis.__held > 0)), "the glide reaches " + date);
  const before = await page.evaluate(() => globalThis.__scrolls);
  await repeat();
  return page.evaluate((before) => {
    globalThis.__holding = false;
    const issued = globalThis.__scrolls - before;
    if (!issued) document.getElementById("rail").dispatchEvent(new Event("scrollend"));
    return issued;
  }, before);
}
// The rail moved to a day by a plain scroll (not a jump): the counter follows.
// Not pulled back to the earlier day afterwards: read once the rail's own rest (its
// scrollend, which Days acts on first) has come and the rail stands still, not after a time.
async function railFollows(page, i) {
  await page.evaluate((i) => {
    const rail = document.getElementById("rail");
    const pg = rail.firstElementChild;
    globalThis.__followRest = false;
    rail.addEventListener("scrollend", () => (globalThis.__followRest = true), { once: true });
    rail.scrollTo({ left: i * (pg.offsetWidth + (parseFloat(getComputedStyle(rail).columnGap) || 0)), behavior: "auto" });
  }, i);
  await expectText(page, "#dayCount", new RegExp("^Day " + (i + 1) + " of 11"));
  await until(() => page.evaluate(() => globalThis.__followRest), "the rail's rest after the scroll");
  await railStill(page);
  await expectText(page, "#dayCount", new RegExp("^Day " + (i + 1) + " of 11"));
}
const toBottom = (page) => page.evaluate(() => { const v = document.getElementById("vDays"); v.scrollTop = v.scrollHeight; });
// From now on, the highest the view goes (the least scrollTop).
const watchTop = (page) => page.evaluate(() => {
  const v = document.getElementById("vDays");
  globalThis.__least = v.scrollTop;
  v.addEventListener("scroll", () => (globalThis.__least = Math.min(globalThis.__least, v.scrollTop)));
});
// A tap on a square where the view is (Playwright's own click would first
// scroll the view up to the squares).
const tapSquare = (page, i) => page.$eval('#pager .sq[data-i="' + i + '"]', (b) => b.click());
// Playwright's mobile WebKit has no way to make a native touch scroll: the
// swipe here is Chrome's own (CDP Input.synthesizeScrollGesture), and mobile
// WebKit refuses mouse.wheel too. The cases that swipe run in Chrome only.
// Where a swipe starts: 40 px into the rail, below the head (version 13: the head stays on screen as the page
// scrolls, and a finger on it moves no day).
const swipeY = (page, rail) => page.evaluate((top) => {
  const bar = document.querySelector("#vDays > .bar");
  return Math.max(top, 0, bar ? bar.getBoundingClientRect().bottom : 0) + 40;
}, rail.y);
const NO_TOUCH_SWIPE = "Playwright's mobile WebKit cannot make a native touch swipe (CDP is Chrome's; mouse.wheel is refused in mobile WebKit)";
// A touch swipe of six tenths of the rail, the finger held still before it
// lifts (as in "swiping moves one day"): "next" or "back" one day, at rest.
async function swipe(page, way) {
  const rail = await page.locator("#rail").boundingBox();
  const y = await swipeY(page, rail);
  await page.evaluate(() => {
    globalThis.__railRest = false;
    document.getElementById("rail").addEventListener("scrollend", () => (globalThis.__railRest = true), { once: true });
  });
  const touch = await page.context().newCDPSession(page);
  const next = way === "next";
  await touch.send("Input.synthesizeScrollGesture", { x: rail.x + rail.width * (next ? 0.8 : 0.2), y, xDistance: rail.width * (next ? -0.6 : 0.6), yDistance: 0, gestureSourceType: "touch", preventFling: true });
  await until(() => page.evaluate(() => globalThis.__railRest), "the rail comes to rest");
  await touch.detach();
}
// What the rail did, for a failure's message: its place, the day in view and
// its scroll and scrollend events from here on (times are the document timeline's,
// in ms; the page's clock is held). GitHub, 2026-12-22: a swipe once left the
// rail on its day and passed on the second try, and nothing said why.
const watchRail = (page) => page.evaluate(() => {
  const rail = document.getElementById("rail");
  const at = () => Math.round(rail.scrollLeft) + " (" + document.getElementById("dayCount").textContent.trim() + ")";
  const seen = ["start " + at()];
  for (const kind of ["scroll", "scrollend"]) rail.addEventListener(kind, () => seen.push(Math.round(document.timeline.currentTime) + " " + kind + " " + at()), { passive: true });
  globalThis.__railSaw = () => [...seen, "now " + at()].join("; ");
});
// The view has stopped moving up and down.
const settled = (page) => until(async () => {
  const a = await page.evaluate(() => document.getElementById("vDays").scrollTop);
  await page.waitForTimeout(120);
  return a === (await page.evaluate(() => document.getElementById("vDays").scrollTop));
}, "the view stops moving");
// How far down the view goes on a day, as Days reckons it: that day's end as
// far from the bottom edge as the tallest day's.
const endOf = (page, date) => page.evaluate((sel) => {
  const v = document.getElementById("vDays");
  const rail = document.getElementById("rail");
  const pg = document.querySelector(sel);
  const under = Math.max(0, rail.getBoundingClientRect().bottom - parseFloat(getComputedStyle(rail).paddingBottom) - pg.getBoundingClientRect().bottom);
  return Math.max(0, v.scrollHeight - v.clientHeight - under);
}, tk(date));
// A glide of the rail one day on (way 1) or back (-1) that stops part way,
// past half way and short of the day, as an iPhone's can when a quick swipe
// catches the last one's glide (the owner's recording, 2026-11-28). The stand-in: a
// place written to the rail mid-glide stops the glide there (in Safari that
// alone leaves it between two days, unsnapped and with no scrollend); here
// the rail's snapping is also turned off for the rest of the case, so Chrome
// cannot snap it either and only Days can put it back on a day.
// The glide is stopped on its first frame and put three quarters of the way:
// waiting for a frame that lands past half way and short of the day lost the
// race on a busy runner, whose frames came too far apart (CI run 47605904996:
// the first one past half way was already at 0.99).
// Returns how far it got, in days.
const stopPartWay = (page, way) => page.evaluate((way) => new Promise((done) => {
  const rail = document.getElementById("rail");
  const s = rail.firstElementChild.offsetWidth + (parseFloat(getComputedStyle(rail).columnGap) || 0);
  const from = rail.scrollLeft;
  const on = () => {
    rail.removeEventListener("scroll", on);
    rail.style.scrollSnapType = "none";
    rail.scrollLeft = from + way * 0.75 * s;
    done((rail.scrollLeft - from) / s);
  };
  rail.addEventListener("scroll", on);
  rail.scrollTo({ left: from + way * s, behavior: "smooth" });
}), way);
// Where the rail stands, in days from the first (for a failure's message).
const railAt = (page) => page.evaluate(() => {
  const rail = document.getElementById("rail");
  const s = rail.firstElementChild.offsetWidth + (parseFloat(getComputedStyle(rail).columnGap) || 0);
  return { day: Math.round((rail.scrollLeft / s) * 1000) / 1000, count: document.getElementById("dayCount").textContent };
});
// The rail has not moved for 150 ms of real time (a glide under way has finished).
const railStill = (page) => until(async () => {
  const a = await page.evaluate(() => document.getElementById("rail").scrollLeft);
  await page.waitForTimeout(150);
  return a === (await page.evaluate(() => document.getElementById("rail").scrollLeft));
}, "the rail stands still");
// The rail comes to rest squarely on `date`, and Days has had its rest there. The page's clock is moved on
// only once the rail has stood still in real time, so a rest Days times by stillness (150 ms) can come, as
// on a phone, but never fires mid-glide; and it is moved on at least once, even when the rail is already on
// the day: a glide that got there with no scrollend has its rest only then (v12 gate, WebKit, 2026-12-22:
// the rail on Dec 13 and the view never moved from the long day's end).
// Days says so itself (rail.dataset.rest, js/views/days.js atRest): after putting the rail there at once it looks
// again before resting, and the place is kept only at that rest (rail fix C, gate, WebKit, 2026-12-22: the rail
// in view, the view still at the long day's end).
const restsOn = (page, date) => until(async () => {
  await railStill(page);
  await page.clock.runFor(200);
  if ((await inView(page)) !== date) return false;
  return page.evaluate((date) => {
    const rail = document.getElementById("rail");
    const pg = rail.dataset.rest == null ? null : rail.querySelectorAll(".pg")[Number(rail.dataset.rest)];
    return !!pg && pg.dataset.date === date;
  }, date);
}, date + " is squarely in view, and Days rests there").catch(async (e) => {
  throw new Error(e.message + ": " + JSON.stringify(await railAt(page)));
});
// After a move through the days: the rail on that day and the view come to
// rest where they should. The view's glide starts with a frame of its own,
// which a slow machine draws well after the rail's scrollend (CI 2026-11-28:
// read at the old place before it began), so the place is waited for, then
// the view must be still.
async function landsOn(page, date, ok, what) {
  await until(async () => (await inView(page)) === date, date + " is in view");
  let last;
  await until(async () => ok((last = await place(page, date))), what).catch(() => {
    throw new Error(what + ": " + JSON.stringify(last));
  });
  await settled(page);
  return place(page, date);
}

// What Days asks of the view from now on: __moves lists the behavior of each vDays.scrollTo. The first `drop`
// of them never move it and end where they began, one scroll and a scrollend, as WebKit ends a glide it drops
// (trace, 2026-12-22). `by`: an event the reader makes on the page just before that end. `hold`: that end comes
// only when the case calls __tell(). `noEnd`: the view never sends a scrollend (older Safari).
const watchMoves = (page, { drop = 0, by = "", hold = false, noEnd = false } = {}) => page.evaluate(({ drop, by, hold, noEnd }) => {
  const v = document.getElementById("vDays");
  const real = v.scrollTo.bind(v);
  globalThis.__moves = [];
  if (noEnd) window.addEventListener("scrollend", (ev) => ev.target === v && ev.stopPropagation(), true);
  v.scrollTo = (to) => {
    globalThis.__moves.push(to.behavior);
    if (globalThis.__moves.length > drop) return real(to);
    const tell = () => {
      const on = document.querySelector("#rail .pg .tk");
      if (by === "touch") for (const e of ["touchstart", "touchend"]) on.dispatchEvent(new Event(e, { bubbles: true }));
      if (by === "wheel") on.dispatchEvent(new WheelEvent("wheel", { bubbles: true, deltaY: 40 }));
      for (const e of noEnd ? ["scroll"] : ["scroll", "scrollend"]) v.dispatchEvent(new Event(e));
    };
    if (hold) globalThis.__tell = tell;
    else Promise.resolve().then(tell);
  };
}, { drop, by, hold, noEnd });
const moves = (page) => page.evaluate(() => globalThis.__moves);
// The reader part of the way down the long Dec 12, further than the short Dec 13 goes.
const PLACE = 700;
async function partWayDown(page, y = PLACE) {
  await ready(page, { seed: LONG_SHORT_LONG });
  await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
  await page.$eval("#vDays", (v, y) => { v.scrollTop = y; }, y);
  await settled(page);
}
// The rail moved a day on by itself, as a swipe leaves it (both engines; a swipe is Chrome's only).
const railTo = (page, i) => page.evaluate((i) => {
  const rail = document.getElementById("rail");
  rail.scrollTo({ left: i * (rail.firstElementChild.offsetWidth + (parseFloat(getComputedStyle(rail).columnGap) || 0)), behavior: "auto" });
}, i);
const at = (y) => (p) => Math.abs(p.top - y) <= 1;
// The right arrow with the focus in Days' head, so the key is Days' and focusing moves nothing.
async function pressRight(page) {
  await page.$eval("#allDaysKey", (b) => b.focus({ preventScroll: true }));
  await page.keyboard.press("ArrowRight");
}
// From the long Dec 12 onto the short Dec 13, by `go`: Days puts the view at that day's end, and both are at rest.
async function throughShort(page, go) {
  await go(page, 3);
  await restsOn(page, "2037-12-13");
  const end = await endOf(page, "2037-12-13");
  assert.ok(end > 200 && end < PLACE - 100, "Dec 13 ends well above " + PLACE + ": " + end);
  await landsOn(page, "2037-12-13", at(end), "at the short day's end (" + end + ")");
}

module.exports = [
  {
    name: "eleven tickets, opening on today",
    async run({ page }) {
      await ready(page);
      assert.equal(await page.evaluate(() => document.querySelectorAll("#rail .pg").length), 11);
      await expectText(page, "#dayCount", /^Day 3 of 11/);
      const cur = await page.evaluate(() => [...document.querySelectorAll("#pager .sq")].map((b) => b.classList.contains("is-cur")));
      assert.equal(cur.length, 11);
      assert.deepEqual(cur.map((c, i) => (c ? i : -1)).filter((i) => i >= 0), [2]);
      await until(async () => (await inView(page)) === "2037-12-12", "the Dec 12 ticket is in view");
    },
  },
  {
    // Version 16: over a day's stops there is the running head alone, the date and the owner's word for the day
    // (Days.main); the page's own heading says the same to a screen reader. No kicker, number, route or sentence.
    name: "the day's heading: its date alone, never its place, its route or its title; for a reader the page's own heading says the same",
    async run({ page }) {
      await ready(page);
      await expectText(page, "#vDays .dh-d", "Today · Sat Dec 12");
      await expectText(page, "#vDays .dh-t", "");
      for (const [date, words] of [["2037-12-12", "Sat Dec 12"], ["2037-12-11", "Fri Dec 11"], ["2037-12-13", "Sun Dec 13"], ["2037-12-14", "Mon Dec 14"]]) await expectText(page, tk(date) + " h2.tk-day", words);
      for (const gone of ["tk-band", "tk-kick", "num", "tk-route", "tk-title", "tk-facts", "dl", "tk-date", "tk-foot", "tk-vd"]) assert.equal(await page.evaluate((c) => document.querySelectorAll("#vDays ." + c).length, gone), 0, gone);
      assert.equal(await page.evaluate(() => document.querySelectorAll("#vDays > .bar .plate, #vDays > .bar .bar-stamp").length), 0, "no name and no Placemat key over the stops");
    },
  },
  {
    name: "a sparse day still prints",
    async run({ page }) {
      await ready(page);
      for (const t of [tk("2037-12-13"), tk("2037-12-14")]) {
        const all = await text(page, t);
        assert.equal(/undefined|null|NaN/.test(all), false, t + ": " + all);
        await expectText(page, t + " .r-none", "Nothing planned yet.");
      }
    },
  },
  {
    name: "stops in order, the untimed one last",
    async run({ page }) {
      await ready(page);
      assert.deepEqual(await rowTitles(page, "2037-12-12"), ["Meiji Shrine", "Lunch in Harajuku", "Shibuya Sky", "Dinner", "Buy gloves"]);
      await expectText(page, '.r[data-id="planstop1203"] .r-t', "14:00");
      // On today's ticket the next stop's leave-by line comes first.
      await expectText(page, '.r[data-id="planstop1203"] .r-s', /^(Leave by 13:30, in 10 min\. )?Booked for 14:00$/);
      await expectText(page, '.r[data-id="planstop1205"] .r-t', "—");
      assert.equal(/undefined/.test(await rowText(page, "planstop1205")), false);
    },
  },
  {
    name: "an interrupted square jump still settles on the requested day",
    async run({ page }) {
      await ready(page);
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await page.evaluate(() => {
        const rail = document.getElementById("rail");
        const scroll = rail.scrollTo.bind(rail);
        // Model the browser ending the first glide while still on the previous day.
        rail.scrollTo = () => {
          rail.scrollTo = scroll;
          queueMicrotask(() => {
            rail.dispatchEvent(new Event("scroll"));
            rail.dispatchEvent(new Event("scrollend"));
          });
        };
        document.querySelector("#pager .sq:nth-child(6)").click();
      });
      await until(async () => (await inView(page)) === "2037-12-15", "the chosen day comes into view");
      await expectText(page, "#dayCount", /^Day 6 of 11/);
    },
  },
  {
    name: "a double-click on a square keeps the counter on the chosen day for the whole glide (#114)",
    async run({ page }) {
      await ready(page);
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await page.evaluate(() => {
        const rail = document.getElementById("rail");
        globalThis.__counts = [];
        rail.addEventListener("scroll", () => globalThis.__counts.push(document.querySelector("#dayCount span").textContent));
      });
      // The second click is sent from the first scroll event past a tenth of the way, never after a fixed time: a slow runner draws the glide's frames late.
      const second = await page.evaluate(() => new Promise((done) => {
        const rail = document.getElementById("rail");
        const far = 5 * (rail.firstElementChild.offsetWidth + (parseFloat(getComputedStyle(rail).columnGap) || 0));
        const on = () => {
          if (rail.scrollLeft < far * 0.1) return;
          rail.removeEventListener("scroll", on);
          const at = rail.scrollLeft;
          document.querySelector('#pager .sq[data-i="5"]').click();
          done(at);
        };
        rail.addEventListener("scroll", on);
        document.querySelector('#pager .sq[data-i="5"]').click();
      }));
      await until(async () => (await inView(page)) === "2037-12-15", "the chosen day comes into view");
      const glide = await page.evaluate(() => {
        const rail = document.getElementById("rail");
        const pg = rail.firstElementChild;
        return { far: 5 * (pg.offsetWidth + (parseFloat(getComputedStyle(rail).columnGap) || 0)), counts: [...new Set(globalThis.__counts)] };
      });
      assert.ok(second < glide.far - 10, "the second click came mid-glide");
      assert.deepEqual(glide.counts, ["Day 6 of 11"]);
      await railStill(page);
      await railFollows(page, 7);
    },
  },
  {
    name: "a second tap on the square as its glide arrives leaves the rail free (#123)",
    async run({ page }) {
      await ready(page);
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await holdRest(page);
      await tapSquare(page, 3);
      const issued = await lateRepeat(page, "2037-12-13", () => tapSquare(page, 3));
      await expectText(page, "#dayCount", /^Day 4 of 11/);
      await railFollows(page, 7);
      assert.equal(issued, 0, "the second tap leaves the running glide alone");
    },
  },
  {
    name: "the right arrow at the last day as its glide arrives leaves the rail free (#123)",
    viewport: { width: 1440, height: 900 },
    mobile: false,
    async run({ page }) {
      await ready(page);
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      await holdRest(page);
      await tapSquare(page, 10);
      const issued = await lateRepeat(page, "2037-12-20", () => page.keyboard.press("ArrowRight"));
      await expectText(page, "#dayCount", /^Day 11 of 11/);
      await railFollows(page, 6);
      assert.equal(issued, 0, "the arrow leaves the running glide alone");
    },
  },
  {
    name: "the squares jump",
    async run({ page }) {
      await ready(page);
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await page.click("#pager .sq:nth-child(6)");
      await expectText(page, "#dayCount", /^Day 6 of 11/);
      await until(async () => (await inView(page)) === "2037-12-15", "the Dec 15 ticket is in view");
      assert.equal(await page.evaluate(() => document.querySelector("#pager .sq:nth-child(6)").classList.contains("is-cur")), true);
    },
  },
  {
    name: "a mouse click on either exposed ticket centres it, including the first and last days",
    viewport: { width: 1440, height: 900 },
    mobile: false,
    async run({ page }) {
      await ready(page);
      const centred = (date) => until(async () => (await inView(page)) === date, date + " is centred");
      const clickEdge = async (date, side, day) => {
        const point = await page.evaluate(({ selector, side }) => {
          const paper = document.querySelector(selector + " .tk");
          const rail = document.getElementById("rail").getBoundingClientRect();
          const pane = document.getElementById("vDays").getBoundingClientRect();
          const x = side === "left" ? rail.left + 4 : rail.right - 4;
          // Click inside the exposed paper, clear of its moving, tilted tip.
          const strip = [];
          for (let y = Math.max(rail.top, pane.top) + 8; y < Math.min(rail.bottom, pane.bottom); y += 4) {
            if (paper.contains(document.elementFromPoint(x, y))) strip.push(y);
          }
          if (strip.length) return { x, y: strip[Math.floor(strip.length / 2)] };
        }, { selector: tk(date), side });
        assert.ok(point, "a strip of " + date + " is visible on the " + side);
        await page.mouse.click(point.x, point.y);
        await centred(date);
        await expectText(page, "#dayCount span", "Day " + day + " of 11");
        assert.equal(await page.getAttribute("#pager [aria-current=date]", "data-i"), String(day - 1));
      };
      await centred("2037-12-12");
      await clickEdge("2037-12-11", "left", 2);
      await clickEdge("2037-12-10", "left", 1);
      await clickEdge("2037-12-11", "right", 2);
      await page.click("#pager .sq:nth-child(10)");
      await centred("2037-12-19");
      await clickEdge("2037-12-20", "right", 11);
      await clickEdge("2037-12-19", "left", 10);
      await page.click(tk("2037-12-19") + " .tk-add");
      await atRest(page, "#stop", { message: "the selected ticket opens its stop editor" });
    },
  },
  {
    name: "swiping moves one day",
    skip: { webkit: NO_TOUCH_SWIPE },
    async run({ page }) {
      await ready(page);
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      const rail = await page.locator("#rail").boundingBox();
      const y = await swipeY(page, rail);
      // The rail's scrollend: the swipe and its snap have finished.
      await page.evaluate(() => {
        globalThis.__railRest = false;
        document.getElementById("rail").addEventListener("scrollend", () => (globalThis.__railRest = true), { once: true });
      });
      // A touch drag of six tenths of the rail, the finger held still before
      // it lifts (Chrome's own synthetic gesture, preventFling), so the rail
      // only snaps to the nearest ticket. A release with any speed left is a
      // fling, and how far a fling carries depends on the browser and on when
      // it receives each touch: CI's Chrome 151 flung to Dec 14 twice
      // (2026-11-21, unstamped and then stamped 16 ms apart), and here the same
      // fast drag lands on Dec 14 every time without preventFling, on Dec 13
      // every time with it.
      const touch = await page.context().newCDPSession(page);
      await touch.send("Input.synthesizeScrollGesture", { x: rail.x + rail.width * 0.8, y, xDistance: -rail.width * 0.6, yDistance: 0, gestureSourceType: "touch", preventFling: true });
      await until(() => page.evaluate(() => globalThis.__railRest), "the rail comes to rest");
      assert.equal(await inView(page), "2037-12-13", "the Dec 13 ticket is in view");
      await expectText(page, "#dayCount", /^Day 4 of 11/);
    },
  },
  {
    name: "scrolled to the bottom of a long day, a swipe lands at the bottom of the next day, never at the top",
    skip: { webkit: NO_TOUCH_SWIPE },
    async run({ page }) {
      await ready(page, { seed: TWO_LONG });
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await toBottom(page);
      await settled(page);
      const was = await place(page, "2037-12-12");
      assert.ok(was.top > 0, "the long day scrolls");
      await watchTop(page);
      const rail = await page.locator("#rail").boundingBox();
      const y = await swipeY(page, rail);
      await page.evaluate(() => {
        globalThis.__railRest = false;
        document.getElementById("rail").addEventListener("scrollend", () => (globalThis.__railRest = true), { once: true });
      });
      const touch = await page.context().newCDPSession(page);
      await touch.send("Input.synthesizeScrollGesture", { x: rail.x + rail.width * 0.8, y, xDistance: -rail.width * 0.6, yDistance: 0, gestureSourceType: "touch", preventFling: true });
      await until(() => page.evaluate(() => globalThis.__railRest), "the rail comes to rest");
      await expectText(page, "#dayCount", /^Day 4 of 11/);
      const now = await landsOn(page, "2037-12-13", (p) => Math.abs(p.gap - was.gap) <= 1, "Day 4 ends where Day 3 ended (" + was.gap + ")");
      assert.ok(now.top > 0, "not sent back to the top: " + JSON.stringify(now));
      const least = await page.evaluate(() => globalThis.__least);
      assert.ok(least >= now.top - 1, "no jump to the top and back on the way: least " + least + ", landed " + now.top);
    },
  },
  {
    name: "the squares keep the place: the bottom of a long day to the bottom of the next, and the top stays the top",
    async run({ page }) {
      await ready(page, { seed: TWO_LONG });
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await toBottom(page);
      await settled(page);
      const was = await place(page, "2037-12-12");
      await watchTop(page);
      await tapSquare(page, 3);
      const now = await landsOn(page, "2037-12-13", (p) => Math.abs(p.gap - was.gap) <= 1, "Day 4 ends where Day 3 ended (" + was.gap + ")");
      assert.ok(now.top > 0, "not sent back to the top: " + JSON.stringify(now));
      assert.ok((await page.evaluate(() => globalThis.__least)) >= now.top - 1, "no jump to the top and back on the way");
      // At the top of Day 4, a square back to today stays at the top (its
      // next stop, far down the ticket, is not pulled into view).
      await page.evaluate(() => { document.getElementById("vDays").scrollTop = 0; });
      await page.click('#pager .sq[data-i="2"]');
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view again");
      await settled(page);
      assert.equal(await page.evaluate(() => document.getElementById("vDays").scrollTop), 0, "still at the top");
      // Half way down today, a square to the shorter day keeps the same place.
      await page.evaluate(() => { document.getElementById("vDays").scrollTop = 150; });
      await tapSquare(page, 3);
      await until(async () => (await inView(page)) === "2037-12-13", "Day 4 is in view again");
      await settled(page);
      const kept = await page.evaluate(() => ({ top: document.getElementById("vDays").scrollTop, most: document.getElementById("vDays").scrollHeight - document.getElementById("vDays").clientHeight }));
      assert.equal(kept.top, 150, "the same place: " + JSON.stringify(kept));
    },
  },
  {
    name: "from the end of a long day, through a short day, to the end of the next long day",
    skip: { webkit: NO_TOUCH_SWIPE },
    async run({ page }) {
      await ready(page, { seed: LONG_SHORT_LONG });
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await toBottom(page);
      await settled(page);
      const was = await place(page, "2037-12-12");
      assert.ok(was.top > 0, "the long day scrolls");
      await watchTop(page);
      await swipe(page, "next");
      await expectText(page, "#dayCount", /^Day 4 of 11/);
      const shortEnd = await endOf(page, "2037-12-13");
      const short = await landsOn(page, "2037-12-13", (p) => Math.abs(p.top - shortEnd) <= 1, "at the short day's end (" + shortEnd + ")");
      assert.ok(short.top < was.top, "the short day's end is higher up: " + JSON.stringify({ was, short }));
      await swipe(page, "next");
      await expectText(page, "#dayCount", /^Day 5 of 11/);
      const now = await landsOn(page, "2037-12-14", (p) => Math.abs(p.gap - was.gap) <= 1, "Day 5 ends where Day 3 ended (" + was.gap + ")");
      assert.ok(now.top > short.top, "down again for the long day: " + JSON.stringify({ short, now }));
      assert.ok((await page.evaluate(() => globalThis.__least)) >= short.top - 1, "never higher than the short day's end on the way");
    },
  },
  {
    name: "a glide stopped between two days comes to rest on the nearer one, then keeps the place (the owner's recording, 2026-11-28)",
    async run({ page }) {
      await ready(page, { seed: LONG_SHORT_LONG });
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await toBottom(page);
      await settled(page);
      const at = await stopPartWay(page, 1);
      assert.ok(at > 0.5 && at < 1, "stopped past half way to Dec 13: " + at);
      // The phone then says the rail is at rest (in the recording the view
      // then glided to the top, the rail still between Dec 10 and Dec 11).
      await page.$eval("#rail", (r) => r.dispatchEvent(new Event("scrollend")));
      // The nearer day, squarely, and the reader at the end of it. Time passes on the page once the rail
      // stands still: should Days' own glide onto the day stop short with no scrollend, its rest by
      // stillness puts it there (v12 gate, WebKit, 2026-12-22: the rail stayed 20 px short).
      await restsOn(page, "2037-12-13");
      const shortEnd = await endOf(page, "2037-12-13");
      await landsOn(page, "2037-12-13", (p) => Math.abs(p.top - shortEnd) <= 1, "at the short day's end (" + shortEnd + ")");
      await expectText(page, "#dayCount", /^Day 4 of 11/);
    },
  },
  {
    // v12 gate, WebKit, 2026-12-22: Days' own glide onto the nearer day ended 20 px short and no scrollend
    // came after it, so nothing aimed it again and the rail stayed between two days. Made certain here: the
    // browser's own scrollend never arrives, and the glide is cut short at nine tenths on its first frame.
    // Rail fix C (gate, WebKit, 2026-12-22): Days now looks again after putting the rail there at once, and
    // keeps the reader's place only at that later rest; a helper that stopped once the rail was in view left
    // the view at the long day's end ({"top":1070,"gap":1166}). So the place is checked here too.
    name: "Days' own glide onto the nearer day stops short and no scrollend follows: the rail still comes to rest on that day and keeps the place",
    async run({ page }) {
      await ready(page, { seed: LONG_SHORT_LONG });
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await toBottom(page);
      await settled(page);
      // The browser's scrollend for the rail never reaches the page; the one sent below stands for the first rest.
      await page.evaluate(() => window.addEventListener("scrollend", (ev) => ev.isTrusted && ev.target && ev.target.id === "rail" && ev.stopPropagation(), true));
      const at = await stopPartWay(page, 1);
      assert.ok(at > 0.5 && at < 1, "stopped past half way to Dec 13: " + at);
      // Days' glide from there to Dec 13 is cut short on its first frame, at nine tenths of the way.
      await page.evaluate(() => new Promise((done) => {
        const rail = document.getElementById("rail");
        const s = rail.firstElementChild.offsetWidth + (parseFloat(getComputedStyle(rail).columnGap) || 0);
        const from = rail.scrollLeft;
        const on = () => {
          rail.removeEventListener("scroll", on);
          rail.scrollLeft = Math.round(from + 0.15 * s);
          done();
        };
        rail.addEventListener("scroll", on);
        rail.dispatchEvent(new Event("scrollend"));
      }));
      const short = await railAt(page);
      assert.ok(short.day > 2.85 && short.day < 2.95, "cut short between Dec 12 and Dec 13: " + JSON.stringify(short));
      await restsOn(page, "2037-12-13");
      await expectText(page, "#dayCount", /^Day 4 of 11/);
      const shortEnd = await endOf(page, "2037-12-13");
      await landsOn(page, "2037-12-13", (p) => Math.abs(p.top - shortEnd) <= 1, "at the short day's end (" + shortEnd + ")");
    },
  },
  {
    // v12 gate (second), WebKit, 2026-12-22: the rail stood on Dec 13 and the view never left the long day's end.
    // Days' own glide got there, but no scrollend came after it, so Days had no rest on that day until the rail
    // had stood still for a while. Made certain: the browser's scrollend for the rail never arrives.
    name: "Days' own glide reaches the nearer day and no scrollend follows: it rests there by stillness and keeps the place",
    async run({ page }) {
      await ready(page, { seed: LONG_SHORT_LONG });
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await toBottom(page);
      await settled(page);
      await page.evaluate(() => window.addEventListener("scrollend", (ev) => ev.isTrusted && ev.target && ev.target.id === "rail" && ev.stopPropagation(), true));
      const at = await stopPartWay(page, 1);
      assert.ok(at > 0.5 && at < 1, "stopped past half way to Dec 13: " + at);
      await page.$eval("#rail", (r) => r.dispatchEvent(new Event("scrollend")));
      // The glide gets there by itself (real time), as on the runner, before any of the page's time passes.
      await until(async () => (await inView(page)) === "2037-12-13", "the glide reaches Dec 13");
      await restsOn(page, "2037-12-13");
      const shortEnd = await endOf(page, "2037-12-13");
      await landsOn(page, "2037-12-13", (p) => Math.abs(p.top - shortEnd) <= 1, "at the short day's end (" + shortEnd + ")");
      await expectText(page, "#dayCount", /^Day 4 of 11/);
    },
  },
  {
    // GitHub run 51149890643, WebKit, 2026-12-22: the browser dropped Days' glide to the short day's end before it
    // moved, and Days took the view, still at the long day's place, for the reader's own.
    name: "the view's glide to a shorter day is dropped before it moves: it is put there at once, and the reader's place comes back on the next long day",
    async run({ page }) {
      await partWayDown(page);
      await watchMoves(page, { drop: 1 });
      await tapSquare(page, 3);
      const shortEnd = await endOf(page, "2037-12-13");
      assert.ok(shortEnd < PLACE - 100, "Dec 13 ends well above the reader's place: " + shortEnd);
      await landsOn(page, "2037-12-13", at(shortEnd), "at the short day's end (" + shortEnd + ")");
      assert.deepEqual(await moves(page), ["smooth", "auto"]);
      await railTo(page, 4);
      await landsOn(page, "2037-12-14", at(PLACE), "back at the reader's place (" + PLACE + ")");
    },
  },
  {
    name: "the view's glide and the one try after it are both dropped: Days does not try again",
    async run({ page }) {
      await partWayDown(page);
      await watchMoves(page, { drop: 2 });
      await tapSquare(page, 3);
      await restsOn(page, "2037-12-13");
      await landsOn(page, "2037-12-13", at(PLACE), "the view where it was (" + PLACE + ")");
      assert.deepEqual(await moves(page), ["smooth", "auto"]);
    },
  },
  ...["touch", "wheel"].map((by) => ({
    name: "the reader's " + (by === "touch" ? "finger" : "wheel") + " stops the view's glide where it began: the view stays theirs, nothing pulls it on",
    async run({ page }) {
      await partWayDown(page);
      await watchMoves(page, { drop: 1, by });
      await tapSquare(page, 3);
      await restsOn(page, "2037-12-13");
      await landsOn(page, "2037-12-13", at(PLACE), "the view where the reader stopped it (" + PLACE + ")");
      assert.deepEqual(await moves(page), ["smooth"]);
    },
  })),
  {
    // Within 1 px of where the glide began, so only the finger itself tells this from a dropped glide.
    name: "a finger lands as the view's glide sets off: it stays where the finger stopped it, nothing pulls it on",
    async run({ page }) {
      await partWayDown(page);
      await watchMoves(page);
      const stop = await page.evaluate((y) => new Promise((done) => {
        const v = document.getElementById("vDays");
        const on = () => {
          v.removeEventListener("scroll", on);
          const tk = document.querySelector("#rail .pg .tk");
          tk.dispatchEvent(new Event("touchstart", { bubbles: true }));
          v.scrollTop = y; // a place written mid-glide stops the glide there, as the finger does
          tk.dispatchEvent(new Event("touchend", { bubbles: true }));
          done(v.scrollTop);
        };
        v.addEventListener("scroll", on);
        document.querySelector('#pager .sq[data-i="3"]').click();
      }), PLACE - 1);
      assert.equal(stop, PLACE - 1);
      await restsOn(page, "2037-12-13");
      await landsOn(page, "2037-12-13", at(PLACE - 1), "the view where the finger stopped it (" + (PLACE - 1) + ")");
      assert.deepEqual(await moves(page), ["smooth"]);
    },
  },
  {
    // The head is in the view and not in the rail. A second finger comes and goes: the first is still down.
    name: "a finger already resting on Days' head when the view's glide is dropped: nothing moves under it",
    async run({ page }) {
      await partWayDown(page);
      await watchMoves(page, { drop: 1 });
      await page.evaluate(() => {
        const head = document.querySelector("#vDays > .bar");
        const send = (type, left) => head.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { touches: Array(left).fill({}) }));
        send("touchstart", 1);
        send("touchstart", 2);
        send("touchend", 1);
      });
      await tapSquare(page, 3);
      await restsOn(page, "2037-12-13");
      await landsOn(page, "2037-12-13", at(PLACE), "the view where the finger holds it (" + PLACE + ")");
      assert.deepEqual(await moves(page), ["smooth"]);
    },
  },
  {
    name: "to the short day and back before the browser tells of the dropped glide: the long day stays at the reader's place",
    async run({ page }) {
      await partWayDown(page);
      await watchMoves(page, { drop: 1, hold: true });
      await tapSquare(page, 3);
      await tapSquare(page, 2);
      await page.evaluate(() => globalThis.__tell());
      await restsOn(page, "2037-12-12");
      await landsOn(page, "2037-12-12", at(PLACE), "still at the reader's place (" + PLACE + ")");
      assert.deepEqual(await moves(page), ["smooth"]);
    },
  },
  {
    name: "a day picked in All days before the browser tells of the dropped glide: the view stays where the pick left it",
    async run({ page }) {
      // Further up than PLACE: there Dec 14's foot shows, and a day picked by name then opens at its top.
      const UP = 450;
      await partWayDown(page, UP);
      await watchMoves(page, { drop: 1, hold: true });
      await tapSquare(page, 3);
      await page.$eval("#dayCount", (b) => b.click());
      await atRest(page, "#allDays", { message: "the list opens" });
      await page.$eval('#allDays .ad-row[data-i="4"]', (b) => b.click());
      await page.evaluate(() => globalThis.__tell());
      await restsOn(page, "2037-12-14");
      await landsOn(page, "2037-12-14", at(UP), "where the pick left it (" + UP + ")");
      assert.deepEqual(await moves(page), ["smooth"]);
    },
  },
  {
    name: "the dropped glide sends no scrollend: it is put there once the view has stood still for 200 ms, and the reader's place comes back",
    async run({ page }) {
      await partWayDown(page);
      await watchMoves(page, { drop: 1, noEnd: true });
      await tapSquare(page, 3);
      assert.deepEqual(await moves(page), ["smooth"]);
      const shortEnd = await endOf(page, "2037-12-13");
      await restsOn(page, "2037-12-13");
      await landsOn(page, "2037-12-13", at(shortEnd), "at the short day's end (" + shortEnd + ")");
      assert.deepEqual(await moves(page), ["smooth", "auto"]);
      await page.clock.runFor(250); // the last move's own 200 ms
      await railTo(page, 4);
      await restsOn(page, "2037-12-14");
      await landsOn(page, "2037-12-14", at(PLACE), "back at the reader's place (" + PLACE + ")");
    },
  },
  {
    // After both are dropped nothing of Days' own is left waiting: a scroll of the reader's not yet told of counts.
    name: "after a glide and its one more try are both dropped, a scroll and a tap in the same moment still keep the reader's place",
    async run({ page }) {
      await partWayDown(page);
      await watchMoves(page, { drop: 2, hold: true });
      await tapSquare(page, 3);
      await page.evaluate(() => globalThis.__tell());
      await restsOn(page, "2037-12-13");
      await page.evaluate(() => {
        document.getElementById("vDays").scrollTop = 100;
        document.querySelector('#pager .sq[data-i="4"]').click();
      });
      await landsOn(page, "2037-12-14", at(100), "at the place made on the short day (100)");
    },
  },
  {
    name: "Reduce Motion: the view is put on the shorter day's end at once, one move, and the reader's place comes back",
    async run({ page }) {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await partWayDown(page);
      await watchMoves(page);
      await tapSquare(page, 3);
      const shortEnd = await endOf(page, "2037-12-13");
      await landsOn(page, "2037-12-13", at(shortEnd), "at the short day's end (" + shortEnd + ")");
      assert.deepEqual(await moves(page), ["auto"]);
      await railTo(page, 4);
      await landsOn(page, "2037-12-14", at(PLACE), "back at the reader's place (" + PLACE + ")");
    },
  },
  // Found 2026-12-22: the short day's end, where Days itself had put the view, was taken for the reader's place by
  // the next tap (jump, js/views/days.js), so the long day after it opened at its end.
  ...[["tapping the squares", tapSquare], ["the arrow keys", pressRight]].flatMap(([how, go]) => [
    {
      name: how + " through a short day: the reader's place part of the way down a long day comes back on the next long day",
      async run({ page }) {
        await partWayDown(page);
        await throughShort(page, go);
        await go(page, 4);
        await landsOn(page, "2037-12-14", at(PLACE), "back at the reader's place (" + PLACE + ")");
      },
    },
    {
      name: how + " through a short day the reader scrolls on: that is the place on the next long day",
      async run({ page }) {
        await partWayDown(page);
        await throughShort(page, go);
        await page.$eval("#vDays", (v) => { v.scrollTop = 100; });
        await settled(page);
        await go(page, 4);
        await landsOn(page, "2037-12-14", at(100), "at the place made on the short day (100)");
      },
    },
    {
      name: how + " through a short day from a long day's end: the next long day's end",
      async run({ page }) {
        await partWayDown(page);
        await toBottom(page);
        await settled(page);
        await throughShort(page, go);
        await go(page, 4);
        const end = await endOf(page, "2037-12-14");
        assert.ok(end > PLACE + 100, "Dec 14 ends well below " + PLACE + ": " + end);
        await landsOn(page, "2037-12-14", at(end), "at the long day's end (" + end + ")");
      },
    },
  ]),
  {
    // v23 gate, WebKit, 2026-12-31: the long day opened at its end (848), not at the reader's place. Days' own move to
    // the short day's end was taken as over, and its last scroll event came after. Made certain: one more such event.
    name: "a late scroll event of Days' own move to the short day's end is not the reader's: the place comes back on the next long day",
    async run({ page }) {
      await partWayDown(page);
      await throughShort(page, tapSquare);
      await page.evaluate(() => document.getElementById("vDays").dispatchEvent(new Event("scroll")));
      await tapSquare(page, 4);
      await landsOn(page, "2037-12-14", at(PLACE), "back at the reader's place (" + PLACE + ")");
    },
  },
  {
    // v24 gate, Chromium, 2026-12-31: the long day opened at its end (849) again. The machine was busy for more than
    // 200 ms with the view part of the way to the short day's end, so its glide was taken as stopped there, and that
    // spot, below the short day's end, as the reader having chosen the end. Made certain: the view is held part of
    // the way, one scroll and nothing after it for 200 ms on the page's clock, and only then goes on.
    name: "a busy phone holds Days' own glide to the short day part of the way: that is not the reader's place, and the place comes back on the next long day",
    async run({ page }) {
      await partWayDown(page);
      const shortEnd = await endOf(page, "2037-12-13");
      const mid = Math.round((PLACE + shortEnd) / 2);
      await page.evaluate((mid) => {
        const v = document.getElementById("vDays");
        const real = v.scrollTo.bind(v);
        let first = true;
        v.scrollTo = (to) => {
          if (!first) return real(to);
          first = false;
          real({ top: mid, behavior: "auto" });
        };
        window.addEventListener("scrollend", (ev) => ev.target === v && ev.stopPropagation(), true);
      }, mid);
      await tapSquare(page, 3);
      await until(async () => (await page.evaluate(() => document.getElementById("vDays").scrollTop)) !== PLACE, "the glide sets off");
      await page.waitForTimeout(100); // its scroll event is in
      await page.clock.runFor(250); // the first look: the glide may only be held
      assert.equal(await page.evaluate(() => document.getElementById("vDays").scrollTop), mid, "left alone at the first look");
      await page.clock.runFor(250); // the second: it is not coming
      await restsOn(page, "2037-12-13");
      await landsOn(page, "2037-12-13", at(shortEnd), "at the short day's end (" + shortEnd + ")");
      await page.clock.runFor(250);
      await tapSquare(page, 4);
      await landsOn(page, "2037-12-14", at(PLACE), "back at the reader's place (" + PLACE + ")");
    },
  },
  {
    name: "a square tapped in the same moment as a scroll on the short day, its event not yet come: that scroll is the reader's place",
    async run({ page }) {
      await partWayDown(page);
      await throughShort(page, tapSquare);
      await page.evaluate(() => {
        document.getElementById("vDays").scrollTop = 100;
        document.querySelector('#pager .sq[data-i="4"]').click();
      });
      await landsOn(page, "2037-12-14", at(100), "at the place made on the short day (100)");
    },
  },
  {
    // v12 gate (second), Chromium, 2026-12-22: after two square taps the rail did not come to rest on the day.
    // A jump's glide (a square, an arrow) that stops short with no scrollend is finished once the rail stands
    // still, as Days' own glide is. Made certain: no scrollend, and the glide cut a third of the way on.
    name: "a square's glide stops short and no scrollend follows: the rail still comes to rest on the day tapped",
    async run({ page }) {
      await ready(page);
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await page.evaluate(() => window.addEventListener("scrollend", (ev) => ev.isTrusted && ev.target && ev.target.id === "rail" && ev.stopPropagation(), true));
      await page.evaluate(() => new Promise((done) => {
        const rail = document.getElementById("rail");
        const s = rail.firstElementChild.offsetWidth + (parseFloat(getComputedStyle(rail).columnGap) || 0);
        const from = rail.scrollLeft;
        const on = () => {
          rail.removeEventListener("scroll", on);
          rail.style.scrollSnapType = "none";
          rail.scrollLeft = Math.round(from + 0.7 * s);
          done();
        };
        rail.addEventListener("scroll", on);
        document.querySelector('#pager .sq[data-i="4"]').click();
      }));
      const short = await railAt(page);
      assert.ok(short.day > 2.6 && short.day < 2.8, "cut short between Dec 12 and Dec 13: " + JSON.stringify(short));
      await railOn(page, 5);
      await expectText(page, "#dayCount", /^Day 5 of 11/);
    },
  },
  {
    // The v13 gate (2026-12-22, todaykey at 320): the stillness rest fired while a square's glide was still
    // alive, Days put the rail on the day at once, and Chrome carried the glide on past it; Days had already
    // let go of the day it aimed at and rested on the next one. Made certain: no scrollend, the glide cut
    // short on its first move (so the rest by stillness is the stalled one), and the instant correction
    // carried a whole page past, as a glide still under way carries it.
    name: "a square's glide, its stillness rest fired mid-glide and the instant correction carried a page past: the rail still comes to rest on the day tapped",
    async run({ page }) {
      await ready(page);
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await page.evaluate(() => window.addEventListener("scrollend", (ev) => ev.isTrusted && ev.target && ev.target.id === "rail" && ev.stopPropagation(), true));
      await page.evaluate(() => new Promise((done) => {
        const rail = document.getElementById("rail");
        const s = rail.firstElementChild.offsetWidth + (parseFloat(getComputedStyle(rail).columnGap) || 0);
        const from = rail.scrollLeft;
        const to = rail.scrollTo.bind(rail);
        window.__carried = 0;
        rail.scrollTo = (o) => {
          if (o && o.behavior === "auto" && !window.__carried) {
            window.__carried = 1;
            return to({ left: o.left + s, behavior: "auto" });
          }
          return to(o);
        };
        const on = () => {
          rail.removeEventListener("scroll", on);
          rail.style.scrollSnapType = "none";
          rail.scrollLeft = Math.round(from + 0.7 * s);
          done();
        };
        rail.addEventListener("scroll", on);
        document.querySelector('#pager .sq[data-i="4"]').click();
      }));
      const short = await railAt(page);
      assert.ok(short.day > 2.6 && short.day < 2.8, "cut short between Dec 12 and Dec 13: " + JSON.stringify(short));
      await page.clock.runFor(200); // the rest by stillness: the glide stalled, so Days puts the rail there at once
      assert.equal(await page.evaluate(() => window.__carried), 1, "the instant correction was made (and carried past)");
      await railOn(page, 5).catch(async (e) => {
        throw new Error(e.message + ": " + JSON.stringify(await railAt(page)));
      });
      await expectText(page, "#dayCount", /^Day 5 of 11/);
      assert.equal(await page.$eval("#rail", (r) => r.dataset.rest), "4", "Days says it rests on day 5");
    },
  },
  {
    // The rail review (2026-12-22, minor 5): a second tap on the same square just after Days put the rail on
    // the day at once, before the glide's carry: the tap let go of the day aimed at, and the carry was taken
    // as the day in view. Made certain: the second tap comes straight after the correction, the carry with
    // the next scroll.
    name: "the same square tapped again just after the rail was put on its day at once: a carry after it still comes back to the day tapped",
    async run({ page }) {
      await ready(page);
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await page.evaluate(() => window.addEventListener("scrollend", (ev) => ev.isTrusted && ev.target && ev.target.id === "rail" && ev.stopPropagation(), true));
      await page.evaluate(() => new Promise((done) => {
        const rail = document.getElementById("rail");
        const s = rail.firstElementChild.offsetWidth + (parseFloat(getComputedStyle(rail).columnGap) || 0);
        const from = rail.scrollLeft;
        const sq = document.querySelector('#pager .sq[data-i="4"]');
        const to = rail.scrollTo.bind(rail);
        window.__again = 0;
        rail.scrollTo = (o) => {
          const r = to(o);
          if (o && o.behavior === "auto" && !window.__again) {
            window.__again = 1;
            sq.click(); // the second tap: the rail reads as on the day
            const carry = () => {
              rail.removeEventListener("scroll", carry);
              rail.scrollLeft += s; // the glide's carry, a page past
            };
            rail.addEventListener("scroll", carry);
          }
          return r;
        };
        const on = () => {
          rail.removeEventListener("scroll", on);
          rail.style.scrollSnapType = "none";
          rail.scrollLeft = Math.round(from + 0.7 * s);
          done();
        };
        rail.addEventListener("scroll", on);
        sq.click();
      }));
      await page.clock.runFor(200);
      assert.equal(await page.evaluate(() => window.__again), 1, "tapped again straight after the instant correction");
      await railOn(page, 5).catch(async (e) => {
        throw new Error(e.message + ": " + JSON.stringify(await railAt(page)));
      });
      await expectText(page, "#dayCount", /^Day 5 of 11/);
    },
  },
  {
    // The rail review (2026-12-22, minor 3): the rail moved off the day it rested on by anything but a
    // finger, a wheel or a jump (snapping, a scrollbar, a resize) kept saying it rested there.
    name: "the rail moved off the day it rested on no longer says it rests there",
    async run({ page }) {
      await ready(page);
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await until(() => page.$eval("#rail", (r) => r.dataset.rest === "2"), "Days says it rests on today");
      await page.evaluate(() => window.addEventListener("scrollend", (ev) => ev.isTrusted && ev.target && ev.target.id === "rail" && ev.stopPropagation(), true));
      await page.evaluate(() => {
        const rail = document.getElementById("rail");
        rail.style.scrollSnapType = "none";
        rail.scrollLeft += Math.round(0.4 * rail.firstElementChild.offsetWidth);
      });
      await until(() => page.$eval("#rail", (r) => r.dataset.rest === undefined), "no rest claimed off the day");
    },
  },
  {
    // The v12 review: a square's glide left its stillness rest waiting, and a
    // sideways trackpad swipe that took the rail over was pulled onto a day by it.
    name: "a sideways wheel swipe right after a square's glide takes the rail over: its waiting rest never pulls the strip onto a day",
    async run({ page }) {
      await ready(page);
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await page.evaluate(() => window.addEventListener("scrollend", (ev) => ev.isTrusted && ev.target && ev.target.id === "rail" && ev.stopPropagation(), true));
      await page.evaluate(() => new Promise((done) => {
        const rail = document.getElementById("rail");
        const s = rail.firstElementChild.offsetWidth + (parseFloat(getComputedStyle(rail).columnGap) || 0);
        const from = rail.scrollLeft;
        const on = () => {
          rail.removeEventListener("scroll", on);
          rail.style.scrollSnapType = "none";
          rail.scrollLeft = Math.round(from + 0.7 * s);
          done();
        };
        rail.addEventListener("scroll", on);
        document.querySelector('#pager .sq[data-i="4"]').click();
      }));
      await railStill(page);
      // The trackpad takes the rail over where it stands.
      await page.$eval("#rail", (r) => r.dispatchEvent(new WheelEvent("wheel", { deltaX: 30, bubbles: true })));
      await page.clock.runFor(200);
      await railStill(page);
      const at = await railAt(page);
      assert.ok(at.day > 2.6 && at.day < 2.8, "the strip stays where the swipe has it: " + JSON.stringify(at));
    },
  },
  {
    name: "a finger's glide stopped between two days with no scrollend (Safari) still comes to rest on a day",
    async run({ page }) {
      await ready(page, { seed: LONG_SHORT_LONG });
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      // Safari sends no scrollend for a glide stopped part way: none at all here.
      await page.evaluate(() => window.addEventListener("scrollend", (ev) => ev.stopPropagation(), true));
      // A finger touched the rail and lifted (the rail then knows it is swiped by touch).
      await page.$eval("#rail", (r) => { r.dispatchEvent(new Event("touchstart")); r.dispatchEvent(new Event("touchend")); });
      const at = await stopPartWay(page, -1);
      assert.ok(at < -0.5 && at > -1, "stopped past half way to Dec 11: " + at);
      // The rail's stillness is its rest (150 ms on the page's clock). On a phone that
      // means 150 ms with no movement; the page's clock is moved on only once the rail
      // has stood still in real time too. Moved on regardless, it fired the rest again
      // and again while the glide to the day was still under way, each time aiming it
      // anew, and on GitHub's slow WebKit the glide never got there (v93 gate, 2026-12-12).
      await until(async () => {
        await railStill(page);
        await page.clock.runFor(200);
        return (await inView(page)) === "2037-12-11";
      }, "Dec 11 is squarely in view").catch(async (e) => {
        throw new Error(e.message + ": " + JSON.stringify(await railAt(page)));
      });
      await expectText(page, "#dayCount", /^Day 2 of 11/);
    },
  },
  {
    // The gate's flake (2026-12-12, release af6be96): the stillness rest fired
    // before the scroll event of the rail's last move was delivered, so Days
    // still took the rail to be on Dec 12 and glided back there, the farther day.
    name: "a rest that comes before the rail's last move is told of still goes to the nearer day",
    async run({ page }) {
      await ready(page, { seed: LONG_SHORT_LONG });
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.evaluate(() => window.addEventListener("scrollend", (ev) => ev.stopPropagation(), true));
      await page.$eval("#rail", (r) => { r.dispatchEvent(new Event("touchstart")); r.dispatchEvent(new Event("touchend")); });
      const at = await page.evaluate(() => {
        const rail = document.getElementById("rail");
        const s = rail.firstElementChild.offsetWidth + (parseFloat(getComputedStyle(rail).columnGap) || 0);
        const from = rail.scrollLeft;
        // A scroll on Dec 12 starts the stillness wait ...
        rail.dispatchEvent(new Event("scroll"));
        // ... then the rail moves three quarters of the way to Dec 11, and the
        // scroll event of that move has not reached Days when the wait ends.
        globalThis.__unheard = 0;
        const hold = (ev) => {
          if (ev.target !== rail) return;
          ev.stopPropagation();
          globalThis.__unheard++;
          window.removeEventListener("scroll", hold, true);
        };
        window.addEventListener("scroll", hold, true);
        rail.style.scrollSnapType = "none";
        rail.scrollLeft = from - 0.75 * s;
        return (rail.scrollLeft - from) / s;
      });
      assert.ok(at < -0.5 && at > -1, "past half way to Dec 11: " + at);
      await until(() => page.evaluate(() => globalThis.__unheard === 1), "the move's scroll event is held back");
      // The wait ends (150 ms on the page's clock); with reduced motion the
      // rail is put on the day at once, so this one rest decides which.
      await page.clock.runFor(200);
      await until(async () => (await inView(page)) === "2037-12-11", "Dec 11 is squarely in view");
      await expectText(page, "#dayCount", /^Day 2 of 11/);
    },
  },
  {
    // Live bug (iPhone, 2026-12-12): the scroll-driven fan rotates a neighbouring
    // tall ticket, swinging its edge over the current ticket, and the later
    // neighbour painted on top, covering text and Edit on the right.
    name: "the current ticket's edges are never covered by a neighbouring ticket",
    async run({ page }) {
      await ready(page, { seed: LONG_SHORT_LONG });
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await settled(page);
      // Make both pages far taller than the screen so the fan's sideways swing is large.
      await page.evaluate(() => {
        for (const d of ["2037-12-12", "2037-12-13"]) {
          const pad = document.createElement("div");
          pad.style.height = "4000px";
          document.querySelector('#rail .pg[data-date="' + d + '"] .tk').appendChild(pad);
        }
      });
      await settled(page);
      const out = await page.evaluate(() => {
        const v = document.getElementById("vDays");
        const pg = document.querySelector('#rail .pg[data-date="2037-12-12"]');
        const r = pg.querySelector(".tk").getBoundingClientRect();
        const top = r.top + v.scrollTop;
        const res = [];
        // Scroll to a place well above, then well below, the ticket's vertical centre.
        for (const frac of [0.15, 0.85]) {
          v.scrollTop = Math.round(top + r.height * frac - v.clientHeight / 2);
          const vr = v.getBoundingClientRect();
          const t = pg.querySelector(".tk").getBoundingClientRect();
          const y = Math.min(Math.max(t.top, vr.top) + 200, vr.bottom - 100);
          for (const x of [t.right - 12, t.left + 12]) {
            const hit = document.elementFromPoint(x, y);
            res.push({ frac, x: Math.round(x), y: Math.round(y), inside: !!hit && !!hit.closest('#rail .pg[data-date="2037-12-12"]') });
          }
        }
        return res;
      });
      await settled(page);
      for (const h of out) assert.ok(h.inside, "the current ticket is on top at " + JSON.stringify(h));
    },
  },
  {
    name: "a place half way down a long day comes back after a short day",
    skip: { webkit: NO_TOUCH_SWIPE },
    async run({ page }) {
      await ready(page, { seed: LONG_SHORT_LONG });
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      const half = await page.evaluate(() => {
        const v = document.getElementById("vDays");
        v.scrollTop = Math.round((v.scrollHeight - v.clientHeight) / 2);
        return v.scrollTop;
      });
      await settled(page);
      assert.ok(half > 0);
      await watchRail(page);
      await swipe(page, "next");
      try {
        await expectText(page, "#dayCount", /^Day 4 of 11/);
      } catch (e) {
        throw new Error(e.message + "; the rail: " + (await page.evaluate(() => globalThis.__railSaw())));
      }
      const shortEnd = await endOf(page, "2037-12-13");
      assert.ok(shortEnd < half, "the short day cannot go that far down: " + shortEnd);
      await landsOn(page, "2037-12-13", (p) => Math.abs(p.top - shortEnd) <= 1, "at the short day's end (" + shortEnd + ")");
      await swipe(page, "back");
      await expectText(page, "#dayCount", /^Day 3 of 11/);
      const back = await landsOn(page, "2037-12-12", (p) => p.top === half, "back where the reader was (" + half + ")");
      assert.equal(back.top, half);
    },
  },
  {
    name: "a day opened from the list where the view already is: that is the place a swipe keeps, not the end",
    skip: { webkit: NO_TOUCH_SWIPE },
    async run({ page }) {
      await ready(page, { seed: THEN_LONGER });
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      // To the end of today (the longer days go further down).
      await page.evaluate(() => {
        const v = document.getElementById("vDays");
        const rail = document.getElementById("rail");
        const pg = document.querySelector('#rail .pg[data-date="2037-12-12"]');
        const under = rail.getBoundingClientRect().bottom - parseFloat(getComputedStyle(rail).paddingBottom) - pg.getBoundingClientRect().bottom;
        v.scrollTop = v.scrollHeight - v.clientHeight - under;
      });
      await settled(page);
      const end = await place(page, "2037-12-12");
      assert.ok(end.top > 0, "today scrolls");
      // The counter is tapped where it is (Playwright's click would scroll the view up to it).
      await page.$eval("#dayCount", (b) => b.click());
      await atRest(page, "#allDays", { message: "the list opens" });
      await page.click('#allDays .ad-row[data-i="4"]');
      await until(async () => (await inView(page)) === "2037-12-14", "Day 5 is in view");
      await settled(page);
      const there = await place(page, "2037-12-14");
      assert.equal(there.top, end.top, "the longer day did not need to move the view: " + JSON.stringify({ end, there }));
      assert.ok(there.gap < end.gap - 2, "part way down Day 5, not at its end: " + JSON.stringify({ end, there }));
      await swipe(page, "next");
      await expectText(page, "#dayCount", /^Day 6 of 11/);
      await settled(page);
      const now = await place(page, "2037-12-15");
      assert.equal(now.top, there.top, "the place is kept, not Day 6's end: " + JSON.stringify({ there, now }));
    },
  },
  {
    name: "a day picked from the list still goes there: today's next stop on screen",
    async run({ page }) {
      await ready(page, { seed: TWO_LONG });
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await page.click('#pager .sq[data-i="3"]');
      await until(async () => (await inView(page)) === "2037-12-13", "Day 4 is in view");
      await page.evaluate(() => { document.getElementById("vDays").scrollTop = 0; });
      await page.click("#allDaysKey");
      await atRest(page, "#allDays", { message: "the list opens" });
      await page.click('#allDays .ad-row[data-i="2"]');
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await settled(page);
      assert.ok((await page.evaluate(() => document.getElementById("vDays").scrollTop)) > 0, "the view went down to the next stop");
    },
  },
  {
    name: "another phone’s stop appears, and the day in view stays",
    async run({ page }) {
      const backend = await ready(page);
      await until(async () => (await inView(page)) === "2037-12-12", "today is in view");
      await page.click("#pager .sq:nth-child(6)");
      await until(async () => (await inView(page)) === "2037-12-15", "Day 6 is in view");
      const env = await backend.handle({ key: "test-key", actor: "Aron", via: "app", action: "addStop", args: { stop: { id: "aronstop0001", date: "2037-12-12", time: "16:00", title: "Tower Records" } } });
      assert.equal(env.ok, true, JSON.stringify(env));
      await advance(page, backend, 20000);
      await until(() => page.evaluate((sel) => document.querySelectorAll(sel + " .r[data-id]").length === 6, tk("2037-12-12")), "the new stop is on the Dec 12 ticket");
      await expectText(page, "#dayCount", /^Day 6 of 11/);
      assert.equal(await inView(page), "2037-12-15");
    },
  },
  {
    name: "no sideways scroll of the page",
    async run({ page }) {
      await ready(page);
      const flat = () => page.evaluate(() => {
        const s = document.scrollingElement;
        return s.scrollWidth === s.clientWidth;
      });
      assert.equal(await flat(), true, "on Days");
      await page.click('[data-tab="money"]');
      await until(() => page.evaluate(() => document.getElementById("vMoney").classList.contains("is-active")), "Money shows");
      assert.equal(await flat(), true, "on Money");
    },
  },
  {
    name: "a phone holding the Plan 1 cache: Days paints from it without error, and Money is the same once the load lands (M4)",
    async run({ page }) {
      const backend = makeBackend(WITH_PLAN, { now: NOON12 });
      const old = await backend.fake.plan1Load();
      // The load waits, so the first paint is the Plan 1 cache alone.
      const real = backend.handle;
      let release;
      const gate = new Promise((r) => (release = r));
      backend.handle = async (body) => {
        if (body.action === "load") await gate;
        return real(body);
      };
      await open(page, { backend, tab: "days", storage: { "chi.cache": JSON.stringify({ data: old.data, rev: old.rev, loadedAt: NOON12 }) } });
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the tickets draw from the cache");
      await expectText(page, "#dayCount", /^Day 3 of 11/);
      assert.ok((await text(page, tk("2037-12-12"))).includes("Shibuya Sky"), "the cached stops are on the ticket");
      assert.ok((await text(page, tk("2037-12-11") + " .tk-stay")).includes("Asakusa hotel"), "the cached stay is on its night");
      await page.click('#nav button[data-tab="money"]');
      const money = () => page.evaluate(() => ["say", "slip", "rc", "asideNote"].map((id) => (document.getElementById(id) || { textContent: "" }).textContent.replace(/\s+/g, " ").trim()));
      const before = await money();
      assert.ok(before[2].length > 0, "the receipt prints");
      release();
      await page.evaluate(() => globalThis.__matTest.store.idle());
      assert.equal(backend.requests.filter((r) => r.action === "load").length, 1, "the load landed");
      assert.deepEqual(await money(), before);
    },
  },
];
