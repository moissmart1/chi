// Version 12, the layout fixes on look C1 with today's colours (the measured audit of 2026-12-22, items 1 to 9).
// Each case failed on version 11. The trip is shaped like the real one (seven days from Dec 26, two people, one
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
async function trip(nowMs) {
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

async function ready(page, iso) {
  await page.context().route(PHOTO, (route) => route.fulfill({ status: 200, contentType: "image/svg+xml", body: PHOTO_SVG }));
  const nowMs = ct(iso);
  const backend = await trip(nowMs);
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

// Where "Next" is printed and can be seen: each tag's own text, inside which stop (or the slot, or a ticket).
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
  name: "the name never meets the Placemat key or Settings at 390, 375, 360, 345 and 320 (the key shown), and the Tickets date never runs under Settings",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    const trouble = [];
    for (const [width, height] of [[390, 844], [375, 667], [360, 640], [345, 640], [320, 568]]) {
      await page.setViewportSize({ width, height });
      await page.click('#nav [data-tab="days"]');
      await until(() => page.evaluate(() => document.getElementById("vDays").classList.contains("is-active")), "Days shows");
      const g = await page.evaluate(() => {
        const box = (n) => { const r = n.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
        const stamp = document.getElementById("stampBtn");
        return { shown: !stamp.hidden && stamp.getClientRects().length > 0, stamp: box(stamp), plate: box(document.querySelector("#vDays .plate")), seal: box(document.querySelector("#vDays .bar > .set-seal")) };
      });
      if (!g.shown) trouble.push(width + ": no Placemat key");
      if (g.plate.l < g.stamp.r) trouble.push(width + ": the name runs into the Placemat key by " + (g.stamp.r - g.plate.l).toFixed(1) + " px");
      if (g.plate.r > g.seal.l) trouble.push(width + ": the name runs under Settings by " + (g.plate.r - g.seal.l).toFixed(1) + " px");
      await page.click('#nav [data-tab="tickets"]');
      await until(() => page.evaluate(() => document.getElementById("vTickets").classList.contains("is-active") && !!document.querySelector("#pcTitle i")), "Tickets shows");
      await ended(page, "#vTickets", "Tickets");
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
  name: "a ticket held up: Close, Out of the case and Screen stays on read at 4.5:1 on the dark backdrop",
  async run({ page }) {
    // The phone grants the screen lock (as driver.e2e.cjs), so "Screen stays on while the stub is up" is printed.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: (type) => Promise.resolve({ type, release: () => Promise.resolve(), addEventListener() {} }) } });
    });
    await ready(page, "2026-12-28T13:10:00");
    await page.click("#ntBtn");
    await until(() => page.evaluate(() => !!document.querySelector("#tix .tstub")), "the ticket is held up");
    await ended(page, "#tix", "the ticket");
    await until(() => page.evaluate(() => { const x = document.querySelector("#tix .oa-x"); return !!x && !x.hidden && x.getClientRects().length > 0; }), "the screen-stays-on line shows");
    assert.deepEqual(await lowWords(page, "#tix .oa-top, #tix .oa-x", 4.5), []);
  },
});

cases.push({
  name: "a day with a past and a next meal (13:10): every word in the meal line reads at 4.5:1, the faded ones too",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    const cls = await page.evaluate((s) => [...document.querySelectorAll(s + " .ms-c")].map((n) => n.className), pgOf(ID.coffee));
    assert.deepEqual(cls, ["ms-c is-past", "ms-c is-next", "ms-c"]);
    assert.deepEqual(await lowWords(page, pgOf(ID.coffee) + " .ms", 4.5), []);
  },
});

for (const [hm, id, slot] of [["09:20", ID.coffee, false], ["13:10", ID.garden, false], ["18:40", ID.show, true]]) {
  cases.push({
    name: "at " + hm + " Next is printed on one stop, the day's next stop; the slot and Tickets call nothing else Next, and the Tickets heading says Next ticket",
    async run({ page }) {
      await ready(page, "2026-12-28T" + hm + ":00");
      const isNext = await page.evaluate((id) => !!document.querySelector('#rail .r.is-next[data-id="' + id + '"]'), id);
      assert.ok(isNext, "the stop Days marks next");
      const title = await page.evaluate((id) => document.querySelector('.r[data-id="' + id + '"] .r-n').lastChild.textContent, id);
      // The slot is drawn (it carries the 16:30 ticket at 09:20 and 13:10) and has finished moving in.
      await until(() => page.evaluate(() => { const n = document.getElementById("nextTicket"); return !!n && !n.hidden && n.getClientRects().length > 0; }), "the slot shows");
      await ended(page, "#nextTicket", "the slot");
      const marks = await nextMarks(page);
      // The stop's own tag, once; the slot's only when its ticket is that stop's.
      assert.deepEqual(marks, slot ? [id, "slot:" + title] : [id]);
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
    name: "an open stop's booking slip prints its whole number, not cut short (" + width + " px)",
    viewport: { width, height },
    async run({ page }) {
      await ready(page, "2026-12-28T13:10:00");
      await page.click("#pager .sq:nth-child(4)");
      await railOn(page, 4);
      const row = '.r[data-id="' + ID.boat + '"]';
      await page.locator(row + " .r-n").scrollIntoViewIfNeeded();
      await page.click(row + " .r-n");
      await until(() => page.evaluate((r) => document.querySelector(r).classList.contains("is-open"), row), "the stop opens");
      await ended(page, row, "the stop");
      const b = await page.evaluate((r) => { const n = document.querySelector(r + " .r-bk-m b"); return { text: n.textContent, cut: n.scrollWidth > n.clientWidth + 0.5, w: n.clientWidth }; }, row);
      assert.deepEqual({ text: b.text, cut: b.cut }, { text: REF, cut: false }, "shown " + b.w + " px wide");
    },
  });
}

cases.push({
  name: "one left edge on Days: the week, hotel key, meals, next stop, Tonight, Add and the ticket slot start on the gutter; meals padded alike; one arrow on the stamp line, clear of the meals",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    const g = await page.evaluate((pg) => {
      const p = document.querySelector(pg);
      const left = (n) => (n ? Math.round(n.getBoundingClientRect().left * 2) / 2 : null);
      const sl = p.querySelector(".tk-stampline");
      const arrows = [...sl.querySelectorAll("*")].filter((n) => n.getClientRects().length && /›/.test(n.textContent)).length + (/›/.test(getComputedStyle(sl, "::after").content) ? 1 : 0);
      return {
        edges: { week: left(document.getElementById("pager")), hotel: left(document.getElementById("brdKey")), meals: left(p.querySelector(".ms-c")), next: left(p.querySelector(".r.is-next")), stop: left(p.querySelector(".r")), tonight: left(p.querySelector(".tk-stay")), add: left(p.querySelector(".tk-add")), slot: left(document.getElementById("ntBtn")) },
        pads: [...p.querySelectorAll(".ms-c")].map((n) => getComputedStyle(n).paddingLeft),
        arrows,
        gap: Math.round(p.querySelector(".ms").getBoundingClientRect().top - sl.getBoundingClientRect().bottom),
      };
    }, pgOf(ID.coffee));
    const gutter = await page.evaluate(() => Math.round(document.querySelector("#vDays .fol").getBoundingClientRect().left * 2) / 2);
    assert.deepEqual(g.edges, Object.fromEntries(Object.keys(g.edges).map((k) => [k, gutter])));
    assert.equal(new Set(g.pads).size, 1, "every meal box padded alike: " + g.pads);
    assert.equal(g.arrows, 1, "one arrow on the stamp line");
    assert.ok(g.gap >= 8, "the stamp line and the meals do not touch (" + g.gap + " px)");
  },
});

cases.push({
  name: "the day's head: no 1-Day Ticket, no dateline, no ticket-number foot; the description is the headline, and a day without one keeps the city",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    const head = (pg) => page.evaluate((pg) => {
      const p = document.querySelector(pg);
      const shown = (n) => !!n && n.getClientRects().length > 0 && getComputedStyle(n).visibility !== "hidden";
      const words = [...p.querySelectorAll(".tk-kind *, .tk-foot *")].filter((n) => shown(n) && n.textContent.trim()).map((n) => n.textContent.trim());
      const title = p.querySelector(".tk-title");
      return {
        words,
        dateline: title ? getComputedStyle(title, "::before").content : "none",
        headline: shown(title) ? [title.textContent, parseFloat(getComputedStyle(title).fontSize) >= 24] : null,
        city: shown(p.querySelector(".tk-route")) ? p.querySelector(".tk-route").textContent : null,
      };
    }, pg);
    const day = await head(pgOf(ID.coffee));
    assert.deepEqual(day.words, [], "1-Day Ticket and the foot are gone");
    assert.ok(day.dateline === "none" || day.dateline === "normal", "no dateline: " + day.dateline);
    assert.deepEqual(day.headline, ["A garden walk and two shows", true]);
    assert.equal(day.city, null, "the description stands in the city's place");
    await page.click("#pager .sq:nth-child(7)");
    await railOn(page, 7);
    const last = await head(pgOf(sid(D[6], 0)));
    assert.equal(last.city, "Chicago", "no description: the city stays");
    assert.equal(last.headline, null);
  },
});

cases.push({
  name: "leave by: 14 px or more, in sentence case, on a line of its own above the stop's note",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    const g = await page.evaluate((id) => {
      const lv = document.querySelector('.r.is-next[data-id="' + id + '"] .r-lv');
      const after = lv.nextSibling && lv.nextSibling.nextSibling ? lv.nextSibling.nextSibling : null;
      const range = document.createRange();
      range.selectNodeContents(lv.parentElement);
      range.setStartAfter(lv);
      const rest = [...range.getClientRects()].filter((r) => r.width > 0);
      return { size: parseFloat(getComputedStyle(lv).fontSize), words: lv.innerText, below: rest.length > 0 && rest[0].top >= lv.getBoundingClientRect().bottom - 1, after: after ? after.textContent : "" };
    }, ID.garden);
    assert.ok(g.size >= 14, "size " + g.size);
    assert.match(g.words, /^Leave by \d\d:\d\d/);
    assert.ok(g.below, "the note starts under the leave-by line (" + g.after + ")");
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
