/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// How figures, days and sentences are written on screen. Pure: no DOM.

import { HOME_CURRENCY, HOME_SIGN, TRIP_SIGN, TRIP_UTC_OFFSET_MS, TRIP_ZONE_WORD } from "./trip.js";

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// The trip's owner: the first person by order, or "the organiser" with no trip loaded.
export const ORGANISER = "the organiser";
export function ownerName(people) {
  const first = Array.isArray(people) ? people[0] : null;
  return first && typeof first.name === "string" && first.name.trim() ? first.name : ORGANISER;
}

const grouped = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

// Integer cents with a sign before them: "$130.63".
const cash = (sign, cents) => {
  const v = Math.round(cents);
  const abs = Math.abs(v);
  return (v < 0 ? "-" : "") + sign + grouped(Math.floor(abs / 100)) + "." + String(abs % 100).padStart(2, "0");
};

// Integer cents at home (Canadian): dollars(13063) -> "$130.63" (HOME_SIGN,
// js/trip.js).
export const dollars = (cents) => cash(HOME_SIGN, cents);

// Integer cents of the trip's currency: tripMoney(285000) -> "US$2,850.00".
// Never a bare $: both currencies are dollars.
export const tripMoney = (cents) => cash(TRIP_SIGN, cents);

// The figure as it was entered, in its own currency.
export function typed(e) {
  const c = Math.round(e.amount * 100);
  return e.currency === HOME_CURRENCY ? dollars(c) : tripMoney(c);
}

const parts = (date) => date.split("-").map(Number); // "2037-12-11" -> [2037, 12, 11]
const weekday = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();

// A receipt day heading: { en, city }.
export function dayHead(day, days) {
  if (day === "pre") return { en: "Before the trip", city: "" };
  const [y, m, d] = parts(day);
  const w = weekday(y, m, d);
  const row = (days || []).find((x) => x.date === day);
  return { en: WD[w] + " " + MON[m - 1] + " " + d, city: (row && row.city) || "" };
}

const WD_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// A date's weekday: { en: "Wed", long: "Wednesday" }.
export function weekdayOf(day) {
  const [y, m, d] = parts(day);
  const w = weekday(y, m, d);
  return { en: WD[w], long: WD_LONG[w] };
}

// The register's day: "Sat 12", or "Before" for before the trip.
export function dayShort(day) {
  if (day === "pre") return "Before";
  const [y, m, d] = parts(day);
  return WD[weekday(y, m, d)] + " " + d;
}

// The parts of the look C1 head (css/look-sunday.css). The folio's date: "Sat Dec 26".
export function folioDate(day) {
  const [y, m, d] = parts(day);
  return WD[weekday(y, m, d)] + " " + MON[m - 1] + " " + d;
}

// A week square's weekday letter: "S" for Saturday and Sunday alike, as a printed calendar.
export function weekLetter(day) {
  const [y, m, d] = parts(day);
  return "SMTWTFS"[weekday(y, m, d)];
}

// A newspaper dateline: "Chicago, Dec. 26". March to July are short enough to stay whole; September is "Sept.".
const AP_MON = ["Jan.", "Feb.", "March", "April", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];
export function dateline(place, day) {
  const [, m, d] = parts(day);
  return (place ? place + ", " : "") + AP_MON[m - 1] + " " + d;
}

// The trip's dates in short: "Dec 10 to 20", or "Dec 28 to Jan 3".
export function tripSpan(trip) {
  const [, m1, d1] = parts(trip.start);
  const [, m2, d2] = parts(trip.end);
  return MON[m1 - 1] + " " + d1 + " to " + (m1 === m2 ? "" : MON[m2 - 1] + " ") + d2;
}

// The issuer's mark: first letters of the names, in order ("MAT").
export function issuer(people) {
  return people.map((p) => [...String(p.name)][0] || "").join("").toUpperCase();
}

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

// HTML for a figure, escaped first, with . , $ each in <span class="pt">.
export function pt(str) {
  return String(str)
    .replace(/[&<>"']/g, (c) => ESC[c])
    .replace(/[.,$]/g, '<span class="pt">$&</span>');
}

// "13:20" in the phone's own time zone.
export function clock(ms) {
  const d = new Date(ms);
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

// A stamp refused because the same transfer was stamped already (#164):
// "Aron already stamped this at 14:30", the time on this phone's clock.
export function stampedText(by, ms) {
  return by + " already stamped this at " + clock(ms);
}

// "Thu Dec 31, 14:12 Chicago time": a moment on the trip's clock (its fixed
// offset, js/trip.js) whatever zone the phone is in; "" when ms is not a time.
export function tripTime(ms) {
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms + TRIP_UTC_OFFSET_MS);
  const two = (n) => String(n).padStart(2, "0");
  return WD[d.getUTCDay()] + " " + MON[d.getUTCMonth()] + " " + d.getUTCDate() + ", " + two(d.getUTCHours()) + ":" + two(d.getUTCMinutes()) + " " + TRIP_ZONE_WORD;
}

// "17:15 Wed": a moment on the trip's clock (as tripTime), short, for a hidden stop's reveal; "" when ms is not a time.
export function tripHourDay(ms) {
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms + TRIP_UTC_OFFSET_MS);
  const two = (n) => String(n).padStart(2, "0");
  return two(d.getUTCHours()) + ":" + two(d.getUTCMinutes()) + " " + WD[d.getUTCDay()];
}

// The day of a moment in the phone's own time zone, as "YYYY-MM-DD" ("" when ms is not a time).
export function localDay(ms) {
  if (!isFinite(ms)) return "";
  const d = new Date(ms);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

// "Up to date 13:20": how fresh the figures on screen are (the receipt and Settings both show it).
export function freshText(ms) {
  return "Up to date " + clock(ms);
}

// The words for everyone on a trip of n people (issue 103): "both", "all
// three" ... "all six", else "everyone". And, for one of them, the rest:
// "the other one" ... "the other five", else "the others".
const COUNT_WORDS = ["", "one", "two", "three", "four", "five", "six"];
export function allOf(n) {
  if (n === 2) return "both";
  return Number.isInteger(n) && n >= 3 && n <= 6 ? "all " + COUNT_WORDS[n] : "everyone";
}
export function theOthers(n) {
  return Number.isInteger(n) && n >= 2 && n <= 6 ? "the other " + COUNT_WORDS[n - 1] : "the others";
}
// The head of one code that a whole trip of n people holds: "Both of us" for
// two, "ALL THREE" ... "ALL SIX", then the figure; "ALL" when nobody else is on it.
export function codeForAll(n) {
  if (n === 2) return "Both of us";
  return n > 1 ? "ALL " + (COUNT_WORDS[n] || String(n)).toUpperCase() : "ALL";
}

// Who a change came through, after its sentence: " (through Claude)", " (from the planner)" or "".
export function viaText(via) {
  return via === "claude" ? " (through Claude)" : via === "planner" ? " (from the planner)" : "";
}

// A history entry as one sentence: "Aron rang up Deep dish US$42.50".
export function historySentence(entry) {
  return entry.who + " " + entry.summary + viaText(entry.via);
}

// Where the viewer stands, from money.js standing().
export function sentence(s) {
  if (s.kind === "owed") return s.who ? s.who + " owes you " + dollars(s.cents) + "." : "You’re owed " + dollars(s.cents) + ".";
  if (s.kind === "owe") return s.who ? "You owe " + s.who + " " + dollars(s.cents) + "." : "You owe " + dollars(s.cents) + ".";
  if (s.kind === "even") return "You’re even overall.";
  return "You’re square.";
}

// The words line on the display (#149): who paid and who is in the split, as
// a list of parts: a string is plain text, { b } a name in bold, { out } the
// boxed "not ..." at the end. Names only, never "you": a second person reads it
// over a shoulder. Order is the trip's order of people. Pure.
export function whoWords(payer, split, names, mode) {
  const inSplit = names.filter((n) => (split || []).includes(n));
  const out = names.filter((n) => !inSplit.includes(n));
  const list = (arr) => arr.flatMap((n, i) => (i ? [", ", { b: n }] : [{ b: n }]));
  const parts = payer ? [{ b: payer }, " paid · "] : [];
  const uneven = !!mode && mode !== "equal";
  if (inSplit.length > 4) parts.push(uneven ? "split unevenly " : "split ", { b: String(inSplit.length) }, " ways");
  else if (uneven) parts.push("split unevenly: ", ...list(inSplit));
  else if (inSplit.length === 1 && names.length > 1) parts.push("for ", { b: inSplit[0] }, " only");
  else parts.push("split ", ...list(inSplit));
  if (out.length) parts.push(" · ", { out: "not " + out.join(", ") });
  return parts;
}

// What the ring-up note adds after the amount (#163): who paid and who is in
// the split, in the words line's own words (whoWords) without its boxed
// "not ..." part, whenever the payer is not this phone's person (me) or the
// split is not everyone; else "". e: the line; names: the trip's people in
// order. Pure.
export function ringWords(e, me, names) {
  if (!e || !Array.isArray(names) || !names.length) return "";
  const split = Array.isArray(e.split) ? e.split : [];
  const everyone = names.every((n) => split.includes(n));
  if (e.paidBy === me && everyone) return "";
  const parts = whoWords(e.paidBy, split, names, e.splitMode);
  if (parts.length && typeof parts[parts.length - 1] === "object" && parts[parts.length - 1].out !== undefined) parts.splice(-2, 2);
  return parts.map((x) => (typeof x === "string" ? x : x.b)).join("");
}

// The undo bar's line for the store's lastChange. who: { me, names } (the
// phone's person and the trip's people), for the ring-up note's words (#163).
export function changeText(c, who = null) {
  const item = c.item || {};
  if (c.kind === "stop") {
    switch (c.action) {
      case "add": return "Added " + item.title + ".";
      case "edit": return "Changed " + item.title + ".";
      case "delete": return "Removed " + item.title + ".";
      case "restore": return "Put back " + item.title + ".";
      default: return "Undone.";
    }
  }
  // A stay: its booking edited (Edit stay), or one added by bulk add.
  if (c.kind === "stay") {
    switch (c.action) {
      case "add": return "Added " + item.name + ".";
      case "edit": return "Changed " + item.name + ".";
      case "delete": return "Removed " + item.name + ".";
      case "restore": return "Put back " + item.name + ".";
      default: return "Undone.";
    }
  }
  // A paper for the whole trip (issue #94).
  if (c.kind === "paper") {
    switch (c.action) {
      case "add": return "Added a document: " + item.title + ".";
      case "edit": return "Changed " + item.title + ".";
      case "delete": return "Removed " + item.title + ".";
      case "restore": return "Put back " + item.title + ".";
      default: return "Undone.";
    }
  }
  // A ticket picture on a stop (js/tickets.js).
  if (c.kind === "ticket") {
    if (c.action === "add") return "Added a ticket picture.";
    if (c.action === "remove") return "Removed a ticket picture.";
    // Marked a booking page or a ticket (setTicketRole).
    if (c.action === "edit") return item.role === "booking" ? "Made a booking." : "Made a ticket.";
    return "Undone.";
  }
  if (c.kind === "todo") {
    switch (c.action) {
      case "tick": return "Marked " + item.item + " done.";
      case "claim": return "You’re on " + item.item + ".";
      case "takeover": return "Took over " + item.item + ".";
      case "unclaim": return "Unassigned " + item.item + ".";
      // An undone tick, with what it left in the planner (js/todos.js untickOutcome).
      default:
        if (c.planner === "pending") return "Undone. The planner couldn’t be changed back, so it may still say Booked.";
        if (c.planner === "kept") return "Undone. The planner’s Status was changed there since, so it was left as it is.";
        return "Undone.";
    }
  }
  switch (c.action) {
    case "add": {
      const words = who ? ringWords(item, who.me, who.names) : "";
      return "Added " + item.title + " " + typed(item) + (words ? " · " + words : "") + ".";
    }
    case "edit": return "Changed " + item.title + ".";
    case "delete": return "Deleted " + item.title + ".";
    case "restore": return "Brought back " + item.title + ".";
    case "stamp": return "Stamped " + dollars(Math.round(item.cad * 100)) + " to " + item.to + ".";
    case "unstamp": return "Stamp removed.";
    case "restamp": return "Stamp put back.";
    default: return "Undone.";
  }
}

// Words as they are printed, with what must not part at a line's end held together; the kept words are never
// changed (a form shows them as typed).
//   a train line's name: "Blue Line";
//   an arrow, never broken inside, with the words either side of it when the three are short enough to stand on one
//   line ("YTZ<->ORD", "Toronto → Chicago"), else with the word before it;
//   a plus, which stays with the word before it and never starts a line.
const HARD = "\u00a0"; // a space no line ends at
const GLUE = "\u2060"; // no space, and no line ends at it
const TOGETHER = 24; // letters: a name's line on the narrowest phone
const TRAIN = /\b(Blue|Red|Green|Brown|Orange|Pink|Purple|Yellow) (Line)\b/g;
const ARROW = /(\S*?)( ?)(<-+>|<-+|-+>|[\u2190-\u2194])( ?)([^\s<>]*)/g;
export function held(words) {
  return String(words === null || words === undefined ? "" : words)
    .replace(TRAIN, "$1" + HARD + "$2")
    .replace(ARROW, (all, a, s, arrow, t, b) => {
      const space = (x) => (x ? HARD : GLUE);
      const whole = arrow.split("").join(GLUE);
      const near = a ? a + space(s) : s;
      if (!b) return near + whole + t;
      return near + whole + (all.length <= TOGETHER ? space(t) : t) + b;
    })
    .replace(/(\S) \+(?=\s|$)/g, "$1" + HARD + "+");
}
