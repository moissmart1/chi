/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// Task 24: small effects, in the transfer look (buff paper and green print on
// MAT's dark table) with MAT's lights in Chicago's colours (Mo, 2026-12-21): paper
// has weight (the matte --lift, three layers) and the fine dot grain, no sheen;
// the table has a warm lamp, the current day's square is lit, the register's
// display is glass, the Days strip is black glass whose figures glow, the bottom
// bar's current lamp and Ring up are lit (never a filled square); keys have an
// edge and travel, a stamp that has just landed is wet, tickets are notched where
// the tear line meets the edge, a count that changes rolls in, and nothing costs
// scrolling (no backdrop filter, no CSS filter inside a list). Every item and name
// here is made up.

const assert = require("node:assert/strict");
const helpers = require("./helpers.cjs");
const { SEED, WITH_PLAN, NOON12, makeBackend, advance, until, atRest, visible } = helpers;
// These are the transfer look's own effects: the page opens without the look layer (css/look-sunday.css),
// and its colours are read from css/base.css alone.
const open = (page, o = {}) => helpers.open(page, { look: false, ...o });
const tok = (name) => helpers.tok(name, { look: false });

const PLANNER_ID = "fakePlannerSheet_0123456789abcdefXYZ";
const BHEAD = ["#", "Item", "Who", "Book by", "Status", "Notes", "Booking link"];
const brow = (o) => BHEAD.map((h) => (o[h] === undefined ? "" : o[h]));
const CHEAD = ["#", "Date / time", "Agent / session", "Tab", "Cell(s)", "Item", "Old value", "New value", "Why", "Proof / source", "Verified?"];
const ITEMS = [
  { "#": 1, Item: "Rail pass seat reservations", "Book by": "2037-11-14", Status: "Not booked", Notes: "Window seats for three." },
  { "#": 2, Item: "Tea ceremony class", "Book by": "2037-11-18", Status: "Pending" },
  { "#": 3, Item: "Snow park day trip", "Book by": "Dec 5", Status: "Not booked" },
  { "#": 5, Item: "Pocket wifi pickup", "Book by": "2037-11-10", Status: "Booked" },
];
// 14:00 on Mon Nov 16 in Toronto: before the trip, so the Before tab is there.
const BEFORE = Date.parse("2037-11-16T19:00:00Z");

// The Days screen over a plan, with the planner's list pulled in (3 open, 1 done).
async function daysReady(page) {
  const seed = { ...WITH_PLAN, plannerId: PLANNER_ID, plannerTabs: { "Book Now": [["Before we go: bookings"], BHEAD, ...ITEMS.map(brow)], "Change Log": [CHEAD] } };
  const backend = makeBackend(seed, { now: BEFORE });
  await backend.fake({ key: "test-key", actor: "Mika", action: "syncTodos", args: {} });
  await open(page, { backend, nowMs: BEFORE, tab: "days" });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .tk").length > 0), "the tickets draw");
  await until(() => visible(page, "#beforeBtn"), "the Before tab is in the bar");
  return backend;
}

async function moneyReady(page, opts = {}) {
  const backend = await open(page, { seed: SEED, nowMs: NOON12, ...opts });
  await until(() => page.evaluate(() => document.querySelectorAll("#rc .rc-row").length > 0), "the receipt draws");
  await until(() => page.evaluate(() => document.querySelectorAll("#slip .spot").length > 0), "the slip draws");
  return backend;
}

// How many layers a computed box-shadow has: every layer has exactly one colour, and a computed colour is rgb( or rgba(.
const layers = (v) => (String(v).match(/rgba?\(/g) || []).length;
// The paper's weight: --lift (css/base.css), three matte layers.
const LIFT = 3;
// The paper's grain: --grain, a fine dot (css/base.css).
const GRAIN = /radial-gradient\(rgba\(90, 70, 30, 0\.1\) 1px/;
// The lights (css/base.css): the table's lamp, a warm pool of light (--lamp); a lit bulb (--lamp-lit) and the
// warm light round it; the paper's buff, which no lamp is filled with.
const LAMP = /radial-gradient\(120% 70% at 30% 0%, rgba\(255, 196, 120, 0\.11\)/;
const BULB = "rgb(255, 216, 154)";
const PAPER = "rgb(230, 215, 179)";
const style = (page, sel, pseudo = null) => page.evaluate(([s, p]) => {
  const c = getComputedStyle(document.querySelector(s), p);
  return { shadow: c.boxShadow, bg: c.backgroundImage, filter: c.filter, backdrop: c.backdropFilter, content: c.content, width: c.width, pos: c.position, anim: c.animationName, transform: c.transform };
}, [sel, pseudo]);

module.exports = [
  {
    name: "paper sits on the table: tickets, the Before paper and the day stubs have the paper's weight and the grain, no sheen",
    async run({ page }) {
      await daysReady(page);
      const tk = await style(page, "#rail .tk");
      assert.equal(layers(tk.shadow), LIFT, "ticket: " + tk.shadow);
      assert.match(tk.bg, GRAIN, "the ticket has the grain");
      assert.doesNotMatch(tk.bg, /linear-gradient/, "no sheen on the ticket");
      // The fan motion is still on the ticket where the browser has it.
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#rail .tk")).animationName !== undefined), true);
      await page.click('#nav button[data-tab="before"]');
      await until(() => visible(page, "#bwCard"), "the Before paper shows");
      const bw = await style(page, "#bwCard");
      assert.equal(layers(bw.shadow), LIFT, "Before paper: " + bw.shadow);
      assert.match(bw.bg, GRAIN);
      // The all-days stubs.
      await page.click('#nav button[data-tab="days"]');
      await page.click("#dayCount");
      await until(() => visible(page, ".ad-row"), "the all-days list shows");
      const ad = await style(page, ".ad-row");
      assert.equal(layers(ad.shadow), LIFT, "day stub: " + ad.shadow);
      assert.match(ad.bg, GRAIN);
    },
  },
  {
    name: "the slip, the receipt, the History tape and the hotel card have weight and grain",
    async run({ page }) {
      await moneyReady(page);
      const slip = await style(page, ".slip");
      assert.equal(layers(slip.shadow), LIFT, "slip: " + slip.shadow);
      assert.match(slip.bg, GRAIN);
      const rc = await style(page, ".rc");
      assert.equal(layers(rc.shadow), LIFT, "receipt: " + rc.shadow);
      assert.match(rc.bg, GRAIN);
      // The receipt keeps its serrated edges.
      for (const p of ["::before", "::after"]) assert.equal((await style(page, ".rc", p)).content, '""', "serration " + p);
      // History tape.
      await page.click("#youBtn");
      await until(() => visible(page, "#setHist"), "Settings opens");
      await page.click("#setHist");
      await until(() => visible(page, "#tape"), "the tape shows");
      const tape = await style(page, "#tape");
      assert.equal(layers(tape.shadow), LIFT, "tape: " + tape.shadow);
      assert.match(tape.bg, GRAIN);
    },
  },
  {
    name: "the hotel card has the grain and the paper's weight",
    async run({ page }) {
      await daysReady(page);
      await page.click("#rail .tk-stay");
      await atRest(page, "#stay", { message: "the hotel card opens" });
      const s = await style(page, "#stay");
      // The paper's weight and, while open, the shadow it casts up over the screen.
      assert.equal(layers(s.shadow), LIFT + 1, "hotel card: " + s.shadow);
      assert.match(s.bg, GRAIN);
    },
  },
  {
    name: "the lamp sits on the table behind the screens, not on the content, and does not scroll",
    async run({ page }) {
      await moneyReady(page);
      const phone = await style(page, "#phone");
      assert.match(phone.bg, LAMP, "the phone has the warm lamp: " + phone.bg);
      for (const sel of ["#vMoney", "#vDays", ".slip"]) {
        const s = await style(page, sel);
        assert.doesNotMatch(s.bg, /radial-gradient\(120%/, sel + " has no lamp of its own, so it does not scroll");
      }
      // A sheet is opaque ground: the lamp is not over it.
      const sheet = await page.evaluate(() => getComputedStyle(document.querySelector(".sheet")).backgroundImage);
      assert.doesNotMatch(sheet, /radial-gradient/);
    },
  },
  {
    name: "the current day's square is lit: a warm bulb a size up with its glow; the others have no shadow; none is filled with the paper",
    async run({ page }) {
      await daysReady(page);
      // The square fills over 0.2 s (a CSS transition, in real time): read it once the pager's transitions are done,
      // not part way (the read used to race the first fill).
      await until(() => page.evaluate(() => document.getAnimations().every((a) => !a.effect || !a.effect.target || !a.effect.target.closest || !a.effect.target.closest("#pager") || a.playState !== "running")), "the squares are at rest");
      const sq = await page.evaluate(() => [...document.querySelectorAll("#pager .sq")].map((b) => { const c = getComputedStyle(b, "::before"); return [b.classList.contains("is-cur"), c.boxShadow, getComputedStyle(b).boxShadow, c.backgroundColor, c.transform]; }));
      assert.ok(sq.length >= 3);
      assert.equal(sq.filter((s) => s[0]).length, 1, "one current square");
      for (const [cur, before, own, bg, transform] of sq) {
        assert.equal(own, "none", "the button itself has no shadow");
        assert.notEqual(bg, PAPER, "no square is filled with the paper");
        if (cur) {
          assert.equal(layers(before), 2, "lit: " + before);
          assert.match(before, /rgba\(255, 178, 92, 0\.6\) 0px 0px 10px/, "the glow is warm and 10 px: " + before);
          assert.equal(bg, BULB, "the bulb's warm light (--lamp-lit)");
          assert.equal(transform, "matrix(1.35, 0, 0, 1.35, 0, 0)", "a size up");
        } else assert.equal(before, "none", "the others are not lit");
      }
    },
  },
  {
    name: "the register's display is glass: an outer glow in its warm light, the inset sheen and the amount's shadow",
    async run({ page }) {
      await moneyReady(page);
      await page.click("#ring");
      await atRest(page, "#reg", { message: "the register opens" });
      const lcd = await style(page, ".lcd");
      const parts = lcd.shadow.split(/,\s*(?=rgba?\()/).map((p) => p.trim());
      assert.ok(parts.some((p) => !/inset/.test(p) && /rgba\(240, 214, 160, 0\.38\)/.test(p)), "an outer glow in the display's warm light: " + lcd.shadow);
      assert.ok(parts.some((p) => /inset/.test(p)), "an inset layer: " + lcd.shadow);
      assert.match(lcd.bg, /linear-gradient/, "the top sheen");
      assert.doesNotMatch(lcd.bg, GRAIN, "glass, not paper: no grain");
      const amt = await page.evaluate(() => getComputedStyle(document.getElementById("xAmt")).textShadow);
      assert.match(amt, /1\.5px 1\.5px/, "the amount's shadow: " + amt);
    },
  },
  {
    name: "the Days strip is black glass under a dot screen, its figures lit (Chicago warm, home green); the arrival board's lamp comes on warm",
    async run({ page }) {
      await daysReady(page);
      const led = await page.evaluate(() => {
        const brd = [...document.querySelectorAll("#vDays .brd.led")].find((n) => n.getClientRects().length);
        if (!brd) return null;
        const c = getComputedStyle(brd);
        const here = brd.querySelector(".clk-c:not(.is-home) b");
        const home = brd.querySelector(".clk-c.is-home b");
        return {
          bg: c.backgroundColor,
          shadow: c.boxShadow,
          screen: getComputedStyle(brd.querySelector(".led-in"), "::after").backgroundImage,
          here: here && getComputedStyle(here).textShadow,
          home: home && getComputedStyle(home).textShadow,
        };
      });
      assert.ok(led, "the strip shows");
      assert.equal(led.bg, "rgb(9, 8, 7)", "black glass (--led-glass)");
      assert.match(led.shadow, /inset/, "the glass's inner light: " + led.shadow);
      assert.match(led.screen, /radial-gradient/, "the dot screen");
      if (led.here) assert.match(led.here, /rgba\(255, 170, 80, 0\.6\) 0px 0px 6px/, "Chicago's clock glows warm: " + led.here);
      if (led.home) assert.match(led.home, /rgba\(143, 190, 104, 0\.55\) 0px 0px 6px/, "home's clock glows green: " + led.home);
      // The arrival board's lamp (css/board.css arvLamp): at its brightest the glass spills warm light onto the table.
      const lamp = await page.evaluate(() => {
        for (const sheet of document.styleSheets) {
          let rules;
          try { rules = sheet.cssRules; } catch { continue; }
          for (const r of rules) if (r.type === CSSRule.KEYFRAMES_RULE && r.name === "arvLamp") return [...r.cssRules].map((k) => [k.keyText, k.style.boxShadow]);
        }
        return null;
      });
      assert.ok(lamp && lamp.length === 3, "the lamp's three steps: " + JSON.stringify(lamp));
      assert.match(lamp[1][1], /rgba\(255, 170, 80, 0\.42\) 0px 0px 46px 2px/, "the lamp at its brightest: " + lamp[1][1]);
    },
  },
  {
    name: "the bottom bar's lamps are bulbs, not squares: the current one lit warm with its glow, the rest dark; Ring up is lit from inside, not a filled paper block",
    async run({ page }) {
      await daysReady(page);
      const bar = await page.evaluate(() => [...document.querySelectorAll("#nav button")].filter((b) => !b.hidden && b.getClientRects().length).map((b) => {
        const c = getComputedStyle(b, "::before");
        const k = getComputedStyle(b);
        return { id: b.id || b.dataset.tab, on: b.classList.contains("is-active"), display: c.display, radius: c.borderTopLeftRadius, bg: c.backgroundColor, glow: c.boxShadow, keyBg: k.backgroundColor, color: k.color, text: k.textShadow, edge: k.boxShadow };
      }));
      const ring = bar.find((b) => b.id === "ring");
      const tabs = bar.filter((b) => b.id !== "ring");
      assert.equal(tabs.filter((b) => b.on).length, 1, "one current key: " + JSON.stringify(tabs));
      for (const b of tabs) {
        assert.equal(b.radius, "50%", "a round bulb: " + b.id);
        if (b.on) {
          assert.equal(b.bg, BULB, "the current lamp is lit");
          assert.match(b.glow, /rgba\(255, 178, 92, 0\.8\) 0px 0px 8px/, "with its warm glow: " + b.glow);
        } else {
          assert.equal(b.bg, "rgb(74, 68, 58)", "dark (--lamp-off): " + b.id);
          assert.equal(b.glow, "none");
        }
      }
      assert.ok(ring, "Ring up is in the bar");
      assert.equal(ring.display, "none", "Ring up has no lamp of its own");
      assert.notEqual(ring.keyBg, PAPER, "Ring up is not a filled paper block");
      assert.equal(ring.keyBg, "rgb(44, 39, 35)", "the key grey");
      assert.equal(ring.color, BULB, "its words in the bulb's light");
      assert.match(ring.text, /rgba\(255, 170, 80, 0\.6\) 0px 0px 6px/, "its words glow: " + ring.text);
      assert.match(ring.edge, /rgba\(255, 178, 92, 0\.35\) 0px 0px 14px -2px/, "its light spills round it: " + ring.edge);
    },
  },
  {
    name: "keys have an edge and move down 1.5 px when pressed, without moving their neighbours; the main key is paper with a paper edge",
    async run({ page }) {
      await moneyReady(page);
      await page.click("#ring");
      await atRest(page, "#reg", { message: "the register opens" });
      await until(() => page.evaluate(() => getComputedStyle(document.getElementById("reg")).transform === "none" || /matrix\(1, 0, 0, 1, 0, 0\)/.test(getComputedStyle(document.getElementById("reg")).transform)), "the register has settled");
      const rects = () => page.evaluate(() => [...document.querySelectorAll("#pad .key")].map((k) => { const r = k.getBoundingClientRect(); return [Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; }));
      const key = await style(page, '.key[data-k="5"]');
      assert.match(key.shadow, /inset/, "an inset layer: " + key.shadow);
      assert.ok(layers(key.shadow) >= 3);
      assert.equal(key.transform, "none");
      const go = await style(page, "#kGo");
      // The paper's edge (--paper-edge): an inset line at its foot and a drop.
      assert.ok(layers(go.shadow) === 2 && /inset/.test(go.shadow), "main key edge: " + go.shadow);
      const chip = await style(page, "#xQuick .chip");
      assert.match(chip.shadow, /inset/, "chip: " + chip.shadow);
      const before = await rects();
      const box = await (await page.$('.key[data-k="5"]')).boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await until(async () => (await style(page, '.key[data-k="5"]')).transform === "matrix(1, 0, 0, 1, 0, 1.5)", "the key moves down 1.5 px");
      const pressed = await style(page, '.key[data-k="5"]');
      assert.notEqual(pressed.shadow, key.shadow, "the pressed edge differs");
      const during = await rects();
      before.forEach((r, i) => {
        if (i !== 5) assert.deepEqual(during[i], r, "a neighbour did not move (key " + i + ")");
      });
      await page.mouse.up();
    },
  },
  {
    name: "a stamp that has just landed is wet and dries within 3 s: the money stamp and the to-do stamp; one drawn on load never is",
    async run({ page, newPhone }) {
      // Money stamp.
      await moneyReady(page);
      assert.equal(await page.locator(".stamp.wet").count(), 0, "nothing wet on load");
      await page.click('#slip button.spot[data-key="Aron>Mika"]');
      await until(() => page.locator('#slip button.spot.is-armed').count().then((n) => n === 1), "armed");
      await page.click('#slip button.spot[data-key="Aron>Mika"]');
      await until(() => page.locator("#slip .s-row.is-paid .stamp.hit.wet").count().then((n) => n === 1), "the stamp lands wet");
      const f = await page.evaluate(() => getComputedStyle(document.querySelector("#slip .stamp.wet")).filter);
      assert.match(f, /saturate\(1\.35\)/);
      assert.match(f, /brightness\(1\.1\)/);
      assert.match(f, /drop-shadow/);
      await page.clock.fastForward(3000);
      assert.equal(await page.locator("#slip .stamp.wet").count(), 0, "dry within 3 s");
      // Drawn on load: a reload shows the stamp, never wet.
      await page.reload();
      await until(() => page.locator("#slip .s-row.is-paid .stamp").count().then((n) => n === 1), "the stamp is drawn again");
      assert.equal(await page.locator(".stamp.wet").count(), 0, "not wet on a reload");

      // To-do stamp, on a second phone.
      const p2 = await newPhone();
      await daysReady(p2);
      await p2.click('#nav button[data-tab="before"]');
      await until(() => visible(p2, "#todos"), "the list shows");
      assert.equal(await p2.locator(".stamp.wet").count(), 0);
      await p2.click('#bwOpen .bw-r[data-id="3"] .bw-b');
      await p2.click('#bwOpen .bw-r[data-id="3"] .bw-tick');
      await until(() => p2.locator(".bw-r.is-landed .stamp.hit.wet").count().then((n) => n === 1), "the to-do stamp lands wet");
      await p2.clock.fastForward(1000);
      assert.equal(await p2.locator(".stamp.wet").count(), 0, "dry within 3 s");
    },
  },
  {
    name: "under reduced motion a stamp is never wet",
    async run({ page, newPhone }) {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await moneyReady(page);
      await page.click('#slip button.spot[data-key="Aron>Mika"]');
      await until(() => page.locator('#slip button.spot.is-armed').count().then((n) => n === 1), "armed");
      await page.click('#slip button.spot[data-key="Aron>Mika"]');
      await until(() => page.locator("#slip .s-row.is-paid .stamp").count().then((n) => n === 1), "the stamp");
      assert.equal(await page.locator(".stamp.wet").count(), 0);
      const p2 = await newPhone();
      await p2.emulateMedia({ reducedMotion: "reduce" });
      await daysReady(p2);
      await p2.click('#nav button[data-tab="before"]');
      await until(() => visible(p2, "#todos"), "the list shows");
      await p2.click('#bwOpen .bw-r[data-id="3"] .bw-b');
      await p2.click('#bwOpen .bw-r[data-id="3"] .bw-tick');
      await until(() => p2.locator(".bw-r.is-landed .stamp").count().then((n) => n === 1), "the to-do stamp");
      assert.equal(await p2.locator(".stamp.wet").count(), 0);
    },
  },
  {
    name: "every tear line meets the paper's right edge in a notch: a half-moon 14 px across, in the table's colour, shaded on its upper inside; on the left it starts at the date column's rule",
    async run({ page }) {
      await daysReady(page);
      const perfs = await page.$$eval("#rail .tk-perf", (els) => els.map((e) => ["::before", "::after"].map((p) => { const c = getComputedStyle(e, p); return [c.content, c.width, c.height, c.backgroundColor, c.boxShadow, c.position]; })));
      assert.ok(perfs.length >= 3, "tear lines on the tickets");
      for (const [a, b] of perfs) for (const n of [a, b]) {
        assert.equal(n[0], '""');
        assert.deepEqual([n[1], n[2], n[5]], ["14px", "14px", "absolute"]);
        assert.equal(n[3], tok("--ground"), "the table's colour");
        assert.match(n[4], /inset/);
      }
      // The right notch is centred on the paper's right edge; on the left the line starts at the date column's rule, no notch.
      const geo = await page.evaluate(() => {
        const perf = document.querySelector("#rail .tk-perf");
        const tk = perf.closest(".tk");
        const r = tk.getBoundingClientRect();
        const pr = perf.getBoundingClientRect();
        const col = tk.querySelector(".tk-vd").getBoundingClientRect();
        // The circle is 14 px wide, its right edge 16 px outside the line's.
        return { right: r.right - (pr.right + 16 - 7), leftAtRule: pr.left - col.right, leftNotch: getComputedStyle(perf, "::before").display };
      });
      assert.ok(Math.abs(geo.right) < 0.6 && Math.abs(geo.leftAtRule) < 0.6 && geo.leftNotch === "none", "the right notch on the edge, the line from the rule: " + JSON.stringify(geo));
      await page.click('#nav button[data-tab="before"]');
      await until(() => visible(page, "#bwCard"), "the Before paper shows");
      assert.ok(await visible(page, ".bw-perf"), "a tear line in the Before paper");
      const bw = await page.$$eval(".bw-perf", (els) => els.map((e) => ["::before", "::after"].map((p) => { const c = getComputedStyle(e, p); return [c.content, c.width, c.backgroundColor]; })));
      for (const pair of bw) for (const n of pair) assert.deepEqual(n, ['""', "14px", tok("--ground")]);
    },
  },
  {
    name: "the Before count rolls in when it changes (on the key and in the list), and not on load",
    async run({ page }) {
      const backend = await daysReady(page);
      const pill = () => page.evaluate(() => [getComputedStyle(document.getElementById("beforeN")).animationName, document.getElementById("beforeN").textContent]);
      assert.deepEqual(await pill(), ["none", "3"], "no roll on load");
      await page.click('#nav button[data-tab="before"]');
      await until(() => visible(page, "#todos"), "the list shows");
      const num = () => page.evaluate(() => [getComputedStyle(document.querySelector("#bwCard .bw-band .num")).animationName, document.querySelector("#bwCard .bw-band .num").textContent]);
      assert.deepEqual(await num(), ["none", "3open"], "no roll on load in the list");
      // A count still settling (the list arrives in steps) does not roll; one that has been up for a couple of seconds does.
      await advance(page, backend, 2500);
      await page.click('#bwOpen .bw-r[data-id="3"] .bw-b');
      await page.click('#bwOpen .bw-r[data-id="3"] .bw-tick');
      await until(async () => (await pill())[1] === "2", "the count goes down");
      assert.equal((await pill())[0], "roll", "the key's count rolls");
      assert.deepEqual(await num(), ["roll", "2open"], "the list's count rolls");
    },
  },
  {
    name: "under reduced motion the count does not roll",
    async run({ page }) {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await daysReady(page);
      await page.click('#nav button[data-tab="before"]');
      await until(() => visible(page, "#todos"), "the list shows");
      await page.click('#bwOpen .bw-r[data-id="3"] .bw-b');
      await page.click('#bwOpen .bw-r[data-id="3"] .bw-tick');
      await until(() => page.evaluate(() => document.getElementById("beforeN").textContent === "2"), "the count goes down");
      assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById("beforeN")).animationName), "none");
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#bwCard .bw-band .num")).animationName), "none");
    },
  },
  {
    name: "a seal with a picture has a thin ring set over it",
    async run({ page }) {
      await moneyReady(page);
      await page.evaluate((p) => globalThis.__matTest.store.setPerson("Mika", { photo: p }), require("../fixtures/picture.json").jpeg);
      await page.click("#ring");
      await atRest(page, "#reg", { message: "the register opens" });
      await until(() => page.evaluate(() => !!document.querySelector("#xPayer .seal.has-pic")), "the seal shows the picture");
      const ring = await style(page, "#xPayer .seal.has-pic", "::after");
      assert.equal(ring.pos, "absolute");
      assert.equal(layers(ring.shadow), 2, ring.shadow);
      assert.match(ring.shadow, /inset/);
      const plain = await style(page, '#xPayer .seal[data-p="Aron"]', "::after");
      assert.equal(plain.content === "none" || plain.content === "normal", true, "no ring on initials");
    },
  },
  {
    name: "scrolling stays cheap: no backdrop-filter anywhere, and no CSS filter inside the rail, the receipt, the tape or the list except a stamp that has just landed",
    async run({ page }) {
      await daysReady(page);
      const scan = () =>
        page.evaluate(() => {
          const bad = { backdrop: [], filter: [] };
          const inList = (e) => e.closest("#rail, #rc, #tape, #todos");
          for (const e of document.querySelectorAll("*")) {
            for (const p of [null, "::before", "::after"]) {
              const c = getComputedStyle(e, p);
              if (c.backdropFilter && c.backdropFilter !== "none") bad.backdrop.push(e.tagName + "." + e.className + (p || ""));
              if (p === null && inList(e) && c.filter !== "none" && !e.matches(".stamp.wet")) bad.filter.push(e.tagName + "." + e.className + " " + c.filter);
            }
          }
          return bad;
        });
      assert.deepEqual(await scan(), { backdrop: [], filter: [] }, "Days");
      await page.click('#nav button[data-tab="before"]');
      await until(() => visible(page, "#todos"), "the list shows");
      assert.deepEqual(await scan(), { backdrop: [], filter: [] }, "Before");
      await page.click('#nav button[data-tab="money"]');
      await until(() => page.evaluate(() => document.getElementById("vMoney").classList.contains("is-active")), "Money");
      assert.deepEqual(await scan(), { backdrop: [], filter: [] }, "Money");
      await page.click("#youBtn");
      await until(() => visible(page, "#setHist"), "Settings opens");
      await page.click("#setHist");
      await until(() => visible(page, "#tape"), "the tape shows");
      assert.deepEqual(await scan(), { backdrop: [], filter: [] }, "History");
    },
  },
];
