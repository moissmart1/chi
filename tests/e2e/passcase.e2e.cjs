/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The Tickets tab (the pass case; js/views/passcase.js): from the
// trip's first day its key stands in Before's place; the next ticket in the
// window opens the same stub a stop opens; every slot opens its stub; the
// three kinds of status; the Before slip and its sheet; empty; 320 px; the
// computer's two panes. It is 13:20 on Sat Dec 12 in Chicago unless a case says
// otherwise. Every stop, booking, reference and picture here is made up
// (pictures drawn by tests/e2e/pictures.cjs).

const assert = require("node:assert/strict");
const fs = require("node:fs");
const { tok, tabKey, WITH_PLAN, NOON12, makeBackend, open, advance, until, atRest, text, expectText, visible, picturesKept, touchBoxes, inset } = require("./helpers.cjs");
const { png } = require("./pictures.cjs");

// Pictures of the case are taken only when MAT_TAB_SHOTS names an output folder.
const SHOTS = process.env.MAT_TAB_SHOTS || "";
const KEY = "test-key";
const SENSO = "planstop1101"; // Dec 11, 10:00: a number alone, a booking (never in the case)
const MEIJI = "planstop1201"; // 09:00: one code (used)
const LUNCH = "planstop1202"; // 12:30: a PDF's two pages (used)
const SKY = "planstop1203"; // 14:00, 30 min to get there: three per-person codes (the window)
const TEA = "planstop1206"; // 17:00: one code this phone cannot fetch (needs signal once)
const DINNER = "planstop1204"; // 19:00: a number alone, a booking (never in the case)
const EXPRESS = "planstop1301"; // Dec 13, 10:08: one code (later days)

const PLANNER_ID = "fakePlannerSheet_passcase";
const BHEAD = ["#", "Item", "Who", "Book by", "Status", "Notes", "Booking link"];
const CHEAD = ["#", "Date / time", "Agent / session", "Tab", "Cell(s)", "Item", "Old value", "New value", "Why", "Proof / source", "Verified?"];
const ITEMS = [
  { "#": 1, Item: "Made-up snow park bus", "Book by": "2037-12-14", Status: "Not booked" },
  { "#": 2, Item: "Made-up tea class seats", "Book by": "2037-12-15", Status: "Pending" },
  { "#": 3, Item: "Made-up pocket wifi", "Book by": "2037-11-10", Status: "Booked" },
];
// Two minutes to midnight before the first day (Thu Dec 10) in Chicago.
const EVE = Date.parse("2037-12-09T23:58:00-06:00");

const FIVE = ["days", "tickets", "ring", "money", "youBtn"];

let n = 0;
const tid = () => "tkp" + String(++n).padStart(9, "0");

function seed({ items = ITEMS, stops = true, stay = false } = {}) {
  const s = JSON.parse(JSON.stringify(WITH_PLAN));
  if (stay) s.stays = s.stays.map((x) => (x.id === "planstay0001" ? { ...x, tkRef: "55302917408621", tkName: "M. EXAMPLE", tkPeople: "3" } : x));
  if (stops) {
    s.stops.push({ id: TEA, date: "2037-12-12", time: "17:00", title: "Tea ceremony" });
    s.stops.push({ id: EXPRESS, date: "2037-12-13", time: "10:08", title: "Limited express to Nara", detail: "Platform 4" });
  }
  if (items) {
    s.plannerId = PLANNER_ID;
    s.plannerTabs = { "Book Now": [["Before we go: bookings"], BHEAD, ...items.map((o) => BHEAD.map((h) => (o[h] === undefined ? "" : o[h])))], "Change Log": [CHEAD] };
  }
  return s;
}

// A backend with every kind of ticket, its Before list pulled five minutes ago.
// The picture on the tea ceremony is refused when this phone asks for it, so it stays "needs signal once".
// refused: false: that one comes too, and no line about it stands over the tab.
async function caseBackend({ nowMs = NOON12, items = ITEMS, tickets = true, stay = false, refused = true } = {}) {
  const backend = makeBackend(seed({ items, stay }), { now: nowMs - 300000 });
  const as = (action, args, actor = "Aron") => backend.fake({ key: KEY, actor, action, args });
  if (items) assert.equal((await as("syncTodos", {}, "Mika")).ok, true);
  let tea = null;
  if (tickets) {
    const add = async (stop, who, seat, page, data, w = 300, h = 300) => {
      const r = await as("addTicket", { ticket: { id: tid(), stop, who, seat, page, mime: "image/png", w, h, data } });
      assert.equal(r.ok, true, r.message);
      return r.data.ticket;
    };
    await as("updateStop", { id: SENSO, patch: { tkRef: "TEST-1100", tkName: "MIKA" } });
    await add(MEIJI, "", "", 1, png(300, 300, 51));
    await add(LUNCH, "", "", 1, png(300, 424, 61), 300, 424);
    await add(LUNCH, "", "", 2, png(300, 424, 62), 300, 424);
    await as("updateStop", { id: SKY, patch: { tkRef: "TEST-3001", tkName: "MIKA", tkPeople: "3 adults", tkSeat: "Car 7 · 10A–C" } });
    await add(SKY, "Mika", "Car 7 · 10A", 1, png(300, 300, 11));
    await add(SKY, "Aron", "Car 7 · 10B", 1, png(300, 300, 23));
    await add(SKY, "Tess", "Car 7 · 10C", 1, png(300, 300, 37));
    const picture = (await add(TEA, "", "", 1, png(300, 300, 71))).id;
    if (refused) tea = picture;
    await as("updateStop", { id: DINNER, patch: { tkRef: "TEST-0412", tkName: "MIKA", tkPeople: "3" } });
    await add(EXPRESS, "", "", 1, png(300, 300, 81));
  }
  backend.now = nowMs;
  backend.requests.length = 0;
  const handle = backend.handle;
  backend.handle = async (body) => (tea && body && body.action === "ticket" && body.args && body.args.id === tea ? { ok: false, error: "not_found", message: "That ticket picture is not here any more." } : handle(body));
  backend.call = as;
  return backend;
}

// Opens the app on Days and waits for the trip; on a trip day, for the Tickets key.
async function ready(page, opts = {}) {
  const backend = opts.backend || (await caseBackend(opts));
  await open(page, { backend, nowMs: opts.nowMs || NOON12, tab: "days", ...(opts.look === false ? { look: false } : {}), ...(opts.own ? { own: opts.own } : {}) });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .tk").length > 0), "the tickets draw");
  return backend;
}
const kept = (page, ids) => picturesKept(page, ids);
async function goTickets(page) {
  await until(() => visible(page, "#ticketsBtn"), "the Tickets key is in the bar");
  await page.click("#ticketsBtn");
  await until(() => page.evaluate(() => document.getElementById("vTickets").classList.contains("is-active") && !!document.querySelector("#vTickets .pc-case")), "the pass case shows");
}
// Every picture has come or been refused (the tea ceremony's always is) and the line that says so is up. Until then
// each one that lands draws the case again and moves it, and a mouse click with that between its press and its
// release goes nowhere (WebKit, Dec 23). A finger's tap is not lost so in Chrome.
const picturesIn = (page) => until(() => page.evaluate(() => {
  const r = globalThis.__matTest.ready, m = r.model();
  return r.decided() && !!m && m.kind === "failed" && document.getElementById("phone").classList.contains("net-on");
}), "the pictures are in, one refused, and the line says so", 10000);
// The Before pad is up as a sheet over the tab (a view put away still has a size, so visible() cannot say).
const sheetUp = (page) => page.evaluate(() => {
  const v = document.getElementById("vBefore");
  return v.classList.contains("as-sheet") && v.classList.contains("is-active") && !document.getElementById("todos").hidden;
});
const keys = (page) => page.evaluate(() => [...document.querySelectorAll("#nav button")].filter((b) => !b.hidden && b.getClientRects().length).map((b) => b.dataset.tab || b.id));
// The stub is up and its tear has finished (css/tickets.css, 0.46 s). A tap on a key of a
// stub still tearing in can land beside it as it moves: on the v95 gate (run 48974614364)
// Add screenshot was tapped mid-tear, nothing took the tap and the stub stayed. A redraw
// replaces the stub and cancels the old one's tear (AbortError): wait on the one up now.
const stubUp = async (page) => {
  await until(() => page.evaluate(() => {
    const t = document.getElementById("tix");
    return !!t && !t.hidden && !!t.querySelector(".tstub");
  }), "the stub is up");
  await page.evaluate(async () => {
    for (;;) {
      try {
        return await Promise.all(document.getElementById("tix").getAnimations({ subtree: true }).filter((a) => a.animationName === "tear").map((a) => a.finished));
      } catch (e) {
        if (e.name !== "AbortError") throw e;
      }
    }
  });
};
const stubTitle = (page) => text(page, "#tix .stub-t");
const closeStub = async (page) => {
  await page.click("#tix [data-close]");
  await until(() => page.evaluate(() => document.getElementById("tix").hidden), "the stub goes");
};
// The tear (or the sheet's rise) has stopped. Not `animation.finished`: that rejects with
// AbortError when the stub repaints and cancels the animation; a cancelled one is gone from
// getAnimations(), so waiting for none to be running is right either way.
const torn = (page) => until(() => page.evaluate(() => !document.getAnimations().some((a) => (a.animationName === "tear" || a.animationName === "bsUp") && a.playState !== "finished")), "the tear has finished");
const noSideways = (page) => page.evaluate(() => {
  const v = document.getElementById("vTickets");
  const over = [...v.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5).map((e) => e.className);
  return { doc: document.scrollingElement.scrollWidth <= innerWidth, view: v.scrollWidth <= v.clientWidth, over };
});
// Whole-page screenshot of the case: the view laid out at its full height for the picture.
async function shot(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  // The views fade over .16 s of real time: wait until the one leaving has gone.
  await until(() => page.evaluate(() => [...document.querySelectorAll(".view")].every((v) => getComputedStyle(v).opacity === (v.classList.contains("is-active") ? "1" : "0"))), "the views have faded");
  await page.screenshot({ path: SHOTS + "/" + name });
}

const cases = [];

cases.push({
  name: "the key: Before before the first day, Tickets from 00:00 on Day 1 in its place, Ring up still in the middle; a key by keyboard",
  async run({ page }) {
    // The bar's keys are the transfer look's here (look C1's bar: brief 4.6, checked in todos and sunday).
    const backend = await ready(page, { nowMs: EVE, look: false });
    await until(() => visible(page, "#beforeBtn"), "Before is in the bar before the trip");
    assert.equal(await visible(page, "#ticketsBtn"), false, "no Tickets key before the trip");
    assert.deepEqual(await keys(page), ["days", "before", "ring", "money", "youBtn"]);
    await advance(page, backend, 3 * 60 * 1000);
    await until(() => visible(page, "#ticketsBtn"), "Day 1: the Tickets key");
    assert.equal(await visible(page, "#beforeBtn"), false, "Before has given its place");
    assert.deepEqual(await keys(page), FIVE);
    // A key: label, small line, no badge (nothing today on Day 1 in this plan).
    await expectText(page, "#ticketsBtn", "Tickets");
    assert.equal(await visible(page, "#ticketsN"), false, "no badge at zero");
    assert.equal(await page.evaluate(() => document.getElementById("ticketsBtn").getAttribute("aria-label")), "Tickets");
    // Reached by keyboard and opened with Enter.
    await page.focus('#nav [data-tab="days"]');
    await page.keyboard.press(tabKey(page));
    assert.equal(await page.evaluate(() => document.activeElement.id), "ticketsBtn");
    await page.keyboard.press("Enter");
    await until(() => page.evaluate(() => document.getElementById("vTickets").classList.contains("is-active")), "Enter opens Tickets");
    assert.equal(await page.evaluate(() => document.getElementById("ticketsBtn").getAttribute("aria-current")), "page");
    // The Tickets key is a key like the others.
    const k = await page.evaluate(() => {
      const css = (sel, p) => getComputedStyle(document.querySelector(sel))[p];
      return [css("#ticketsBtn", "height"), css("#ticketsBtn", "borderTopLeftRadius"), css("#ticketsBtn", "fontWeight"), css('#nav [data-tab="money"]', "fontSize") === css("#ticketsBtn", "fontSize")];
    });
    assert.deepEqual(k, ["56px", "0px", "800", true]);
    // Leaving the app on Tickets: it is not what it opens on next time.
    assert.notEqual(await page.evaluate(() => localStorage.getItem("chi.tab")), "tickets");
  },
});

cases.push({
  name: "the window holds the next ticket; the window and Show ticket open the same stub as the stop does; the head line and the badge count",
  async run({ page }) {
    await ready(page);
    await kept(page, [MEIJI, LUNCH, SKY, EXPRESS]);
    await until(() => visible(page, "#ticketsN"), "the badge shows");
    // Sky and the tea ceremony; dinner is a booking (a number alone), not counted.
    assert.equal(await text(page, "#ticketsN"), "2");
    assert.equal(await page.evaluate(() => document.getElementById("ticketsBtn").getAttribute("aria-label")), "Tickets, 2 still to come today");
    await goTickets(page);
    await expectText(page, "#pcTitle", "Tickets Sat Dec 12 · today");
    await expectText(page, ".pc-come", "3 to come");
    await expectText(page, ".pc-case > .pc-foil", "Next ticketToday · 2 left");
    await expectText(page, "#pcWin .pc-tk .pc-title", "Shibuya Sky");
    await expectText(page, "#pcWin .pc-kind", "Ticket14:00");
    await expectText(page, "#pcWin .pc-lv", "NextLeave by 13:30 · in 10 min");
    await expectText(page, "#pcWin .pc-st", "3 codes · on this phone");
    await expectText(page, "#pcWin .pc-bn", "Sat Dec 12");
    await expectText(page, "#pcWin .num", "Day 3");
    // Mika's own code (whose, issue #83): his seat.
    await expectText(page, "#pcShow", "Show ticketYours · Car 7 · 10A");
    // The first picture (this phone's person's) small in the window.
    await until(() => page.evaluate(() => {
      const img = document.querySelector("#pcWin .pc-th img");
      return img && img.complete && img.naturalWidth > 0 && img.src.startsWith("blob:");
    }), "the picture shows in the window");
    // The window opens the stub.
    await page.click("#pcWin .pc-tk");
    await stubUp(page);
    assert.equal(await stubTitle(page), "Shibuya Sky");
    assert.equal(await page.evaluate(() => document.querySelectorAll("#tix .pp-pg").length), 3, "the same stub: three codes, swiped");
    await torn(page);
    await closeStub(page);
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.closest("#pcWin") !== null), true, "focus back on the window");
    // Show ticket opens it too.
    await page.click("#pcShow");
    await stubUp(page);
    assert.equal(await stubTitle(page), "Shibuya Sky");
    await torn(page);
    await closeStub(page);
    assert.equal(await page.evaluate(() => document.activeElement.id), "pcShow");
  },
});

cases.push({
  name: "the pockets: today, earlier today, later days; a slot opens its stub; the two kinds of status; a booking is in no pocket",
  async run({ page }) {
    await ready(page);
    await kept(page, [MEIJI, LUNCH, SKY, EXPRESS]);
    await goTickets(page);
    const pockets = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll(".pc-slots")].map((p) => [p.dataset.pocket, [...p.querySelectorAll(".pc-pk")].map((b) => b.dataset.id)])));
    // A number alone (dinner, Senso-ji) is a booking, not a ticket (version 50): in no pocket, not counted.
    assert.deepEqual(pockets, { today: ["planstop1206"], earlier: ["planstop1202", "planstop1201"], later: ["planstop1301"] }, "no Used pocket on the first day");
    const foils = await page.evaluate(() => [...document.querySelectorAll(".pc-case > .pc-foil")].map((f) => f.textContent));
    assert.deepEqual(foils, ["Next ticketToday · 2 left", "Earlier today · still here to show2", "Later days1 in this pocket"]);
    await expectText(page, "#ticketsN", "2");
    // Pictures this phone cannot fetch: the dashed outline, needs signal once.
    const slot = (id) => '.pc-pk[data-id="' + id + '"]';
    await until(() => page.evaluate((s) => document.querySelector(s).classList.contains("is-needs"), slot(TEA)), "the tea ceremony needs signal");
    await expectText(page, slot(TEA) + " .pc-st", "1 code · needs signal once");
    assert.equal(await page.evaluate((s) => getComputedStyle(document.querySelector(s)).borderTopStyle, slot(TEA)), "dashed", "a dashed outline of a ticket");
    assert.equal(await page.evaluate((s) => !!document.querySelector(s), slot(DINNER)), false, "a booking has no slot");
    // On this phone.
    // Calmer tab: a saved ticket's slot says nothing; only a problem is spoken (needs signal, not in MAT, a reference).
    assert.equal(await page.$(slot(EXPRESS) + " .pc-st"), null, "a saved ticket's slot has no status line");
    // A later day's date under the time; at the right, whose it is.
    await expectText(page, slot(EXPRESS) + " .pc-t", "10:08Sun 13");
    await expectText(page, slot(EXPRESS) + " .wh-col", "AllAll of us");
    assert.equal(await page.$(slot(LUNCH) + " .pc-st"), null, "a saved ticket's slot has no status line");
    // Earlier today: whole strength, no strike-through, with how long ago.
    const early = await page.evaluate((s) => {
      const b = document.querySelector(s);
      return { line: getComputedStyle(b.querySelector(".pc-nt")).textDecorationLine, op: getComputedStyle(b).opacity, ago: b.querySelector(".pc-ago").textContent, used: b.classList.contains("is-used") };
    }, slot(MEIJI));
    assert.deepEqual(early, { line: "none", op: "1", ago: "4 h 20 min ago", used: false });
    // Names that read sensibly.
    assert.equal(await page.evaluate((s) => document.querySelector(s).getAttribute("aria-label"), slot(MEIJI)), "Earlier today: Meiji Shrine, 09:00, 4 hours 20 minutes ago, 1 code, on this phone, one code for all of us");
    // Every slot opens its own stub.
    for (const [id, title] of [[EXPRESS, "Limited express to Nara"], [MEIJI, "Meiji Shrine"], [TEA, "Tea ceremony"]]) {
      await page.click(slot(id));
      await stubUp(page);
      assert.equal(await stubTitle(page), title);
      await torn(page);
      await closeStub(page);
      assert.equal(await page.evaluate(() => document.activeElement.dataset.id), id, "focus back on the slot");
    }
  },
});

cases.push({
  name: "#130: past a ticket's grace it moves up to Earlier today at full strength, the next one takes the window, and with no signal a tap still opens its code; Used holds earlier days only",
  async run({ page }) {
    const backend = await ready(page);
    await kept(page, [MEIJI, LUNCH, SKY, EXPRESS]);
    await goTickets(page);
    await expectText(page, "#pcWin .pc-title", "Shibuya Sky");
    // 14:31: the 14:00 ticket is 31 minutes past, the tea ceremony is next.
    await advance(page, backend, 71 * 60 * 1000);
    await until(() => page.evaluate(() => !!document.querySelector('[data-pocket="earlier"] .pc-pk[data-id="planstop1203"]')), "Shibuya Sky moves to Earlier today");
    await expectText(page, "#pcWin .pc-title", "Tea ceremony");
    const r = await page.evaluate(() => {
      const b = document.querySelector('[data-pocket="earlier"] .pc-pk[data-id="planstop1203"]');
      return { ago: b.querySelector(".pc-ago").textContent, label: b.getAttribute("aria-label"), op: getComputedStyle(b).opacity, line: getComputedStyle(b.querySelector(".pc-nt")).textDecorationLine, used: !!document.querySelector('[data-pocket="used"]'), order: [...document.querySelectorAll('[data-pocket="earlier"] .pc-pk')].map((x) => x.dataset.id) };
    });
    assert.deepEqual(r, { ago: "31 min ago", label: "Earlier today: Shibuya Sky, 14:00, 31 minutes ago, 3 codes, on this phone, yours, Car 7 · 10A", op: "1", line: "none", used: false, order: ["planstop1203", "planstop1202", "planstop1201"] });
    await shot(page, "earlier-today.png");
    // The minute's tick moves "ago" and leaves focus on a focused Earlier-today slot.
    await page.focus('[data-pocket="earlier"] .pc-pk[data-id="planstop1202"]');
    await page.evaluate(() => { window.__earlyBtn = document.activeElement; });
    await advance(page, backend, 60 * 1000);
    await until(() => page.evaluate(() => document.querySelector('[data-pocket="earlier"] .pc-pk[data-id="planstop1203"] .pc-ago').textContent === "32 min ago"), "ago moves with the clock");
    assert.equal(await page.evaluate(() => document.querySelector('[data-pocket="earlier"] .pc-pk[data-id="planstop1203"]').getAttribute("aria-label").includes("32 minutes ago, 3 codes")), true, "and its name");
    assert.deepEqual(await page.evaluate(() => ({ same: document.activeElement === window.__earlyBtn && window.__earlyBtn.isConnected, id: document.activeElement.dataset.id })), { same: true, id: "planstop1202" }, "focus stays on the slot across the tick");
    // No signal: a tap still opens the code.
    backend.failWith = "network";
    await page.context().setOffline(true);
    await page.focus('.pc-pk[data-id="planstop1203"]');
    await page.keyboard.press("Enter");
    await stubUp(page);
    assert.equal(await stubTitle(page), "Shibuya Sky");
    await until(() => page.evaluate(() => {
      const imgs = [...document.querySelectorAll("#tix .stub-code img")];
      return imgs.length === 3 && imgs.every((i) => i.complete && i.naturalWidth > 0);
    }), "the three codes show with no signal");
    await closeStub(page);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.id), "planstop1203", "focus back on the slot");
    await page.context().setOffline(false);
  },
});

for (const viewport of [null, { width: 320, height: 568 }]) {
  cases.push({
    name: "#168" + (viewport ? " at 320 × 568" : "") + ": with nothing left today the heading says so, and the window's ticket on a later day says its day",
    ...(viewport ? { viewport } : {}),
    async run({ page }) {
      // 22:00 on Sat Dec 12: the day's tickets are behind; the next is Sunday's express at 10:08.
      await ready(page, { nowMs: Date.parse("2037-12-12T22:00:00-06:00") });
      await kept(page, [MEIJI, LUNCH, SKY, EXPRESS]);
      await goTickets(page);
      await expectText(page, ".pc-case > .pc-foil", "Next ticketNothing left today");
      await expectText(page, "#pcWin .pc-title", "Limited express to Nara");
      // The next day is Tomorrow (fix round 1, M5).
      await expectText(page, "#pcWin .pc-kind", "TicketTomorrow · 10:08");
      assert.match(await page.getAttribute("#pcWin .pc-tk", "aria-label"), /^Show ticket: Limited express to Nara, Tomorrow · 10:08, /);
      assert.deepEqual(await noSideways(page), { doc: true, view: true, over: [] });
      await shot(page, "next-later-day" + (viewport ? "-320" : "") + ".png");
    },
  });
}

cases.push({
  name: "with no signal the case still shows everything from the phone, and a slot still opens its stub",
  async run({ page }) {
    const backend = await ready(page);
    await kept(page, [MEIJI, LUNCH, SKY, EXPRESS]);
    backend.failWith = "network";
    await page.context().setOffline(true);
    await goTickets(page);
    await expectText(page, "#pcWin .pc-st", "3 codes · on this phone");
    await page.click("#pcShow");
    await stubUp(page);
    await until(() => page.evaluate(() => {
      const imgs = [...document.querySelectorAll("#tix .stub-code img")];
      return imgs.length === 3 && imgs.every((i) => i.complete && i.naturalWidth > 0);
    }), "the three codes show with no signal");
    await torn(page);
    await closeStub(page);
    await page.context().setOffline(false);
  },
});

cases.push({
  name: "#99 after the last day: no Before slip on the Tickets tab though two are still open; on the last day it is there",
  async run(ctx) {
    const { page } = ctx;
    await ready(page, { nowMs: Date.parse("2037-12-21T10:00:00-06:00"), tickets: false });
    await goTickets(page);
    await until(() => page.evaluate(() => !!document.querySelector("#vTickets .pc-case")), "the case draws");
    assert.equal(await visible(page, "#pcSlip"), false, "no to-do slip after the trip");
    const last = await ctx.newPhone();
    await ready(last, { nowMs: Date.parse("2037-12-20T10:00:00-06:00"), tickets: false });
    await goTickets(last);
    await until(() => visible(last, "#pcSlip"), "the slip on the last day");
    await expectText(last, "#pcSlip", "2 still to bookOpen");
  },
});

cases.push({
  name: "the Before slip: the count, Open shows the pad as a sheet over the tab, Done and Escape close it, it goes when the last is ticked",
  async run({ page }) {
    const backend = await ready(page);
    await goTickets(page);
    await until(() => visible(page, "#pcSlip"), "the slip is tucked behind the case");
    await expectText(page, "#pcSlip", "2 still to bookOpen");
    assert.equal(await page.evaluate(() => document.getElementById("pcSlip").getAttribute("aria-label")), "To-do: 2 still to book. Open");
    await picturesIn(page);
    await page.click("#pcSlip");
    await until(() => sheetUp(page), "the pad shows");
    await torn(page);
    const sh = await page.evaluate(() => {
      const v = document.getElementById("vBefore");
      return { sheet: v.classList.contains("as-sheet"), active: v.classList.contains("is-active"), inert: v.inert, under: document.getElementById("vTickets").classList.contains("is-active"), underInert: document.getElementById("vTickets").inert, scrim: !document.getElementById("beforeScrim").hidden, focus: document.activeElement.id, tab: document.getElementById("ticketsBtn").classList.contains("is-active"), z: getComputedStyle(v).zIndex };
    });
    assert.deepEqual(sh, { sheet: true, active: true, inert: false, under: true, underInert: true, scrim: true, focus: "beforeDone", tab: true, z: "24" });
    // Done closes it, focus back on the slip.
    await page.click("#beforeDone");
    await until(async () => !(await sheetUp(page)), "the sheet goes");
    assert.equal(await page.evaluate(() => document.activeElement.id), "pcSlip");
    assert.equal(await page.evaluate(() => document.getElementById("vTickets").inert), false);
    // Escape closes it too; and the scrim.
    await page.click("#pcSlip");
    await until(() => sheetUp(page), "the pad shows");
    await page.keyboard.press("Escape");
    await until(async () => !(await sheetUp(page)), "Escape closes it");
    await page.click("#pcSlip");
    await until(() => sheetUp(page), "the pad shows");
    await torn(page);
    await page.mouse.click(200, 30);
    await until(async () => !(await sheetUp(page)), "the scrim closes it");
    // Tick both; the last one takes the sheet and the slip with it.
    await page.click("#pcSlip");
    await until(() => sheetUp(page), "the pad shows");
    for (const id of ["1", "2"]) {
      await page.dispatchEvent('#bwOpen .bw-r[data-id="' + id + '"] .bw-b', "click");
      await page.waitForTimeout(260);
      await page.dispatchEvent('#bwOpen .bw-r[data-id="' + id + '"] .bw-tick', "click");
      await until(() => backend.fake.tables.Todos.find((r) => r.id === id).ticked_by === "Mika", "ticked " + id);
      await advance(page, backend, 1700);
    }
    await until(async () => !(await visible(page, "#pcSlip")), "the slip goes once nothing is left to tick");
    await until(async () => !(await sheetUp(page)), "the sheet goes with it");
    assert.equal(await page.evaluate(() => document.getElementById("vTickets").classList.contains("is-active")), true, "still on Tickets");
    assert.equal(await page.evaluate(() => document.getElementById("beforeScrim").hidden), true);
    assert.equal(await visible(page, "#beforeBtn"), false, "and no Before key");
  },
});

cases.push({
  name: "empty: the case with an empty window and how to add one; no Show ticket, no pockets, no badge",
  async run({ page }) {
    await ready(page, { tickets: false, items: null });
    await goTickets(page);
    await expectText(page, "#pcWin .pc-none", "No tickets yet.To add a ticket picture, open a stop, tap Edit, then add it under Ticket.");
    assert.equal(await page.$("#pcShow"), null);
    assert.equal(await page.$(".pc-slots"), null);
    assert.equal(await page.$("#pcSlip"), null, "nothing open in Before: no slip");
    assert.equal(await visible(page, "#ticketsN"), false);
    assert.equal(await page.$(".pc-come"), null, "nothing to come: no count");
    await shot(page, "phone-empty.png");
  },
});

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
  cases.push({
    name: "a booking and no ticket picture, at " + viewport.width + ": Tickets names the booking and Show booking opens it in one tap, with no signal",
    viewport,
    async run({ page }) {
      const backend = await caseBackend({ tickets: false, items: null });
      assert.equal((await backend.call("updateStop", { id: DINNER, patch: { tkRef: "TEST-0412", tkName: "MIKA" } })).ok, true);
      await ready(page, { backend });
      backend.failWith = "network";
      await page.context().setOffline(true);
      await goTickets(page);
      await expectText(page, ".pc-case > .pc-foil", "Next bookingToday");
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#pcWin .pc-none > *")].map((n) => n.textContent)), ["Dinner", "Sat Dec 12 · 19:00", "Booking ref TEST-0412 · under MIKA"]);
      await expectText(page, ".pc-say", "To add a ticket picture, open a stop, tap Edit, then add it under Ticket.");
      assert.equal(await page.$("#pcShow"), null, "no Show ticket");
      assert.deepEqual(await noSideways(page), { doc: true, view: true, over: [] });
      assert.deepEqual((await tapTargets(page, "#vTickets button")).small, [], "every control at least 44 px each way");
      await shot(page, "next-booking-" + viewport.width + ".png");
      await page.click('.pc-show[data-act="booking"]');
      await atRest(page, "#bks", { message: "the booking sheet opens" });
      assert.match(await text(page, "#bks"), /TEST-0412/);
      await page.click("#bksDone");
      await atRest(page, "#bks", { open: false });
      assert.equal(await page.evaluate(() => document.activeElement.dataset.act), "booking", "focus back on Show booking");
      await page.context().setOffline(false);
    },
  });
}

cases.push({
  name: "tonight's booking stands over a ticket for a later day; two hours after its time it goes",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    const at = Date.parse("2037-12-12T18:30:00-06:00"); // the day's tickets are behind; Dinner is a booking at 19:00
    const backend = await ready(page, { nowMs: at });
    await kept(page, [MEIJI, LUNCH, SKY, EXPRESS]);
    await goTickets(page);
    const foils = () => page.evaluate(() => [...document.querySelectorAll(".pc-case > .pc-foil")].slice(0, 2).map((f) => f.textContent));
    assert.deepEqual(await foils(), ["Next bookingToday", "Next ticketSun Dec 13"]);
    assert.equal(await page.evaluate(() => document.querySelector(".pc-case > .pc-win .pc-none b").textContent), "Dinner");
    await expectText(page, "#pcWin .pc-title", "Limited express to Nara");
    await shot(page, "booking-first.png");
    await advance(page, backend, 150 * 60 * 1000); // 21:00
    await until(async () => (await foils())[0] === "Next ticketNothing left today", "the booking is over");
  },
});

cases.push({
  name: "another traveller's booking says whose and where yours is, at 320; on their own phone it reads as theirs",
  viewport: { width: 320, height: 568 },
  async run({ page, newPhone }) {
    const backend = await caseBackend({ tickets: false, items: null });
    assert.equal((await backend.call("updateStop", { id: DINNER, patch: { tkRef: "TEST-0412", tkName: "ARON", tkPeople: "Aron" } })).ok, true);
    const lines = (p) => p.evaluate(() => [...document.querySelectorAll("#pcWin .pc-none > *")].map((n) => n.textContent));
    await ready(page, { backend, own: "Mika" });
    await goTickets(page);
    assert.deepEqual(await lines(page), ["Dinner", "Sat Dec 12 · 19:00", "Aron’s booking · TEST-0412", "This is Aron’s booking. Yours is in your own email."]);
    assert.equal(await page.getAttribute('.pc-show[data-act="booking"]', "aria-label"), "Show booking: Dinner, Aron’s booking");
    assert.deepEqual(await noSideways(page), { doc: true, view: true, over: [] });
    await shot(page, "next-booking-other.png");
    const own = await newPhone();
    await ready(own, { backend, own: "Aron" });
    await goTickets(own);
    assert.deepEqual(await lines(own), ["Dinner", "Sat Dec 12 · 19:00", "Booking ref TEST-0412 · under ARON"]);
  },
});

cases.push({
  name: "a booking that has begun gives way to the next one 30 minutes before it, with the tab open",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    const at = Date.parse("2037-12-12T18:00:00-06:00");
    const backend = await caseBackend({ nowMs: at, tickets: false, items: null });
    const patch = async (id, p) => assert.equal((await backend.call("updateStop", { id, patch: p })).ok, true);
    await patch(TEA, { tkRef: "TEST-0417" }); // 17:00, begun
    await patch(DINNER, { tkRef: "TEST-0412" }); // 19:00
    await ready(page, { backend, nowMs: at });
    await goTickets(page);
    const name = () => page.evaluate(() => document.querySelector(".pc-case .pc-none b").textContent);
    assert.equal(await name(), "Tea ceremony", "18:00: the two hours are not up");
    await advance(page, backend, 31 * 60 * 1000);
    await until(async () => (await name()) === "Dinner", "18:31: dinner is near");
  },
});

cases.push({
  name: "a booking today with no time stands over today's timed ticket, both on the first screen",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    // Every picture comes: the 45 px line about one that could not is not part of what this measures.
    const backend = await caseBackend({ refused: false });
    assert.equal((await backend.call("updateStop", { id: "planstop1205", patch: { tkRef: "TEST-0418" } })).ok, true); // Buy gloves
    await ready(page, { backend });
    await kept(page, [MEIJI, LUNCH, SKY, TEA, EXPRESS]);
    await goTickets(page);
    await until(() => page.evaluate(() => !document.getElementById("phone").classList.contains("net-on")), "no line over the tab");
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".pc-case .pc-none")].map((b) => b.textContent)), ["Buy glovesSat Dec 12Booking ref TEST-0418"]);
    await expectText(page, "#pcWin .pc-title", "Shibuya Sky");
    const [show, nav] = await page.evaluate(() => [document.getElementById("pcShow").getBoundingClientRect().bottom, document.getElementById("nav").getBoundingClientRect().top]);
    assert.ok(show <= nav, "Show ticket is above the bar: " + show + " of " + nav);
  },
});

// The same with the line about a missing picture up: the tab starts 45 px lower, and Show ticket still stands
// whole above the bar, on both sizes of phone the owner's trip is on.
for (const viewport of [{ width: 390, height: 844 }, { width: 393, height: 852 }]) {
  cases.push({
    name: "a booking today with no time over today's timed ticket, the status line up, at " + viewport.width + " × " + viewport.height + ": Show ticket stands whole above the bar",
    viewport,
    async run({ page }) {
      const backend = await caseBackend();
      assert.equal((await backend.call("updateStop", { id: "planstop1205", patch: { tkRef: "TEST-0418" } })).ok, true); // Buy gloves
      await ready(page, { backend });
      await kept(page, [MEIJI, LUNCH, SKY, EXPRESS]);
      await goTickets(page);
      await picturesIn(page);
      await expectText(page, "#pcWin .pc-title", "Shibuya Sky");
      assert.equal(await page.evaluate(() => document.querySelectorAll(".pc-case .pc-none").length), 1, "the booking stands over it");
      const g = await page.evaluate(() => {
        const r = document.getElementById("pcShow").getBoundingClientRect();
        const at = document.elementFromPoint(r.left + r.width / 2, r.bottom - 2);
        return { bottom: r.bottom, nav: document.getElementById("nav").getBoundingClientRect().top, own: !!at && !!at.closest("#pcShow"), scrolled: document.getElementById("vTickets").scrollTop };
      });
      assert.equal(g.scrolled, 0, "read from the top of the tab");
      assert.ok(g.bottom <= g.nav && g.own, "Show ticket is above the bar: " + JSON.stringify(g));
    },
  });
}

// The same on the owner's phone (a Home Screen icon, 59 and 34 points of inset), the booking's name, reference and
// the name it is under all long: only that last one is cut, on one line, and the booking's own card has it whole.
cases.push({
  name: "a long booking today over today's timed ticket, the status line up, at 393 × 852 with the phone's insets: Show ticket stands whole above the bar, only the name it is under is cut",
  viewport: { width: 393, height: 852 },
  async run({ page }) {
    const TITLE = "Made-up winter lantern show, late entry";
    const REF = "TEST-0418-7731-QX";
    const UNDER = "Mika Example-Samplewood, a party of two at the late door"; // three lines with its reference, were it whole
    const backend = await caseBackend();
    assert.equal((await backend.call("updateStop", { id: "planstop1205", patch: { title: TITLE, tkRef: REF, tkName: UNDER } })).ok, true);
    await inset(page, 59);
    await ready(page, { backend });
    await kept(page, [MEIJI, LUNCH, SKY, EXPRESS]);
    await goTickets(page);
    await picturesIn(page);
    await expectText(page, "#pcWin .pc-title", "Shibuya Sky");
    const g = await page.evaluate(() => {
      const r = document.getElementById("pcShow").getBoundingClientRect();
      const box = document.querySelector(".pc-case .pc-none"), under = box.querySelector(".pc-under");
      const lines = (n) => { const g = document.createRange(); g.selectNodeContents(n); return new Set([...g.getClientRects()].map((c) => Math.round(c.top))).size; };
      const cut = [...box.querySelectorAll("b, span")].filter((n) => getComputedStyle(n).display !== "inline" && n.scrollWidth > n.clientWidth + 1).map((n) => n.className);
      const at = document.elementFromPoint(r.left + r.width / 2, r.bottom - 2);
      return { bottom: r.bottom, nav: document.getElementById("nav").getBoundingClientRect().top, own: !!at && !!at.closest("#pcShow"),
        text: [...box.children].map((n) => n.textContent), under: under ? lines(under.lastChild) : 0, cut, dot: under && under.querySelector("i") ? Math.round(under.querySelector("i").getBoundingClientRect().right - box.getBoundingClientRect().left) : null, net: document.getElementById("net").getBoundingClientRect().height };
    });
    assert.deepEqual(g.text, [TITLE, "Sat Dec 12", "Booking ref " + REF + " · under " + UNDER]);
    assert.ok(g.net >= 44, "the status line is up: " + g.net);
    assert.ok(g.bottom <= g.nav && g.own, "Show ticket is above the bar: " + JSON.stringify(g));
    assert.equal(g.under, 1, "whom it is under is one line");
    assert.equal(g.dot, 0, "the dot between them is out of the box, where it is cut off: the name starts a line of its own");
    assert.deepEqual(g.cut.filter((c) => c !== "pc-under"), [], "nothing else is cut");
    // Its own card has the whole of it, uncut.
    await page.click('.pc-case .pc-show[data-act="booking"]');
    await until(() => page.evaluate((u) => {
      const n = [...document.querySelectorAll("body *")].reverse().find((x) => !x.closest(".pc-case") && x.getClientRects().length && x.textContent.includes(u));
      return !!n && (getComputedStyle(n).display === "inline" || n.scrollWidth <= n.clientWidth + 1);
    }, UNDER), "the booking's own card has the whole name");
  },
});

cases.push({
  name: "the picture of the tab at 390 wide, Before slip and every kind of slot",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await ready(page);
    await kept(page, [MEIJI, LUNCH, SKY, EXPRESS]);
    await goTickets(page);
    await until(() => page.evaluate(() => document.querySelector('.pc-pk[data-id="planstop1206"]').classList.contains("is-needs")), "the tea ceremony needs signal");
    await until(() => page.evaluate(() => {
      const img = document.querySelector("#pcWin .pc-th img");
      return img && img.complete && img.naturalWidth > 0;
    }), "the window's picture");
    const w = await noSideways(page);
    assert.deepEqual(w, { doc: true, view: true, over: [] });
    // The whole case in one picture: a phone tall enough to hold it.
    const h = await page.evaluate(() => Math.ceil(document.querySelector("#vTickets .pc").getBoundingClientRect().height + 140));
    await page.setViewportSize({ width: 390, height: Math.max(844, h) });
    await page.waitForTimeout(200);
    await shot(page, "phone.png");
  },
});

for (const width of [320, 390]) {
  cases.push({
    name: "the bar at " + width + " px with the Tickets key: Days, Tickets, Ring up, Money, You on one line, nothing clipped, the badge inside its key",
    viewport: { width, height: 700 },
    async run({ page }) {
      await ready(page);
      await until(() => visible(page, "#ticketsN"), "the badge shows");
      for (const tab of ["days", "tickets"]) {
        await page.click('#nav button[data-tab="' + tab + '"]');
        const shape = await page.evaluate(() => {
          const items = [...document.querySelectorAll("#nav button")].filter((b) => !b.hidden);
          const nav = document.getElementById("nav").getBoundingClientRect();
          const rects = items.map((b) => b.getBoundingClientRect());
          const overlap = rects.some((a, i) => rects.some((c, j) => j > i && a.left < c.right - 0.5 && c.left < a.right - 0.5));
          const clipped = items.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.id || b.dataset.tab);
          const p = document.getElementById("ticketsN").getBoundingClientRect();
          const k = document.getElementById("ticketsBtn").getBoundingClientRect();
          // Each text run inside the Tickets key is on one line and inside it.
          const tight = [];
          const walker = document.createTreeWalker(document.getElementById("ticketsBtn"), NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            if (!n.textContent.trim()) continue;
            const r = document.createRange();
            r.selectNodeContents(n);
            const tr = r.getBoundingClientRect();
            if (r.getClientRects().length > 1 || tr.left < k.left + 1 || tr.right > k.right - 1) tight.push(n.textContent);
          }
          return { ids: items.map((b) => b.dataset.tab || b.id), overlap, clipped, tight, inside: rects.every((r) => r.left >= nav.left - 0.5 && r.right <= nav.right + 0.5), pill: p.left >= k.left - 0.5 && p.right <= k.right + 0.5 && p.top >= k.top - 0.5, page: document.documentElement.scrollWidth <= innerWidth };
        });
        assert.deepEqual(shape, { ids: FIVE, overlap: false, clipped: [], tight: [], inside: true, pill: true, page: true }, "on " + tab);
      }
    },
  });
}

cases.push({
  name: "320 × 568: the case fits without sideways scroll, long names wrap or ellipsis, Show ticket and every slot a full tap target",
  viewport: { width: 320, height: 568 },
  async run({ page }) {
    const backend = await caseBackend();
    await backend.call("updateStop", { id: SKY, patch: { title: "Shibuya Sky observation deck, sunset entry for three" } });
    await ready(page, { backend });
    await kept(page, [MEIJI, LUNCH, SKY, EXPRESS]);
    await goTickets(page);
    await until(() => page.evaluate(() => document.querySelector('.pc-pk[data-id="planstop1206"]').classList.contains("is-needs")), "the tea ceremony needs signal");
    assert.deepEqual(await noSideways(page), { doc: true, view: true, over: [] });
    const t = await tapTargets(page, "#vTickets button");
    if (t.skipped.length) console.log("      not drawn, skipped: " + t.skipped.join(", "));
    assert.deepEqual(t.small, [], "every control at least 44 px each way");
    // The head line's date and count never run into each other; the status lines are whole.
    const head = await page.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.getElementById("pcTitle"));
      const a = [...range.getClientRects()].filter((r) => r.width > 0);
      const c = document.querySelector(".pc-come").getBoundingClientRect();
      const st = [...document.querySelectorAll("#vTickets .pc-st")].filter((e) => e.scrollWidth > e.clientWidth + 1).length;
      // 1 px of slack: WebKit's text boxes stand 0.6 px taller than Chrome's on the same layout (2026-12-12).
      return { apart: a.every((r) => r.right <= c.left + 1 || r.top >= c.bottom - 1 || r.bottom <= c.top + 1), cut: st };
    });
    assert.deepEqual(head, { apart: true, cut: 0 });
    await shot(page, "phone-320.png");
    // Earlier today at 320 px: the "ago" line is whole too.
    assert.equal(await page.evaluate(() => [...document.querySelectorAll("#vTickets .pc-ago")].filter((e) => e.scrollWidth > e.clientWidth + 1).length), 0);
  },
});

cases.push({
  name: "reduced motion: the case's keys and the Before sheet do not move",
  async run({ page }) {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await ready(page);
    await goTickets(page);
    const t = await page.evaluate(() => ["#pcShow", "#pcWin .pc-tk", "#pcSlip"].map((s) => getComputedStyle(document.querySelector(s)).transitionDuration));
    assert.ok(t.every((d) => parseFloat(d) <= 0.0001), t.join(" "));
    await picturesIn(page);
    await page.click("#pcSlip");
    await until(() => sheetUp(page), "the pad shows");
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById("vBefore")).animationName), "none");
  },
});

cases.push({
  name: "on a computer (1440 × 900): the case stands in the Days pane, the rail's Tickets key opens it, Days is the way back, Money stays",
  viewport: { width: 1440, height: 900 },
  mobile: false,
  async run({ page }) {
    await open(page, { backend: await caseBackend(), nowMs: NOON12, tab: "money" });
    await until(() => page.evaluate(() => document.querySelectorAll("#rc .rc-row").length > 0 && document.querySelectorAll("#rail .pg .tk").length > 0), "both panes draw");
    await kept(page, [MEIJI, LUNCH, SKY, EXPRESS]);
    await until(() => visible(page, "#ticketsBtn"), "the Tickets key is in the rail");
    assert.deepEqual(await keys(page), ["tickets", "ring", "youBtn"]);
    await page.click("#ticketsBtn");
    await until(() => page.evaluate(() => document.getElementById("vTickets").classList.contains("is-active") && !!document.querySelector("#vTickets .pc-case")), "the case shows");
    const r = await page.evaluate(() => {
      const R = (id) => document.getElementById(id).getBoundingClientRect().toJSON();
      const v = (id) => getComputedStyle(document.getElementById(id));
      return { t: R("vTickets"), d: R("vDays"), m: R("vMoney"), tShown: v("vTickets").pointerEvents !== "none", mShown: v("vMoney").opacity === "1" && !document.getElementById("vMoney").inert, dInert: document.getElementById("vDays").inert };
    });
    assert.ok(Math.abs(r.t.left - r.d.left) < 1 && Math.abs(r.t.width - r.d.width) < 1, "the case stands where the Days pane stands");
    assert.equal(r.mShown, true, "Money is still shown and usable");
    assert.equal(r.dInert, true);
    assert.deepEqual(await keys(page), ["days", "tickets", "ring", "youBtn"], "the Days key is the way back");
    // The stub opens in the Days pane.
    await page.click("#pcShow");
    await stubUp(page);
    const stub = await page.evaluate(() => document.getElementById("tix").getBoundingClientRect().toJSON());
    assert.ok(stub.right <= r.t.right + 60, "the stub stays over the Days pane");
    await torn(page);
    await closeStub(page);
    // The Before sheet opens over the Days pane only.
    await picturesIn(page);
    await page.click("#pcSlip");
    await until(() => sheetUp(page), "the pad shows");
    await torn(page);
    const bs = await page.evaluate(() => ({ b: document.getElementById("vBefore").getBoundingClientRect().toJSON(), s: document.getElementById("beforeScrim").getBoundingClientRect().toJSON() }));
    assert.ok(Math.abs(bs.b.left - r.t.left) < 1 && Math.abs(bs.b.width - r.t.width) < 1, "the sheet over the Days pane");
    assert.ok(bs.s.right <= r.m.left + 60, "the scrim leaves Money alone");
    await page.click("#beforeDone");
    await until(async () => !(await sheetUp(page)), "the sheet goes");
    await page.waitForTimeout(250);
    await shot(page, "desktop.png");
    await page.click('#nav [data-tab="days"]');
    await until(() => page.evaluate(() => document.getElementById("vDays").classList.contains("is-active")), "Days is back");
    assert.deepEqual(await keys(page), ["tickets", "ring", "youBtn"]);
    assert.equal(await page.evaluate(() => localStorage.getItem("chi.tab")), "money", "what the app remembers is left alone");
  },
});

cases.push({
  name: "the window's band: a light line colour gets the dark ink the stub uses, not white",
  async run({ page }) {
    // The coloured band is the transfer look's (look C1 prints a line dot and a kicker instead).
    await ready(page, { look: false });
    await goTickets(page);
    const band = () => page.evaluate(() => {
      const b = document.querySelector("#pcWin .pc-band");
      const w = document.querySelector("#pcWin .pc-tk");
      return { colour: w.style.getPropertyValue("--line"), ink: w.style.getPropertyValue("--line-ink"), text: getComputedStyle(b).color };
    });
    const w = await band();
    assert.equal(w.colour.toLowerCase(), "#9acd32", "Day 3 is a light green line");
    assert.equal(w.text, tok("--print", { look: false }), "dark text on the light band");
    await page.click("#pcWin .pc-tk");
    await stubUp(page);
    const stubInk = await page.evaluate(() => document.querySelector("#tix .tstub").style.getPropertyValue("--line-ink"));
    assert.equal(w.ink, stubInk, "the same ink as the stub");
    await torn(page);
    await closeStub(page);
  },
});

cases.push({
  name: "a minute passing changes the lead line in place: focus returns to the opener after the stub, and the picture is not redrawn",
  async run({ page }) {
    const backend = await ready(page);
    // Every picture has reached this phone first: a late one is a real change that redraws the case.
    await kept(page, [MEIJI, LUNCH, SKY, EXPRESS]);
    await goTickets(page);
    await until(() => page.evaluate(() => document.querySelector('.pc-pk[data-id="planstop1206"]').classList.contains("is-needs")), "the tea ceremony settles on needs signal");
    await expectText(page, "#pcWin .pc-lv", "NextLeave by 13:30 · in 10 min");
    await until(() => page.evaluate(() => {
      const img = document.querySelector("#pcWin .pc-th img");
      return img && img.complete && img.naturalWidth > 0;
    }), "the window's picture");
    await page.evaluate(() => {
      window.__pcKeep = { btn: document.querySelector("#pcShow"), win: document.querySelector("#pcWin .pc-tk"), img: document.querySelector("#pcWin .pc-th img") };
    });
    await page.click("#pcShow");
    await stubUp(page);
    await torn(page);
    await advance(page, backend, 2 * 60 * 1000);
    await until(() => page.evaluate(() => document.querySelector("#pcWin .pc-lv").textContent.includes("in 8 min")), "the line counts down");
    await closeStub(page);
    const r = await page.evaluate(() => ({
      focus: document.activeElement === window.__pcKeep.btn,
      sameWin: document.querySelector("#pcWin .pc-tk") === window.__pcKeep.win,
      sameImg: document.querySelector("#pcWin .pc-th img") === window.__pcKeep.img && window.__pcKeep.img.isConnected,
    }));
    assert.deepEqual(r, { focus: true, sameWin: true, sameImg: true });
  },
});

// ---------- issue #125 (the owner's pick A): a ticket with no picture says what to open ----------

// Sky is a flight whose boarding pass is in the airline's app (under Mika's name, with a
// reference), the tea ceremony a ticket collected at the counter, dinner a ticket not come
// yet with no reference but a booking (the name alone). No picture anywhere.
async function laterBackend() {
  const backend = await caseBackend({ tickets: false });
  const put = async (id, patch) => assert.equal((await backend.call("updateStop", { id, patch })).ok, true);
  await put(SKY, { title: "Flight ZZ 204 to Sapporo", detail: "Terminal 2, gate 61", tkRef: "TEST-Q7RM", tkName: "MIKA K", tkLater: "boarding" });
  await put(TEA, { tkRef: "TEST-TEA7", tkLater: "pickup" });
  await put(DINNER, { tkName: "MIKA", tkLater: "later" });
  backend.requests.length = 0;
  return backend;
}

cases.push({
  name: "#125: a boarding pass in the airline's app takes the window on blue stock with an empty dashed window, Copy copies the reference, the stub says to open the app (no signal), then the counter and not-yet wordings",
  async run({ page }) {
    const backend = await laterBackend();
    await ready(page, { backend });
    await goTickets(page);
    // Never "No ticket still to come" on a flight morning.
    assert.equal(await page.evaluate(() => !!document.querySelector("#vTickets .pc-none")), false);
    await expectText(page, ".pc-come", "3 to come");
    await until(() => visible(page, "#ticketsN"), "the badge counts them");
    await expectText(page, "#ticketsN", "3");
    await expectText(page, "#pcWin .pc-tk.is-later .pc-title", "Flight ZZ 204 to Sapporo");
    await expectText(page, "#pcWin .pc-kind", "Boarding pass14:00");
    await expectText(page, "#pcWin .pc-st", "Not in Wendy’s. It’s in the airline’s app");
    await expectText(page, "#pcWin .pc-th0", "Airline’s app");
    await expectText(page, "#pcWin .wh-name b", "YOURS");
    const win = await page.evaluate(() => {
      const w = document.querySelector("#pcWin .pc-th0");
      const r = w.getBoundingClientRect();
      return { w: r.width, h: r.height, border: getComputedStyle(w).borderTopStyle, img: !!document.querySelector("#pcWin img") };
    });
    assert.deepEqual(win, { w: 84, h: 84, border: "dashed", img: false });
    assert.equal(await page.getAttribute("#pcWin .pc-tk", "aria-label"), "Boarding pass, not in Wendy’s: Flight ZZ 204 to Sapporo, 14:00. It is in the airline’s app. Booking ref TEST-Q7RM");
    // Where Show ticket stands: the reference and Copy; the line under it.
    await expectText(page, "#pcShow.is-ref0", "Booking refTEST-Q7RMCopy");
    await expectText(page, ".pc-say", "Check in with it in the airline’s app. Your boarding pass shows there. Add a screenshot here ›");
    await shot(page, "125-flight.png");
    await page.click("#pcShow");
    await until(async () => (await text(page, "#pcShow i")) === "Copied ✓", "Copied ✓");
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "TEST-Q7RM");
    await page.clock.runFor(2100);
    await expectText(page, "#pcShow i", "Copy");
    // The pocket: the counter's ticket and the one not come yet, dashed slots with their lines.
    const slot = (id) => '.pc-pk[data-id="' + id + '"]';
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[data-pocket="today"] .pc-pk')].map((b) => [b.dataset.id, b.classList.contains("is-needs")])), [[TEA, true], [DINNER, true]]);
    await expectText(page, slot(TEA) + " .pc-st", "Not in Wendy’s. You collect it there");
    await expectText(page, slot(DINNER) + " .pc-st", "Not in Wendy’s yet");
    assert.equal(await page.getAttribute(slot(TEA), "aria-label"), "Ticket to collect, not in Wendy’s: Tea ceremony, 17:00. You collect it at the counter. Booking ref TEST-TEA7");
    // The window opens the stub with no signal: where the real one is, the reference, nothing to scan.
    backend.failWith = "network";
    await page.context().setOffline(true);
    await page.click("#pcWin .pc-tk");
    await stubUp(page);
    assert.equal(await stubTitle(page), "Flight ZZ 204 to Sapporo");
    await expectText(page, "#tix .stub-k", "Boarding pass14:00");
    await expectText(page, "#tix .stub-else", "Open the airline’s appYour boarding pass is there once you’ve checked in. Show that at the gate. Nothing to scan here.");
    await expectText(page, "#tix .stub-ref", "Booking ref, to check in · name MIKA KTEST-Q7RMCopy");
    await expectText(page, "#tix .stub-add", "＋ Add screenshot");
    await expectText(page, "#tix .stub-foot", "Text only, always on this phone.Good for this day only");
    assert.deepEqual(await page.evaluate(() => [document.querySelectorAll("#tix .stub-code, #tix img").length, !!document.querySelector("#tix .oa-x")]), [0, false], "no picture, and no screen kept on");
    await torn(page);
    await shot(page, "125-stub.png");
    await page.click("#tix .stub-ref button");
    await until(async () => (await text(page, "#tix .stub-ref button")) === "Copied ✓", "Copied ✓ in the stub");
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "TEST-Q7RM");
    await closeStub(page);
    assert.equal(await page.evaluate(() => document.activeElement.closest("#pcWin") !== null), true, "focus back on the window");
    // A slot opens its stub too.
    await page.click(slot(TEA));
    await stubUp(page);
    await expectText(page, "#tix .stub-else b", "Collect it at the counter");
    await expectText(page, "#tix .stub-ref small", "Booking ref, to show there");
    await closeStub(page);
    await page.context().setOffline(false);
    backend.failWith = null;
    // 14:31: the flight is earlier today; the counter's ticket takes the window.
    await advance(page, backend, 71 * 60 * 1000);
    await until(() => page.evaluate(() => !!document.querySelector('[data-pocket="earlier"] .pc-pk[data-id="planstop1203"]')), "the flight moves to Earlier today");
    await expectText(page, "#pcWin .pc-kind", "Ticket to collect17:00");
    await expectText(page, "#pcWin .pc-th0", "At the counter");
    await expectText(page, "#pcShow", "Booking refTEST-TEA7Copy");
    await expectText(page, ".pc-say", "Show it at the counter there. Add a screenshot here ›");
    // 17:31: dinner's ticket, not come yet, no reference: Show booking opens the booking sheet.
    await advance(page, backend, 180 * 60 * 1000);
    await expectText(page, "#pcWin .pc-kind", "Ticket19:00");
    await expectText(page, "#pcWin .pc-st", "Not in Wendy’s yet");
    await expectText(page, "#pcWin .pc-th0", "Not yet");
    await expectText(page, "#pcShow", "Show booking");
    await expectText(page, ".pc-say", "Add it here ›");
    await page.click("#pcShow");
    await atRest(page, "#bks", { message: "the booking sheet opens" });
    await page.click("#bksDone");
    await atRest(page, "#bks", { open: false });
    await page.click("#pcWin .pc-tk");
    await stubUp(page);
    await expectText(page, "#tix .stub-else", "It hasn’t come yetIt’s added here when it does.");
    assert.equal(await page.evaluate(() => !!document.querySelector("#tix .stub-ref")), false, "no reference: no ref box");
    await closeStub(page);
  },
});

cases.push({
  name: "#125: Add a screenshot, under the window and in the stub, opens Edit at the Ticket part",
  async run({ page }) {
    const backend = await laterBackend();
    await ready(page, { backend });
    await goTickets(page);
    const atTicket = async () => {
      await atRest(page, "#stop", { message: "the stop sheet opens" });
      const at = await page.evaluate(() => {
        const s = document.getElementById("stop").getBoundingClientRect();
        const t = document.getElementById("stTix").getBoundingClientRect();
        return { inView: t.top >= s.top - 1 && t.top < s.bottom - 40, later: document.querySelector("#stTix [data-later='boarding']").getAttribute("aria-pressed") };
      });
      assert.deepEqual(at, { inView: true, later: "true" }, "at the Ticket part, Boarding pass on");
      await page.click("#stDone");
      await atRest(page, "#stop", { open: false });
    };
    // The link's tap area is a full 44 px tall, though it sits in a line of text.
    const hit = await page.evaluate(() => {
      const b = document.querySelector(".pc-say .pc-add");
      const r = b.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      return [-20, 20].map((d) => document.elementFromPoint(x, y + d) === b);
    });
    assert.deepEqual(hit, [true, true]);
    await page.click(".pc-say .pc-add");
    await atTicket();
    await page.click("#ticketsBtn");
    await until(() => page.evaluate(() => document.getElementById("vTickets").classList.contains("is-active")), "back on Tickets");
    await page.click("#pcWin .pc-tk");
    await stubUp(page);
    await page.click("#tix .stub-add");
    await until(() => page.evaluate(() => document.getElementById("tix").hidden), "the stub goes");
    await atTicket();
  },
});

cases.push({
  name: "#125 at 320 × 568: the flight's title wraps to two lines, the dashed window stays 84 px, no sideways scroll, the keys a full tap",
  viewport: { width: 320, height: 568 },
  async run({ page }) {
    const backend = await laterBackend();
    await ready(page, { backend });
    await goTickets(page);
    await expectText(page, "#pcWin .pc-title", "Flight ZZ 204 to Sapporo");
    const r = await page.evaluate(() => {
      const t = document.querySelector("#pcWin .pc-title");
      const lh = parseFloat(getComputedStyle(t).lineHeight);
      const w = document.querySelector("#pcWin .pc-th0").getBoundingClientRect();
      const k = document.getElementById("pcShow").getBoundingClientRect();
      const ref = document.querySelector("#pcShow .pc-ref");
      return { lines: Math.round(t.getBoundingClientRect().height / lh), w: w.width, h: w.height, key: k.height >= 44, refWhole: ref.scrollWidth <= ref.clientWidth + 1 };
    });
    assert.deepEqual(r, { lines: 2, w: 84, h: 84, key: true, refWhole: true });
    assert.deepEqual(await noSideways(page), { doc: true, view: true, over: [] });
    await shot(page, "125-320.png");
    // The whole booking ref on the key at the next narrow widths too.
    for (const width of [344, 360, 375]) {
      await page.setViewportSize({ width, height: 640 });
      const ref = await page.evaluate(() => { const n = document.querySelector("#pcShow .pc-ref"); return [innerWidth, n.scrollWidth, n.clientWidth]; });
      assert.ok(ref[0] === width && ref[1] <= ref[2] + 1, "the whole ref at " + width + ": " + ref);
    }
    await page.setViewportSize({ width: 320, height: 568 });
    await page.click("#pcWin .pc-tk");
    await stubUp(page);
    await torn(page);
    assert.equal(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), true);
    // What a finger can hit, not what is drawn: the pills are 36 and 38 px (version 16).
    const b = (await touchBoxes(page, "#tix button")).filter((x) => x.h < 44);
    assert.deepEqual(b, [], "every key in the stub at least 44 px to touch");
    await closeStub(page);
  },
});

// Calmer tab (2026-12-08): the ticket first with Show ticket on the first screen, the stay, the Before slip and the
// papers as plain lines in the foot, the back pocket folded and shut again on a reload.
for (const viewport of [null, { width: 320, height: 568 }]) {
  cases.push({
    name: "calmer tab" + (viewport ? " at 320 × 568" : " at 390 × 844") + ": the Next foil first, Show ticket on the first screen, the stay and the slips as lines in the foot, nothing sideways",
    ...(viewport ? { viewport } : {}),
    async run({ page }) {
      await ready(page, { stay: true });
      await kept(page, [MEIJI, LUNCH, SKY, EXPRESS]);
      await goTickets(page);
      await until(() => visible(page, "#pcSlip"), "the Before slip is there");
      const r = await page.evaluate(() => {
        const c = document.querySelector("#vTickets .pc-case");
        const rect = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
        const foot = document.querySelector(".pc-case > .pc-foot");
        return {
          firstIsNext: c.firstElementChild.classList.contains("pc-foil") && /^Next/.test(c.firstElementChild.textContent),
          showBottom: rect("#pcShow").bottom,
          footLast: c.lastElementChild === foot,
          foot: foot ? [...foot.children].map((n) => n.id || n.className) : null,
          stayText: document.querySelector(".pc-foot .pc-stay").textContent,
          refShown: !!document.querySelector(".pc-foot .pc-stay-r") && getComputedStyle(document.querySelector(".pc-foot .pc-stay-r")).display !== "none",
          tilt: ["#pcSlip", "#ppSlip"].map((q) => document.querySelector(q) && getComputedStyle(document.querySelector(q)).transform),
          heights: [".pc-foot .pc-stay-b", "#pcSlip", "#ppSlip"].map((q) => document.querySelector(q) && Math.round(document.querySelector(q).getBoundingClientRect().height)),
          above: [...c.parentElement.children].slice(0, [...c.parentElement.children].indexOf(c)).map((n) => n.className),
        };
      });
      assert.equal(r.firstIsNext, true, "the first thing in the case is the Next foil");
      assert.deepEqual(r.above, ["bar pc-bar"], "nothing but the tab's head stands above the case");
      assert.ok(r.showBottom <= (viewport ? 568 : 844), "Show ticket is within the first screen: " + r.showBottom);
      assert.equal(r.footLast, true, "the foot is the last thing in the case");
      assert.deepEqual(r.foot, ["pc-stay", "pcSlip", "ppSlip"]);
      assert.equal(r.refShown, false, "the booking number is not on the tab");
      assert.match(r.stayText, /Tonight’s stay.*Asakusa hotel.*Show booking/);
      assert.deepEqual(r.tilt, ["none", "none"], "the slips lie flat");
      assert.ok(r.heights.every((h) => h >= 44), "every line a full tap: " + r.heights);
      assert.deepEqual(await noSideways(page), { doc: true, view: true, over: [] });
      await shot(page, "calm-foot" + (viewport ? "-320" : "") + ".png");
      // The stay's key still opens the booking.
      await page.click('.pc-foot [data-act="stay"]');
      await stubUp(page);
      await closeStub(page);
    },
  });
}

cases.push({
  name: "calmer tab: the back pocket is folded, #pcUsed opens and shuts it and keeps focus, and it is shut again after a reload",
  async run({ page }) {
    await ready(page, { nowMs: Date.parse("2037-12-14T10:00:00-06:00") });
    await goTickets(page);
    const st = () => page.evaluate(() => ({ exp: document.getElementById("pcUsed").getAttribute("aria-expanded"), hidden: document.querySelector('[data-pocket="used"]').hidden, n: document.querySelectorAll('[data-pocket="used"] .pc-pk').length, words: document.getElementById("pcUsed").textContent, focus: document.activeElement.id, h: Math.round(document.getElementById("pcUsed").getBoundingClientRect().height) }));
    const a = await st();
    assert.equal(a.exp, "false");
    assert.equal(a.hidden, true);
    assert.ok(a.n > 0, "the pocket is in the page");
    assert.match(a.words, /^Earlier days · \d+ usedShow ›$/);
    assert.ok(a.h >= 44);
    await page.focus("#pcUsed");
    await page.keyboard.press("Enter");
    await until(async () => (await st()).exp === "true", "the pocket opens");
    const b = await st();
    assert.deepEqual([b.hidden, b.focus, /Hide$/.test(b.words)], [false, "pcUsed", true]);
    await shot(page, "calm-used-open.png");
    await page.keyboard.press("Enter");
    await until(async () => (await st()).exp === "false", "the pocket shuts");
    assert.deepEqual([(await st()).hidden, (await st()).focus], [true, "pcUsed"]);
    await page.click("#pcUsed");
    await until(async () => (await st()).exp === "true", "the pocket opens again");
    await page.reload();
    await until(() => page.evaluate(() => document.querySelectorAll("#rail .tk").length > 0), "the tickets draw again");
    await goTickets(page);
    assert.deepEqual(await page.evaluate(() => [document.getElementById("pcUsed").getAttribute("aria-expanded"), document.querySelector('[data-pocket="used"]').hidden]), ["false", true], "shut again on every load");
  },
});

// The pictures of the calmer tab at the moments of the brief (taken only when MAT_TAB_SHOTS is set): the eve, at the gate, mid-day (then You).
for (const [name, at] of [["eve", "2037-12-12T22:00:00-06:00"], ["gate", "2037-12-12T13:50:00-06:00"], ["mid", "2037-12-12T13:20:00-06:00"]]) {
  cases.push({
    name: "the calmer tab at " + name + ": the Next foil is first" + (name === "mid" ? "; the You tab" : ""),
    async run({ page }) {
      await ready(page, { stay: true, nowMs: Date.parse(at) });
      await kept(page, [MEIJI, LUNCH, SKY, EXPRESS]);
      await goTickets(page);
      assert.equal(await page.evaluate(() => document.querySelector("#vTickets .pc-case").firstElementChild.textContent.slice(0, 4)), "Next");
      await shot(page, "calm-" + name + ".png");
      // The foot, scrolled into view.
      await page.evaluate(() => { const v = document.getElementById("vTickets"); v.scrollTop = v.scrollHeight; window.scrollTo(0, document.body.scrollHeight); });
      await shot(page, "calm-" + name + "-foot.png");
      if (name !== "mid") return;
      await page.click("#youBtn");
      await atRest(page, "#you", { message: "You is up" });
      await shot(page, "calm-you.png");
    },
  });
}

// The tap-target check: every control under sel at least 44 px each way. It skips only a control that is not drawn
// at all (display:none, hidden, inside something not rendered: no client rects), such as the Settings seal on
// Tickets (Settings is in the bar, menu-b), and names each one it skips. A control that is drawn but has collapsed
// to 0 × 0 still has a rect, so it is counted, and fails.
function tapTargets(page, sel) {
  return page.evaluate((sel) => {
    const name = (b) => (b.id ? "#" + b.id + " " : "") + (b.className || b.tagName.toLowerCase()) + ' "' + b.textContent.trim().slice(0, 24) + '"';
    const all = [...document.querySelectorAll(sel)];
    const drawn = all.filter((b) => b.getClientRects().length);
    return {
      skipped: all.filter((b) => !b.getClientRects().length).map(name),
      small: drawn.filter((b) => { const r = b.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).map((b) => { const r = b.getBoundingClientRect(); return name(b) + " " + Math.round(r.width) + "x" + Math.round(r.height); }),
    };
  }, sel);
}
cases.push({
  name: "the tap-target check skips only controls that are not drawn, and names them; a drawn control collapsed to 0 × 0 still fails it",
  viewport: { width: 320, height: 568 },
  async run({ page }) {
    const backend = await caseBackend();
    await ready(page, { backend });
    await goTickets(page);
    await page.evaluate(() => {
      // On the view itself, outside the section the case redraws (a redraw replaces the section's children: it
      // took probes put inside it between the adding and the measuring, a fail-then-pass on 2026-12-22).
      const host = document.createElement("div");
      host.className = "probe-host";
      document.getElementById("vTickets").append(host);
      const add = (cls, css, hidden) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = cls;
        b.textContent = cls;
        b.style.cssText = css;
        b.hidden = hidden;
        host.append(b);
      };
      add("probe-collapsed", "display:block;width:0;height:0;min-width:0;min-height:0;padding:0;margin:0;border:0;overflow:hidden", false);
      add("probe-hidden", "", true);
      add("probe-none", "display:none", false);
    });
    const t = await tapTargets(page, "#vTickets button");
    assert.ok(t.small.some((x) => x.startsWith('probe-collapsed "probe-collapsed" 0x0')), "a drawn 0 × 0 control fails: " + JSON.stringify(t.small));
    assert.ok(!t.skipped.some((x) => x.includes("probe-collapsed")), "and is not skipped");
    for (const c of ["probe-hidden", "probe-none"]) assert.ok(t.skipped.some((x) => x.startsWith(c)), c + " is skipped and named: " + JSON.stringify(t.skipped));
    assert.ok(!t.small.some((x) => /probe-(hidden|none)/.test(x)), "the controls not drawn are not counted as small");
    await page.evaluate(() => document.querySelector("#vTickets .probe-host").remove());
  },
});

module.exports = cases;
