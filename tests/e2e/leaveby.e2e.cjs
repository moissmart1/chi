// Leave by, from where you are (location build, item 5). Shibuya Sky (14:00,
// next at 13:20 on Dec 12) is given coordinates; the phone is stood in 1.2 km
// north of it: 0.7 mi along the grid, 18 minutes on foot at a winter 70 m a
// minute. With a usable position within a mile the stop shows the From here
// line and the leave line from the walking minutes; otherwise (off, refused,
// stale, rough, far) today's line, unchanged.

const assert = require("node:assert/strict");
const fs = require("fs");
const { tok, WITH_PLAN, open, advance, until, text } = require("./helpers.cjs");
const { geoStub, leaks } = require("./geostub.cjs");

const SHOTS = require("./shots.cjs")("loc");
const shot = async (page, name) => {
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: SHOTS + "/" + name + ".png" });
};
const SKY = "planstop1203";
const SKYAT = { lat: 35.6584421, lng: 139.7022205 };
const north = (m) => ({ lat: SKYAT.lat + m / 111195, lng: SKYAT.lng });
const row = (id) => '.r[data-id="' + id + '"]';
const jp = (hhmm) => Date.parse("2037-12-12T" + hhmm + ":00-06:00");

function seed() {
  const s = JSON.parse(JSON.stringify(WITH_PLAN));
  Object.assign(s.stops.find((x) => x.id === SKY), { lat: String(SKYAT.lat), lng: String(SKYAT.lng) });
  return s;
}
async function ready(page, { geo = {}, at = "13:20", where = "on", ...opts } = {}) {
  await geoStub(page, { ...north(1200), ...geo });
  const consoleText = [];
  page.on("console", (m) => consoleText.push(m.text()));
  const backend = await open(page, { seed: seed(), tab: "days", nowMs: jp(at), storage: where ? { "chi.where": where } : {}, ...opts });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the tickets draw");
  backend.consoleText = consoleText;
  return backend;
}
const hereLine = (page) => page.evaluate((sel) => {
  const fx = document.querySelector(sel + " .r-fx.at");
  return fx ? { box: fx.querySelector(".here").textContent, dist: fx.querySelector(".dist").textContent.replace(/\u00a0/g, " ") } : null;
}, row(SKY));
// Version 13 prints the next stop's line in two parts, "Leave by 13:42" in red and "in 22 min" after it
// (js/daypage.js leaveParts); read together they are the sentence the row said before.
const lead = (page) => page.evaluate((sel) => {
  const r = document.querySelector(sel);
  const lv = r && r.querySelector(".r-lv");
  if (!lv) return null;
  const rest = r.querySelector(".r-in") ? r.querySelector(".r-in").textContent : "";
  const main = lv.textContent;
  return (main ? main + (rest ? ", " + rest : "") : "Next" + (rest ? ", " + rest : "")) + ".";
}, row(SKY));

const SIZES = [
  { tag: "393", viewport: { width: 393, height: 852 } },
  { tag: "320", viewport: { width: 320, height: 568 } },
  { tag: "844-sideways", viewport: { width: 844, height: 390 } },
  { tag: "1440-wide", viewport: { width: 1440, height: 900 }, mobile: false },
];

module.exports = [
  ...SIZES.map(({ tag, viewport, mobile }) => ({
    name: "on time, from where you are, at " + tag,
    viewport,
    mobile,
    async run({ page }) {
      const backend = await ready(page);
      await until(async () => (await lead(page)) === "Leave by 13:42, in 22 min.", "the leave line from the walk");
      assert.deepEqual(await hereLine(page), { box: "From here", dist: "0.7 mi · 18 min walk" });
      const lay = await page.evaluate((sel) => {
        const r = document.querySelector(sel);
        const fx = r.querySelector(".r-fx.at").getBoundingClientRect();
        // Version 13: no "Fixed time" line on the row (the day's sentence names fixed times); the line stands under the name.
        const fixed = r.querySelector(".r-n").getBoundingClientRect();
        const s = r.querySelector(".r-s").getBoundingClientRect();
        const tk = r.closest(".tk").getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(r.querySelector(".r-fx.at .dist"));
        const words = [...range.getClientRects()].map((x) => x.right);
        const rows = r.closest(".rows");
        const edge = rows.getBoundingClientRect().right - parseFloat(getComputedStyle(rows).paddingRight);
        const lines = new Set([...range.getClientRects()].map((x) => Math.round(x.top))).size;
        return { underFixed: fx.top >= fixed.bottom - 0.5, aboveLead: fx.bottom <= s.top + 0.5, inside: Math.max(...words) <= edge + 0.5, lines, words, edge, sw: document.documentElement.scrollWidth, vw: innerWidth };
      }, row(SKY));
      assert.ok(lay.underFixed && lay.aboveLead && lay.inside && lay.sw <= lay.vw, JSON.stringify(lay));
      // Two lines on a 320 phone, broken only after the dot (hereRow's no-break spaces), in both looks: in look C1 the
      // next stop's panel stands on the page's gutter since version 12 (one left edge), 20 px narrower than before.
      // Version 13: the next stop's lines run the page's full width (no time column beside them), so at 320 the line
      // fits on one; it may still break (only after the dot), never more than two.
      if (tag === "320") assert.ok(lay.lines <= 2, "at most two lines on a 320 phone: " + JSON.stringify(lay));
      else assert.equal(lay.lines, 1, "one line as drawn: " + JSON.stringify(lay));
      await page.evaluate((sel) => document.querySelector(sel).scrollIntoView({ block: "center" }), row(SKY));
      await shot(page, "1-leave-on-time-" + tag);
      assert.deepEqual(await leaks(page, backend), []);
      assert.equal(backend.consoleText.some((t) => t.includes("35.6") || t.includes("139.7")), false, "nothing logged");
    },
  })),
  {
    name: "cutting it close, then late in the warning ink, as the minutes pass",
    async run({ page }) {
      const backend = await ready(page);
      await until(async () => (await lead(page)) === "Leave by 13:42, in 22 min.", "on time");
      await page.evaluate((sel) => { document.querySelector(sel).__kept = 1; }, row(SKY));
      await advance(page, backend, 17 * 60000); // 13:37
      await until(async () => (await lead(page)) === "Leave now. 5 min to spare.", "close");
      await advance(page, backend, 9 * 60000); // 13:46
      await until(async () => (await lead(page)) === "About 4 min late. Leave now.", "late");
      assert.equal(await page.evaluate((sel) => getComputedStyle(document.querySelector(sel + " .r-lv")).color, row(SKY)), tok("--warn"), "the warning ink (--warn)");
      assert.equal(await page.evaluate((sel) => document.querySelector(sel).__kept === 1, row(SKY)), true, "the row is patched, not redrawn");
      await page.evaluate((sel) => document.querySelector(sel).scrollIntoView({ block: "center" }), row(SKY));
      await shot(page, "1-leave-late");
      // At 14:00 the stop has started: today's Now.
      await advance(page, backend, 14 * 60000); // 14:00
      await until(async () => (await lead(page)) === "Now.", "started");
      assert.equal(await hereLine(page), null);
    },
  },
  ...[
    ["off", { where: "off" }],
    ["not asked yet", { where: null }],
    ["refused", { geo: { mode: "refused" } }],
    ["stale (4 minutes old)", { geo: { ageMs: 4 * 60000 } }],
    ["rough (500 m)", { geo: { accuracy: 500 } }],
    ["far (5 km away)", { geo: north(5000) }],
    ["no answer from the phone", { geo: { mode: "silent" } }],
  ].map(([what, opts]) => ({
    name: "falls back to today's line: " + what,
    async run({ page }) {
      await ready(page, opts);
      await new Promise((r) => setTimeout(r, 120));
      assert.equal(await lead(page), "Leave by 13:30, in 10 min.");
      assert.equal(await hereLine(page), null);
      assert.equal(await page.evaluate(() => document.querySelectorAll("#rail .r .here:not(.is-off), #rail .r-lv.is-late").length), 0); // "From here? Turn on" (Q4 C) is the not-on line, not a position
      if (what.startsWith("stale")) await shot(page, "1-leave-fallback-stale");
    },
  })),
  {
    name: "the position going away puts today's line back",
    async run({ page }) {
      const backend = await ready(page);
      await until(async () => (await lead(page)) === "Leave by 13:42, in 22 min.", "on time");
      await page.evaluate(() => window.__geoSet({ mode: "silent" }));
      // No new position comes: after 3 minutes the old one is not used.
      await advance(page, backend, 3 * 60000 + 1000);
      await until(async () => (await lead(page)) === "Leave by 13:30, in 7 min.", "today's line, a little later");
      assert.equal(await hereLine(page), null);
    },
  },
];
