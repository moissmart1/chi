/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The New Year's Extra (look C1): when it is due. Pure: no DOM, no storage.
// Due on New Year's Day between 00:00 and 03:00 on the trip's clock (the
// placemat's New Year window), on a day of the trip, once per phone (the mark
// is the year it was shown). A demo can show it and never marks it. While a
// sheet or another moment is up it waits; after 03:00 it is dropped.

import { TRIP_TZ } from "./trip.js";

const WINDOW_MIN = 3 * 60;

// { date: "YYYY-MM-DD", minutes } on the trip's clock.
export function tripClock(nowMs, tz = TRIP_TZ) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(nowMs));
  const get = (k) => (parts.find((p) => p.type === k) || {}).value || "";
  return { date: get("year") + "-" + get("month") + "-" + get("day"), minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

// "show", "wait" (due, but something is up) or null.
// dates: the trip's days; mark: the year last shown on this phone ("" none).
export function extraDue(nowMs, { dates = [], mark = "", busy = false, demo = false, tz = TRIP_TZ } = {}) {
  const c = tripClock(nowMs, tz);
  if (!c.date.endsWith("-01-01") || c.minutes >= WINDOW_MIN) return null;
  if (!dates.includes(c.date)) return null;
  const year = c.date.slice(0, 4);
  if (!demo && mark === year) return null;
  return busy ? "wait" : "show";
}

// "Happy New Year, Izzah and Mo": everyone, in the trip's order.
export function greetingOf(names) {
  const n = (Array.isArray(names) ? names : []).filter(Boolean);
  if (!n.length) return "Happy New Year";
  const list = n.length === 1 ? n[0] : n.slice(0, -1).join(", ") + " and " + n[n.length - 1];
  return "Happy New Year, " + list;
}

// "It has been 2027 in Toronto for an hour.": only when home is ahead of the trip's clock.
export function homeAheadOf(nowMs, homeTz, homePlace, tz = TRIP_TZ) {
  const off = (zone) => {
    const c = tripClock(nowMs, zone);
    const [y, m, d] = c.date.split("-").map(Number);
    return Date.UTC(y, m - 1, d) / 60000 + c.minutes;
  };
  const ahead = Math.round((off(homeTz) - off(tz)) / 60);
  if (ahead <= 0) return "";
  const year = tripClock(nowMs, homeTz).date.slice(0, 4);
  return "It has been " + year + " in " + homePlace + " for " + (ahead === 1 ? "an hour" : ahead + " hours") + ".";
}
