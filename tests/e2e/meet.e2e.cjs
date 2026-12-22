// On a stop's page (version 13: a stop opens as #stopPage, not in place): Copy meeting details puts the name, time and place on
// the clipboard and pins a note showing exactly that. The plan is
// tests/fixtures/plan.json over the seed; the clock is 13:20 on Dec 12 in Chicago.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { SEED, WITH_PLAN, open, until, text, openStop, closeStop } = require("./helpers.cjs");
const TWELVE = { ...SEED, ...JSON.parse(fs.readFileSync(path.join(__dirname, "..", "fixtures", "dec9.json"), "utf8")) };

const SKY = "planstop1203";
const SKY_TEXT = "Shibuya Sky\nSat Dec 12, 14:00\nMeet: Shibuya Sky";
const row = '.r[data-id="' + SKY + '"]'; // the stop's row on Days
const pg = '#stopPage .sp-in[data-id="' + SKY + '"]'; // the stop's page

async function ready(page, { seed = WITH_PLAN, id = SKY, tickets = 11, nowMs, show = true } = {}) {
  const backend = await open(page, { seed, tab: "days", ...(nowMs ? { nowMs } : {}) });
  await until(() => page.evaluate((n) => document.querySelectorAll("#rail .pg .tk").length === n, tickets), "the tickets draw");
  // Version 13: no stop opens by itself. show false leaves the stop closed, as people find it.
  if (show) await openStop(page, id);
  return backend;
}
// The page's clock is faked: a frame (the note's announcement waits one) comes when it runs.
// The page's key holds still (the same place on two looks in a row), then a tap. A copy may scroll
// the Days view under the page to bring the note into view; the page itself stays where it is.
const tap = async (page) => {
  let last = null;
  await until(async () => {
    const now = await page.evaluate((s) => {
      const k = document.querySelector(s + " .r-msg");
      if (!k) return null;
      const b = k.getBoundingClientRect();
      return [b.left, b.top, b.width, b.height].join(",");
    }, pg);
    const same = now !== null && now === last;
    last = now;
    return same;
  }, "the key holds still");
  await page.click(pg + " .r-msg");
  await page.clock.runFor(60);
};

module.exports = [
  {
    name: "Copy meeting details copies three lines and the note shows the same text",
    async run({ page }) {
      await ready(page);
      assert.equal(await text(page, pg + " .r-msg"), "Copy meeting details");
      await tap(page);
      await until(() => page.evaluate((s) => document.querySelector(s + " .r-msg").classList.contains("is-done"), pg), "the key reads Copied");
      assert.equal(await text(page, pg + " .r-msg"), "Copied ✓");
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      assert.equal(copied, SKY_TEXT);
      assert.equal(await page.evaluate((s) => document.querySelector(s + " .r-memo pre").textContent, pg), SKY_TEXT);
      for (const bad of ["example.test", "http", "Entrance is on floor 14", "Yamanote"]) assert.equal(copied.includes(bad), false, bad);
      assert.match(await text(page, pg + " .r-memo small"), /Only the name, time and place\. No link, ticket or booking number\./);
      // A second tap keeps one note.
      await tap(page);
      assert.equal(await page.evaluate((s) => document.querySelectorAll(s + " .r-memo").length, pg), 1);
      // 44 px to tap, the look of Edit: just above and below the key still hit it. Plain: drawn slimmer than its target
      // (the transfer look), or in look C1 drawn as the whole target itself (brief: keys at least 44 px high).
      const hit = await page.evaluate((s) => {
        const b = document.querySelector(s + " .r-msg");
        const r = b.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const at = (y) => document.elementFromPoint(x, y);
        const edit = document.querySelector(s + " .r-edit").getBoundingClientRect();
        const bl = at(r.bottom + 5);
        return { above: b.contains(at(r.top - 5)), below: b.contains(bl) || (bl && bl.outerHTML.slice(0, 80)), plain: r.height < 40 || (getComputedStyle(document.documentElement).getPropertyValue("--look").trim() === "sunday" && r.height >= 44), sameAsEdit: Math.abs(r.height - edit.height) < 1 };
      }, pg);
      assert.deepEqual(hit, { above: true, below: true, plain: true, sameAsEdit: true });
      // The note stands after the caption that belongs to Directions.
      assert.equal(await page.evaluate((s) => document.querySelector(s + " .r-why").nextElementSibling.classList.contains("r-memo"), pg), true);
      assert.equal(await page.evaluate((s) => document.querySelector(s + " .r-msg").hasAttribute("aria-label"), pg), false);
      if (process.env.MAT_TAB_SHOTS) {
        await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: "center" }), pg + " .r-memo");
        await page.screenshot({ path: process.env.MAT_TAB_SHOTS + "/built-132-copied.png" });
      }
    },
  },
  {
    name: "the note goes when the stop is closed",
    async run({ page }) {
      await ready(page);
      await tap(page);
      await until(() => page.evaluate((s) => !!document.querySelector(s + " .r-memo"), pg), "the note");
      await closeStop(page);
      assert.equal(await page.evaluate(() => !!document.querySelector(".r-memo")), false, "the note went with the page");
      await openStop(page, SKY); // opened again: no note
      assert.equal(await page.evaluate((s) => !!document.querySelector(s + " .r-memo"), pg), false);
    },
  },
  {
    name: "it still copies with the backend unreachable",
    async run({ page }) {
      const backend = await ready(page);
      backend.failWith = "network";
      await tap(page);
      await until(() => page.evaluate((s) => document.querySelector(s + " .r-msg").classList.contains("is-done"), pg), "the key reads Copied");
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), SKY_TEXT);
    },
  },
  {
    name: "with the clipboard refused the note says to press and hold",
    async run({ page }) {
      await ready(page);
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", { configurable: true, get: () => ({ writeText: () => Promise.reject(new Error("no")) }) });
        document.execCommand = () => false;
      });
      await tap(page);
      await until(() => page.evaluate((s) => !!document.querySelector(s + " .r-memo"), pg), "the note");
      assert.match(await text(page, pg + " .r-memo-h"), /Couldn’t copy\. Press and hold the text to copy it/);
      assert.equal(await page.evaluate((s) => document.querySelector(s + " .r-msg").classList.contains("is-done"), pg), false);
      assert.equal(await page.evaluate((s) => document.querySelector(s + " .r-memo pre").textContent, pg), SKY_TEXT);
      assert.equal(await page.evaluate((s) => getComputedStyle(document.querySelector(s + " .r-memo pre")).userSelect, pg), "text");
    },
  },
  {
    name: "320 px wide the keys wrap and the note fits",
    viewport: { width: 320, height: 700 },
    async run({ page }) {
      await ready(page);
      await tap(page);
      await until(() => page.evaluate((s) => !!document.querySelector(s + " .r-memo"), pg), "the note");
      const fit = await page.evaluate((s) => {
        const m = document.querySelector(s + " .r-memo").getBoundingClientRect();
        const t = document.getElementById("stopPage").getBoundingClientRect(); // the stop's page holds the note now, not the day's ticket
        return { in: m.left >= t.left - 1 && m.right <= t.right + 1, wide: document.documentElement.scrollWidth <= 320 };
      }, pg);
      assert.deepEqual(fit, { in: true, wide: true });
    },
  },
  {
    name: "an eve stop (Dec 8, New York) copies with its zone",
    async run({ page }) {
      await ready(page, { seed: TWELVE, id: "dec9stop0801", tickets: 12, nowMs: Date.parse("2037-12-08T12:00:00-05:00") });
      await page.click('#stopPage .sp-in[data-id="dec9stop0801"] .r-msg');
      await until(() => page.evaluate(() => !!document.querySelector("#stopPage .r-memo")), "the note");
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      assert.equal(copied.split("\n")[1], "Tue Dec 8, 17:10 (New York time)");
    },
  },
  {
    name: "a click and a selection inside the note leave the stop open",
    async run({ page }) {
      await ready(page);
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", { configurable: true, get: () => ({ writeText: () => Promise.reject(new Error("no")) }) });
        document.execCommand = () => false;
      });
      await tap(page);
      await until(() => page.evaluate((s) => !!document.querySelector(s + " .r-memo"), pg), "the note");
      await page.click(pg + " .r-memo pre");
      const box = await page.locator(pg + " .r-memo pre").boundingBox();
      await page.mouse.move(box.x + 2, box.y + 4);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width - 4, box.y + box.height - 4);
      await page.mouse.up();
      assert.equal(await page.evaluate((s) => !!document.querySelector(s) && !document.getElementById("stopPage").hidden && !!document.querySelector(s + " .r-memo"), pg), true, "the stop's page is still open with its note");
      assert.notEqual(await page.evaluate(() => String(getSelection())), "");
    },
  },
  {
    name: "a copy refused right after one that worked puts the key back",
    async run({ page }) {
      await ready(page);
      await tap(page);
      await until(() => page.evaluate((s) => document.querySelector(s + " .r-msg").classList.contains("is-done"), pg), "Copied");
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", { configurable: true, get: () => ({ writeText: () => Promise.reject(new Error("no")) }) });
        document.execCommand = () => false;
      });
      await tap(page);
      await until(() => page.evaluate((s) => !document.querySelector(s + " .r-msg").classList.contains("is-done"), pg), "the key is back");
      assert.equal(await text(page, pg + " .r-msg"), "Copy meeting details");
      await until(() => page.evaluate((s) => /Couldn’t copy/.test(document.querySelector(s + " .r-memo-t").textContent), pg), "the note says so");
    },
  },
  // ---- #152 C: Lost? Send the meeting spot, on the closed row of the stop the group is out for ----
  ...[[390, 844], [320, 568]].map(([width, height]) => ({
    name: "(#152 C) at " + width + ": 13:20, the Sky deck at 14:00: the Lost line on its closed row only; a tap opens the stop and copies the meeting spot",
    viewport: { width, height },
    async run({ page }) {
      await ready(page, { show: false }); // closed, as people find it
      await page.evaluate(() => { Object.defineProperty(navigator, "share", { configurable: true, value: undefined }); }); // the old path: copy
      assert.equal(await page.evaluate(() => document.getElementById("stopPage").hidden), true, "no page is open");
      assert.equal(await page.locator("#rail .r-lost").count(), 1, "one line on the whole rail");
      assert.equal(await text(page, row + " .r-lost"), "Meet at Shibuya SkyLost? Send this to the chat");
      assert.equal(await page.getAttribute(row + " .r-lost", "aria-label"), "Meet at Shibuya Sky. Lost? Send this to the chat", "holds the visible words (voice control)");
      const look = await page.evaluate((s) => {
        const r = document.querySelector(s);
        const l = r.querySelector(".r-lost");
        const b = l.getBoundingClientRect();
        const t = r.closest(".tk").getBoundingClientRect();
        return { own: l.parentElement === r && !l.closest(".r-b"), tall: b.height >= 44, inside: b.left >= t.left - 0.5 && b.right <= t.right + 0.5, lines: l.querySelector("small").getClientRects().length <= (innerWidth === 320 ? 2 : 1), sideways: document.documentElement.scrollWidth > innerWidth };
      }, row);
      assert.deepEqual(look, { own: true, tall: true, inside: true, lines: true, sideways: false });
      if (process.env.MAT_TAB_SHOTS) await page.screenshot({ path: process.env.MAT_TAB_SHOTS + "/152-C-" + width + ".png" });
      await page.click(row + " .r-lost");
      await page.clock.runFor(60);
      await until(() => page.evaluate((s) => !!document.querySelector(s), pg), "the stop's page opens");
      await until(() => page.evaluate((s) => !!document.querySelector(s + " .r-memo"), pg), "the note");
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), SKY_TEXT);
      assert.equal(await page.evaluate((s) => document.querySelector(s + " .r-memo pre").textContent, pg), SKY_TEXT);
      // A second tap, on the page's own Lost? line (the day under the page cannot be reached), copies again and leaves the stop open.
      await page.click(pg + " .r-lost");
      await page.clock.runFor(60);
      assert.equal(await page.evaluate((s) => !!document.querySelector(s) && !document.getElementById("stopPage").hidden, pg), true);
      assert.equal(await page.evaluate((s) => document.querySelectorAll(s + " .r-memo").length, pg), 1);
    },
  })),
  {
    name: "(#152 A) with navigator.share the tap shares the meeting text and the row stays shut; a cancelled share says nothing",
    async run({ page }) {
      await ready(page, { show: false });
      await page.evaluate(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.reject(new DOMException("cancelled", "AbortError")); }; });
      await page.click(row + " .r-lost");
      await page.clock.runFor(60);
      assert.deepEqual(await page.evaluate(() => window.__shared), [{ text: SKY_TEXT }]);
      assert.equal(await page.evaluate(() => !document.getElementById("stopPage").hidden || !!document.querySelector(".r-memo")), false, "no page opens, nothing copied");
    },
  },
  {
    name: "(#152 A) a note's meet at: line is the spot printed on the Lost? line and shared",
    async run({ page }) {
      const seed = { ...WITH_PLAN, stops: WITH_PLAN.stops.map((x) => (x.id === SKY ? { ...x, note: "Bring cash. meet at: Made-up North Exit. Then up." } : x)) };
      await ready(page, { seed, show: false });
      await until(() => page.evaluate((s) => document.getElementById("stopPage").hidden && !!document.querySelector(s + " .r-lost"), row), "closed with the line");
      assert.equal(await text(page, row + " .r-lost"), "Meet at Made-up North ExitLost? Send this to the chat");
    },
  },
  {
    name: "(#152 A) a long spot keeps to two lines",
    viewport: { width: 320, height: 568 },
    async run({ page }) {
      const seed = { ...WITH_PLAN, stops: WITH_PLAN.stops.map((x) => (x.id === SKY ? { ...x, place: "The far north side of the big square beside the tall glass tower with the clock, second gate after the fountain, left of the kiosk" } : x)) };
      await ready(page, { seed, show: false });
      await until(() => page.evaluate((s) => !!document.querySelector(s + " .r-lost"), row), "the line");
      const r = await page.evaluate((s) => { const st = document.querySelector(s + " .r-lost strong"); const lh = parseFloat(getComputedStyle(st).lineHeight); return { lines: Math.round(st.getBoundingClientRect().height / lh), sideways: document.documentElement.scrollWidth > innerWidth }; }, row);
      assert.deepEqual(r, { lines: 2, sideways: false });
    },
  },
  {
    name: "(#152 C) 14:30, the Sky deck under way (#188 B: Lost? for the first hour): its row is dimmed but the Lost line is not; 12:00 (lunch, no place, next): no line at all",
    async run({ page }) {
      await open(page, { seed: WITH_PLAN, tab: "days", nowMs: Date.parse("2037-12-12T14:30:00-06:00") });
      await until(() => page.evaluate((s) => !!document.querySelector(s + " .r-lost"), row), "the Lost line on the Sky deck");
      const dim = await page.evaluate((s) => {
        const r = document.querySelector(s);
        const op = (n) => Number(getComputedStyle(n).opacity);
        // The name's own dimming: the .r-b's (ours) or the .r-n's inside it (Who paid?, #181 C, when the row also asks).
        const name = op(r.querySelector(".r-b")) * op(r.querySelector(".r-n"));
        const who = r.querySelector(".r-who");
        return { done: r.classList.contains("is-done"), row: op(r), time: op(r.querySelector(".r-t")) >= 0.3 && op(r.querySelector(".r-t")) <= 0.45, name: name >= 0.3 && name <= 0.45, lost: op(r.querySelector(".r-lost")), who: who ? op(who) * op(r.querySelector(".r-b")) : 1 };
      }, row);
      assert.deepEqual(dim, { done: true, row: 1, time: true, name: true, lost: 1, who: 1 });
      assert.equal(await page.locator("#rail .r-lost").count(), 1);
    },
  },
  {
    name: "(#152 C) 12:00: lunch at 12:30 is next and has no place: no Lost line anywhere",
    async run({ page }) {
      await open(page, { seed: WITH_PLAN, tab: "days", nowMs: Date.parse("2037-12-12T12:00:00-06:00") });
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length > 0), "the tickets draw");
      await until(() => page.evaluate(() => !!document.querySelector('.r[data-id="planstop1202"].is-next')), "lunch is next");
      assert.equal(await page.locator("#rail .r-lost").count(), 0);
    },
  },
];
