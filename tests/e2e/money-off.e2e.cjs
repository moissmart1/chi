/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// Money hidden (js/config.js MONEY_ON false, 2026-12-21: the money screens are hidden for this trip).
// Every case opens with money: false, the switch as shipped. Every way into money is gone:
// - the Money key and Add expense (＋) in the bar;
// - "Who paid? Add expense" under a stop;
// - Spent on a day's ticket;
// - the owed line after the trip;
// - the Settings rows about money.
// A stored Money tab or a #money link lands on Days, and the keys left share the bar evenly. The other
// files open with money on (tests/e2e/helpers.cjs), so the money screens are still guarded there.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { WITH_PLAN, open, until, atRest, advance } = require("./helpers.cjs");

const SHOTS = process.env.MAT_C1_SHOTS || "";
const off = (page, o = {}) => open(page, { seed: WITH_PLAN, money: false, ...o });
const rows = (page) => until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the tickets draw");
const shown = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].some((n) => n.getClientRects().length > 0 && getComputedStyle(n).visibility !== "hidden"), sel);
const active = (page) => page.evaluate(() => ["vDays", "vMoney", "vBefore", "vTickets"].filter((id) => document.getElementById(id).classList.contains("is-active")));

module.exports = [
  {
    name: "the bar: no Money key and no Add expense; the keys left share it evenly, each 44 px or more",
    viewport: { width: 390, height: 844 },
    async run({ page }) {
      await off(page, { tab: "days" });
      await rows(page);
      assert.equal(await shown(page, '#nav [data-tab="money"]'), false, "no Money key");
      assert.equal(await shown(page, "#ring"), false, "no Add expense");
      const keys = await page.evaluate(() => {
        const nav = document.getElementById("nav").getBoundingClientRect();
        const ks = [...document.querySelectorAll("#nav > button")].filter((b) => b.getClientRects().length).map((b) => ({ id: b.dataset.tab || b.id, ...JSON.parse(JSON.stringify(b.getBoundingClientRect())) }));
        return { ids: ks.map((k) => k.id), widths: ks.map((k) => k.width), heights: ks.map((k) => k.height), left: ks[0].left - nav.left, right: nav.right - ks[ks.length - 1].right };
      });
      assert.ok(!keys.ids.includes("money") && !keys.ids.includes("ring"), JSON.stringify(keys.ids));
      assert.ok(keys.ids.includes("days") && keys.ids.includes("youBtn"), JSON.stringify(keys.ids));
      assert.ok(Math.max(...keys.widths) - Math.min(...keys.widths) <= 1, "even: " + keys.widths);
      assert.ok(keys.heights.every((h) => h >= 44), "44 px or more: " + keys.heights);
      if (SHOTS) {
        fs.mkdirSync(SHOTS, { recursive: true });
        // Days from its head (the masthead and the week), at rest.
        await page.evaluate(() => { scrollTo(0, 0); document.querySelectorAll("#vDays, #vDays *").forEach((n) => { if (n.scrollTop > 0) n.scrollTop = 0; }); });
        await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect && Number.isFinite(a.effect.getComputedTiming().endTime)).map((a) => a.finished.catch(() => {}))));
        await page.screenshot({ path: path.join(SHOTS, "10-days-no-money.png") });
        await page.locator("#nav").screenshot({ path: path.join(SHOTS, "11-bar-no-money.png") });
      }
    },
  },
  {
    name: "Days: no Who paid? under the stop that has passed, no Spent on a day's ticket",
    viewport: { width: 390, height: 844 },
    async run({ page }) {
      await off(page, { tab: "days" });
      await rows(page);
      // 13:20 on Dec 12: the 12:30 stop has passed (Who paid? with money on); Dec 11 has expenses (Spent).
      assert.equal(await shown(page, ".r-who"), false, "no Who paid?");
      assert.equal(await page.evaluate(() => document.querySelectorAll(".r-who").length), 0);
      // Version 13: a day's spending is one of the facts under its title ("US$12.00 spent").
      const facts = await page.evaluate(() => [...document.querySelectorAll('#rail .pg[data-date="2037-12-11"] .tk-facts > span')].map((n) => n.textContent));
      assert.ok(facts.length > 0, "the day has its facts");
      assert.equal(facts.some((t) => / spent$/.test(t)), false, "no Spent");
    },
  },
  {
    name: "a stored Money tab and a #money link land on Days; the ring's way in does nothing",
    viewport: { width: 390, height: 844 },
    async run({ page }) {
      await off(page, { tab: "money", hash: "#money" });
      await rows(page);
      assert.deepEqual(await active(page), ["vDays"]);
      // The hidden key's guard: a click that reaches it anyway changes nothing.
      await page.evaluate(() => { document.getElementById("ring").click(); document.querySelector('#nav [data-tab="money"]').click(); });
      await page.waitForTimeout(300);
      assert.deepEqual(await active(page), ["vDays"]);
      assert.equal(await page.evaluate(() => !!document.querySelector(".reg.is-open")), false, "no register");
    },
  },
  {
    name: "after the trip with money still owed: the app opens on Days and the strip says the trip is over, nothing about Money",
    viewport: { width: 390, height: 844 },
    async run({ page }) {
      await off(page, { tab: "days", nowMs: Date.parse("2037-12-22T12:00:00-06:00") });
      await rows(page);
      assert.deepEqual(await active(page), ["vDays"]);
      const strip = await page.evaluate(() => [...document.querySelectorAll("#vDays .brd")].map((n) => n.textContent).join(" "));
      assert.match(strip, /over/i);
      assert.doesNotMatch(strip, /Money|owe/i, strip);
    },
  },
  {
    name: "Settings: no e-Transfer address, no How this works, no Planner payments",
    viewport: { width: 390, height: 844 },
    async run({ page }) {
      await off(page, { tab: "days" });
      await rows(page);
      await page.click("#youBtn");
      await atRest(page, "#you");
      assert.equal(await shown(page, "#setMail"), false, "no e-Transfer field");
      assert.equal(await shown(page, "#setHow"), false, "no How this works");
      assert.equal(await shown(page, "#setPlanner"), false, "no Planner payments");
      assert.equal(await shown(page, "#setHist"), true, "the rest of Settings is there");
    },
  },
  {
    name: "the planner's payments are not pulled in and nothing is said about them, at open or at a later look",
    viewport: { width: 390, height: 844 },
    async run({ page }) {
      // A trip linked to a planner with two payments to bring in, never pulled: with money shown the app
      // pulls them at open and says "Added 2 payments from the planner." (tests/e2e/you.e2e.cjs).
      const head = ["payment_id", "date_paid", "payer", "description", "category", "vendor", "booking_ref", "amount", "currency", "amount_cad", "cad_is_exact", "split_between", "split_type", "status", "include_in_split", "source", "added_by", "notes"];
      const row = (o) => head.map((h) => (o[h] === undefined ? "" : o[h]));
      const planner = [
        head,
        row({ payment_id: "X7", date_paid: "2037-12-11", payer: "Mika", description: "Rail pass", amount: 159.5, currency: "USD", split_between: "Mika, Aron, Tess", split_type: "equal", include_in_split: "yes" }),
        row({ payment_id: "Q3", date_paid: "2037-12-12", payer: "Aron", description: "Noodle bar", amount: 27, currency: "USD", split_between: "Mika, Aron", split_type: "equal", include_in_split: "yes" }),
      ];
      const be = await off(page, { tab: "days", own: "Mika", seed: { ...WITH_PLAN, planner, plannerId: "fakePlannerSheet_0123456789abcdefXYZ" } });
      await rows(page);
      await page.waitForTimeout(1500);
      // A later look, past the ten minutes between pulls.
      await advance(page, be, 11 * 60 * 1000);
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
      await page.waitForTimeout(1500);
      assert.equal(be.requests.filter((r) => r.action === "syncPayments").length, 0, "no pull");
      const said = await page.evaluate(() => (document.getElementById("ubarT") || {}).textContent || "");
      assert.doesNotMatch(said, /planner/i, said);
      await page.click("#youBtn");
      await atRest(page, "#you");
      assert.equal(await shown(page, "#setPlannerP"), false, "no list of payments that need a look");
    },
  },
  {
    name: "a computer: Days takes the whole block, no Money pane, the Days key stays",
    viewport: { width: 1280, height: 800 },
    async run({ page }) {
      await off(page, { tab: "days" });
      await rows(page);
      const got = await page.evaluate(() => ({
        money: getComputedStyle(document.getElementById("vMoney")).display,
        days: document.getElementById("vDays").getBoundingClientRect().width / document.querySelector(".views").getBoundingClientRect().width,
        key: document.querySelector('#nav [data-tab="days"]').getClientRects().length > 0,
      }));
      assert.equal(got.money, "none");
      assert.ok(got.days > 0.95, "Days is the whole block: " + got.days);
      assert.equal(got.key, true);
    },
  },
];
