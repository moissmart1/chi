// The stub's tear and its pictures arriving (steady-tests, 2026-11-18): a
// picture that reaches the phone while the stub is still tearing off redraws
// the stub, and the tear carries on from where it was instead of jumping to
// the end. The plan is tests/fixtures/plan.json; it is 13:20 on Dec 12 in
// Chicago. Every picture is drawn by the test (tests/e2e/pictures.cjs).

const assert = require("node:assert/strict");
const { WITH_PLAN, NOON12, makeBackend, open, advance, until, openStop, stopPageOf } = require("./helpers.cjs");
const { png } = require("./pictures.cjs");

const KEY = "test-key";
const SKY = "planstop1203"; // 14:00, the next stop

module.exports = [
  {
    name: "a picture that arrives mid-tear: the redrawn stub carries the tear on, not jumping to the end",
    async run({ page }) {
      const backend = makeBackend(WITH_PLAN, { now: NOON12 });
      let n = 0;
      for (const who of ["Mika", "Aron", "Tess"]) {
        const r = await backend.fake({ key: KEY, actor: "Aron", action: "addTicket", args: { ticket: { id: "tkr" + String(++n).padStart(9, "0"), stop: SKY, who, seat: "", page: 1, mime: "image/png", w: 300, h: 300, data: png(300, 300, 11 * n) } } });
        assert.equal(r.ok, true, r.message);
      }
      // The pictures are held until the test lets them through.
      let release;
      const held = new Promise((r) => (release = r));
      const plain = backend.handle;
      backend.handle = async (body) => {
        if (body && body.action === "ticket") await held;
        return plain(body);
      };
      await open(page, { tab: "days", backend, storage: { "chi.tixFetch": "open" } });
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length > 0), "the tickets draw");
      await advance(page, backend, 21000);
      await openStop(page, SKY); // Show ticket is on the stop's page
      await until(() => page.evaluate((sel) => !!document.querySelector(sel + " .r-tk"), stopPageOf(SKY)), "Show ticket shows");
      await page.dispatchEvent(stopPageOf(SKY) + " .r-tk", "click");
      await until(() => page.evaluate(() => !!document.querySelector("#tix:not([hidden]) .tstub")), "the stub is up");
      // Every stub's tear lasts 1000 s here (the redrawn ones too: they are new
      // elements, so slowing only the first leaves theirs .46 s, which can end
      // between two pictures). This one is put 200 s in, a mark a tear started
      // over could never reach by itself while the test runs.
      const tearing = await page.evaluate(() => {
        const rules = [...document.styleSheets].flatMap((s) => [...s.cssRules]).filter((r) => r.selectorText === ".tstub" && /\btear\b/.test(r.style.animation));
        for (const r of rules) r.style.animationDuration = "1000s";
        const a = document.querySelector("#tix .tstub").getAnimations().find((x) => x.animationName === "tear");
        if (rules.length !== 1 || !a) return false;
        a.currentTime = 200000;
        return true;
      });
      assert.equal(tearing, true, "the stub tears off");
      release();
      // 20 s: on a phone slowed six times the three take up to 4 s, too near the usual 5.
      await until(() => page.evaluate(() => document.querySelectorAll("#tix .stub-code img").length === 3), "the three codes arrive", 20000);
      const after = await page.evaluate(() => {
        const s = document.querySelector("#tix .tstub");
        const a = s.getAnimations().find((x) => x.animationName === "tear");
        return { up: s.classList.contains("is-up"), at: a ? a.currentTime : null };
      });
      assert.equal(after.up, false, "the redrawn stub is still tearing");
      // Read back, an animation's time is rounded, hence just under the 200 s set.
      assert.ok(after.at !== null && after.at >= 199000, "its tear goes on from where it was, not from the end or the start: " + after.at);
    },
  },
];
