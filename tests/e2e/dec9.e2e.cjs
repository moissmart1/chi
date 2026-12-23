// Dec 9 keeps its own clock (T1 local time) with the evening before (E1):
// a 12-day trip (tests/fixtures/dec9.json, laid over the seed) whose eve
// (Dec 8) and Day 1 (Dec 9) are in America/New_York. The page's clock is set
// by instant; the phone itself is on Eastern time, as it would be there.
// Invented places, flights and hotel throughout.
// Pictures are taken only when MAT_TAB_SHOTS names an output folder.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const P = require("../../backend/Pure.js");
const helpers = require("./helpers.cjs");
const { SEED, makeBackend, advance, until, atRest, text, expectText, visible } = helpers;
// The two clocks on the board strip are the transfer look's; in look C1 they are on the folio line (tests/e2e/sunday.e2e.cjs). These open without the look layer.
const open = (page, o = {}) => helpers.open(page, { look: false, ...o });

const SHOTS = process.env.MAT_TAB_SHOTS || "";
const DEC9 = JSON.parse(fs.readFileSync(require("node:path").join(__dirname, "..", "fixtures", "dec9.json"), "utf8"));
const TWELVE = { ...SEED, ...DEC9 };
const ET = "America/New_York";
const et = (iso) => Date.parse(iso + ":00-05:00");

const TRAIN = "dec9stop0801";
const INN = "dec9stop0802";
const SHUTTLE = "dec9stop0901";
const FLIGHT1 = "dec9stop0902";
const FLIGHT2 = "dec9stop0903";
const D1 = '#rail .pg[data-date="2037-12-09"]';
const D2 = '#rail .pg[data-date="2037-12-10"]';
const row = (id) => '.r[data-id="' + id + '"]';
// Version 13 prints the next stop's line in two parts (.r-lv "Leave by 07:25", .r-in "in 25 min"; js/daypage.js
// leaveParts); read together they are the sentence the row said before ("Leave by 07:25, in 25 min.").
const lead = (page, id) => page.evaluate((sel) => {
  const r = document.querySelector(sel);
  const lv = r && r.querySelector(".r-lv");
  if (!lv) return null;
  const rest = r.querySelector(".r-in") ? r.querySelector(".r-in").textContent : "";
  return (lv.textContent || "Next") + (rest ? ", " + rest : "") + ".";
}, row(id));
// The eve's train and the two flights with a ticket picture each: a seat alone is a booking, not a ticket (version 50).
async function ticketedTwelve(nowMs) {
  const { png } = require("./pictures.cjs");
  const backend = makeBackend(TWELVE, { now: nowMs });
  for (const [i, stop] of [TRAIN, FLIGHT1, FLIGHT2].entries()) {
    const r = await backend.fake({ key: "test-key", actor: "Mika", action: "addTicket", args: { ticket: { id: "d9tkt" + String(i).padStart(5, "0"), stop, who: "", seat: "", page: 1, mime: "image/png", w: 120, h: 120, data: png(120, 120, 90 + i) } } });
    assert.equal(r.ok, true, r.message);
  }
  return backend;
}

// Location already turned off (chi.where), so the one-time ask is not on the ticket, as in the mock-up.
async function ready(page, nowMs, opts = {}) {
  const backend = await open(page, { seed: TWELVE, tab: "days", nowMs, storage: { "chi.where": "off" }, ...opts });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 12), "the twelve tickets draw");
  return backend;
}

// The day whose ticket sits in the middle of the rail.
const inView = (page) =>
  page.evaluate(() => {
    const rail = document.getElementById("rail").getBoundingClientRect();
    const mid = rail.left + rail.width / 2;
    let best = null;
    for (const pg of document.querySelectorAll("#rail .pg")) {
      const r = pg.getBoundingClientRect();
      const off = Math.abs(r.left + r.width / 2 - mid);
      if (!best || off < best.off) best = { date: pg.dataset.date, off };
    }
    return best && best.off < 2 ? best.date : null;
  });
const has = (page, sel, cls) => page.evaluate(([s, c]) => { const n = document.querySelector(s); return !!n && n.classList.contains(c); }, [sel, cls]);
const count = (page, sel) => page.evaluate((s) => document.querySelectorAll(s).length, sel);
const clocks = (page, pg) => page.evaluate((sel) => [...document.querySelectorAll(sel + " .zc b")].map((b) => b.textContent), pg);
// The strip at the top of Days (#98 C): its two clocks, as [label, time], or null when it is not there.
const board = (page) => page.evaluate(() => {
  const w = document.querySelector(".brd-wrap");
  if (!w || w.hidden) return null;
  return [...w.querySelectorAll(".clk-c")].map((c) => [c.querySelector("small").textContent, c.querySelector("b").textContent]);
});
const keys = (page) => page.evaluate(() => [...document.querySelectorAll("#nav button")].filter((b) => !b.hidden && b.getClientRects().length).map((b) => b.dataset.tab || b.id));
const noSideways = (page) => page.evaluate(() => {
  const tk = document.querySelector('#rail .pg[data-date="2037-12-09"] .tk');
  const edge = tk.getBoundingClientRect().right;
  const over = [...tk.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().width && e.getBoundingClientRect().right > edge + 0.5).map((e) => e.tagName + "." + (e.getAttribute("class") || "") + ":" + (e.textContent || "").slice(0, 20));
  return { doc: document.scrollingElement.scrollWidth <= innerWidth, over };
});

async function shot(page, name, opts = {}) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  if (opts.top) await page.evaluate(() => { document.getElementById("vDays").scrollTop = 0; });
  if (opts.at) await page.evaluate((sel) => document.querySelector(sel).scrollIntoView({ block: "center" }), opts.at);
  // The views' fade runs in real time: wait them out (not the endless glows, not the rail's scroll-driven fan).
  const left = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && a.timeline === document.timeline && a.effect && a.effect.getComputedTiming().iterations !== Infinity).map((a) => (a.animationName || a.transitionProperty || "?") + "@" + (a.effect.target && a.effect.target.className) + ":" + a.currentTime));
  try {
    await until(async () => (await left()).length === 0, "the animations have finished", 3000);
  } catch (e) {
    throw new Error(e.message + " " + JSON.stringify(await left()));
  }
  if (opts.head) {
    // The head of a ticket close up: from its band to its perforation.
    const clip = await page.evaluate((s) => {
      const tk = document.querySelector(s + " .tk").getBoundingClientRect();
      const next = document.querySelector(s + " .tk .d-next").getBoundingClientRect();
      return { x: Math.max(0, tk.left - 8), y: Math.max(0, tk.top - 8), width: tk.width + 16, height: next.bottom - tk.top + 16 };
    }, opts.head);
    await page.screenshot({ path: SHOTS + "/" + name, clip });
  } else await page.screenshot({ path: SHOTS + "/" + name });
}

// The open checks for Day 1 at 07:00 Eastern.
async function day0700(page) {
  await expectText(page, "#dayCount", /^Day 1 of 12 ?today$/);
  assert.equal(await count(page, "#pager .sq"), 12);
  await until(async () => (await inView(page)) === "2037-12-09", "Day 1 is in view");
  // Eastern time is home's offset: the strip shows Toronto with Chicago beside it, as before the trip. The ticket says what is next.
  await until(async () => JSON.stringify(await board(page)) === JSON.stringify([["Toronto · Wed", "07:00"], ["Chicago · Wed", "06:00"]]), "the strip: Toronto, then Chicago");
  assert.equal(await lead(page, SHUTTLE), "Leave by 07:25, in 25 min.");
  assert.deepEqual(await clocks(page, D1), ["07:00", "06:00Wed"]);
  assert.equal(await text(page, D1 + " .zc small"), "Local · Eastern");
  assert.equal(await text(page, D1 + " .zc.is-dim small"), "Chicago");
  assert.equal(await text(page, D1 + " .zs-vh"), "Local time 07:00, Eastern. Chicago 06:00, Wednesday.");
  assert.equal(await text(page, D1 + " .zs-say"), "Times on this ticket are local, Eastern.");
  assert.equal(await page.evaluate((s) => [...document.querySelectorAll(s + " .zc")].every((c) => c.getAttribute("aria-hidden") === "true"), D1), true);
  // Every word of both clocks inside the ticket (the weekday goes under the time when it must).
  assert.equal(await page.evaluate((s) => {
    const right = document.querySelector(s + " .zs").getBoundingClientRect().right;
    return [...document.querySelectorAll(s + " .zc *")].every((n) => n.getBoundingClientRect().right <= right + 0.5);
  }, D1), true, "the clocks fit");
  // The clocks sit at the end of the head, after the date row.
  assert.equal(await page.evaluate((s) => document.querySelector(s + " .tk-head").lastElementChild.className, D1), "zs");
  // The evening before: in the page's next section, under the head (version 13's sections), two past rows, Local time on the right.
  assert.deepEqual(await page.evaluate((s) => [...document.querySelector(s + " .tk .d-head").children].map((n) => n.className), D1), ["tk-band", "tk-head"]);
  assert.equal(await count(page, D1 + " .tk .d-next > .eve"), 1, "the eve strip is in the next section");
  assert.equal(await text(page, D1 + " .eve-h"), "The evening before · Tue Dec 8Local time");
  assert.equal(await count(page, D1 + " .eve .r"), 2);
  for (const id of [TRAIN, INN]) assert.equal(await has(page, D1 + " .eve " + row(id), "is-done"), true, id + " is past");
  assert.equal(await count(page, D1 + " .eve .tk-add"), 0, "no Add a stop for the eve");
  // Day 1's own rows: the shuttle next, with its leave line.
  assert.equal(await has(page, row(SHUTTLE), "is-next"), true);
  assert.equal(await lead(page, SHUTTLE), "Leave by 07:25, in 25 min.");
  // Version 13: the next stop is the page's one block, printed open (no tap); a stop's own page opens on a tap.
  assert.equal(await count(page, row(SHUTTLE) + " .r-keys"), 1, "the next stop is the block, with its keys");
  // Only Day 1 carries a zone: Day 2 has no clocks and no line.
  assert.equal(await count(page, D2 + " .zs"), 0);
}

const cases = [
  {
    name: "Dec 9 07:00 Eastern: Day 1 of 12, no strip at the top (home's offset), the two clocks, the evening before's strip with two past rows",
    timezoneId: ET,
    async run({ page }) {
      await ready(page, et("2037-12-09T07:00"));
      await day0700(page);
      await shot(page, "day-0700.png", { top: true });
      await shot(page, "eve-strip.png", { top: true, head: D1 });
    },
  },
  {
    name: "Dec 9 11:45 Eastern: still Day 1, the 12:20 flight next in 35 min, the clocks 11:45 and 10:45 Wed; the first pass Earlier today, the second in the window",
    timezoneId: ET,
    async run({ page }) {
      await ready(page, et("2037-12-09T11:45"), { backend: await ticketedTwelve(et("2037-12-09T11:45")) });
      await expectText(page, "#dayCount", /^Day 1 of 12 ?today$/);
      await until(async () => (await inView(page)) === "2037-12-09", "Day 1 is in view");
      await until(async () => JSON.stringify(await board(page)) === JSON.stringify([["Toronto · Wed", "11:45"], ["Chicago · Wed", "10:45"]]), "Eastern time: Toronto, then Chicago");
      assert.deepEqual(await clocks(page, D1), ["11:45", "10:45Wed"]);
      assert.equal(await has(page, row(FLIGHT1), "is-done"), true);
      assert.equal(await has(page, row(FLIGHT2), "is-next"), true);
      assert.equal(await lead(page, FLIGHT2), "Next, in 35 min.");
      assert.equal(await count(page, '#pager .sq.is-done'), 0, "nothing used yet");
      await shot(page, "day-1145.png", { top: true });
      // The minute timer moves the clocks without redrawing the ticket.
      await page.evaluate((s) => { document.querySelector(s + " .tk-head").__kept = true; }, D1);
      await page.clock.fastForward(60000);
      await until(async () => (await clocks(page, D1))[0] === "11:46", "the clock moves");
      assert.deepEqual(await clocks(page, D1), ["11:46", "10:46Wed"]);
      assert.equal(await page.evaluate((s) => document.querySelector(s + " .tk-head").__kept === true, D1), true, "the head was not redrawn");
      // Tickets: the first flight in Used, the second in the window.
      await until(() => visible(page, "#ticketsBtn"), "the Tickets key is in the bar");
      await page.click("#ticketsBtn");
      await until(() => page.evaluate(() => document.getElementById("vTickets").classList.contains("is-active") && !!document.querySelector("#vTickets .pc-case")), "the pass case shows");
      await expectText(page, "#pcWin .pc-tk .pc-title", "Flight ZZ 7 to Tokyo");
      assert.equal(await count(page, '.pc-pk.is-early[data-id="' + FLIGHT1 + '"]'), 1, "the first flight is in Earlier today (#130)");
      assert.equal(await count(page, '.pc-pk.is-used[data-id="' + TRAIN + '"]'), 1, "the eve's train is in Used");
      await until(() => page.evaluate(() => [...document.querySelectorAll(".view")].every((v) => getComputedStyle(v).opacity === (v.classList.contains("is-active") ? "1" : "0"))), "the views have faded");
      await shot(page, "tab-1145.png");
    },
  },
  {
    name: "Dec 10 01:30 Eastern (00:30 in Chicago): Day 2 of 12; Day 1 punched and stamped, no clocks on it, only the local time line",
    timezoneId: ET,
    async run({ page }) {
      await ready(page, et("2037-12-10T01:30"));
      await expectText(page, "#dayCount", /^Day 2 of 12 ?today$/);
      await until(async () => (await inView(page)) === "2037-12-10", "Day 2 is in view");
      await until(async () => (await board(page)) !== null, "the strip is up");
      assert.deepEqual(await board(page), [["Chicago · Thu", "00:30"], ["Toronto · Thu", "01:30"]], "Chicago's clock, then home's");
      assert.equal(await has(page, "#pager .sq[data-i='0']", "is-done"), true, "Day 1 is used");
      // Version 13's page has no gate stamp and no punch hole (the slip is gone, tests/newspaper-page.test.js): a used
      // day is told by its square, the counter's "used" and every row done.
      assert.equal(await count(page, D1 + " .insp, " + D1 + " .punch"), 0, "no stamp or punch on the page");
      assert.equal(await count(page, D1 + " .d-later .r:not(.is-done)"), 0, "every row of Day 1 is done");
      assert.equal(await count(page, D1 + " .zc"), 0, "no clocks on a used day");
      assert.equal(await text(page, D1 + " .zs-say"), "Times on this ticket are local, Eastern.");
      assert.equal(await count(page, D2 + " .zs"), 0);
      await shot(page, "day-0130.png", { top: true });
      await page.click("#pager .sq[data-i='0']");
      await until(async () => (await inView(page)) === "2037-12-09", "Day 1 is in view");
      await expectText(page, "#dayCount", /^Day 1 of 12 ?used$/);
      await page.clock.fastForward(1000);
      await shot(page, "day1-used.png", { top: true });
    },
  },
  {
    name: "Dec 8 17:00 Eastern (the eve): Day 1's ticket, 1 day to go; the Tickets key with the train in the window",
    timezoneId: ET,
    async run({ page }) {
      await ready(page, et("2037-12-08T17:00"), { backend: await ticketedTwelve(et("2037-12-08T17:00")) });
      await expectText(page, "#dayCount", /^Day 1 of 12 ?tomorrow$/);
      await until(async () => (await inView(page)) === "2037-12-09", "Day 1 is in view");
      // Version 13: "tomorrow" is the counter's word (above); the page's kicker names the day.
      assert.equal(await text(page, D1 + " .tk-kick"), "Arrival day · Wednesday");
      assert.equal(await count(page, D1 + " .zc"), 0, "no clocks: Day 1 is not today");
      assert.equal(await text(page, D1 + " .zs-say"), "Times on this ticket are local, Eastern.");
      // The eve's rows judged by its own clock: the train next with its line, the inn to come.
      assert.equal(await has(page, row(TRAIN), "is-next"), true);
      assert.equal(await lead(page, TRAIN), "Next, in 10 min.");
      assert.equal(await count(page, row(TRAIN) + " .r-keys"), 1, "the eve's next stop is the block, with its keys");
      assert.equal(await has(page, row(INN), "is-done"), false);
      assert.equal(await has(page, row(SHUTTLE), "is-next"), false, "Day 1's rows wait for Day 1");
      // That evening the strip shows Toronto with Chicago beside it.
      await until(() => page.evaluate(() => document.getElementById("rdy").dataset.kind === "ready"), "the pictures are on this phone");
      await until(async () => JSON.stringify(await board(page)) === JSON.stringify([["Toronto · Tue", "17:00"], ["Chicago · Tue", "16:00"]]), "the eve: Toronto, then Chicago");
      const k = await keys(page);
      assert.ok(k.includes("tickets") && !k.includes("before"), "the Tickets key takes Before's place: " + k.join(","));
      await shot(page, "eve-1700.png", { top: true });
      await page.click("#ticketsBtn");
      await until(() => page.evaluate(() => document.getElementById("vTickets").classList.contains("is-active") && !!document.querySelector("#vTickets .pc-case")), "the pass case shows");
      await expectText(page, "#pcWin .pc-tk .pc-title", "Evening train to Lakeport");
      // An eve stop's Edit opens the stop sheet reading The evening before, the day kept.
      await page.click('[data-tab="days"]');
      await until(() => page.evaluate(() => document.getElementById("vDays").classList.contains("is-active")), "back on Days");
      // Version 13: Edit is on the stop's own page.
      await page.click(row(TRAIN) + " .r-n");
      await until(() => page.evaluate(() => { const p = document.getElementById("stopPage"); return !!p && !p.hidden && !!p.querySelector(".sp-in .r-edit"); }), "the stop's page opens");
      await page.click("#stopPage .sp-in .r-edit");
      await atRest(page, "#stop", { message: "the stop sheet opens" });
      await expectText(page, "#stDay", "The evening before · Tue Dec 8");
    },
  },
  {
    name: "Dec 7 23:00 Eastern: before the eve, Before is still in the bar, Day 1 is in 2 days",
    timezoneId: ET,
    async run({ page }) {
      await ready(page, et("2037-12-07T23:00"));
      await expectText(page, "#dayCount", /^Day 1 of 12 ?in 2 days$/);
      const k = await keys(page);
      assert.ok(!k.includes("tickets"), "no Tickets key yet: " + k.join(","));
      assert.equal(await has(page, row(TRAIN), "is-done"), false);
    },
  },
  {
    name: "offline from 11:45 Eastern to past Chicago's midnight: it turns over to Day 2 the same",
    timezoneId: ET,
    async run({ page }) {
      const backend = await ready(page, et("2037-12-09T11:45"));
      await expectText(page, "#dayCount", /^Day 1 of 12 ?today$/);
      backend.failWith = "network";
      await page.evaluate(() => window.dispatchEvent(new Event("offline")));
      await advance(page, backend, et("2037-12-09T23:59") - et("2037-12-09T11:45"));
      await expectText(page, "#dayCount", /^Day 1 of 12 ?today$/);
      assert.deepEqual(await clocks(page, D1), ["23:59", "22:59Wed"]);
      // The phone put away at 23:59 and taken out an hour later (00:00 in Chicago), still with no signal.
      const shown = (v) => page.evaluate((v) => {
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v });
        document.dispatchEvent(new Event("visibilitychange"));
      }, v);
      await shown("hidden");
      await advance(page, backend, 61 * 60000);
      await shown("visible");
      await expectText(page, "#dayCount", /^Day 2 of 12 ?today$/);
      assert.equal(await has(page, "#pager .sq[data-i='0']", "is-done"), true, "Day 1 is used");
      assert.equal(await count(page, D1 + " .d-later .r:not(.is-done)"), 0, "every row of Day 1 is done");
      assert.equal(await count(page, D1 + " .zc"), 0, "no clocks once used");
      await until(async () => JSON.stringify(await board(page)) === JSON.stringify([["Chicago · Thu", "00:00"], ["Toronto · Thu", "01:00"]]), "the strip shows Chicago's clock and home's");
      assert.equal(await visible(page, "#net"), true, "the no-signal strip");
      await until(async () => (await inView(page)) === "2037-12-10", "Day 2 is in view");
    },
  },
  {
    name: "the register: on Dec 9 Eastern it offers Dec 9 and rings up on it; on the eve it is Before",
    timezoneId: ET,
    async run({ page }) {
      const backend = await ready(page, et("2037-12-09T11:45"));
      await page.click("#ring");
      await atRest(page, "#reg", { message: "the register opens" });
      await expectText(page, "#xDay", "Wed 9");
      await page.fill("#xWhat", "Shuttle tip");
      for (const k of ["5"]) await page.click('#pad .key[data-k="' + k + '"]');
      await until(() => page.evaluate(() => !document.getElementById("kGo").disabled), "#kGo enabled");
      await page.click("#kGo");
      const saved = () => backend.fake.primitives.readTable_("Expenses").map(P.expenseFromRow).filter((e) => e.title === "Shuttle tip");
      const line = await until(() => saved()[0], "the line is saved");
      assert.equal(line.day, "2037-12-09");
      await page.click("#dPrev");
      await expectText(page, "#xDay", "Before", undefined);
    },
  },
  {
    name: "the register on the eve (Dec 8 17:00 Eastern) is Before",
    timezoneId: ET,
    async run({ page }) {
      await ready(page, et("2037-12-08T17:00"));
      await page.click("#ring");
      await atRest(page, "#reg", { message: "the register opens" });
      await expectText(page, "#xDay", "Before");
    },
  },
];

// The seed's 11-day trip at the same instants: no clocks, no strip, Chicago's day.
const SAME = [
  { at: "2037-12-08T17:00", count: /^Day 1 of 11 ?in 2 days$/, day: "2037-12-10" },
  { at: "2037-12-09T07:00", count: /^Day 1 of 11 ?tomorrow$/, day: "2037-12-10" },
  { at: "2037-12-09T11:45", count: /^Day 1 of 11 ?tomorrow$/, day: "2037-12-10" },
  { at: "2037-12-10T01:30", count: /^Day 1 of 11 ?today$/, day: "2037-12-10" },
];
for (const t of SAME) {
  cases.push({
    name: "the seed's 11-day trip at " + t.at + " Eastern is unchanged: Chicago's day, no clocks, no zone strip",
    timezoneId: ET,
    async run({ page }) {
      await open(page, { seed: SEED, tab: "days", nowMs: et(t.at) });
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the eleven tickets draw");
      await expectText(page, "#dayCount", t.count);
      await until(async () => (await inView(page)) === t.day, "Day 1 is in view");
      assert.equal(await count(page, "#rail .zs"), 0);
      assert.equal(await count(page, "#rail .eve"), 0);
      const b = await board(page);
      assert.ok(b && b.length === 2 && /Toronto/.test(b[0][0] + b[1][0]), JSON.stringify(b));
    },
  });
}

cases.push(
  {
    name: "a phone holding the 11-day trip that then loads the 12-day one keeps the day in view by its date",
    async run({ page }) {
      const at = Date.parse("2037-12-12T13:20:00-06:00");
      const backend = await open(page, { seed: SEED, tab: "days", nowMs: at });
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the eleven tickets draw");
      await expectText(page, "#dayCount", /^Day 3 of 11 ?today$/);
      // The Sheet gains the eve and Dec 9 (another backend with them, and a change so the rev moves).
      backend.fake = makeBackend(TWELVE, { now: at }).fake;
      const w = await backend.fake({ key: "test-key", actor: "Aron", action: "setDay", args: { date: "2037-12-15", patch: { title: "Snow" } } });
      assert.equal(w.ok, true, JSON.stringify(w));
      await advance(page, backend, 20000);
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 12), "the twelve tickets draw", 8000);
      await expectText(page, "#dayCount", /^Day 4 of 12 ?today$/);
      await until(async () => (await inView(page)) === "2037-12-12", "Dec 12 is still in view");
      assert.equal(await count(page, "#pager .sq"), 12);
    },
  },
  {
    name: "320 wide at 07:00 Eastern on Dec 9: no sideways scroll, the clocks small",
    timezoneId: ET,
    viewport: { width: 320, height: 568 },
    async run({ page }) {
      // The one-time location ask left on: the narrowest the head gets.
      await ready(page, et("2037-12-09T07:00"), { storage: {} });
      await until(async () => (await clocks(page, D1)).length === 2, "the clocks draw");
      const n = await noSideways(page);
      assert.equal(n.doc, true, "the page does not scroll sideways");
      assert.deepEqual(n.over, []);
      const size = await page.evaluate((s) => {
        const svg = document.querySelector(s + " .zc svg").getBoundingClientRect();
        const b = getComputedStyle(document.querySelector(s + " .zc b")).fontSize;
        const zs = document.querySelector(s + " .zs").getBoundingClientRect();
        const kids = [...document.querySelectorAll(s + " .zc")].map((c) => c.getBoundingClientRect());
        const words = [...document.querySelectorAll(s + " .zc *")].every((n) => n.getBoundingClientRect().right <= zs.right + 0.5);
        return { w: svg.width, b, fits: words && kids.every((k) => k.right <= zs.right + 0.5 && k.left >= zs.left - 0.5) };
      }, D1);
      assert.deepEqual(size, { w: 34, b: "19px", fits: true });
      await shot(page, "day-320.png", { at: D1 + " .zs" });
    },
  },
  {
    name: "Dec 9 11:00 Eastern: the stamp book's Today row is Dec 9's stamp, not Dec 10's",
    timezoneId: ET,
    async run({ page }) {
      const now = et("2037-12-09T11:00");
      const backend = makeBackend(TWELVE, { now });
      for (const [id, date, n] of [["d9", "2037-12-09", "Day one"], ["d10", "2037-12-10", "Day two"]]) {
        backend.fake.tables.StampDefs.push({ id, date, name_ja: "試", name_en: "Testville " + n, place: "Place " + n, motif: "plane", ink: "ai", shape: "round" });
      }
      // Mika pressed Dec 9's stamp at 10:30 Eastern (09:30 in Chicago); Dec 10's is untouched.
      backend.fake.tables.Stamps.push({ id: "d9|Mika", def: "d9", who: "Mika", at: new Date(et("2037-12-09T10:30")).toISOString(), gone: "" });
      await ready(page, now, { backend });
      await page.click("#stampBtn");
      await atRest(page, "#book", { message: "the book opens" });
      assert.equal(await text(page, "#bookTH"), "Today");
      const mine = await page.evaluate(() => { const p = document.querySelector("#bookWho .bk-p:nth-child(1)"); return p.querySelector("b").textContent + "|" + p.querySelector("span i").textContent; });
      assert.equal(mine, "You|09:30", "Today is Dec 9's stamp (pressed), not Dec 10's (not yet)");
    },
  },
  {
    name: "1440 × 900 at 07:00 Eastern on Dec 9: the two panes carry the clocks and the strip",
    timezoneId: ET,
    viewport: { width: 1440, height: 900 },
    mobile: false,
    async run({ page }) {
      await ready(page, et("2037-12-09T07:00"));
      await expectText(page, "#dayCount", /^Day 1 of 12 ?today$/);
      assert.deepEqual(await clocks(page, D1), ["07:00", "06:00Wed"]);
      assert.equal(await count(page, D1 + " .eve .r"), 2);
      assert.equal(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), true);
      await shot(page, "desktop.png");
    },
  },
);

// #93: the strip ends with that night's Tonight row.
const INN_STAY = DEC9.stays[0];
const withStay = (extra) => ({ ...TWELVE, stays: [{ ...INN_STAY, ...extra }] });
const EVE_STAY = D1 + " .eve .tk-stay";
const stayOpens = async (page) => {
  await page.click(EVE_STAY);
  await atRest(page, "#stay", { message: "the hotel card opens" });
  assert.equal(await text(page, "#stay .sy-name"), "Lakeside Airport Inn");
};
const stayClosesToStrip = async (page) => {
  await page.click("#stayDone");
  await atRest(page, "#stay", { open: false, message: "the hotel card closes" });
  assert.equal(await page.evaluate((sel) => document.activeElement === document.querySelector(sel), EVE_STAY), true, "focus is back on the strip's row");
};
const stayRowShape = (page) => page.evaluate((sel) => {
  const n = document.querySelector(sel);
  return { last: !!n && n === n.parentElement.lastElementChild, text: n ? n.textContent : null, label: n ? n.getAttribute("aria-label") : null, bk: !!n && n.classList.contains("has-bk"), stay: n ? n.dataset.stay : null };
}, EVE_STAY);

cases.push(
  {
    name: "the eve strip ends with that night's stay, and it opens the hotel card",
    timezoneId: ET,
    async run({ page }) {
      await ready(page, et("2037-12-08T21:00"));
      const n = await stayRowShape(page);
      assert.equal(n.last, true, "the row ends the strip");
      assert.equal(n.stay, "dec9stay0801");
      assert.match(n.text, /^Tonight/);
      assert.match(n.text, /Lakeside Airport Inn/);
      assert.equal(n.bk, false);
      assert.equal(await count(page, D1 + " .tk-stay"), 1, "one stay row on the ticket");
      await shot(page, "eve-stay-390.png", { top: true });
      await stayOpens(page);
      await shot(page, "eve-stay-card-390.png");
      await stayClosesToStrip(page);
      // The keyboard path: Enter on the row opens the same card, Escape-free Done closes it.
      await page.focus(EVE_STAY);
      await page.keyboard.press("Enter");
      await atRest(page, "#stay", { message: "Enter opens the card" });
      await stayClosesToStrip(page);
    },
  },
  {
    name: "the eve's stay with a booking carries Reference only and 1 night",
    timezoneId: ET,
    async run({ page }) {
      await ready(page, et("2037-12-08T21:00"), { seed: withStay({ tkRef: "LK-20418" }) });
      const n = await stayRowShape(page);
      assert.equal(n.last, true);
      assert.equal(n.bk, true);
      assert.match(n.text, /Reference only/);
      assert.match(n.text, /1 night/);
      // Version 13: the row says it opens (the hotel card).
      assert.equal(n.label, "Tonight: Lakeside Airport Inn. Booking, 1 night. Open");
      await shot(page, "eve-stay-booked-390.png", { top: true });
      await stayOpens(page);
      await stayClosesToStrip(page);
    },
  },
  {
    name: "before 04:00 on Dec 9 the hotel is listed once, inside the strip",
    timezoneId: ET,
    async run({ page }) {
      await ready(page, et("2037-12-09T02:00"));
      assert.equal(await count(page, D1 + " .tk-stay"), 1);
      assert.equal(await count(page, EVE_STAY), 1);
    },
  },
  {
    name: "one hotel for both nights keeps both rows before 04:00 on Dec 9",
    timezoneId: ET,
    async run({ page }) {
      await ready(page, et("2037-12-09T02:00"), { seed: withStay({ lastNight: "2037-12-09" }) });
      assert.equal(await count(page, D1 + " .tk-stay"), 2);
      assert.equal(await count(page, EVE_STAY), 1, "one in the strip");
      const night = D1 + " .tk .d-tonight > .tk-stay";
      await page.click(night);
      await atRest(page, "#stay");
      await page.click("#stayDone");
      assert.ok(await page.locator(night).evaluate(row => row === document.activeElement), "focus returns to the night that opened the card");
    },
  },
  {
    name: "an eve with no stay has no stay row",
    timezoneId: ET,
    async run({ page }) {
      await ready(page, et("2037-12-08T21:00"), { seed: { ...TWELVE, stays: [] } });
      assert.equal(await count(page, D1 + " .eve"), 1, "the strip is there");
      assert.equal(await count(page, D1 + " .tk-stay"), 0);
    },
  },
  {
    name: "the strip's stay row survives a redraw and a sync",
    timezoneId: ET,
    async run({ page }) {
      const backend = await ready(page, et("2037-12-08T17:00"));
      assert.equal(await count(page, row(TRAIN) + " .r-keys"), 1, "the eve's next stop is the block, with its keys");
      assert.equal(await lead(page, TRAIN), "Next, in 10 min.");
      await page.evaluate(([sel, r]) => { document.querySelector(sel).__mine = true; document.querySelector(r).__mine = true; }, [EVE_STAY, row(TRAIN)]);
      const mine = (sel) => page.evaluate((x) => !!document.querySelector(x).__mine, sel);
      // A minute passes and a sync brings nothing new: Day 1 redraws (the line moves), the row and the open stop are the same nodes.
      const before = backend.requests.length;
      await advance(page, backend, 60000);
      await until(() => backend.requests.length > before, "a sync went out");
      await until(async () => (await lead(page, TRAIN)) === "Next, in 9 min.", "Day 1 redrew with the new minute");
      assert.equal(await count(page, row(TRAIN) + " .r-keys"), 1, "the stop is still the block");
      assert.equal(await mine(EVE_STAY), true, "the row is the same node when it did not change");
      // Another phone renames the hotel: the row is replaced, the stop above it is the same node and still open.
      const w = await backend.fake({ key: "test-key", actor: "Aron", action: "saveStay", args: { merge: true, stay: { id: "dec9stay0801", name: "Lakeside Airport Inn East" } } });
      assert.equal(w.ok, true, JSON.stringify(w));
      await advance(page, backend, 20000);
      await until(async () => /Lakeside Airport Inn East/.test((await stayRowShape(page)).text || ""), "the renamed hotel reaches the strip", 8000);
      assert.equal(await mine(EVE_STAY), false, "the row was replaced");
      assert.equal((await stayRowShape(page)).last, true, "and still ends the strip");
      assert.equal(await count(page, D1 + " .tk-stay"), 1);
      assert.equal(await mine(row(TRAIN)), true, "the stop above kept its node");
      assert.equal(await count(page, row(TRAIN) + " .r-keys"), 1, "and is still the block");
    },
  },
  {
    name: "320 wide: nothing on the ticket runs past its edge with the strip's stay row",
    timezoneId: ET,
    viewport: { width: 320, height: 640 },
    async run({ page }) {
      await ready(page, et("2037-12-08T21:00"), { seed: withStay({ tkRef: "LK-20418" }), storage: { "chi.where": "off" } });
      const n = await noSideways(page);
      assert.equal(n.doc, true, "the page does not scroll sideways");
      assert.deepEqual(n.over, []);
      await shot(page, "eve-stay-320.png", { at: EVE_STAY });
    },
  },
);

module.exports = cases;
