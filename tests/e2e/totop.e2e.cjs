// The back-to-top button (issue #189, option D1; js/views/totop.js, css/totop.css).
// The clock is 13:20 on Dec 12 in Chicago, Day 3. Every stop and name is made up.
// The slot (Your next ticket) stands on Days from a ticket on a made-up tea stop.

const assert = require("node:assert/strict");
const { WITH_PLAN, NOON12, makeBackend, open, until, atRest } = require("./helpers.cjs");
const { png } = require("./pictures.cjs");

const KEY = "test-key";
const TEA = "planstop1206";

function seed() {
  const s = JSON.parse(JSON.stringify(WITH_PLAN));
  s.stops.push({ id: TEA, date: "2037-12-12", time: "17:00", title: "Tea ceremony" });
  return s;
}

async function ready(page, { tab, slot = false } = {}) {
  const backend = makeBackend(seed(), { now: NOON12 - 300000 });
  if (slot) {
    const r = await backend.fake({ key: KEY, actor: "Mika", action: "addTicket", args: { ticket: { id: "tpt000000001", stop: TEA, who: "", seat: "", page: 1, mime: "image/png", w: 300, h: 300, data: png(300, 300, 71) } } });
    assert.equal(r.ok, true, r.message);
  }
  await open(page, { backend, tab });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg").length === 11), "the tickets draw");
  // Version 13: your next ticket is a block in the day's page, not a slot standing over Days.
  if (slot) await until(() => page.evaluate(() => !!document.querySelector("#rail .tk-nt")), "your next ticket's block is on the page");
  return backend;
}

const view = (tab) => (tab === "days" ? "#vDays" : "#vMoney");
// Makes sure the screen has more to scroll than 700 px (Money in the seed is short).
const roomy = (page, tab) =>
  page.evaluate((sel) => {
    const v = document.querySelector(sel);
    if (v.scrollHeight - v.clientHeight < 700) {
      const pad = document.createElement("div");
      pad.id = "testPad";
      pad.style.cssText = "height:1500px;flex:none";
      v.append(pad);
    }
  }, view(tab));
const scrollTo = (page, tab, y) => page.evaluate(([sel, y]) => { document.querySelector(sel).scrollTop = y; }, [view(tab), y]);
const top = (page, tab) => page.evaluate((sel) => Math.round(document.querySelector(sel).scrollTop), view(tab));
const shown = (page) => page.evaluate(() => { const b = document.querySelector(".to-top"); const s = getComputedStyle(b); return s.visibility === "visible" && Number(s.opacity) > 0.5; });
const gone = (page) => page.evaluate(() => { const s = getComputedStyle(document.querySelector(".to-top")); return s.visibility === "hidden"; });
// The app's own state: what the idle wait (on the page's clock) sets. shown and gone read the drawn circle,
// whose fade WebKit can misreport for a moment (Playwright's WebKit, 2026-12-22: an opacity of 0.02 to 0.17
// read on a circle whose fade had ended, class on and nothing changed, with the page's clock paused or not),
// so they are only waited for (until), never read once to judge a time.
const isOn = (page) => page.evaluate(() => { const b = document.querySelector(".to-top"); return b.classList.contains("is-on") && b.getAttribute("aria-hidden") === "false"; });
// Scrolls the screen and returns once its scroll has been heard (the circle's own handler runs first, on the way down).
const scrolledTo = async (page, tab, y) => {
  await page.evaluate(([sel, y]) => {
    const v = document.querySelector(sel);
    globalThis.__heard = false;
    v.addEventListener("scroll", () => (globalThis.__heard = true), { once: true });
    v.scrollTop = y;
  }, [view(tab), y]);
  await until(() => page.evaluate(() => globalThis.__heard), "the scroll is heard");
};

// The strip at the top (net-on) has come and gone for good: the phone has decided what it says, every ticket picture
// is saved (js/ready.js: kind "ready", the kind with no strip; with pictures to save it is "fetching" until then), and
// the strip is off. The class alone is not enough: it is off before that is decided too (js/views/net.js render).
// When the strip goes, Days loses its height in padding, and a browser that anchors the scroll takes it off scrollTop.
const stripDone = (page) => until(() => page.evaluate(() => {
  const r = globalThis.__matTest.ready;
  const m = r.model();
  return r.decided() && !!m && m.kind === "ready" && m.total > 0 && !document.getElementById("phone").classList.contains("net-on");
}), "the ticket pictures are saved and the strip is gone", 10000);

// Nine points over the circle's box, the circle let through: nothing of the bar, Ring up, the slot's key or the undo line is under it,
// and its box never meets theirs.
async function clear(page, label) {
  const r = await page.evaluate(() => {
    const b = document.querySelector(".to-top"), q = b.getBoundingClientRect();
    b.style.pointerEvents = "none";
    const hit = [];
    for (const fx of [0.02, 0.5, 0.98]) for (const fy of [0.02, 0.5, 0.98]) {
      const e = document.elementFromPoint(q.left + q.width * fx, q.top + q.height * fy);
      const f = e && e.closest("#nav, #ring, .ntk-tk, #ubar, .net");
      if (f) hit.push(f.id || f.className);
    }
    b.style.pointerEvents = "";
    const meets = [];
    for (const sel of ["#nav", "#ring", ".ntk-tk", "#ubar"]) {
      const n = document.querySelector(sel);
      if (!n || n.hidden || !n.offsetHeight || getComputedStyle(n).visibility === "hidden") continue;
      const o = n.getBoundingClientRect();
      if (o.left < q.right && o.right > q.left && o.top < q.bottom && o.bottom > q.top) meets.push(sel);
    }
    return { hit, meets, box: [q.left, q.top, q.right, q.bottom].map(Math.round), w: q.width, h: q.height, inside: q.left >= 0 && q.right <= innerWidth && q.top >= 0 && q.bottom <= innerHeight, side: document.documentElement.scrollWidth <= innerWidth };
  });
  assert.deepEqual(r.hit, [], label + ": under the circle " + r.hit);
  assert.deepEqual(r.meets, [], label + ": the circle's box meets " + r.meets);
  assert.equal(r.w, 44, label);
  assert.equal(r.h, 44, label);
  assert.ok(r.inside && r.side, label + ": inside the screen, no sideways scroll");
  return r;
}

async function seen(page, tab, slot, label) {
  await ready(page, { tab, slot });
  await roomy(page, tab);
  await scrollTo(page, tab, 600);
  await until(() => shown(page), label + ": it shows");
  const r = await clear(page, label);
  const nav = await page.evaluate(() => document.getElementById("nav").getBoundingClientRect().top);
  // Just above the bar, on Days as on Money (version 13 has no slot over Days).
  assert.equal(await page.evaluate(() => !!document.querySelector("#nextTicket:not([hidden]) .ntk-tk")), false, label + ": no slot over Days");
  assert.ok(nav - r.box[3] >= 8 && nav - r.box[3] <= 20, label + ": 12 px above the bar, got " + (nav - r.box[3]));
}

const cases = [];
for (const [w, h] of [[390, 844], [320, 568]]) {
  cases.push({
    name: "the circle clears the bar, Ring up and the slot on Days at " + w,
    viewport: { width: w, height: h },
    async run({ page }) { await seen(page, "days", true, "Days " + w); },
  });
  cases.push({
    name: "the circle clears the bar and Ring up on Money at " + w,
    viewport: { width: w, height: h },
    async run({ page }) { await seen(page, "money", false, "Money " + w); },
  });
}

// iPhone audit, Dec 12: the circle stood over rows and keys (Show ticket, Copy meeting details, Simplify,
// Settlement summary), and a tap meant for them went to it. Each screen's end now stands above it: scrolled
// to the end, nothing tappable is under any of nine points of the circle. The check is the class's: any
// row or key, on the real content (no test padding), on Days with the slot and on Money, at 390 and 320.
const TAPPABLE = "button, a[href], input, select, textarea, label, summary, [role=button], [tabindex]:not([tabindex='-1']), .r[data-id], .rc-row";
async function clearAtEnd(page, tab, label) {
  const r = await page.evaluate(([sel, tappable]) => {
    const v = document.querySelector(sel);
    v.scrollTop = v.scrollHeight;
    const b = document.querySelector(".to-top");
    b.classList.add("is-on"); // shown whatever the screen's length, so the check always runs
    const q = b.getBoundingClientRect();
    b.style.pointerEvents = "none";
    const hit = [];
    for (const fx of [0.05, 0.5, 0.95]) for (const fy of [0.05, 0.5, 0.95]) {
      const e = document.elementFromPoint(q.left + q.width * fx, q.top + q.height * fy);
      const t = e && e.closest(tappable);
      if (t && v.contains(t)) hit.push((t.id ? "#" + t.id : t.tagName.toLowerCase() + "." + [...t.classList].join(".")) + " " + (t.textContent || "").trim().slice(0, 30));
    }
    b.style.pointerEvents = "";
    return { hit: [...new Set(hit)], top: v.scrollTop, scrolls: v.scrollHeight > v.clientHeight };
  }, [view(tab), TAPPABLE]);
  assert.deepEqual(r.hit, [], label + ": under the circle at the end of the screen: " + r.hit.join(" | "));
  return r;
}
for (const [w, h] of [[390, 844], [320, 568]]) {
  cases.push({
    name: "audit 1212: scrolled to the end of Days (the slot standing), nothing tappable is under the circle at " + w,
    viewport: { width: w, height: h },
    async run({ page }) {
      await ready(page, { tab: "days", slot: true });
      await clearAtEnd(page, "days", "Days " + w);
    },
  });
  cases.push({
    name: "audit 1212: scrolled to the end of Money, nothing tappable is under the circle at " + w,
    viewport: { width: w, height: h },
    async run({ page }) {
      await ready(page, { tab: "money" });
      const r = await clearAtEnd(page, "money", "Money " + w);
      assert.ok(r.scrolls, "Money is long enough to scroll at " + w);
    },
  });
}

const IDLE = 1500;
const goneSoon = (page, label) => until(() => gone(page), label);
const hit = (page) => page.evaluate(() => { const q = document.querySelector(".to-top").getBoundingClientRect(); const e = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return e && !e.closest(".to-top") ? (e.id || e.tagName.toLowerCase()) : e ? "to-top" : null; });

module.exports = [
  ...cases,
  {
    name: "idle: it shows while scrolling, is gone 1.5 s after the last scroll, takes no taps then, and is aria-hidden",
    async run({ page }) {
      await ready(page, { tab: "money" });
      await roomy(page, "money");
      await scrollTo(page, "money", 600);
      await until(() => shown(page), "shown while scrolling");
      assert.equal(await page.$eval(".to-top", (b) => b.getAttribute("aria-hidden")), "false");
      await page.clock.fastForward(IDLE - 100);
      assert.equal(await isOn(page), true, "still there just before the wait ends");
      await page.clock.fastForward(200);
      await goneSoon(page, "gone 1.5 s after the last scroll");
      assert.equal(await page.$eval(".to-top", (b) => b.getAttribute("aria-hidden")), "true");
      assert.equal(await page.$eval(".to-top", (b) => getComputedStyle(b).pointerEvents), "none");
      assert.notEqual(await hit(page), "to-top", "a tap at its spot goes to what is underneath");
      assert.equal(await top(page, "money"), 600, "no glide from a tap that missed it");
      // Scrolling again brings it back.
      await scrollTo(page, "money", 650);
      await until(() => shown(page), "back on a new scroll");
    },
  },
  {
    name: "idle: a finger or pointer on it keeps it, and it hides one wait after the finger lifts",
    async run({ page }) {
      await ready(page, { tab: "money" });
      await roomy(page, "money");
      await scrollTo(page, "money", 600);
      await until(() => shown(page), "shown");
      const box = await page.$eval(".to-top", (b) => { const q = b.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; });
      const hovered = (want) => until(() => page.evaluate(() => document.querySelector(".to-top").matches(":hover")).then((h) => h === want), "the pointer is " + (want ? "on" : "off") + " it");
      const on = () => page.evaluate(() => document.querySelector(".to-top").classList.contains("is-on"));
      await page.mouse.move(box[0], box[1]);
      await hovered(true); // wait for the browser to take the move, not for a time
      await page.clock.fastForward(IDLE * 3);
      assert.equal(await on(), true, "kept while the pointer is on it");
      await page.mouse.move(5, 5);
      await hovered(false);
      await page.clock.fastForward(IDLE - 100);
      assert.equal(await on(), true, "one more wait after the pointer leaves");
      await page.clock.fastForward(200);
      await goneSoon(page, "gone after the pointer left");
    },
  },
  {
    name: "idle: with keyboard focus on it, it stays and goes one wait after focus leaves",
    async run({ page }) {
      await ready(page, { tab: "money" });
      await roomy(page, "money");
      await scrollTo(page, "money", 600);
      await until(() => shown(page), "shown");
      await page.focus(".to-top");
      await page.clock.fastForward(IDLE * 3);
      assert.equal(await isOn(page), true, "kept while it has focus");
      await page.evaluate(() => document.querySelector(".to-top").blur());
      await page.clock.fastForward(IDLE + 100);
      await goneSoon(page, "gone after focus left and the wait ran");
    },
  },
  {
    name: "idle: hidden, a keyboard user tabbing still reaches it (Tab shows it first), and Enter glides up",
    skip: { webkit: "Safari's Tab skips buttons unless Full Keyboard Access is on" },
    async run({ page }) {
      await ready(page, { tab: "money" });
      await roomy(page, "money");
      await scrollTo(page, "money", 600);
      await until(() => shown(page), "shown");
      await page.clock.fastForward(IDLE + 100);
      await goneSoon(page, "hidden first");
      // Hidden, a keyboard user tabbing still gets to it (Tab shows it first).
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      let reached = false;
      for (let i = 0; i < 80 && !reached; i++) {
        await page.keyboard.press("Tab");
        reached = await page.evaluate(() => document.activeElement && document.activeElement.classList.contains("to-top"));
      }
      assert.equal(reached, true, "Tab reached the circle");
      await until(() => shown(page), "and it is showing");
      await page.keyboard.press("Enter");
      await until(async () => (await top(page, "money")) === 0, "Enter glides to the top");
      await goneSoon(page, "gone at the top");
    },
  },
  {
    name: "idle: a tap glides to the top and then it hides, with no wait left over",
    async run({ page }) {
      await ready(page, { tab: "money" });
      await roomy(page, "money");
      await scrollTo(page, "money", 700);
      await until(() => shown(page), "shown");
      await page.click(".to-top");
      await until(async () => (await top(page, "money")) === 0, "the glide reaches the top");
      await goneSoon(page, "hidden after the glide, without the idle wait");
      assert.equal(await page.$eval(".to-top", (b) => b.getAttribute("aria-hidden")), "true");
    },
  },
  {
    name: "idle: switching tabs hides it at once",
    async run({ page }) {
      await ready(page, { tab: "money" });
      await roomy(page, "money");
      await scrollTo(page, "money", 700);
      await until(() => shown(page), "shown");
      await page.click('#nav button[data-tab="days"]');
      await until(() => page.evaluate(() => document.getElementById("vDays").classList.contains("is-active")), "Days shows");
      assert.equal(await page.evaluate(() => document.querySelector(".to-top").classList.contains("is-on")), false, "off the moment the tab changes");
    },
  },
  {
    name: "hidden at the top, shows past 240 px, a tap glides Money to the top and it goes; it has a name",
    async run({ page }) {
      await ready(page, { tab: "money" });
      await roomy(page, "money");
      assert.equal(await isOn(page), false, "hidden at the top");
      await until(() => gone(page), "drawn hidden at the top");
      assert.equal(await page.$eval(".to-top", (b) => b.getAttribute("aria-label")), "Back to the top");
      await scrolledTo(page, "money", 200);
      assert.equal(await isOn(page), false, "still hidden at 200");
      await scrollTo(page, "money", 300);
      await until(() => shown(page), "shown at 300");
      await page.clock.fastForward(1000);
      assert.equal(await isOn(page), true, "still there 1 s after the last scroll");
      await scrolledTo(page, "money", 310); // a scroll again: the wait starts over
      await page.clock.fastForward(1000);
      assert.equal(await isOn(page), true, "the wait starts over on each scroll");
      await page.click(".to-top");
      await until(async () => (await top(page, "money")) === 0, "the glide reaches the top");
      await until(() => gone(page), "it goes at the top");
    },
  },
  {
    name: "Days: a tap goes to the top of the day in view, the day stays, and the top is the remembered place",
    async run({ page }) {
      await ready(page, { tab: "days" });
      await roomy(page, "days");
      const label = () => page.$eval("#dayCount", (b) => b.textContent);
      const before = await label();
      await scrollTo(page, "days", 500);
      await until(() => shown(page), "shown on Days");
      await page.click(".to-top");
      await until(async () => (await top(page, "days")) === 0, "the glide reaches the top");
      assert.equal(await label(), before, "the day did not change");
      // Swipe to the next day: the top is kept (without the tap, the 500 would follow).
      // Read once the rail's glide has come to rest (Days keeps the place on that rest, before this listener) and the
      // view stands still, not after a time.
      await page.evaluate(() => {
        globalThis.__railRest = false;
        document.getElementById("rail").addEventListener("scrollend", () => (globalThis.__railRest = true), { once: true });
        document.querySelector("#pager .sq.is-cur").nextElementSibling.click();
      });
      await until(async () => (await label()) !== before, "the next day shows");
      await until(() => page.evaluate(() => globalThis.__railRest), "the rail comes to rest on the next day");
      await until(async () => {
        const a = await top(page, "days");
        await page.waitForTimeout(120); // fixed window: the view stands still for 120 ms
        return a === (await top(page, "days"));
      }, "the view stands still");
      assert.equal(await top(page, "days"), 0, "the next day opens at its top");
    },
  },
  {
    name: "it is hidden while the register stands over the screen",
    async run({ page }) {
      await ready(page, { tab: "money" });
      await roomy(page, "money");
      await scrollTo(page, "money", 600);
      await until(() => shown(page), "shown");
      await page.click("#ring");
      await atRest(page, "#reg", { message: "the register opens" });
      await until(() => gone(page), "gone under the register");
    },
  },
  {
    // The designer's request 4 (2026-12-22): the circle stayed up over a stop's page still at its top (it came from the
    // scroll of Days behind it). The made-up v13 trip, on a short screen so the stop's page scrolls.
    name: "a stop's page opens over a scrolled Days: the circle goes; the page's own scroll brings it back, and a tap takes that page (not Days) to its top",
    async run({ page }) {
      const v13 = require("./v13trip.cjs");
      await v13.ready(page, "2026-12-28T13:10:00", { width: 390, height: 420 });
      await stripDone(page);
      await page.evaluate(() => { document.getElementById("vDays").scrollTop = 600; });
      await until(() => isOn(page), "the circle shows over a scrolled Days");
      const daysAt = await page.evaluate(() => document.getElementById("vDays").scrollTop);
      await page.evaluate((sel) => document.querySelector(sel).click(), '#rail .r[data-id="' + v13.NEXT + '"] .r-k-open');
      await until(() => page.evaluate(() => !document.getElementById("stopPage").hidden), "the stop's page opens");
      await until(async () => !(await isOn(page)), "the circle goes with the page still at its top");
      const room = await page.evaluate(() => { const p = document.getElementById("stopPage"); p.scrollTop = p.scrollHeight; return p.scrollTop; });
      assert.ok(room > 240, "the stop's page scrolls past the circle's threshold: " + room);
      await until(() => isOn(page), "its own scroll brings the circle back");
      await page.click(".to-top");
      await until(() => page.evaluate(() => document.getElementById("stopPage").scrollTop === 0), "the stop's page goes to its top");
      assert.equal(await page.evaluate(() => document.getElementById("vDays").scrollTop), daysAt, "Days behind it stays where it was");
    },
  },
];
