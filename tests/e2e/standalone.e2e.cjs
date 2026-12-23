// The app fills the window on a Home Screen icon of either kind and in a browser tab (css/base.css).
// This browser cannot be put in Home Screen mode: tests/standalone-height.test.js works the sums out,
// and both kinds of icon were looked at on an iPhone simulator (iOS 26.5, 2026-12-23).

const assert = require("node:assert/strict");
const { SEED, NOON12, open, until } = require("./helpers.cjs");

const SHORT = { width: 440, height: 878 };
const SCREEN = { width: 440, height: 956 };
const drawn = (page) => until(() => page.evaluate(() => document.querySelectorAll("#rc .rc-row").length > 0), "the receipt draws");

module.exports = [
  {
    name: "the app is exactly as tall as the window, its bar at the foot, and nothing scrolls",
    viewport: SHORT,
    screen: SCREEN,
    async run({ page }) {
      await open(page, { seed: SEED, nowMs: NOON12 });
      await drawn(page);
      const seen = await page.evaluate(() => ({ html: getComputedStyle(document.documentElement).height, nav: Math.round(document.querySelector(".nav").getBoundingClientRect().bottom), over: document.documentElement.scrollHeight - innerHeight }));
      assert.equal(seen.html, "878px");
      assert.equal(seen.nav, 878);
      assert.equal(seen.over, 0);
    },
  },
];
