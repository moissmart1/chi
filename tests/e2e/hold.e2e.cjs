// A card on file (Stops.hold, 2026-12-26, look C): a stop whose booking has a card on file or a paid
// cancellation has a double-ruled "Card on file" box on its row, beside the booking's own single-ruled one,
// and its terms on its page. A look-only link has neither. The plan is tests/fixtures/plan.json at 13:20 on
// Dec 12 in Chicago; every name, number and term here is made up. Pictures only when MAT_HOLD_SHOTS names a folder.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { WITH_PLAN, makeBackend, open, until, text, expectText, stopPageOf, openStop, picturesKept } = require("./helpers.cjs");
const { png } = require("./pictures.cjs");

const D12 = "2037-12-12";
const LUNCH = "planstop1202"; // 12:30, gone by at 13:20
const NEXT = "planstop1203"; // 14:00, today's next
const DINNER = "planstop1204"; // 19:00
const PLAIN = "holdstop0001"; // 20:30, booked, no card on file
const TERMS = "Card on file · US$10 a person if cancelled after 17:00 the day before";
const LABEL = "Card on file";
const KEY = "test-key";

const SHOTS = process.env.MAT_HOLD_SHOTS || "";
async function shot(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  await page.screenshot({ path: path.join(SHOTS, name + ".png") });
}

const as = async (be, action, args) => {
  const r = await be.fake({ key: KEY, actor: "Mika", action, args });
  assert.equal(r.ok, true, r.message);
  return r;
};
// Dinner is the made-up cantina with a card on file; the late show after it is booked with none.
function backend(more = {}) {
  const seed = JSON.parse(JSON.stringify(WITH_PLAN));
  const set = { [DINNER]: { title: "Made-up cantina", booked: true, tkRef: "TEST6K", hold: TERMS }, ...more };
  seed.stops = seed.stops.map((s) => (set[s.id] ? { ...s, ...set[s.id] } : s));
  seed.stops.push({ id: PLAIN, date: D12, time: "20:30", title: "Made-up late show", booked: true, tkRef: "TEST7L" });
  return makeBackend(seed, { now: Date.parse("2037-12-12T13:20:00-06:00") });
}
const ready = (page) => until(() => page.evaluate(() => globalThis.__matTest && globalThis.__matTest.store.state.status === "ready" && document.querySelectorAll("#rail .pg .tk").length === 11), "the tickets draw");
const row = (id) => '#rail .pg[data-date="' + D12 + '"] .r[data-id="' + id + '"]';
const count = (page, sel) => page.locator(sel).count();
const style = (page, sel) => page.evaluate((s) => { const c = getComputedStyle(document.querySelector(s)); return { line: c.borderTopStyle, width: c.borderTopWidth, ink: c.color, edge: c.borderTopColor }; }, sel);
const box = (page, sel) => page.evaluate((s) => { const b = document.querySelector(s).getBoundingClientRect(); return { x: b.left, r: b.right, y: b.top, b: b.bottom, h: b.height }; }, sel);
// No piece of the marker without its words, or on a stop with no terms.
const strays = (page) => page.evaluate(() => {
  const holds = new Set(globalThis.__matTest.store.state.stops.filter((s) => s.hold).map((s) => s.id));
  return [...document.querySelectorAll("#rail .r")].filter((r) => r.querySelectorAll(".r-hold").length !== (holds.has(r.dataset.id) ? 1 : 0) || r.querySelectorAll(".r-holdl").length !== r.querySelectorAll(".r-holdl > .r-hold").length).map((r) => r.dataset.id);
});

const cases = [];
for (const [tag, viewport] of [["393", { width: 393, height: 852 }], ["320", { width: 320, height: 568 }]]) {
  cases.push({
    name: tag + ": the stop with a card on file has one double-ruled box beside Booked, the plain booking none; its page has the terms, the label once",
    viewport,
    async run({ page }) {
      await open(page, { backend: backend(), tab: "days" });
      await ready(page);
      await expectText(page, row(DINNER) + " .r-hold", LABEL);
      assert.equal(await count(page, row(DINNER) + " .r-hold"), 1);
      assert.equal(await count(page, row(PLAIN) + " .r-hold"), 0);
      assert.equal(await count(page, ".tk-mark .r-hold, .tk-mark.r-hold"), 0, "never part of the ticket mark");
      assert.deepEqual(await strays(page), []);
      // Told from Booked without colour: a double rule against a single one, and its own words.
      const hold = await style(page, row(DINNER) + " .r-hold");
      assert.deepEqual([hold.line, hold.width], ["double", "3px"]);
      assert.equal((await style(page, row(DINNER) + " .bk-mark")).line, "solid");
      // Side by side, in one line, inside the row.
      const a = await box(page, row(DINNER) + " .bk-mark");
      const b = await box(page, row(DINNER) + " .r-hold");
      const r = await box(page, row(DINNER));
      assert.ok(b.x >= a.r + 7 && Math.abs((a.y + a.b) / 2 - (b.y + b.b) / 2) < 1.5 && b.r <= r.r, JSON.stringify([a, b, r]));
      await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: "center" }), row(DINNER));
      await shot(page, "days-" + tag);
      await openStop(page, DINNER);
      await expectText(page, stopPageOf(DINNER) + " .sp-hold", TERMS);
      assert.equal(await page.evaluate((s) => document.querySelector(s).textContent.split("Card").length - 1, stopPageOf(DINNER) + " .sp-hold"), 1, "the label once");
      assert.equal((await style(page, stopPageOf(DINNER) + " .sp-hold")).line, "double");
      assert.equal(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), true);
      await shot(page, "stop-page-" + tag);
      await openStop(page, PLAIN);
      assert.equal(await count(page, stopPageOf(PLAIN) + " .sp-hold"), 0);
    },
  });
}

cases.push({
  name: "in the Next block, on a row gone by, and with a ticket picture: the box keeps its own line, its ink follows the row's",
  async run({ page }) {
    const be = backend({ [NEXT]: { hold: TERMS }, [LUNCH]: { tkRef: "TEST-1230", hold: TERMS } });
    await as(be, "addTicket", { ticket: { id: "tkhold000001", stop: NEXT, who: "", seat: "", page: 1, mime: "image/png", w: 120, h: 120, data: png(120, 120, 41) } });
    await open(page, { backend: be, tab: "days" });
    await ready(page);
    await picturesKept(page, [NEXT]);
    assert.equal(await count(page, row(NEXT) + ".is-next"), 1);
    assert.equal(await count(page, row(NEXT) + " .r-holdl .tk-mark"), 0, "the ticket's line stands over the box");
    const mark = await box(page, row(NEXT) + " .tk-mark");
    const hold = await box(page, row(NEXT) + " .r-hold");
    assert.ok(hold.y >= mark.b, JSON.stringify([mark, hold]));
    assert.equal(await count(page, row(LUNCH) + ".is-done"), 1);
    const gone = await style(page, row(LUNCH) + " .r-hold");
    const booked = await style(page, row(LUNCH) + " .bk-mark");
    assert.deepEqual([gone.ink, gone.edge], [booked.ink, booked.edge], "the grey of the booking's box");
    assert.notEqual(gone.ink, (await style(page, row(DINNER) + " .r-hold")).ink);
    await shot(page, "next-and-done");
  },
});

cases.push({
  name: "a stop given, then relieved of, its terms while the app is open: the box and a booking beside it come and go",
  async run({ page }) {
    const be = backend({ [DINNER]: { title: "Made-up cantina" } });
    await open(page, { backend: be, tab: "days" });
    await ready(page);
    assert.equal(await count(page, "#rail .r-hold"), 0);
    const fresh = () => page.evaluate(() => globalThis.__matTest.store.refresh());
    await as(be, "updateStop", { id: DINNER, patch: { hold: TERMS } });
    await fresh();
    await until(async () => (await count(page, row(DINNER) + " .r-hold")) === 1, "the box comes");
    // The booking's number comes after it: the two stand together.
    await as(be, "updateStop", { id: DINNER, patch: { tkRef: "TEST6K" } });
    await fresh();
    await until(async () => (await count(page, row(DINNER) + " .r-holdl > .bk-mark + .r-hold")) === 1, "the booking stands beside it");
    await as(be, "updateStop", { id: DINNER, patch: { hold: "" } });
    await fresh();
    await until(async () => (await count(page, "#rail .r-hold")) === 0, "the box goes");
    await expectText(page, row(DINNER) + " .tk-mark", "Booked · TEST6K");
  },
});

cases.push({
  name: "a look-only link: no box, no terms, and the terms are not on the phone",
  async run({ page }) {
    await open(page, { backend: backend(), viewer: "Nana", tab: "days" });
    await ready(page);
    assert.equal(await count(page, "#rail .r-hold, #rail .r-holdl"), 0);
    await openStop(page, DINNER);
    assert.equal(await text(page, stopPageOf(DINNER) + " .sp-name"), "Made-up cantina");
    assert.equal(await count(page, "#stopPage .sp-hold"), 0);
    const held = await page.evaluate(() => JSON.stringify(globalThis.__matTest.store.state) + document.documentElement.outerHTML + JSON.stringify({ ...localStorage }));
    assert.equal(held.includes("US$10 a person"), false);
  },
});

module.exports = cases;
