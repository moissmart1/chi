/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The ink a sheet prints in (version 13, the menu card, take B): Settings, To-do, Tickets, All days' head and
// the hotel card print in today's ink; an opened ticket and a meal's picks in their own day's. The seven
// inks live in js/dayinks.js; this only picks the day. Before the trip a sheet prints in the first day's
// ink, after it in the last day's, and on a day the trip skips in the day before it. The look reads the
// result as --spot on the sheet (css/paper-sheets.css, --ps-spot).
import { dayInk } from "../dayinks.js";
import { tripNow } from "../plan.js";

// The ink of `iso` among the trip's `dates` (sorted YYYY-MM-DD), or "" with no dates.
export function inkFor(dates, iso) {
  if (!dates || !dates.length) return "";
  let i = dates.indexOf(iso);
  if (i < 0) {
    i = 0;
    for (let k = 0; k < dates.length; k++) if (iso && dates[k] <= iso) i = k;
  }
  return dayInk(i + 1);
}

const datesOf = (s) => ((s && s.days) || []).map((d) => d.date).filter(Boolean).sort();

// Today's ink, by the trip's clock.
export function todayInk(s, nowMs) {
  const dates = datesOf(s);
  if (!dates.length) return "";
  let today = "";
  try { today = tripNow(s, nowMs).date; } catch { today = ""; }
  return inkFor(dates, today || dates[0]);
}

// The ink of one day of the trip (a ticket's, a meal's).
export function dateInk(s, iso) {
  return inkFor(datesOf(s), iso);
}

// Sets (or clears) --spot on a sheet.
// (A stand-in page without these, as in the unit tests, is left as it is.)
export function paintInk(node, ink) {
  const st = node && node.style;
  if (!st) return;
  if (ink) { if (typeof st.setProperty === "function") st.setProperty("--spot", ink); }
  else if (typeof st.removeProperty === "function") st.removeProperty("--spot");
}
