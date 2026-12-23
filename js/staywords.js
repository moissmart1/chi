/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The words for a stay's booking (look A, 予約票): pure, no DOM. Used by the
// hotel card (js/views/staycard.js), the Tickets tab (js/views/passcase.js),
// the day's 宿泊 line (js/views/ticket.js) and the booking held up
// (js/views/stub.js).
//
// - nightsShort(night), nightsLong(night), nightLabel(night): the night in
//   Japanese-led short form ("2 / 3泊"), in English ("Night 2 of 3") and the
//   label word ("Night" / "Nights"). One night never reads "1 / 1".
// - stayArrow(stay), stayDots(stay): the dates, "Dec 10 → Dec 13" and
//   "12.10 → 12.13", from the first night to the morning after the last.
// - stayDayNums(stay, days): the trip's day numbers, "01–03".
// - peopleWord(v): the head count as typed, "3" as "3名".
// - cardCell(stay, mark): the hotel card form's left cell.
// - entryWords(stay, today, minutes): the words of how to get in to a self
//   check-in stay (issue 136), or null when the stay is not self check-in.
// - doorNow(s, nowMs, { have, doorIn }): the arrival-night door (#183): the
//   stay whose first night this is, and how to get in, from 15:00 (or sooner
//   once the day's last ticket of this person's is used) to 04:00. After
//   midnight on every later night of a stay (its last night's too), the way
//   back to it, to 04:00 (back: true). null otherwise, and after Done on this
//   phone (doorIn = that slip's key: the stay's id on the first evening; from
//   midnight, the first night included, the stay's id and the night, so Done
//   in the evening never takes the way back after midnight with it).
// - hotelBreakfast(stay, date): the hours of the hotel's free breakfast that
//   day, { from: "06:45", to: "09:15" }, read strictly from the stay's note
//   ("Breakfast included: Mon–Fri 6:45–9:15, Sat–Sun 7:15–10:45."), or null
//   when any part of that sentence is not understood, or the note says more
//   about breakfast: the word again anywhere ("No breakfast on Sundays"), "no"
//   before it, or a sentence after it that names a meal or starts with a day, a
//   date or hours.
// - withHotelBreakfast(meals, stays, date): the day's meals (js/meals.js
//   mealsFor, or null) with that breakfast first, from the stay slept in the
//   night before; as they were when there is none, or the Sheet's own row
//   already says how that breakfast stands.
// night is js/plan.js nightOf's { total, n, state }.

import { APP_NAME } from "./config.js";
import { dayHead } from "./format.js";
import { NIGHT_ENDS_MIN, dayBefore, tripNow, arrivalStay, stayFor, nightOf } from "./plan.js";
import { passCase } from "./passcase.js";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const str = (v) => (typeof v === "string" ? v.trim() : "");
const two = (n) => String(n).padStart(2, "0");

const hasTotal = (night) => !!night && night.total > 0;

export function nightsShort(night) {
  if (!hasTotal(night)) return "";
  if (night.total === 1) return "1 night";
  return night.state === "on" ? night.n + " / " + night.total + " nights" : night.total + " nights";
}

export function nightsLong(night) {
  if (!hasTotal(night)) return "";
  if (night.total === 1) return "1 night";
  return night.state === "on" ? "Night " + night.n + " of " + night.total : night.total + " nights";
}

export function nightLabel(night) {
  return night && (night.state === "on" || night.total === 1) ? "Night" : "Nights";
}

const dayAfter = (date) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
};

// [first night, morning after the last] as dates, or null.
function span(stay) {
  const first = str(stay && stay.firstNight);
  const last = str(stay && stay.lastNight);
  if (!DATE_RE.test(first) || !DATE_RE.test(last) || last < first) return null;
  return [first, dayAfter(last)];
}

export function stayArrow(stay) {
  const s = span(stay);
  if (!s) return "";
  const [a, b] = s.map((d) => d.split("-").map(Number));
  return MON[a[1] - 1] + " " + a[2] + " → " + MON[b[1] - 1] + " " + b[2];
}

export function stayDots(stay) {
  const s = span(stay);
  if (!s) return "";
  const [a, b] = s.map((d) => d.split("-").map(Number));
  return a[1] + "." + two(a[2]) + " → " + b[1] + "." + two(b[2]);
}

export function stayDayNums(stay, days) {
  const first = str(stay && stay.firstNight);
  const last = str(stay && stay.lastNight);
  const list = Array.isArray(days) ? days : [];
  const at = (date) => list.findIndex((d) => d && d.date === date);
  const i = DATE_RE.test(first) ? at(first) : -1;
  if (i < 0) return "";
  const j = DATE_RE.test(last) && last > first ? at(last) : -1;
  return j < 0 ? two(i + 1) : two(i + 1) + "–" + two(j + 1);
}

export function peopleWord(v) {
  const t = str(v);
  return /^\d+$/.test(t) ? t + (t === "1" ? " person" : " people") : t;
}

export function cardCell(stay, mark) {
  const ref = str(stay && stay.tkRef);
  if (ref) return { en: "Booking no.", value: ref };
  if (mark && mark.kind === "pics") return { en: "Confirmation", value: mark.label };
  return { en: "Booking", value: str(stay && stay.tkName) || "Booked" };
}

// How to get in to a self check-in stay (issue 136, look C), or null when it
// is not one. today, minutes: the trip clock (js/plan.js tripNow). The night
// in force is the card's own (nightOf): today's, or the day before's until
// NIGHT_ENDS_MIN, so an arrival past midnight is still "tonight" (fix round
// 1, M1). Without minutes, today's date alone. The entry's
// first line is the code, printed large (long: over 12 letters, so a sentence
// still fits); the lines after it go under it, as typed. Empty, it says the
// code is not in MAT. -> { when: "tonight" | "before" | "after", head, code,
// how, long, none, foot }; when is by the first night's date, and "tonight"
// is drawn first in the card.
export const ENTRY_KEPT = "On this phone. Only people on this trip see it.";
export const ENTRY_NONE = "Not typed in yet.";
export const ENTRY_LONG = 12;

export function entryWords(stay, today, minutes) {
  if (!stay || stay.selfCheckin !== true) return null;
  const first = str(stay.firstNight);
  const date = typeof today === "string" && DATE_RE.test(today) ? today : "";
  const day = date && typeof minutes === "number" && minutes < NIGHT_ENDS_MIN ? dayBefore(date) : date;
  const when = DATE_RE.test(first) && day === first ? "tonight" : DATE_RE.test(first) && day && day < first ? "before" : "after";
  const head = when === "tonight" ? "Self check-in · tonight" : when === "before" ? "Self check-in · from " + dayHead(first, []).en : "Self check-in";
  const lines = (typeof stay.entry === "string" ? stay.entry : "").split(/\r?\n/).map((l) => l.trim());
  if (!lines.some(Boolean)) {
    return {
      when,
      head,
      code: "",
      how: when === "before" ? "" : "See the host’s message in the booking app.",
      long: false,
      none: when === "before" ? "Entry code not in " + APP_NAME + " yet" : "Entry code: not in " + APP_NAME,
      foot: ENTRY_NONE,
    };
  }
  // A blank first line: the first line with words is the code.
  const at = lines.findIndex(Boolean);
  const big = lines[at];
  const how = lines.slice(at + 1).filter(Boolean).join("\n");
  return { when, head, code: big, how, long: [...big].length > ENTRY_LONG, none: "", foot: ENTRY_KEPT };
}

// ---- the hotel's breakfast ----
const DAY_NAMES = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const DAY_WORD = "(?:" + DAY_NAMES.map((d) => d.slice(0, 3) + "(?:" + d.slice(3) + ")?").join("|") + ")";
const TO = "(?:\\s*[–-]\\s*|\\s+to\\s+)";
const HOUR = "((?:[01]?\\d|2[0-3]):[0-5]\\d)";
const HOURS_RE = new RegExp("^(?:daily|every day|(" + DAY_WORD + ")(?:" + TO + "(" + DAY_WORD + "))?)\\s+" + HOUR + TO + HOUR + "$", "i");
const BREAKFAST_FROM = 4 * 60;
const BREAKFAST_TO = 12 * 60;

// A later sentence that could be about breakfast too, so the hours are not guessed at: it names the meal, or it
// starts with a day, a date or hours ("Sat–Sun 7:15–10:45", "Closed on Sundays", "Dec 31: 8 to 10"). Any other
// sentence is about something else, whatever hours it holds ("Check-out 11:00"). A short day name is one only
// with hours, another day, a comma or a colon after it, or nothing: "Sun terrace" is no Sunday.
const MEAL_RE = /\b(?:breakfasts?|brunch|buffet|meals?)\b/i;
const LEAD = "(?:(?:on|from|until|till|by|at|before|after|and|but|except|only|not|no|closed|later|earlier|it|it[’']s|is|served|starts|opens?|also|note|for|during)\\b:?\\s*)";
const CLOCK = "(?:\\d{1,2}[:.]\\d\\d|\\d{1,2}\\s*[ap]\\.?m\\b|\\d{1,2}\\s*(?:[–-]|to\\b)\\s*\\d)";
const SHORT_DAY = "(?:mon|tues?|weds?|thu(?:rs?)?|fri|sat|sun|daily|every ?day)\\b";
const LONG_DAY = "(?:(?:" + DAY_NAMES.join("|") + "|weekday|weekend|holiday)s?|christmas|new year(?:[’']?s)?)\\b";
const MONTH = "(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*";
const DAY_TAIL = "(?:\\s*[,:]|\\s*$|\\s*(?:[–&/-]|and\\b|to\\b)\\s*(?:" + SHORT_DAY + "|" + LONG_DAY + ")|\\s*(?:(?:from|until|till|at|only|after|before)\\s+)*\\d)";
const WHEN_RE = new RegExp(
  "^(?:" + LEAD + "*(?:" + CLOCK + "|" + SHORT_DAY + DAY_TAIL + "|" + LONG_DAY + "(?:" + DAY_TAIL + "|.*(?:\\d|\\b(?:later|earlier|closed|no|not|none|only)\\b))" +
  "|" + MONTH + "\\.?\\s+\\d|\\d{1,2}(?:st|nd|rd|th)?\\s+" + MONTH + "\\b|\\d{4}-\\d\\d-\\d\\d|\\d{1,2}/\\d)" +
  "|" + LEAD + "+" + LONG_DAY + "|" + LEAD + "+\\d{1,2}\\s*$)", "i");
const aboutBreakfast = (words) => MEAL_RE.test(words) || words.split(/[;!?·\n]+/).some((x) => WHEN_RE.test(x.replace(/^[\s("“*•–-]+/, "")));
// "No breakfast included", "ask if breakfast included": not a yes.
const NOT_A_YES = /\b(?:no|not|non|never|without|if|whether|unless|\w+n[’']t)\b[^.;!?\n]*$/i;

export function hotelBreakfast(stay, date) {
  if (typeof date !== "string" || !DATE_RE.test(date)) return null;
  const note = str(stay && stay.note);
  if ((note.match(/breakfast/gi) || []).length !== 1) return null; // not said, or more than one thing said
  const said = note.split(/\bbreakfast included\b/i);
  if (said.length !== 2) return null;
  const [sentence, ...rest] = said[1].replace(/^\s*:/, "").split(/\.(?=\s|$)/);
  if (NOT_A_YES.test(said[0]) || rest.some(aboutBreakfast)) return null;
  const [y, m, d] = date.split("-").map(Number);
  const today = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // Monday is 0
  const dayNo = (w) => DAY_NAMES.findIndex((n) => n.startsWith(w.slice(0, 3).toLowerCase()));
  const mins = (t) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1]);
  const mine = [];
  for (const part of sentence.split(",")) {
    const p = HOURS_RE.exec(part.trim());
    if (!p) return null;
    const [from, to] = [mins(p[3]), mins(p[4])];
    if (from >= to || from < BREAKFAST_FROM || to > BREAKFAST_TO) return null;
    const first = p[1] ? dayNo(p[1]) : 0;
    const last = p[2] ? dayNo(p[2]) : p[1] ? first : 6;
    // Sat to Mon runs over the week's end.
    if (first <= last ? first <= today && today <= last : today >= first || today <= last) mine.push({ from: p[3].padStart(5, "0"), to: p[4].padStart(5, "0") });
  }
  return mine.length === 1 ? mine[0] : null;
}

export function withHotelBreakfast(meals, stays, date) {
  const own = Array.isArray(meals) ? meals.find((e) => e && e.meal === "breakfast") : null;
  if (own && own.status) return meals;
  const host = typeof date === "string" && DATE_RE.test(date) ? stayFor((Array.isArray(stays) ? stays : []).filter(Boolean), dayBefore(date)) : null;
  const hours = host ? hotelBreakfast(host, date) : null;
  if (!hours) return meals;
  return [{ meal: "breakfast", status: "included", time: "At the hotel, " + hours.from + " to " + hours.to, name: "", picks: [] }, ...(meals || [])];
}

// ---- the door (#183 L2 C) ----
export const DOOR_FROM_MIN = 15 * 60;

const mineToday = (t, date) => !!t && t.date === date && !t.later && !(t.whose && t.whose.kind === "none");

// Today had at least one ticket of this person's and none is still ahead today
// (the pass case's own answer, as the stamp pop-ups reckon it).
function ticketsDone(s, nowMs, have, date) {
  let c;
  try {
    c = passCase(s, nowMs, { have });
  } catch {
    return false;
  }
  const ahead = [c.next, ...(c.today || [])].some((t) => mineToday(t, date));
  return !ahead && (c.earlier || []).some((t) => mineToday(t, date));
}

// -> { stay, entry, night, back, key } | null. entry: entryWords for a self
// check-in stay (a front-desk stay: null). Before 04:00 the night is the day
// before's, as entryWords has it. back: the way back after midnight, not the
// arrival. key: what Done keeps: the evening's slip and the one after midnight
// each have their own. Pure: callers pass the instant and what is on
// this phone.
export function doorNow(s, nowMs, { have = () => false, doorIn = "" } = {}) {
  if (!s || s.status !== "ready") return null;
  const now = tripNow(s, nowMs);
  const late = now.minutes < NIGHT_ENDS_MIN;
  const tonight = late ? dayBefore(now.date) : now.date;
  const arrival = arrivalStay(s, tonight);
  const back = !arrival && late;
  const stay = arrival || (back ? stayFor((Array.isArray(s.stays) ? s.stays : []).filter(Boolean), tonight) : null);
  if (!stay || typeof stay.id !== "string" || !stay.id) return null;
  const key = late ? stay.id + "@" + tonight : stay.id;
  if (doorIn && doorIn === key) return null;
  if (!late && now.minutes < DOOR_FROM_MIN && !ticketsDone(s, nowMs, have, now.date)) return null;
  return { stay, entry: entryWords(stay, now.date, now.minutes), night: nightOf(stay, { today: now.date, minutes: now.minutes }), back, key };
}
