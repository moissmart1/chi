// Version 13, part 3: the other sheets in the newspaper (css/paper-sheets.css). All days, the hotel card,
// Tickets, a ticket held up, Settings and To-do, each opened at 390, 375 and 320 wide and read from the page:
// nothing printed under 12 px, no heavy type, no dashed or dotted rule, no notched key, nothing sideways,
// every word at 4.5:1 on what it is printed on; and the owner's correction of 2026-12-22 on All days and the
// hotel card: no grey-green hint, no black day tags, no faded used days, no notched Show to driver key,
// no green dashed rule, only the look's inks. The trip is shaped like the real one (seven days from Dec 26,
// two people, one hotel, tickets, a to-do list from the planner) and made up throughout.
// PART3_SHOTS=<folder> keeps a picture of each sheet at each width.

const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { touchBoxes, makeBackend, open, advance, until, atRest, ended, visible } = require("./helpers.cjs");
const { png, pngBytes } = require("./pictures.cjs");

const ct = (iso) => Date.parse(iso + "-06:00"); // Chicago in winter
// The menu card's papers and inks (css/paper-sheets.css tokens; js/dayinks.js). Dec 28 is the trip's day 3.
const SHEET = "rgb(253, 250, 241)";
const INKS = ["#2A4F7C", "#7A2F52", "#2E5A3F", "#8E4119", "#1F5C63", "#3B3672", "#5F5618"];
const TODAY_INK = INKS[2];
const rgbOf = (hex) => "rgb(" + [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ") + ")";
const D = ["2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"];
const T = {
  "2026-12-26": ["Arrive and settle in", "Home → Chicago", [["10:40", "Travel day", "bk"], ["14:00", "A late lunch"], ["19:00", "A walk round the block"]]],
  "2026-12-27": ["A slow first morning", "Chicago", [["11:00", "Bakery near the hotel"], ["14:00", "A long walk"]]],
  "2026-12-28": ["A garden walk and two shows", "Chicago", [["10:00", "Coffee at the reading room", "tk"], ["14:00", "Sculpture garden"], ["16:30", "Lantern show", "tk"], ["19:30", "Late show at the small theatre", "tk"]]],
  "2026-12-29": ["Old streets and a boat", "Chicago", [["10:00", "Walking tour", "tk"], ["16:00", "Harbour boat", "bk"]]],
  "2026-12-30": ["Museums, shopping after", "Chicago", [["10:00", "Map museum", "tk"], ["14:00", "Shops"]]],
  "2026-12-31": ["The last night of the year", "Chicago", [["11:00", "Market"], ["19:00", "Dinner, long and slow", "bk"]]],
  "2027-01-01": ["", "Chicago → Home", [["11:00", "Check out"], ["16:45", "Travel day", "bk"]]],
};
const sid = (date, i) => "p3st" + date.slice(5).replace("-", "") + String(i).padStart(4, "0");
const PLANNER_ID = "fakePlannerSheet_p3";
const BHEAD = ["#", "Item", "Who", "Book by", "Status", "Notes", "Booking link"];
const CHEAD = ["#", "Date / time", "Agent / session", "Tab", "Cell(s)", "Item", "Old value", "New value", "Why", "Proof / source", "Verified?"];
const TODO = [[1, "Dinner for the last night", "", "2026-12-23", "Not booked", "", ""], [2, "Boat tour", "Aron", "2026-12-24", "Not booked", "", ""], [3, "Travel insurance", "", "", "Not booked", "", ""], [4, "Theatre seats", "", "2026-12-10", "Booked", "", ""]];

let tk = 0;
async function trip(nowMs, { papers = [], rides = {}, ...more } = {}) {
  const stops = [];
  for (const d of D) T[d][2].forEach(([time, title, k], i) => stops.push({ id: sid(d, i), date: d, time, title, place: title, gettingThere: "Two stops on the train, then 8 min on foot.", travelMin: 25, ...(k === "tk" ? { fixed: true, detail: "Entry " + time + ", two tickets." } : {}), _k: k }));
  const seed = {
    seedRows: {
      Trip: [["name", "Chicago 2026"], ["start", D[0]], ["end", D[6]], ["home", "CAD"], ["currency", "USD"], ["tz", "America/Chicago"]].map(([key, value]) => ({ key, value })),
      People: [{ name: "Mika", initials: "MI", order: 1, etransfer: "", simplify: true, email: "", photo: "" }, { name: "Aron", initials: "AR", order: 2, etransfer: "", simplify: true, email: "", photo: "" }],
      Days: D.map((date) => ({ date, city: T[date][1], title: T[date][0] })),
    },
    stops: stops.map(({ _k, ...x }) => (rides[x.id] ? { ...x, ride: rides[x.id] } : x)),
    stays: [{ id: "p3stay000001", name: "The Example Hotel", addressEn: "100 Example St, Chicago, IL 60600", phone: "+1 555 0100", firstNight: D[0], lastNight: D[5], place: "Example Hotel" }],
    plannerId: PLANNER_ID,
    plannerTabs: { "Book Now": [["Before we go: bookings"], BHEAD, ...TODO], "Change Log": [CHEAD] },
    ...more,
  };
  const b = makeBackend(seed, { now: nowMs - 300000 });
  const as = (action, args) => b.fake({ key: "test-key", actor: "Mika", action, args });
  for (const x of stops) {
    if (x._k === "tk") for (const who of ["Mika", "Aron"]) assert.ok((await as("addTicket", { ticket: { id: "tkp3" + String(++tk).padStart(8, "0"), stop: x.id, who, seat: "", page: 1, mime: "image/png", w: 300, h: 300, data: png(300, 300, tk) } })).ok);
    if (x._k === "bk") assert.ok((await as("updateStop", { id: x.id, patch: { tkRef: "TEST0412", tkName: "MIKA", tkPeople: "2" } })).ok);
  }
  assert.equal((await as("syncTodos", {})).ok, true);
  for (const x of papers) {
    assert.ok((await as("addPaper", { paper: { id: x.id, kind: x.kind, title: x.title, note: "" } })).ok);
    assert.ok((await as("addTicket", { ticket: { id: "tkp3" + String(++tk).padStart(8, "0"), paper: x.id, who: "", seat: "", page: 1, mime: "image/png", w: 300, h: 300, data: png(300, 300, tk) } })).ok);
  }
  b.now = nowMs;
  return b;
}

async function ready(page, iso, more = {}) {
  // The phone grants the screen lock, so a ticket held up prints its screen-stays-on line.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: (type) => Promise.resolve({ type, release: () => Promise.resolve(), addEventListener() {} }) } });
  });
  // A leader: an empty box of the text's colour under the dot mask (--ps-dots, css/paper-sheets.css), no text in it.
  await page.addInitScript(() => {
    globalThis.__dots = (e, pseudo = "::before") => {
      const c = getComputedStyle(e, pseudo);
      return c.content === '""' && (c.maskImage || c.webkitMaskImage || "").startsWith('url("data:image/svg+xml') && c.backgroundColor === c.color;
    };
  });
  const nowMs = ct(iso);
  const backend = await trip(nowMs, more);
  await open(page, { backend, nowMs, tab: "days", own: "Mika", money: !!more.money, storage: { "chi.where": "off" } });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .r[data-id]").length > 0), "the stops draw", 15000);
  await ended(page, "#vDays", "Days");
  return backend;
}

async function shot(page, name, width) {
  const dir = process.env.PART3_SHOTS;
  if (!dir) return;
  fs.mkdirSync(dir, { recursive: true });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(dir, name + (width === 390 ? "" : "-" + width) + ".png") });
}

// What is printed in `sel` (on screen only): text under 11 px (the scale's smallest, version 16), type heavier than 700, dashed or dotted rules,
// masked (notched) boxes, a sideways scroll; and, with inks, any word not in one of the look's inks.
const audit = (page, sel, { inks = false } = {}) => page.evaluate(([sel, inks]) => {
  const root = document.querySelector(sel);
  const out = { small: [], heavy: [], dashed: [], masked: [], ink: [], over: Math.max(0, root.scrollWidth - root.clientWidth), page: Math.max(0, document.documentElement.scrollWidth - innerWidth) };
  const shown = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== "hidden"; };
  const tok = (n) => { const p = document.createElement("i"); p.style.color = "var(" + n + ")"; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; };
  // The house inks, the seven day inks (js/dayinks.js), the done grey and the sheet (words on a filled key).
  const hex = (h) => "rgb(" + [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(", ") + ")";
  const ok = new Set(["--ink", "--ink2", "--muted", "--red", "--warn", "--ok", "--bg"].map(tok)
    .concat(["#2A4F7C", "#7A2F52", "#2E5A3F", "#8E4119", "#1F5C63", "#3B3672", "#5F5618", "#6A6156", "#FDFAF1"].map(hex)));
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const e = n.parentElement;
    const w = n.textContent.trim();
    if (!w || !shown(e) || e.closest("svg")) continue;
    const cs = getComputedStyle(e);
    if (parseFloat(cs.fontSize) < 11) out.small.push(w.slice(0, 24) + " @" + cs.fontSize);
    if (Number(cs.fontWeight) > 700) out.heavy.push(w.slice(0, 24) + " @" + cs.fontWeight);
    if (inks && !ok.has(cs.color)) out.ink.push(w.slice(0, 24) + " @" + cs.color);
  }
  for (const e of [root, ...root.querySelectorAll("*")]) {
    if (!shown(e) || e.closest("svg")) continue;
    const cs = getComputedStyle(e);
    for (const s of ["Top", "Right", "Bottom", "Left"]) if (/dashed|dotted/.test(cs["border" + s + "Style"]) && parseFloat(cs["border" + s + "Width"]) > 0) out.dashed.push(e.className + " " + s);
    const m = cs.maskImage || cs.webkitMaskImage || "none";
    if (m !== "none") out.masked.push(e.className);
  }
  return out;
}, [sel, inks]);
// The two dashed state marks the owner picked on Tickets (#125 A) are allowed; nothing else dashed.
const STATE_DASH = /\b(pc-th0|is-needs|wh-s)\b/;
const clean = (a, what) => {
  a.dashed = a.dashed.filter((c) => !STATE_DASH.test(c));
  for (const k of ["small", "heavy", "dashed", "masked", "ink"]) assert.deepEqual(a[k], [], what + ": " + k);
  assert.equal(a.over, 0, what + ": nothing scrolls sideways in it");
  assert.equal(a.page, 0, what + ": the page does not scroll sideways");
};
// Every word in `where` against what it is printed on, opacity counted (as tests/e2e/layout12.e2e.cjs); the ratios under `min`.
const lowWordsAt = (page, where, min) => page.evaluate(([where, min]) => {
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
      if (!t.textContent.trim() || !n || n.closest(".tkp, .stub-code, svg, .ht, .vh, .bw-vh, .set-vh, [inert]")) continue; // a closed row's drawer is inert and out of sight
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
const lowWords = (page, where) => lowWordsAt(page, where, 4.5);
// A key: its height and whether its edge or fill is drawn.
// Found and read in one go: $eval and $$eval find first and read after, and a redraw in between (a ticket's
// picture arriving) leaves them reading rows no longer on the page, whose styles are blank ("faded", Dec 23, twice).
// A key: what a finger can hit of it (it may be drawn smaller), whether it has an edge or a fill, its word.
const key = async (page, sel) => ({ ...(({ w, h }) => ({ w, h }))((await touchBoxes(page, sel))[0]), ...(await page.evaluate((q) => { const b = document.querySelector(q); const cs = getComputedStyle(b); return { edge: parseFloat(cs.borderTopWidth) > 0 || cs.backgroundColor !== "rgba(0, 0, 0, 0)", text: b.textContent.trim() }; }, sel)) });
const opacities = (page, sel) => page.evaluate((q) => [...document.querySelectorAll(q)].map((r) => { let o = 1; for (let e = r; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; }), sel);

// Each row that is not at full strength, with what fades it and what is still moving there.
const faded = (page, sel) => page.evaluate((q) => [...document.querySelectorAll(q)].flatMap((r, i) => {
  const by = [];
  for (let e = r; e; e = e.parentElement) {
    const o = getComputedStyle(e).opacity;
    if (Number(o) !== 1) by.push((e.id ? "#" + e.id : "." + e.className) + " " + o + " " + e.getAnimations().map((a) => (a.transitionProperty || a.animationName) + ":" + a.playState + ":" + a.currentTime).join(","));
  }
  return by.length ? [i + ": " + by.join("; ")] : [];
}), sel);

const cases = [];
for (const width of [390, 375, 320]) {
  const viewport = { width, height: 844 };
  cases.push({
    name: "All days at " + width + " (menu-b still 8): one sheet on today's cover, each day with a bar in its own ink and its number, the done days in the done grey (not faded), the hint in the label colour",
    viewport,
    async run({ page }) {
      await ready(page, "2026-12-28T13:10:00");
      await page.evaluate(() => document.getElementById("allDaysKey").click());
      await atRest(page, "#allDays", { message: "All days opens" });
      await ended(page, "#allDays", "All days");
      const r = await page.evaluate(() => {
        const rows = [...document.querySelectorAll("#allDaysList .ad-row")];
        const css = (e) => getComputedStyle(e);
        // getComputedStyle cannot read ::placeholder here; the last rule that styles the hint, in sheet order, is the one shown
        // (every one of them is as specific or less than paper-sheets.css's, which loads last).
        const hintRules = [...document.styleSheets].flatMap((sh) => { try { return [...sh.cssRules]; } catch { return []; } }).filter((x) => x.selectorText && /ad-find input::placeholder/.test(x.selectorText));
        const hint = hintRules[hintRules.length - 1].style;
        const ph = document.createElement("i");
        ph.style.color = hint.color;
        document.body.append(ph);
        const hintColor = css(ph).color;
        ph.remove();
        const p = document.createElement("i");
        p.style.color = "var(--muted)";
        document.body.append(p);
        const muted = css(p).color;
        p.remove();
        return {
          n: rows.length,
          tags: document.querySelectorAll("#allDays .num").length,
          dates: rows.map((x) => x.querySelector(".ad-d").textContent),
          used: rows.filter((x) => x.classList.contains("is-used")).length,
          usedInk: rows.filter((x) => x.classList.contains("is-used")).map((x) => css(x.querySelector(".ad-hd")).color),
          aheadInk: css(rows[rows.length - 1].querySelector(".ad-hd")).color,
          bars: rows.map((x) => { const b = getComputedStyle(x, "::after"); return parseFloat(b.width) + " " + b.backgroundColor; }),
          kickers: rows.map((x) => getComputedStyle(x, "::before").content),
          cover: css(document.getElementById("allDays")).backgroundColor,
          sheet: css(document.getElementById("allDaysList")).backgroundColor,
          hint: hintColor,
          hintSheet: hintRules[hintRules.length - 1].parentStyleSheet.href.split("/").pop(),
          muted,
          hintOpacity: hint.opacity,
          weight: css(rows[0].querySelector(".ad-hd")).fontWeight,
        };
      });
      assert.equal(r.n, 7);
      assert.equal(r.tags, 0, "no D 01 tags");
      assert.deepEqual(r.dates, ["Sat Dec 26", "Sun Dec 27", "Mon Dec 28", "Tue Dec 29", "Wed Dec 30", "Thu Dec 31", "Fri Jan 1"]);
      assert.equal(r.used, 2);
      assert.deepEqual(r.usedInk, [rgbOf("#6A6156"), rgbOf("#6A6156")], "a used day's name in the done grey");
      assert.notEqual(r.aheadInk, r.usedInk[0]);
      assert.deepEqual(r.bars, INKS.map((h) => "4 " + rgbOf(h)), "each day's bar in its own ink");
      assert.ok(r.kickers.every((k) => /^"No\. " counter\(adday\)/.test(k)), "each day's number: " + r.kickers[0]);
      assert.equal(r.sheet, SHEET, "the days on one ivory sheet");
      assert.notEqual(r.cover, SHEET, "on today's cover");
      assert.deepEqual(await opacities(page, "#allDaysList .ad-row .ad-hd"), [1, 1, 1, 1, 1, 1, 1], "no day is faded");
      assert.equal(r.hintSheet, "paper-sheets.css");
      assert.equal(r.hint, r.muted, "the hint is in the label colour, not grey-green");
      assert.equal(Number(r.hintOpacity), 1);
      assert.equal(r.weight, "600", "no heavy type");
      const close = await key(page, "#allDaysDone");
      assert.ok(close.h >= 44 && close.w >= 72 && close.edge && close.text === "Close", JSON.stringify(close));
      clean(await audit(page, "#allDays", { inks: true }), "All days");
      assert.deepEqual(await lowWords(page, "#allDays"), []);
      await shot(page, "alldays", width);
    },
  });
  cases.push({
    name: "All days at " + width + ", first open: the search tip takes its own row under the search box and covers no day",
    viewport,
    async run({ page }) {
      const nowMs = ct("2026-12-28T13:10:00");
      const backend = await trip(nowMs);
      const seen = JSON.stringify({ squares: { n: 1, done: true }, dayCount: { n: 1, done: true } });
      await open(page, { backend, nowMs, tab: "days", own: "Mika", money: false, tips: true, storage: { "chi.where": "off", "chi.tips": seen } });
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .r[data-id]").length > 0), "the stops draw", 15000);
      await ended(page, "#vDays", "Days");
      await page.evaluate(() => document.getElementById("allDaysKey").click());
      await atRest(page, "#allDays", { message: "All days opens" });
      // The tip is offered 450 ms after the sheet opens, on the page's paused clock.
      await advance(page, backend, 600);
      await until(() => page.evaluate(() => !!document.querySelector("#allDays > .tip")), "the search tip comes up");
      await ended(page, "#allDays", "All days");
      const r = await page.evaluate(() => {
        const R = (e) => e.getBoundingClientRect();
        const tip = R(document.querySelector("#allDays > .tip"));
        const find = R(document.querySelector("#allDays .ad-find"));
        const rows = [...document.querySelectorAll("#allDaysList .ad-row")].map(R);
        return { under: tip.top >= find.bottom - 0.5, clear: rows.every((x) => x.top >= tip.bottom - 0.5 || x.bottom <= tip.top + 0.5), first: rows[0].top - tip.bottom, text: document.querySelector("#allDays > .tip p").textContent, level: getComputedStyle(document.querySelector("#allDays > .tip")).transform };
      });
      assert.equal(r.text, "Type part of a name or place to find a stop on any day.");
      assert.equal(r.under, true, "under the search box");
      assert.equal(r.level, "none", "level, not a turned paper tag");
      assert.equal(r.clear, true, "no day under the tip: the first row starts " + r.first + " px below it");
      clean(await audit(page, "#allDays"), "All days with the tip");
      assert.deepEqual(await lowWords(page, "#allDays"), []);
      await shot(page, "alldays-tip", width);
    },
  });
  cases.push({
    name: "the hotel card at " + width + " (menu-b still 10): the name in Bodoni italic, Map the one key filled in tonight's ink, Show to driver a row with a leader, For forms under a rule in the ink",
    viewport,
    async run({ page }) {
      await ready(page, "2026-12-28T13:10:00");
      await page.dispatchEvent("#rail .tk.is-today .tk-stay", "click");
      await atRest(page, "#stay", { message: "the hotel card opens" });
      await ended(page, "#stay", "the hotel card");
      const r = await page.evaluate(() => {
        const css = (s) => getComputedStyle(document.querySelector("#stay " + s));
        return {
          name: css(".sy-name").fontFamily.split(",")[0].replace(/"/g, ""),
          nameWeight: css(".sy-name").fontWeight,
          map: css(".sy-map").backgroundColor,
          nameStyle: css(".sy-name").fontStyle,
          drvBg: css(".drv").backgroundColor,
          drvEdge: css(".drv").borderTopStyle + " " + css(".drv").borderTopWidth,
          drvLeader: __dots(document.querySelector("#stay .drv")),
          ffRule: css(".sy-ff").borderTopStyle,
          ffInk: css(".sy-ff").borderTopColor,
          spot: getComputedStyle(document.getElementById("stay")).getPropertyValue("--spot").trim(),
        };
      });
      assert.equal(r.name, "Bodoni Moda");
      assert.ok(Number(r.nameWeight) <= 600, "no heavy name: " + r.nameWeight);
      assert.equal(r.nameStyle, "italic");
      assert.equal(r.spot.toUpperCase(), TODAY_INK, "tonight's ink (day 3)");
      assert.equal(r.map, rgbOf(TODAY_INK), "Map is filled in the ink");
      assert.equal(r.drvBg, "rgba(0, 0, 0, 0)", "Show to driver is a row, not a black band");
      assert.equal(r.drvEdge, "solid 1px", "under a hairline");
      assert.equal(r.drvLeader, true, "a dotted leader to its mark");
      assert.deepEqual([r.ffRule, r.ffInk], ["solid", rgbOf(TODAY_INK)], "For forms under a rule in the ink");
      const drv = await key(page, "#stay .drv");
      assert.ok(drv.h >= 44 && drv.text.startsWith("Show to driver"), JSON.stringify(drv));
      const close = await key(page, "#stayDone");
      assert.ok(close.h >= 44 && close.edge && close.text === "Close", JSON.stringify(close));
      clean(await audit(page, "#stay", { inks: true }), "the hotel card");
      assert.deepEqual(await lowWords(page, "#stay"), []);
      await shot(page, "hotel", width);
      await page.evaluate(() => document.querySelector("#stay .sy-ff").scrollIntoView({ block: "end" }));
      await shot(page, "hotel-forms", width);
    },
  });
  cases.push({
    name: "Tickets at " + width + " (menu-b stills 5, 11): one card in today's ink, the next ticket on its sheet with a leader to its time, Show ticket filled in the ink, the rest as rows with leaders; held up, the code on plain white",
    viewport,
    async run({ page }) {
      await ready(page, "2026-12-28T13:10:00");
      await page.click('#nav [data-tab="tickets"]');
      await until(() => page.evaluate(() => !!document.querySelector("#vTickets .pc-show")), "the pass case draws");
      await ended(page, "#vTickets", "Tickets");
      const r = await page.evaluate(() => {
        const css = (e) => getComputedStyle(e);
        const tk = document.querySelector("#vTickets .pc-tk");
        const pk = [...document.querySelectorAll("#vTickets .pc-pk")];
        const t = tk.querySelector(".pc-title").getBoundingClientRect(), time = tk.querySelector(".pc-kind .pc-when").getBoundingClientRect();
        return {
          seal: document.getElementById("sealTickets").getClientRects().length,
          spot: css(document.getElementById("vTickets")).getPropertyValue("--spot").trim(),
          sheet: css(document.querySelector("#vTickets .pc-case")).backgroundColor,
          frame: css(document.querySelector("#vTickets .pc-case")).boxShadow,
          box: [css(tk).borderTopStyle, css(tk).backgroundColor],
          leader: __dots(tk.querySelector(".pc-tb")),
          level: Math.abs(t.bottom - time.bottom) < 8 && time.left > t.right,
          show: [css(document.querySelector("#vTickets .pc-show")).borderTopLeftRadius !== "0px", css(document.querySelector("#vTickets .pc-show")).backgroundColor],
          rows: pk.map((p) => css(p).backgroundColor),
          rowLeaders: pk.every((p) => __dots(p)),
        };
      });
      assert.equal(r.seal, 0, "Settings is in the bar only");
      assert.equal(r.spot.toUpperCase(), TODAY_INK, "today's ink (day 3)");
      assert.equal(r.sheet, SHEET, "the tickets on the ivory sheet");
      assert.match(r.frame, new RegExp(rgbOf(TODAY_INK).replace(/[()]/g, "\\$&")), "the card's frame in the ink");
      assert.deepEqual(r.box, ["none", "rgba(0, 0, 0, 0)"], "the next ticket is on the sheet, not boxed");
      assert.equal(r.leader, true, "a dotted leader from its name to its time");
      assert.equal(r.level, true, "its name and time on one line, the full width");
      assert.deepEqual(r.show, [true, rgbOf(TODAY_INK)], "Show ticket: a pill filled in the ink");
      assert.ok(r.rows.length > 0 && r.rows.every((c) => c === "rgba(0, 0, 0, 0)"), "the other tickets are rows on the sheet: " + r.rows);
      assert.equal(r.rowLeaders, true, "each row a leader to its time");
      // The frame's top lines show over the first label, and the words stand clear of the cover band.
      const fit = await page.evaluate(() => {
        const box = document.querySelector("#vTickets .pc-case"), cs = getComputedStyle(box), b = box.getBoundingClientRect();
        const band = Math.max(...[...cs.boxShadow.matchAll(/0px 0px 0px (\d+)px/g)].map((m) => Number(m[1])));
        const left = (s) => document.querySelector(s).getBoundingClientRect().left - b.left - band;
        const th = box.querySelector(".pc-th").getBoundingClientRect(), tk = box.querySelector(".pc-tk").getBoundingClientRect();
        return { edge: tk.right - th.right, pad: cs.paddingTop, label: box.querySelector(".pc-foil").getBoundingClientRect().top - b.top, name: left("#vTickets .pc-title"), row: left("#vTickets .pc-pk .pc-nt") };
      });
      assert.equal(fit.pad, "5px");
      assert.ok(fit.edge >= 0.95, "the code's 1 px edge shows on its right too: " + JSON.stringify(fit));
      assert.ok(Math.abs(fit.label - 5) < 0.6, "the first label starts below the frame's lines: " + JSON.stringify(fit));
      assert.ok(fit.name >= 9.5 && fit.row >= 9.5, "the words are 10 px or more inside the white: " + JSON.stringify(fit));
      const fades = await faded(page, "#vTickets .pc-pk");
      assert.deepEqual(fades, [], "no ticket faded");
      clean(await audit(page, "#vTickets .pc"), "Tickets");
      assert.deepEqual(await lowWords(page, "#vTickets .pc"), []);
      await shot(page, "tickets", width);
      // Held up: Your ticket, Close an outlined pill, the screen line in plain words.
      await page.click("#vTickets .pc-show");
      await until(() => page.evaluate(() => !!document.querySelector("#tix .tstub")), "the ticket is held up");
      await ended(page, "#tix", "the ticket");
      await until(() => page.evaluate(() => { const x = document.querySelector("#tix .oa-x"); return !!x && !x.hidden && x.getClientRects().length > 0; }), "the screen line shows");
      assert.equal(await page.$eval("#tix .oa-top span", (s) => s.textContent), "Your ticket");
      assert.equal(await page.$eval("#tix .oa-x", (s) => s.textContent), "The screen stays on while this is open.");
      const close = await key(page, "#tix .oa-top button");
      assert.ok(close.h >= 44 && close.w >= 72 && close.edge && close.text === "Close", JSON.stringify(close));
      const held = await page.evaluate(() => {
        const css = (s) => getComputedStyle(document.querySelector(s));
        const code = document.querySelector("#tix .stub-code");
        return { ground: css("#tix .oa").backgroundColor, head: css("#tix .oa-top").borderBottomWidth + " " + css("#tix .oa-top").borderBottomColor,
          code: code ? [getComputedStyle(code).backgroundColor, getComputedStyle(code).paddingTop] : null };
      });
      assert.notEqual(held.ground, "rgba(13, 11, 10, 0.97)", "no dark ground");
      assert.ok(/^3px /.test(held.head), "the head's 3px rule: " + held.head);
      if (held.code) assert.deepEqual(held.code, ["rgb(255, 255, 255)", "22px"], "the code on plain white with a 22px quiet zone");
      clean(await audit(page, "#tix"), "a ticket held up");
      // Its own scrollers too: the ticket's head, with the leader in it, is no wider than its page.
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#tix .oa, #tix .stub-h")].filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.className + " " + n.scrollWidth + " > " + n.clientWidth)), [], "nothing in it runs sideways");
      assert.deepEqual(await lowWords(page, "#tix .oa-top, #tix .oa-x, #tix .tstub"), []);
      await shot(page, "ticket", width);
    },
  });
  cases.push({
    name: "Settings at " + width + " (menu-b still 7): a card in today's ink, rows on its ivory sheet, each a name with a dotted leader to an underlined value, Done a 44 px key",
    viewport,
    async run({ page }) {
      await ready(page, "2026-12-28T13:10:00");
      await page.click("#youBtn");
      await atRest(page, "#you", { message: "Settings opens" });
      await ended(page, "#you", "Settings");
      const r = await page.evaluate(() => [...document.querySelectorAll("#you .set-r")].filter((x) => x.getClientRects().length).map((x) => {
        const cs = getComputedStyle(x), b = x.querySelector(":scope > b");
        return { bg: cs.backgroundColor, rule: cs.borderTopStyle + " " + cs.borderTopWidth, value: b && b.textContent ? getComputedStyle(b).textDecorationLine : "underline",
          leader: x.classList.contains("set-col") || __dots(x) };
      }));
      assert.ok(r.length >= 6);
      assert.deepEqual([...new Set(r.map((x) => x.bg))], [SHEET], "rows on the ivory sheet");
      assert.deepEqual([...new Set(r.map((x) => x.leader))], [true], "a dotted leader from each name to its value");
      // The dots stand on the name's baseline and run up to the value. A ::before has no box of its own to ask for, so a
      // stand-in with the same style is put in its place, and the baseline is a box of no height beside the name.
      const dots = await page.evaluate(() => [...document.querySelectorAll("#you .set-r:not(.set-col)")].filter((x) => x.getClientRects().length).map((x) => {
        const cs = getComputedStyle(x, "::before"), b = x.querySelector(":scope > b") || x.querySelector("#setPicPick");
        const twin = document.createElement("i");
        for (const p of ["grid-row", "grid-column", "align-self", "height"]) twin.style.setProperty(p, cs.getPropertyValue(p));
        twin.style.margin = cs.margin;
        const name = x.querySelector("#setPicName") || x.querySelector(":scope > span:not(.seal)").firstChild;
        const foot = document.createElement("i");
        foot.style.cssText = "display:inline-block;width:0;height:0";
        x.append(twin);
        // The name is a grid item of its own (its span is display:contents): the box goes inside it, not beside it.
        const wrap = document.createElement("span");
        if (name.nodeType === 3) { name.replaceWith(wrap); wrap.append(name, foot); } else name.append(foot);
        const t = twin.getBoundingClientRect(), base = foot.getBoundingClientRect().bottom;
        const out = { id: x.id, foot: Math.round((t.bottom - base) * 10) / 10, gap: b && b.textContent ? Math.round((b.getBoundingClientRect().left - t.right) * 10) / 10 : 0 };
        twin.remove();
        foot.remove();
        if (wrap.parentNode) wrap.replaceWith(name);
        return out;
      }));
      assert.ok(dots.length >= 6, "the rows: " + dots.length);
      assert.deepEqual(dots.filter((d) => Math.abs(d.foot) > 1), [], "the dots stand on the name's baseline");
      assert.deepEqual(dots.filter((d) => d.gap < 0 || d.gap > 8.5), [], "the dots run up to the value");
      const card = await page.evaluate(() => { const c = getComputedStyle(document.querySelector("#you .set")); return { bg: c.backgroundColor, frame: c.boxShadow, spot: getComputedStyle(document.getElementById("you")).getPropertyValue("--spot").trim() }; });
      assert.equal(card.spot.toUpperCase(), TODAY_INK, "Settings prints in today's ink (day 3)");
      assert.match(card.frame, new RegExp(rgbOf(TODAY_INK).replace(/[()]/g, "\\$&")), "the card's frame in today's ink");
      assert.notEqual(card.bg, SHEET, "the card is the cover, not the sheet");
      assert.deepEqual([...new Set(r.map((x) => x.rule))], ["solid 1px"], "a hairline between rows");
      assert.deepEqual([...new Set(r.map((x) => x.value))], ["underline"], "each value an underlined word");
      const done = await key(page, "#youDone");
      assert.ok(done.h >= 44 && done.edge && done.text === "Done", JSON.stringify(done));
      clean(await audit(page, "#you"), "Settings");
      assert.deepEqual(await lowWords(page, "#you"), []);
      await shot(page, "settings", width);
    },
  });
  cases.push({
    name: "To-do before the trip at " + width + " (menu-b still 9): the bookings on one sheet in a card of today's ink, each with a 24 px ring and its number; no binding or tear lines",
    viewport,
    async run({ page }) {
      await ready(page, "2026-12-22T09:00:00");
      await page.click('#nav [data-tab="before"]');
      await until(() => page.evaluate(() => document.querySelectorAll("#bwOpen .bw-r").length === 3), "the open bookings draw");
      await ended(page, "#vBefore", "To-do");
      assert.equal(await page.$eval("#bwTitle", (h) => h.textContent), "Before you go");
      const r = await page.evaluate(() => ({
        props: [".rv-bind", ".rv-no", ".bw-perf"].filter((s) => [...document.querySelectorAll("#vBefore " + s)].some((e) => e.getClientRects().length)),
        seal: document.getElementById("sealBefore").getClientRects().length,
        rings: [...document.querySelectorAll("#bwOpen .bw-r .rv-stub > .bw-seal")].map((x) => { const b = x.getBoundingClientRect(); return Math.round(b.width) + "x" + Math.round(b.height) + " " + getComputedStyle(x).borderTopStyle; }),
        kicker: getComputedStyle(document.querySelector("#bwOpen .bw-r .rv-l"), "::before").content,
        labels: [...document.querySelectorAll("#bwOpen .bw-r")].map((r) => [r.dataset.id, r.querySelector(".rv-l").textContent]),
        sheet: getComputedStyle(document.getElementById("bwOpen")).backgroundColor,
        frame: getComputedStyle(document.getElementById("bwOpen")).boxShadow,
        spot: getComputedStyle(document.getElementById("vBefore")).getPropertyValue("--spot").trim(),
      }));
      assert.deepEqual(r.props, [], "the binding, the slip numbers and the tear lines are gone");
      assert.ok(r.rings.length >= 1 && r.rings.every((x) => x === "24x24 solid"), "a 24 px ring on each booking: " + r.rings);
      // Each booking's own number (review of fca2e60, item 3), never its place in the list, which moves as items are ticked.
      assert.equal(r.kicker, "none", "no counted number");
      assert.deepEqual(r.labels, [["1", "No.01 · Booking"], ["2", "No.02 · Booking"], ["3", "No.03 · Booking"]], "each booking's own number");
      assert.equal(r.sheet, SHEET, "the bookings on the ivory sheet");
      assert.equal(r.spot.toUpperCase(), INKS[0], "before the trip: the first day's ink");
      assert.match(r.frame, new RegExp(rgbOf(INKS[0]).replace(/[()]/g, "\\$&")), "the frame in the ink");
      assert.equal(r.seal, 0, "Settings is in the bar only");
      clean(await audit(page, "#vBefore #todos"), "To-do");
      assert.deepEqual(await lowWords(page, "#vBefore #todos"), []);
      await shot(page, "todo", width);
    },
  });
}

// 320 px wide with every word twice its size (as tests/e2e/links.e2e.cjs): nothing runs off the sheet or
// scrolls it sideways, no word is cut off, a row's date or seal column grows instead of running into the
// row's words, and Show to driver says all of it.
const doubled = (page, sel) => page.evaluate((sel) => {
  const all = [...document.querySelectorAll(sel + ", " + sel + " *")].filter((n) => !n.dataset.big);
  const sizes = all.map((n) => parseFloat(getComputedStyle(n).fontSize));
  all.forEach((n, i) => { n.dataset.big = "1"; n.style.fontSize = sizes[i] * 2 + "px"; });
}, sel);
const fitsAt200 = (page, sel, parts, pairs) => page.evaluate(([sel, parts, pairs]) => {
  const out = [];
  const root = document.querySelector(sel);
  const box = root.getBoundingClientRect();
  if (root.scrollWidth > root.clientWidth + 1) out.push("the sheet scrolls sideways: " + root.scrollWidth + " > " + root.clientWidth);
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push("the page scrolls sideways");
  const name = (n) => (n.className || n.tagName) + ' "' + n.textContent.trim().slice(0, 24) + '"';
  for (const n of root.querySelectorAll(parts)) {
    const r = n.getBoundingClientRect();
    if (!r.width || getComputedStyle(n).display === "inline") continue;
    if (r.left < box.left - 1 || r.right > box.right + 1) out.push("outside: " + name(n));
    if (n.scrollWidth > n.clientWidth + 1) out.push("cut off: " + name(n));
  }
  for (const [a, b] of pairs) {
    for (const row of root.querySelectorAll(a.split(" ")[0])) {
      const x = row.querySelector(a.split(" ").slice(1).join(" ")), y = row.querySelector(b);
      if (!x || !y || !x.getClientRects().length || !y.getClientRects().length) continue;
      if (x.getBoundingClientRect().right > y.getBoundingClientRect().left + 0.5) out.push("runs into the words: " + name(x));
    }
  }
  return out;
}, [sel, parts, pairs]);
const big = { width: 320, height: 700 };
cases.push({
  name: "All days at 320 with text at 200%: the kicker wraps over the main thing, nothing is cut off or runs off the sheet",
  viewport: big,
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    await page.evaluate(() => document.getElementById("allDaysKey").click());
    await atRest(page, "#allDays", { message: "All days opens" });
    await ended(page, "#allDays", "All days");
    await doubled(page, "#allDays");
    assert.deepEqual(await fitsAt200(page, "#allDays", ".sheet-top > *, .ad-find, .ad-row, .ad-main2, .ad-hd, .ad-sub", []), []);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#allDaysList .ad-row")].filter((r) => r.querySelector(".ad-d").getBoundingClientRect().bottom > r.querySelector(".ad-main2").getBoundingClientRect().top + 0.5).length), 0, "the kicker sits over the main thing");
    await shot(page, "alldays-200", 320);
  },
});
cases.push({
  name: "the hotel card at 320 with text at 200%: Show to driver says all of it, nothing is cut off or runs off the card",
  viewport: big,
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    await page.dispatchEvent("#rail .tk.is-today .tk-stay", "click");
    await atRest(page, "#stay", { message: "the hotel card opens" });
    await ended(page, "#stay", "the hotel card");
    await doubled(page, "#stay");
    assert.deepEqual(await fitsAt200(page, "#stay", ".sheet-top > *, .sy-name, .sy-ad, .r-btns > *, .drv, .drv span, .bk-key, .bk-key > *, .en-box, .sy-ff", []), []);
    assert.equal(await page.$eval("#stay .drv span", (n) => getComputedStyle(n).textOverflow), "clip", "no … on Show to driver");
    await shot(page, "hotel-200", 320);
  },
});
cases.push({
  name: "To-do at 320 with text at 200%: Before you go wraps, the seal column grows, nothing scrolls sideways",
  viewport: big,
  async run({ page }) {
    await ready(page, "2026-12-22T09:00:00");
    await page.click('#nav [data-tab="before"]');
    await until(() => page.evaluate(() => document.querySelectorAll("#bwOpen .bw-r").length === 3), "the open bookings draw");
    await ended(page, "#vBefore", "To-do");
    await doubled(page, "#vBefore #todos");
    assert.deepEqual(await fitsAt200(page, "#vBefore #todos", ".bw-band, .bw-title, .bw-title i, .bw-nums, .bw-r, .rv-stub, .bw-b, .bw-n, .bw-due", [[".bw-r .rv-stub", ".bw-b"]]), []);
    await shot(page, "todo-200", 320);
  },
});

// A meal's picks: two made-up picks for lunch on Dec 28 (day 3), in the Sheet's own Meals columns.
const MEAL = (rank, name, more) => ({ date: D[2], meal: "lunch", rank: String(rank), status: "", time: "", name, name_jp: "", order: "", walk: "", note: "", score: "", maps_q: "", img: "", credit: "", why: "", ...more });
const MEALS = [
  MEAL(1, "Corner Beef Stand", { why: "Quick and close to the afternoon stop.", order: "Beef sandwich, dipped", walk: "8 min", score: "4.5" }),
  MEAL(2, "Lakeside Hot Dogs", { order: "A hot dog with everything", walk: "11 min", score: "4.4" }),
];
for (const width of [390, 320]) {
  cases.push({
    name: "a meal's picks at " + width + " (menu-b still 12): on the cover of the day's ink, each pick on its own ivory sheet with a leader to its score, Map filled on the first pick only",
    viewport: { width, height: 844 },
    async run({ page }) {
      await ready(page, "2026-12-28T10:00:00", { meals: MEALS });
      const box = '#rail .pg[data-date="' + D[2] + '"] .r-ml[data-meal="lunch"]';
      await until(() => page.evaluate((s) => !!document.querySelector(s), box), "the lunch row draws");
      await page.dispatchEvent(box, "click");
      await atRest(page, "#meal", { message: "the meal's picks open" });
      await ended(page, "#meal", "a meal's picks");
      const r = await page.evaluate(() => {
        const css = (e, p) => getComputedStyle(e, p);
        const picks = [...document.querySelectorAll("#meal .mls-pk")];
        return {
          spot: css(document.getElementById("meal")).getPropertyValue("--spot").trim(),
          head: css(document.querySelector("#meal .mls-h")).borderBottomWidth,
          sheets: picks.map((p) => css(p).backgroundColor),
          leaders: picks.map((p) => __dots(p)),
          maps: picks.map((p) => css(p.querySelector(".r-map")).backgroundColor),
          arrow: picks[0].querySelector(".r-map").textContent,
          wide: document.getElementById("meal").scrollWidth > document.getElementById("meal").clientWidth + 1,
        };
      });
      assert.equal(r.spot.toUpperCase(), INKS[2], "the meal's day ink (day 3)");
      assert.equal(r.head, "3px", "the head's rule");
      assert.deepEqual(r.sheets, [SHEET, SHEET], "each pick on its own ivory sheet");
      assert.deepEqual(r.leaders, [true, true], "a leader from each name to its score");
      assert.deepEqual(r.maps, [rgbOf(INKS[2]), "rgba(0, 0, 0, 0)"], "Map filled in the ink on the first pick, outlined on the second");
      assert.equal(r.arrow, "Map \u2197\uFE0E", "the arrow in text presentation");
      assert.equal(r.wide, false, "nothing runs sideways");
      const close = await key(page, "#mealClose");
      assert.ok(close.h >= 44 && close.edge && close.text === "Close", JSON.stringify(close));
      clean(await audit(page, "#meal"), "a meal's picks");
      assert.deepEqual(await lowWords(page, "#meal"), []);
      await shot(page, "meal", width);
    },
  });
}

// Review of fca2e60, item 1: a next ticket on another day ("Tomorrow · 10:00") keeps its day on a small line of its
// own, so only the time is large and the name keeps its room: no word breaks, the name at least half the width.
const wordsSplit = (page, sel) => page.evaluate((sel) => {
  const el = document.querySelector(sel);
  const out = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    for (const m of n.data.matchAll(/\S+/g)) {
      const r = document.createRange();
      r.setStart(n, m.index);
      r.setEnd(n, m.index + m[0].length);
      if (r.getClientRects().length !== 1) out.push(m[0]);
    }
  }
  return out;
}, sel);
for (const width of [390, 320]) {
  cases.push({
    name: "Tickets at " + width + ", the next ticket tomorrow: the day on a small line of its own, the name whole and at least half the width",
    viewport: { width, height: 844 },
    async run({ page }) {
      await ready(page, "2026-12-28T23:00:00");
      await page.click('#nav [data-tab="tickets"]');
      await until(() => page.evaluate(() => !!document.querySelector("#pcWin .pc-title")), "the next ticket draws");
      await ended(page, "#vTickets", "Tickets");
      assert.equal(await page.$eval("#pcWin .pc-title", (n) => n.textContent), "Walking tour");
      assert.equal(await page.$eval("#pcWin .pc-kind", (n) => n.textContent), "TicketTomorrow · 10:00", "the words are the same");
      assert.deepEqual(await wordsSplit(page, "#pcWin .pc-title"), [], "no word of the name breaks");
      const r = await page.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect();
        const title = box("#pcWin .pc-title"), body = box("#pcWin .pc-tb");
        const range = document.createRange();
        range.selectNodeContents(document.querySelector("#pcWin .pc-title"));
        return { titleW: title.width, bodyW: body.width, lines: range.getClientRects().length };
      });
      assert.ok(r.titleW >= r.bodyW * 0.45, "the name has about half the width or more: " + JSON.stringify(r));
      assert.equal(r.lines, 1, "a short name on one line: " + JSON.stringify(r));
      await shot(page, "tickets-tomorrow", width);
    },
  });
}

// Review of fca2e60, item 4: the booking sheet keeps its counterfoil's time; hiding the to-do's numbers must not
// empty the booking slip's left column.
cases.push({
  name: "the booking sheet's left column prints the time (the to-do's hidden numbers stay on the to-do)",
  async run({ page }) {
    await ready(page, "2026-12-29T09:00:00");
    const id = sid("2026-12-29", 1);
    // The stop's own page over Days (lane D's), then its booking slip.
    await page.locator('#rail .r[data-id="' + id + '"] .r-b').dispatchEvent("click");
    const slip = '#stopPage .sp-in[data-id="' + id + '"] .r-bk';
    await page.locator(slip).waitFor();
    await page.locator(slip).click();
    await until(() => page.evaluate(() => { const s = document.getElementById("bks"); return !!s && s.classList.contains("is-open"); }), "the booking sheet opens");
    await ended(page, "#bks", "the booking sheet");
    const r = await page.evaluate(() => {
      const no = document.querySelector("#bks .rv-stub .rv-no");
      return { drawn: no.getClientRects().length > 0, text: no.textContent, w: Math.round(no.getBoundingClientRect().width) };
    });
    assert.equal(r.text, "16:00");
    assert.ok(r.drawn && r.w > 0, "the time prints in the left column: " + JSON.stringify(r));
    await shot(page, "booking-sheet", 390);
  },
});

// Review of fca2e60, item 5: no solid band on a held-up document; "Not yours" on someone else's code stays
// clearly red (its band is the owner's pick #142 A, so it stays, in that red), whatever ink the look's accent takes.
const bandOf = (page, sel) => page.evaluate((sel) => {
  const cs = getComputedStyle(document.querySelector(sel));
  return { bg: cs.backgroundColor, img: cs.backgroundImage };
}, sel);
const clearlyRed = (c) => { const m = c.match(/\d+/g).map(Number); return m[0] >= 150 && m[1] <= 40 && m[2] <= 50; };
cases.push({
  name: "a document held up: its band is print on the sheet, not a solid band",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00", { papers: [{ id: "paperp3INS01", kind: "insurance", title: "Travel insurance" }] });
    await page.click('#nav [data-tab="tickets"]');
    await until(() => visible(page, "#ppSlip"), "the Documents slip");
    await page.click("#ppSlip");
    await atRest(page, "#papers", { message: "the papers sheet opens" });
    await page.locator("#papers .pp-r").first().click();
    await until(() => page.evaluate(() => !!document.querySelector("#tix .tstub.is-doc")), "the document is held up");
    await ended(page, "#tix", "the document");
    assert.deepEqual(await bandOf(page, "#tix .tstub.is-doc .stub-band"), { bg: "rgba(0, 0, 0, 0)", img: "none" }, "no solid band");
    await shot(page, "document", 390);
  },
});
cases.push({
  name: "someone else's code held up: Not yours stays clearly red, in the band and on the name's line",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    await page.click('#nav [data-tab="tickets"]');
    await until(() => page.evaluate(() => !!document.querySelector("#vTickets .pc-show")), "the pass case draws");
    await ended(page, "#vTickets", "Tickets");
    await page.click("#vTickets .pc-show");
    await until(() => page.evaluate(() => !!document.querySelector("#tix .tstub")), "the ticket is held up");
    await ended(page, "#tix", "the ticket");
    await page.locator("#tix .who3 button", { hasText: "Aron" }).click();
    // At rest on Aron's page: the pager has stopped and the band names him.
    // (Read from here: the page's clock is held, so its own timers wait.)
    let last = -1;
    await until(async () => {
      const at = await page.evaluate(() => { const pp = document.querySelector("#tix .pp"); return pp && document.querySelector("#tix .tstub.ot-a .ot-not") ? pp.scrollLeft : -1; });
      const still = at > 0 && at === last;
      last = at;
      return still;
    }, "Aron's code is in view, at rest");
    const r = await page.evaluate(() => ({
      band: getComputedStyle(document.querySelector("#tix .tstub.ot-a .stub-band")).backgroundColor,
      not: document.querySelector("#tix .ot-not").textContent,
      line: getComputedStyle(document.querySelector("#tix .stub-who .wh-head small.is-not")).color,
      lineText: document.querySelector("#tix .stub-who .wh-head small.is-not").textContent,
    }));
    assert.equal(r.not, "Not yours");
    assert.match(r.lineText, /not yours/);
    assert.ok(clearlyRed(r.band), "the warning band is clearly red: " + JSON.stringify(r));
    assert.ok(clearlyRed(r.line), "the name's line is clearly red: " + JSON.stringify(r));
    await shot(page, "not-yours", 390);
  },
});

// v14 run 51149890643, polish > 320x568 all-days: the main thing's leader ran past its head and was hidden, so the
// head scrolled (284 > 250) and read as clipped. Now nothing runs past a head; the leader still prints, 18 px or more.
cases.push({
  name: "All days at 320: no head runs past its own width; each with a time still has its leader",
  viewport: { width: 320, height: 568 },
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    await page.evaluate(() => document.getElementById("allDaysKey").click());
    await atRest(page, "#allDays", { message: "All days opens" });
    await ended(page, "#allDays", "All days");
    const r = await page.evaluate(() => [...document.querySelectorAll("#allDaysList .ad-hd")].map((h) => ({
      text: h.textContent,
      over: h.scrollWidth - h.clientWidth,
      leader: h.querySelector("small") ? parseFloat(getComputedStyle(h, "::after").width) : null,
      timeIn: h.querySelector("small") ? h.querySelector("small").getBoundingClientRect().right <= h.getBoundingClientRect().right + 0.5 : true,
    })));
    assert.ok(r.length >= 7 && r.some((x) => x.leader !== null), JSON.stringify(r));
    assert.deepEqual(r.filter((x) => x.over > 1 || !x.timeIn), [], "nothing runs past a head");
    assert.deepEqual(r.filter((x) => x.leader !== null && !(x.leader >= 18)), [], "a leader of 18 px or more to each time");
  },
});

// v14 run 51202551509: with money showing, Settings has the payment address row, a block and not a grid; its leader was
// one long line of type and made the sheet 998 px wide. Money is off in the shipped app, so the cases above never saw it.
cases.push({
  name: "Settings at 320 with money showing: the payment row has no leader and the sheet does not scroll sideways",
  viewport: { width: 320, height: 568 },
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00", { money: true });
    await page.click("#youBtn");
    await atRest(page, "#you", { message: "Settings opens" });
    await ended(page, "#you", "Settings");
    const r = await page.evaluate(() => {
      const you = document.getElementById("you"), col = you.querySelector(".set-r.set-col");
      return { shown: col.getClientRects().length > 0, before: getComputedStyle(col, "::before").content, over: you.scrollWidth - you.clientWidth,
        out: [...you.querySelectorAll(".set-r")].filter((n) => n.getClientRects().length && n.getBoundingClientRect().right > innerWidth + 0.5).map((n) => n.id || n.className) };
    });
    assert.deepEqual(r, { shown: true, before: "none", over: 0, out: [] });
    await shot(page, "settings-money", 320);
  },
});

// Review of fca2e60, item 6 (Mo: no near-black): no filled key, bar or box in near-black on the Tickets tab (the ride's
// seat box, Show ticket), the ride card, the driver's card and Add tickets (Links: links.e2e); each takes the day's ink.
// Near-black: a fill at half strength or more whose every channel is under 70 (the darkest day ink reaches 90).
const nearBlack = (page, sel) => page.evaluate((sel) => {
  const out = [];
  for (const e of document.querySelectorAll(sel + ", " + sel + " *")) {
    const r = e.getBoundingClientRect();
    if (r.width < 8 || r.height < 8 || e.closest("img, svg, canvas, .code, .seal")) continue;
    const cs = getComputedStyle(e);
    if (cs.visibility === "hidden" || cs.display === "none") continue;
    const m = cs.backgroundColor.match(/[\d.]+/g);
    if (!m) continue;
    // color(srgb r g b / a) gives 0 to 1; rgb() gives 0 to 255.
    const k = cs.backgroundColor.startsWith("color(") ? 255 : 1;
    const [R, G, B] = m.slice(0, 3).map((x) => Number(x) * k);
    const A = m[3] === undefined ? 1 : Number(m[3]);
    if (A >= 0.5 && Math.max(R, G, B) < 70) out.push((e.id ? "#" + e.id : "." + String(e.className).trim().split(/\s+/).join(".")) + " " + cs.backgroundColor);
  }
  return out;
}, sel);
const RIDE = "board=Lakeshore 123 Northport; en=Lakeshore 123 for Northport; kind=train; from=Central; to=Northport; arr=10:40; track=24; car=7; seats=1A Mika, 1B Aron; gate=card";
cases.push({
  name: "no near-black: the Tickets tab with a ride, the ride card, the driver's card and Add tickets fill in the day's ink",
  async run({ page }) {
    await ready(page, "2026-12-28T09:00:00", { rides: { [sid("2026-12-28", 0)]: RIDE } });
    const found = {};
    // Tickets: the ride's window, its seat box and Show ticket.
    await page.click('#nav [data-tab="tickets"]');
    await page.locator("#pcWin .pc-tk.is-ride").waitFor();
    await ended(page, "#vTickets", "Tickets");
    found.tickets = await nearBlack(page, "#vTickets");
    // The ride card held up.
    await page.locator("#pcWin .pc-tk.is-ride").click();
    await page.locator("#tix .rd").waitFor();
    await ended(page, "#tix", "the ride card");
    found.ride = await nearBlack(page, "#tix .rd");
    await page.locator("#tix [data-close]").first().click();
    await until(async () => !(await visible(page, "#tix")), "the ride card goes");
    // The driver's card, from the hotel card.
    await page.click('#nav [data-tab="days"]');
    await ended(page, "#vDays", "Days");
    await page.dispatchEvent("#rail .tk.is-today .tk-stay", "click");
    await atRest(page, "#stay", { message: "the hotel card opens" });
    await page.click("#stay .drv");
    await until(() => visible(page, "#driver"), "the driver's card opens");
    await ended(page, "#driver", "the driver's card");
    found.driver = await nearBlack(page, "#driver");
    await page.click("#driver .dc-top button");
    await until(async () => !(await visible(page, "#driver")), "the driver's card goes");
    await page.click("#stayDone");
    await atRest(page, "#stay", { open: false, message: "the hotel card closes" });
    // Add tickets (one made-up picture, so its big Add key draws) and Links, from Settings. Add tickets waits on timers.
    await page.clock.resume();
    await page.click("#youBtn");
    await atRest(page, "#you", { message: "Settings opens" });
    await page.dispatchEvent("#setBulk", "click");
    await atRest(page, "#bulk", { message: "Add tickets opens" });
    await page.setInputFiles("#bulkFiles", [{ name: "T001 coffee.png", mimeType: "image/png", buffer: pngBytes(300, 300, 77) }]);
    await until(() => visible(page, "#bulkPunch"), "the Add key draws", 20000);
    // The Add key waits for a sorted file; read its ready look by lifting disabled for the read alone.
    found.bulk = await page.evaluate(() => { const b = document.getElementById("bulkPunch"); const was = b.disabled; b.disabled = false; const c = getComputedStyle(b).backgroundColor; b.disabled = was; return c; })
      .then(async (c) => { const m = c.match(/[\d.]+/g).map(Number); return (Math.max(m[0], m[1], m[2]) < 70 ? ["#bulkPunch " + c] : []).concat(await nearBlack(page, "#bulk")); });
    await page.click("#bulkTop");
    await atRest(page, "#bulk", { open: false, message: "Add tickets closes" });
    // Links: in links.e2e, which opens it on the owner's phone with personal links.
    assert.deepEqual(found, { tickets: [], ride: [], driver: [], bulk: [] });
  },
});

// Review of fca2e60, item 7: 44 px to touch, at least, for This phone's Done, Add tickets' person keys and its links.
const small44 = async (page, sel) => (await touchBoxes(page, sel)).filter((x) => x.w < 44 || x.h < 44);
cases.push({
  name: "44 px to touch: This phone's Done, Add tickets' person keys and its links",
  async run({ page }) {
    await ready(page, "2026-12-28T09:00:00");
    await page.clock.resume(); // Add tickets waits on timers
    await page.click("#youBtn");
    await atRest(page, "#you", { message: "Settings opens" });
    await until(() => visible(page, "#setPhone"), "the This phone row");
    await page.evaluate(() => document.getElementById("setPhone").scrollIntoView({ block: "center" }));
    await page.click("#setPhone");
    await atRest(page, "#rdy", { message: "This phone opens" });
    const found = { done: await small44(page, "#rdyDone") };
    await page.click("#rdyDone");
    await atRest(page, "#rdy", { open: false, message: "This phone closes" });
    if (!(await visible(page, "#you"))) { await page.click("#youBtn"); await atRest(page, "#you", { message: "Settings opens" }); }
    await page.dispatchEvent("#setBulk", "click");
    await atRest(page, "#bulk", { message: "Add tickets opens" });
    found.startLinks = await small44(page, "#bulk .ba-link");
    await page.setInputFiles("#bulkFiles", [{ name: "T001 coffee.png", mimeType: "image/png", buffer: pngBytes(300, 300, 78) }]);
    // No list, so the file comes as a card asking which stop: the first one offered, then it is a line.
    found.cardLinks = await small44(page, "#bulk .ba-link");
    await until(() => page.evaluate(() => !!document.querySelector("#bulk .ba-card .ba-opts > button")), "the file's card", 20000);
    await page.locator("#bulk .ba-card .ba-opts > button").first().click();
    await until(() => page.evaluate(() => !!document.querySelector('#bulk [data-act="untie"]')), "sorted", 20000);
    await page.click('#bulk [data-act="untie"]'); // Ungroup: the file's own line
    await until(() => page.evaluate(() => !!document.querySelector("#bulk .ba-lb")), "the file's line", 20000);
    await page.locator("#bulk .ba-lb").first().click();
    await until(() => page.evaluate(() => document.querySelectorAll("#bulk .ba-for button").length >= 2), "the person keys");
    found.keys = await small44(page, "#bulk .ba-for button");
    found.links = await small44(page, "#bulk .ba-link");
    assert.ok(await page.evaluate(() => document.querySelectorAll("#bulk .ba-link").length > 0), "a link is drawn");
    assert.deepEqual(found, { done: [], startLinks: [], cardLinks: [], keys: [], links: [] });
  },
});

// PART3_ONLY=<words>[|<words>…] runs only the cases whose name holds any of them (while one sheet is being drawn).
module.exports = process.env.PART3_ONLY ? cases.filter((c) => process.env.PART3_ONLY.split("|").some((w) => c.name.includes(w))) : cases;
