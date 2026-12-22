// Version 13, the newspaper (the owner's pick C1 in black and red, 2026-12-22): Days as a page. Each case fails on
// version 12 for the reason it names. The trip is made up throughout: people, times, stops and codes; the stops
// are public places only so that a history line has something to match.

const assert = require("node:assert/strict");
const { until } = require("./helpers.cjs");
const { D, NEXT, ready } = require("./v13trip.cjs");

// What a reader sees on today's page without scrolling: each part's box against the view's.
const atOpen = (page) => page.evaluate((id) => {
  const v = document.getElementById("vDays").getBoundingClientRect();
  const nav = document.getElementById("nav").getBoundingClientRect();
  const bottom = Math.min(v.bottom, nav.top);
  const seen = (n) => { if (!n) return false; const r = n.getBoundingClientRect(); return r.height > 0 && r.top >= v.top - 1 && r.bottom <= bottom + 1; };
  const r = document.querySelector('#rail .r[data-id="' + id + '"]');
  return {
    date: seen(document.querySelector("#vDays .fol-d")) && document.querySelector("#vDays .fol-d").textContent,
    time: seen(document.querySelector("#vDays .fol-t")) && document.querySelector("#vDays .fol-t").textContent,
    next: !!r && r.classList.contains("is-next"),
    open: !!r && r.classList.contains("is-open"),
    lead: seen(r && r.querySelector(".r-nx")) && r.querySelector(".r-nx").textContent,
    name: seen(r && r.querySelector(".r-n")),
    nug: seen(r && r.querySelector(".nug")) && r.querySelector(".nug").textContent,
    keys: r ? [...r.querySelectorAll(".r-keys .r-k")].map((k) => (seen(k) ? k.textContent : "hidden:" + k.textContent)) : [],
  };
}, NEXT);

// Every visible "Next" on Days (its own text node, seen on screen).
const nextWords = (page) => page.evaluate(() => [...document.querySelectorAll("#vDays *, #nextTicket *")]
  .filter((n) => [...n.childNodes].some((c) => c.nodeType === 3 && /^next$/i.test(c.textContent.trim())))
  .filter((n) => { const r = n.getBoundingClientRect(); const cs = getComputedStyle(n); return r.width > 2 && r.height > 2 && cs.visibility !== "hidden" && +cs.opacity > 0 && cs.clipPath !== "inset(50%)" && !n.closest("[hidden]"); })
  .map((n) => (n.closest(".r[data-id]") ? n.closest(".r[data-id]").dataset.id : "other:" + n.className)));

const cases = [];

cases.push({
  name: "opened at 13:10 on a trip day: the date and the time, the next stop with Next and its leave-by time, its history line and its two keys, all on screen without scrolling",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    const g = await atOpen(page);
    // Version 12: the next stop opened itself and its leave-by line and keys fell below the fold.
    assert.equal(g.date, "Mon Dec 28");
    assert.equal(g.time, "13:10");
    assert.ok(g.next, "the next stop is marked");
    assert.equal(g.open, false, "the next stop does not open by itself");
    // The " · " after Next is the look's (css/look-sunday.css .r-lv::before), not a word.
    assert.equal(g.lead, "NextLeave by 13:35in 25 min");
    assert.ok(g.name, "its name is on screen");
    assert.match(g.nug || "", /Picasso/, "its history line is on screen");
    assert.deepEqual(g.keys, ["Directions", "Open the stop"]);
  },
});

cases.push({
  name: "Next is printed once on Days: on the next stop, not on a tag, a slot above the bar or a meal",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    // Version 12 printed a Next tag on the stop and a Next in the slot above the bar.
    assert.deepEqual(await nextWords(page), [NEXT]);
    assert.equal(await page.evaluate(() => !!document.querySelector("#nextTicket:not([hidden])")), false, "no slot above the bar");
  },
});

cases.push({
  name: "meals stand among the stops in time order, each a row that opens its picks",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    const rows = await page.evaluate((date) => [...document.querySelectorAll('#rail .pg[data-date="' + date + '"] .tk > .rows > *')].map((n) => n.dataset.meal || n.querySelector(".r-t").textContent), D[2]);
    // Version 12 had a strip of three boxes over the stops.
    assert.deepEqual(rows, ["breakfast", "09:30", "11:00", "lunch", "14:00", "16:00", "dinner", "19:00"]);
    await page.click('#rail .pg[data-date="' + D[2] + '"] button.r-ml[data-meal="lunch"]');
    await until(() => page.evaluate(() => [...document.querySelectorAll(".sheet.is-open, [role=dialog]")].some((n) => /Test Soup/.test(n.textContent))), "the lunch picks open");
  },
});

// The lit day's light (its bulb and the glow round it) against the week's scroll box, which clips what passes it.
const glowCut = (page) => page.evaluate(() => {
  const pager = document.getElementById("pager").getBoundingClientRect();
  const span = document.querySelector("#pager .sq.is-cur span");
  const s = span.getBoundingClientRect();
  const glow = 3 + 10; // its ring and its blur (css/look-sunday.css .sq span::before)
  return { left: s.left - glow < pager.left - 0.5, right: s.right + glow > pager.right + 0.5, top: s.top - glow < pager.top - 0.5, bottom: s.bottom + glow > pager.bottom + 0.5 };
});

cases.push({
  // The iPhone check of version 12: the lit first day's light was cut by a hard edge (the week scrolls sideways).
  name: "the lit day's light is never cut by the week's line: the first day and the last, at 390 and 320",
  async run({ page: first, newPhone }) {
    const none = { left: false, right: false, top: false, bottom: false };
    for (const size of [{ width: 390, height: 844 }, { width: 320, height: 640 }]) {
      const page = size.width === 390 ? first : await newPhone();
      await ready(page, "2026-12-26T09:00:00", size);
      assert.deepEqual(await glowCut(page), none, size.width + ": the first day");
      await page.click("#pager .sq:last-child");
      await until(() => page.evaluate(() => document.querySelector("#pager .sq:last-child").classList.contains("is-cur")), "the last day is lit");
      await page.evaluate(() => { const p = document.getElementById("pager"); p.scrollLeft = p.scrollWidth; });
      assert.deepEqual(await glowCut(page), none, size.width + ": the last day");
    }
  },
});

cases.push({
  name: "no word under 12 px, nothing wider than the phone and nothing in the head overlapping at 390, 375 and 320",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    const trouble = [];
    for (const [width, height] of [[390, 844], [375, 667], [320, 568]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(150);
      const g = await page.evaluate(() => {
        const v = document.getElementById("vDays");
        const pg = document.querySelector("#rail .pg:has(.tk.is-today)");
        const out = [];
        for (const root of [v.querySelector(".bar"), pg]) {
          const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          for (let t = walk.nextNode(); t; t = walk.nextNode()) {
            const n = t.parentElement;
            if (!t.textContent.trim() || n.closest(".bar-t, .vh, svg, [hidden]")) continue;
            const r = n.getBoundingClientRect();
            if (!r.width || !r.height) continue;
            const fs = parseFloat(getComputedStyle(n).fontSize);
            if (fs < 12) out.push("small " + fs + "px: " + t.textContent.trim().slice(0, 24));
            if (r.right > pg.getBoundingClientRect().right + 1 || r.left < pg.getBoundingClientRect().left - 1) out.push("past the edge: " + t.textContent.trim().slice(0, 24));
          }
        }
        if (v.scrollWidth > v.clientWidth + 1) out.push("Days scrolls sideways by " + (v.scrollWidth - v.clientWidth));
        const box = (s) => { const n = document.querySelector(s); if (!n || !n.getClientRects().length) return null; const r = n.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
        // The week's days: its scroll box less its padding (the room kept for the lit day's light).
        const inner = (s) => { const n = document.querySelector(s); const r = box(s); if (!r) return null; const c = getComputedStyle(n); return { l: r.l + parseFloat(c.paddingLeft), r: r.r - parseFloat(c.paddingRight), t: r.t + parseFloat(c.paddingTop), b: r.b - parseFloat(c.paddingBottom) }; };
        const hit = (a, b) => a && b && a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
        const parts = { clock: box("#vDays .fol"), plate: box("#vDays .plate"), placemat: box("#stampBtn"), week: inner("#pager"), all: box("#allDaysKey") };
        for (const [a, b] of [["clock", "plate"], ["plate", "placemat"], ["week", "all"]]) if (hit(parts[a], parts[b])) out.push(a + " meets " + b);
        if (!parts.placemat) out.push("no Placemat key");
        return out;
      });
      for (const x of g) trouble.push(width + ": " + x);
    }
    assert.deepEqual(trouble, []);
  },
});

cases.push({
  name: "the head stays on screen as the page scrolls, and Today's stamp open lights the Placemat key instead of a line on the day",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    await page.evaluate(() => { document.getElementById("vDays").scrollTop = 600; });
    await page.waitForTimeout(100);
    const g = await page.evaluate(() => {
      const v = document.getElementById("vDays").getBoundingClientRect();
      const bar = document.querySelector("#vDays > .bar").getBoundingClientRect();
      return { top: bar.top - v.top, lit: document.getElementById("stampBtn").classList.contains("is-lit"), line: !!document.querySelector("#rail .tk-stampline") };
    });
    assert.ok(g.top >= -1 && g.top < 60, "the head is at the top: " + g.top);
    assert.equal(g.line, false, "no stamp line on the day");
    assert.equal(g.lit, true, "the Placemat key is lit");
  },
});

module.exports = cases;
