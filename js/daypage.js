/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The words of a day's page in the newspaper (version 13, the owner's pick C1 "Sunday
// Magazine" in black and red): the kicker over the title, the day's sentence,
// the facts line, the order of stops and meals, the next stop's leave-by line
// and a meal's line. Pure: no DOM, no clock, no storage. Every word comes from
// what the Sheet already has; nothing is made up to fill a gap.

import { minutesOf } from "./plan.js";
import { LABEL as MEAL_LABEL, boxWords } from "./meals.js";

const str = (v) => (typeof v === "string" ? v.trim() : "");
const list = (v) => (Array.isArray(v) ? v : []);
const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const weekday = (date) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date));
  return m ? WEEKDAY[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()] : "";
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// A sentence ends in a full stop, unless it already ends in one of its own.
const stop = (s) => (/[.!?…]$/.test(s) ? s : s + ".");

// The red kicker over the day's title: what kind of day it is, then its weekday.
// index: 0-based in the trip; count: the trip's days; state: dayState (js/plan.js).
// "Arrival day · Saturday", "Going home · Friday", "Today · Monday", else "Tuesday".
export function dayKicker(date, index, count, state) {
  const kind = index === 0 ? "Arrival day" : index === count - 1 && count > 1 ? "Going home" : state === "today" ? "Today" : "";
  return [kind, weekday(date)].filter(Boolean).join(" · ");
}

// A title that already tells a time is not given one again.
const TELLS_TIME = /\b\d{1,2}:\d{2}\b|\b(midnight|noon|midday)\b/i;

// The day's sentence under the title. Days.main when the owner wrote one; else the
// day's title with its plus signs read out ("Lincoln Park + ZooLights + comedy" is
// "Lincoln Park, ZooLights and comedy."), then up to two of its fixed times
// ("ZooLights at 16:30, The Second City at 20:00."). "" when the Sheet has none of it.
export function daySentence(day, stops) {
  const own = str(day && day.main);
  if (own) return stop(cap(own));
  const parts = str(day && day.title).split(/\s*\+\s*/).map(str).filter(Boolean);
  let s = parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1] : parts[0] || "";
  s = s ? stop(cap(s)) : "";
  const fixed = list(stops)
    .filter((x) => x && !x.deleted && x.fixed === true && str(x.title) && minutesOf(x.time) !== null)
    .slice(0, 2)
    .map((x) => (TELLS_TIME.test(str(x.title)) ? str(x.title) : str(x.title) + " at " + x.time));
  if (fixed.length) s = (s ? s + " " : "") + cap(fixed.join(", ")) + ".";
  return s;
}

// The facts line: "5 stops", "3 tickets", "1 booking", the night, and the day's spending
// when Money shows it. tix: { [stopId]: ticketMark } (a booking alone is kind "bk").
// night: "Night 3 of 6", "Home tonight" or "". spent: "US$12.00" or "".
export function dayFacts(stops, tix, night = "", spent = "") {
  const live = list(stops).filter((x) => x && !x.deleted);
  const marks = live.map((x) => (tix && tix[x.id]) || null).filter(Boolean);
  const tickets = marks.filter((m) => m.kind !== "bk").length;
  const bookings = marks.filter((m) => m.kind === "bk").length;
  const n = (k, one, many) => (k === 1 ? "1 " + one : k + " " + many);
  return [
    live.length ? n(live.length, "stop", "stops") : "",
    tickets ? n(tickets, "ticket", "tickets") : "",
    bookings ? n(bookings, "booking", "bookings") : "",
    str(night),
    spent ? spent + " spent" : "",
  ].filter(Boolean);
}

// Where each meal sits among the stops: before the first timed stop at or after
// 08:30, 12:30 and 18:30, at the end when there is none. Stops keep their order.
// A meal with picks and a stop of its own (its title has the meal's word, not only "after dinner",
// "pre-dinner" or "no dinner"; a booked one wins, else the first): its suggestions follow that stop
// ({ meal, after }), and are left out once the stop is booked.
// -> [{ stop } | { meal: entry }] for mealsFor(...) entries that have something to show.
export const MEAL_AT = { breakfast: 510, lunch: 750, dinner: 1110 };
export function daySlots(stops, meals) {
  const all = list(stops);
  const shown = list(meals).filter((e) => e && !e.empty && (e.status ? !!boxWords(e).main : !!(e.picks && e.picks.length)));
  const at = (e) => {
    const i = all.findIndex((s) => s && minutesOf(s.time) !== null && minutesOf(s.time) >= MEAL_AT[e.meal]);
    return i < 0 ? all.length : i;
  };
  const booked = (s) => s.booked === true || str(s.tkRef) !== "";
  const own = new Map();
  for (const e of shown) {
    if (e.status) continue;
    const word = new RegExp("\\b" + e.meal + "\\b", "i");
    const beside = new RegExp("\\b(?:before|after|pre|post|no|not|without)[\\s-]+(?:(?:the|a|an|our|your|my)\\s+)?" + e.meal + "\\b|\\b" + e.meal + "\\s+(?:is\\s+)?not\\s+included\\b", "gi");
    const its = all.filter((x) => x && !x.deleted && word.test(str(x.title).replace(beside, " ")));
    const s = its.find(booked) || its[0];
    if (s) own.set(e, s);
  }
  const out = [];
  for (let i = 0; i <= all.length; i++) {
    for (const e of shown) if (!own.has(e) && at(e) === i) out.push({ meal: e });
    if (i === all.length) break;
    out.push({ stop: all[i] });
    for (const [e, s] of own) if (s === all[i] && !booked(s)) out.push({ meal: e, after: s });
  }
  return out;
}

// A meal's row: { label: "Lunch", name, line } where line is the first pick's order, then
// how far: "Italian beef, dipped. 8 min." A meal that needs no
// pick (with the room, in flight): its word as the name and its time as the line.
// count: "Suggestion" or "2 suggestions" for a meal with picks (the row's right, at the end of its leader, as a
// stop's time; the line under the name leaves it out), else "".
export function mealRow(entry) {
  const w = boxWords(entry);
  const label = MEAL_LABEL[entry.meal] || "";
  if (entry.status) return { label, name: w.main, line: w.sub, count: "" };
  const n = (entry.picks || []).length;
  const count = n > 1 ? n + " suggestions" : n ? "Suggestion" : "";
  const order = str(entry.picks && entry.picks[0] && entry.picks[0].order);
  const sub = w.sub.split(" · ").filter((x) => x && !/^\d+ suggestions$|^suggestion$/i.test(x)).join(", ");
  const line = [order ? order.replace(/[.]$/, "") : "", sub].filter(Boolean).map((x) => stop(x)).join(" ");
  return { label, name: w.main, line, count };
}

// The next stop's leave-by line (js/plan.js nextLine, or hereLine's lead) in two parts:
// the part printed in red after "Next ·" and the time left after it, quieter.
// "Leave by 13:35, in 25 min." -> { main: "Leave by 13:35", rest: "in 25 min" };
// "Next, in 25 min." -> { main: "", rest: "in 25 min" }; "Leave now." -> { main: "Leave now", rest: "" }.
export function leaveParts(lead) {
  const t = str(lead).replace(/\.$/, "");
  if (!t) return { main: "", rest: "" };
  const i = t.indexOf(", ");
  let main = i < 0 ? t : t.slice(0, i);
  const rest = i < 0 ? "" : t.slice(i + 2);
  if (/^next$/i.test(main)) main = "";
  return { main, rest };
}

// The title's two places when the day is a journey: the route ("Toronto", "Chicago"),
// else a city written with an arrow ("Toronto → Chicago"). null for one place.
export function titleRoute(h) {
  if (h && h.route && h.route.fromEn && h.route.toEn) return [h.route.fromEn, h.route.toEn];
  const parts = str(h && h.city).split(/\s*(?:\u2192|->)\s*/).map(str).filter(Boolean);
  return parts.length === 2 ? parts : null;
}

// "$1 USD = C$1.39" from the backend's rate (US dollars to one Canadian dollar), or ""
// with no rate on the phone (never guessed).
export function rateLine(rateToday) {
  const r = Number(rateToday);
  return isFinite(r) && r > 0 ? "$1 USD = C$" + (1 / r).toFixed(2) : "";
}

// The day's parts (lane D, the menu's sheets: the owner's pick, 2026-12-22), each with its head. The set is
// data: another one ({ key, head, from } in minutes past midnight, in order) works the same.
export const DAY_PARTS = Object.freeze([
  Object.freeze({ key: "morning", head: "Morning", from: 0 }),
  Object.freeze({ key: "afternoon", head: "Afternoon", from: 12 * 60 }),
  Object.freeze({ key: "evening", head: "Evening", from: 17 * 60 }),
]);

// A stop with no time (review item 4, 2026-12-22): never under Morning or Evening by where it happens to stand,
// but in a last part of its own.
export const ANY_TIME = Object.freeze({ key: "anytime", head: "Any time" });

// daySlots' slots in their parts: [{ part, slots }] for the parts with something in them, in order. A
// slot goes by its time (a meal with none by its usual hour, MEAL_AT), and a part never goes back to an
// earlier one, so the day's order is never changed. A stop with no time goes in Any time, last, in the
// day's order; any other slot with no time stays with the slot before it. A meal that follows its own
// stop (after) goes by that stop's time, so the two are never parted.
export function dayParts(slots, parts = DAY_PARTS) {
  const out = [];
  const loose = [];
  let at = 0;
  for (const x of list(slots)) {
    const timed = x.stop || x.after;
    const t = timed ? minutesOf(timed.time) : x.meal ? (minutesOf(x.meal.time) ?? MEAL_AT[x.meal.meal] ?? null) : null;
    if (timed && (t === null || t === undefined)) {
      loose.push(x);
      continue;
    }
    if (t !== null && t !== undefined) {
      let i = 0;
      while (i + 1 < parts.length && t >= parts[i + 1].from) i++;
      at = Math.max(at, i);
    }
    const part = parts[at];
    const last = out[out.length - 1];
    if (last && last.part === part) last.slots.push(x);
    else out.push({ part, slots: [x] });
  }
  if (loose.length) out.push({ part: ANY_TIME, slots: loose });
  return out;
}

// The house line at the foot of a day's card (printed, never a quote): the last day's thanks, New Year's Eve's
// wish, else good night. index: 0-based in the trip; count: the trip's days.
export function houseLine(date, index, count) {
  if (index === count - 1 && count > 1) return "Thank you. Your table is kept.";
  if (/-12-31$/.test(str(date))) return "Good night, and a happy new year.";
  return "Good night. Same table tomorrow.";
}

// The card's date as the old cards print it at the foot: "Monday, December 28, 2037"; "" for no date.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYNAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export function datedLine(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(date));
  if (!m) return "";
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return DAYNAMES[d.getUTCDay()] + ", " + MONTHS[+m[2] - 1] + " " + +m[3] + ", " + m[1];
}

// The welcome printed under the first day's title (the house's one line on arrival), else "".
export function welcomeLine(index) {
  return index === 0 ? "Your table is ready." : "";
}
