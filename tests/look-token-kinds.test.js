/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// A look may give a base token a new value, never a new kind of value. On 2026-12-22 the look named its sheet
// colour --sheet, which css/base.css already had as an easing: every transition and animation timed by
// var(--sheet) (the sheets' slide-up, the ticket's tear) became invalid and stopped moving. This reads every
// custom property css/base.css sets and fails when a look file sets the same name to another kind of value.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const dir = new URL("../css/", import.meta.url);
const read = (f) => readFileSync(new URL(f, dir), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const LOOKS = readdirSync(dir).filter((f) => /^look-.*\.css$/.test(f) || f === "paper-sheets.css");

// Every "--name:value" in a sheet, split on the semicolons and braces that are not inside brackets or quotes.
export function decls(css) {
  const out = [];
  let depth = 0, quote = "", buf = "";
  const flush = () => {
    const m = /^\s*(--[\w-]+)\s*:\s*([\s\S]+?)\s*$/.exec(buf);
    if (m) out.push([m[1], m[2]]);
    buf = "";
  };
  for (const ch of css) {
    if (quote) { buf += ch; if (ch === quote) quote = ""; continue; }
    if (ch === '"' || ch === "'") { quote = ch; buf += ch; continue; }
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (depth === 0 && (ch === ";" || ch === "{" || ch === "}")) { flush(); continue; }
    buf += ch;
  }
  flush();
  return out;
}

// The kind of a value, by its first word. "any": a value that fits every kind (none, a keyword, another token).
export function kind(value) {
  const v = value.trim().toLowerCase();
  if (/^(none|initial|inherit|unset|normal|auto)$/.test(v) || /^var\(/.test(v)) return "any";
  if (/^(cubic-bezier|steps|linear)\(/.test(v) || /^(ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end)$/.test(v)) return "easing";
  if (/^(inset\s+)?-?[\d.]+(px)?\s+-?[\d.]+(px)?\s+[\d.]+(px)?[\s\S]*(#|rgb|hsl|var\()/.test(v)) return "shadow";
  if (/^(italic\s+|normal\s+)?(\d{3}\s+)?[\d.]+px(\/[\d.]+(px)?)?\s+\S/.test(v) && /(var\(--(f|narrow|head|mono)\)|serif|sans|monospace|["'])/.test(v)) return "font";
  if (/gradient\(/.test(v) || /^url\(/.test(v)) return "image";
  if (/^#[0-9a-f]{3,8}$/.test(v) || /^(rgb|rgba|hsl|hsla|color-mix|color)\(/.test(v) || /^(transparent|currentcolor|black|white)$/.test(v)) return "colour";
  if (/^-?[\d.]+(px|em|rem|%|vh|vw|ms|s|deg)?$/.test(v) || /^(calc|min|max|clamp|env)\(/.test(v) || /^(-?[\d.]+(px|em|rem|%)?\s+){1,3}-?[\d.]+(px|em|rem|%)?$/.test(v)) return "number";
  if (/^-?[\d.]+px\s+(solid|dashed|dotted|double)\s/.test(v)) return "border";
  if (/^["']/.test(v) || /(serif|sans-serif|monospace)\s*$/.test(v)) return "family";
  return "other";
}

export function clashes(baseCss, lookCss) {
  const base = new Map();
  for (const [name, value] of decls(baseCss)) {
    const k = kind(value);
    if (k === "any") continue;
    if (!base.has(name)) base.set(name, new Set());
    base.get(name).add(k);
  }
  const bad = [];
  for (const [name, value] of decls(lookCss)) {
    const k = kind(value);
    if (k === "any" || !base.has(name) || base.get(name).has(k)) continue;
    bad.push(name + ": " + [...base.get(name)].join("/") + " in css/base.css, " + k + " in the look (" + value.slice(0, 40) + ")");
  }
  return [...new Set(bad)];
}

test("the kinds are told apart", () => {
  assert.equal(kind("cubic-bezier(.32,.72,0,1)"), "easing");
  assert.equal(kind("#FDFAF1"), "colour");
  assert.equal(kind("color-mix(in srgb, var(--ink-day) 15%, #FFFEF8)"), "colour");
  assert.equal(kind("10px 8px 0"), "number");
  assert.equal(kind("italic 500 23px/1.1 var(--head)"), "font");
  assert.equal(kind("0 1px 0 rgba(255,255,255,.6)"), "shadow");
  assert.equal(kind("radial-gradient(120% 70% at 30% 0%, rgba(236,160,70,.13), transparent 62%)"), "image");
  assert.equal(kind("none"), "any");
  assert.equal(kind("var(--ink)"), "any");
});

test("the check catches the fault it was written for: a colour named like the base easing", () => {
  assert.deepEqual(clashes(":root{--sheet:cubic-bezier(.32,.72,0,1);--ink:#000}", ":root{--sheet:#FDFAF1;--ink:#241F1A}"),
    ["--sheet: easing in css/base.css, colour in the look (#FDFAF1)"]);
});

test("no look file gives a css/base.css token another kind of value", () => {
  assert.ok(LOOKS.includes("look-sunday.css"));
  const base = read("base.css");
  for (const f of LOOKS) assert.deepEqual(clashes(base, read(f)), [], "css/" + f);
});
