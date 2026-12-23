/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The surfaces of Days are named once (css/look-sunday.css :root) and every rule that paints them reads
// the name: the owner is picking new values for them, which then change in that one place.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../css/look-sunday.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const TOKENS = ["--ground", "--page", "--head-bg", "--bar", "--next-bg", "--next-ink", "--next-rule", "--sec-head", "--sec-gap",
  "--card-m", "--card-bg", "--card-rule", "--card-rule-2", "--card-rule-in", "--card-rule-gap", "--next-bleed", "--next-frame"];
const rule = (sel) => {
  const at = css.indexOf("\n" + sel + "{");
  assert.ok(at >= 0, sel + " is in the sheet");
  return css.slice(at, css.indexOf("}", at));
};

// The tokens that take the day's ink (menu B): they read --spot, so they are set where it is (each day's page, the
// stop's page, the Days view, the edition and the transfer layers), in one day-scoped block; the rest in :root.
const DAY_SCOPE = ".pg,#stopPage,#vDays,.ed-lay,.x-lay{";
const DAY_TOKENS = ["--card-bg", "--card-rule", "--card-rule-2", "--next-bg", "--next-rule", "--sec-head"];
const block = (head) => {
  const at = css.indexOf(head);
  assert.ok(at >= 0, head + " is in the sheet");
  return css.slice(at, css.indexOf("}", at));
};

test("each surface token is defined once: in the look's :root, or (those in the day's ink) in the day-scoped block", () => {
  const root = block(":root{");
  const day = block("\n" + DAY_SCOPE);
  for (const t of TOKENS) {
    assert.equal((css.match(new RegExp("(^|[;{\\s])" + t + ":", "g")) || []).length, 1, t + " defined once");
    const where = DAY_TOKENS.includes(t) ? day : root;
    assert.ok(new RegExp("(^|[;{\\s])" + t + ":").test(where), t + " is in " + (DAY_TOKENS.includes(t) ? "the day-scoped block" : ":root"));
  }
  // The block sets the day's ink from the page's --spot, the house's when there is none, and the view from the day on screen.
  assert.match(day, /--ink-day:var\(--spot, var\(--accent\)\)/);
  assert.match(css, /\n#vDays\{--ink-day:var\(--spot-now, var\(--accent\)\)\}/);
});

test("the rules that paint them read the tokens, not the ink, the red or the tint", () => {
  const next = rule(".r.is-next");
  for (const t of ["--next-bg", "--next-ink", "--next-rule"]) assert.ok(next.includes("var(" + t + ")"), "the next stop reads " + t);
  assert.ok(!/var\(--(ink|red|tint)\)/.test(next), "the next stop bakes in no ink, red or tint");
  assert.ok(rule(".r-nx").includes("var(--next-rule)"));
  assert.ok(rule("#vDays > .bar").includes("var(--head-bg)"));
  assert.ok(rule(".nav").includes("var(--bar)"));
  assert.ok(rule(".tk").includes("background:var(--page)"));
  assert.ok(rule(".tk-lab,.tk-stay-l,.r-ml-l").includes("var(--sec-head)"));
  // The space above the day's sections. Menu B's block of the next ticket (.tk-blk) is drawn with its own margin, a ruled
  // block inside its section; the sheets of stops and Before you go read it (version 16: the day has no title over them).
  assert.ok(rule(".d-part").includes("var(--sec-gap)"));
});

test("the day's card reads its tokens and prints in its day's ink: a stock and a double rule (lane D: the menu's card on its ground)", () => {
  const card = rule(".d-card");
  for (const t of ["--card-m", "--card-bg"]) assert.ok(card.includes("var(" + t + ")"), ".d-card reads " + t);
  const rules = rule(".d-card::before,.d-card::after") + rule(".d-card::after");
  for (const t of ["--card-rule", "--card-rule-2", "--card-rule-in", "--card-rule-gap"]) assert.ok(rules.includes("var(" + t + ")"), "the double rule reads " + t);
  assert.ok(rules.includes("pointer-events:none"), "the rule lets taps through");
  // The card is drawn: its stock is the day's cover and both rules are in the day's ink (none of them "none" or transparent).
  const day = block("\n" + DAY_SCOPE);
  const val = (t) => ((day.match(new RegExp("(^|[;{\\s])" + t + ":([^;]+);")) || [])[2] || "").trim();
  assert.equal(val("--card-bg"), "var(--cover)");
  for (const t of ["--card-rule", "--card-rule-2"]) assert.match(val(t), /^\d+(\.\d+)?px solid var\(--ink-day\)$/, t + " prints a rule in the day's ink");
});

test("the Next block reaches past the rows by --next-bleed and has its side frame from --next-frame", () => {
  const next = rule(".r.is-next");
  assert.ok(/margin:[^;]*var\(--next-bleed\)/.test(next), "its margin reads --next-bleed");
  assert.ok(/padding:[^;]*var\(--next-bleed\)/.test(next), "its words stay on the rows' edge");
  assert.ok(next.indexOf("border-inline:var(--next-frame)") > next.indexOf("border:0"), "the side frame comes after the reset");
});

test("a place's photo is shown as it is: no rule of its frame or picture blends, filters or draws over it (its 0.6 s development aside)", () => {
  assert.ok(!css.includes("photo-ink"), "no ink behind a photo");
  const rules = css.match(/[^{}]*\.ht(-w)?\b[^{}]*\{[^{}]*\}/g).filter((r) => !/\.ht-no\{/.test(r));
  assert.ok(rules.length >= 5);
  for (const r of rules) assert.doesNotMatch(r, /filter:|blend|gradient|::before|::after/, r.trim());
});
