/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The shape of the trip: a sheet listing every day, opened from the day
// counter on Days. Each day is a row as on the day's page: the date where a
// stop's time would be, the day's main thing (js/plan.js dayMain) over its
// city, and "today" or "used". Close (it only shows) puts it away.
//
// mountAllDays(root, store, { clock, onPick(index) })
//   -> { open(), close(restoreFocus), isOpen(), typing() }
// A field at the top finds a stop by part of its name or place (js/find.js,
// from the trip held on the phone, so with no signal too): typing turns the
// list into the matching stops, each with its date, time and day, the match
// underlined. Choosing one closes the sheet and calls onFind with the stop's
// id. Clearing the field, or closing the sheet, brings the days back.
// root is the phone. clock: the trip's clock (js/clock.js); today and used are
// judged by it in the trip's time zone, each time the sheet opens and on every
// store change while it is open. The rows are rebuilt only when what they
// print changed (a sync with nothing new leaves them, and a tap or a screen
// reader on them, alone). Tapping a day closes the sheet and calls
// onPick with that day's index. Text from the Sheet goes in with textContent.

import { dayState, tripNow, header, dayMain } from "../plan.js";
import { dayHead, weekdayOf, held } from "../format.js";
import { findStops, MAX_HITS } from "../find.js";
import { paintInk, todayInk } from "./sheetink.js";
import { dayInk } from "../dayinks.js";
import { daysKey } from "../shape.js";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const MARKUP = `
<div class="sheet-top"><span>All days</span><button type="button" id="allDaysDone">Close</button></div>
<label class="ad-find"><input type="search" id="allDaysFind" placeholder="Find a stop by name or place" aria-label="Find a stop by name or place" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"><button type="button" id="allDaysClear" hidden>Clear</button></label>
<p class="ad-n" id="allDaysCount" role="status"></p>
<div class="ad" id="allDaysHits" hidden></div>
<div class="ad" id="allDaysList"></div>`;

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

const list = (v) => (Array.isArray(v) ? v : []);

// The row turns over (#102), set as a page's row (version 13, the newspaper): the
// date in the time's column (the weekday small over "Dec 26"), then the day's main
// thing (the owner's own line, else the day's main stop with its time, else the
// title; dayMain) over the city. A day with none of them leads with its city.
// Today says so in red; a day that has passed says "used", in the label colour,
// and is never faded. No day tags, no colour bars (the owner, 2026-12-22).
function dayRow(day, i, state, m) {
  const h = header(day);
  const b = el("button", "ad-row is-b");
  b.type = "button";
  b.dataset.i = String(i);
  if (state === "used") b.classList.add("is-used");
  b.style.setProperty("--spot", dayInk(i + 1)); // each row's bar in its own day's ink (js/dayinks.js)
  if (state === "today") {
    b.classList.add("is-today");
    b.setAttribute("aria-current", "date");
  }
  const date = dayHead(day.date).en; // "Sat Dec 26"
  const sp = date.indexOf(" ");
  const when = el("span", "ad-d");
  when.setAttribute("aria-hidden", "true");
  when.append(el("small", "", date.slice(0, sp)), " ", el("b", "", date.slice(sp + 1)));
  const main = el("span", "ad-main2");
  const hd = el("span", "ad-hd", m.text || h.city || date);
  if (m.text && m.from === "stop" && m.time) hd.append(el("small", "", m.time));
  main.append(hd);
  if (m.text && h.city) main.append(cityLine(h.city));
  b.append(when, main);
  if (state === "today" || state === "used") b.append(el("i", "ad-st", state));
  // "Day 6, Monday December 14, Niseko. Lantern workshop, 10:30. Today."
  const [, mo, d] = day.date.split("-").map(Number);
  const said = ["Day " + (i + 1), weekdayOf(day.date).long + " " + MONTHS[mo - 1] + " " + d].concat(h.city ? [h.city] : []).join(", ") + ".";
  const what = m.text ? " " + m.text + (m.from === "stop" && m.time ? ", " + m.time : "") + "." : "";
  b.setAttribute("aria-label", said + what + (state === "today" ? " Today." : state === "used" ? " Used." : ""));
  return b;
}

// The city under the main thing; a journey's arrow ("Toronto → Chicago") in red, as on the day's page.
function cityLine(city) {
  const sub = el("span", "ad-sub");
  const at = city.indexOf("\u2192");
  if (at < 0) sub.textContent = city;
  else sub.append(city.slice(0, at), el("i", "ad-arr", "\u2192"), city.slice(at + 1));
  return sub;
}

// A text with its match underlined: text nodes and one <mark>, never markup.
function marked(tag, text, range) {
  const n = el(tag);
  if (range && range[1] > range[0]) {
    const m = el("mark", "", text.slice(range[0], range[1]));
    n.append(text.slice(0, range[0]), m, text.slice(range[1]));
  } else n.textContent = held(text);
  return n;
}

function hitRow(h) {
  const b = el("button", "ad-hit" + (h.used ? " is-used" : ""));
  b.type = "button";
  b.dataset.id = h.id;
  if (h.line) b.style.setProperty("--line", h.line);
  const [y, m, d] = h.date.split("-").map(Number);
  const long = weekdayOf(h.date).long + " " + MONTHS[m - 1] + " " + d;
  b.setAttribute("aria-label", [h.title, long, h.time || "no time set", h.sub.replace(/ \u00b7 no time set$/, "").replace(/^Day /, "day ").replace(/ \u00b7 /g, ", ")].join(", ") + ". Open");
  const when = el("span", "ad-when");
  when.append(el("small", "", dayHead(h.date).en), el("b", "", h.time || "\u2014"));
  const what = el("span", "ad-what");
  what.append(marked("b", h.title, h.marks.title), marked("small", h.sub, h.marks.sub));
  b.append(when, what, el("i", "", "\u203a"));
  b.lastChild.setAttribute("aria-hidden", "true");
  return b;
}

export { dayRow, hitRow };

export function mountAllDays(root, store, { clock, onPick = () => {}, onFind = () => {} } = {}) {
  const scrim = el("div", "scrim");
  scrim.id = "allDaysScrim";
  scrim.hidden = true;
  const sheet = el("div", "sheet");
  sheet.id = "allDays";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-label", "All days");
  sheet.inert = true;
  sheet.innerHTML = MARKUP;
  root.append(scrim, sheet);

  const rows = sheet.querySelector("#allDaysList");
  const done = sheet.querySelector("#allDaysDone");
  const field = sheet.querySelector("#allDaysFind");
  const clear = sheet.querySelector("#allDaysClear");
  const count = sheet.querySelector("#allDaysCount");
  const hits = sheet.querySelector("#allDaysHits");
  let query = "";
  let hitsShown = ""; // what the results were last drawn from
  const searching = () => [...query.trim()].length >= 2;

  // The days, or (two characters or more typed) the stops that match.
  function drawFind() {
    clear.hidden = !field.value;
    rows.hidden = searching();
    hits.hidden = !searching();
    if (!searching()) {
      hitsShown = "";
      count.textContent = "";
      return;
    }
    const found = findStops(store.state, query, clock.now());
    const q = query.trim();
    const sig = q + "|" + JSON.stringify(found);
    if (sig === hitsShown) return;
    hitsShown = sig;
    const quoted = "\u201c" + q + "\u201d";
    count.textContent = !found.length ? "Nothing matches " + quoted + ". Try part of the name or the place." : (found.length >= MAX_HITS ? MAX_HITS + " or more match" : found.length === 1 ? "1 stop matches" : found.length + " stops match") + " " + quoted;
    hits.replaceChildren(...found.map(hitRow));
  }
  function forget() {
    query = "";
    field.value = "";
    drawFind();
  }
  const isOpen = () => sheet.classList.contains("is-open");
  let shown = ""; // what the rows were last drawn from

  function draw() {
    const s = store.state;
    const days = list(s.days).filter((d) => d && typeof d.date === "string" && d.date);
    // Today by the Days clock (a day in its own zone is that place's).
    const today = tripNow(s, clock.now()).date;
    paintInk(sheet, todayInk(s, clock.now())); // the head's rule in today's ink (js/views/sheetink.js)
    // Each day's main thing (the owner's line, the main stop, the title): a Sheet
    // edit, a new stop or a ticket can change it.
    const mains = days.map((d) => dayMain(d, s.stops, s.tickets));
    // Everything a row prints: its number and date, city, main thing, colour, today/used.
    const sig = JSON.stringify(days.map((d, i) => {
      const h = header(d);
      return [d.date, h.city, mains[i].text, mains[i].time, mains[i].from, h.colour, dayState(d.date, today)];
    }));
    if (sig === shown) {
      drawFind();
      return;
    }
    shown = sig;
    const hadFocus = rows.contains(document.activeElement) ? document.activeElement.dataset.i : null;
    rows.replaceChildren(...days.map((d, i) => dayRow(d, i, dayState(d.date, today), mains[i])));
    if (hadFocus !== null) {
      const again = rows.querySelector('.ad-row[data-i="' + hadFocus + '"]');
      if (again) again.focus({ preventScroll: true });
    }
    drawFind();
  }

  function open() {
    draw();
    sheet.classList.add("is-open");
    sheet.inert = false;
    scrim.hidden = false;
    root.classList.add("days-open");
    sheet.scrollTop = 0;
    done.focus({ preventScroll: true });
  }

  // restoreFocus: give focus back to the day counter.
  function close(restoreFocus = true) {
    if (!isOpen()) return;
    sheet.classList.remove("is-open");
    sheet.inert = true;
    forget();
    scrim.hidden = true;
    root.classList.remove("days-open");
    if (sheet.contains(document.activeElement)) document.activeElement.blur();
    if (restoreFocus === true) {
      const btn = daysKey();
      if (btn) btn.focus({ preventScroll: true });
    }
  }

  done.addEventListener("click", () => close());
  scrim.addEventListener("click", () => close());
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !ev.isComposing && ev.keyCode !== 229) close();
  });
  // As the receipt's find: Escape clears the field first, Enter puts the
  // keyboard away, and both belong to the IME while a word is being composed.
  field.addEventListener("keydown", (ev) => {
    if (ev.isComposing || ev.keyCode === 229) return;
    if (ev.key === "Escape") {
      if (!field.value) return;
      ev.preventDefault();
      ev.stopPropagation();
      forget();
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      field.blur();
    }
  });
  field.addEventListener("input", () => {
    query = field.value;
    drawFind();
  });
  clear.addEventListener("click", () => {
    forget();
    field.focus({ preventScroll: true });
  });
  hits.addEventListener("click", (ev) => {
    const b = ev.target.closest(".ad-hit");
    if (!b) return;
    const id = b.dataset.id;
    close(false); // goStop puts focus on the stop
    onFind(id);
  });
  rows.addEventListener("click", (ev) => {
    const b = ev.target.closest(".ad-row");
    if (!b) return;
    close();
    onPick(Number(b.dataset.i));
  });
  store.subscribe(() => {
    // The trip was taken off this phone: the sheet closes and its rows go.
    if (store.state.status === "nokey") {
      close(false);
      rows.replaceChildren();
      shown = "";
      return;
    }
    if (isOpen()) draw();
  });
  // A demo started or stopped changes today and which days are used.
  if (clock.subscribe) {
    clock.subscribe(() => {
      if (isOpen()) draw();
    });
  }

  // Something typed in Find (a new open leaves the sheet up, #161).
  return { open, close: (restoreFocus) => close(restoreFocus), isOpen, typing: () => isOpen() && field.value !== "" };
}
