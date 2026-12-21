/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// Which look is on: the look layer's stylesheet names itself in --look on
// :root (css/look-sunday.css: "sunday"). With no look layer the app is the
// transfer look and this is "". Read where a look draws a moment its own way
// (the new day's edition instead of the punch, the New Year's Extra); never
// to decide whether a thing is shown or can be tapped.

export function lookName(doc = globalThis.document) {
  try {
    if (!doc || !doc.documentElement || typeof getComputedStyle !== "function") return "";
    return getComputedStyle(doc.documentElement).getPropertyValue("--look").trim();
  } catch {
    return "";
  }
}

export const isSunday = (doc) => lookName(doc) === "sunday";
