/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The look's small effects (look C1, Mo 2026-12-21): when they are due. Pure: no DOM, no storage.
// - isEvening: the lamps are on (B1), from today's sunset until 04:00 the next morning.
// - endMarkDue: the "– 30 –" end mark (B3) closes the last page from that day's last timed stop.

import { TRIP_TZ, TRIP_CENTRE } from "./trip.js";
import { tripClock } from "./extra.js";
import { sunsetAt } from "./sun.js";

const NIGHT_ENDS = 4 * 60; // 04:00: still last night before it
const NO_STOP_MIN = 12 * 60; // a last day with no timed stop: the mark from noon

const minutesOf = (hm) => {
  const m = /^(\d{2}):(\d{2})$/.exec(String(hm || ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

// True from today's sunset on the trip's clock until 04:00 the next morning.
export function isEvening(nowMs, { at = TRIP_CENTRE, tz = TRIP_TZ } = {}) {
  const c = tripClock(nowMs, tz);
  if (c.minutes < NIGHT_ENDS) return true;
  const sun = minutesOf(sunsetAt(c.date, at, tz));
  return sun !== null && c.minutes >= sun;
}

// now: { date, minutes } (js/plan.js tripNow); lastDate: the trip's last day; lastStopMin: that day's
// latest timed stop in minutes, or null/undefined when it has none.
export function endMarkDue(now, lastDate, lastStopMin) {
  if (!now || typeof now.date !== "string" || !lastDate) return false;
  if (now.date > lastDate) return true;
  const at = typeof lastStopMin === "number" && Number.isFinite(lastStopMin) ? lastStopMin : NO_STOP_MIN;
  return now.date === lastDate && now.minutes >= at;
}
