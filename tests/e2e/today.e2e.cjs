// Today on the day's page: used days, the faded and the next stop, leave-by,
// fixed times, the open stop (version 13: a page of its own over Days, #stopPage),
// and the countdown before the trip.
// The plan is tests/fixtures/plan.json over the seed; the clock is 13:20 on
// Dec 12 in Chicago (Day 3) unless a case says otherwise.

const assert = require("node:assert/strict");
const path = require("path");
const { pathToFileURL } = require("url");
const { WITH_PLAN, SEED, NOON12, makeBackend, open, advance, until, text, expectText } = require("./helpers.cjs");

// A wall-clock time in Chicago (December: CST).
const ct = (iso) => Date.parse(iso + "-06:00");

async function ready(page, opts = {}) {
  const backend = await open(page, { seed: WITH_PLAN, tab: "days", ...opts });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the tickets draw");
  return backend;
}

const tk = (date) => '#rail .pg[data-date="' + date + '"]';
const row = (id) => '.r[data-id="' + id + '"]';
const SKY = "planstop1203";
const MEIJI = "planstop1201";
const LUNCH = "planstop1202";
const DINNER = "planstop1204";
const GLOVES = "planstop1205";

const classes = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  return el ? [...el.classList] : null;
}, sel);
const has = async (page, sel, cls) => ((await classes(page, sel)) || []).includes(cls);
const count = (page, sel) => page.evaluate((s) => document.querySelectorAll(s).length, sel);
// The stop whose page is open, as a list (none: []). Version 13: a stop opens as a page over Days.
const openRows = (page) => page.evaluate(() => {
  const p = document.getElementById("stopPage");
  const box = p && !p.hidden && p.getClientRects().length ? p.querySelector(".sp-in") : null;
  return box ? [box.dataset.id] : [];
});
// Taps a stop's name, which opens its page.
const tap = (page, id) => page.click(row(id) + " .r-n");
// Opens a stop's page and waits for it.
async function openStop(page, id) {
  await tap(page, id);
  await until(async () => (await openRows(page)).join() === id, id + "'s page opens");
}
// Close on the stop's page.
async function closeStop(page) {
  await page.click("#stopPage .sp-x");
  await until(async () => (await openRows(page)).length === 0, "the stop's page is put away");
}
const PAGE = "#stopPage .sp-in";

// The rail's day in view, once it sits squarely there.
function inView(page) {
  return page.evaluate(() => {
    const rail = document.getElementById("rail").getBoundingClientRect();
    const mid = rail.left + rail.width / 2;
    let best = null;
    for (const pg of document.querySelectorAll("#rail .pg")) {
      const r = pg.getBoundingClientRect();
      const off = Math.abs(r.left + r.width / 2 - mid);
      if (!best || off < best.off) best = { date: pg.dataset.date, off };
    }
    return best && best.off < 2 ? best.date : null;
  });
}

// A 1x1 PNG in place of a real photo.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");

// The app goes to the background (hidden true) or comes back.
const setHidden = (page, hidden) => page.evaluate((h) => {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") });
  document.dispatchEvent(new Event("visibilitychange"));
}, hidden);

// Fixed time on Sky's page (version 13: by the time at the top of a stop's page, when the stop is neither
// next nor gone by), on one line, no smaller than the page's labels.
async function fixedMarkOnOneLine(page) {
  await openStop(page, SKY);
  const mark = await page.evaluate((sel) => {
    const fx = document.querySelector(sel + " .sp-time .tk-lab");
    const range = document.createRange();
    range.selectNodeContents(fx);
    const own = [...range.getClientRects()].filter((r) => r.width > 0);
    const t = fx.parentElement.querySelector("b").getBoundingClientRect();
    const f = fx.getBoundingClientRect();
    // One line: the words in one box, beside the time (their boxes overlap up and down).
    const lines = own.length === 1 && Math.min(t.bottom, f.bottom) - Math.max(t.top, f.top) > 0 && f.left >= t.right ? 1 : own.length + 1;
    return { all: fx.textContent, lines, size: parseFloat(getComputedStyle(fx).fontSize), sky: fx.parentElement.textContent };
  }, PAGE);
  assert.equal(mark.all, "Fixed time", "the mark is the words alone");
  assert.equal(mark.sky, "14:00Fixed time");
  assert.equal(mark.lines, 1, "the time and Fixed time are on one line");
  assert.ok(mark.size >= 11.5, "the label size: " + mark.size); // version 16: a label is 11.5
}

async function seedWithSky(patch) {
  const seed = JSON.parse(JSON.stringify(WITH_PLAN));
  Object.assign(seed.stops.find((s) => s.id === SKY), patch);
  return seed;
}

module.exports = [
  {
    name: "past, next and later",
    async run({ page }) {
      await ready(page);
      for (const id of [MEIJI, LUNCH]) assert.equal(await has(page, row(id), "is-done"), true, id + " is done");
      await until(() => has(page, row(SKY), "is-next"), "Sky is next");
      // Version 13: the next stop prints its leave-by line and its keys where it stands; nothing opens by itself.
      assert.deepEqual(await openRows(page), [], "no stop's page opens by itself");
      await expectText(page, row(SKY) + " .r-nx", "NextLeave by 13:30in 10 min");
      const dinner = await classes(page, row(DINNER));
      assert.equal(dinner.includes("is-done") || dinner.includes("is-next") || dinner.includes("is-open"), false, dinner.join(" "));
      // An untimed stop is neither past nor next.
      const gloves = await classes(page, row(GLOVES));
      assert.equal(gloves.includes("is-done") || gloves.includes("is-next"), false, gloves.join(" "));
      assert.equal(await count(page, "#rail .r-nw"), 1, "one Next on the rail");
    },
  },
  {
    name: "a fixed time says so",
    async run({ page }) {
      await ready(page, { nowMs: ct("2037-12-12T08:00:00") });
      await fixedMarkOnOneLine(page);
      await closeStop(page);
      await openStop(page, DINNER);
      assert.equal(/Fixed time/.test(await text(page, PAGE)), false, "Dinner is not fixed");
    },
  },
  {
    name: "a fixed time on a small phone is still one line",
    viewport: { width: 320, height: 568 },
    async run({ page }) {
      await ready(page, { nowMs: ct("2037-12-12T08:00:00") });
      await fixedMarkOnOneLine(page);
    },
  },
  {
    name: "the open stop",
    async run({ page }) {
      await ready(page);
      await until(() => has(page, row(SKY), "is-next"), "Sky is next");
      await page.click(row(SKY) + " .r-k-open");
      await until(async () => (await openRows(page)).join() === SKY, "Open the stop opens Sky's page");
      const sky = await text(page, PAGE);
      assert.ok(sky.includes("Yamanote Line, Harajuku to Shibuya. One stop."), sky);
      assert.ok(sky.includes("Entrance is on floor 14."), sky);
      const links = await page.evaluate((sel) => [...document.querySelectorAll(sel + " a")].map((a) => ({
        text: a.textContent, href: a.getAttribute("href"), target: a.getAttribute("target"), rel: a.getAttribute("rel"),
      })), PAGE);
      assert.deepEqual(links, [
        { text: "Directions", href: "https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=Shibuya%20Sky", target: "_blank", rel: "noopener" },
        { text: "Map", href: "https://www.google.com/maps/search/?api=1&query=Shibuya%20Sky", target: "_blank", rel: "noopener" },
        { text: "Ticket or booking ↗\uFE0E", href: "https://example.test/sky-ticket", target: "_blank", rel: "noopener" },
      ]);
      // The page's keys are on screen and can be reached.
      const box = await page.evaluate((sel) => document.querySelector(sel + " .r-map").getBoundingClientRect().height, PAGE);
      assert.ok(box > 20, "the Directions key is drawn: " + box);
      // A row holds no links of its own but the next stop's two keys.
      assert.equal(await count(page, "#rail .r[data-id]:not(.is-next) a"), 0);
    },
  },
  {
    name: "the first stop of a day starts from where the phone is, not the hotel",
    async run({ page }) {
      await ready(page);
      await openStop(page, MEIJI);
      const href = await page.evaluate((sel) => document.querySelector(sel + " a.r-map").getAttribute("href"), PAGE);
      assert.equal(href, "https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=Meiji%20Jingu");
    },
  },
  {
    name: "one stop's page at a time: it covers the day, and Close goes back to it",
    async run({ page }) {
      await ready(page);
      await openStop(page, DINNER);
      assert.equal(await page.evaluate((sel) => document.querySelector(sel + " [aria-haspopup]").getAttribute("aria-haspopup"), row(DINNER)), "dialog");
      // Over the rail: a tap where Sky's row is lands on the page.
      const covered = await page.evaluate((sel) => {
        const r = document.querySelector(sel).getBoundingClientRect();
        const n = document.elementFromPoint(r.left + r.width / 2, Math.min(Math.max(r.top + 10, 120), innerHeight - 120));
        return !!n && !!n.closest("#stopPage");
      }, row(SKY));
      assert.equal(covered, true, "the page covers the day");
      await closeStop(page);
      await openStop(page, SKY);
      assert.deepEqual(await openRows(page), [SKY]);
    },
  },
  {
    name: "a stop opens from the keyboard",
    async run({ page }) {
      await ready(page);
      await page.focus(row(DINNER) + ' [role="button"]');
      await page.keyboard.press("Enter");
      await until(async () => (await openRows(page)).join() === DINNER, "Enter opens Dinner's page");
      // The focus is on Close: Space puts the page away, and the focus is back on Dinner.
      await page.keyboard.press(" ");
      await until(async () => (await openRows(page)).length === 0, "Space closes it");
      assert.equal(await page.evaluate((sel) => document.activeElement === document.querySelector(sel + ' [role="button"]'), row(DINNER)), true);
    },
  },
  {
    name: "the minute moves on",
    async run({ page }) {
      const backend = await ready(page);
      await advance(page, backend, 11 * 60000);
      await until(async () => (await text(page, row(SKY) + " .r-lv")) === "Leave now", "Sky says Leave now");
      await advance(page, backend, 30 * 60000); // 14:01: Sky has started, and is still next (R38)
      await until(async () => (await text(page, row(SKY) + " .r-lv")) === "Now", "Sky says Now");
      assert.equal(await has(page, row(SKY), "is-done"), false, "Sky is not faded");
      assert.equal(await has(page, row(DINNER), "is-next"), false, "Dinner is not next yet");
      await advance(page, backend, 29 * 60000); // 14:30: Sky's half hour is up
      await until(() => has(page, row(SKY), "is-done"), "Sky is done");
      await until(() => has(page, row(DINNER), "is-next"), "Dinner is next");
      await expectText(page, row(DINNER) + " .r-nx", "Nextin 4 h 30 min");
      assert.deepEqual(await openRows(page), [], "the next stop does not open itself");
    },
  },
  {
    name: "a late stop stays next for half an hour (R38)",
    viewport: { width: 390, height: 600 },
    async run({ page }) {
      const backend = await ready(page, { nowMs: ct("2037-12-12T13:59:00") });
      await until(() => has(page, row(SKY), "is-next"), "Sky is next");
      // Scrolled down a little, as someone reading the day would be.
      await page.evaluate(() => { document.getElementById("vDays").scrollTop = 120; });
      const mark = () => page.evaluate((ids) => ids.forEach((id) => { document.querySelector('.r[data-id="' + id + '"]').__kept = 1; }), [MEIJI, LUNCH, SKY, GLOVES]);
      const kept = () => page.evaluate((ids) => ids.filter((id) => document.querySelector('.r[data-id="' + id + '"]').__kept === 1), [MEIJI, LUNCH, SKY, GLOVES]);
      await mark();
      const before = await page.evaluate(() => ({ top: document.getElementById("vDays").scrollTop, left: document.getElementById("rail").scrollLeft }));
      assert.equal(before.top, 120, "the screen is scrolled");

      await advance(page, backend, 2 * 60000); // 14:01
      await until(async () => (await text(page, row(SKY) + " .r-lv")) === "Now", "Sky says Now");
      const sky = await classes(page, row(SKY));
      assert.ok(sky.includes("is-next") && !sky.includes("is-done"), sky.join(" "));
      assert.equal(/Leave|min/.test(await text(page, row(SKY) + " .r-nx")), false, "no countdown");
      assert.deepEqual(await kept(), [MEIJI, LUNCH, SKY, GLOVES], "no row was made again");
      assert.equal(await count(page, "#rail .r-nw"), 1, "one Next on the rail");

      await advance(page, backend, 29 * 60000); // 14:30, on the ordinary tick
      await until(() => has(page, row(DINNER), "is-next"), "Dinner is next");
      assert.equal(await has(page, row(SKY), "is-done"), true, "Sky is faded");
      assert.equal(await has(page, row(SKY), "is-next"), false);
      assert.deepEqual(await openRows(page), [], "nothing opens itself");
      // Sky has a spot, so for its first hour (#188 B) it asks Lost?, not Who paid?; Lunch, the stop before, loses its Who paid? as Sky has gone by.
      const asks = (sel) => page.evaluate((q) => [...document.querySelectorAll("#rail " + q)].map((b) => b.closest(".r").dataset.id), sel);
      assert.deepEqual(await asks(".r-who"), [], "no Who paid? within Sky's first hour");
      assert.deepEqual(await asks(".r-lost"), [SKY], "Lost? stays under Sky");
      assert.deepEqual((await kept()).filter((id) => id !== SKY && id !== LUNCH), [MEIJI, GLOVES], "rows that did not change are kept");
      const after = await page.evaluate(() => ({ top: document.getElementById("vDays").scrollTop, left: document.getElementById("rail").scrollLeft }));
      assert.deepEqual(after, before, "the screen did not move");
      await expectText(page, "#dayCount", /^Day 3 of 11 ?today$/);
      // An hour after Sky's time (15:00) Who paid? takes the line, on Sky, and Lost? is gone.
      await advance(page, backend, 30 * 60000);
      await until(async () => (await asks(".r-who")).join() === SKY, "15:00: Who paid? on Sky");
      assert.deepEqual(await asks(".r-lost"), [], "Lost? does not come back");
    },
  },
  {
    name: "a stop's page opened by hand stays open when a late stop stops being next (R38, R32)",
    async run({ page }) {
      const backend = await ready(page, { nowMs: ct("2037-12-12T14:01:00") });
      await until(async () => (await text(page, row(SKY) + " .r-lv")) === "Now", "Sky says Now");
      await openStop(page, MEIJI);
      await advance(page, backend, 29 * 60000); // 14:30
      await until(() => has(page, row(DINNER), "is-next"), "Dinner is next");
      assert.deepEqual(await openRows(page), [MEIJI], "Meiji Shrine's page stays open");
      assert.equal(await inView(page), "2037-12-12");
    },
  },
  {
    name: "a late stop on a phone in Toronto (R38)",
    timezoneId: "America/Toronto",
    async run({ page }) {
      await ready(page, { nowMs: ct("2037-12-12T14:20:00") });
      assert.notEqual(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone), "America/Chicago");
      await until(() => has(page, row(SKY), "is-next"), "Sky is next");
      assert.equal(await text(page, row(SKY) + " .r-lv"), "Now");
      assert.equal(await has(page, row(SKY), "is-done"), false);
    },
  },
  {
    name: "no stop opens by itself: not when Days opens, not when the next stop changes, not when the day comes back into view",
    async run({ page }) {
      const backend = await ready(page);
      await until(() => has(page, row(SKY), "is-next"), "Sky is next");
      assert.deepEqual(await openRows(page), []);
      await advance(page, backend, 70 * 60000); // 14:30 (R38: Sky is next until then)
      await until(() => has(page, row(DINNER), "is-next"), "Dinner is next");
      assert.deepEqual(await openRows(page), [], "Dinner does not open itself");
      await page.click("#pager .sq:nth-child(4)");
      await until(async () => (await inView(page)) === "2037-12-13", "Dec 13 is in view");
      await page.click("#pager .sq:nth-child(3)");
      await until(async () => (await inView(page)) === "2037-12-12", "Dec 12 is back");
      assert.deepEqual(await openRows(page), [], "nor when the day comes back");
    },
  },
  {
    name: "a sync does not close what you opened",
    async run({ page }) {
      const backend = await ready(page);
      await openStop(page, MEIJI);
      assert.equal(await page.evaluate(() => document.activeElement === document.querySelector("#stopPage .sp-x")), true, "Close has the focus");
      // The day under the page cannot be reached (a modal page).
      assert.equal(await page.evaluate(() => document.getElementById("rail").inert), true);
      // The page is on top of the Days head, scrolled too: its top line with Close is what shows at the top
      // (the day's inert parts let taps through, so they are made live for the look).
      const onTop = () => page.evaluate(() => {
        const under = [...document.querySelectorAll("#vDays > *")];
        under.forEach((n) => (n.inert = false));
        const x = document.querySelector("#stopPage .sp-x").getBoundingClientRect();
        const hit = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2);
        under.forEach((n) => (n.inert = true));
        return !!hit && hit.closest(".sp-x") !== null;
      });
      assert.equal(await onTop(), true, "Close is not under the Days head");
      await page.evaluate(() => (document.getElementById("stopPage").scrollTop = 400));
      assert.equal(await onTop(), true, "scrolled, Close still shows");
      await page.evaluate(() => (document.getElementById("stopPage").scrollTop = 0));
      await advance(page, backend, 20000);
      const env = await backend.handle({ key: "test-key", actor: "Aron", via: "app", action: "addStop", args: { stop: { id: "aronstop0001", date: "2037-12-12", time: "16:00", title: "Tower Records" } } });
      assert.equal(env.ok, true, JSON.stringify(env));
      await advance(page, backend, 20000);
      await until(() => page.evaluate(() => !!document.querySelector('.r[data-id="aronstop0001"]')), "Aron’s stop is on the day");
      assert.deepEqual(await openRows(page), [MEIJI]);
      await expectText(page, "#dayCount", /^Day 3 of 11/);
      assert.equal(await page.evaluate(() => document.activeElement === document.querySelector("#stopPage .sp-x")), true, "the focus stays on the page");
      await closeStop(page);
      assert.equal(await page.evaluate(() => document.getElementById("rail").inert), false, "the day is back in reach");
      assert.equal(await page.evaluate(() => !!document.activeElement.closest('.r[data-id="planstop1201"]')), true, "focus back on Meiji Shrine");
    },
  },
  {
    name: "#174 A: at 320 px the page's Spent figure stays inside the page",
    viewport: { width: 320, height: 568 },
    async run({ page }) {
      await ready(page);
      // Version 13: the day's spending is one of the facts at the page's foot.
      const m = await page.evaluate((sel) => {
        const pg = document.querySelector(sel);
        const f = [...pg.querySelectorAll(".tk-quiet > span")].find((n) => / spent$/.test(n.textContent));
        const pr = pg.getBoundingClientRect();
        const fr = f ? f.getBoundingClientRect() : null;
        return { text: f ? f.textContent : null, over: !fr || fr.right > pr.right + 0.5 || fr.left < pr.left - 0.5 };
      }, tk("2037-12-11"));
      assert.match(m.text || "", /^US\$[\d,.]+ spent$/);
      assert.equal(m.over, false, JSON.stringify(m));
    },
  },
  {
    name: "yesterday is used",
    async run({ page }) {
      await ready(page);
      const d11 = tk("2037-12-11");
      // Version 13: no gate stamp or punch hole on a used day; its stops are faded and its spending is a fact.
      assert.equal(await count(page, d11 + " .insp, " + d11 + " .punch"), 0);
      const rows = await page.evaluate((sel) => [...document.querySelectorAll(sel + " .r[data-id]")].map((r) => r.classList.contains("is-done")), d11);
      assert.ok(rows.length > 0 && rows.every(Boolean), JSON.stringify(rows));
      const { tripCents } = await import(pathToFileURL(path.join(__dirname, "..", "..", "js", "money.js")).href);
      const { tripMoney } = await import(pathToFileURL(path.join(__dirname, "..", "..", "js", "format.js")).href);
      const total = SEED.expenses.filter((e) => e.day === "2037-12-11" && !e.deleted).reduce((a, e) => a + tripCents(e), 0);
      assert.ok(total > 0);
      const facts = await page.evaluate((sel) => [...document.querySelectorAll(sel + " .tk-quiet > span")].map((n) => n.textContent), d11);
      assert.ok(facts.includes(tripMoney(total) + " spent"), JSON.stringify(facts));
      await expectText(page, "#dayCount", /^Day 3 of 11 ?today$/);
      await page.click("#pager .sq:nth-child(2)");
      await expectText(page, "#dayCount", /^Day 2 of 11 ?used$/);
      const done = await page.evaluate(() => [...document.querySelectorAll("#pager .sq")].map((b) => b.classList.contains("is-done")));
      assert.deepEqual(done, [true, true, false, false, false, false, false, false, false, false, false]);
    },
  },
  {
    name: "a used day's page is kept across redraws",
    async run({ page }) {
      const backend = await ready(page);
      await page.evaluate(() => { document.querySelector('#rail .pg[data-date="2037-12-11"] .tk').__kept = 1; });
      await advance(page, backend, 61000);
      await until(async () => (await text(page, row(SKY) + " .r-in")) === "in 9 min", "the minute ticks");
      assert.equal(await page.evaluate(() => document.querySelector('#rail .pg[data-date="2037-12-11"] .tk').__kept), 1);
    },
  },
  {
    name: "tomorrow is untouched",
    async run({ page }) {
      await ready(page);
      const d13 = tk("2037-12-13");
      assert.equal(await count(page, d13 + " .is-done"), 0);
      assert.equal(await count(page, d13 + " .is-next, " + d13 + " .r-nw"), 0, "no Next on tomorrow");
    },
  },
  {
    name: "a used day reads the same on every phone",
    async run({ page, newPhone }) {
      const backend = await ready(page);
      const other = await newPhone();
      await ready(other, { backend });
      const head = (p) => p.evaluate(() => document.querySelector('#rail .pg[data-date="2037-12-11"] .tk').textContent.replace(/Chicago \d\d:\d\d|Toronto \d\d:\d\d/g, ""));
      const a = await head(page);
      assert.ok(a.includes("Dec 11"), a.slice(0, 200));
      assert.equal(await head(other), a);
    },
  },
  {
    name: "Chicago time on a phone in Toronto",
    timezoneId: "America/Toronto",
    async run({ page }) {
      await ready(page);
      await expectText(page, "#dayCount", /^Day 3 of 11/);
      await until(() => has(page, row(SKY), "is-next"), "Sky is next");
      await expectText(page, row(SKY) + " .r-nx", "NextLeave by 13:30in 10 min");
    },
  },
  {
    name: "midnight",
    async run({ page }) {
      const backend = await ready(page, { nowMs: ct("2037-12-12T23:40:00") });
      assert.equal(await has(page, row(DINNER), "is-done"), true);
      await expectText(page, "#dayCount", /^Day 3 of 11/);
      const all = (sel) => page.evaluate((s) => [...document.querySelectorAll(s + " .r[data-id]")].every((r) => r.classList.contains("is-done")), sel);
      assert.equal(await all(tk("2037-12-12")), false, "the untimed stop is not done yet");
      await advance(page, backend, 50 * 60000);
      await until(() => all(tk("2037-12-12")), "Dec 12 is used without a reload");
      await expectText(page, "#dayCount", /^Day 3 of 11 ?used$/);
      assert.equal(await page.evaluate(() => document.querySelector("#pager .sq:nth-child(3)").classList.contains("is-done")), true, "the third square is filled");
      await page.reload();
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the days draw again");
      await expectText(page, "#dayCount", /^Day 4 of 11/);
    },
  },
  {
    name: "before the trip",
    async run({ page, newPhone }) {
      await ready(page, { nowMs: ct("2037-11-15T12:00:00") });
      await expectText(page, "#dayCount", /^Day 1 of 11 ?in 25 days$/);
      // Version 16: the countdown follows the date in the running head.
      await expectText(page, "#vDays .dh-d", "Thu Dec 10, in 25 days");
      assert.equal(await count(page, "#rail .is-done"), 0);
      assert.equal(await count(page, "#rail .r-nw"), 0, "no Next before the trip");

      const eve = await newPhone();
      await ready(eve, { nowMs: ct("2037-12-09T12:00:00") });
      await expectText(eve, "#dayCount", /^Day 1 of 11 ?tomorrow$/);
      await expectText(eve, "#vDays .dh-d", "Thu Dec 10, tomorrow");
    },
  },
  {
    name: "after the trip",
    async run({ page }) {
      await ready(page, { nowMs: ct("2037-12-25T12:00:00") });
      await expectText(page, "#dayCount", /^Day 11 of 11/);
      assert.equal(await page.evaluate(() => [...document.querySelectorAll("#rail .r[data-id]")].every((r) => r.classList.contains("is-done"))), true, "every stop is used");
      assert.equal(await page.evaluate(() => [...document.querySelectorAll("#pager .sq")].every((b) => b.classList.contains("is-done"))), true, "every square is filled");
    },
  },
  {
    name: "a hand-edited Sheet",
    async run({ page }) {
      const backend = makeBackend(WITH_PLAN, { now: NOON12 });
      const stop = backend.fake.tables.Stops[2];
      assert.equal(stop.id, MEIJI);
      Object.assign(stop, { link: "javascript:alert(1)", photo: "javascript:alert(2)", time: "25:00" });
      Object.assign(backend.fake.tables.Days.find((d) => d.date === "2037-12-12"), { line_colour: "green" });
      await ready(page, { backend });
      await page.reload();
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the tickets draw again");
      await expectText(page, row(MEIJI) + " .r-t", "—");
      await openStop(page, MEIJI);
      const bad = await page.evaluate(() => [...document.querySelectorAll("[href], [src]")]
        .map((n) => n.getAttribute("href") || n.getAttribute("src") || "")
        .filter((v) => /^\s*javascript:/i.test(v)));
      assert.deepEqual(bad, []);
      const titles = await page.evaluate((sel) => [...document.querySelectorAll(sel + " .r[data-id] .r-n")].map((n) => n.lastChild.textContent), tk("2037-12-12"));
      assert.deepEqual(titles, ["Lunch in Harajuku", "Shibuya Sky", "Dinner", "Meiji Shrine", "Buy gloves"]);
    },
  },
  {
    name: "a photo that fails to load is not shown",
    async run({ page }) {
      await ready(page, { seed: await seedWithSky({ photo: "https://example.test/missing.jpg" }) });
      await openStop(page, SKY);
      await until(() => page.evaluate((sel) => {
        const img = document.querySelector(sel + " img");
        if (!img) return true;
        const r = img.getBoundingClientRect();
        return getComputedStyle(img).display === "none" || r.height === 0;
      }, PAGE), "no broken image box");
    },
  },
  {
    name: "a photo that loads is shown on the stop's page",
    async run({ page, context }) {
      await context.route("https://example.test/sky.png", (route) => route.fulfill({ status: 200, contentType: "image/png", body: PNG }));
      await ready(page, { seed: await seedWithSky({ photo: "https://example.test/sky.png" }) });
      await openStop(page, SKY);
      await until(() => page.evaluate((sel) => {
        const img = document.querySelector(sel + " img.r-ph");
        return !!img && img.complete && img.naturalWidth > 0 && img.getBoundingClientRect().height > 100;
      }, PAGE), "the photo shows");
    },
  },
  {
    name: "the clock rests while Money is showing",
    async run({ page }) {
      const backend = await ready(page, { nowMs: ct("2037-12-12T13:20:50") });
      await until(async () => (await text(page, row(SKY) + " .r-in")) === "in 10 min", "Sky reads 10 min");
      await page.click('[data-tab="money"]');
      await until(() => page.evaluate(() => document.getElementById("vMoney").classList.contains("is-active")), "Money shows");
      await advance(page, backend, 15000); // 13:21:05, before the first sync
      assert.equal(await text(page, row(SKY) + " .r-in"), "in 10 min", "no tick off screen");
      await page.click('[data-tab="days"]');
      await until(async () => (await text(page, row(SKY) + " .r-in")) === "in 9 min", "back on Days it catches up at once");
    },
  },
  {
    name: "the next stop's line changes in place each minute, and its open page with it, its photo kept",
    async run({ page, context }) {
      await context.route("https://example.test/sky.png", (route) => route.fulfill({ status: 200, contentType: "image/png", body: PNG }));
      const backend = await ready(page, { seed: await seedWithSky({ photo: "https://example.test/sky.png" }) });
      await until(() => has(page, row(SKY), "is-next"), "Sky is next");
      await openStop(page, SKY);
      await until(() => page.evaluate((sel) => !!document.querySelector(sel + " img.r-ph"), PAGE), "Sky's page has its photo");
      await page.evaluate((sel) => {
        document.querySelector('.r[data-id="planstop1203"]').__kept = 1;
        document.querySelector(sel + " img.r-ph").__kept = 1;
      }, PAGE);
      await expectText(page, PAGE + " .sp-nx", "NextLeave by 13:30, in 10 min");
      await advance(page, backend, 60000);
      await until(async () => (await text(page, row(SKY) + " .r-in")) === "in 9 min", "the row's line moves on");
      await expectText(page, PAGE + " .sp-nx", "NextLeave by 13:30, in 9 min");
      const kept = await page.evaluate((sel) => {
        const img = document.querySelector(sel + " img.r-ph");
        return { row: document.querySelector('.r[data-id="planstop1203"]').__kept === 1, img: !!img && img.__kept === 1 };
      }, PAGE);
      assert.deepEqual(kept, { row: true, img: true });
      assert.deepEqual(await openRows(page), [SKY], "the page stays open");
    },
  },
  {
    name: "a photo that failed is not asked for again",
    async run({ page }) {
      const MISSING = "https://example.test/missing.jpg";
      let asked = 0;
      page.on("request", (req) => { if (req.url() === MISSING) asked++; });
      const backend = await ready(page, { seed: await seedWithSky({ photo: MISSING }) });
      await openStop(page, SKY);
      await until(() => page.evaluate((sel) => !document.querySelector(sel + " img"), PAGE), "the broken photo is gone");
      assert.equal(asked, 1);
      // Watch for any photo drawn again while the minute and two syncs pass.
      await page.evaluate(() => {
        globalThis.__photos = 0;
        new MutationObserver((ms) => {
          for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches("img.r-ph") || n.querySelector("img.r-ph"))) globalThis.__photos++;
        }).observe(document.getElementById("stopPage"), { childList: true, subtree: true });
      });
      await advance(page, backend, 60000);
      await advance(page, backend, 20000);
      await advance(page, backend, 20000);
      await until(async () => (await text(page, row(SKY) + " .r-in")) === "in 9 min", "the minutes passed");
      await expectText(page, PAGE + " .sp-nx", "NextLeave by 13:30, in 9 min");
      assert.equal(await page.evaluate(() => globalThis.__photos), 0, "no photo drawn again");
      assert.equal(await count(page, PAGE + " .r-ph"), 0);
      assert.equal(asked, 1, "asked for once");
    },
  },
  {
    name: "back after a night away, on today's ticket",
    async run({ page }) {
      const backend = await ready(page, { nowMs: ct("2037-12-12T23:40:00") });
      await expectText(page, "#dayCount", /^Day 3 of 11 ?today$/);
      await setHidden(page, true);
      await advance(page, backend, 50 * 60000);
      await setHidden(page, false);
      await expectText(page, "#dayCount", /^Day 4 of 11 ?today$/);
      await until(async () => (await inView(page)) === "2037-12-13", "Dec 13 is in view");
    },
  },
  {
    name: "back on Days after a night on Money, on today's ticket",
    async run({ page }) {
      const backend = await ready(page, { nowMs: ct("2037-12-12T23:40:00") });
      await expectText(page, "#dayCount", /^Day 3 of 11 ?today$/);
      await page.click('[data-tab="money"]');
      await until(() => page.evaluate(() => document.getElementById("vMoney").classList.contains("is-active")), "Money shows");
      await advance(page, backend, 50 * 60000);
      await page.click('[data-tab="days"]');
      await expectText(page, "#dayCount", /^Day 4 of 11 ?today$/);
      await until(async () => (await inView(page)) === "2037-12-13", "Dec 13 is in view");
    },
  },
  {
    name: "opened on Money, Days first tapped the next day, on today's ticket",
    async run({ page }) {
      const backend = await open(page, { seed: WITH_PLAN, tab: "money", nowMs: ct("2037-12-12T23:40:00") });
      await until(() => page.evaluate(() => document.getElementById("vMoney").classList.contains("is-active")), "Money shows");
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the tickets draw");
      await advance(page, backend, 50 * 60000);
      await page.click('[data-tab="days"]');
      await expectText(page, "#dayCount", /^Day 4 of 11 ?today$/);
      await until(async () => (await inView(page)) === "2037-12-13", "Dec 13 is in view");
    },
  },
  {
    name: "back the same day, the ticket in view stays",
    async run({ page }) {
      const backend = await ready(page);
      await page.click("#pager .sq:nth-child(6)");
      await until(async () => (await inView(page)) === "2037-12-15", "Dec 15 is in view");
      await setHidden(page, true);
      await advance(page, backend, 60 * 60000);
      await setHidden(page, false);
      await advance(page, backend, 1000);
      await expectText(page, "#dayCount", /^Day 6 of 11/);
      assert.equal(await inView(page), "2037-12-15");
    },
  },
];
