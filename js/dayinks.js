/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// Each trip day's one ink (the owner's pick, 2026-12-22: the menu card, take B). A day's card, its
// heads, its Next block and its square in the week print in that day's ink; the look reads it as
// --spot on the day's page and square, and --spot-now on the Days view for the day on screen.
// The seven values live here and nowhere else (tests/dayinks.test.js). Keyed by trip day, 1 to 7;
// a longer trip goes round them again.
export const DAY_INKS = Object.freeze({
  1: "#2A4F7C", // lake
  2: "#7A2F52", // mulberry
  3: "#2E5A3F", // bottle
  4: "#8E4119", // rust
  5: "#1F5C63", // teal
  6: "#3B3672", // violet
  7: "#5F5618", // bronze
});
const N = Object.keys(DAY_INKS).length;

// The ink of trip day n (1-based), or "" when n is not a day.
export function dayInk(n) {
  const i = Math.floor(Number(n));
  if (!isFinite(i) || i < 1) return "";
  return DAY_INKS[((i - 1) % N) + 1];
}
