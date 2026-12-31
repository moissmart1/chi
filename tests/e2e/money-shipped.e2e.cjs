// Money as shipped (js/config.js: MONEY_ON true, PLANNER_MONEY_ON false, 2026-12-31). Every case opens
// with money: null, the switches as they are in the file, on a trip of two made-up people:
// - what one rings up is halved, and each phone says it its own way round;
// - nothing is ever brought in from the planner, and Settings has no way to ask for it.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { WITH_PLAN, open, until, atRest, advance } = require("./helpers.cjs");
const { ct, trip } = require("./v13trip.cjs");

const SHOTS = process.env.MAT_MONEY_SHOTS || "";
const NOW = ct("2026-12-28T13:10:00");
const shown = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].some((n) => n.getClientRects().length > 0 && getComputedStyle(n).visibility !== "hidden"), sel);
const idle = async (page) => {
  await until(() => page.evaluate(() => !!globalThis.__matTest && globalThis.__matTest.store.state.status === "ready"), "the trip loads");
  await page.evaluate(() => globalThis.__matTest.store.idle());
};
const say = (page) => page.evaluate(() => document.querySelector("#vMoney .say").innerText.replace(/\s+/g, " "));
async function shot(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect && Number.isFinite(a.effect.getComputedTiming().endTime)).map((a) => a.finished.catch(() => {}))));
  await page.screenshot({ path: path.join(SHOTS, name + ".png") });
}
async function ringUp(page, title, seq) {
  await page.click("#ring");
  await atRest(page, "#reg", { message: "the register opens" });
  for (const k of seq.split(" ")) await page.click('#pad .key[data-k="' + k + '"]');
  await page.fill("#xWhat", title);
  await until(() => page.evaluate(() => !document.getElementById("kGo").disabled), "Ring it up is ready");
}

module.exports = [
  {
    name: "two people: an empty Money tab, then one pays for both and each phone says who owes whom half",
    async run({ page, newPhone }) {
      const backend = await trip(NOW);
      backend.fake.setRate(0.8, "live");
      await open(page, { backend, nowMs: NOW, tab: "days", own: "Mika", money: null, storage: { "chi.where": "off" } });
      await idle(page);
      assert.equal(await shown(page, '#nav [data-tab="money"]'), true, "the Money key");
      assert.equal(await shown(page, "#ring"), true, "Add expense");
      await shot(page, "1-days");
      await page.click('#nav [data-tab="money"]');
      await until(() => page.evaluate(() => document.getElementById("vMoney").classList.contains("is-active")), "Money shows");
      await shot(page, "2-money-empty");
      await ringUp(page, "Deep dish", "4 0");
      await shot(page, "3-add-expense");
      await page.click("#kGo");
      await until(() => page.evaluate(() => document.querySelectorAll("#rc .rc-row").length === 1), "the line is on the receipt");
      await idle(page);
      // US$40 at 0.80 is $50.00; half is $25.00.
      const mine = await say(page);
      assert.match(mine, /Aron/, mine);
      assert.match(mine, /25\.00/, mine);
      await shot(page, "4-money-one");
      const aron = await newPhone();
      await open(aron, { backend, nowMs: NOW, tab: "money", own: "Aron", money: null, storage: { "chi.where": "off" } });
      await idle(aron);
      const his = await say(aron);
      assert.match(his, /Mika/, his);
      assert.match(his, /25\.00/, his);
      assert.notEqual(his, mine);
      await shot(aron, "5-money-other");
    },
  },
  {
    name: "a linked planner with a payment marked to count: never asked for, never in Money, no Planner payments in Settings",
    async run({ page }) {
      const head = ["payment_id", "date_paid", "payer", "description", "category", "vendor", "booking_ref", "amount", "currency", "amount_cad", "cad_is_exact", "split_between", "split_type", "status", "include_in_split"];
      const row = (o) => head.map((h) => (o[h] === undefined ? "" : o[h]));
      const planner = [head, row({ payment_id: "X7", date_paid: "2037-12-11", payer: "Mika", description: "Kept to himself", amount: 159.5, currency: "USD", split_between: "Mika, Aron", split_type: "equal", status: "paid", include_in_split: "yes" })];
      const be = await open(page, { seed: { ...WITH_PLAN, planner, plannerId: "fakePlannerSheet_0123456789abcdefXYZ" }, tab: "days", own: "Mika", money: null });
      await idle(page);
      await page.waitForTimeout(1000);
      await advance(page, be, 11 * 60 * 1000); // past the ten minutes between pulls
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
      await page.waitForTimeout(1500);
      assert.equal(be.requests.filter((r) => r.action === "syncPayments").length, 0, "no pull");
      await page.click('#nav [data-tab="money"]');
      assert.doesNotMatch(await page.evaluate(() => document.getElementById("vMoney").textContent), /Kept to himself/);
      await page.click("#youBtn");
      await atRest(page, "#you");
      assert.equal(await page.evaluate(() => document.getElementById("setPlanner").hidden), false, "the row would show for this trip");
      assert.equal(await shown(page, "#setPlanner"), false, "no Planner payments");
      assert.equal(await shown(page, "#setPlannerP"), false, "no list under it");
      assert.equal(await shown(page, "#setMail"), true, "the e-Transfer address is there");
      assert.equal(await shown(page, "#setHow"), true, "How this works is there");
    },
  },
  {
    name: "the plus: a flat circle in today's ink with a fine cream plus at its centre, no glow; the house's ink after the trip",
    async run({ page, newPhone }) {
      // Dec 28 is the trip's third day (bottle green); Jan 2 is the day after it.
      for (const [pg, at, want] of [[page, NOW, "rgb(46, 90, 63)"], [await newPhone(), ct("2027-01-02T13:10:00"), "rgb(36, 31, 26)"]]) {
        await open(pg, { backend: await trip(at), nowMs: at, tab: "days", own: "Mika", money: null, storage: { "chi.where": "off" } });
        await idle(pg);
        const p = await pg.evaluate(() => {
          const n = document.querySelector("#ring .ring-p");
          const c = getComputedStyle(n);
          const box = n.getBoundingClientRect();
          const line = (s) => { const l = getComputedStyle(n, s); return [l.left, l.top, l.width, l.height, l.backgroundColor]; };
          return { bg: c.backgroundColor, image: c.backgroundImage, shadow: c.boxShadow, round: c.borderRadius, size: [box.width, box.height], lines: [line("::before"), line("::after")] };
        });
        const line = ["14px", "22px", "18px", "2px", "rgb(251, 247, 236)"]; // 14 + 18 + 14 and 22 + 2 + 22 are 46
        assert.deepEqual(p, { bg: want, image: "none", shadow: "none", round: "50%", size: [46, 46], lines: [line, line] });
      }
    },
  },
];
