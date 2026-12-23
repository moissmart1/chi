/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// Each trip day has its one ink, in one place (js/dayinks.js), and nothing else in the app names them.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DAY_INKS, dayInk } from "../js/dayinks.js";

test("every day of the week has its ink, a six-figure colour, all different", () => {
  assert.deepEqual(Object.keys(DAY_INKS), ["1", "2", "3", "4", "5", "6", "7"]);
  for (const v of Object.values(DAY_INKS)) assert.match(v, /^#[0-9A-F]{6}$/);
  assert.equal(new Set(Object.values(DAY_INKS)).size, 7);
});

test("a day's ink by its number: day 8 goes round to day 1's; no day, no ink", () => {
  assert.equal(dayInk(1), DAY_INKS[1]);
  assert.equal(dayInk(7), DAY_INKS[7]);
  assert.equal(dayInk(8), DAY_INKS[1]);
  assert.equal(dayInk(12), DAY_INKS[5]);
  for (const x of [0, -1, NaN, null, undefined, "x"]) assert.equal(dayInk(x), "");
});

test("nothing but js/dayinks.js names the seven inks (the look reads --spot and --spot-now)", () => {
  const files = [];
  for (const dir of ["js", "js/views", "css"]) {
    for (const f of readdirSync(new URL("../" + dir + "/", import.meta.url))) if (/\.(js|css)$/.test(f)) files.push(dir + "/" + f);
  }
  files.push("index.html");
  for (const f of files) {
    if (f === "js/dayinks.js") continue;
    const text = readFileSync(new URL("../" + f, import.meta.url), "utf8").toUpperCase();
    for (const [n, v] of Object.entries(DAY_INKS)) assert.ok(!text.includes(v), f + " names day " + n + "'s ink " + v);
  }
});
