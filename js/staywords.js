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
//   when any part of that sentence is not understood, when "Breakfast
//   included" does not start its sentence, or when the note says more about
//   breakfast or may be changing its hours (the rule is above the function).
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

// A wrong hour is worse than none (the owner's rule), so any other sentence that could change the hours cancels
// them: a later one with a day, a date, a clock time, a season, a holiday or a word of change in it, an earlier
// one with a word of change or a range of hours. Not one that plainly names something else ("Check-out 11:00",
// "Sun terrace open until 21:00"), unless it names the meal too.
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const RANGE = "\\d{1,2}(?::\\d\\d)?\\s*(?:[ap]\\.?m\\.?\\s*)?(?:[–-]|to\\b|until\\b|till\\b)\\s*\\d{1,2}\\b";
const CHANGE = "(?:hours|times|later|earlier|var(?:y|ies|ied|iable)|differ(?:s|ed|ent|ently|ence|ences)?|seasons?|seasonal(?:ly)?|winter|summer|spring|autumn|fall|holidays?|christmas|easter|new year)\\b";
const CHANGE_RE = new RegExp("\\b(?:" + CHANGE + "|" + RANGE + ")", "i");
const WHEN_RE = new RegExp([
  "\\b" + CHANGE,
  "\\b" + RANGE,
  "\\b(?:" + DAY_NAMES.join("|") + ")s?\\b|\\b(?:mon|tues?|weds?|thu(?:rs?)?|fri|sat|sun)\\b|\\b(?:daily|every ?day|weekdays?|weekends?)\\b",
  "\\b" + MONTH + "\\.?\\s+\\d|\\d(?:st|nd|rd|th)?\\s+(?:of\\s+)?" + MONTH + "\\b|\\b(?:in|from|until|till|since|during|of|by|before|after)\\s+" + MONTH + "\\b",
  "\\d(?:st|nd|rd|th)\\b|\\d/\\d|\\d{4}-\\d\\d-\\d\\d",
  "\\d[:.]\\d\\d|\\d\\s*[ap]\\.?m\\b|\\b\\d{1,2}h\\d*\\b|\\b(?:from|until|till|by|at|before|after)\\s+\\d{1,2}\\b|\\b(?:noon|midnight)\\b|o[’']clock",
].join("|"), "i");
const ELSE_RE = /\b(?:check(?:ing)?[\s-]?(?:in|out)|bags?|baggage|luggage|desks?|reception|pools?|gym|terraces?|bars?|parking|housekeeping|keys?)\b/i;
// The meal by another name, or said of it with no name ("Served in the bar from 8:00").
const MEAL_RE = /\b(?:breakfasts?|brunch|buffet|meals?)\b|^\W*(?:(?:it|it[’']s|is|also)\s+)*served\b/i;
const sentencesOf = (words) => words.split(/\.(?=\s|$)|[;!?·\n]+/);
const cancels = (re) => (x) => MEAL_RE.test(x) || (re.test(x.replace(/[$€£¥]\s*\d+(?:[.,]\d+)?/g, " ")) && !ELSE_RE.test(x));
// "Breakfast included" starts its own sentence: never "No breakfast included", "From Mar 2 breakfast included".
const STARTS_RE = /(?:^|[.;!?·\n])[\s("“*•–-]*$/;

export function hotelBreakfast(stay, date) {
  if (typeof date !== "string" || !DATE_RE.test(date)) return null;
  const note = str(stay && stay.note);
  if ((note.match(/breakfast/gi) || []).length !== 1) return null; // not said, or more than one thing said
  const said = note.split(/\bbreakfast included\b/i);
  if (said.length !== 2) return null;
  const [sentence, ...rest] = said[1].replace(/^\s*:/, "").split(/\.(?=\s|$)/);
  if (!STARTS_RE.test(said[0]) || sentencesOf(said[0]).some(cancels(CHANGE_RE)) || sentencesOf(rest.join(". ")).some(cancels(WHEN_RE))) return null;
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
