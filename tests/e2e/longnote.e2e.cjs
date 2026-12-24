// 2026-12-24 (R6): a note the planner wrote can be up to 1000 letters, with
// line breaks and a long unbroken word (a pasted link). The stop's page shows
// it whole under Note, wrapped inside the page at 350 px wide: nothing cut
// off, clamped or running past the edge, and the page never scrolls sideways.
// The plan is tests/fixtures/plan.json; 13:20 on Dec 12 in Chicago. Every
// word is made up.

const assert = require("node:assert/strict");
const { WITH_PLAN, NOON12, open, until, openStop, stopPageOf } = require("./helpers.cjs");

const SKY = "planstop1203";
const LONG_WORD = "https://example.test/" + "averyverylongpathsegment".repeat(4);
const NOTE = ("Meet at the made-up side door by the lake. Bring the gloves. " + LONG_WORD + "\nSecond line: the planner's own words go on for a while here. ").repeat(5).slice(0, 1000).trim();

module.exports = [
  {
    name: "a 1000-letter planner note shows whole and wrapped on the stop's page at 350 px",
    viewport: { width: 350, height: 760 },
    async run({ page }) {
      const seed = JSON.parse(JSON.stringify(WITH_PLAN));
      seed.stops.find((s) => s.id === SKY).note = NOTE;
      await open(page, { seed, nowMs: NOON12, tab: "days", own: "Aron" });
      await until(() => page.evaluate((id) => !!document.querySelector('#rail .r[data-id="' + id + '"] .r-b'), SKY), "the stop is drawn");
      await openStop(page, SKY);
      const got = await page.evaluate((sel) => {
        const box = document.querySelector(sel);
        const dts = [...box.querySelectorAll(".sp-facts dt")];
        const dt = dts.find((d) => d.textContent === "Note");
        const dd = dt && dt.nextElementSibling;
        const r = dd.getBoundingClientRect();
        const cs = getComputedStyle(dd);
        const wide = [...box.querySelectorAll("*")].filter((n) => n.getBoundingClientRect().right > innerWidth + 0.5).map((n) => n.tagName + "." + n.className);
        return {
          text: dd.textContent.replace(/[\u00a0]/g, " ").replace(/\u2060/g, ""),
          right: r.right,
          fits: dd.scrollWidth <= dd.clientWidth + 1,
          tall: dd.scrollHeight <= dd.clientHeight + 1,
          clamp: cs.webkitLineClamp,
          overflow: cs.overflow,
          ellipsis: cs.textOverflow,
          width: innerWidth,
          sideways: document.documentElement.scrollWidth > innerWidth + 1 || box.scrollWidth > box.clientWidth + 1,
          wide,
        };
      }, stopPageOf(SKY));
      assert.equal(got.text.replace(/\s+/g, " "), NOTE.replace(/\s+/g, " "), "the whole note, nothing cut off");
      assert.ok(got.right <= got.width, "the note stays inside the page: right edge " + got.right);
      assert.equal(got.fits, true, "no line runs past the note's own box");
      assert.equal(got.tall, true, "no line hidden below the note's box");
      assert.ok(got.clamp === "none" || got.clamp === "", "never clamped");
      assert.notEqual(got.ellipsis, "ellipsis");
      assert.equal(got.sideways, false, "the page never scrolls sideways");
      assert.deepEqual(got.wide, [], "nothing on the stop's page runs past the edge");
    },
  },
];
