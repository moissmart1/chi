// Version 12, the layout fixes on look C1 with today's colours (the measured audit of 2026-12-22, items 1 to 9).
// Each case failed on version 11; version 13 (the newspaper) keeps what they check where it still applies. The trip is shaped like the real one (seven days from Dec 26, two people, one
// hotel, four to six stops a day, two picks per meal, a placemat with a stamp a day) and is made up throughout:
// names, places, times and the booking number.

const assert = require("node:assert/strict");
const { makeBackend, open, until, ended, railOn } = require("./helpers.cjs");
const { png } = require("./pictures.cjs");

const ct = (iso) => Date.parse(iso + "-06:00"); // Chicago in winter
const PHOTO = "https://example.test/v12-photo.svg";
const PHOTO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300"><rect width="480" height="300" fill="#9cc4e8"/><rect x="60" y="120" width="80" height="180" fill="#3c4650"/><rect x="220" y="60" width="90" height="240" fill="#3c4650"/></svg>';
const D = ["2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"];
// [day's description, [[time, title, detail, kind]]]; kind: bk a booking, tk tickets for both, ph a photo.
const T = {
  "2026-12-26": ["Arrive and settle in", [["08:00", "Leave home"], ["10:40", "Travel day", "Seats together", "bk"], ["13:20", "Train to the hotel"], ["14:00", "A late lunch"], ["15:30", "Check in", "", "bk"], ["19:00", "A walk round the block"]]],
  "2026-12-27": ["A slow first morning", [["11:00", "Bakery near the hotel"], ["14:00", "A long walk"], ["17:00", "Drinks somewhere high"], ["18:00", "Dinner nearby"], ["19:30", "An evening stroll"]]],
  // The day the cases look at: a next stop at 10:00, 14:00 and 19:30 for 09:20, 13:10 and 18:40; tickets at 16:30 and 19:30.
  "2026-12-28": ["A garden walk and two shows", [["10:00", "Coffee at the reading room", "Upstairs, the quiet corner"], ["12:00", "Lunch at the corner counter", "Order at the till"], ["14:00", "Sculpture garden", "Free. The glass room is warm.", "ph"], ["16:30", "Lantern show", "Entry 16:30 to 17:00", "tk"], ["19:30", "Late show at the small theatre", "Doors 19:00", "tk"], ["22:00", "Night cap near the hotel"]]],
  "2026-12-29": ["Old streets and a boat", [["10:00", "Walking tour", "Meet by the fountain", "tk"], ["12:00", "Soup and bread"], ["16:00", "Harbour boat", "Wear a warm coat", "bk"], ["21:00", "Music in a cellar"]]],
  "2026-12-30": ["Museums, shopping after", [["10:00", "Map museum", "", "tk"], ["12:00", "Noodles"], ["14:00", "Shops"], ["17:00", "Hot chocolate"]]],
  "2026-12-31": ["The last night of the year", [["11:00", "Market"], ["13:00", "Lunch"], ["19:00", "Dinner, long and slow", "", "bk"], ["23:15", "Walk to the square"]]],
  // No description: the city stays the day's headline.
  "2027-01-01": ["", [["11:00", "Check out"], ["13:00", "Pick up the bags"], ["14:30", "Leave for home"], ["16:45", "Travel day", "", "bk"]]],
};
const sid = (date, i) => "v12st" + date.slice(5).replace("-", "") + String(i).padStart(4, "0");
const ID = { coffee: sid(D[2], 0), garden: sid(D[2], 2), lantern: sid(D[2], 3), show: sid(D[2], 4), boat: sid(D[3], 2) };
const REF = "TEST0412";

let tk = 0;
// desk: the Photo Desk made and on (one made-up frame), so its Photos key stands in Settings' place.
async function trip(nowMs, { desk = false } = {}) {
  const stops = [];
  for (const d of D) T[d][1].forEach(([time, title, detail, k], i) => stops.push({ id: sid(d, i), date: d, time, title, ...(detail ? { detail } : {}), place: title, gettingThere: "Two stops on the train, then 8 min on foot.", travelMin: 25, ...(k === "ph" || k === "tk" ? { photo: PHOTO } : {}), ...(k === "tk" ? { fixed: true, note: "Show the code at the side gate." } : {}), _k: k }));
  const P = [["Bagel Works", "Corner Griddle"], ["Soup Kitchen", "Noodle Bar"], ["Lantern Dumplings", "Harbour Grill"]];
  const meals = [];
  for (const d of D) ["breakfast", "lunch", "dinner"].forEach((meal, i) => [0, 1].forEach((r) => meals.push({ date: d, meal, rank: String(r + 1), status: "", time: "", name: P[i][r], name_jp: "", order: "The house special", walk: 6 + i + " min from the hotel", note: "Open 08:00 to 22:00", score: "Google 4.6", maps_q: "", img: "", credit: "", why: "Quick, warm and close to the next stop." })));
  const seed = {
    seedRows: {
      Trip: [["name", "Chicago 2026"], ["start", D[0]], ["end", D[6]], ["home", "CAD"], ["currency", "USD"], ["tz", "America/Chicago"]].map(([key, value]) => ({ key, value })),
      People: [{ name: "Mika", initials: "MI", order: 1, etransfer: "", simplify: true, email: "", photo: "" }, { name: "Aron", initials: "AR", order: 2, etransfer: "", simplify: true, email: "", photo: "" }],
      Days: D.map((date) => ({ date, city: "Chicago", title: T[date][0] })),
    },
    stops: stops.map(({ _k, ...x }) => x),
    stays: [{ id: "v12stay00001", name: "The Example Hotel", addressEn: "100 Example St, Chicago, IL 60600", firstNight: D[0], lastNight: D[5], place: "Example Hotel" }],
    meals,
  };
  if (desk) seed.photoDesk = { frames: [[1, D[2], "", "A made-up frame"]], off: false };
  const b = makeBackend(seed, { now: nowMs - 300000 });
  const as = (action, args) => b.fake({ key: "test-key", actor: "Mika", action, args });
  for (const x of stops) {
    if (x._k === "tk") for (const who of ["Mika", "Aron"]) assert.ok((await as("addTicket", { ticket: { id: "tkv12" + String(++tk).padStart(7, "0"), stop: x.id, who, seat: "", page: 1, mime: "image/png", w: 300, h: 300, data: png(300, 300, tk) } })).ok);
    if (x._k === "bk") assert.ok((await as("updateStop", { id: x.id, patch: { tkRef: REF, tkName: "MIKA", tkPeople: "2" } })).ok);
  }
  // A stamp a day: the Placemat key shows in the head.
  D.forEach((date, i) => b.fake.tables.StampDefs.push({ id: "s0" + (i + 1), date, name_ja: "", name_en: "Spot " + (i + 1), place: "Place " + (i + 1), motif: "star", ink: "shu", shape: "round" }));
  b.now = nowMs;
  return b;
}

async function ready(page, iso, more = {}) {
  await page.context().route(PHOTO, (route) => route.fulfill({ status: 200, contentType: "image/svg+xml", body: PHOTO_SVG }));
  const nowMs = ct(iso);
  const backend = await trip(nowMs, more);
  await open(page, { backend, nowMs, tab: "days", own: "Mika", money: false, storage: { "chi.where": "off" } });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .r[data-id]").length > 0), "the stops draw", 15000);
  await ended(page, "#vDays", "Days");
  return backend;
}
const pgOf = (id) => '#rail .pg:has(.r[data-id="' + id + '"])';

// Every word in `where` against what it is printed on, opacity counted (an element's own and its ancestors'),
// and the ratios under `min`. Pictures, codes and drawn marks are left out.
const lowWords = (page, where, min) => page.evaluate(([where, min]) => {
  const rgb = (c) => { const m = /rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)/.exec(c); return m ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] } : null; };
  const lum = ({ r, g, b }) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const ground = (n) => {
    const layers = [];
    for (let e = n; e; e = e.parentElement) {
      const c = rgb(getComputedStyle(e).backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
    }
    return layers.reduceRight((acc, c) => over(c, acc), { r: 255, g: 255, b: 255, a: 1 });
  };
  const fade = (n) => { let o = 1; for (let e = n; e; e = e.parentElement) o *= +getComputedStyle(e).opacity; return o; };
  const out = [];
  const roots = document.querySelectorAll(where);
  if (!roots.length) return ["nothing at " + where];
  for (const root of roots) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      const n = t.parentElement;
      if (!t.textContent.trim() || !n || n.closest(".tkp, .stub-code, svg, .ht, .vh, .tk-vd, .tk-date")) continue;
      const r = n.getBoundingClientRect();
      const cs = getComputedStyle(n);
      if (!r.width || !r.height || cs.visibility === "hidden") continue;
      let fg = rgb(cs.color);
      if (!fg) continue;
      const bg = ground(n);
      fg = over({ ...fg, a: fg.a * fade(n) }, bg);
      const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
      const ratio = (a + 0.05) / (b + 0.05);
      if (ratio < min) out.push((n.className || n.tagName) + ' "' + t.textContent.trim().slice(0, 28) + '" ' + ratio.toFixed(2) + ":1");
    }
  }
  return out;
}, [where, min]);

// Where "Next" is printed and can be seen: each word's own element, inside which stop (or the slot, or a ticket).
const nextMarks = (page) => page.evaluate(() => {
  const seen = (n) => {
    if (!n.getClientRects().length) return false;
    const r = n.getBoundingClientRect();
    const cs = getComputedStyle(n);
    return r.width > 2 && r.height > 2 && cs.visibility !== "hidden" && cs.clipPath !== "inset(50%)" && +cs.opacity > 0 && !n.closest("[hidden]");
  };
  return [...document.querySelectorAll("#rail .pg *, #nextTicket *")]
    .filter((n) => [...n.childNodes].some((c) => c.nodeType === 3 && /^next$/i.test(c.textContent.trim())) && seen(n))
    .map((n) => (n.closest("#nextTicket") ? "slot:" + document.querySelector("#nextTicket .ntk-tt").textContent : n.closest(".r[data-id]") ? n.closest(".r[data-id]").dataset.id : "other:" + n.className));
});

const cases = [];

cases.push({
  // Version 13: Days has no Settings seal; its head is the date and clock, the name, and the Placemat key.
  // The Photo Desk on: Photos stands in Settings' place, so Tickets has its seal (the one way into Settings then).
  name: "the name never meets the clock or the Placemat key at 390, 375, 360, 345 and 320, and the Tickets date never runs under Settings",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00", { desk: true });
    const photosKey = () => page.evaluate(() => { const b = document.getElementById("photosBtn"); return !b.hidden && b.getClientRects().length > 0; });
    await until(photosKey, "the Photos key stands in Settings' place", 10000);
    const trouble = [];
    for (const [width, height] of [[390, 844], [375, 667], [360, 640], [345, 640], [320, 568]]) {
      await page.setViewportSize({ width, height });
      await page.click('#nav [data-tab="days"]');
      await until(() => page.evaluate(() => document.getElementById("vDays").classList.contains("is-active")), "Days shows");
      const g = await page.evaluate(() => {
        const box = (n) => { const r = n.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
        const stamp = document.getElementById("stampBtn");
        return { shown: !stamp.hidden && stamp.getClientRects().length > 0, stamp: box(stamp), plate: box(document.querySelector("#vDays .plate")), clock: box(document.querySelector("#vDays .fol")), seal: !!document.querySelector("#vDays .set-seal") };
      });
      if (!g.shown) trouble.push(width + ": no Placemat key");
      if (g.seal) trouble.push(width + ": a Settings seal on Days");
      if (g.plate.r > g.stamp.l) trouble.push(width + ": the name runs into the Placemat key by " + (g.plate.r - g.stamp.l).toFixed(1) + " px");
      if (g.clock.r > g.plate.l) trouble.push(width + ": the clock runs into the name by " + (g.clock.r - g.plate.l).toFixed(1) + " px");
      await page.click('#nav [data-tab="tickets"]');
      await until(() => page.evaluate(() => document.getElementById("vTickets").classList.contains("is-active") && !!document.querySelector("#pcTitle i")), "Tickets shows");
      await ended(page, "#vTickets", "Tickets");
      await until(() => page.evaluate(() => [...document.querySelectorAll("#vTickets .set-seal")].some((n) => n.getClientRects().length)), width + ": Tickets' seal shows (Photos in Settings' place: " + "see the bar)", 10000).catch(async (e) => { throw new Error(e.message + "; Photos key shown: " + (await photosKey())); });
      const t = await page.evaluate(() => {
        const s = [...document.querySelectorAll("#vTickets .set-seal")].find((n) => n.getClientRects().length).getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(document.querySelector("#pcTitle i"));
        return [...range.getClientRects()].filter((r) => r.width > 0).map((r) => r.right > s.left && r.left < s.right && r.bottom > s.top && r.top < s.bottom ? Math.round(r.right - s.left) : 0);
      });
      if (t.some((x) => x > 0)) trouble.push(width + ": the Tickets date runs under Settings by " + Math.max(...t) + " px");
    }
    assert.deepEqual(trouble, []);
  },
});

cases.push({
  name: "a ticket held up: its top line, Close and the screen-stays-on line read at 4.5:1 on the dark backdrop",
  async run({ page }) {
    // The phone grants the screen lock (as driver.e2e.cjs), so "Screen stays on while the stub is up" is printed.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: (type) => Promise.resolve({ type, release: () => Promise.resolve(), addEventListener() {} }) } });
    });
    await ready(page, "2026-12-28T13:10:00");
    // Version 13: your next ticket is a block in the day's page (.tk-nt), not a slot above the bar.
    await page.click(pgOf(ID.coffee) + " .tk-nt");
    await until(() => page.evaluate(() => !!document.querySelector("#tix .tstub")), "the ticket is held up");
    await ended(page, "#tix", "the ticket");
    await until(() => page.evaluate(() => { const x = document.querySelector("#tix .oa-x"); return !!x && !x.hidden && x.getClientRects().length > 0; }), "the screen-stays-on line shows");
    assert.deepEqual(await lowWords(page, "#tix .oa-top, #tix .oa-x", 4.5), []);
  },
});

cases.push({
  name: "a day with a past and a next meal (13:10): every word in the meal rows reads at 4.5:1, the faded ones too",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    // Version 13: the meals are rows among the stops (button.r-ml), not a strip of three boxes.
    const done = await page.evaluate((s) => [...document.querySelectorAll(s + " .r-ml")].map((n) => n.dataset.meal + (n.classList.contains("is-done") ? ":done" : "")), pgOf(ID.coffee));
    assert.deepEqual(done, ["breakfast:done", "lunch", "dinner"]);
    assert.deepEqual(await lowWords(page, pgOf(ID.coffee) + " .r-ml", 4.5), []);
  },
});

for (const [hm, id, slot] of [["09:20", ID.coffee, false], ["13:10", ID.garden, false], ["18:40", ID.show, true]]) {
  cases.push({
    name: "at " + hm + " Next is printed on one stop, the day's next stop; Tickets calls nothing else Next, and the Tickets heading says Next ticket",
    async run({ page }) {
      await ready(page, "2026-12-28T" + hm + ":00");
      const isNext = await page.evaluate((id) => !!document.querySelector('#rail .r.is-next[data-id="' + id + '"]'), id);
      assert.ok(isNext, "the stop Days marks next");
      const title = await page.evaluate((id) => document.querySelector('.r[data-id="' + id + '"] .r-n').lastChild.textContent, id);
      // Version 13: no slot above the bar; Next is printed on the next stop alone (the ticket block in the page
      // says "Your next ticket", and is left out when the next stop holds that ticket).
      assert.deepEqual(await nextMarks(page), [id]);
      await page.click('#nav [data-tab="tickets"]');
      await until(() => page.evaluate(() => document.getElementById("vTickets").classList.contains("is-active") && !!document.querySelector("#pcWin")), "Tickets shows");
      // Every word "Next" that can be seen on Tickets: only the tag on the next stop's ticket. The section heading
      // over the window says "Next ticket" (version 11 printed "Next" there over a ticket that was not the next stop).
      const tix = await page.evaluate(() => [...document.querySelectorAll("#vTickets *")]
        .filter((n) => [...n.childNodes].some((c) => c.nodeType === 3 && /^next$/i.test(c.textContent.trim())) && n.getClientRects().length && !n.closest("[hidden]"))
        .map((n) => (n.classList.contains("pc-tag") ? "tag:" + n.closest(".pc-tk, .pc-win, button, li, div").querySelector(".pc-title").textContent : "other:" + (n.className || n.tagName) + " in " + n.parentElement.parentElement.className)));
      assert.deepEqual(tix, slot ? ["tag:" + title] : []);
      assert.equal(await page.evaluate(() => document.querySelector("#vTickets .pc-case > .pc-foil i").textContent), "Next ticket");
    },
  });
}

for (const [width, height] of [[390, 844], [320, 568]]) {
  cases.push({
    name: "a stop's page prints its booking's whole number, not cut short (" + width + " px)",
    viewport: { width, height },
    async run({ page }) {
      await ready(page, "2026-12-28T13:10:00");
      await page.click("#pager .sq:nth-child(4)");
      await railOn(page, 4);
      const row = '.r[data-id="' + ID.boat + '"]';
      await page.locator(row + " .r-n").scrollIntoViewIfNeeded();
      await page.click(row + " .r-n");
      // Version 13: the stop opens as a page of its own.
      await until(() => page.evaluate(() => { const p = document.getElementById("stopPage"); return !!p && !p.hidden && !!p.querySelector(".r-bk-m b"); }), "the stop's page opens");
      const b = await page.evaluate(() => { const n = document.querySelector("#stopPage .r-bk-m b"); return { text: n.textContent, cut: n.scrollWidth > n.clientWidth + 0.5, w: n.clientWidth }; });
      assert.deepEqual({ text: b.text, cut: b.cut }, { text: REF, cut: false }, "shown " + b.w + " px wide");
    },
  });
}

cases.push({
  // Version 14: the body's one left edge is the card's: the kicker, the title, every row's time (the next stop's
  // too), the Tonight box and Add stand the same distance inside the card, and the Tonight box as far inside its
  // other edge. The week stays on the gutter the date and clock start on, above the card.
  name: "one left edge on Days: the week on the date's gutter; the kicker, the title, each row's time (the next stop's too), the Tonight box and Add the same distance inside the card",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    const g = await page.evaluate((pg) => {
      const p = document.querySelector(pg);
      const left = (n) => (n ? Math.round(n.getBoundingClientRect().left * 2) / 2 : null);
      return {
        // The week's first day starts on the gutter: its box reaches past it, room for the lit day's light.
        week: (() => { const n = document.getElementById("pager"); return left(n) + parseFloat(getComputedStyle(n).paddingLeft); })(),
        kicker: left(p.querySelector(".tk-kick")),
        title: left(p.querySelector(".tk-route")),
        meal: left(p.querySelector(".r-ml .r-t")),
        next: left(p.querySelector(".r.is-next .r-t")),
        stop: left(p.querySelector(".r:not(.is-next) .r-t")),
        tonight: left(p.querySelector(".tk-stay")),
        add: left(p.querySelector(".tk-add")),
      };
    }, pgOf(ID.coffee));
    const gutter = await page.evaluate(() => Math.round(document.querySelector("#vDays .fol").getBoundingClientRect().left * 2) / 2);
    const card = await page.evaluate((pg) => {
      const r = (sel) => document.querySelector(sel).getBoundingClientRect();
      const c = r(pg + " .d-card");
      const t = r(pg + " .tk-stay");
      return { left: t.left - c.left, right: c.right - t.right };
    }, pgOf(ID.coffee));
    const { week, ...body } = g;
    assert.equal(week, gutter, "the week is on the date's gutter");
    assert.deepEqual(body, Object.fromEntries(Object.keys(body).map((k) => [k, g.tonight])), "one edge inside the card");
    assert.ok(card.left > 0 && Math.abs(card.left - card.right) <= 0.5, "the Tonight box is as far inside the card on both sides " + JSON.stringify(card));
    // And one right edge: the Tonight box ends where the day's rules end (the iPhone check of version 12 found it 24 px short).
    const right = await page.evaluate((pg) => {
      const p = document.querySelector(pg);
      const r = (n) => Math.round(n.getBoundingClientRect().right * 2) / 2;
      return { tonight: r(p.querySelector(".tk-stay")), rows: r(p.querySelector(".rows")), facts: r(p.querySelector(".tk-facts")) };
    }, pgOf(ID.coffee));
    assert.deepEqual([right.tonight, right.rows], [right.facts, right.facts], JSON.stringify(right));
    // In the Tonight box, "Tonight" stands over the stay's words, both on the box's inner left edge. Version 14's
    // box is a plain block (css/look-sunday.css .tk-stay), so there are no grid columns to count: an unused
    // template from css/days.css still computes on it.
    const box = await page.evaluate((pg) => {
      const b = document.querySelector(pg + " .tk-stay");
      const r = (n) => n.getBoundingClientRect();
      const l = r(b.querySelector(".tk-stay-l"));
      const w = r(b.querySelector(".tk-stay-w"));
      return { above: l.bottom <= w.top + 0.5, sameLeft: Math.abs(l.left - w.left) < 0.5, display: getComputedStyle(b).display };
    }, pgOf(ID.coffee));
    assert.deepEqual(box, { above: true, sameLeft: true, display: "block" });
  },
});

cases.push({
  // Version 13: the title is the Sheet's area (city); the dateline and the day's description are the sentence under it.
  name: "the day's head: no 1-Day Ticket and no ticket-number foot; the area is the title, the description follows the dateline, and a day without one still reads",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    const head = (pg) => page.evaluate((pg) => {
      const p = document.querySelector(pg);
      const shown = (n) => !!n && n.getClientRects().length > 0 && getComputedStyle(n).visibility !== "hidden";
      return {
        gone: p.querySelectorAll(".tk-kind, .tk-foot").length,
        title: shown(p.querySelector(".tk-route")) ? p.querySelector(".tk-route").textContent : null,
        deck: shown(p.querySelector(".tk-title")) ? p.querySelector(".tk-title").textContent : "",
      };
    }, pg);
    const day = await head(pgOf(ID.coffee));
    assert.equal(day.gone, 0, "1-Day Ticket and the foot are gone");
    assert.equal(day.title, "Chicago");
    assert.match(day.deck, /^Chicago, Dec\. 28 A garden walk and two shows\./);
    await page.click("#pager .sq:nth-child(7)");
    await railOn(page, 7);
    const last = await head(pgOf(sid(D[6], 0)));
    assert.equal(last.title, "Chicago", "no description: the city stays");
    assert.match(last.deck, /^Chicago, Jan\. 1\b/);
    assert.equal(/undefined|null/.test(last.deck), false, last.deck);
  },
});

cases.push({
  // Version 13: on the next stop's own line, over its name, after the red Next.
  name: "leave by: the label's size, on the line over the next stop's name",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    const g = await page.evaluate((id) => {
      const r = document.querySelector('.r.is-next[data-id="' + id + '"]');
      const lv = r.querySelector(".r-lv");
      return { size: parseFloat(getComputedStyle(lv).fontSize), words: lv.textContent, above: lv.getBoundingClientRect().bottom <= r.querySelector(".r-n").getBoundingClientRect().top + 1 };
    }, ID.garden);
    assert.equal(g.size, 11.5, "version 16: the strip is set in the label's size, white capitals on the day's ink");
    assert.match(g.words, /^Leave by \d\d:\d\d$/);
    assert.ok(g.above, "over the name");
  },
});

cases.push({
  name: "All days: the days already used and the search hint read at 4.5:1",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    await page.evaluate(() => document.getElementById("allDaysKey").click());
    await until(() => page.evaluate(() => !!document.querySelector(".sheet.is-open .ad-row.is-used")), "All days opens");
    await ended(page, ".sheet.is-open", "All days");
    assert.deepEqual(await lowWords(page, ".sheet.is-open .ad-row.is-used", 4.5), []);
    const hint = await page.evaluate(() => {
      const i = document.querySelector(".sheet.is-open .ad-find input");
      const rgb = (c) => /rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)/.exec(c).slice(1).map((v, k) => (v === undefined ? (k === 3 ? 1 : 0) : +v));
      let bg = null;
      for (let e = i; e && !bg; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c[3] > 0) bg = c; }
      const cs = getComputedStyle(i, "::placeholder");
      const fg = rgb(cs.color);
      const a = fg[3] * +cs.opacity;
      const mix = fg.slice(0, 3).map((v, k) => v * a + bg[k] * (1 - a));
      const lum = (c) => c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, k) => s + v * [0.2126, 0.7152, 0.0722][k], 0);
      const [x, y] = [lum(mix), lum(bg.slice(0, 3))].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    });
    assert.ok(hint >= 4.5, "the search hint is " + hint.toFixed(2) + ":1");
  },
});

module.exports = cases;
