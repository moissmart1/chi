// Version 13, part 3: the other sheets in the newspaper (css/paper-sheets.css). Here, what can be read
// without a browser: All days drawn into the stand-in page, the words that changed on the sheets, and
// the stylesheet's place in the look layer. How the sheets look on screen is tests/e2e/papersheets.e2e.cjs.
// Made-up days, places and people.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { root } from "./stand-in-dom.mjs";
const { mountAllDays } = await import("../js/views/alldays.js");

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const css = (() => {
  try {
    return read("css/paper-sheets.css").replace(/\/\*[\s\S]*?\*\//g, "");
  } catch {
    return ""; // no such sheet: its own test below says so
  }
})();

// The trip on Mon Dec 28, 2037 at noon (the trip's zone is the phone's here: no trip row).
const NOW = Date.UTC(2037, 11, 28, 17, 0);
const state = {
  status: "ready",
  days: [
    { date: "2037-12-26", city: "Home → Old Town", title: "Arrive" },
    { date: "2037-12-27", city: "Old Town", title: "A museum + a walk", main: "The museum, then the river" },
    { date: "2037-12-28", city: "Lake Side", title: "" },
    { date: "2037-12-29", city: "", title: "" },
  ],
  stops: [{ id: "s28a", date: "2037-12-28", time: "10:00", title: "The glass house", fixed: true }],
  tickets: [],
};
const store = { state, subscribe() {} };
const all = mountAllDays(root, store, { clock: { now: () => NOW } });
all.open();
const sheet = root.querySelector("#allDays");
const rows = sheet.querySelectorAll(".ad-row");
const t = (n) => (n ? n.textContent : null);

test("All days: each day is a row with its date where a stop's time would be; no day tag, no colour bar", () => {
  assert.equal(rows.length, 4);
  assert.equal(sheet.querySelectorAll(".num").length, 0, "no D 01 tags");
  assert.deepEqual(rows.map((r) => r.children[0].className), ["ad-d", "ad-d", "ad-d", "ad-d"]);
  assert.deepEqual(rows.map((r) => t(r.querySelector(".ad-d small"))), ["Sat", "Sun", "Mon", "Tue"]);
  assert.deepEqual(rows.map((r) => t(r.querySelector(".ad-d b"))), ["Dec 26", "Dec 27", "Dec 28", "Dec 29"]);
  assert.equal(rows[0].querySelector(".ad-d").at["aria-hidden"], "true", "the row's own name says the date");
});

test("All days: the main thing over the city; a journey's arrow in red; a day with nothing leads with its city", () => {
  assert.equal(t(rows[0].querySelector(".ad-hd")), "Arrive");
  assert.equal(t(rows[0].querySelector(".ad-sub")), "Home → Old Town");
  assert.equal(t(rows[0].querySelector(".ad-arr")), "→");
  assert.equal(t(rows[1].querySelector(".ad-hd")), "The museum, then the river");
  assert.equal(t(rows[1].querySelector(".ad-sub")), "Old Town");
  assert.equal(t(rows[2].querySelector(".ad-hd")), "The glass house10:00");
  assert.equal(t(rows[2].querySelector(".ad-hd small")), "10:00");
  // No line, no stop, no title: the city is the line, said once.
  assert.equal(t(rows[3].querySelector(".ad-hd")), "Tue Dec 29");
  assert.equal(rows[3].querySelector(".ad-sub"), null);
  assert.equal(t(rows[2].querySelector(".ad-sub")), "Lake Side");
});

test("All days: today says so and is the current date; a day gone says used and keeps its class (never faded by the sheet)", () => {
  assert.equal(t(rows[2].querySelector(".ad-st")), "today");
  assert.equal(rows[2].at["aria-current"], "date");
  assert.deepEqual(rows.map((r) => t(r.querySelector(".ad-st"))), ["used", "used", "today", null]);
  assert.equal(rows[0].at["aria-label"], "Day 1, Saturday December 26, Home → Old Town. Arrive. Used.");
  assert.equal(rows[3].at["aria-label"], "Day 4, Tuesday December 29.");
});

test("the sheets that only show say Close; the ones that change things say Done", () => {
  assert.equal(t(sheet.querySelector("#allDaysDone")), "Close");
  assert.match(read("js/views/staycard.js"), /id="stayDone">Close</);
  assert.match(read("js/views/you.js"), /id="youDone">Done</);
});

test("a ticket held up: Your ticket, and one plain line while the screen stays on", async () => {
  const src = read("js/views/stub.js");
  assert.equal(/Out of the case|Screen stays on while/.test(src), false);
  assert.match(src, /: "Your ticket"\), back\)/);
  const { SCREEN_ON } = await import("../js/views/stub.js");
  assert.equal(SCREEN_ON, "The screen stays on while this is open.");
});

test("To-do's title is Before you go, not the reservation pad's", () => {
  const src = read("js/views/todos.js");
  assert.match(src, /el\("i", "", "Before you go"\)/);
  assert.equal(/Reservation slips/.test(src), false);
});

test("the stylesheet is the look layer's last, cached with the shell, and dropped with the look in the browser tests", () => {
  const html = read("index.html");
  const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1]);
  assert.deepEqual(links.slice(-2), ["css/look-sunday.css", "css/paper-sheets.css"]);
  assert.match(read("sw.js"), /"css\/look-sunday\.css",\n {2}"css\/paper-sheets\.css",/);
  const helpers = read("tests/e2e/helpers.cjs");
  assert.match(helpers, /look-sunday\|paper-sheets/);
});

test("the stylesheet never styles the placemat, never adds a colour of its own, and never draws the old props", () => {
  assert.ok(css.length > 1000, "css/paper-sheets.css is there");
  assert.equal(/#book\b/.test(css), false);
  // Print only (Mo's rule, the sunday case "no drawn objects"): no gradient anywhere; a leader is a flat colour under the dot mask (below).
  assert.equal(/gradient\(/.test(css.replace(/\/\*[\s\S]*?\*\//g, "")), false, "no gradient");
  const mat = read("css/placemat.css");
  const own = [...new Set(mat.match(/\.bk-[\w-]+/g))];
  assert.ok(own.length > 20);
  assert.deepEqual(own.filter((c) => new RegExp("\\" + c + "(?![\\w-])").test(css)), []);
  // No hex colour outside the token block (its values: the token test below).
  assert.deepEqual(css.replace(/:root,[^{}]*\{[^}]*\}/, "").match(/#[0-9a-f]{3,6}\b(?![\w-])/gi) || [], []);
  assert.match(css, /\.sheet:where\([^)]*\)\.is-open\{box-shadow:0 -10px 30px -12px var\(--ps-shade\)\}/);
  assert.match(css, /\.scrim:where\([^)]*\)\{background:var\(--ps-scrim\)\}/);
  // No dotted rule, no notch mask, no turned stamp is drawn (they are only taken away). Dashed: only the two
  // state marks the owner picked on Tickets (#125 A), the window of a ticket still to come and one not on the phone.
  assert.equal(/\bdotted\b/.test(css), false);
  const dashed = [...css.matchAll(/([^{}]+)\{[^}]*\bdashed\b[^}]*\}/g)].map((m) => m[1].trim());
  assert.deepEqual(dashed, [".pc-tk.is-later .pc-th0", ".pc-pk.is-needs"]);
  assert.equal(/mask:(?!none|var\(--ps-dots\) 0 100%\/6px 4px repeat-x)/.test(css), false); // the leaders' dots only
  assert.equal(/rotate\(/.test(css), false);
  // A thing that has passed is not faded: no opacity under 1 except a pressed key's .8 and a disabled key's .35.
  // (The held ticket's rise starts from 0: a keyframe, not a state.)
  const still = css.replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
  assert.match(css, /@keyframes tear\{/);
  const ops = [...still.matchAll(/opacity:([\d.]+)/g)].map((m) => Number(m[1]));
  assert.deepEqual([...new Set(ops)].sort(), [0.35, 0.5, 0.8, 1]); // .5: the leader's dots (decoration)
});

test("the sheets part 3 owns write ↗ in text presentation (↗ + U+FE0E), so iOS never draws it as a blue emoji box", () => {
  const files = ["js/views/alldays.js", "js/views/staycard.js", "js/views/compass.js", "js/views/passcase.js", "js/views/stub.js", "js/views/links.js", "js/views/you.js", "js/views/todos.js", "js/views/mealsheet.js"];
  const bare = [];
  let seen = 0;
  for (const f of files) {
    read(f).split("\n").forEach((line, i) => {
      if (/^\s*(\/\/|\*)/.test(line)) return; // comments are not drawn
      for (const m of line.matchAll(/↗/g)) {
        const after = line.slice(m.index + 1, m.index + 7);
        if (after.startsWith("\\uFE0E") || after.startsWith("\uFE0E")) seen++;
        else bare.push(f + ":" + (i + 1));
      }
    });
  }
  assert.deepEqual(bare, []);
  assert.ok(seen >= 6, "the arrows are there, written the text way: " + seen);
});

test("the sheet rules reach part 3's sheets only: All days, Settings, the hotel card (and its compass), Links, To-do, Tickets, a ticket held up, a meal's picks", () => {
  // #driver, #bulk and #rdy: their filled keys take the day's ink, their keys 44 px to touch (review of fca2e60, items 6 and 7).
  const PART3 = /#allDays|#you\b|\.stay\b|\.lk\b|#vBefore|#vTickets|#tix\b|#meal\b|\.compass|#driver\b|#bulk\b|#rdy\b|#(?:allDays|you|stay|compass|lk|before)Scrim/;
  // Classes only part 3's views draw (js/views/alldays|staycard|compass|passcase|stub|links|you|todos.js and the To-do page).
  const OWN = /\.(?:ad|sy|cp|pc|bw|rv|en|drv|bk|tstub|stub|set|lk|who3|oa|tear)(?:-[\w-]+)?\b/;
  const loose = [];
  const flat = css.replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "").replace(/:root,[^{}]*\{[^}]*\}/, "");
  for (const m of flat.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
    const sel = m[1].trim();
    if (sel.startsWith("@")) continue;
    for (const one of sel.split(/,(?![^()]*\))/)) if (!PART3.test(one) && !OWN.test(one)) loose.push(one.trim());
  }
  assert.deepEqual(loose, []);
  // The shared sheet rules are scoped by a list, never by a bare .sheet, .sheet-top or .scrim.
  assert.equal(/(?:^|[},\s])\.(?:sheet|scrim)(?=[\s{.,:>])(?!:where)/m.test(flat.replace(/\.sheet\.(?:stay|lk)\b|#meal\.sheet\b/g, "")), false);
});

// One dot of a leader: the Days leader's own (.r-n::after, css/look-sunday.css).
const DOTS = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='4'%3E%3Ccircle cx='3' cy='2' r='.9'/%3E%3C/svg%3E")`;

// v14 run 51202551509: the leaders were 160 full stops on one line, and where one was laid out as text (the payment
// row in Settings, a block) it made the sheet 998 px wide on a 320 px phone. A leader has no text in it.
test("a leader is the Days leader's dots under a mask, never a run of printed dots, and only on a row laid out as a grid", () => {
  const drawn = [...css.matchAll(/([^{}]+::?(?:before|after)[^{}]*)\{([^}]*)\}/g)].map((m) => [m[1].trim(), m[2]]);
  assert.ok(drawn.length >= 10);
  const runs = drawn.filter(([, body]) => [...body.matchAll(/content:\s*(["'])(.*?)\1/g)].some((m) => /(?:(?:[.\u00b7\u2022\u2024-\u2026\u22c5]|\\0*(?:b7|2022|202[4-6]|22c5|2e)\s?)\s*){4,}/i.test(m[2])));
  assert.deepEqual(runs.map(([sel]) => sel), [], "no run of dots as text");
  const leaders = drawn.filter(([, body]) => body.includes("var(--ps-dots)"));
  assert.equal(leaders.length, 7, "All days, the hotel card, the next ticket, the other tickets, a ticket held up, Settings, a meal's picks");
  for (const [sel, body] of leaders) {
    assert.match(body, /content:"";/, sel);
    assert.match(body, /background:currentColor;-webkit-mask:var\(--ps-dots\) [^;]+;mask:var\(--ps-dots\) /, sel);
    assert.match(body, /grid-row:\d;grid-column:\d;/, sel + " sits in its row's own column");
  }
  assert.ok(leaders.some(([sel]) => sel === "#you .set-r:not(.set-col)::before"), "none on Settings' payment row, which is a block");
  assert.ok(read("css/look-sunday.css").includes("mask:" + DOTS + " 0 100%/6px 4px repeat-x"), "the same dot as the Days leader");
});

test("the sheets take every colour from one token block (the menu card's), the day's ink from --spot, so a new pick is values only", () => {
  const blocks = css.match(/:root,[^{}]*\{[^}]*\}/g) || [];
  assert.equal(blocks.length, 1, "one token block, on the root and on each sheet that carries --spot");
  assert.equal(css.match(/:root[^{]*\{/)[0], ":root,#allDays,#allDays .ad-row,#you,.stay,.lk,#vTickets,#vBefore,#tix,#meal,#driver,#bulk{");
  const tokens = Object.fromEntries([...blocks[0].matchAll(/(--ps-[\w-]+):([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  assert.deepEqual(tokens, {
    "--ps-spot": "var(--spot, var(--ink))",
    "--ps-ground": "var(--ground)",
    "--ps-house": "var(--bg)",
    "--ps-ivory": "#FFFEF8",
    "--ps-sheet": "#FDFAF1",
    "--ps-cover": "color-mix(in srgb, var(--ps-spot) 15%, var(--ps-ivory))",
    "--ps-tint": "color-mix(in srgb, var(--ps-spot) 26%, var(--ps-ivory))",
    "--ps-sheet-edge": "color-mix(in srgb, var(--ps-spot) 45%, transparent)",
    "--ps-head": "var(--ps-house)",
    "--ps-head-rule": "var(--ps-spot)",
    "--ps-line": "var(--ink)",
    "--ps-rule": "var(--hair)",
    "--ps-block": "var(--ps-tint)",
    "--ps-block-bar": "var(--ps-spot)",
    "--ps-key": "var(--ps-spot)",
    "--ps-on-ink": "var(--ps-sheet)",
    "--ps-text": "var(--ink)",
    "--ps-text2": "var(--ink2)",
    "--ps-muted": "var(--muted)",
    "--ps-done": "#6A6156",
    "--ps-accent": "var(--ps-spot)",
    "--ps-warn": "var(--warn)",
    "--ps-alarm": "#A8151B",
    "--ps-code": "#FFFFFF",
    "--ps-shade": "rgba(21,18,14,.35)",
    "--ps-scrim": "rgba(21,18,14,.42)",
    "--ps-dots": DOTS,
  });
  const rules = css.replace(blocks[0], "");
  // Below the block: no look colour by name, no raw colour, no token that is not in the block.
  assert.deepEqual(rules.match(/var\(--(?:bg|tint|ink|ink2|red|accent|hair|muted|warn|ok|spot|ground)\)/g) || [], []);
  assert.deepEqual(rules.match(/rgba?\(|color-mix\(|\b(?:white|black)\b(?!-)/g) || [], []);
  const used = [...new Set(rules.match(/--ps-[\w-]+/g))];
  assert.deepEqual(used.filter((t) => !(t in tokens)), []);
  // A colour property names a --ps- token or nothing of its own (transparent, currentColor, none); the leader's
  // dots are drawn in currentColor.
  const loose = [...rules.matchAll(/(?:^|[;{])\s*((?:background(?:-color)?|color|border(?:-[a-z]+)*?-color|fill|stroke|outline-color)):([^;}]+)/g)]
    .filter((m) => !/var\(--ps-|^\s*(?:transparent|currentColor|none|inherit)\s*$/.test(m[2]))
    .map((m) => m[1] + ":" + m[2]);
  assert.deepEqual(loose, []);
  // Nothing is filled with the black: fills are the papers, the cover, the tint, the ink's keys and bars, the code's white.
  const fills = [...rules.matchAll(/([^{}]+)\{[^}]*\bbackground(?:-color)?:[^;}]*var\((--ps-[\w-]+)\)/g)].map((m) => m[2]);
  assert.deepEqual([...new Set(fills)].filter((t) => /--ps-(?:text|text2|line|muted)$/.test(t)), []);
});

// The rule for one selector as written in the sheet (outside or inside the narrow-phone block).
const ruleIn = (part, sel) => { const m = new RegExp("(?:^|[}\\n])\\s*" + sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\{([^}]*)\\}").exec(part); return m ? m[1] : ""; };
const px = (rule, prop) => { const m = new RegExp("(?:^|;)\\s*" + prop + ":([^;]*)").exec(rule); return m ? m[1].trim() : ""; };

test("Tickets: the first label starts below the frame's top lines, and the words stand clear of the cover band", () => {
  const start = css.indexOf("@media (max-width:349px){", css.indexOf(".pc-foot .pc-slip u{"));
  const narrow = css.slice(start, css.indexOf("\n}", start));
  const all = [["wide", css.slice(css.indexOf(".pc-slot::after{display:none}"), start), 14], ["narrow", narrow, 10]];
  for (const [name, part, inside] of all) {
    const box = ruleIn(part, ".pc-case");
    const band = Number(/(\d+)px var\(--ps-cover\)$/.exec(px(box, "box-shadow"))[1]);
    const pad = px(box, "padding").split(" ").map(parseFloat); // top, sides, bottom
    assert.equal(pad[0], 5, name + ": the frame's 5 px of lines are clear above the first label");
    assert.equal(pad[1] - band, inside, name + ": the words' room inside the white");
    const out = parseFloat(px(ruleIn(part, ".pc-foil"), "margin").split(" ")[1]);
    assert.equal(pad[1] + out, 5, name + ": a label's band starts at the frame's inner line");
    const fold = ruleIn(part, ".pc-foil.pc-fold");
    assert.equal(px(fold, "width"), "calc(100% + " + -2 * out + "px)", name + ": the fold is as wide as the labels");
    assert.equal(px(fold, "margin"), "0 " + out + "px", name);
  }
  assert.equal(px(ruleIn(css, ".pc-case > .pc-foil:first-child"), "margin-top"), "0", "no margin to fall through the case's top");
});

test("Settings: a row's words and leader are centred together, so the dots stay on the words' line in a tall row", () => {
  const rule = ruleIn(css, "#you .set-r,#you .set-col,#you .set-pic");
  assert.equal(px(rule, "min-height"), "46px"); // version 16 (was 58)
  assert.equal(px(rule, "align-content"), "center");
});
