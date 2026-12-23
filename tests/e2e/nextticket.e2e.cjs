/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// Your next ticket and whose every ticket is (issue #83). Version 13: your next
// ticket is a block in the day's page (js/views/ticket.js .tk-nt, words from
// js/nextticket.js slotModel), on today's page in the trip and on the first
// day's page before it, never where the next stop holds that ticket with its
// own Show ticket key; the whose marks in the pass case, the stub and on Days.
// The phone is Aron's own link; Mika, Aron and Tess each have a picture drawn
// here. Every stop, seat, booking, reference and picture is made up (codes
// drawn by tests/e2e/pictures.cjs).

const assert = require("node:assert/strict");
const fs = require("node:fs");
const { tok, WITH_PLAN, NOON12, makeBackend, open, advance, until, atRest, text, expectText, visible, touchBoxes } = require("./helpers.cjs");
const { png } = require("./pictures.cjs");

// Pictures are taken only when MAT_TAB_SHOTS names an output folder.
const SHOTS = process.env.MAT_TAB_SHOTS || "";
const KEY = "test-key";
const MEIJI = "planstop1201"; // 09:00: Aron's own code only, which this phone cannot fetch (needs signal once)
const LUNCH = "planstop1202"; // 12:30: a PDF's two pages (all of us)
const SKY = "planstop1203"; // 14:00, 30 min to get there: three per-person codes
const DINNER = "planstop1204"; // 19:00: a number alone: a booking, never a ticket (version 50)
const GLOVES = "planstop1205"; // no time: one code for all, which this phone cannot fetch
const TEA = "planstop1206"; // 17:00: one code for all of us
const EXPRESS = "planstop1301"; // Sun Dec 13, 10:08: three per-person codes
const SNOW = "planstop1401"; // Mon Dec 14, 09:30: only Mika and Tess have codes
const KAISEKI = "planstop1501"; // Tue Dec 15, 18:00: one code for all of us

const BEFORE = Date.parse("2037-11-21T10:00:00-06:00");
const at = (iso) => Date.parse(iso + "-06:00");

const PLANNER_ID = "fakePlannerSheet_nextticket";
const BHEAD = ["#", "Item", "Who", "Book by", "Status", "Notes", "Booking link"];
const CHEAD = ["#", "Date / time", "Agent / session", "Tab", "Cell(s)", "Item", "Old value", "New value", "Why", "Proof / source", "Verified?"];

let n = 0;
const tid = () => "tkp" + String(++n).padStart(9, "0");

// Three made-up faces, drawn by the page's own canvas: a sunset, a green hill, a red hat on blue.
async function faces(page) {
  return page.evaluate(() => {
    const draw = (paint) => {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      const g = c.getContext("2d");
      paint(g);
      return c.toDataURL("image/jpeg", 0.7);
    };
    const body = (g, skin, shirt) => {
      g.fillStyle = shirt;
      g.beginPath();
      g.ellipse(64, 128, 46, 34, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = skin;
      g.beginPath();
      g.arc(64, 64, 22, 0, Math.PI * 2);
      g.fill();
    };
    return {
      Aron: draw((g) => {
        const s = g.createLinearGradient(0, 0, 0, 128);
        s.addColorStop(0, "#5a4a8a");
        s.addColorStop(0.55, "#f08a5d");
        s.addColorStop(1, "#2b2b45");
        g.fillStyle = s;
        g.fillRect(0, 0, 128, 128);
        g.fillStyle = "#ffd27a";
        g.beginPath();
        g.arc(96, 74, 14, 0, Math.PI * 2);
        g.fill();
        body(g, "#1b1a24", "#1b1a24");
      }),
      Mika: draw((g) => {
        g.fillStyle = "#8fc7e8";
        g.fillRect(0, 0, 128, 128);
        g.fillStyle = "#5f9e3f";
        g.beginPath();
        g.ellipse(64, 120, 90, 46, 0, 0, Math.PI * 2);
        g.fill();
        body(g, "#5a3a22", "#e2b33a");
      }),
      Tess: draw((g) => {
        g.fillStyle = "#b9c7dc";
        g.fillRect(0, 0, 128, 128);
        g.fillStyle = "#7d8ea8";
        g.beginPath();
        g.moveTo(0, 100);
        g.lineTo(40, 50);
        g.lineTo(80, 96);
        g.lineTo(128, 60);
        g.lineTo(128, 128);
        g.lineTo(0, 128);
        g.fill();
        body(g, "#e8c4a0", "#2f4a7a");
        g.fillStyle = "#c8372d";
        g.fillRect(42, 38, 44, 12);
      }),
    };
  });
}

function seed({ photos = {}, items = true } = {}) {
  const s = JSON.parse(JSON.stringify(WITH_PLAN));
  s.stops.push({ id: TEA, date: "2037-12-12", time: "17:00", title: "Tea ceremony" });
  s.stops.push({ id: EXPRESS, date: "2037-12-13", time: "10:08", title: "Limited express to Nara", detail: "Platform 4" });
  s.stops.push({ id: SNOW, date: "2037-12-14", time: "09:30", title: "Snow park lift pass" });
  s.stops.push({ id: KAISEKI, date: "2037-12-15", time: "18:00", title: "Kaiseki dinner" });
  s.people = Object.fromEntries(Object.entries(photos).map(([k, v]) => [k, { photo: v }]));
  if (items) {
    s.plannerId = PLANNER_ID;
    s.plannerTabs = { "Book Now": [["Before we go: bookings"], BHEAD, [1, "Made-up snow park bus", "", "2037-12-14", "Not booked", "", ""]], "Change Log": [CHEAD] };
  }
  return s;
}

// A backend with every kind of whose. The pictures on Meiji Shrine and on the
// gloves are refused when this phone asks for them (they stay "needs signal once").
async function slotBackend(page, { nowMs = NOON12, photos = null, only = null } = {}) {
  const pics = photos || (await faces(page));
  const backend = makeBackend(seed({ photos: pics }), { now: nowMs - 300000 });
  const as = (action, args, actor = "Mika") => backend.fake({ key: KEY, actor, action, args });
  assert.equal((await as("syncTodos", {})).ok, true);
  const refused = new Set();
  const add = async (stop, who, seat, page_, data, { refuse = false } = {}) => {
    const r = await as("addTicket", { ticket: { id: tid(), stop, who, seat, page: page_, mime: "image/png", w: 300, h: 300, data } });
    assert.equal(r.ok, true, r.message);
    if (refuse) refused.add(r.data.ticket.id);
  };
  const want = (id) => !only || only.includes(id);
  if (want(MEIJI)) await add(MEIJI, "Aron", "", 1, png(300, 300, 5), { refuse: true });
  if (want(LUNCH)) {
    await add(LUNCH, "", "", 1, png(300, 300, 61));
    await add(LUNCH, "", "", 2, png(300, 300, 62));
  }
  if (want(SKY)) {
    await as("updateStop", { id: SKY, patch: { tkRef: "TEST-3001", tkName: "MIKA", tkPeople: "3 adults", tkSeat: "Car 7 · 10A–C" } });
    await add(SKY, "Mika", "Car 7 · 10A", 1, png(300, 300, 11));
    await add(SKY, "Aron", "Car 7 · 10B", 1, png(300, 300, 23));
    await add(SKY, "Tess", "Car 7 · 10C", 1, png(300, 300, 37));
  }
  if (want(TEA)) await add(TEA, "", "", 1, png(300, 300, 71));
  if (want(DINNER)) await as("updateStop", { id: DINNER, patch: { tkRef: "TEST-0412", tkName: "MIKA", tkPeople: "3" } });
  if (want(GLOVES)) await add(GLOVES, "", "", 1, png(300, 300, 91), { refuse: true });
  if (want(EXPRESS)) {
    await add(EXPRESS, "Mika", "Car 5 · 3A", 1, png(300, 300, 81));
    await add(EXPRESS, "Aron", "Car 5 · 3B", 1, png(300, 300, 82));
    await add(EXPRESS, "Tess", "Car 5 · 3C", 1, png(300, 300, 83));
  }
  if (want(SNOW)) {
    await add(SNOW, "Mika", "", 1, png(300, 300, 41));
    await add(SNOW, "Tess", "", 1, png(300, 300, 43));
  }
  if (want(KAISEKI)) await add(KAISEKI, "", "", 1, png(300, 300, 95));
  backend.now = nowMs;
  backend.requests.length = 0;
  const handle = backend.handle;
  backend.handle = async (body) => (body && body.action === "ticket" && body.args && refused.has(body.args.id) ? { ok: false, error: "not_found", message: "That ticket picture is not here any more." } : handle(body));
  backend.call = as;
  backend.photos = pics;
  return backend;
}

// Opens Aron's phone on Days and waits for the tickets to draw (15 s: the
// first page of a brand-new browser context, on a busy machine).
async function ready(page, opts = {}) {
  const backend = opts.backend || (await slotBackend(page, opts));
  await open(page, { backend, nowMs: opts.nowMs || NOON12, tab: opts.tab === undefined ? "days" : opts.tab, own: "Aron" });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .tk").length > 0), "the tickets draw", 15000);
  return backend;
}
// Every picture of each stop is on this phone (the tickets' own store), and Days says so: a row's ticket
// line no longer says it needs signal. Version 13: the next stop prints no ticket line, only Show ticket.
const kept = (page, ids) => until(() => page.evaluate((ids) => new Promise((resolve) => {
  const pics = (globalThis.__matTest.store.state.tickets || []).filter((t) => ids.includes(t.stop)).map((t) => String(t.id));
  const r = indexedDB.open("chi-tickets", 1);
  r.onerror = () => resolve(false);
  r.onsuccess = () => {
    const db = r.result;
    if (!db.objectStoreNames.contains("pics")) return resolve(false);
    const q = db.transaction("pics", "readonly").objectStore("pics").getAllKeys();
    q.onerror = () => resolve(false);
    q.onsuccess = () => {
      db.close();
      const have = new Set(q.result.map(String));
      const marks = ids.every((id) => {
        const row = document.querySelector('#rail .r[data-id="' + id + '"]');
        const m = row && row.querySelector(".tk-mark");
        return !!row && (m ? !/needs signal/.test(m.textContent) : row.classList.contains("is-next") && !!row.querySelector(".r-k-tk"));
      });
      resolve(marks && pics.length > 0 && pics.every((x) => have.has(x)));
    };
  };
}), ids), "the pictures reach this phone", 10000);
const ALL_KEPT = [LUNCH, SKY, TEA, EXPRESS, SNOW, KAISEKI];

// Your next ticket as the person sees it: the block in the day's page (one page holds it at most).
const BLK = "#rail .tk-nt";
const slotShown = (page) => page.evaluate((q) => {
  const n = document.querySelector(q);
  return !!n && n.getClientRects().length > 0 && getComputedStyle(n).visibility === "visible";
}, BLK);
const slotGone = (page) => page.evaluate((q) => !document.querySelector(q), BLK);
const waitSlot = (page, msg = "the block shows") => until(() => slotShown(page), msg);
const slot = (page) => page.evaluate((q) => {
  const n = document.querySelector(q);
  const t = (s) => (n.querySelector(s) ? n.querySelector(s).textContent.replace(/\s+/g, " ").trim() : null);
  const lab = n.querySelector(".tk-lab");
  return {
    tag: n.tagName,
    stop: n.dataset.stop,
    label: t(".tk-lab"),
    warn: lab.classList.contains("is-red"),
    title: t(":scope > b"),
    line: t(".tk-blk-s"),
    go: t(".r-k"),
    aria: n.getAttribute("aria-label"),
    date: n.closest(".pg").dataset.date,
  };
}, BLK);
// The open (next) stop's own Show ticket key, on its row.
const nextKey = (page) => page.evaluate(() => {
  const r = document.querySelector("#rail .r.is-next");
  return r ? r.dataset.id + ":" + (r.querySelector(".r-k-tk") ? r.querySelector(".r-k-tk").textContent : "") : "";
});
const stubUp = (page) => until(() => page.evaluate(() => {
  const t = document.getElementById("tix");
  return !!t && !t.hidden && !!t.querySelector(".tstub");
}), "the stub is up");
const closeStub = async (page) => {
  await page.click("#tix [data-close]");
  await until(() => page.evaluate(() => document.getElementById("tix").hidden), "the stub goes");
};
const torn = (page) => until(() => page.evaluate(() => !document.getAnimations().some((a) => (a.animationName === "tear" || a.animationName === "bsUp") && a.playState !== "finished")), "the tear has finished");

// A settled page: the faces loaded, nothing sliding or fading, the layout still
// for three looks in a row (polled from Node: the page's clock is paused, so
// its own timers and animation frames do not run).
async function settle(page) {
  let last = "";
  let same = 0;
  let why = "";
  await page.evaluate(() => document.fonts.ready.then(() => true));
  // Generous: a busy test machine can take a while to lay out and fade.
  try {
    await until(async () => {
      const now = await page.evaluate(() => {
        const sig = document.fonts.status + "|" + [...document.querySelectorAll("#rail .pg, #stopPage, #tix .tstub, #vDays, #vTickets, .sheet.is-open, #ubar")].map((e) => { const b = e.getBoundingClientRect(); return [b.top, b.height, b.width].join(","); }).join(";") + "|" + document.getElementById("vDays").scrollTop;
        // Only animations on the document's clock can end: the face's scroll-linked ones (the week's ring, the
        // sheets and titles riding the day's view timeline, and the tickets' fan) run for as long as they are drawn.
        const run = document.getAnimations({ subtree: true }).filter((a) => a.playState === "running" && a.timeline === document.timeline && a.animationName !== "fan" && a.effect && a.effect.getTiming().iterations !== Infinity).map((a) => (a.animationName || a.transitionProperty || "?") + "@" + (a.effect.target ? a.effect.target.className : ""));
        const faded = [...document.querySelectorAll(".view")].every((v) => getComputedStyle(v).opacity === (v.classList.contains("is-active") ? "1" : "0"));
        return { sig, still: !run.length && faded && document.fonts.status === "loaded", run };
      });
      same = now.sig === last && now.still ? same + 1 : 0;
      last = now.sig;
      why = JSON.stringify(now.run);
      return same >= 3;
    }, "settle", 20000);
  } catch {
    throw new Error("the page did not settle in 20 s (still moving: " + why + ", fonts " + (await page.evaluate(() => document.fonts.status)) + ")");
  }
}

async function shot(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await settle(page);
  await page.screenshot({ path: SHOTS + "/" + name, type: "jpeg", quality: 88 });
}

// Opens a stop's own page from its row on Days (version 13), by keyboard.
async function openRow(page, id) {
  // Its day first, by the week's square (the rail shows one day).
  const i = await page.evaluate((x) => {
    const pg = document.querySelector('#rail .r[data-id="' + x + '"]').closest(".pg");
    return [...document.querySelectorAll("#rail .pg")].indexOf(pg);
  }, id);
  await page.click('#pager .sq[data-i="' + i + '"]');
  await until(() => page.evaluate((x) => {
    const r = document.querySelector('#rail .r[data-id="' + x + '"]').getBoundingClientRect();
    const rail = document.getElementById("rail").getBoundingClientRect();
    // No glide under way: an animation on the document's clock (the scroll-linked ones of the face never end).
    return Math.abs(r.left - rail.left) < rail.width / 2 && !document.querySelector("#rail").getAnimations({ subtree: true }).some((a) => a.timeline === document.timeline);
  }, id), "the stop's day is in view");
  await page.evaluate((i) => {
    const b = document.querySelector('#rail .r[data-id="' + i + '"] .r-b');
    b.scrollIntoView({ block: "center" });
    b.focus();
  }, id);
  await page.keyboard.press("Enter");
  await until(() => page.evaluate((i) => {
    const p = document.getElementById("stopPage");
    return !!p && !p.hidden && !!p.querySelector('.sp-in[data-id="' + i + '"]');
  }, id), "the stop's page opens");
  await settle(page);
}
async function closePage(page) {
  await page.click("#stopPage .sp-x");
  await until(() => page.evaluate(() => document.getElementById("stopPage").hidden), "the stop's page closes");
}

const cases = [];

cases.push({
  name: "before the trip: your next ticket is a block on the first day's page with its date, time and seat; one tap opens your code; focus comes back",
  async run({ page }) {
    await ready(page, { nowMs: BEFORE, only: [SKY, TEA, DINNER, EXPRESS, SNOW] });
    await kept(page, [SKY, TEA, EXPRESS, SNOW]);
    await waitSlot(page);
    const s = await slot(page);
    assert.deepEqual(s, {
      tag: "BUTTON",
      stop: SKY,
      label: "Your next ticket",
      warn: false,
      title: "Shibuya Sky",
      line: "Sat Dec 12 · 14:00 · Car 7 · 10B",
      go: "Show",
      aria: "Show your ticket: Shibuya Sky, Sat Dec 12 14:00, Car 7 · 10B",
      date: "2037-12-10",
    });
    assert.equal(await page.locator(BLK).count(), 1, "one page holds it");
    assert.equal(await page.evaluate(() => !!document.getElementById("nextTicket")), false, "no slot above the bar");
    const g = await page.evaluate((q) => {
      const n = document.querySelector(q);
      const k = n.querySelector(".r-k");
      return { h: n.getBoundingClientRect().height, keyHidden: k.getAttribute("aria-hidden"), buttons: n.querySelectorAll("button").length };
    }, BLK);
    assert.ok(g.h >= 44, "a full tap target");
    assert.deepEqual([g.keyHidden, g.buttons], ["true", 0], "one button, its key printed inside it");
    await shot(page, "block-before.jpg");
    // One tap: the stub, on your own code.
    await page.click(BLK);
    await stubUp(page);
    await expectText(page, "#tix .stub-t", "Shibuya Sky");
    const first = await page.evaluate(() => {
      const pp = document.querySelector("#tix [data-pp]");
      const pg = pp.querySelector(".pp-pg");
      return { who: pg.dataset.who, at: pp.scrollLeft, head: pg.querySelector(".stub-who").textContent.replace(/\s+/g, " ").trim() };
    });
    assert.deepEqual(first, { who: "Aron", at: 0, head: "ARONYour codeCar 7 · 10B" });
    await torn(page);
    await shot(page, "stub-yours.jpg");
    await closeStub(page);
    assert.equal(await page.evaluate((q) => document.activeElement === document.querySelector(q), BLK), true, "focus back on the block");
  },
});

cases.push({
  name: "a trip day at 13:20: the next stop holds your ticket, so no block, its own Show ticket key; past it the tea's ticket is the next stop's too; past the last, gone",
  async run({ page }) {
    const backend = await ready(page, { nowMs: NOON12 });
    await kept(page, ALL_KEPT);
    await until(async () => (await nextKey(page)) === SKY + ":Show ticket", "Sky is next, with Show ticket");
    assert.equal(await slotGone(page), true, "no block: the next stop's key is the one");
    // 14:31: Sky is over; the tea ceremony (one code for all of us) is the next stop and holds it.
    await advance(page, backend, 71 * 60 * 1000);
    await until(async () => (await nextKey(page)) === TEA + ":Show ticket", "the tea is next");
    assert.equal(await slotGone(page), true);
    // 17:31: the dinner booking (a number alone) is not a ticket: the next stop has no Show ticket, and the
    // block on the page is not the dinner.
    await advance(page, backend, 180 * 60 * 1000);
    await until(async () => (await nextKey(page)).startsWith(DINNER + ":"), "the dinner is next");
    assert.equal(await nextKey(page), DINNER + ":", "a booking is never Show ticket");
    if (await slotShown(page)) assert.notEqual((await slot(page)).title, "Dinner", "a booking is never your next ticket");
  },
});

cases.push({
  name: "whose: your next ticket is a later day's: the block on today's page names it and its day; a tap opens it",
  async run({ page }) {
    // 20:00 on Dec 12: Sky is behind; the express on Sun Dec 13 (three per-person codes) is next.
    await ready(page, { nowMs: at("2037-12-12T20:00:00"), only: [SKY, EXPRESS] });
    await kept(page, [SKY, EXPRESS]);
    await waitSlot(page);
    const s = await slot(page);
    assert.deepEqual([s.date, s.label, s.title, s.line, s.warn], ["2037-12-12", "Your next ticket", "Limited express to Nara", "Sun Dec 13 · 10:08 · Car 5 · 3B", false]);
    assert.match(s.aria, /^Show your ticket: Limited express to Nara, Sun Dec 13 10:08/);
    await shot(page, "block-today.jpg");
    await page.click(BLK);
    await stubUp(page);
    await expectText(page, "#tix .stub-t", "Limited express to Nara");
    assert.equal(await page.evaluate(() => document.querySelectorAll("#tix .ref-big").length), 0);
    await torn(page);
    await closeStub(page);
  },
});

cases.push({
  name: "yours first: the lift pass where only Mika and Tess have codes is passed over for your next ticket, and said in red in the label's place; past it, no warning",
  async run({ page }) {
    const backend = await ready(page, { nowMs: at("2037-12-13T12:00:00") });
    await kept(page, [SNOW, KAISEKI]);
    await waitSlot(page);
    const w = await slot(page);
    assert.deepEqual(
      [w.date, w.warn, w.label, w.title, w.line],
      ["2037-12-13", true, "No code for you at Snow park lift pass · Mon 14", "Kaiseki dinner", "All of us · Tue Dec 15 · 18:00"],
    );
    assert.equal(w.aria, "Show the ticket for all of us: Kaiseki dinner, Tue Dec 15 18:00. No code for you at Snow park lift pass, Mon Dec 14 09:30");
    // The look has no red: the warning label prints in its day's ink (css/look-sunday.css .tk-lab.is-red), apart
    // from the other labels' muted grey.
    const look = await page.evaluate((q) => {
      const lab = document.querySelector(q + " .tk-lab");
      const st = getComputedStyle(lab);
      const probe = document.createElement("span");
      probe.style.color = "var(--ink-day)";
      lab.parentElement.append(probe);
      const ink = getComputedStyle(probe).color;
      probe.remove();
      return { colour: st.color, ink, size: parseFloat(st.fontSize) };
    }, BLK);
    assert.equal(look.colour, look.ink, "the day's ink");
    assert.notEqual(look.colour, tok("--muted"));
    assert.ok(look.size >= 11.5);
    await shot(page, "block-warn.jpg");
    // One tap opens your ticket, not the lift pass.
    await page.click(BLK);
    await stubUp(page);
    await expectText(page, "#tix .stub-t", "Kaiseki dinner");
    await torn(page);
    await closeStub(page);
    // Dec 14, 10:31: the lift pass is used; the warning goes, your ticket stays.
    await advance(page, backend, (22 * 60 + 31) * 60 * 1000);
    await until(async () => (await slotShown(page)) && !(await slot(page)).warn, "the warning goes once the lift pass is past");
    const after = await slot(page);
    assert.deepEqual([after.date, after.title, after.label, after.line], ["2037-12-14", "Kaiseki dinner", "Next ticket · all of us", "Tue Dec 15 · 18:00"]);
  },
});

cases.push({
  name: "none for you yet, with no ticket of yours at all: the block says so; the stub opens on Mika’s code, not yours, in the alarm red; past it the block goes",
  async run({ page }) {
    const backend = await ready(page, { nowMs: at("2037-12-13T12:00:00"), only: [SNOW] });
    await kept(page, [SNOW]);
    await waitSlot(page);
    const none = await slot(page);
    assert.deepEqual(
      [none.warn, none.label, none.title, none.line, none.aria],
      [false, "Next ticket", "Snow park lift pass", "Mon Dec 14 · 09:30 · none for you yet", "Show ticket: Snow park lift pass, Mon Dec 14 09:30, no code for you yet"],
    );
    await page.click(BLK);
    await stubUp(page);
    const head = await page.evaluate(() => {
      const pg = document.querySelector("#tix .pp-pg");
      const small = pg.querySelector(".wh-head small");
      const st = getComputedStyle(small);
      return { who: pg.dataset.who, words: small.textContent, colour: st.color, weight: st.fontWeight, size: parseFloat(st.fontSize), img: pg.querySelector(".wh-head .wh-s img").getAttribute("src") };
    });
    // Menu-b (lane H): the warning is --ps-alarm, a fixed red (#A8151B, css/paper-sheets.css; the look's --warn is a
    // brown), and no label is heavier than 700 (review of fca2e60, item 5).
    assert.deepEqual({ who: head.who, words: head.words, colour: head.colour, weight: head.weight }, { who: "Mika", words: "Mika’s code, not yours", colour: "rgb(168, 21, 27)", weight: "700" });
    assert.ok(head.size >= 12, "12 px or more");
    assert.equal(head.img, backend.photos.Mika, "Mika’s own picture by his name");
    await torn(page);
    await shot(page, "stub-none-for-you.jpg");
    await closeStub(page);
    // Dec 14, 10:31: the lift pass is used; no ticket is left.
    await advance(page, backend, (22 * 60 + 31) * 60 * 1000);
    await until(() => slotGone(page), "after the last ticket the block is gone");
  },
});

cases.push({
  name: "no seat: the line ends at the time",
  async run({ page }) {
    await ready(page, { nowMs: BEFORE, only: [MEIJI] });
    // Waited on what is asserted, not on the block showing (review I5).
    await until(async () => (await slotShown(page)) && (await slot(page)).title === "Meiji Shrine", "the block holds Meiji Shrine");
    const s = await slot(page);
    assert.deepEqual([s.title, s.line, s.aria], ["Meiji Shrine", "Sat Dec 12 · 09:00", "Show your ticket: Meiji Shrine, Sat Dec 12 09:00"]);
  },
});

cases.push({
  name: "no time, before the trip: the line is the date alone",
  async run({ page }) {
    // The gloves: no time; one code for all of us.
    await ready(page, { nowMs: BEFORE, only: [GLOVES] });
    await until(async () => (await slotShown(page)) && (await slot(page)).title === "Buy gloves", "the block holds the gloves");
    const g = await slot(page);
    assert.deepEqual([g.title, g.line, g.aria], ["Buy gloves", "Sat Dec 12", "Show the ticket for all of us: Buy gloves, Sat Dec 12"]);
  },
});

cases.push({
  name: "no time, on the day: Today",
  async run({ page }) {
    await ready(page, { nowMs: at("2037-12-12T10:00:00"), only: [GLOVES] });
    await until(async () => (await slotShown(page)) && (await slot(page)).line === "Today", "the block says Today");
    const t = await slot(page);
    assert.deepEqual([t.date, t.title, t.line, t.aria], ["2037-12-12", "Buy gloves", "Today", "Show the ticket for all of us: Buy gloves, today"]);
  },
});

cases.push({
  name: "the minute passes: the block's words change in place; focus stays on it",
  async run({ page }) {
    // 08:00 with only the tea's code (17:00): the tea is not the next stop yet, so the block holds it.
    const backend = await ready(page, { nowMs: at("2037-12-12T08:00:00"), only: [TEA] });
    await kept(page, [TEA]);
    await waitSlot(page);
    const was = await slot(page);
    assert.equal(was.title, "Tea ceremony");
    await page.focus(BLK);
    await page.evaluate((q) => (window.__nt = document.querySelector(q)), BLK);
    await advance(page, backend, 60 * 60 * 1000);
    await until(async () => (await slot(page)).aria !== was.aria, "the words move on");
    assert.equal(await page.evaluate(() => document.activeElement === window.__nt && window.__nt.isConnected), true, "the same block, still focused");
  },
});

// The block in the page at 320 px and held sideways: nothing runs off the side, the key a full tap target, the
// title and its line whole.
for (const vp of [{ width: 320, height: 568 }, { width: 844, height: 390 }, { width: 1280, height: 800 }]) {
  cases.push({
    name: "your next ticket's block at " + vp.width + " × " + vp.height + ": inside the day's page, nothing runs off the side, its words whole, the key 44 px",
    viewport: vp,
    mobile: vp.width < 1000,
    async run({ page }) {
      await ready(page, { nowMs: at("2037-12-13T12:00:00") });
      await kept(page, [SNOW, KAISEKI]);
      await waitSlot(page);
      await page.evaluate((q) => document.querySelector(q).scrollIntoView({ block: "center" }), BLK);
      await settle(page);
      const g = await page.evaluate((q) => {
        const n = document.querySelector(q);
        const b = n.getBoundingClientRect();
        const pg = n.closest(".pg").getBoundingClientRect();
        const whole = (e) => e.scrollWidth <= e.clientWidth + 0.5;
        return {
          inside: b.left >= pg.left - 0.5 && b.right <= pg.right + 0.5,
          off: [...n.querySelectorAll("*")].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > b.right + 0.5).map((e) => e.className),
          words: [...n.querySelectorAll(".tk-lab, :scope > b, .tk-blk-s")].every(whole),
          key: n.querySelector(".r-k").getBoundingClientRect().height,
          doc: document.scrollingElement.scrollWidth <= innerWidth,
        };
      }, BLK);
      assert.deepEqual([g.inside, g.off, g.words, g.doc], [true, [], true, true], JSON.stringify(g));
      // Drawn 38 px (version 16); the whole block is the button, so what a finger can hit is the block.
      const hit = (await touchBoxes(page, BLK))[0];
      assert.ok(g.key >= 38 && hit.h >= 44 && hit.w >= 44, "the key " + g.key + " " + JSON.stringify(hit));
      await shot(page, "block-" + vp.width + ".jpg");
    },
  });
}

async function goTickets(page) {
  await until(() => visible(page, "#ticketsBtn"), "the Tickets key is in the bar");
  await page.click("#ticketsBtn");
  await until(() => page.evaluate(() => document.getElementById("vTickets").classList.contains("is-active") && !!document.querySelector("#vTickets .pc-case")), "the pass case shows");
}
const pk = (id) => '.pc-pk[data-id="' + id + '"]';
const attr = (page, sel, name) => page.evaluate(([s, n]) => document.querySelector(s).getAttribute(n), [sel, name]);
const srcs = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => (e.querySelector("img") ? e.querySelector("img").getAttribute("src") : "text:" + e.textContent)), sel);

cases.push({
  name: "the pass case says whose: the window's holder line, the seat under the code, Show ticket's words, a whose column in every slot; the stub's seals all in colour, Mika’s picture by his name",
  async run({ page }) {
    const backend = await ready(page);
    await kept(page, ALL_KEPT);
    await goTickets(page);
    // The window: Aron's own code.
    await expectText(page, "#pcWin .wh-name", "ARONCar 7 · 10B");
    assert.equal(await page.evaluate(() => document.querySelector("#pcWin .wh-name").dataset.whose), "mine");
    assert.deepEqual(await srcs(page, "#pcWin .wh-name > .wh-s"), [backend.photos.Aron]);
    assert.deepEqual(await srcs(page, "#pcWin .wh-oth .wh-s"), [backend.photos.Mika, backend.photos.Tess], "the other holders, in trip order, in colour");
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#pcWin .wh-oth .wh-s img")).filter), "none");
    await expectText(page, "#pcWin .pc-seat", "Car 7 · 10B");
    await expectText(page, "#pcWin .pc-st", "3 codes · on this phone");
    await expectText(page, "#pcShow", "Show ticketYours · Car 7 · 10B");
    assert.equal(await attr(page, "#pcShow", "aria-label"), "Show ticket: Shibuya Sky, yours, Car 7 · 10B");
    assert.equal(await attr(page, "#pcWin .pc-tk", "aria-label"), "Show ticket: Shibuya Sky, 14:00, 3 codes, on this phone, yours, Car 7 · 10B");
    // Every slot's whose column.
    await expectText(page, pk(TEA) + " .wh-col", "AllAll of us");
    assert.equal(await page.evaluate((s) => !!document.querySelector(s), pk(DINNER)), false, "a booking has no slot");
    await expectText(page, pk(EXPRESS) + " .wh-col", "Yours");
    await expectText(page, pk(EXPRESS) + " .pc-t", "10:08Sun 13");
    assert.deepEqual(await srcs(page, pk(EXPRESS) + " .wh-col .wh-s"), [backend.photos.Aron]);
    await expectText(page, pk(SNOW) + " .wh-col", "None yet");
    await expectText(page, pk(SNOW) + " .pc-t", "09:30Mon 14");
    assert.equal(await page.evaluate((s) => getComputedStyle(document.querySelector(s + " .wh-col .wh-s")).borderTopStyle, pk(SNOW)), "dashed");
    assert.equal(await attr(page, pk(SNOW), "aria-label"), "Show ticket: Snow park lift pass, Mon Dec 14 09:30, 2 codes, on this phone, no code for you yet, Mika and Tess have theirs");
    assert.equal(await attr(page, pk(TEA), "aria-label"), "Show ticket: Tea ceremony, 17:00, 1 code, on this phone, one code for all of us");
    // Earlier-today slots carry the same mark.
    await expectText(page, pk(MEIJI) + " .wh-col", "Yours");
    await expectText(page, pk(LUNCH) + " .wh-col", "AllAll of us");
    assert.equal(await attr(page, pk(LUNCH), "aria-label"), "Earlier today: Lunch in Harajuku, 12:30, 50 minutes ago, 2 pages, on this phone, 2 pages for all of us");
    // Every whose seal is decoration: the words are in the labels.
    assert.equal(await page.evaluate(() => [...document.querySelectorAll("#vTickets .wh-s")].every((x) => x.getAttribute("aria-hidden") === "true" && [...x.querySelectorAll("img")].every((i) => i.alt === ""))), true);
    await shot(page, "case-marks.jpg");
    // The stub: every seal in colour; yours ringed in green, the others in ink.
    await page.click("#pcShow");
    await stubUp(page);
    await torn(page);
    const seals = () => page.evaluate(() => [...document.querySelectorAll("#tix .who3 .seal")].map((x) => {
      const img = x.querySelector("img");
      const st = getComputedStyle(x);
      const is = img ? getComputedStyle(img) : null;
      return { on: x.classList.contains("is-on"), filter: is ? is.filter : "", opacity: is ? is.opacity : "", ring: st.borderTopColor, w: parseFloat(st.borderTopWidth) };
    }));
    const three = await seals();
    // (A border is drawn in whole device pixels: 2.5 px shows as 2, 1.5 as 1 here.)
    assert.ok(three[0].w > three[1].w && three[1].w === three[2].w, "the one in view has the heavier ring");
    // The one in view in the active green; the others in one quieter ring (a tint of the print, the look's own figure).
    assert.deepEqual(three.map(({ w, ring, ...x }) => x), [
      { on: true, filter: "none", opacity: "1" },
      { on: false, filter: "none", opacity: "1" },
      { on: false, filter: "none", opacity: "1" },
    ]);
    assert.equal(three[0].ring, tok("--go"));
    assert.ok(three[1].ring === three[2].ring && three[1].ring !== tok("--go"), JSON.stringify(three));
    await expectText(page, "#tix .who3", "YouMikaTess");
    // Mika's seal: his page, his picture by his name, not yours.
    await page.click('#tix .who3 button[data-k="1"]');
    // The ring's colour fades over 0.12 s (.seal's transition) each time is-on
    // moves, and while the pages glide it moves back to You until they are half
    // way: so wait for the seals to come to rest too, or a slow runner reads a
    // colour part way between ink and green (CI 2026-11-28, run 46118348947).
    await until(() => page.evaluate(() => {
      const pp = document.querySelector("#tix [data-pp]");
      const seals = [...document.querySelectorAll("#tix .who3 .seal")];
      return seals[1].classList.contains("is-on") && Math.abs(pp.scrollLeft - pp.clientWidth) < 2 && !seals.some((x) => x.getAnimations({ subtree: true }).some((a) => a.playState === "running"));
    }), "Mika's page is in view and the seals have come to rest");
    const mika = await page.evaluate(() => {
      const pg = document.querySelector('#tix .pp-pg[data-who="Mika"]');
      return { head: pg.querySelector(".stub-who").textContent.replace(/\s+/g, " ").trim(), img: pg.querySelector(".wh-head .wh-s img").getAttribute("src"), ring: getComputedStyle(pg.querySelector(".wh-head .wh-s")).borderTopColor };
    });
    assert.deepEqual(mika, { head: "MIKAMika’s code, not yoursCar 7 · 10A", img: backend.photos.Mika, ring: tok("--print") });
    assert.equal((await seals())[1].ring, tok("--go"), "the one in view ringed in green");
    await shot(page, "stub-friend.jpg");
    await closeStub(page);
    assert.equal(await page.evaluate(() => document.activeElement.id), "pcShow");
  },
});

cases.push({
  name: "the window's holder line for all of us",
  async run({ page }) {
    // 15:00: the tea ceremony, one code for all of us.
    await ready(page, { nowMs: at("2037-12-12T15:00:00") });
    await kept(page, ALL_KEPT);
    await goTickets(page);
    await expectText(page, "#pcWin .wh-name", "AllALL OF US");
    await expectText(page, "#pcShow", "Show ticketAll of us");
    assert.equal(await attr(page, "#pcShow", "aria-label"), "Show ticket: Tea ceremony, one code for all of us");
  },
});

cases.push({
  name: "the window's holder line for none for you yet; a person with no picture shows initials",
  async run({ page }) {
    // Dec 13, 12:00: the lift pass, only Mika and Tess have codes; Tess has no picture.
    const other = page;
    const faces3 = await faces(other);
    await ready(other, { nowMs: at("2037-12-13T12:00:00"), photos: { Mika: faces3.Mika, Aron: faces3.Aron } });
    await kept(other, [SNOW]);
    await goTickets(other);
    await expectText(other, "#pcWin .wh-name", "NONE FOR YOU YETTE");
    assert.deepEqual(await srcs(other, "#pcWin .wh-oth .wh-s"), [faces3.Mika, "text:TE"], "Mika’s picture, Tess’s initials");
    await expectText(other, "#pcShow", "Show ticketNot yours");
    assert.equal(await attr(other, "#pcShow", "aria-label"), "Show ticket: Snow park lift pass, no code for you yet, Mika and Tess have theirs");
    await other.click("#pcShow");
    await stubUp(other);
    await torn(other);
    assert.deepEqual(await srcs(other, "#tix .who3 .seal"), [faces3.Mika, "text:T"]);
    await expectText(other, '#tix .pp-pg[data-who="Tess"] .wh-head', "TTESSTess’s code, not yours");
  },
});

cases.push({
  name: "Days: the ticket line under each stop and the ticket on its page say whose, for every kind",
  async run({ page }) {
    await ready(page, { nowMs: BEFORE });
    await kept(page, ALL_KEPT);
    // Whose, on the row, as version 12 said it (the seal's letters, then the words): a friend finds their ticket by it.
    const mark = (id) => text(page, '#rail .r[data-id="' + id + '"] .tk-mark');
    await until(async () => (await mark(GLOVES)) === "AllAll of us · needs signal once", "the gloves still need signal");
    assert.equal(await mark(MEIJI), "Yours · needs signal once");
    assert.equal(await mark(LUNCH), "All2 pages for all of us");
    assert.equal(await mark(SKY), "Yours · Car 7 · 10B");
    assert.equal(await mark(TEA), "AllOne code for all of us");
    assert.equal(await mark(DINNER), "Booked · TEST-0412", "a number alone is a booking");
    assert.equal(await mark(EXPRESS), "Yours · Car 5 · 3B");
    assert.equal(await mark(SNOW), "None for you yet");
    assert.equal(await page.evaluate(() => !document.getElementById("rail").innerHTML.includes("data:image/"), SKY), true, "no picture data in the day");
    // The ticket on the stop's own page: whose in bold, what this phone has under it.
    const tk = async (id) => {
      await openRow(page, id);
      const r = await page.evaluate(() => {
        const t = document.querySelector("#stopPage .sp-tk");
        return t ? [t.querySelector("b").textContent, t.querySelector(".sp-tk-s").textContent, !!t.querySelector(".r-tk")] : null;
      });
      await closePage(page);
      return r;
    };
    assert.deepEqual(await tk(SKY), ["Yours · 1 of 3", "Yours is on this phone (Car 7 · 10B). It works with no signal.", true]);
    assert.deepEqual(await tk(TEA), ["1 code", "It is on this phone. It works with no signal.", true]);
    assert.deepEqual(await tk(LUNCH), ["2 pages", "It is on this phone. It works with no signal.", true]);
    assert.deepEqual(await tk(SNOW), ["Not yours · 2 codes", "None of these is yours yet.", true]);
    assert.deepEqual(await tk(MEIJI), ["Yours", "Not on this phone yet. It needs signal once, then works with none.", true]);
    await openRow(page, DINNER);
    assert.deepEqual(await page.evaluate(() => [document.querySelectorAll("#stopPage .r-tk").length, !!document.querySelector("#stopPage .r-bk")]), [0, true], "a booking: its slip, no Show ticket");
    await shot(page, "page-booking.jpg");
    await closePage(page);
  },
});

// Issue #127: a stop with a booking page, one code for everyone and Mika's own
// code (and, with own, Aron's own too), uploaded in the order given. Aron's
// phone, Dec 15 at 12:00: the kaiseki dinner is the next ticket.
async function mixedBackend(page, order, { own = false } = {}) {
  const backend = await slotBackend(page, { nowMs: at("2037-12-15T12:00:00"), only: [] });
  const as = backend.call;
  assert.equal((await as("updateStop", { id: KAISEKI, patch: { tkSeat: "Counter 1–3" } })).ok, true);
  const ids = {};
  const pics = {
    booking: { who: "", seat: "", data: png(300, 300, 51), role: "booking" },
    all: { who: "", seat: "", data: png(300, 300, 52) },
    mika: { who: "Mika", seat: "Counter 1", data: png(300, 300, 53) },
    aron: { who: "Aron", seat: "Counter 2", data: png(300, 300, 54) },
  };
  for (const name of order) {
    if (name === "aron" && !own) continue;
    const p = pics[name];
    const ticket = { id: tid(), stop: KAISEKI, who: p.who, seat: p.seat, page: 1, mime: "image/png", w: 300, h: 300, data: p.data };
    if (p.role) ticket.role = p.role;
    const r = await as("addTicket", { ticket });
    assert.equal(r.ok, true, r.message);
    ids[name] = r.data.ticket.id;
  }
  backend.requests.length = 0;
  backend.ids = ids;
  return backend;
}
// The stub as it first stands: the page in view (whose, its first picture,
// where the pages are scrolled), the seal ringed under it, and the seat in the facts.
const stubFirst = (page) => page.evaluate(() => {
  const pp = document.querySelector("#tix [data-pp]");
  const pg = pp.querySelector(".pp-pg");
  const on = [...document.querySelectorAll("#tix .who3 button")].filter((b) => b.querySelector(".seal").classList.contains("is-on"));
  const seat = [...document.querySelectorAll("#tix [data-facts] dl > div")].find((d) => d.querySelector("dt").textContent.startsWith("Seat"));
  return {
    who: pg.dataset.who,
    pic: pg.querySelector(".stub-code").dataset.id,
    at: pp.scrollLeft,
    on: on.map((b) => b.textContent),
    seat: seat ? seat.querySelector("dd").textContent : "",
    pages: [...pp.querySelectorAll(".stub-code")].map((c) => c.dataset.id),
  };
});
const MIXED_ORDERS = [["booking", "mika", "all", "aron"], ["aron", "all", "mika", "booking"]];

for (const order of MIXED_ORDERS) {
  cases.push({
    name: "issue #127, uploaded " + order.join(", ") + ": no code of yours, so “Show the ticket for all of us” opens on the code for everyone (picture, seal and seat agree) from the next stop's Show ticket, the stop's page and the Tickets tab; Mika’s is a swipe away; a booking page is never a page",
    async run({ page }) {
      const backend = await mixedBackend(page, order);
      const ids = backend.ids;
      await ready(page, { backend, nowMs: at("2037-12-15T12:00:00") });
      await kept(page, [KAISEKI]);
      // The dinner is the next stop and holds the ticket: its own Show ticket key, no block.
      await until(async () => (await nextKey(page)) === KAISEKI + ":Show ticket", "the dinner is next, with Show ticket");
      assert.equal(await slotGone(page), true);
      const want = { who: "", pic: ids.all, at: 0, on: ["AllAll"], seat: "Counter 1–3", pages: [ids.all, ids.mika] };
      // From the next stop's Show ticket.
      await page.click("#rail .r.is-next .r-k-tk");
      await stubUp(page);
      assert.deepEqual(await stubFirst(page), want, "from the next stop's key");
      // Switching by hand still works: Mika's code, his seat.
      await page.click('#tix .who3 button[data-k="1"]');
      await until(() => page.evaluate(() => document.querySelectorAll("#tix .who3 .seal")[1].classList.contains("is-on")), "Mika's seal is on");
      await until(async () => (await stubFirst(page)).seat === "Counter 1", "Mika's seat in the facts");
      await closeStub(page);
      // From Show ticket on the stop's own page.
      await openRow(page, KAISEKI);
      await page.click("#stopPage .r-tk");
      await stubUp(page);
      assert.deepEqual(await stubFirst(page), want, "from the stop's page");
      await closeStub(page);
      await closePage(page);
      // From the Tickets tab: the window's picture and Show ticket.
      await goTickets(page);
      await expectText(page, "#pcWin .wh-name", "AllALL OF USCounter 1–3");
      await until(() => page.evaluate(() => !!document.querySelector("#pcWin .pc-th img")), "the window's picture draws");
      assert.equal(await page.evaluate(() => document.querySelector("#pcWin .pc-th").dataset.id), ids.all, "the window shows the code for everyone");
      await page.click("#pcShow");
      await stubUp(page);
      assert.deepEqual(await stubFirst(page), want, "from the Tickets tab");
      await closeStub(page);
    },
  });
  cases.push({
    name: "issue #127, uploaded " + order.join(", ") + ": with a code of your own, the stub opens on yours (picture, seal and seat agree) from the next stop's Show ticket and the Tickets tab, then everyone’s, then Mika’s",
    async run({ page }) {
      const backend = await mixedBackend(page, order, { own: true });
      const ids = backend.ids;
      await ready(page, { backend, nowMs: at("2037-12-15T12:00:00") });
      await kept(page, [KAISEKI]);
      await until(async () => (await nextKey(page)) === KAISEKI + ":Show ticket", "the dinner is next, with Show ticket");
      const want = { who: "Aron", pic: ids.aron, at: 0, on: ["You"], seat: "Counter 2", pages: [ids.aron, ids.all, ids.mika] };
      await page.click("#rail .r.is-next .r-k-tk");
      await stubUp(page);
      assert.deepEqual(await stubFirst(page), want, "from the next stop's key");
      await expectText(page, "#tix .who3", "YouAllAllMika");
      await closeStub(page);
      await goTickets(page);
      await until(() => page.evaluate(() => !!document.querySelector("#pcWin .pc-th img")), "the window's picture draws");
      assert.equal(await page.evaluate(() => document.querySelector("#pcWin .pc-th").dataset.id), ids.aron, "the window shows your code");
      await page.click("#pcShow");
      await stubUp(page);
      assert.deepEqual(await stubFirst(page), want, "from the Tickets tab");
    },
  });
}

cases.push({
  name: "320 × 568: the pass case with whose marks fits without sideways scroll; the holder line ends in an ellipsis rather than run off",
  viewport: { width: 320, height: 568 },
  async run({ page }) {
    await ready(page);
    await kept(page, ALL_KEPT);
    await goTickets(page);
    await settle(page);
    const r = await page.evaluate(() => {
      const v = document.getElementById("vTickets");
      const over = [...v.querySelectorAll("*")].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > innerWidth + 0.5).map((e) => e.className);
      const nm = document.querySelector("#pcWin .wh-name");
      const kids = [...nm.children].map((c) => c.getBoundingClientRect().right <= nm.getBoundingClientRect().right + 0.5);
      return { doc: document.scrollingElement.scrollWidth <= innerWidth, view: v.scrollWidth <= v.clientWidth, over, kids };
    });
    assert.deepEqual(r, { doc: true, view: true, over: [], kids: [true, true, true, true] });
    await shot(page, "case-320.jpg");
  },
});

module.exports = cases;
