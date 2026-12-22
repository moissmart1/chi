// The Today key on Days (Mo, 2026-12-12, look A): a white "Today" key after the All days mark, only while another day is in view.
// The plan is tests/fixtures/plan.json (Dec 10 to 20), eleven days; today is Day 3. Every name is made up.

const assert = require("node:assert/strict");
const helpers = require("./helpers.cjs");
const { WITH_PLAN, NOON12, makeBackend, until, railOn, expectText } = helpers;
// These open without the look layer (the transfer look) but for the cases that measure where the key stands:
// those open the newspaper's head (version 13), the look every phone has.
const open = (page, o = {}) => helpers.open(page, { look: false, ...o });

const DEFS = ["Aa", "Bb", "Cc"].map((n, i) => ({ id: "d0" + (i + 1), date: "2037-12-1" + i, name_ja: "試" + (i + 1), name_en: "Test " + n, place: "Place " + n, motif: "crest", ink: "shu", shape: "round" }));
const DAY = 24 * 3600 * 1000;

async function ready(page, { nowMs = NOON12, defs = DEFS, query, look = false } = {}) {
  const backend = makeBackend(WITH_PLAN, { now: nowMs });
  for (const d of defs) backend.fake.tables.StampDefs.push({ ...d });
  await open(page, { backend, nowMs, tab: "days", look });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg").length === 11), "the tickets draw");
  return backend;
}
const pagerAt = (page) => page.evaluate(() => document.getElementById("pager").getBoundingClientRect().top - document.querySelector("#vDays .bar").getBoundingClientRect().top);
const tapSquare = (page, i) => page.$eval('#pager .sq[data-i="' + i + '"]', (b) => b.click());
const keyState = (page) => page.evaluate(() => {
  const k = document.getElementById("todayKey");
  return k ? { hidden: k.hidden, text: k.textContent, dir: k.dataset.dir || null } : null;
});

const cases = [];
for (const [w, h] of [[390, 844], [320, 568]]) {
  cases.push({
    name: "one tap on the Today key comes back to today, at " + w,
    viewport: { width: w, height: h },
    async run({ page }) {
      await ready(page);
      await tapSquare(page, 4);
      await railOn(page, 5);
      const k = await keyState(page);
      assert.ok(k, "#todayKey exists");
      assert.deepEqual(k, { hidden: false, text: "Today", dir: "back" });
      await page.click("#todayKey");
      await railOn(page, 3);
      assert.match(await page.$eval("#dayCount", (c) => c.textContent), /^Day 3 of 11 ?today$/);
      assert.equal((await keyState(page)).hidden, true);
    },
  });
  for (const [day, defs, label] of [[5, DEFS, "Day 5 with the ring"], [1, DEFS, "Day 1 with the ring"], [5, [], "Day 5 without the ring"], [1, [], "Day 1 without the ring"]]) {
    cases.push({
      // Version 13 (the newspaper, the look every phone has): the key stands in the week's line, after the
      // squares and before All days, one line high, its tap target 44 px.
      name: "the Today key fits: " + label + ", at " + w,
      viewport: { width: w, height: h },
      async run({ page }) {
        await ready(page, { defs, look: true });
        const top0 = await pagerAt(page);
        await tapSquare(page, day - 1);
        await railOn(page, day);
        const m = await page.evaluate(() => {
          const r = (e) => e.getBoundingClientRect();
          const k = document.getElementById("todayKey");
          const sp = k.querySelector("span");
          const sq = [...document.querySelectorAll("#pager .sq")].map(r);
          const all = r(document.getElementById("allDaysKey"));
          const kr = r(k), sr = r(sp), pr = r(document.getElementById("pager"));
          const hit = (a, b) => !(a.right <= b.left + 0.5 || a.left >= b.right - 0.5 || a.bottom <= b.top + 0.5 || a.top >= b.bottom - 0.5);
          // The tap target: how far past the key a tap still lands on it, above and below.
          const x = kr.left + kr.width / 2;
          const on = (y) => k.contains(document.elementFromPoint(x, y));
          let up = 0;
          while (up < 20 && on(kr.top - up - 1)) up++;
          let down = 0;
          while (down < 20 && on(kr.bottom + down)) down++;
          return {
            w: Math.round(kr.width), h: Math.round(kr.height) + up + down,
            centres: Math.abs((sr.top + sr.bottom) / 2 - (pr.top + pr.bottom) / 2),
            afterSquares: sq.every((q) => q.right <= sr.left + 0.5),
            // Under 350 px the week's line wraps (css/look-sunday.css): the key then stands under the squares.
            under: sq.every((q) => q.bottom <= sr.top + 0.5),
            beforeAll: sr.right <= all.left + 0.5,
            clearOfSquares: sq.every((q) => !hit(sr, q)),
            side: document.documentElement.scrollWidth <= innerWidth && document.getElementById("vDays").scrollWidth <= document.getElementById("vDays").clientWidth,
            oneLine: sr.height <= 36 && sr.width > 0 && (() => { const g = document.createRange(); g.selectNodeContents(sp); return [...g.getClientRects()].filter((x) => x.width > 0).length === 1; })(),
          };
        });
        assert.ok(m.w >= 44 && m.h >= 44, "tap target " + JSON.stringify(m));
        if (w >= 350) assert.ok(m.centres <= 2 && m.afterSquares, "in the week's line, after the squares " + JSON.stringify(m));
        else assert.ok((m.centres <= 2 && m.afterSquares) || m.under, "after the squares or under them " + JSON.stringify(m));
        assert.equal(m.beforeAll && m.clearOfSquares && m.side && m.oneLine, true, JSON.stringify(m));
        const top1 = await pagerAt(page);
        assert.ok(Math.abs(top1 - top0) <= 1, "the squares' line has not moved " + top1 + " vs " + top0);
      },
    });
  }
}
module.exports = [
  ...cases,
  {
    name: "the Today key points on from a used day",
    async run({ page }) {
      await ready(page);
      await tapSquare(page, 0);
      await railOn(page, 1);
      assert.equal((await keyState(page)).dir, "on");
      assert.match(await page.$eval("#dayCount", (c) => c.textContent), /^Day 1 of 11 ?used$/);
      await page.click("#todayKey");
      await railOn(page, 3);
    },
  },
  {
    name: "the Today key is hidden on today",
    async run({ page }) {
      await ready(page);
      assert.ok(await keyState(page), "#todayKey exists");
      assert.equal((await keyState(page)).hidden, true);
      const c = await page.$eval("#dayCount", (e) => [e.classList.contains("with-key"), e.classList.contains("has-word")]);
      assert.deepEqual(c, [false, false]);
    },
  },
  ...[["before the trip", -14 * DAY], ["after the trip", 14 * DAY]].map(([label, off]) => ({
    name: "no day is today " + label + ": the key stays hidden",
    async run({ page }) {
      await ready(page, { nowMs: NOON12 + off });
      await tapSquare(page, 6);
      await railOn(page, 7);
      assert.ok(await keyState(page), "#todayKey exists");
      assert.equal((await keyState(page)).hidden, true);
    },
  })),
  {
    name: "the key glides like a tap on today's square",
    async run({ page }) {
      await ready(page);
      const place = () => page.evaluate(() => {
        const rail = document.getElementById("rail");
        const pages = rail.querySelectorAll(".pg");
        return rail.scrollLeft / (pages[1].offsetLeft - pages[0].offsetLeft);
      });
      await tapSquare(page, 8);
      await railOn(page, 9);
      // The clock is held, so no frame has drawn yet: a glide is still on the old day, a jump is already on the new one.
      await page.click("#todayKey");
      const afterKey = await place();
      await railOn(page, 3);
      await tapSquare(page, 8);
      await railOn(page, 9);
      await tapSquare(page, 2);
      const afterSquare = await place();
      await railOn(page, 3);
      // Both start a glide (neither jumps): a frame or two in, the strip is still close to day 9, not on day 3.
      assert.ok(afterKey > 6 && afterSquare > 6, "the key and the square both glide: " + afterKey + " vs " + afterSquare);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await tapSquare(page, 8);
      await railOn(page, 9);
      await page.click("#todayKey");
      assert.ok(Math.abs((await place()) - 2) < 0.05, "with reduced motion the key jumps in the same frame: " + (await place()));
    },
  },
  {
    name: "the key's focus goes to the counter when it hides",
    async run({ page }) {
      await ready(page);
      await tapSquare(page, 4);
      await railOn(page, 5);
      // Safari's Tab skips buttons, so the key is focused directly (its place in the tab order is its place in the head).
      await page.focus("#todayKey");
      assert.equal(await page.evaluate(() => document.activeElement.id), "todayKey");
      await page.keyboard.press("Enter");
      await railOn(page, 3);
      assert.equal(await page.evaluate(() => document.activeElement.id), "dayCount");
    },
  },
  {
    name: "a swipe back to today by hand hides the key",
    async run({ page }) {
      await ready(page);
      await tapSquare(page, 4);
      await railOn(page, 5);
      assert.equal((await keyState(page)).hidden, false);
      await page.waitForTimeout(600); // the jump's own hold on the strip has let go
      await page.evaluate(() => {
        const rail = document.getElementById("rail");
        const pages = rail.querySelectorAll(".pg");
        rail.scrollTo({ left: 2 * (pages[1].offsetLeft - pages[0].offsetLeft), behavior: "auto" });
      });
      await expectText(page, "#dayCount", /^Day 3 of 11/);
      await until(async () => (await keyState(page)).hidden === true, "the key hides when the strip rests on today");
    },
  },
  {
    name: "a glide across today while the key shows and hides still comes to rest squarely on the right day",
    async run({ page }) {
      await ready(page);
      const glideTo = (day) => page.evaluate((d) => {
        const rail = document.getElementById("rail");
        const pages = rail.querySelectorAll(".pg");
        rail.scrollTo({ left: (d - 1) * (pages[1].offsetLeft - pages[0].offsetLeft), behavior: "smooth" });
      }, day);
      // Today (day 3) is crossed both ways, and landed on, by glides of the strip itself.
      for (const [day, want] of [[1, "on"], [5, "back"], [2, "on"], [3, null], [4, "back"], [3, null], [1, "on"]]) {
        await glideTo(day);
        await railOn(page, day, 8000);
        await until(async () => { const k = await keyState(page); return want ? !k.hidden && k.dir === want : k.hidden; }, "the key is right on day " + day);
        await page.waitForTimeout(250);
        await railOn(page, day, 3000); // and it stays squarely there, not re-aimed by a reflow
      }
    },
  },
];
