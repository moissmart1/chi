// A Home Screen app on an iPhone takes the window's height (css/base.css): this app's status bar is
// "default" (solid), so the whole screen (lvh) overshot by the status bar and cut the bottom bar off
// (iPhone 17 Pro simulator, 2026-12-22); tests/standalone-height.test.js ties the rule to the style.

const assert = require("node:assert/strict");
const { SEED, NOON12, open, until } = require("./helpers.cjs");

const SHORT = { width: 440, height: 878 };
const SCREEN = { width: 440, height: 956 };
const drawn = (page) => until(() => page.evaluate(() => document.querySelectorAll("#rc .rc-row").length > 0), "the receipt draws");

module.exports = [
  {
    // This browser cannot be put in Home Screen mode, so the rule is read from the stylesheet;
    // the dvh rule was seen to fit on an iPhone 17 Pro simulator (2026-12-22).
    name: "the stylesheet gives a Home Screen app the window's own height (dvh), and a browser tab is unchanged",
    viewport: SHORT,
    screen: SCREEN,
    async run({ page }) {
      await open(page, { seed: SEED, nowMs: NOON12 });
      await drawn(page);
      const seen = await page.evaluate(async () => {
        const css = await (await fetch("css/base.css")).text();
        const at = css.indexOf("@media (display-mode: standalone)");
        return { rule: at < 0 ? "" : css.slice(at, css.indexOf("}", css.indexOf("}", at) + 1) + 1).replace(/\s+/g, " "), html: getComputedStyle(document.documentElement).height, nav: Math.round(document.querySelector(".nav").getBoundingClientRect().bottom) };
      });
      assert.equal(seen.rule, "@media (display-mode: standalone){ html{height:100%;height:max(100%, 100dvh)} }");
      assert.equal(seen.html, "878px");
      assert.equal(seen.nav, 878);
    },
  },
];
