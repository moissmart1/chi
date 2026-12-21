/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// Finding a stop by part of its name or place, from the trip the phone holds
// (so it works with no signal). Pure: no DOM, no storage, no clock of its own.
//
// findStops(state, query, nowMs)
//   -> [{ id, date, time, title, sub, dayNo, line, used, marks }]
// A match is the query (trimmed, two characters or more, case and accents
// folded) inside the title or place of a stop
// that is not deleted and sits on a day of the plan or on its evening before
// (shown as that day's, "Day 1 \u00b7 The evening before"). Results run by date, then in the
// Days screen's order, at most MAX_HITS of them (30 results means 30 or more).
// marks: { title, sub }, each null or the [start, end) of the match in that
// text, so the view can underline it with text nodes and a <mark> element;
// markup is never built from a stop's text.

import { stopsFor, tripNow, minutesOf, stopMin, header, eveBefore } from "./plan.js";

export const MAX_HITS = 30;

// One character at a time, so a position in the folded text is a position in
// the original: accents off, case off, width variants folded.
const MARKS = /[\u0300-\u036f]/g;
function fold(text) {
  let out = "";
  const at = []; // at[i]: where in the original the folded character i came from
  const to = []; // to[i]: where that original character ends
  let i = 0;
  for (const ch of String(text == null ? "" : text)) {
    const f = ch.normalize("NFKD").replace(MARKS, "").toLowerCase();
    for (let k = 0; k < f.length; k++) {
      at.push(i);
      to.push(i + ch.length);
    }
    out += f;
    i += ch.length;
  }
  at.push(i);
  to.push(i);
  return { out, at, to };
}

// [start, end) of the first match of needle in text (original positions), or
// null.
function spot(text, needle) {
  const h = fold(text);
  const k = h.out.indexOf(needle);
  if (k < 0) return null;
  const end = k + needle.length;
  return [h.at[k], h.to[end - 1]];
}

const str = (v) => (typeof v === "string" ? v.trim() : "");

export function findStops(state, query, nowMs) {
  const s = state || {};
  const needle = fold(String(query == null ? "" : query).trim()).out;
  if ([...needle].length < 2) return [];
  const days = (Array.isArray(s.days) ? s.days : []).filter((d) => d && typeof d.date === "string" && d.date);
  const stops = (Array.isArray(s.stops) ? s.stops : []).filter((x) => x && typeof x.id === "string" && x.id && typeof x.date === "string");
  const now = tripNow(s, nowMs);
  const hits = [];
  const group = (day, no, date, label) => {
    for (const stop of stopsFor(stops, date)) {
      const title = str(stop.title);
      const place = str(stop.place);
      const inTitle = spot(title, needle);
      const inPlace = place ? spot(place, needle) : null;
      if (!inTitle && !inPlace) continue;
      const m = stopMin(stop);
      const used = date < now.date || (date === now.date && m !== null && m < now.minutes);
      const lead = label;
      let sub = lead;
      let subMark = null;
      const add = (t, range) => {
        if (range) subMark = [sub.length + 3 + range[0], sub.length + 3 + range[1]];
        sub += " \u00b7 " + t;
      };
      if (place) add(place, inPlace);
      if (used) sub += " \u00b7 used";
      if (m === null) sub += " \u00b7 no time set";
      hits.push({
        id: stop.id,
        date,
        time: m === null ? "" : stop.time,
        title,
        sub,
        dayNo: no,
        line: header(day).colour || "",
        used,
        marks: { title: inTitle, sub: subMark },
      });
      if (hits.length >= MAX_HITS) return true;
    }
    return false;
  };
  const order = days.map((d, i) => ({ day: d, no: i + 1 })).sort((a, b) => (a.day.date < b.day.date ? -1 : a.day.date > b.day.date ? 1 : 0));
  for (const { day, no } of order) {
    const eve = eveBefore(s.eves, day.date);
    if (eve && group(day, no, eve.date, "Day " + no + " \u00b7 The evening before")) return hits;
    if (group(day, no, day.date, "Day " + no)) return hits;
  }
  return hits;
}
