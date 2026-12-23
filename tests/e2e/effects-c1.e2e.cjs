/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The five small effects of look C1 (Mo 2026-12-21, css/look-sunday.css, js/effects.js, js/views/effects.js):
// B1 the lamps on at sunset, A1 the picture develops, A2 the lamp passes to the new day, C1 the four
// stars (a true secret), C2 the river's rule drawn from the right, B3 the "– 30 –" end mark, and the new
// history lines. Every one is silent and never in the way. Every name, place and time here is made up,
// except Chicago's own facts the app prints (its sunset, its history lines). The sunset is read from the
// folio, never typed. Pictures only when MAT_C1_SHOTS names a folder (into its effects/ folder).

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { tok, WITH_PLAN, open, advance, until, railOn, atRest, ended } = require("./helpers.cjs");

const SHOTS = process.env.MAT_C1_SHOTS ? path.join(process.env.MAT_C1_SHOTS, "effects") : "";
// top: Days from its head (the masthead, the folio and the week); el: that element only, scrolled to the middle.
async function shot(page, name, { el = null, settle = true, top = false } = {}) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  if (top) await page.evaluate(() => { scrollTo(0, 0); document.querySelectorAll("#vDays, #vDays *").forEach((n) => { if (n.scrollTop > 0) n.scrollTop = 0; }); });
  if (el) await page.evaluate((s) => { const n = document.querySelector(s); if (n) n.scrollIntoView({ block: "center" }); }, el);
  if (settle) await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect && Number.isFinite(a.effect.getComputedTiming().endTime)).map((a) => a.finished.catch(() => {}))));
  if (el) await page.locator(el).first().screenshot({ path: path.join(SHOTS, name + ".png") });
  else await page.screenshot({ path: path.join(SHOTS, name + ".png") });
}

const ct = (iso) => Date.parse(iso + "-06:00"); // Chicago in winter
const hm = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const row = (id) => '.r[data-id="' + id + '"]';
const SKY = "planstop1203"; // Dec 12, 14:00: the next stop at 13:20, open by itself
const LUNCH = "planstop1202"; // Dec 12, 12:30
const MORNING = "planstop1201"; // Dec 12, 09:00
const DINNER = "planstop1204"; // Dec 12, 19:00
const PHOTO = "https://example.test/c1-effects.svg";
const SKYLINE = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300"><rect width="480" height="300" fill="#9cc4e8"/>' +
  [[20, 140, 50], [120, 160, 60], [225, 120, 70], [350, 150, 56]].map(([x, h, w]) => '<rect x="' + x + '" y="' + (250 - h) + '" width="' + w + '" height="' + h + '" fill="#3c4650"/>').join("") +
  '<rect y="250" width="480" height="50" fill="#5b6f7d"/></svg>';

// The plan, with made-up stop names that carry the history lines' match words, a photo, and a last
// timed stop on the trip's last day.
function seed({ photo = PHOTO, lastStop = "15:00" } = {}) {
  const s = JSON.parse(JSON.stringify(WITH_PLAN));
  const set = (id, more) => Object.assign(s.stops.find((x) => x.id === id), more);
  set(SKY, { photo, title: "Sky deck at the corner" });
  set(LUNCH, { title: "Lunch on the Riverwalk" });
  set(MORNING, { title: "Morning at the Art Institute" });
  set(DINNER, { title: "Dinner at Navy Pier" });
  if (lastStop) s.stops.push({ ...s.stops.find((x) => x.id === MORNING), id: "effectslast1", date: "2037-12-20", time: lastStop, title: "Farewell lunch", place: "", photo: "" });
  return s;
}
const waitRows = (page) => until(() => page.evaluate(() => document.querySelectorAll("#rail .r[data-id]").length > 0), "the stops draw");
const cls = (page) => page.evaluate(() => [...document.querySelector(".phone").classList]);
const sunSpan = (page) => page.evaluate(() => {
  // Version 13: the sunset is printed in the day's own quiet line (the folio holds the clock): the page in view.
  const rail = document.getElementById("rail").getBoundingClientRect();
  const pg = [...document.querySelectorAll("#rail .pg")].sort((a, b) => Math.abs(a.getBoundingClientRect().left - rail.left) - Math.abs(b.getBoundingClientRect().left - rail.left))[0];
  const n = pg.querySelector(".tk-sun");
  const b = getComputedStyle(n, "::before");
  return { text: n.textContent, bulb: b.content !== "none" && b.content !== "normal" && b.display !== "none" };
});
// Today's sunset on the trip's clock, as the folio prints it on today's page, in minutes.
async function sunsetMin(page) {
  const m = /Sunset (\d{2}):(\d{2})/.exec((await sunSpan(page)).text);
  assert.ok(m, "the folio prints the sunset");
  return Number(m[1]) * 60 + Number(m[2]);
}
// Opens once at 13:20 on Dec 12 to read the day's sunset; the case then opens its own page at the time it wants.
async function readSunset(context) {
  const p = await context.newPage();
  await open(p, { money: false, seed: seed(), tab: "days" });
  await waitRows(p);
  const m = await sunsetMin(p);
  await p.close();
  return m;
}
const at12 = (m) => ct("2037-12-12T" + hm(m) + ":00");
// Version 13: a stop opens as a page of its own over Days (#stopPage); its photo and history line are read there.
const sp = (id) => '#stopPage .sp-in[data-id="' + id + '"]';
async function opened(page, id) {
  if (!(await page.evaluate((sel) => !!document.querySelector(sel), sp(id)))) {
    if (await page.evaluate(() => !document.getElementById("stopPage").hidden)) await page.click("#stopPage .sp-x");
    await until(() => page.evaluate(() => document.getElementById("stopPage").hidden), "the other stop's page is put away");
    await page.click(row(id) + " .r-n");
  }
  await until(() => page.evaluate((sel) => !!document.querySelector(sel) && !document.getElementById("stopPage").hidden, sp(id)), "the stop's page is up");
}
async function closed(page, id) {
  if (await page.evaluate((sel) => !!document.querySelector(sel) && !document.getElementById("stopPage").hidden, sp(id))) await page.click("#stopPage .sp-x");
  await until(() => page.evaluate(() => document.getElementById("stopPage").hidden), "the stop's page is put away");
}
// The open stop's photo is developing and at least `ms` into it (seen running, not guessed by a wait).
const midway = (page, ms) => page.evaluate(([s, ms]) => {
  const ht = document.querySelector(s + " .ht");
  return !!ht && ht.getAnimations({ subtree: true }).some((a) => a.playState === "running" && a.currentTime >= ms);
}, [sp(SKY), ms]);
async function photos(page, count = { n: 0 }) {
  await page.context().route(PHOTO, (route) => { count.n++; return route.fulfill({ status: 200, contentType: "image/svg+xml", body: SKYLINE }); });
  return count;
}
// The page's own sound: an AudioContext made by anything here is counted (js/sound.js makes one to play).
const noSound = (page) => page.addInitScript(() => {
  globalThis.__audioMade = 0;
  for (const k of ["AudioContext", "webkitAudioContext"]) {
    const C = globalThis[k];
    if (typeof C !== "function") continue;
    globalThis[k] = class extends C { constructor(...a) { super(...a); globalThis.__audioMade++; } };
  }
});
const pgLast = "#rail .pg:last-child";

const cases = [];

// ---------- B1 · the lamps on at sunset ----------

cases.push({
  name: "B1: at noon the evening lamp is there and unlit, behind the views, never tapped; no bulb on the folio",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { money: false, seed: seed(), tab: "days" });
    await waitRows(page);
    const got = await page.evaluate(() => {
      const phone = document.querySelector(".phone");
      const lamp = phone.querySelector(".eve-lamp");
      const cs = lamp && getComputedStyle(lamp);
      return { first: phone.firstElementChild === lamp, opacity: cs && cs.opacity, events: cs && cs.pointerEvents, z: cs && cs.zIndex, hidden: lamp && lamp.getAttribute("aria-hidden"), eve: phone.classList.contains("is-eve") };
    });
    assert.deepEqual(got, { first: true, opacity: "0", events: "none", z: "auto", hidden: "true", eve: false });
    assert.equal((await sunSpan(page)).bulb, false);
    await shot(page, "b1-rest", { top: true });
  },
});

cases.push({
  name: "B1: the clock runs past the printed sunset: the lamps come on over 1.2 s, the folio's words stay exactly as they were, the bulb stands before the sunset time",
  viewport: { width: 390, height: 844 },
  async run({ page, context }) {
    const sun = await readSunset(context);
    const be = await open(page, { money: false, seed: seed(), tab: "days", nowMs: at12(sun - 1) });
    await waitRows(page);
    assert.ok(!(await cls(page)).includes("is-eve"), "not yet");
    const before = await sunSpan(page);
    assert.equal(before.bulb, false);
    await advance(page, be, 75000);
    await until(async () => (await cls(page)).includes("is-eve"), "the lamps come on");
    assert.ok((await cls(page)).includes("is-eve-on"), "with its motion");
    const mid = await page.evaluate(() => getComputedStyle(document.querySelector(".eve-lamp")).transitionDuration);
    assert.equal(mid, "1.2s");
    await page.waitForTimeout(600); // the peak picture only: the checks below wait for the motion's end
    await shot(page, "b1-peak", { settle: false, top: true });
    await advance(page, be, 1500);
    await until(async () => !(await cls(page)).includes("is-eve-on"), "the motion ends");
    await until(() => page.evaluate(() => getComputedStyle(document.querySelector(".eve-lamp")).opacity === "1"), "the lamp is on");
    const after = await sunSpan(page);
    assert.equal(after.text, before.text, "the folio's words, character for character");
    assert.equal(after.bulb, true, "the bulb before the sunset time");
    await shot(page, "b1-evening", { top: true });
  },
});

cases.push({
  name: "B1: opened two hours after sunset the lamps are simply on: no motion",
  viewport: { width: 390, height: 844 },
  async run({ page, context }) {
    const sun = await readSunset(context);
    // Every class the phone ever has, from the first page script on (not samples 100 ms apart): the motion
    // (is-eve-on) would be set in the same check that sets is-eve (js/views/effects.js).
    await page.addInitScript(() => {
      globalThis.__phoneCls = new Set();
      new MutationObserver(() => {
        const p = document.querySelector(".phone");
        if (p) p.classList.forEach((c) => globalThis.__phoneCls.add(c));
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true });
    });
    await open(page, { money: false, seed: seed(), tab: "days", nowMs: at12(sun + 120) });
    await waitRows(page);
    await until(async () => (await cls(page)).includes("is-eve"), "the lamps are on");
    const seen = new Set(await page.evaluate(() => [...globalThis.__phoneCls]));
    assert.ok(seen.has("is-eve"));
    assert.ok(!seen.has("is-eve-on"), "never the motion");
  },
});

cases.push({
  name: "B1: across sunset on the Tickets tab, or with Settings open on Days, the lamps come on with no motion",
  viewport: { width: 390, height: 844 },
  async run({ page, context }) {
    const sun = await readSunset(context);
    let be = await open(page, { money: false, seed: seed(), tab: "days", nowMs: at12(sun - 1) });
    await waitRows(page);
    await page.click('#nav [data-tab="tickets"]');
    await until(() => page.evaluate(() => document.getElementById("vTickets").classList.contains("is-active")), "Tickets is showing");
    await advance(page, be, 75000);
    await until(async () => (await cls(page)).includes("is-eve"), "the lamps come on");
    assert.ok(!(await cls(page)).includes("is-eve-on"), "no motion over Tickets");
    page = await context.newPage();
    be = await open(page, { money: false, seed: seed(), tab: "days", nowMs: at12(sun - 1) });
    await waitRows(page);
    await page.click("#youBtn");
    await atRest(page, "#you");
    await advance(page, be, 75000);
    await until(async () => (await cls(page)).includes("is-eve"), "the lamps come on");
    assert.ok(!(await cls(page)).includes("is-eve-on"), "no motion under a sheet");
  },
});

cases.push({
  name: "B1: another day on screen in the evening has no bulb before its sunset; back on today it is there",
  viewport: { width: 390, height: 844 },
  async run({ page, context }) {
    const sun = await readSunset(context);
    await open(page, { money: false, seed: seed(), tab: "days", nowMs: at12(sun + 60) });
    await waitRows(page);
    assert.equal((await sunSpan(page)).bulb, true);
    await page.click('#pager .sq[data-i="5"]');
    await railOn(page, 6);
    assert.equal((await sunSpan(page)).bulb, false, "not on another day");
    await page.click('#pager .sq[data-i="2"]');
    await railOn(page, 3);
    assert.equal((await sunSpan(page)).bulb, true, "today again");
  },
});

cases.push({
  name: "B1: still on at 03:59 the next morning; off at 04:01",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    const be = await open(page, { money: false, seed: seed(), tab: "days", nowMs: ct("2037-12-13T03:59:00") });
    await waitRows(page);
    await until(async () => (await cls(page)).includes("is-eve"), "still last night");
    await advance(page, be, 120000);
    await until(async () => !(await cls(page)).includes("is-eve"), "off at 04:01");
  },
});

cases.push({
  name: "B1: without the look layer there is no evening lamp and no evening class",
  viewport: { width: 390, height: 844 },
  async run({ page, context }) {
    const sun = await readSunset(context);
    await open(page, { money: false, seed: seed(), tab: "days", nowMs: at12(sun + 60), look: false });
    await waitRows(page);
    assert.equal(await page.evaluate(() => !!document.querySelector(".eve-lamp")), false);
    assert.ok(!(await cls(page)).includes("is-eve"));
  },
});

cases.push({
  name: "B1: at 320 px in the evening, with today's bulb: the running head one line each part, the sunset with its bulb on one line in the day's quiet line",
  viewport: { width: 320, height: 700 },
  async run({ page, context }) {
    const sun = await readSunset(context);
    await open(page, { money: false, seed: seed(), tab: "days", nowMs: at12(sun + 60) });
    await waitRows(page);
    assert.equal((await sunSpan(page)).bulb, true);
    const fits = () => page.evaluate(() => {
      const lines = (n) => { const r = document.createRange(); r.selectNodeContents(n); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; };
      const head = document.querySelector("#vDays .bar-3");
      const sun = document.querySelector("#vDays .tk.is-today .tk-sun");
      const quiet = sun.parentElement;
      return { over: head.scrollWidth > head.clientWidth + 0.5 || quiet.scrollWidth > quiet.clientWidth + 0.5, lines: [...head.querySelectorAll(".dh-d, .rh-k > span"), sun].map(lines) };
    });
    let fit = await fits();
    assert.equal(fit.over, false, "nothing overflows");
    assert.ok(fit.lines.every((n) => n === 1), "one line each: " + fit.lines);
    // The widest case: home's clock beside it too. No day of the test trip is both today and on home's
    // offset, so the two-clock words are put in here.
    await page.evaluate(() => { const n = document.querySelector("#vDays .tk.is-today .tk-sun"); n.after(" ", Object.assign(document.createElement("span"), { textContent: "Toronto 22:05" })); });
    fit = await fits();
    assert.equal(fit.over, false, "with home's clock: nothing overflows");
    assert.ok(fit.lines.every((n) => n === 1), "with home's clock: one line each: " + fit.lines);
  },
});

// ---------- A1 · the picture develops ----------

cases.push({
  name: "A1: an opened stop's photo develops from coarse pale dots to the print in 0.6 s, then rests exactly as before",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await photos(page);
    await open(page, { money: false, seed: seed(), tab: "days" });
    await waitRows(page);
    await opened(page, SKY);
    await until(() => page.evaluate((s) => !!document.querySelector(s + " .ht-w[data-ld]"), sp(SKY)), "the picture has loaded");
    // Opened again, so the development is seen from its start.
    await closed(page, SKY);
    await opened(page, SKY);
    const names = await page.evaluate((s) => document.querySelector(s + " .ht").getAnimations({ subtree: true }).map((a) => a.animationName), sp(SKY));
    assert.ok(names.includes("ht-coarse") && names.includes("ht-ink"), "developing: " + names);
    await page.waitForTimeout(150); // the peak picture only: nothing is asserted until the development has ended
    await shot(page, "a1-peak", { el: sp(SKY) + " .ht-w", settle: false });
    // At rest once the development has ended, however slow the machine (never a fixed wait).
    await ended(page, sp(SKY) + " .ht", "the development");
    const rest = await page.evaluate((s) => {
      const ht = document.querySelector(s + " .ht");
      return { running: ht.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length, coarse: getComputedStyle(ht, "::before").opacity, filter: getComputedStyle(ht.querySelector("img")).filter };
    }, sp(SKY));
    assert.deepEqual(rest, { running: 0, coarse: "0", filter: "grayscale(1) contrast(0.62) brightness(1.42) blur(0.3px)" });
    await shot(page, "a1-rest", { el: sp(SKY) + " .ht-w" });
  },
});

cases.push({
  name: "A1: while the photo develops the keys under it answer and the row does not change height",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await photos(page);
    await open(page, { money: false, seed: seed(), tab: "days" });
    await waitRows(page);
    await opened(page, SKY);
    await until(() => page.evaluate((s) => !!document.querySelector(s + " .ht-w[data-ld]"), sp(SKY)), "the picture has loaded");
    await closed(page, SKY);
    await opened(page, SKY);
    // The frame the picture develops in keeps its height (the row's own opening is not this effect's).
    const frame = () => page.evaluate((s) => document.querySelector(s + " .ht-w").getBoundingClientRect().height, sp(SKY));
    const h0 = await frame();
    await until(() => midway(page, 250), "halfway through the development");
    const h1 = await frame();
    await ended(page, sp(SKY) + " .ht", "the development");
    const h2 = await frame();
    assert.deepEqual([h0, h1, h2], [200, 200, 200], "the same height (the stop page's 200 px frame)");
    // Opened again: Edit is tapped during the development (seen running) and opens the stop's sheet.
    await closed(page, SKY);
    await opened(page, SKY);
    await until(() => midway(page, 50), "the development under way");
    await page.click(sp(SKY) + " .r-edit");
    await atRest(page, "#stop", { message: "Edit answers during the development" });
  },
});

cases.push({
  name: "A1: a photo that fails to load: no development, the frame says the place",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { money: false, seed: seed({ photo: "https://example.test/missing.jpg" }), tab: "days" });
    await waitRows(page);
    await opened(page, SKY);
    await until(() => page.evaluate((s) => !!document.querySelector(s + " .ht-no"), sp(SKY)), "the frame says the place");
    const got = await page.evaluate((s) => {
      const w = document.querySelector(s + " .ht-w");
      return { ld: w.hasAttribute("data-ld"), anims: w.getAnimations({ subtree: true }).length };
    }, sp(SKY));
    assert.deepEqual(got, { ld: false, anims: 0 });
  },
});

cases.push({
  name: "A1: the picture is asked for once across open, close and open",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    const count = await photos(page);
    await open(page, { money: false, seed: seed(), tab: "days" });
    await waitRows(page);
    await opened(page, SKY);
    await until(() => page.evaluate((s) => !!document.querySelector(s + " .ht-w[data-ld]"), sp(SKY)), "the picture has loaded");
    await closed(page, SKY);
    await opened(page, SKY);
    await ended(page, sp(SKY) + " .ht", "the development");
    assert.equal(count.n, 1);
  },
});

// ---------- A2 · the lamp passes to the new day ----------

cases.push({
  // Menu B (the approved picture, 2026-12-22): the bulb stays on today and the day in view wears the ring; the lamp
  // passes only when today changes, its warm-up still within 400 ms.
  name: "A2: another day tapped: the ring goes with the rail to it, today keeps its lit bulb (its warm-up within 400 ms); the light is the bulb's own layer, the number has none",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { money: false, seed: seed(), tab: "days" });
    await waitRows(page);
    const bulb = (i) => page.evaluate((i) => {
      const s = document.querySelector('#pager .sq[data-i="' + i + '"] span');
      const b = getComputedStyle(s, "::before");
      return { on: b.opacity, fill: b.backgroundColor, image: b.backgroundImage, own: getComputedStyle(s).backgroundImage, cur: s.parentElement.classList.contains("is-cur"), ring: getComputedStyle(s.parentElement, "::before").opacity };
    }, i);
    await until(async () => (await bulb(2)).on === "1", "today's bulb is lit");
    await page.click('#pager .sq[data-i="4"]');
    await page.waitForTimeout(90); // the peak picture only: nothing is asserted until the motion has ended
    await shot(page, "a2-peak", { el: "#vDays .bar", settle: false });
    await ended(page, '#pager .sq[data-i="4"]', "the new day's square");
    await ended(page, '#pager .sq[data-i="2"]', "today's square");
    // Within 400 ms: the lit bulb's own transitions (delay + duration) end by then, read from the look itself.
    const took = await page.evaluate(() => {
      const c = getComputedStyle(document.querySelector('#pager .sq[data-i="2"] span'), "::before");
      const s = (v) => v.split(",").map((x) => parseFloat(x) * (x.trim().endsWith("ms") ? 1 : 1000));
      const d = s(c.transitionDuration), w = s(c.transitionDelay);
      return Math.max(...d.map((x, i) => x + (w[i % w.length] || 0)));
    });
    assert.ok(took > 0 && took <= 400, "the bulb warms up within 400 ms: " + took);
    // The ring rides the rail (the face's scroll-linked m-ring), so it is on the tapped day once the rail rests there.
    await until(async () => (await bulb(4)).ring === "1", "the tapped day wears the ring once the rail is at rest");
    const [today, now] = [await bulb(2), await bulb(4)];
    assert.equal(now.cur, true);
    assert.equal(now.ring, "1", "the tapped day wears the ring");
    assert.equal(today.ring, "0", "today's ring went with the view");
    assert.equal(today.on, "1", "today's bulb stays lit");
    assert.equal(now.on, "0", "the tapped day has no bulb");
    assert.equal(today.fill, tok("--lamp-lit"), "a flat amber bulb: " + today.fill);
    assert.equal(today.image, "none", "no gradient");
    assert.equal(now.own, "none", "the number itself has no fill");
    await shot(page, "a2-rest", { el: "#vDays .bar" });
  },
});

cases.push({
  name: "A2: nothing in the week's row moves a shadow or a background",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { money: false, seed: seed(), tab: "days" });
    await waitRows(page);
    const bad = await page.evaluate(() => {
      const out = [];
      for (const n of document.querySelectorAll("#pager .sq, #pager .sq *")) for (const p of ["", "::before", "::after"]) {
        const c = getComputedStyle(n, p || null);
        if (p && (c.content === "none" || c.content === "normal" || c.display === "none")) continue; // not drawn
        if (!p && c.display === "none") continue;
        const t = c.transitionProperty;
        const d = getComputedStyle(n, p || null).transitionDuration.split(",").some((x) => parseFloat(x) > 0);
        if (d && /box-shadow|background|\ball\b/.test(t)) out.push((n.className || n.tagName) + p + ": " + t);
      }
      return out;
    });
    assert.deepEqual(bad, []);
  },
});

// ---------- C1 · four stars, four stories ----------

const STARS = ["First star. Fort Dearborn, 1803.", "Second star. The Great Fire of 1871.", "Third star. The World’s Fair of 1893.", "Fourth star. A Century of Progress, 1933."];
const todayFoot = '#rail .pg[data-date="2037-12-12"] .d-card > .d-foot > .nug.is-fill';

cases.push({
  name: "C1: the four stars at the foot of Days are a key with no border on purpose (the one exception), 44 px high, named, and nothing anywhere hints at them",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { money: false, seed: seed(), tab: "days" });
    await waitRows(page);
    await page.locator(todayFoot).scrollIntoViewIfNeeded();
    const got = await page.evaluate((sel) => {
      const k = document.querySelector(sel + " .stars-k");
      return { tag: k && k.tagName, h: k && k.getBoundingClientRect().height, label: k && k.getAttribute("aria-label"), said: k && k.parentElement.querySelector(".star-say").hidden };
    }, todayFoot);
    assert.equal(got.tag, "BUTTON");
    assert.ok(got.h >= 44, "44 px to tap: " + got.h);
    assert.equal(got.label, "The four stars of Chicago’s flag");
    assert.equal(got.said, true);
    const words = await page.evaluate(() => document.body.innerText);
    assert.doesNotMatch(words, /\bstars?\b/i, "the secret: no word about stars");
    assert.doesNotMatch(await page.evaluate(() => document.getElementById("vDays").innerText), /\btap\b/i, "the secret: no tap hint on Days");
    await shot(page, "c1-rest", { el: todayFoot });
  },
});

cases.push({
  name: "C1: each tap lights the next star and sets its story in the kicker's line; a fifth goes back to the first; the filler never changes height",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { money: false, seed: seed(), tab: "days" });
    await waitRows(page);
    const k = page.locator(todayFoot + " .stars-k");
    await k.scrollIntoViewIfNeeded();
    const state = () => page.evaluate((sel) => {
      const f = document.querySelector(sel);
      const say = f.querySelector(".star-say");
      return { on: f.querySelector(".stars-k").getAttribute("data-on"), say: say.hidden ? null : say.textContent, kicker: getComputedStyle(f.querySelector("b.nug-k")).display !== "none", h: f.getBoundingClientRect().height };
    }, todayFoot);
    const rest = await state();
    assert.deepEqual({ on: rest.on, say: rest.say, kicker: rest.kicker }, { on: null, say: null, kicker: true });
    for (let i = 0; i < 5; i++) {
      await k.click();
      const s = await state();
      assert.equal(s.on, String(i % 4));
      assert.equal(s.say, STARS[i % 4]);
      assert.equal(s.kicker, false, "the caption takes the kicker's line");
      assert.ok(Math.abs(s.h - rest.h) <= 1, "the same height: " + s.h + " vs " + rest.h);
      if (i === 2) { await page.waitForTimeout(260); /* the peak picture only */ await shot(page, "c1-peak", { el: todayFoot, settle: false }); }
    }
  },
});

cases.push({
  name: "C1: 6 s after the last tap the stars rest again (each tap restarts the one timer)",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    const be = await open(page, { money: false, seed: seed(), tab: "days" });
    await waitRows(page);
    const k = page.locator(todayFoot + " .stars-k");
    await k.scrollIntoViewIfNeeded();
    const on = () => page.evaluate((sel) => document.querySelector(sel + " .stars-k").getAttribute("data-on"), todayFoot);
    await k.click();
    await advance(page, be, 4000);
    await k.click();
    await advance(page, be, 4000);
    assert.equal(await on(), "1", "the second tap restarted the timer");
    await advance(page, be, 2100);
    const got = await page.evaluate((sel) => {
      const f = document.querySelector(sel);
      return { on: f.querySelector(".stars-k").getAttribute("data-on"), said: f.querySelector(".star-say").hidden, kicker: getComputedStyle(f.querySelector("b.nug-k")).display !== "none" };
    }, todayFoot);
    assert.deepEqual(got, { on: null, said: true, kicker: true });
    // Nothing is left to fire: a long wait changes nothing, and the next tap starts at the first star.
    await advance(page, be, 30000);
    assert.equal(await on(), null);
    await k.click();
    assert.equal(await on(), "0");
  },
});

cases.push({
  name: "C1: only the history line's stars are a key; the Extra's and All square's are not",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { money: false, seed: seed(), tab: "days" });
    await waitRows(page);
    const got = await page.evaluate(async () => {
      const { starsEl } = await import("/js/views/extra.js");
      const s = starsEl();
      return { tag: s.tagName, buttons: s.querySelectorAll("button").length, outside: [...document.querySelectorAll(".stars-k")].filter((k) => !k.closest(".nug.is-fill")).length };
    });
    assert.deepEqual(got, { tag: "SPAN", buttons: 0, outside: 0 });
  },
});

// ---------- C2, B3 and the lines ----------

cases.push({
  name: "C2: the river's line has a rule under it, drawn from the right when the stop opens; another stop's line has none",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { money: false, seed: seed(), tab: "days" });
    await waitRows(page);
    await opened(page, LUNCH);
    await page.waitForTimeout(260); // the peak picture only: nothing is asserted until the rule has ended
    await shot(page, "c2-peak", { el: sp(LUNCH), settle: false });
    await ended(page, sp(LUNCH) + ' .nug[data-nug="river"]', "the river's rule");
    const river = await page.evaluate((s) => {
      const n = document.querySelector(s + ' .nug[data-nug="river"]');
      const a = getComputedStyle(n, "::after");
      return { content: a.content, origin: a.transformOrigin, transform: a.transform, w: n.getBoundingClientRect().width };
    }, sp(LUNCH));
    assert.equal(river.content, '""');
    assert.ok(Math.abs(parseFloat(river.origin) - river.w) < 1, "origin at the right edge: " + river.origin + " of " + river.w);
    assert.ok(river.transform === "none" || river.transform === "matrix(1, 0, 0, 1, 0, 0)", "fully drawn: " + river.transform);
    await shot(page, "c2-rest", { el: sp(LUNCH) });
    await opened(page, MORNING);
    const other = await page.evaluate((s) => {
      const n = document.querySelector(s + " .nug");
      return { id: n && n.dataset.nug, after: n && getComputedStyle(n, "::after").content };
    }, sp(MORNING));
    assert.deepEqual(other, { id: "lions", after: "none" });
  },
});

cases.push({
  name: "B3: on the last day the – 30 – mark closes the last page from its last stop's time, in the filler's place, and nowhere else",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    const be = await open(page, { money: false, seed: seed(), tab: "days", nowMs: ct("2037-12-20T14:59:00") });
    await waitRows(page);
    const look = () => page.evaluate((sel) => {
      const pg = document.querySelector(sel);
      const end = pg.querySelector(":scope > .d-card > .d-foot > .nug.is-end");
      const fill = pg.querySelector(":scope > .d-card > .d-foot > .nug.is-fill:not(.is-end)");
      return {
        on: pg.classList.contains("is-end"),
        mark: end && getComputedStyle(end).display !== "none" ? end.textContent : null,
        fill: !!fill && getComputedStyle(fill).display !== "none",
        others: [...document.querySelectorAll("#rail .pg.is-end, #rail .nug.is-end")].filter((n) => !n.closest(sel) && n !== pg).length,
      };
    }, pgLast);
    assert.deepEqual(await look(), { on: false, mark: null, fill: true, others: 0 });
    await advance(page, be, 61000);
    await until(async () => (await look()).on, "the mark comes at the last stop's time");
    assert.deepEqual(await look(), { on: true, mark: "– 30 –Reporters ended their copy with 30. Nobody is sure why.", fill: false, others: 0 });
    await page.locator(pgLast + " .d-card > .d-foot > .nug.is-end").scrollIntoViewIfNeeded();
    await page.waitForTimeout(120); // the peak picture only: nothing is asserted after it
    await shot(page, "b3-peak", { el: pgLast + " .d-card > .d-foot > .nug.is-end", settle: false });
    await shot(page, "b3-rest", { el: pgLast + " .d-card > .d-foot > .nug.is-end" });
  },
});

cases.push({
  name: "B3: an earlier day of the trip has no end mark, even late at night",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { money: false, seed: seed(), tab: "days", nowMs: ct("2037-12-19T23:30:00") });
    await waitRows(page);
    assert.equal(await page.evaluate(() => document.querySelectorAll("#rail .pg.is-end").length), 0);
  },
});

cases.push({
  name: "the lines: a stop with Navy Pier in its name shows the pier's line, one per stop",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { money: false, seed: seed(), tab: "days" });
    await waitRows(page);
    await opened(page, DINNER);
    const got = await page.evaluate((s) => [...document.querySelectorAll(s + " .nug")].map((n) => n.dataset.nug + ": " + n.textContent), sp(DINNER));
    assert.deepEqual(got, ["navypier: Navy Pier opened in 1916 as Municipal Pier. Its wheel is nearly 200 feet; the first one, in 1893, was 264."]);
  },
});

// ---------- all five ----------

cases.push({
  name: "Reduce Motion: each effect is at its end state at once, nothing lasts longer than 150 ms, no transitions on the lamp, the bulbs or the stars",
  viewport: { width: 390, height: 844 },
  async run({ page, context }) {
    const sun = await readSunset(context);
    await photos(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const be = await open(page, { money: false, seed: seed(), tab: "days", nowMs: at12(sun - 1) });
    await waitRows(page);
    const long = () => page.evaluate(() => document.getAnimations().filter((a) => {
      const t = a.effect && a.effect.getComputedTiming();
      return a.playState === "running" && t && (!Number.isFinite(t.endTime) || t.endTime > 150);
    }).map((a) => a.animationName || a.transitionProperty));
    // B1
    await advance(page, be, 75000);
    await until(async () => (await cls(page)).includes("is-eve"), "the lamps come on");
    assert.ok(!(await cls(page)).includes("is-eve-on"));
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".eve-lamp")).opacity), "1");
    const durations = await page.evaluate(() => [
      getComputedStyle(document.querySelector(".eve-lamp")).transitionDuration,
      getComputedStyle(document.querySelector("#pager .sq span"), "::before").transitionDuration,
      getComputedStyle(document.querySelector(".stars-k .st")).transitionDuration,
    ]);
    assert.deepEqual(durations, ["0s", "0s", "0s"]);
    await shot(page, "reduce-evening", { top: true });
    // A1: the print at once.
    await opened(page, SKY);
    await until(() => page.evaluate((s) => !!document.querySelector(s + " .ht-w[data-ld]"), sp(SKY)), "the picture has loaded");
    await closed(page, SKY);
    await opened(page, SKY);
    assert.deepEqual(await long(), []);
    assert.equal(await page.evaluate((s) => getComputedStyle(document.querySelector(s + " .ht img")).filter, sp(SKY)), "grayscale(1) contrast(0.62) brightness(1.42) blur(0.3px)");
    await closed(page, SKY); // the stop's page covers the week
    // A2 (menu B): the tapped day's ring at once.
    await page.click('#pager .sq[data-i="4"]');
    await until(() => page.evaluate(() => getComputedStyle(document.querySelector('#pager .sq[data-i="4"]'), "::before").opacity === "1"), "the ring is on the tapped day");
    assert.deepEqual(await long(), []);
    await page.click('#pager .sq[data-i="2"]');
    await railOn(page, 3);
    // C1: the star and its story at once.
    const k = page.locator(todayFoot + " .stars-k");
    await k.scrollIntoViewIfNeeded();
    await k.click();
    assert.equal(await page.evaluate((sel) => document.querySelector(sel + " .star-say").textContent, todayFoot), STARS[0]);
    assert.deepEqual(await long(), []);
    // C2: the rule simply there.
    await opened(page, LUNCH);
    await until(() => page.evaluate((s) => !!document.querySelector(s + ' .nug[data-nug="river"]'), sp(LUNCH)), "the river's line");
    assert.equal(await page.evaluate((s) => getComputedStyle(document.querySelector(s + ' .nug[data-nug="river"]'), "::after").transform, sp(LUNCH)), "none", "the rule simply there");
    assert.deepEqual(await long(), []);
    // B3: the end mark's rules simply there.
    const p2 = await context.newPage();
    await p2.emulateMedia({ reducedMotion: "reduce" });
    await open(p2, { money: false, seed: seed(), tab: "days", nowMs: ct("2037-12-20T15:30:00") });
    await waitRows(p2);
    await until(() => p2.evaluate((sel) => document.querySelector(sel).classList.contains("is-end"), pgLast), "the end mark");
    const rules = await p2.evaluate((sel) => {
      const b = document.querySelector(sel + " .d-card > .d-foot > .nug.is-end b");
      return [getComputedStyle(b, "::before").transform, getComputedStyle(b, "::after").transform, b.getAnimations({ subtree: true }).length];
    }, pgLast);
    assert.deepEqual(rules, ["none", "none", 0]);
  },
});

cases.push({
  name: "silent: the lamps, a developing photo, the week's bulb and the stars never make a sound",
  viewport: { width: 390, height: 844 },
  async run({ page, context }) {
    const sun = await readSunset(context);
    await photos(page);
    await noSound(page);
    const be = await open(page, { money: false, seed: seed(), tab: "days", nowMs: at12(sun - 1) });
    await waitRows(page);
    await advance(page, be, 75000);
    await until(async () => (await cls(page)).includes("is-eve"), "the lamps come on");
    await opened(page, SKY);
    await closed(page, SKY); // the stop's page covers the week
    await page.click('#pager .sq[data-i="4"]');
    await page.click('#pager .sq[data-i="2"]');
    await railOn(page, 3);
    const k = page.locator(todayFoot + " .stars-k");
    await k.scrollIntoViewIfNeeded();
    for (let i = 0; i < 4; i++) await k.click();
    await advance(page, be, 7000);
    assert.equal(await page.evaluate(() => globalThis.__audioMade), 0);
  },
});

module.exports = cases;
