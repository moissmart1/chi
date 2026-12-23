// The arrival-night door (#183 L2 C): a slip at the head of Days with the
// code, the address, Show to driver and Map, from 15:00 on the first night of
// a stay to 04:00, or until We're in is tapped on this phone (in the evening: to
// midnight, when it is back); and the same slip as the way back to the hotel,
// after midnight on its later nights. The plan is
// tests/fixtures/plan.json over the seed; Niseko lodge's first night is Dec 13
// (made up, with a made-up code). Mika is the owner.
// MAT_QUIET_SHOT names a folder: the 390 x 844 pictures are written there.

const assert = require("node:assert/strict");
const fs = require("fs");
const { WITH_PLAN, open, advance, until, atRest } = require("./helpers.cjs");

const T = (iso) => Date.parse(iso + "-06:00");
const SLIP = ".door-slip:not([hidden])";
const shot = async (page, name) => {
  const dir = process.env.MAT_QUIET_SHOT;
  if (!dir) return;
  fs.mkdirSync(dir, { recursive: true });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  await page.screenshot({ path: dir + "/" + name + ".png" });
};

function seedWith(patch = {}) {
  const seed = JSON.parse(JSON.stringify(WITH_PLAN));
  Object.assign(seed.stays.find((s) => s.id === "planstay0002"), { addressEn: "1-1 Lodge Road, Testville", selfCheckin: true, entry: "4271 #\nKey box left of the door.", ...patch });
  return seed;
}
async function ready(page, nowMs, opts = {}) {
  const backend = await open(page, { seed: seedWith(opts.stay), tab: "days", own: opts.own || "Mika", nowMs, storage: opts.storage || {} });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the tickets draw");
  return backend;
}
const shown = (page) => page.evaluate((sel) => !!document.querySelector(sel), SLIP);
const inView = (page, sel) =>
  page.evaluate((s) => {
    const n = document.querySelector(s);
    if (!n) return false;
    const b = n.getBoundingClientRect();
    // Half a pixel either way: a page laid out in fractional lines scrolls a card to -0.14, which is on screen.
    return b.width > 0 && b.height > 0 && b.top >= -0.5 && b.bottom <= innerHeight + 0.5 && b.left >= -0.5 && b.right <= innerWidth + 0.5;
  }, sel);

module.exports = [
  {
    name: "arrival night, 390 x 844: the code, the address, Show to driver and Map are on the first screen, nothing scrolled",
    viewport: { width: 390, height: 844 },
    async run({ page }) {
      await ready(page, T("2037-12-13T20:00:00"));
      await until(() => shown(page), "the door is drawn");
      const m = await page.evaluate((sel) => {
        const slip = document.querySelector(sel);
        const t = (s) => (slip.querySelector(s) ? slip.querySelector(s).textContent : null);
        return {
          role: slip.getAttribute("role"),
          label: slip.getAttribute("aria-label"),
          head: t(".door-h"),
          code: t(".en-code"),
          how: t(".en-how"),
          name: t(".door-ad b"),
          address: t(".door-ad span"),
          drv: t(".door-k1"),
          drvLabel: slip.querySelector(".door-k1").getAttribute("aria-label"),
          map: t(".door-k2"),
          href: slip.querySelector(".door-k2").getAttribute("href"),
          card: t(".door-card"),
          inKey: t(".door-in"),
          inLabel: slip.querySelector(".door-in").getAttribute("aria-label"),
          keysRow: slip.querySelector(".door-k1").getBoundingClientRect().top === slip.querySelector(".door-k2").getBoundingClientRect().top,
          heights: [".door-k1", ".door-k2", ".door-card", ".door-in"].map((s) => slip.querySelector(s).getBoundingClientRect().height),
          beforeRail: slip.compareDocumentPosition(document.getElementById("rail")) & Node.DOCUMENT_POSITION_FOLLOWING,
          sw: document.documentElement.scrollWidth,
          vw: innerWidth,
          scrollY: Math.round(scrollY),
        };
      }, SLIP);
      assert.equal(m.role, "group");
      assert.equal(m.label, "Tonight’s stay: how to get in");
      assert.equal(m.head, "TonightNiseko lodge1 / 3 nights");
      assert.equal(m.code, "4271 #");
      assert.equal(m.how, "Key box left of the door.");
      assert.equal(m.name, "Niseko lodge");
      assert.equal(m.address, "1-1 Lodge Road, Testville");
      assert.equal(m.drv, "Show to driver");
      assert.equal(m.drvLabel, null, "named by its own words");
      assert.equal(m.map, "Map ↗\uFE0E");
      assert.match(m.href, /^https:\/\/www\.google\.com\/maps\/search\//);
      assert.equal(m.card, "Compass, phone, booking: Hotel card");
      assert.equal(m.inKey, "Done");
      assert.equal(m.inLabel, "Done");
      assert.ok(m.keysRow && m.beforeRail && m.sw <= m.vw && m.scrollY === 0, JSON.stringify(m));
      for (const h of m.heights) assert.ok(h >= 44, "a key a finger can hit: " + m.heights);
      for (const s of [".en-box", ".door-ad", ".door-k1", ".door-k2", ".door-in"]) assert.ok(await inView(page, SLIP + " " + s), s + " is on the first screen");
      await shot(page, "quiet-L2-C");
    },
  },
  {
    name: "front desk: the same slip with no code; the name and address lead",
    viewport: { width: 390, height: 844 },
    async run({ page }) {
      await ready(page, T("2037-12-13T20:00:00"), { stay: { selfCheckin: false, entry: "" } });
      await until(() => shown(page), "the door is drawn");
      const m = await page.evaluate((sel) => {
        const slip = document.querySelector(sel);
        return { box: !!slip.querySelector(".en-box"), first: slip.querySelector(".door-paper").firstElementChild.className, name: slip.querySelector(".door-ad b").textContent, keys: [...slip.querySelectorAll(".door-keys > *")].length, border: getComputedStyle(slip.querySelector(".door-ad")).borderTopWidth };
      }, SLIP);
      assert.deepEqual(m, { box: false, first: "door-ad", name: "Niseko lodge", keys: 2, border: "0px" });
      await shot(page, "quiet-L2-C-front-desk");
    },
  },
  {
    name: "empty entry: the owner's slip says not in Wendy’s and Type it in opens Edit stay at Getting in; a friend's has no key",
    viewport: { width: 390, height: 844 },
    async run({ page, newPhone }) {
      await ready(page, T("2037-12-13T20:00:00"), { stay: { entry: "" } });
      await page.clock.resume(); // the sheets slide
      await until(() => shown(page), "the door is drawn");
      assert.equal(await page.evaluate((s) => document.querySelector(s + " .en-none").textContent, SLIP), "Entry code: not in Wendy’s");
      assert.equal(await page.evaluate((s) => document.querySelector(s + " .en-box").classList.contains("is-none"), SLIP), true);
      await page.click(SLIP + " .en-type");
      await atRest(page, "#staySheet", { message: "Edit stay opens" });
      assert.equal(await page.evaluate(() => document.getElementById("syEntryPart").hidden), false, "at Getting in");
      const other = await newPhone();
      await ready(other, T("2037-12-13T20:00:00"), { stay: { entry: "" }, own: "Aron" });
      await until(() => shown(other), "the friend's door is drawn");
      assert.equal(await other.evaluate((s) => !!document.querySelector(s + " .en-type"), SLIP), false);
      await shot(other, "quiet-L2-C-friend-empty");
    },
  },
  {
    name: "a long note is cut at four lines, the last saying more is on the Hotel card",
    viewport: { width: 390, height: 844 },
    async run({ page }) {
      await ready(page, T("2037-12-13T20:00:00"), { stay: { entry: "4271 #\nOne.\nTwo.\nThree.\nFour.\nFive.\nSix." } });
      await until(() => shown(page), "the door is drawn");
      const m = await page.evaluate((sel) => {
        const how = document.querySelector(sel + " .en-how");
        return { text: how.textContent, h: how.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(how).lineHeight) };
      }, SLIP);
      assert.equal(m.text, "One.\nTwo.\nThree.\n… more on the Hotel card");
      assert.ok(m.h <= m.lh * 4 + 1, "at most four lines: " + JSON.stringify(m));
      await page.evaluate((sel) => document.querySelector(sel + " .door-card").scrollIntoView(), SLIP);
      assert.equal(await inView(page, SLIP + " .door-card"), true, "the Hotel card key is there");
    },
  },
  {
    name: "320 wide: nothing scrolls sideways and the two keys stay on one row",
    viewport: { width: 320, height: 568 },
    async run({ page }) {
      await ready(page, T("2037-12-13T20:00:00"));
      await until(() => shown(page), "the door is drawn");
      const m = await page.evaluate((sel) => {
        const slip = document.querySelector(sel);
        const a = slip.querySelector(".door-k1").getBoundingClientRect();
        const b = slip.querySelector(".door-k2").getBoundingClientRect();
        return { same: a.top === b.top, right: b.right, vw: innerWidth, sw: document.documentElement.scrollWidth, slipRight: slip.getBoundingClientRect().right };
      }, SLIP);
      assert.ok(m.same && m.sw <= m.vw && m.right <= m.slipRight, JSON.stringify(m));
    },
  },
  {
    name: "it comes at 15:00 and goes at 04:00 without a reload",
    async run({ page }) {
      const backend = await ready(page, T("2037-12-13T14:59:00"));
      assert.equal(await shown(page), false, "14:59: not yet");
      await advance(page, backend, 2 * 60 * 1000);
      await until(() => shown(page), "15:01: the door comes by the clock", 10000);
      await advance(page, backend, T("2037-12-14T03:59:00") - T("2037-12-13T15:01:00"));
      assert.equal(await shown(page), true, "03:59: still the night");
      await advance(page, backend, 2 * 60 * 1000);
      await until(async () => !(await shown(page)), "04:01: gone", 10000);
    },
  },
  {
    name: "the second night has no slip, and nor does a day with no new stay",
    async run({ page }) {
      await ready(page, T("2037-12-14T20:00:00"));
      assert.equal(await shown(page), false);
    },
  },
  {
    name: "after midnight on a later night, no signal: the way back to the hotel comes with the app open; Done hides it for that night, the next night has it again; Show to driver opens the driver's screen",
    viewport: { width: 390, height: 844 },
    async run({ page }) {
      const backend = await ready(page, T("2037-12-14T23:58:00"));
      assert.equal(await shown(page), false, "23:58: not yet");
      backend.failWith = "network";
      await page.context().setOffline(true);
      await advance(page, backend, 22 * 60 * 1000);
      await until(() => shown(page), "00:20: the slip comes by the clock", 10000);
      const read = () => page.evaluate((sel) => {
        const slip = document.querySelector(sel);
        const t = (s) => (slip.querySelector(s) ? slip.querySelector(s).textContent : null);
        return [slip.getAttribute("aria-label"), t(".door-h span"), t(".door-h i"), t(".door-ad b"), t(".door-ad span"), t(".door-k1"), t(".en-code")];
      }, SLIP);
      const want = (n) => ["Back to the hotel: address and map", "Back to the hotel", n + " / 3 nights", "Niseko lodge", "1-1 Lodge Road, Testville", "Show to driver", "4271 #"];
      assert.deepEqual(await read(), want(2));
      for (const s of [".door-ad", ".door-k1", ".door-k2"]) assert.ok(await inView(page, SLIP + " " + s), s + " is on the first screen");
      await shot(page, "late-back-to-hotel");
      await page.dispatchEvent(SLIP + " .door-in", "click");
      await until(async () => !(await shown(page)), "Done hides it");
      await advance(page, backend, 60 * 60 * 1000);
      assert.equal(await shown(page), false, "01:20: still away");
      await advance(page, backend, 23 * 60 * 60 * 1000);
      await until(() => shown(page), "00:20 the next night, the last one: it is back", 10000);
      assert.deepEqual(await read(), want(3));
      await page.clock.resume();
      await page.click(SLIP + " .door-k1");
      await until(() => page.evaluate(() => !!document.querySelector(".drvcard") && document.getElementById("phone").classList.contains("driver-open")), "the driver's screen is up");
      assert.match(await page.evaluate(() => document.querySelector(".drvcard").textContent), /1-1 Lodge Road, Testville/);
      await page.context().setOffline(false);
    },
  },
  {
    name: "We're in puts it away on this phone only, for that stay, and it stays away after a reload; the day's ticket is back at the top",
    viewport: { width: 390, height: 844 },
    async run({ page }) {
      await ready(page, T("2037-12-13T20:00:00"));
      await until(() => shown(page), "the door is drawn");
      const topWith = await page.evaluate(() => document.getElementById("rail").getBoundingClientRect().top);
      await page.dispatchEvent(SLIP + " .door-in", "click");
      await until(async () => !(await shown(page)), "the slip goes");
      assert.equal(await page.evaluate(() => localStorage.getItem("chi.doorIn")), "planstay0002");
      assert.ok((await page.evaluate(() => document.getElementById("rail").getBoundingClientRect().top)) < topWith - 200, "the rail moved up");
      await page.reload();
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the tickets draw again");
      assert.equal(await shown(page), false, "not again");
    },
  },
  {
    name: "Done on the first evening holds to midnight; then the way back is there with the app open, and Done hides that one for the night",
    async run({ page }) {
      const backend = await ready(page, T("2037-12-13T20:00:00"));
      await until(() => shown(page), "the door is drawn");
      await page.dispatchEvent(SLIP + " .door-in", "click");
      await until(async () => !(await shown(page)), "the slip goes");
      await advance(page, backend, 238 * 60 * 1000);
      assert.equal(await shown(page), false, "23:58: still away");
      await advance(page, backend, 22 * 60 * 1000);
      await until(() => shown(page), "00:20: it is back", 10000);
      assert.match(await page.evaluate((sel) => document.querySelector(sel).textContent, SLIP), /1-1 Lodge Road, Testville/);
      await page.dispatchEvent(SLIP + " .door-in", "click");
      await until(async () => !(await shown(page)), "Done hides it");
      assert.equal(await page.evaluate(() => localStorage.getItem("chi.doorIn")), "planstay0002@2037-12-13");
      await page.reload();
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the tickets draw again");
      assert.equal(await shown(page), false, "not again that night");
    },
  },
  {
    name: "a We're in kept for another stay does not hide this one, and is cleared",
    async run({ page }) {
      await ready(page, T("2037-12-13T20:00:00"), { storage: { "chi.doorIn": "planstay0001" } });
      await until(() => shown(page), "the door is drawn");
      assert.equal(await page.evaluate(() => localStorage.getItem("chi.doorIn")), null);
    },
  },
  {
    name: "Hotel card opens the card; Show to driver puts the stay's name and address on the driver's screen, Done gives focus back",
    viewport: { width: 390, height: 844 },
    async run({ page }) {
      await ready(page, T("2037-12-13T20:00:00"));
      await page.clock.resume();
      await until(() => shown(page), "the door is drawn");
      await page.click(SLIP + " .door-card");
      await atRest(page, "#stay", { message: "the hotel card opens" });
      assert.equal(await page.evaluate(() => document.querySelector("#stay .sy-name").textContent), "Niseko lodge");
      await page.click("#stayDone");
      await atRest(page, "#stay", { open: false, message: "the card closes" });
      assert.equal(await page.evaluate(() => document.activeElement.className), "door-card", "focus goes back to the key it came from");
      await page.click(SLIP + " .door-k1");
      await until(() => page.evaluate(() => !!document.querySelector(".drvcard") && document.getElementById("phone").classList.contains("driver-open")), "the driver's screen is up");
      assert.match(await page.evaluate(() => document.querySelector(".drvcard").textContent), /Niseko lodge/);
      assert.match(await page.evaluate(() => document.querySelector(".drvcard").textContent), /1-1 Lodge Road, Testville/);
      // Version 14: its top prints in today's ink, the same as the key that opened it (it was near-black from here).
      const ink = await page.evaluate((s) => [".drvcard .dc-top", s + " .door-k1"].map((q) => getComputedStyle(document.querySelector(q)).backgroundColor), SLIP);
      assert.equal(ink[0], ink[1]);
    },
  },
];
