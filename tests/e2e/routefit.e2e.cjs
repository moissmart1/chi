const assert = require("node:assert/strict");
const { SEED, open } = require("./helpers.cjs");
const fixture = require("../fixtures/dec9.json");

module.exports = [{
  name: "both station names fit on one line on either side of the arrow at 320 px",
  viewport: { width: 320, height: 640 },
  async run({ page }) {
    await open(page, { seed: { ...SEED, ...fixture }, tab: "days",
      nowMs: Date.parse("2037-12-09T07:00:00-05:00"), storage: { "chi.where": "off" } });
    const route = page.locator('#rail .pg[data-date="2037-12-09"] .tk-route');
    await route.waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    // Version 13: the title is the two names with a red arrow between them, in running print (.tk-route > .tk-arr).
    // It may wrap, but neither name breaks in the middle and nothing runs off the side.
    const names = await route.evaluate(el => {
      const box = el.getBoundingClientRect();
      return [...el.childNodes].filter((n) => n.nodeType === 3).map((t) => {
        const range = document.createRange();
        range.selectNodeContents(t);
        const rects = [...range.getClientRects()];
        return { text: t.textContent, lines: rects.length, inside: rects.every((r) => r.left >= box.left - 0.5 && r.right <= box.right + 0.5 && r.right <= innerWidth) };
      });
    });
    assert.deepEqual(names, ["Lakeport", "Tokyo"].map(text => ({ text, lines: 1, inside: true })));
    assert.equal(await route.evaluate(el => !!el.querySelector(".tk-arr")), true, "the arrow is between them");
  },
}];
