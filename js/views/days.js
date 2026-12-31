/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The Days screen: a rail of day tickets (js/views/ticket.js), one per trip
// day, swiped with the browser's own scroll snapping; a counter ("Day 3 of
// 11", then "today", "used" or how long until that day) and a row of squares,
// one per day, filled for used days, that jump to a day.
//
// mountDays(root, store, { clock, where, onStop, onAddStop, onStay, onAllDays })
//   -> { goDay(index, smooth), day() }  (goDay is a jump that names the day)
// - clock: the trip's clock (js/clock.js). Every "now" here comes from
//   clock.now(), never Date.now(), and is judged in the trip's time zone.
// - where: the phone's position (js/where.js), or null. While its choice is
//   unset (an older Not now reads as unset), today's next stop prints
//   "From here? Turn on" (.r-hereoff, Q4 C): a tap asks the phone, and
//   nothing declines; it stays until Location is on. Never shown while the
//   phone has no signal (the store's online false). Location Off in You
//   stays off: never asked again.
// - onHotel(key): the strip's hotel key was tapped (the compass on tonight's
//   stay, js/app.js openCompass). onMoney(): the strip's "All days · Over" was
//   tapped while something is left to settle.
// - onAllDays(): the counter was tapped. onStay(stayId): a ticket's stay row
//   was tapped. onAddStop(date): a ticket's ＋ Add a stop was tapped.
//   onStop(stopId, hint): an open stop's Edit was tapped; hint { at: "ticket" }
//   when it was the empty place of a ticket still to come (.r-tk0).
// - tickets: { mark(stop, state), stayMark(stay, state), subscribe(fn) } (the
//   ticket line and Show ticket, and a stay's booking on its Tonight line,
//   js/tickets.js), or null; onTicket(stopId, button): Show ticket was tapped;
//   onBooking(stopId, button): an open stop's booking slip (.r-bk) was tapped.
// - The door (#183 L2 C, js/staywords.js doorNow): on arrival night a slip
//   (.door-slip) stands between the strip and the rail with the stay's code,
//   address, Show to driver (onDoorDriver(stayId, button)) and Map; Hotel card
//   is onStay; Type it in is onDoorEdit(stayId). From 15:00 (sooner after the
//   day's last ticket) to 04:00, or until We're in: this phone's own key
//   chi.doorIn holds the stay it was tapped for. The first-open notice waits
//   while it shows. tickets.have(pictureId) says what is on this phone.
// - frames: { model(), subscribe(fn) } (the Photo Desk's model, js/app.js), or
//   null: today's frame lines on their stops (js/frames.js cardFrames), drawn
//   again when it changes. onFrame(n, button): a line, or the slip's Add photo,
//   was tapped. The frame prompt (.fr-slip, after the door's): frameSlip(f)
//   draws it and frameSlip(null) takes it away, only when js/app.js says so at
//   an open (never decided here); it stays through redraws until Not now
//   (onFrameNo(n), focus to the day counter), a shot of mine on its frame, or
//   its window closing (the 15-second tick). Coming or going it keeps the
//   reader's place. slipFrame() is the frame it shows, or null; doorShown().
// - held(): true while a sheet over Days is in use (the stop sheet): coming
//   back to the screen then does not move the rail (R32) until it closes; a
//   later day than Days was last seen on is kept till then (#162).
// - goDay(index, smooth): a jump that names the day: its ticket into view,
//   back to its top from blank ground, today's next stop on screen. day():
//   the date of the ticket in view.
// It opens on today (js/plan.js openDayIndex).
//
// Redrawing while someone is reading: the store changes on every sync and
// the clock is asked again every 15 seconds while the screen is in use. Only
// a ticket whose drawing changed is touched, and in it only the parts that
// changed (a stop row that is the same is kept as it is), so the stop that
// is open, the row that has focus, a height change under way and the gate
// stamp all survive. The day in view stays in view.
//
// The open stop (version 13, part 2): a tap on a stop, or its Open the stop key, opens the stop's
// own page over Days (#stopPage, js/views/ticket.js stopPageEl), with Close; nothing opens by
// itself. Once a stop is opened by hand the page no longer comes to rest on the next stop until
// the day in view changes. The first stop opened in a visit shows the line under its keys that
// says Maps starts from where the phone is (.r-why); no other stop does.
//
// The next stop in view: when Days opens and when the rail makes a jump that
// names a day (to today on coming back a later day, the demo starting or
// stopping, a day picked from the list or opened from elsewhere), today's open
// next stop is scrolled into view if it is not all on screen (clear of the
// strip and demo banner at the top and the tab bar at the bottom); on such a
// jump, if the screen is scrolled down past the end of the new ticket (its top
// off screen, blank ground under it), it goes back to the top.
// Moving through the days (a swipe, a square, the arrow keys, a click on a
// neighbouring ticket) keeps the reader's place instead (the owner, 2026-11-28): a
// reader at the end of a day lands at the end of the next one, however long;
// any other place is kept, but no further down than the new day goes, and it
// comes back when a longer day follows. It never goes to the top, and today's
// next stop is not pulled into view. Never on a minute tick, a sync or a
// redraw.

import { STORAGE_PREFIX, APP_NAME, moneyOn } from "../config.js";
import { TRIP_TZ, TRIP_PLACE, TRIP_CENTRE, HOME_PLACE, HOME_TZ } from "../trip.js";
import { sunsetAt } from "../sun.js";
import { fillerEl, endMarkEl } from "./filler.js";
import { endMarkDue } from "../effects.js";
import { openDayIndex, dayState, daysToGo, tripNow, zoneOf, zoneWord, zoneClocks, eveBefore, stopsFor, nextStopId, header, dayTotalTrip, stayShownFor, hereLine, nearStops, stubUsed, outId, paidAskId, oneAsk, minutesOf, stopMin, isPast, NIGHT_ENDS_MIN } from "../plan.js";
import { issuer, dayShort, dayHead, folioDate, weekLetter } from "../format.js";
import { tripClock } from "../extra.js";
import { ticketEl, stopPageEl, sectionEl } from "./ticket.js";
import { dayInk } from "../dayinks.js";

// A day page's article (.pg > .d-card > .tk), or null.
const tkOf = (pg) => (pg ? pg.querySelector(":scope > .d-card > .tk") : null);
import { meetText, hasSpot, spotWords } from "../meet.js";
import { copyText } from "../clip.js";
import { summary as bookSummary, countText } from "../stampbook.js";
import { isPhone, isWide, daysKey } from "../shape.js";
import { mountBoard } from "./board.js";
import { mountArrival } from "./arrival.js";
import { stripFor } from "../board.js";
import { settleState } from "./slip.js";
import { pinOn } from "./compass.js";
import { doorPaper } from "./staycard.js";
import { doorNow, nightsShort, withHotelBreakfast } from "../staywords.js";
import { ownerOf } from "../check.js";
import { mealsFor, mealNow } from "../meals.js";
import { rateLine, houseLine, datedLine } from "../daypage.js";
import { slotModel } from "../nextticket.js";
import { openTodos, dueLine, homeToday } from "../todos.js";
import { cardFrames } from "../frames.js";
import { frameState, shortLine, two } from "../photos.js";

const TICK_MS = 15000;
// While a demo runs, a trip minute passes every half second.
const DEMO_MS = 500;

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

const list = (v) => (Array.isArray(v) ? v : []);
const hm = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// A row's markup as it was drawn (before it was opened or closed), to tell
// whether a redrawn row is the same as the one on screen.
const drawn = new WeakMap();

// A row's markup without the text (and the late colour) of its leave-by
// line, and without its distances (they move as the phone does).
const LEAD = /(<b class="r-lv)(?: is-(?:late|close))?(">)[^<]*(<\/b>)/;
const DIST = /(<span class="dist">)[^<]*(<\/span>)/g;
// The next stop's time left after its leave-by time (version 13: "in 25 min").
const LEFT = /(<i class="r-in">)[^<]*(<\/i>)/;
// And without its ticket (or booking) line and the words on Show ticket's right (whose
// it is, a picture reaching this phone, a person's picture changed: issue
// #83) and on the booking slip's right (its pages reaching this phone), so a
// row keeps its node, and Show ticket or the slip the focus handed back to it.
// A slip or a key that comes or goes changes the rest: the row is redrawn.
// Its data- attributes (data-whose, data-state) too (review item 6).
const MARK = /<div class="r-fx tk-mark[^"]*"[^>]*>[\s\S]*?<\/div>/;
const TKI = /(<button class="r-tk"[^>]*>[\s\S]*?<i>)[^<]*(<\/i>)/;
const BKI = /(<button class="r-bk"[^>]*>[\s\S]*?<i>)[^<]*(<\/i>)/;
const withoutLead = (html) => html.replace(LEAD, "$1$2$3").replace(LEFT, "$1$2").replace(DIST, "$1$2").replace(MARK, "").replace(TKI, "$1$2").replace(BKI, "$1$2");

// Puts the fresh rows into `rows` in order, keeping each old row that is
// drawn the same. A row that differs only in its leave-by line's words (the
// next stop, every minute) or its distances from where you are keeps its
// node, and only those words change, so
// focus, its photo, a height change under way and a screen reader are left
// alone. Only rows that changed otherwise, or moved, are touched.
// A meal's row (version 13: meals stand among the stops) is kept while it is drawn the same. Breakfast may have
// two: the hotel's own (a div) and the picks (a button).
const rowKey = (r) => (r.dataset.id ? "s:" + r.dataset.id : r.dataset.meal ? "m:" + r.tagName + ":" + r.dataset.meal : "");
function patchRows(rows, fresh) {
  const old = new Map();
  for (const r of rows.children) if (rowKey(r)) old.set(rowKey(r), r);
  const want = [...fresh.children].map((r) => {
    const keep = rowKey(r) ? old.get(rowKey(r)) : null;
    if (!keep) return r;
    if (!r.dataset.id) return keep.outerHTML === r.outerHTML ? keep : r;
    const was = drawn.get(keep);
    const now = drawn.get(r);
    if (was === now) return keep;
    const lead = keep.querySelector(".r-lv");
    const next = r.querySelector(".r-lv");
    if (!!lead === !!next && withoutLead(was) === withoutLead(now)) {
      if (lead) {
        lead.textContent = next.textContent;
        if (lead.className !== next.className) lead.className = next.className;
      }
      const left = keep.querySelector(".r-in");
      const nleft = r.querySelector(".r-in");
      if (left && nleft && left.textContent !== nleft.textContent) left.textContent = nleft.textContent;
      const mk = keep.querySelector(".tk-mark");
      const nmk = r.querySelector(".tk-mark");
      if (mk && nmk && mk.outerHTML !== nmk.outerHTML) mk.replaceWith(nmk);
      const ti = keep.querySelector(".r-tk i");
      const nti = r.querySelector(".r-tk i");
      if (ti && nti && ti.textContent !== nti.textContent) ti.textContent = nti.textContent;
      const bi = keep.querySelector(".r-bk > i");
      const nbi = r.querySelector(".r-bk > i");
      if (bi && nbi && bi.textContent !== nbi.textContent) bi.textContent = nbi.textContent;
      const from = r.querySelectorAll(".dist");
      keep.querySelectorAll(".dist").forEach((d, i) => {
        if (from[i] && d.textContent !== from[i].textContent) d.textContent = from[i].textContent;
      });
      drawn.set(keep, now);
      return keep;
    }
    return r;
  });
  want.forEach((node, i) => {
    const at = rows.children[i];
    if (at !== node) rows.insertBefore(node, at || null);
  });
  while (rows.children.length > want.length) rows.lastElementChild.remove();
}

// The evening-before strip: its heading replaced when it changed, its rows patched as
// the ticket's own are.
function patchEve(old, fresh) {
  const h = old.querySelector(".eve-h");
  const nh = fresh.querySelector(".eve-h");
  if (h && nh && h.outerHTML !== nh.outerHTML) h.replaceWith(nh);
  const rows = old.querySelector(".rows");
  const nr = fresh.querySelector(".rows");
  if (rows && nr) patchRows(rows, nr);
  // The strip's Tonight row: replaced when it changed, added when new, gone when gone.
  const st = old.querySelector(":scope > .tk-stay");
  const ns = fresh.querySelector(":scope > .tk-stay");
  if (st && ns) {
    if (st.outerHTML !== ns.outerHTML) st.replaceWith(ns);
  } else if (ns) old.append(ns);
  else if (st) st.remove();
}

// A line of facts that differs only in its clocks (.tk-here, .tk-home): the Days view writes both in place each
// minute (showHome), so they are no reason to draw it again. Returns whether that is all that differs; the
// fresh words are then put in.
const CLOCKS = [".tk-here", ".tk-home"];
function onlyClocks(line, fresh) {
  const bare = (n) => {
    const c = n.cloneNode(true);
    for (const q of CLOCKS) { const h = c.querySelector(q); if (h) h.textContent = ""; }
    return c.outerHTML;
  };
  if (bare(line) !== bare(fresh)) return false;
  for (const q of CLOCKS) {
    const h = line.querySelector(q);
    const nh = fresh.querySelector(q);
    if (h && nh && h.textContent !== nh.textContent) h.textContent = nh.textContent;
  }
  return true;
}

// Brings the ticket on screen (`old`) in line with a freshly drawn one,
// part by part, section by section (head, next, later, tonight, facts).
// Returns the ticket now on screen. The blocks that come and go (your next
// ticket, Before you go) are handled as a stay row is: replaced when changed,
// added when new, gone when gone, so an open stop and the scroll place are kept.
// Your next ticket goes first in its section; Before you go after the first sheet of stops.
const COMES = ["tk-pre", "tk-nt"];
const comes = (n) => COMES.some((c) => n.classList.contains(c));
const shape = (list) => list.map((n) => n.tagName + "." + n.className).join(" ");
function patchPart(old, fresh) {
  const a = [...old.children].filter((n) => !comes(n));
  const b = [...fresh.children].filter((n) => !comes(n));
  if (shape(a) !== shape(b)) {
    old.replaceChildren(...fresh.childNodes);
    return;
  }
  a.forEach((n, i) => {
    if (n.classList.contains("rows")) patchRows(n, b[i]);
    else if (n.classList.contains("eve")) patchEve(n, b[i]);
    // A sheet of the day (Morning, Afternoon, Evening): its head and its rows, patched the same way.
    else if (n.classList.contains("d-part") && n.dataset.part === b[i].dataset.part) patchPart(n, b[i]);
    else if (n.outerHTML !== b[i].outerHTML && !onlyClocks(n, b[i])) n.replaceWith(b[i]);
  });
  for (const c of COMES) {
    const was = old.querySelector(":scope > ." + c);
    const now = fresh.querySelector(":scope > ." + c);
    if (was && now) {
      // Its words change in place (the minute, the next ticket moving on): the same button stays, so a
      // reader's focus on it is kept.
      if (was.outerHTML !== now.outerHTML) {
        if (was.tagName === now.tagName && was.className === now.className) {
          for (const at of [...was.attributes]) if (!now.hasAttribute(at.name)) was.removeAttribute(at.name);
          for (const at of [...now.attributes]) if (was.getAttribute(at.name) !== at.value) was.setAttribute(at.name, at.value);
          was.replaceChildren(...now.childNodes);
        } else was.replaceWith(now);
      }
    } else if (now) {
      old.prepend(now); // Before you go is put after the first sheet below
    } else if (was) was.remove();
  }
  // The first sheet may have been drawn again (another part of the day in its place): Before you go stays after it.
  const pre = old.querySelector(":scope > .tk-pre");
  const first = [...old.children].find((n) => !comes(n));
  if (pre && first && first.nextElementSibling !== pre) first.after(pre);
}
function patchTicket(old, fresh) {
  const a = [...old.children];
  const b = [...fresh.children];
  if (shape(a) !== shape(b)) {
    old.replaceWith(fresh);
    return fresh;
  }
  // The article's own class (today or not) and its line colour (--line, the CSP case) follow the fresh one.
  if (old.className !== fresh.className) old.className = fresh.className;
  for (const k of ["--line", "--line-ink"]) {
    const v = fresh.style.getPropertyValue(k);
    if (old.style.getPropertyValue(k) !== v) {
      if (v) old.style.setProperty(k, v);
      else old.style.removeProperty(k);
    }
  }
  a.forEach((n, i) => patchPart(n, b[i]));
  return old;
}

export function mountDays(root, store, { clock, where = null, storage = null, onHotel = () => {}, onMoney = () => {}, onAllDays = () => {}, onStay = () => {}, onStop = () => {}, onAddStop = () => {}, onStampBook = () => {}, held = () => false, tickets = null, onTicket = () => {}, onBooking = () => {}, onPaid = () => {}, onDoorDriver = () => {}, onDoorEdit = () => {}, onMeal = () => {}, ready = null, frames = null, onFrame = () => {}, onFrameNo = () => {}, onBefore = () => {} } = {}) {
  const count = el("button", "bar-t");
  count.type = "button";
  count.id = "dayCount";
  count.setAttribute("aria-haspopup", "dialog"); // it opens All days (#190)
  const todayKey = el("button", "bar-today");
  todayKey.type = "button";
  todayKey.id = "todayKey";
  todayKey.hidden = true;
  todayKey.setAttribute("aria-label", "Today");
  todayKey.append(el("span", "", "Today"));
  const pager = el("div", "pager");
  pager.id = "pager";
  // The stamp book's way in: the Placemat key at the foot of each day's page, under the house's name
  // (version 16; it stood in the head). A small bulb, lit while today's stamp is open, and how many stamps
  // this person has. Only while the book has stamps (the Sheet's definitions); see showStamps. The one on
  // the day in view has the id #stampBtn, for whoever gives focus back to it.
  const matKeyEl = () => {
    const b = el("button", "bar-stamp");
    b.type = "button";
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle class="d" cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="4.2"/></svg>';
    const w = el("span", "bar-stamp-w", "Placemat");
    w.setAttribute("aria-hidden", "true");
    b.append(w, el("span", "bar-stamp-n"));
    return b;
  };
  const left = el("div", "bar-l");
  left.append(count);
  // The All days key: only a look layer draws it (css/look-sunday.css); the base sheets have the counter.
  const allKey = el("button", "bar-all-k");
  allKey.type = "button";
  allKey.id = "allDaysKey";
  allKey.setAttribute("aria-haspopup", "dialog");
  allKey.append(el("span", "", "All days"));
  allKey.addEventListener("click", () => onAllDays());
  // The head stays on screen (version 16, the owner's pick): the week's bulbs, the Today key and All days;
  // under them the running head, the day in view between the day before and the day after it, each a key.
  // Settings is the bottom bar's. The counter (.bar-l) is the base sheets' own; the look does not draw it.
  const line2 = el("div", "bar-2");
  line2.append(pager, todayKey, allKey);
  const rh = el("div", "bar-3");
  const rhPrev = el("button", "rh-k rh-prev");
  const rhNext = el("button", "rh-k rh-next");
  const rhMid = el("div", "rh-m");
  const rhDay = el("span", "dh-d");
  const rhName = el("b", "dh-t");
  rhMid.append(rhDay, " ", rhName);
  for (const [b, by] of [[rhPrev, -1], [rhNext, 1]]) {
    b.type = "button";
    b.hidden = true;
    const c = el("i", "", by < 0 ? "‹" : "›");
    c.setAttribute("aria-hidden", "true");
    const w = el("span");
    if (by < 0) b.append(c, w);
    else b.append(w, c);
    // From the day a glide is going to, so two quick taps move two days; the reader's place is kept, as
    // for a date in the week.
    b.addEventListener("click", () => jump((aim === null ? cur : aim) + by, true, false));
  }
  rh.append(rhPrev, rhMid, rhNext);
  const bar = el("div", "bar");
  bar.append(left, line2, rh);

  const rail = el("div", "rail");
  rail.id = "rail";
  // A stop's own page (version 13, part 2): over Days, under the bar, as a dialog. Its top line names
  // the day and has Close; its body is js/views/ticket.js stopPageEl. Put beside the Days view (a view
  // of its own, css/base.css .view) so it covers the same place on a phone and on a computer.
  const page = el("div", "view sp");
  page.id = "stopPage";
  page.hidden = true;
  page.setAttribute("role", "dialog");
  page.setAttribute("aria-modal", "true");
  const pageTop = el("div", "sp-top");
  const pageDay = el("span", "tk-lab sp-day");
  const pageX = el("button", "r-k sp-x", "Close");
  pageX.type = "button";
  pageTop.append(pageDay, pageX);
  const pageBody = el("div", "sp-body");
  page.append(pageTop, pageBody);
  if (root.parentNode) root.after(page);
  pageX.addEventListener("click", () => closePage());
  page.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      ev.stopPropagation();
      closePage();
    }
  });
  // The model each day's page was last drawn from (by its stops' own date: an evening's stops are judged
  // by the evening), for the open stop's page.
  const judged = new Map();
  let pageSig = ""; // what the open stop's page was last drawn as
  // The demo banner: plain ground and text, above the bar, only while a demo
  // runs. Stop is local (the clock forgets the demo), so it works with no signal.
  // A demo's day the rail is kept on (the clock's subscriber, at the foot): a move away is not followed.
  let keptDay = false;
  const demo = el("div", "demo");
  demo.id = "demo";
  const demoText = el("span", "demo-t");
  const demoTime = el("b", "demo-time");
  const demoStop = el("button", "demo-stop", "Stop");
  demoStop.type = "button";
  demoStop.id = "demoStop";
  demo.append(demoText, demoStop);
  demo.hidden = true;
  demoStop.addEventListener("click", () => clock.stop());
  // The strip (js/views/board.js, #98 C, #99 A): between the top line and the
  // rail. Nothing else stands at the top of Days (version 50, 2A): the strip
  // at the very top of the phone (js/views/net.js) says when this phone is
  // not ready, and the trip check is in You.
  const board = mountBoard({ onHotel, onMoney });
  // The arrival board (effect 3B) is laid over the strip on the first open in Chicago (js/views/arrival.js), or, with no strip on screen (version 13), over the head's line of the week; it adds nothing here.
  const arrival = mountArrival(root, { stripEl: board.el, overEl: line2 });
  // The notice of the first saving (#184 B): between the board and the rail, only while this phone saves
  // its tickets for the first time (js/ready.js slipLine). Words by textContent.
  const slip = el("div", "here-slip");
  slip.setAttribute("role", "status");
  slip.setAttribute("aria-live", "off"); // the count is not read at every step (rdySay says the start and the end)
  slip.hidden = true;
  const slipP = el("p");
  slipP.append(document.createTextNode("Your tickets, seats and door codes are here, saved so they work with no signal."));
  const slipC = el("div", "here-c");
  slip.append(slipP, slipC);
  // The door (#183 L2 C): a slip at the head of Days on arrival night, with the
  // code, the address, Show to driver and Map; after midnight on the later nights
  // the same slip is the way back to the hotel. When both are due the door is
  // drawn and the notice waits (it is drawn again once the door is put away).
  const door = el("div", "door-slip");
  door.setAttribute("role", "group");
  door.hidden = true;
  let doorId = ""; // the stay the door is drawn for
  let doorKey = ""; // what Done keeps: that stay on its first evening, that night after midnight (doorNow's key)
  let doorSig = "";
  const DOOR_KEY = STORAGE_PREFIX + "doorIn";
  const doorKept = () => {
    try {
      return (storage && storage.getItem(DOOR_KEY)) || "";
    } catch {
      return "";
    }
  };
  const doorWrite = (key) => {
    try {
      if (!storage) return;
      if (key) storage.setItem(DOOR_KEY, key);
      else storage.removeItem(DOOR_KEY);
    } catch {
      // private mode: the slip comes back at the next open; We're in is not kept
    }
  };
  function drawDoor(s, nowMs) {
    // This phone's Done is kept for the slip it was tapped on; another slip (a stay, a night) clears it.
    // Never on a look-only link (issue 103): it has no way in to show.
    const d = s.viewer === true ? null : doorNow(s, nowMs, { have: (x) => !!(tickets && tickets.have && tickets.have(x)), doorIn: "" });
    const kept = doorKept();
    const shown = d && kept !== d.key ? d : null;
    if (kept && shown) doorWrite("");
    const owner = shown ? ownerOf(s) : false;
    const sig = shown ? JSON.stringify([shown, owner]) : "";
    if (sig === doorSig) return;
    doorSig = sig;
    doorId = shown ? shown.stay.id : "";
    doorKey = shown ? shown.key : "";
    // It comes on a minute's tick too: the rows someone is reading stay where they are.
    keepRail(() => {
      door.hidden = !shown;
      if (!shown) return door.replaceChildren();
      const head = el("div", "door-h");
      const lead = el("span");
      lead.append(shown.back ? "Back to the hotel" : "Tonight");
      door.setAttribute("aria-label", shown.back ? "Back to the hotel: address and map" : "Tonight’s stay: how to get in");
      const nm = typeof shown.stay.name === "string" ? shown.stay.name.trim() : "";
      head.append(lead, el("strong", "", nm));
      const nights = nightsShort(shown.night);
      if (nights) head.append(el("i", "", nights));
      door.replaceChildren(head, doorPaper(shown.stay, shown.entry, owner));
    });
    drawSlip();
  }
  door.addEventListener("click", (ev) => {
    if (!doorId) return;
    const t = ev.target;
    if (t.closest(".door-in")) {
      doorWrite(doorKey);
      drawDoor(store.state, clock.now());
    } else if (t.closest(".door-card")) onStay(doorId, t.closest(".door-card"));
    else if (t.closest(".door-k1")) onDoorDriver(doorId, t.closest(".door-k1"));
    else if (t.closest(".en-type")) onDoorEdit(doorId);
  });
  let slipSig = "";
  function drawSlip() {
    const line = ready ? ready.slip() : null;
    const sig = (line ? JSON.stringify(line) : "") + (doorSig ? "|door" : "");
    if (sig === slipSig) return;
    slipSig = sig;
    keepRail(() => {
      slip.hidden = !line || !!doorSig;
      if (!line) return;
      const a = el("span");
      a.append(document.createTextNode(line.text));
      const parts = [a];
      if (line.right) parts.push(el("span", "", line.right));
      if (line.pct !== null) {
        const scale = el("em");
        scale.setAttribute("aria-hidden", "true");
        scale.style.setProperty("--at", line.pct + "%");
        parts.push(scale);
      }
      slipC.replaceChildren(...parts);
    });
  }
  // The frame prompt (frame-on-cards 3): one slip after the door's, only when js/app.js says so at an
  // open (frameSlip below); never decided here. Kept across redraws; it goes on Not now, when a shot of
  // mine lands on its frame or its window closes (the 15-second tick), or with the trip.
  const fr = el("div", "fr-slip");
  fr.setAttribute("role", "region");
  fr.hidden = true;
  let frN = null; // the frame the slip is drawn for
  let frSig = "";
  const deskModel = () => {
    try {
      const m = frames ? frames.model() : null;
      return m && m.on === true ? m : null;
    } catch {
      return null;
    }
  };
  // A frame's tip as a sentence: a capital first letter and a full stop.
  const sentence = (t) => {
    const v = typeof t === "string" ? t.trim() : "";
    if (!v) return "";
    const s1 = v.charAt(0).toUpperCase() + v.slice(1);
    return /[.!?]$/.test(s1) ? s1 : s1 + ".";
  };
  // Inserting or taking out the slip never moves what the reader is looking at: when the view is
  // scrolled, it moves by what the rail moved (the browser's own anchoring is off: css/look-sunday.css #vDays).
  function keepRail(change) {
    const stood = root.scrollTop;
    const was = rail.getBoundingClientRect().top;
    change();
    const by = rail.getBoundingClientRect().top - was;
    if (stood <= 0 || !by) return;
    const placed = placedAt !== null && Math.abs(stood - placedAt) <= 1;
    root.scrollTop += by;
    if (placed) placedAt = root.scrollTop; // still where the app put it
  }
  function frameSlip(f) {
    const m = f ? deskModel() : null;
    const total = m ? m.frames.length : 0;
    const sig = f && m ? JSON.stringify([f.n, f.line, f.to, f.tip, f.daily === true, total]) : "";
    if (sig === frSig) return;
    keepRail(() => {
      frSig = sig;
      frN = sig ? f.n : null;
      fr.hidden = !sig;
      if (!sig) {
        fr.replaceChildren();
        fr.removeAttribute("aria-label");
        return;
      }
      const nn = two(f.n);
      fr.setAttribute("aria-label", "Photo frame " + nn);
      const band = el("div", "fr-band");
      band.append(el("span", "", "FRAME " + nn + " OF " + total), el("span", "", "UNTIL " + String(f.to || "").trim()));
      const b = el("div", "fr-b");
      const h = el("p", "fr-h");
      if (f.daily === true) {
        const chip = el("i", "fr-chip", "Daily");
        chip.setAttribute("aria-hidden", "true");
        h.append(chip);
      }
      h.append(shortLine(f.line));
      b.append(h);
      const tip = sentence(f.tip);
      if (tip) b.append(el("p", "fr-s", tip));
      const keys = el("div", "fr-keys");
      const add = el("button", "k shu fr-add", "Add photo");
      add.type = "button";
      const no = el("button", "k line fr-no", "Not now");
      no.type = "button";
      keys.append(add, no);
      b.append(keys);
      fr.replaceChildren(band, b);
    });
  }
  // The 15-second tick and the desk's changes: the slip goes when its window has closed or a shot of mine is on it.
  function checkSlip() {
    if (frN === null) return;
    const m = deskModel();
    const f = m ? m.frames.find((x) => x && x.n === frN) : null;
    const s = store.state;
    const ok = f && s.status === "ready" && s.trip && s.viewer !== true && frameState(f, tripNow(s, clock.now())) === "open" &&
      !m.photos.some((p) => p && p.frame === frN && p.by === m.me && p.state !== "refused");
    if (!ok) frameSlip(null);
  }
  fr.addEventListener("click", (ev) => {
    if (frN === null) return;
    const n = frN;
    const add = ev.target.closest(".fr-add");
    if (add) {
      onFrame(n, add);
      return;
    }
    if (ev.target.closest(".fr-no")) {
      onFrameNo(n);
      frameSlip(null);
      focusHead();
    }
  });
  root.replaceChildren(demo, bar, board.el, door, fr, slip, rail);
  if (ready) ready.subscribe(drawSlip);
  drawSlip();

  let dates = []; // the dates of the drawn tickets, in order
  let states = []; // each one's dayState
  let ahead = []; // before the trip: days until each one, else 0
  const sigs = new Map(); // date -> what its ticket was drawn from
  let cur = -1; // the index of the day in view
  let opened = false; // has it been put on today yet
  let seen = null; // { date, minutes } in the trip's zone when last drawn
  let autoId = null; // today's next stop: where the page rests (it no longer opens by itself, version 13)
  let chosen = false; // a person has opened or closed a stop by hand
  let openId = null; // the stop they left open, or null
  let whyId = null; // the first stop open in this visit: it carries the directions line

  const step = () => {
    const pg = rail.firstElementChild;
    if (!pg) return 1;
    const gap = parseFloat(getComputedStyle(rail).columnGap) || 0;
    return pg.offsetWidth + gap || 1;
  };
  const clamp = (i) => Math.max(0, Math.min(dates.length - 1, i));

  // Where an element is in the Days view's own scrolled content (transforms,
  // such as a ticket's tilt, are left out).
  function offsetIn(n) {
    let y = 0;
    while (n && n !== root) {
      y += n.offsetTop;
      n = n.offsetParent;
    }
    return y;
  }

  // The part of the Days view a row can be read in, in the same terms: below
  // the status bar and no-signal strip (the view's top padding) and the demo
  // banner and the head that stays on screen, above the tab bar.
  function readable() {
    const pad = parseFloat(getComputedStyle(root).paddingTop) || 0;
    const banner = demo.hidden ? 0 : demo.offsetHeight;
    const nav = document.getElementById("nav");
    const box = root.getBoundingClientRect();
    // Held sideways the bar is a rail beside the view, not over its foot.
    const over = (r) => (r && r.left < box.right && r.right > box.left ? Math.max(0, box.bottom - r.top) : 0);
    const navR = nav && nav.offsetHeight ? nav.getBoundingClientRect() : null;
    const under = over(navR);
    // The head stays on screen in the newspaper (css/look-sunday.css: sticky): a row is read below it.
    const stuck = bar.offsetHeight && getComputedStyle(bar).position === "sticky" ? bar.offsetHeight : 0;
    const top = root.scrollTop + pad + banner + stuck + 8;
    return { top, bottom: Math.max(top, root.scrollTop + root.clientHeight - under - 8) };
  }

  // Where today's page rests (version 13): when the next stop's block is not all on screen, the row
  // before it just under the head, so the page reads on from what was just done; then the block's
  // foot (its keys) is made to show, and its top kept below the head whatever else.
  // After midnight, while the slip at the head of Days shows (the way back to the hotel), the page rests at its
  // top, on it: gone past, nothing would say it is there. In the evening what is still to come goes first; with
  // nothing left today, the page rests on tonight's stay: that slip, or the Tonight line at the day's foot.
  function revealNext() {
    if (seen && dates[cur] === seen.date && (!door.hidden || !autoId)) {
      if (!door.hidden && (seen.minutes < NIGHT_ENDS_MIN || !autoId)) {
        root.scrollTop = 0;
        return;
      }
      if (!autoId) return revealStay();
    }
    if (cur < 0 || !autoId || (chosen && openId !== autoId)) return;
    const pg = rail.children[cur];
    const r = pg ? pg.querySelector('.r[data-id="' + CSS.escape(autoId) + '"]') : null;
    if (!r) return;
    const y = offsetIn(r);
    const h = r.offsetHeight;
    const w = readable();
    if (y >= w.top && y + h <= w.bottom) return wholeHeads(pg, y, h);
    const prev = r.previousElementSibling;
    let by = (prev ? offsetIn(prev) : y) - w.top;
    if (y + h - by > w.bottom) by = y + h - w.bottom;
    if (y - by < w.top) by = y - w.top;
    if (by) root.scrollTop += by;
    wholeHeads(pg, y, h);
  }

  function revealStay() {
    const pg = rail.children[cur];
    const b = pg ? pg.querySelector(".tk-stay") : null;
    if (!b || !b.offsetHeight) return;
    const y = offsetIn(b);
    const h = b.offsetHeight;
    const w = readable();
    if (y + h > w.bottom) root.scrollTop += Math.min(y + h - w.bottom, y - w.top);
    else if (y < w.top) root.scrollTop += y - w.top;
    wholeHeads(pg, y, h);
  }

  // Never half a heading under the head (version 16): the one the head's edge cuts (Morning, Afternoon,
  // Evening) is brought down whole, unless that would push the foot of the next stop (at y, h tall) off the
  // screen; then it goes up out of sight, whole.
  function wholeHeads(pg, y, h) {
    const w = readable();
    const edge = w.top - 8; // the head's own lower edge
    for (const part of pg.querySelectorAll(".d-part")) {
      const head = part.querySelector(":scope > .d-part-h");
      if (!head || !head.offsetHeight) continue;
      const a = offsetIn(part); // the sheet's own top, so its edge shows with its heading
      const b = offsetIn(head) + head.offsetHeight;
      if (a >= edge - 0.5 || b <= edge + 0.5) continue;
      const down = Math.min(edge - a + 4, root.scrollTop);
      if (y + h + down <= w.bottom) root.scrollTop -= down;
      else if (y >= b) root.scrollTop += b - edge;
      return;
    }
  }

  // Scrolled down past the end of the ticket in view (blank ground below
  // it, its top off screen above): back to the top, so the ticket shows.
  function unblank() {
    const tk = tkOf(rail.children[cur]);
    if (!tk) return;
    const w = readable();
    const top = offsetIn(tk);
    if (w.top > top && w.bottom > top + tk.offsetHeight) root.scrollTop = 0;
  }

  // How far down the view goes on the day in view: its end as far from the
  // bottom edge as the tallest day's (which sets how far the view scrolls;
  // under a shorter day is blank ground).
  function most(i = cur) {
    const pg = rail.children[i];
    if (!pg) return 0;
    const pad = parseFloat(getComputedStyle(rail).paddingBottom) || 0;
    const under = Math.max(0, rail.getBoundingClientRect().bottom - pad - pg.getBoundingClientRect().bottom);
    return Math.max(0, root.scrollHeight - root.clientHeight - under);
  }

  // The reader's place, from the view's own scrolls: how far down they chose
  // to be, and whether that was the end of the day (of a day that scrolls).
  // The view's moves made by keepPlace below are not theirs, so a short day
  // passed through does not lose the place.
  let want = 0;
  let atEnd = false;
  let steer = null; // where keepPlace is moving the view, until it stops
  let steerFrom = null; // where that move began; null once the reader has touched or wheeled the view, it was put there at once, or another day took over
  let finger = false; // a finger on the view, its head included (the rail's own `touching` hears the rail only)
  let steerLeft = null; // where keepPlace left the view, at rest; null once the reader has made a place since
  let steerTimer = null;
  let looks = 0; // times that move was found standing still part of the way
  let lookedAt = null; // and where, the last time
  let recheck = false; // a move through the days: measure again once rows have slid
  // Where a jump that names a day (or a reveal after it) last put the view;
  // null once the reader has scrolled away from it. Only while the view
  // still stands there may something arriving later (the slot, the strip)
  // bring the next stop clear: the reader's place is theirs (v48).
  let placedAt = null;
  let placedOn = ""; // the day that was
  function noteReader(i = cur) {
    if (placedAt !== null && Math.abs(root.scrollTop - placedAt) > 1) placedAt = null;
    steerLeft = null;
    want = root.scrollTop;
    const m = most(i);
    atEnd = m > 0 && want >= m - 2;
    recheck = false;
  }
  // keepPlace's move has stopped. Left short of where it was going (the
  // reader took the view over), where it stopped is their place. Still where
  // it began, and no finger or wheel since: the browser dropped the glide
  // before it moved (WebKit sends one scroll and a scrollend there). That is
  // not the reader: the view is put there at once, one time only.
  // stalled: no scrollend said so, only 200 ms of stillness. A busy phone can
  // hold a glide that long part of the way (v24 gate, 2026-12-31): with no
  // finger or wheel since, that is not the reader's either. The glide may
  // still be alive (put there at once meanwhile, Chrome carries it on past),
  // so it is looked at again, three times at most, and the view is put there
  // only once it has stood in one place from one look to the next.
  function steered(stalled = false) {
    clearTimeout(steerTimer);
    const to = steer;
    const at = root.scrollTop;
    if (stalled && to !== null && steerFrom !== null && Math.abs(at - to) > 1 && Math.abs(at - steerFrom) > 1 && looks < 3
      && (looks > 0 || (at > Math.min(steerFrom, to) && at < Math.max(steerFrom, to)))) {
      looks++;
      if (at === lookedAt) root.scrollTo({ top: to, behavior: "auto" });
      lookedAt = at;
      steerTimer = setTimeout(() => steered(true), 200);
      return;
    }
    if (to !== null && steerFrom !== null && Math.abs(at - to) > 1 && Math.abs(at - steerFrom) <= 1) {
      steerFrom = null;
      root.scrollTo({ top: to, behavior: "auto" });
      // There: steer stays set until this move's own scroll event, which is not the reader's either. Not there
      // (dropped too): nothing may come to clear it, so the view is taken as it stands, below.
      if (Math.abs(root.scrollTop - to) <= 1) return;
    }
    steer = null;
    if (to === null) return;
    if (Math.abs(root.scrollTop - to) > 1) noteReader();
    else steerLeft = root.scrollTop;
  }
  root.addEventListener("scroll", () => {
    if (steer === null) {
      // The last word of keepPlace's own move, come after it was taken as over: the view has not left where that put it.
      if (steerLeft !== null && Math.abs(root.scrollTop - steerLeft) <= 1) return;
      return noteReader();
    }
    // Without scrollend (older iPhone Safari), still a moment after the last scroll.
    clearTimeout(steerTimer);
    steerTimer = setTimeout(() => steered(true), 200);
  }, { passive: true });
  root.addEventListener("scrollend", () => {
    if (steer !== null) steered();
  });
  root.addEventListener("touchstart", () => { finger = true; steerFrom = null; }, { passive: true });
  const fingerUp = (ev) => {
    if (ev.touches && ev.touches.length) return;
    finger = false;
    settleOwed();
  };
  root.addEventListener("touchend", fingerUp, { passive: true });
  root.addEventListener("touchcancel", fingerUp, { passive: true });
  root.addEventListener("wheel", (ev) => { if (ev.deltaY) steerFrom = null; }, { passive: true });

  // Moving through the days: at the end of a day, to the end of this one;
  // otherwise back to the reader's place, no further down than this day goes.
  // smooth: it glides there (alongside the rail's own glide), never a jump.
  function keepPlace(smooth) {
    if (!rail.children[cur]) return;
    const m = most();
    const to = atEnd ? m : Math.min(want, m);
    if (Math.abs(root.scrollTop - to) <= 1) {
      steerFrom = null; // there and back before a glide moved: that glide is not made again on this day
      return;
    }
    if (steer !== null && Math.abs(steer - to) <= 1) return; // already gliding there (it may still be dropped)
    steer = to;
    looks = 0;
    lookedAt = null;
    steerFrom = finger ? null : root.scrollTop;
    root.scrollTo({ top: to, behavior: smooth && !calm() ? "smooth" : "auto" });
  }

  // The day in view is settled. named: a jump that names a day (it goes to
  // that day's top or today's next stop); otherwise a move through the days
  // (a swipe at rest, a square, an arrow key), which keeps the reader's place.
  let settledOn = -1;
  let placedTop = false; // the last placing was the edition's (place, below)
  function settle(named, smooth) {
    settledOn = cur;
    recheck = !named;
    if (named) {
      placedTop = false;
      steerFrom = null; // a glide still under way for the day left is not made again on this one
      unblank();
      revealNext();
      // Where the jump left the view is the reader's place on this day, even
      // when it did not have to move.
      noteReader();
      placedAt = root.scrollTop;
      placedOn = dates[cur];
      awaitFaces();
    } else {
      back();
      keepPlace(smooth);
    }
    if (owed === dates[cur]) owed = null;
  }

  // Today's page placed as an opening places it, from its top (js/views/edition.js, when the new day's edition
  // is gone). fromTop: before the day's first stop it stays at the top, once something is over it goes to Next.
  function place(fromTop) {
    clearTimeout(steerTimer);
    steer = null;
    root.scrollTop = 0;
    if (!rail.children[cur]) return;
    const m = judged.get(dates[cur]);
    const begun = !!m && m.state === "today" && m.stops.some((st) => isPast(st, m.minutes, m.nextId));
    if (!fromTop || begun) settle(true);
    else {
      settledOn = cur;
      recheck = false;
      noteReader();
      placedAt = root.scrollTop;
      placedOn = dates[cur];
      awaitFaces();
    }
    placedTop = fromTop;
  }

  // The plan as the Sheet has it now lands a moment after the page was placed from the saved one, and may be
  // another plan: a stop gone above Next left Next half under the head. The first load after an opening (the
  // page's start, or the app back on screen) places the page again when nobody has touched it since. Any other
  // time a load changes the day in view, the first row being read stays where it was, and Next is never left
  // half under the head. Never while a finger is on the page or it is still moving, and never on a minute's tick.
  let awaiting = false; // the first load since the opening has not come
  let used = false; // the page was touched since then
  let loadsSeen = 0;
  let checkedSeen = null;
  let moving = false; // the view is being scrolled, or still glides from it
  let movingTimer = null;
  // A plan that changed under a finger, or while another day was in view, is not acted on there: the day whose
  // Next may then stand half under the head is kept (its date) until the page is at rest again, or that day is
  // come back to.
  let owed = null;
  let owedTimer = null;
  // The finger is off and the page has come to rest: Next is brought down whole, no more. A moment later, so that
  // a tap's own click still finds what was under it.
  const settleOwed = () => {
    clearTimeout(owedTimer);
    if (owed) owedTimer = setTimeout(payOwed, 350);
  };
  function payOwed() {
    if (!owed || finger || touching) return; // the lift comes back here
    if (moving || steering || steer !== null || aim !== null) return settleOwed();
    if (owed !== dates[cur]) return; // another day: when it is come back to (back)
    owed = null;
    const stood = root.scrollTop;
    wholeNext(nextRow(rail.children[cur]));
    if (root.scrollTop !== stood) noteReader();
  }
  // The day come back to by a move through the days: where the reader's place there would cut Next, the place is
  // moved up to Next's top first; a page nobody had scrolled is placed as an opening places it.
  function back() {
    if (!owed || owed !== dates[cur]) return;
    if (placedAt !== null && placedOn === dates[cur] && Math.abs(want - placedAt) <= 1) {
      const to = root.scrollTop;
      root.scrollTop = 0;
      revealNext();
      want = root.scrollTop;
      placedAt = want;
      root.scrollTop = to; // keepPlace takes it there, alongside the rail
    } else {
      const next = nextRow(rail.children[cur]);
      if (!next) return;
      const w = readable();
      const at = atEnd ? most() : Math.min(want, most());
      const y = offsetIn(next);
      const top = w.top - root.scrollTop + at;
      if (y < top - 8 && y + next.offsetHeight > top - 8) want = at + y - top;
      else return;
    }
    atEnd = false;
  }
  // Next, half under the head, brought down whole.
  function wholeNext(next) {
    if (!next) return;
    const w = readable();
    const y = offsetIn(next);
    if (y < w.top - 8 && y + next.offsetHeight > w.top - 8) root.scrollTop += y - w.top;
  }
  const awaitLoad = (s, on) => {
    awaiting = on;
    used = false;
    loadsSeen = s.loads;
    checkedSeen = s.checkedAt;
  };
  for (const type of ["pointerdown", "touchstart", "wheel", "keydown"]) root.addEventListener(type, () => { used = true; }, { capture: true, passive: true });
  root.addEventListener("scroll", () => {
    moving = true;
    clearTimeout(movingTimer);
    movingTimer = setTimeout(() => { moving = false; settleOwed(); }, 200);
  }, { passive: true });
  root.addEventListener("scrollend", () => { moving = false; });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden") awaitLoad(store.state, true);
  });
  const rowsOf = (pg) => [...pg.querySelectorAll(".r, .r-ml")].filter((r) => rowKey(r) && r.offsetHeight);
  const nextRow = (pg) => (autoId ? pg.querySelector('.r[data-id="' + CSS.escape(autoId) + '"]') : null);
  const planOf = (stops, date) => JSON.stringify(list(stops).filter((x) => x && x.date === date));
  let drawnStops = []; // the plan as last drawn
  const topOf = (n) => (n ? n.getBoundingClientRect().top : null);
  // Read before a redraw: how the day in view stands. null: no load has landed, or there is nothing to keep.
  function standing(s) {
    if (awaiting && s.loads === loadsSeen && s.checkedAt !== checkedSeen) awaiting = false; // asked, and nothing was new
    const pg = rail.children[cur];
    if (!opened || s.loads === loadsSeen || s.status !== "ready") return null;
    const first = awaiting;
    awaiting = false;
    loadsSeen = s.loads;
    // With another screen up Days is only unseen (css/base.css .view: it keeps its size), so it is placed all the
    // same, and stands right when it is come back to.
    if (!pg || !root.clientHeight) return null;
    const still = steer === null && placedAt !== null && Math.abs(root.scrollTop - placedAt) <= 1;
    const busy = finger || touching || steering || aim !== null || steer !== null || (moving && !still);
    const edge = readable().top - 8;
    const top = topOf(root);
    const next = nextRow(pg);
    return {
      date: dates[cur], plan: planOf(drawnStops, dates[cur]), today: seen ? [seen.date, planOf(drawnStops, seen.date)] : null, busy, still, down: root.scrollTop > 1,
      // The rail's own rest after the opening's jump does not count: it goes sideways.
      again: first && still && !used && !chosen && states[cur] === "today" && !finger && !touching && aim === null,
      next: next ? autoId : null, nextTop: topOf(next),
      rows: rowsOf(pg).filter((r) => offsetIn(r) + r.offsetHeight > edge + 1).map((r) => [rowKey(r), topOf(r) - top]),
    };
  }
  // After it.
  function stand(was, s) {
    if (!was) return;
    if (seen && was.today && was.today[0] === seen.date && was.today[1] !== planOf(s.stops, seen.date) && (dates[cur] !== seen.date || (was.busy && !was.again))) {
      owed = seen.date;
      settleOwed();
    }
    if ((was.busy && !was.again) || was.date !== dates[cur]) return;
    const pg = rail.children[cur];
    const next = nextRow(pg);
    const changed = was.plan !== planOf(s.stops, dates[cur]);
    if (was.again) {
      if (changed || (next ? autoId : null) !== was.next || (next && Math.abs(topOf(next) - was.nextTop) > 1)) place(placedTop);
      return;
    }
    const stood = root.scrollTop;
    const now = new Map(rowsOf(pg).map((r) => [rowKey(r), r]));
    const kept = was.rows.find(([k]) => now.has(k));
    const by = kept ? topOf(now.get(kept[0])) - topOf(root) - kept[1] : 0;
    // At the page's top the top is what is being read (the slip, the day's first lines): it stays there.
    if (by && was.down) root.scrollTop += by;
    if (changed) wholeNext(next);
    // A shorter day: no further down than it goes, never back to its top.
    if (changed && root.scrollTop > most()) root.scrollTop = most();
    if (root.scrollTop === stood) return;
    noteReader();
    if (was.still) placedAt = root.scrollTop;
  }

  // The app's own faces land after the page was placed (font-display: swap), and long lines wrap otherwise in the
  // stand-in one: every row above Next changes height, and Next went under the head. Today's page is placed again,
  // as long as nobody has touched or scrolled it and nothing glides; anyone else is left where they are.
  // The promise, not the loadingdone event: WebKit does not send that for faces a style sheet asked for.
  let facesOwed = false;
  function awaitFaces() {
    const faces = document.fonts;
    if (facesOwed || !faces || faces.status !== "loading") return;
    facesOwed = true;
    faces.ready.then(() => {
      facesOwed = false;
      const still = placedAt !== null && placedOn === dates[cur] && Math.abs(root.scrollTop - placedAt) <= 1;
      if (used || chosen || !still || !root.clientHeight || states[cur] !== "today" || finger || touching || aim !== null || steer !== null) return;
      place(placedTop);
    });
  }

  // A jump to a day: named (the default) for one that names it, false for a
  // move through the days.
  let aim = null; // the day a smooth jump is gliding to, until the strip comes to rest
  // The rail gliding by itself (a jump, or onto a day: toDay) is also at rest once it stands still: a glide
  // cut short may send no scrollend (WebKit, v12 gates, 2026-12-22). Its rest waits for the rail's stillness.
  let steering = false;
  let restTimer = null;
  let fixes = 0; // times the rail was put on its day at once since it last stood squarely on one
  function armRest() {
    steering = true;
    clearTimeout(restTimer);
    restTimer = setTimeout(stillRail, 150);
  }
  function jump(index, smooth = false, named = true) {
    if (!dates.length) return;
    keptDay = false;
    const was = cur;
    const moves = clamp(index) !== cur;
    // A second tap on the day already being glided to (a double-click, an
    // arrow at the first or last day) leaves that glide alone: a scroll
    // issued again to where the rail already stands sends no scrollend, and
    // only that rest ends the glide's protection.
    const again = !moves && smooth && aim === cur;
    if (again) showDay();
    else goDay(index, smooth);
    // A scroll the view has made but not yet told of (its event comes with
    // the next frame) is the reader's place, on the day it was made on. Read
    // only now: reading the view's layout before the squares change makes
    // the current one fade in when the app opens. Not where keepPlace left the
    // view (a short day's end, short of the reader's place): that is not theirs.
    const left = steerLeft !== null && Math.abs(root.scrollTop - steerLeft) <= 1;
    if (was >= 0 && steer === null && !left && Math.abs(root.scrollTop - want) > 1) noteReader(was);
    // The repeat keeps the glide's protection only while the rail is still
    // off that day, or Days is still looking at where it landed (steering:
    // put there at once, it may yet be carried on); once it is there, the
    // protection ends as for any tap.
    aim = moves && smooth && !calm() ? cur : again && (offDay() || steering) ? aim : null;
    settle(named, smooth);
    // The rail does not move (the day's own square, an arrow at either end):
    // no rest will come to end the re-measure, so none is started.
    if (!moves && !again) recheck = false;
  }

  // Copy meeting details: copy a stop's meeting details and pin a note showing exactly what went.
  const msgTimers = new WeakMap();
  async function copyMeeting(r, key) {
    const s = store.state;
    const stop = list(s.stops).find((x) => x && x.id === r.dataset.id);
    if (!stop) return;
    const day = list(s.eves).concat(list(s.days)).find((d) => d && d.date === stop.date) || null;
    const text = meetText(stop, day, s.trip);
    const hadFocus = document.activeElement === key;
    const ok = await copyText(text);
    if (!r.isConnected || !key.isConnected) return;
    const btns = key.closest(".r-btns");
    // The note stands after the keys, and after the caption that belongs to Directions.
    const anchor = btns.nextElementSibling && btns.nextElementSibling.classList.contains("r-why") ? btns.nextElementSibling : btns;
    let note = r.querySelector(".r-memo");
    if (!note) {
      note = el("div", "r-memo");
      note.setAttribute("role", "status");
      const head = el("div", "r-memo-h");
      const lead = el("span");
      lead.append(el("span", "r-memo-t"));
      const tick = el("b", "", "✓");
      tick.setAttribute("aria-hidden", "true");
      head.append(lead, tick);
      note.append(head, el("pre"), el("small", "", "Only the name, time and place. No link, ticket or booking number."));
      anchor.after(note);
    }
    note.querySelector("pre").textContent = text;
    // A screen reader announces a live region that changes, so it is emptied
    // and filled again on the next frame, on every tap.
    const say = note.querySelector(".r-memo-t");
    say.textContent = "";
    const words = ok ? "Copied. Paste it in your chat" : "Couldn’t copy. Press and hold the text to copy it";
    requestAnimationFrame(() => { say.textContent = words; });
    note.classList.toggle("is-failed", !ok);
    note.querySelector(".r-memo-h b").hidden = !ok;
    clearTimeout(msgTimers.get(key));
    const rest = () => {
      if (!key.isConnected) return;
      key.classList.remove("is-done");
      key.replaceChildren("Copy meeting details");
    };
    if (ok) {
      key.classList.add("is-done");
      key.textContent = "Copied ✓";
      msgTimers.set(key, setTimeout(rest, 4000));
    } else {
      rest();
    }
    // The fallback copy takes focus with it: back on the key.
    if (hadFocus && (document.activeElement === document.body || !document.activeElement)) key.focus({ preventScroll: true });
    // On the stop's page (version 13), that page scrolls, not Days behind it (review item 5): the note in view
    // under the page's top line and above the bar.
    if (page.contains(note)) {
      const box = page.getBoundingClientRect();
      const nav = document.getElementById("nav");
      const navR = nav && nav.offsetHeight ? nav.getBoundingClientRect() : null;
      const floor = navR && navR.left < box.right && navR.right > box.left ? Math.min(box.bottom, navR.top) : box.bottom;
      const top = box.top + pageTop.offsetHeight + 8;
      const bottom = Math.max(top, floor - 8);
      const r = note.getBoundingClientRect();
      let by = 0;
      if (r.bottom > bottom) by = r.bottom - bottom;
      if (r.top - by < top) by = r.top - top;
      if (by) page.scrollTo({ top: page.scrollTop + by, behavior: calm() ? "auto" : "smooth" });
      return;
    }
    // Bring the note into view above the slot and the bar, as goStop does.
    const w = readable();
    const y = offsetIn(note);
    const h = note.offsetHeight;
    let by = 0;
    if (y + h > w.bottom) by = y + h - w.bottom;
    if (y - by < w.top) by = y - w.top;
    if (by) root.scrollTo({ top: root.scrollTop + by, behavior: calm() ? "auto" : "smooth" });
  }

  // Version 13: no stop opens by itself; today's next stop prints its own lines and keys closed.
  // A stop opened by hand is a page of its own over Days (part 2): drawn, kept in step with the
  // plan, and taken away here.
  function applyOpen() {
    const id = chosen ? openId : null;
    for (const r of rail.querySelectorAll(".r[data-id]")) {
      const on = r.dataset.id === id;
      if (r.classList.contains("is-open") !== on) r.classList.toggle("is-open", on);
    }
    showPage(id);
  }

  // The day in view changed: a choice made by hand no longer holds.
  function setCur(i) {
    if (i === cur) return;
    cur = i;
    if (chosen) {
      chosen = false;
      openId = null;
      applyOpen();
    }
  }

  const focusHead = () => {
    const k = daysKey();
    if (k) k.focus({ preventScroll: true });
  };

  // The Today key (Mo, 2026-12-12, look A): only while some day is today and another day is in view.
  // It changes the head's layout, so while the rail is being swiped or glides (follow) it is left as it was
  // and put right when the rail comes to rest: a reflow in the head mid-glide made WebKit's snap re-aim
  // (days e2e, "a glide stopped between two days", 5 of 12 runs).
  function syncKey() {
    const t = states.indexOf("today");
    const away = dates.length > 0 && t >= 0 && t !== cur;
    const hadFocus = document.activeElement === todayKey;
    todayKey.hidden = !away;
    if (away) todayKey.dataset.dir = t < cur ? "back" : "on";
    count.classList.toggle("with-key", away);
    count.classList.toggle("has-word", away && !!(count.querySelector("i")));
    if (!away && hadFocus) focusHead();
  }

  function showDay(holdKey = false) {
    const word = !dates.length ? "" : states[cur] === "today" ? "today" : states[cur] === "used" ? "used" : ahead[cur] === 1 ? "tomorrow" : ahead[cur] > 1 ? "in " + ahead[cur] + " days" : "";
    const parts = [];
    if (dates.length) parts.push(el("span", "bar-n", "Day " + (cur + 1) + " of " + dates.length));
    if (word) parts.push(" ", el("i", "", word));
    if (dates.length) {
      // The boxed "All days" mark follows the word (#190 B, A). Its words are drawn by css/days.css (.bar-all), so the counter's own text stays "Day 3 of 11 today".
      const mark = el("em", "bar-all");
      mark.setAttribute("aria-hidden", "true");
      parts.push(mark);
    }
    count.replaceChildren(...parts);
    count.hidden = !dates.length;
    // The ink of the day on screen, for the head's rule and the bar (the look reads --spot-now); set when the
    // day changes, never on a scroll.
    root.style.setProperty("--spot-now", dates.length ? dayInk(cur + 1) : "");
    if (!holdKey) syncKey();
    rail.querySelectorAll(".pg[data-date]").forEach(page => {
      page.classList.toggle("is-neighbor", page.dataset.date === dates[cur - 1] || page.dataset.date === dates[cur + 1]);
    });
    showRunning();
    markMat();
    // A week too long for its row (a look that lets it scroll): the day on screen kept in view.
    const sq = pager.children[cur];
    if (sq && pager.scrollWidth > pager.clientWidth + 1) {
      const l = sq.offsetLeft - pager.offsetLeft;
      if (l < pager.scrollLeft) pager.scrollLeft = l;
      else if (l + sq.offsetWidth > pager.scrollLeft + pager.clientWidth) pager.scrollLeft = l + sq.offsetWidth - pager.clientWidth;
    }
    pager.querySelectorAll(".sq").forEach((b, i) => {
      b.classList.toggle("is-cur", i === cur);
      b.classList.toggle("is-done", states[i] === "used");
      b.classList.toggle("is-today", states[i] === "today");
      if (i === cur) b.setAttribute("aria-current", "date");
      else b.removeAttribute("aria-current");
    });
    // Today's ink at the root (menu B: Tickets, Settings and the other sheets print in today's colour); none
    // before or after the trip, when the look falls back to the house's.
    const today = states.indexOf("today");
    if (today >= 0) document.documentElement.style.setProperty("--spot-today", dayInk(today + 1));
    else document.documentElement.style.removeProperty("--spot-today");
  }

  // The running head: "Today · Mon Dec 28", or before the trip "Sat Dec 26, in 3 days", and under it the owner's
  // name for the day (Days.main), nothing when there is none; on either side the day before and the day after,
  // each a key in that day's own ink. Only words change here and the line has a fixed height and columns of its
  // own (css/look-sunday.css .bar-3), so nothing around it is laid out again while the rail glides.
  let themes = []; // each day's name
  const say = (n, w) => { if (n.textContent !== w) n.textContent = w; };
  function showRunning() {
    const date = dates[cur];
    const here = document.activeElement;
    for (const [b, i, words] of [[rhPrev, cur - 1, "Day before, "], [rhNext, cur + 1, "Next day, "]]) {
      const there = !!date && i >= 0 && i < dates.length;
      if (b.hidden === there) b.hidden = !there;
      if (!there) continue;
      const short = dayShort(dates[i]);
      say(b.querySelector("span"), short.split(" ")[0]);
      b.style.setProperty("--spot", dayInk(i + 1));
      if (b.getAttribute("aria-label") !== words + short) b.setAttribute("aria-label", words + short);
    }
    // At either end the key that brought the reader there is gone: focus goes to the other one.
    if (here === rhPrev && rhPrev.hidden && !rhNext.hidden) rhNext.focus({ preventScroll: true });
    if (here === rhNext && rhNext.hidden && !rhPrev.hidden) rhPrev.focus({ preventScroll: true });
    const n = states.includes("today") ? 0 : ahead[cur] || 0;
    say(rhDay, !date ? "" : (states[cur] === "today" ? "Today · " : "") + folioDate(date) + (n === 1 ? ", tomorrow" : n > 1 ? ", in " + n + " days" : ""));
    say(rhName, (date && themes[cur]) || "");
  }
  // The trip's time and the time at home on every page's line of facts ("Chicago 13:10", "Toronto 14:10"),
  // written each minute outside the page's drawing.
  let clockTz = TRIP_TZ;
  const hereWords = (nowMs) => (nowMs ? TRIP_PLACE + " " + hm(tripClock(nowMs, clockTz).minutes) : "");
  const homeWords = (nowMs) => (nowMs ? HOME_PLACE + " " + hm(tripClock(nowMs, HOME_TZ).minutes) : "");
  function showHome(nowMs) {
    for (const [q, w] of [[".tk-here", hereWords(nowMs)], [".tk-home", homeWords(nowMs)]]) for (const n of rail.querySelectorAll(q)) say(n, w);
  }

  function goDay(index, smooth = false) {
    if (!dates.length) return;
    setCur(clamp(index));
    showDay();
    const glide = smooth && !calm();
    fixes = 0;
    // Put there at once, it rests there now; unless a glide is still under way (a redraw mid-glide), whose
    // own rest says so later (atRest).
    if (glide) delete rail.dataset.rest;
    else if (!steering) rail.dataset.rest = String(cur);
    rail.scrollTo({ left: cur * step(), behavior: glide ? "smooth" : "auto" });
    if (glide) armRest();
  }

  // The day in view is kept when the strip changes width (crossing into or
  // out of the two panes): the scroll position is in pixels, so it would land
  // on a neighbouring day. A phone turned sideways already keeps its day, so
  // a change from one phone shape to the other is left alone.
  let knownW = 0;
  let knownPhone = isPhone();
  const resizing = () => knownW > 0 && rail.clientWidth !== knownW && !(knownPhone && isPhone());
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(() => {
      const w = rail.clientWidth;
      if (w === knownW) return;
      const was = knownW;
      const wasPhone = knownPhone;
      knownW = w;
      knownPhone = isPhone();
      if (!was || !w || !dates.length || (wasPhone && knownPhone)) return;
      rail.scrollTo({ left: cur * step(), behavior: "auto" });
    }).observe(rail);
  }

  // The day in view follows the rail as it is swiped.
  function follow() {
    const i = clamp(Math.round(rail.scrollLeft / step()));
    if (aim === null && !keptDay && i !== cur) {
      setCur(i);
      showDay(true);
    }
  }
  rail.addEventListener("scroll", () => {
    if (!dates.length || resizing()) return;
    follow();
    // Moved off the day it rested on (snapping, a scrollbar, a resize, Days' own glide): no longer at rest.
    if (rail.dataset.rest != null && offDay()) delete rail.dataset.rest;
    // Swiped by a finger, or gliding onto a day by itself (toDay), the rail is
    // also at rest once it has stood still (below): a glide stopped part way
    // may never send scrollend.
    if (!("onscrollend" in rail) || touched || steering || keptDay) {
      clearTimeout(restTimer);
      restTimer = setTimeout(stillRail, 150);
    }
  }, { passive: true });

  // The rail squarely on the day in view: that page's middle at the rail's.
  // The browser's snapping nearly always leaves it so, but on an iPhone a
  // glide stopped part way (a quick swipe catching the last one's glide) can
  // stay where it stopped, between two days (the owner's recording, 2026-11-28).
  function offDay() {
    const pg = rail.children[cur];
    if (!pg || !rail.clientWidth || resizing()) return 0;
    const a = pg.getBoundingClientRect();
    const b = rail.getBoundingClientRect();
    const by = a.left + a.width / 2 - (b.left + b.width / 2);
    return Math.abs(by) > 2 ? by : 0;
  }
  // Left between two days: on to the nearer one. True while it glides there
  // (its own rest follows); a calm one moves at once. stalled: its own glide
  // there stood still short of the day with no rest told of (WebKit, v12 gate,
  // 2026-12-22: the rail stayed 20 px short and nothing aimed it again), so
  // it goes the rest of the way at once.
  function toDay(stalled = false) {
    const by = offDay();
    if (!by) {
      steering = false;
      fixes = 0;
      return false;
    }
    const smooth = !calm() && !stalled;
    rail.scrollTo({ left: rail.scrollLeft + by, behavior: smooth ? "smooth" : "auto" });
    // Its rest is also timed by stillness, even should the glide never move at all.
    if (smooth) {
      armRest();
      return true;
    }
    // Put there at once. The glide this replaces may still be alive in the browser: the stillness that
    // called it stalled can be a busy phone, not a stopped glide, and Chrome then carries the glide on
    // past the day (v13 gate, 2026-12-22: a square for day 5 ended on day 6). So this is not yet the
    // rest: the day aimed at is kept and the rail is looked at again, three times at most.
    if (stalled && fixes < 3) {
      fixes++;
      armRest();
      return true;
    }
    // The last look: put there at once and taken as the rest without a further look. Bounded on purpose. A
    // carry after this one would leave the rail off its day; the scroll listener then drops data-rest, so no
    // rest is claimed there, and the next touch, tap or rest puts it right.
    steering = false;
    fixes = 0;
    return false;
  }

  // A swipe has come to rest on another day. Never with a finger on the rail
  // (when it lifts), and never between two days: the rail is put on one
  // first, so the view keeps the reader's place on a day that is in view.
  const atRest = (stalled = false) => {
    clearTimeout(restTimer);
    if (touching) {
      restLate = true;
      return;
    }
    if (!dates.length) {
      aim = null;
      return;
    }
    // The day is read from where the rail stands now: a rest timed by
    // stillness can come before the scroll event of the rail's last move
    // (a busy phone), and the day that event names is the nearer one.
    if (!resizing()) follow();
    if (toDay(stalled)) return;
    aim = null;
    syncKey();
    if (cur !== settledOn) settle(false, true);
    else if (recheck) keepPlace(true);
    // Rows slide only while the day in view changes: later ones (a minute
    // tick opening the next stop) never move the view.
    recheck = false;
    rail.dataset.rest = String(cur); // the day the rail has come to rest on (tests ask this, not the pixels)
  };
  rail.addEventListener("scrollend", () => atRest());
  // Without scrollend (older iPhone Safari), or after a finger, the rail is at
  // rest once it has not moved for 150 ms and no finger is on it: a finger
  // held still mid-drag is a peek at the next day, not a move to it.
  let touching = false;
  let touched = false; // a finger has swiped the rail (a mouse or trackpad never sets it)
  let restLate = false;
  function stillRail() {
    if (touching) restLate = true;
    else atRest(steering);
  }
  // A deliberate swipe or horizontal wheel gesture takes control of the rail.
  rail.addEventListener("touchmove", () => { aim = null; keptDay = false; }, { passive: true });
  rail.addEventListener("wheel", ev => {
    if (ev.deltaX || ev.shiftKey) {
      aim = null;
      keptDay = false;
      steering = false;
      fixes = 0;
      delete rail.dataset.rest;
      // A rest still waiting from Days' own glide (a square, an arrow) would pull the strip onto a day mid swipe.
      clearTimeout(restTimer);
    }
  }, { passive: true });
  rail.addEventListener("touchstart", () => {
    touching = touched = true;
    keptDay = false;
    steering = false; // a finger takes the rail over
    fixes = 0;
    delete rail.dataset.rest;
  }, { passive: true });
  const lift = (ev) => {
    if (ev && ev.touches && ev.touches.length) return; // another finger is still on it
    touching = false;
    if (!restLate) return;
    restLate = false;
    clearTimeout(restTimer);
    restTimer = setTimeout(stillRail, 150);
  };
  rail.addEventListener("touchend", lift, { passive: true });
  rail.addEventListener("touchcancel", lift, { passive: true });
  // A row that slid open or shut after a move through the days (the day in
  // view changed, so a stop opened by hand closed and today's next opened):
  // the place is measured again on its final height.
  rail.addEventListener("transitionend", (ev) => {
    // Not while the rail is being swiped or stands between two days: its rest measures again.
    if (recheck && ev.propertyName === "grid-template-rows" && settledOn === cur && !touching && !offDay()) keepPlace(true);
  });
  pager.addEventListener("click", (ev) => {
    const b = ev.target.closest(".sq");
    if (b) jump(Number(b.dataset.i), true, false);
  });
  count.addEventListener("click", () => onAllDays());
  todayKey.addEventListener("click", () => { const t = states.indexOf("today"); if (t >= 0) jump(t, true, false); });
  root.addEventListener("keydown", (ev) => {
    if (ev.target.closest("input, textarea, select")) return;
    if ((ev.key === "Enter" || ev.key === " ") && ev.target.classList.contains("r-b")) {
      ev.preventDefault();
      toggle(ev.target.closest(".r"));
      return;
    }
    arrow(ev);
  });
  // The arrow keys move the days.
  function arrow(ev) {
    // Not on a phone: from the day the strip is gliding to, so two quick presses move two days.
    const from = aim === null || isPhone() ? cur : aim;
    if (ev.key === "ArrowRight") jump(from + 1, true, false);
    if (ev.key === "ArrowLeft") jump(from - 1, true, false);
  }
  // On a computer they also work with nothing focused (focus on the page
  // itself), so a person does not have to click into Days first. Never while
  // a field, the register or a sheet is in use, nor while Before covers the
  // ticket's pane.
  document.addEventListener("keydown", (ev) => {
    if (ev.target !== document.body && ev.target !== document.documentElement) return;
    if (!isWide() || ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey) return;
    if (!root.classList.contains("is-active")) return;
    const phone = root.closest(".phone");
    if (phone && /(^|\s)[a-z]+-open(\s|$)/.test(phone.className)) return;
    if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return; // Tab and the rest are the browser's
    ev.preventDefault(); // its own arrow scrolling would move the strip a second time
    arrow(ev);
  });

  // A tap on a stop opens its page; Close (or Escape) puts it away, focus back on the stop.
  function toggle(r) {
    if (!r || !r.dataset.id) return;
    chosen = true;
    recheck = false;
    openId = r.dataset.id;
    applyOpen();
    if (!page.hidden) pageX.focus({ preventScroll: true });
  }
  function closePage() {
    const id = openId;
    if (!id) return;
    openId = null;
    applyOpen();
    const r = rail.querySelector('.r[data-id="' + CSS.escape(id) + '"]');
    const b = r && r.querySelector(".r-b");
    if (b) b.focus({ preventScroll: true });
    // The stop on screen under the head (review item 7: one opened from Find, or from a row then scrolled past,
    // was left out of sight). Only when it is not already in view; that place is then the reader's.
    if (r && r.closest(".pg") === rail.children[cur]) {
      const w = readable();
      const y = offsetIn(r);
      const h = r.offsetHeight;
      let by = 0;
      if (y + h > w.bottom) by = y + h - w.bottom;
      if (y - by < w.top) by = y - w.top;
      if (by) {
        root.scrollTo({ top: root.scrollTop + by, behavior: "auto" });
        noteReader();
        placedAt = root.scrollTop;
      }
    }
  }
  // Draws the open stop's page, or puts it away (id null, or the stop gone from the plan). A redraw that
  // changes nothing leaves it alone; one that does keeps its scroll place and the key that had focus.
  function showPage(id) {
    const stop = id ? list(store.state.stops).find((x) => x && x.id === id && !x.deleted) : null;
    const model = stop ? judged.get(stop.date) : null;
    const phone = root.closest(".phone");
    if (!stop || !model) {
      if (id && !stop) openId = null;
      if (!page.hidden) {
        page.hidden = true;
        page.classList.remove("is-active");
        pageBody.replaceChildren();
        if (phone) phone.classList.remove("sp-open");
        behind(false);
      }
      return;
    }
    const fresh = stopPageEl(stop, model);
    // The stop's day's ink (js/dayinks.js): the page and its photo print in it (the look reads --spot).
    page.style.setProperty("--spot", dayInk(dates.indexOf(stop.date) + 1));
    const sig = fresh.outerHTML;
    const now = pageBody.firstElementChild;
    if (!now || now.dataset.id !== id) {
      pageBody.replaceChildren(fresh);
      page.scrollTop = 0;
    } else if (sig !== pageSig) {
      // The plan or the minute changed what the page says: drawn again in place, its scroll place,
      // the copied-details note and the key that had focus kept. The place is read first: taking the kept
      // parts out of the old drawing shortens it, and the page's scroll would be cut back.
      const y = page.scrollTop;
      const memo = now.querySelector(".r-memo");
      if (memo) fresh.querySelector(".r-btns").after(memo);
      // The photo stays the one already printed: a new one would develop again (A1) on every minute.
      const was = now.querySelector(".sp-ph");
      const ph = fresh.querySelector(".sp-ph");
      const src = (f) => { const i = f && f.querySelector("img"); return i ? i.getAttribute("src") : null; };
      if (was && ph && src(was) === src(ph)) ph.replaceWith(was);
      // And its history line, when it says the same: a new one would play its entrance again (review item 3).
      const nugWas = now.querySelector(".nug");
      const nug = fresh.querySelector(".nug");
      if (nugWas && nug && nugWas.outerHTML === nug.outerHTML) nug.replaceWith(nugWas);
      const a = document.activeElement;
      const had = a && now.contains(a) ? a.className.split(" ")[0] : "";
      pageBody.replaceChildren(fresh);
      page.scrollTop = y;
      const back = had ? fresh.getElementsByClassName(had)[0] : null;
      if (back) back.focus({ preventScroll: true });
    }
    pageSig = sig;
    if (!whyId) whyId = id;
    const why = pageBody.querySelector(".r-why");
    if (why) why.hidden = id !== whyId;
    pageDay.replaceChildren("Stop ", el("i", "", dayHead(stop.date).en));
    page.setAttribute("aria-label", "Stop: " + (typeof stop.title === "string" && stop.title.trim() ? stop.title.trim() : "Stop"));
    if (page.hidden) {
      page.hidden = false;
      page.classList.add("is-active");
      // The page's own class (review item 2): the stop sheet's stop-open comes and goes with Edit while the page stays.
      if (phone) phone.classList.add("sp-open");
      behind(true);
    }
  }
  // The day under an open stop's page (a modal dialog) cannot be reached by tab or a screen reader.
  function behind(on) {
    for (const c of root.children) c.inert = on;
  }
  // A mouse press on a neighboring control must not focus it and scroll
  // the strip before the click has a chance to select its day.
  // The day a jump is gliding to is never a neighbor: while the glide holds
  // aim, cur stays on that day, and this guard keeps it so should cur ever
  // fall back to the day the glide left, where a click on the chosen day's
  // stay row or a stop only selected the day it was already going to (CI
  // 2026-11-27, stay.e2e).
  const neighborPaper = (ev) => {
    const paper = ev.target.closest(".pg.is-neighbor .d-card");
    return paper && !(aim !== null && paper.closest(".pg").dataset.date === dates[aim]) ? paper : null;
  };
  rail.addEventListener("pointerdown", (ev) => {
    if (ev.button === 0 && ev.pointerType === "mouse" && neighborPaper(ev)) ev.preventDefault();
  });
  // A stop's row on the rail, or the open stop's page: the keys inside either are the same.
  const rowOf = (n) => n.closest(".r[data-id], .sp-in[data-id]");
  const onTap = (ev) => {
    // A finger too since version 16: on a phone 11 px of each neighbouring card shows, and a tap on that edge
    // goes to its day, never to the stop or key under it. (detail is 0 for a keyboard's press.)
    const paper = ev.detail > 0 && neighborPaper(ev);
    if (paper) {
      ev.preventDefault();
      jump(dates.indexOf(paper.closest(".pg").dataset.date), true, false);
      return;
    }
    if (where && ev.target.closest(".r-hereoff")) {
      where.ask(); // the phone's own question follows; the stop stays as it is
      return;
    }
    // A meal's row: its picks. Not a stop: the open stop, the next stop and
    // the held place stay as they are. A meal with nothing to open does nothing.
    const meal = ev.target.closest("button.r-ml");
    if (meal) {
      const date = meal.closest(".pg").dataset.date;
      const which = meal.dataset.meal;
      const box = () => rail.querySelector('.pg[data-date="' + CSS.escape(date) + '"] button.r-ml[data-meal="' + CSS.escape(which) + '"]');
      onMeal(date, which, () => box() || meal);
      return;
    }
    if (ev.target.closest(".r-ml")) return;
    // Your next ticket, a block in the page: the same stub its stop's Show ticket opens.
    const ntb = ev.target.closest(".tk-nt");
    if (ntb) {
      onTicket(ntb.dataset.stop, ntb);
      return;
    }
    if (ev.target.closest(".tk-pre")) {
      onBefore();
      return;
    }
    if (ev.target.closest(".bar-stamp")) {
      onStampBook();
      return;
    }
    const stay = ev.target.closest(".tk-stay");
    if (stay) {
      // A look-only link's stay row is plain print (issue 103): nothing opens.
      if (stay.dataset.stay) onStay(stay.dataset.stay, stay);
      return;
    }
    const add = ev.target.closest(".tk-add");
    if (add) {
      onAddStop(add.dataset.date);
      return;
    }
    // Who paid? under the stop that has just passed: the register, with the stop's name in "what was it?".
    const who = ev.target.closest(".r-who");
    if (who) {
      const r = rowOf(who);
      if (r) onPaid(r.dataset.id);
      return;
    }
    // Show ticket (the next stop's key, or the stop page's): the stub.
    const show = ev.target.closest(".r-tk, .r-k-tk");
    if (show) {
      const r = rowOf(show);
      if (r) onTicket(r.dataset.id, show);
      return;
    }
    const slip = ev.target.closest(".r-bk");
    if (slip) {
      const r = rowOf(slip);
      if (r) onBooking(r.dataset.id, slip);
      return;
    }
    const tk0 = ev.target.closest(".r-tk0");
    if (tk0) {
      const r = rowOf(tk0);
      if (r) onStop(r.dataset.id, { at: "ticket", coming: true });
      return;
    }
    // A frame's line: Photos on that frame. The row stays as it is.
    const frl = ev.target.closest(".r-fr");
    if (frl) {
      onFrame(Number(frl.dataset.frame), frl);
      return;
    }
    // Lost? (#152 C), on the row or on the stop's page: the share sheet, else the stop's page opens
    // and its meeting details are copied as Copy meeting details copies them (the note under its keys).
    const lost = ev.target.closest(".r-lost");
    if (lost) {
      const r = rowOf(lost);
      const sh = globalThis.navigator && typeof navigator.share === "function" ? navigator.share.bind(navigator) : null;
      const st = r && list(store.state.stops).find((x) => x && x.id === r.dataset.id);
      if (sh && st) {
        // Straight from the tap: no await before it. A cancelled share says nothing.
        try {
          const p = sh({ text: meetText(st, list(store.state.eves).concat(list(store.state.days)).find((d) => d && d.date === st.date) || null, store.state.trip) });
          if (p && typeof p.catch === "function") p.catch(() => {});
        } catch (e) { /* cancelled or refused: nothing to say */ }
      } else if (r) {
        // No share sheet: the stop's page opens and its meeting details are copied there.
        if (!r.classList.contains("sp-in")) toggle(r);
        const box = r.classList.contains("sp-in") ? r : pageBody.querySelector(".sp-in");
        const k = box && box.querySelector(".r-msg");
        if (k) copyMeeting(box, k);
      }
      return;
    }
    const msg = ev.target.closest(".r-msg");
    if (msg) {
      const r = rowOf(msg);
      if (r) copyMeeting(r, msg);
      return;
    }
    const det = ev.target.closest(".r-k-open");
    if (det) {
      toggle(rowOf(det));
      return;
    }
    const edit = ev.target.closest(".r-edit");
    if (edit) {
      const r = rowOf(edit);
      if (r) onStop(r.dataset.id);
      return;
    }
    if (ev.target.closest("a, button")) return;
    // A tap or drag on the note (to select its text) leaves the stop open.
    if (ev.target.closest(".r-memo")) return;
    if (ev.target.closest(".sp")) return;
    toggle(ev.target.closest(".r[data-id]"));
  };
  rail.addEventListener("click", onTap);
  page.addEventListener("click", onTap);

  function drawPager() {
    pager.replaceChildren(...dates.map((date, i) => {
      const b = el("button", "sq");
      b.type = "button";
      b.dataset.i = String(i);
      // The day's ink (js/dayinks.js), for the look's colour bar under the date.
      b.style.setProperty("--spot", dayInk(i + 1));
      b.setAttribute("aria-label", dayShort(date));
      // The weekday letter and the date, drawn only by a look layer (css/look-sunday.css); the label says it whole.
      const letter = el("small", "", weekLetter(date));
      const num = el("span", "", String(Number(date.slice(8))));
      letter.setAttribute("aria-hidden", "true");
      num.setAttribute("aria-hidden", "true");
      b.append(letter, num);
      return b;
    }));
  }

  // Where focus is in the rail, to put it back if a redraw took it away.
  function focusSpot() {
    const a = document.activeElement;
    if (!a || !rail.contains(a)) return null;
    const r = a.closest(".r[data-id]");
    // A ticket's own buttons, found again by their day.
    const own = ["tk-stay", "tk-add", "r-ml", "tk-nt", "tk-pre"].find((c) => a.classList.contains(c));
    const pg = own ? a.closest(".pg") : null;
    return { node: a, id: r ? r.dataset.id : null, cls: a.className, on: pg ? pg.dataset.date : null, own, stay: own === "tk-stay" ? a.dataset.stay : null, meal: own === "r-ml" ? a.dataset.meal : null, inEve: !!a.closest(".eve") };
  }
  function restoreFocus(spot) {
    if (!spot || document.activeElement === spot.node) return;
    let target = spot.node.isConnected ? spot.node : null;
    if (!target && spot.id) {
      const r = rail.querySelector('.r[data-id="' + CSS.escape(spot.id) + '"]');
      target = r && ((spot.cls && r.getElementsByClassName(spot.cls.split(" ")[0])[0]) || r.querySelector(".r-b"));
    }
    if (!target && spot.on) {
      const pg = rail.querySelector('.pg[data-date="' + CSS.escape(spot.on) + '"]');
      // A ticket can hold two stay rows (the strip's and its own): the same one.
      if (pg && spot.stay) target = [...pg.querySelectorAll(".tk-stay")].find((x) => x.dataset.stay === spot.stay && !!x.closest(".eve") === spot.inEve);
      // A meal's box replaced by a redraw: the same meal's box (a button, or nothing to focus).
      if (pg && spot.meal) target = pg.querySelector('button.r-ml[data-meal="' + CSS.escape(spot.meal) + '"]');
      if (!target && pg && !spot.meal) target = pg.querySelector("." + spot.own);
    }
    if (target) target.focus({ preventScroll: true });
  }

  // The head's height, for the view's scroll padding (css/look-sunday.css #vDays): a row given focus by the
  // keyboard or Switch Control is scrolled to below the head that stays on screen, not under it (WCAG 2.4.11).
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(() => {
      const h = (bar.offsetHeight && getComputedStyle(bar).position === "sticky" ? bar.offsetHeight : 0) + "px";
      if (root.style.getPropertyValue("--head-h") !== h) root.style.setProperty("--head-h", h);
    }).observe(bar);
  }

  // "Pretending it’s Sat Dec 12, 07:00", the demo's day and trip-zone time.
  function showDemo() {
    const date = clock.demoDay();
    demo.hidden = !date;
    if (date) {
      const m = tripNow(store.state, clock.now()).minutes;
      const hhmm = String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
      // The time is kept with the date: it never wraps onto a line alone.
      const head = "Pretending it’s " + dayHead(date, []).en + ", ";
      if (!(demoText.firstChild && demoText.firstChild.textContent === head && demoTime.textContent === hhmm)) {
        demoTime.textContent = hhmm;
        demoText.replaceChildren(head, demoTime);
      }
    }
    // The head stays on screen under the banner, not over it (css/look-sunday.css #vDays > .bar reads --demo-h).
    const tall = date ? demo.offsetHeight + "px" : "0px";
    if (root.style.getPropertyValue("--demo-h") !== tall) root.style.setProperty("--demo-h", tall);
  }

  // The Placemat keys and their count; the date of today's open stamp for the ticket's line.
  let mat = null; // { n, total, lit } while the book has stamps
  function showStamps(s) {
    // The real time (never the demo's), and the Days clock's day at it.
    const real = Date.now();
    const b = bookSummary(s, real, tripNow(s, real).date);
    // Lit while today's stamp is open and not yet pressed (version 13), in place of a line on the day.
    mat = s.status === "ready" && b.total > 0 && s.viewer !== true ? { n: b.n, total: b.total, lit: !!b.openToday } : null;
    drawMat();
    return mat ? b.openToday : "";
  }
  function drawMat() {
    for (const b of rail.querySelectorAll(".bar-stamp")) {
      b.parentElement.hidden = b.hidden = !mat;
      b.classList.toggle("is-lit", !!mat && mat.lit);
      say(b.querySelector(".bar-stamp-n"), mat ? mat.n + "/" + mat.total : "");
      const aria = mat ? "Placemat, " + countText(mat.n, mat.total) + (mat.lit ? ". Today’s stamp is open" : "") : "";
      if (!aria) b.removeAttribute("aria-label");
      else if (b.getAttribute("aria-label") !== aria) b.setAttribute("aria-label", aria);
    }
    markMat();
  }
  // The key on the day in view is #stampBtn (js/views/stampbook.js gives focus back to it).
  function markMat() {
    [...rail.children].forEach((pg, i) => {
      const b = pg.querySelector(".bar-stamp");
      if (!b || (b.id === "stampBtn") === (i === cur)) return;
      if (i === cur) b.id = "stampBtn";
      else b.removeAttribute("id");
    });
  }

  // The trip was taken off this phone (a refused key, Forget this phone: the
  // store says status "nokey"): nothing of it stays in the page. Merely
  // loading or offline is not this: those keep what is drawn.
  function wipe() {
    arrival.cancel();
    frameSlip(null);
    board.clear();
    dates = [];
    states = [];
    ahead = [];
    sigs.clear();
    cur = -1;
    opened = false;
    seen = null;
    autoId = null;
    openId = null;
    chosen = false;
    judged.clear();
    showPage(null);
    rail.replaceChildren();
    pager.replaceChildren();
    count.replaceChildren();
    count.hidden = true;
    todayKey.hidden = true;
    themes = [];
    mat = null;
    showRunning();
  }

  function render(s) {
    const was = standing(s);
    showDemo();
    drawDoor(s, clock.now());
    if (s.status === "nokey") {
      wipe();
      return;
    }
    showStamps(s);
    const ok = s.status === "ready" && s.trip && s.trip.start && list(s.days).length;
    if (!ok) {
      arrival.cancel();
      board.update(null);
      if (!dates.length) {
        count.hidden = true;
        todayKey.hidden = true;
        rail.replaceChildren();
        pager.replaceChildren();
      }
      return;
    }
    const days = list(s.days).filter((d) => d && typeof d.date === "string" && d.date);
    const tz = s.trip.tz || TRIP_TZ;
    const nowMs = clock.now();
    // The Days clock: on a day in its own zone, that place's date and time.
    const now = tripNow(s, nowMs);
    seen = now;
    const toGo = daysToGo({ ...s.trip, tz }, nowMs, now.date);
    const mark = issuer(list(s.people));
    // A row typed into the Sheet by hand may be blank or have no id.
    const stops = list(s.stops).filter((x) => x && typeof x.id === "string" && x.id && typeof x.date === "string");
    const stays = list(s.stays).filter((x) => x && typeof x === "object");
    const expenses = list(s.expenses).filter((x) => x && typeof x === "object");
    const inView = cur >= 0 ? dates[cur] : null;
    const home = zoneOf(s.trip, null);
    // A look-only link (issue 103): never the phone's position, no hotel key, nothing to tap but the rows.
    const viewer = s.viewer === true;
    // Where the phone is, when usable (js/where.js): memory only.
    const here = where && !viewer ? where.current() : null;
    // The settlement is read only after the last day (js/board.js overFor); the pin is this phone's own.
    // Money hidden (js/config.js moneyOn): the strip after the trip says it is over, with no line about owing.
    const strip = stripFor(s, nowMs, { here, pinOf: (id) => pinOn(storage, id), owed: () => (moneyOn() ? settleState(s) : null) });
    if (strip && viewer) strip.key = null;
    board.update(strip);
    clockTz = tzOf(s);
    const left = rail.scrollLeft;
    const spot = focusSpot();

    const sameDays = days.length === dates.length && days.every((d, i) => d.date === dates[i]);
    if (!sameDays) {
      dates = days.map((d) => d.date);
      sigs.clear();
      rail.replaceChildren(...dates.map((date, i) => {
        const pg = el("div", "pg");
        pg.dataset.date = date;
        // The day's one ink (js/dayinks.js): its card, heads and Next print in it (the look reads --spot).
        pg.style.setProperty("--spot", dayInk(i + 1));
        // The day's card (lane D, the menu's card on its ground): the day's article and its foot, inside the
        // page; the look gives it its margin, surface and double rule (css/look-sunday.css --card-*). The rail
        // measures the page, never the card.
        const card = el("div", "d-card");
        pg.append(card);
        // The card's foot (a section of its own, lane D): the Days history line (look C1); the day's ticket
        // goes before it.
        const foot = sectionEl("foot");
        const fill = fillerEl("days-foot", i, date);
        if (fill) foot.append(fill);
        // B3: the last page also carries the "– 30 –" end mark; the look shows it (.pg.is-end) from the last stop.
        const end = i === days.length - 1 ? endMarkEl() : null;
        if (end) foot.append(end);
        // The menu's foot (lane D): the house line, the card's date printed in full, the house's name, and the
        // Placemat key.
        const mat1 = el("div", "d-mat");
        mat1.hidden = true;
        mat1.append(matKeyEl());
        foot.append(el("p", "d-close", houseLine(date, i, days.length)), el("p", "d-dated", datedLine(date)), el("p", "d-plate", APP_NAME), mat1);
        card.append(foot);
        return pg;
      }));
      drawPager();
      drawMat();
    }
    themes = days.map((d) => (typeof d.main === "string" ? d.main.trim() : ""));
    states = days.map((d) => dayState(d.date, now.date));
    ahead = days.map((d) => (toGo > 0 ? daysToGo({ start: d.date, tz }, nowMs, now.date) : 0));

    autoId = null;
    // Your next ticket (js/nextticket.js slotModel, the words the slot above the bar had): its id, a label,
    // its title and its line. A warning (no code for you at an earlier stop) takes the label's place.
    const slot = viewer || !tickets ? null : slotModel(s, nowMs, { have: (x) => !!tickets.have && tickets.have(x), here });
    const nt = slot ? { id: slot.id, label: slot.warn ? slot.warn.text : slot.label.en, warn: !!slot.warn, title: slot.title, line: slot.line, aria: slot.aria } : null;
    // Before you go (version 13), before the trip with the planner linked: how many are still open and
    // when the first is due, on the first day's page. Its key opens the to-do list.
    const open = !viewer && toGo > 0 && s.plannerLinked === true ? openTodos(s.todos) : [];
    const firstDue = open.length ? dueLine(open[0].bookBy, homeToday(nowMs)) : null;
    const before = open.length ? { open: open.length, due: firstDue ? firstDue.date : "", late: !!firstDue && firstDue.state === "late" } : null;
    // Today's frame lines (frame-on-cards 2), by stop: never on a look-only link.
    const dm = viewer ? null : deskModel();
    const onCards = dm ? cardFrames(dm, now) : {};
    days.forEach((day, i) => {
      const state = states[i];
      // The evening before this day.
      const eve = eveBefore(s.eves, day.date);
      const dayStops = stopsFor(stops, day.date);
      const nextId = state === "today" ? nextStopId(dayStops, now.minutes) : null;
      if (nextId) autoId = nextId;
      // The stop the group is out for (#152 C), when it has a place to meet.
      const outStop = state === "today" ? dayStops.find((x) => x.id === outId({ state, minutes: now.minutes, nextId, stops: dayStops })) : null;
      const model = {
        day,
        number: i + 1,
        count: days.length,
        state,
        header: header(day),
        stops: dayStops,
        stays,
        total: moneyOn() ? dayTotalTrip(expenses, day.date) : 0, // Spent (#174): none while money is hidden
        today: now.date,
        mark,
        // Before 04:00, today's ticket shows last night's stay (R37).
        stay: stayShownFor(stays, day.date, { today: now.date, minutes: now.minutes }),
        nextId,
        out: outStop && hasSpot(outStop) ? outStop.id : null,
        outSpot: outStop && hasSpot(outStop) ? spotWords(outStop) : "",
        // Only today's ticket changes with the minute.
        minutes: state === "today" ? now.minutes : null,
        // The line of facts at the foot: the day's sunset and the dollar (only with the backend's rate).
        sunset: sunsetAt(day.date, TRIP_CENTRE, tz) || "",
        rate: viewer ? "" : rateLine(s.rateToday),
      };
      // A look-only link (issue 103): the ticket draws nothing that changes, copies or asks.
      if (viewer) model.viewer = true;
      // The frame lines, only on today's ticket (its stops, or its evening's when that is today).
      if (state === "today" || (eve && dayState(eve.date, now.date) === "today")) {
        const fl = {};
        for (const st of (eve ? stopsFor(stops, eve.date) : []).concat(dayStops)) if (onCards[st.id]) fl[st.id] = onCards[st.id];
        if (Object.keys(fl).length) model.frames = fl;
      }
      // A flight's bags line (the Bags tab): the rows and whose phone this is; never on a look-only link.
      if (!viewer && Array.isArray(s.bags) && s.bags.length) {
        model.bags = s.bags;
        model.me = s.me;
      }
      // The meal line (option B): the day's three meals from the Meals tab, and
      // which is next on today's ticket (moves twice a day at most). The hotel's free
      // breakfast stands first, read from the note of the stay slept in the night before.
      const meals = viewer ? null : withHotelBreakfast(mealsFor(s.meals, day.date), stays, day.date);
      if (meals) {
        model.meals = meals;
        model.mealNow = mealNow(state, now.minutes);
      }
      // A day in its own zone (T1 local time): its word, and the two clocks while it is today.
      const zone = zoneOf(s.trip, day);
      model.zone = zone === home ? null : { word: zoneWord(zone), clocks: state === "today" ? zoneClocks(s, nowMs, zone) : null };
      // The evening before this day, with its stops, judged by its own day.
      const eveStops = eve ? stopsFor(stops, eve.date) : [];
      if (eveStops.length) {
        const eveState = dayState(eve.date, now.date);
        const eveNext = eveState === "today" ? nextStopId(eveStops, now.minutes) : null;
        if (eveNext) autoId = eveNext;
        model.eve = { date: eve.date, local: zoneOf(s.trip, eve) !== home, stops: eveStops, state: eveState, minutes: eveState === "today" ? now.minutes : null, nextId: eveNext };
        if (eveNext && here) {
          const hl = hereLine(eveStops.find((x) => x.id === eveNext), now.minutes, here);
          if (hl) model.eve.hereNext = hl;
        }
        // That night's stay ends the strip, as every ticket ends with its own (#93).
        const eveStay = stayShownFor(stays, eve.date);
        if (eveStay && typeof eveStay.id === "string" && eveStay.id) {
          model.eve.stay = eveStay;
          // Before 04:00 the day's own last row is this same stay (R37): never twice,
          // unless it really covers both nights.
          const own = stayShownFor(stays, day.date);
          if (model.stay && model.stay.id === eveStay.id && !(own && own.id === eveStay.id)) model.stay = null;
        }
      }
      // Leave by, from where you are: only with a usable position near the next stop.
      if (nextId && here) {
        const hl = hereLine(dayStops.find((x) => x.id === nextId), now.minutes, here);
        if (hl) model.hereNext = hl;
      }
      // A loose day: the open stops' distances and the nearest, order kept.
      if (state === "today" && here) {
        const near = nearStops(dayStops, here);
        if (Object.keys(near).length) model.near = near;
      }
      // The stops with a ticket: the ticket line and Show ticket. None, no key at all.
      if (tickets && !viewer) {
        const tix = {};
        for (const st of model.eve ? eveStops.concat(dayStops) : dayStops) {
          const m = tickets.mark(st, s);
          // Used once its stub is (2 h after its time), not when it is only no longer next (review item 1).
          if (m) tix[st.id] = { ...m, used: stubUsed(s, st, nowMs) };
        }
        if (Object.keys(tix).length) model.tix = tix;
        // The night's stay with a booking: how it stands and the key-tag chip on its line,
        // (what its line on the day says; its nights are the hotel card's).
        const m = model.stay && tickets.stayMark ? tickets.stayMark(model.stay, s) : null;
        if (m) model.stayTag = m;
        const em = model.eve && model.eve.stay && tickets.stayMark ? tickets.stayMark(model.eve.stay, s) : null;
        if (em) model.eve.stayTag = em;
      }
      // Your next ticket as a block in the page (version 13): on today's page during the trip, on the
      // first day's page before it; never where the next stop already holds that ticket with its key.
      if (!viewer && nt && (state === "today" || (model.eve && model.eve.state === "today") || (toGo > 0 && i === 0))) {
        const heldHere = state === "today" && nextId === nt.id && model.tix && model.tix[nt.id] && model.tix[nt.id].kind !== "bk";
        if (!heldHere) model.nt = nt;
      }
      if (before && i === 0) model.before = before;
      // Who paid? (#181 C): under the stop that has just passed, on today's page only, for everyone.
      // Not while money is hidden (js/config.js moneyOn): Lost? then stays as it is.
      if (state === "today" && !viewer && moneyOn()) {
        const live = expenses.filter((x) => x.day === day.date && !x.deleted && typeof x.addedAt === "string");
        const paid = paidAskId(dayStops, now.minutes, nextId, {
          tz: zone,
          held: (st) => !!(model.tix && model.tix[st.id]) || !!st.tkLater,
          rungSince: (ms) => live.some((x) => Date.parse(x.addedAt) > ms),
        });
        const one = oneAsk({ out: model.out, paid, sinceMin: paid ? now.minutes - stopMin(dayStops.find((x) => x.id === paid) || {}) : 0 });
        if (one.paid) model.paidAsk = one.paid;
        if (!one.out && model.out) { model.out = null; model.outSpot = ""; }
      }
      // The next stop says "From here? Turn on" (Q4 C) while Location is unset
      // (or Not now from an older version, read as unset); never with no
      // signal. Off in You and the phone's no take it away.
      const asked = !!where && (where.state() === "unset" || where.state() === "notnow");
      if (!viewer && (nextId || (model.eve && model.eve.nextId)) && where && where.supported() && s.online !== false && asked) model.ask = true;
      // Lost? needs a place to meet and someone to send it to: never on a look-only link.
      if (viewer) {
        model.out = null;
        model.outSpot = "";
      }
      judged.set(day.date, model);
      if (model.eve) judged.set(model.eve.date, { ...model, state: model.eve.state, minutes: model.eve.minutes, nextId: model.eve.nextId, hereNext: model.eve.hereNext || null, today: now.date });
      const sig = JSON.stringify(model);
      if (sigs.get(day.date) === sig) return;
      sigs.set(day.date, sig);
      const fresh = ticketEl(model, { here: hereWords(nowMs), home: homeWords(nowMs) });
      for (const r of fresh.querySelectorAll(".r[data-id]")) drawn.set(r, r.outerHTML);
      const pg = rail.children[i];
      const old = tkOf(pg);
      if (old) patchTicket(old, fresh);
      else pg.querySelector(":scope > .d-card").prepend(fresh);
    });
    showHome(nowMs);
    // B3: the end mark closes the last page from the last day's last timed stop (at noon with none).
    const lastPg = rail.lastElementChild;
    if (lastPg && dates.length) {
      const lastDate = dates[dates.length - 1];
      const mins = stopsFor(stops, lastDate).map(stopMin).filter((m) => typeof m === "number");
      lastPg.classList.toggle("is-end", endMarkDue(now, lastDate, mins.length ? Math.max(...mins) : null));
    }
    applyOpen();
    restoreFocus(spot);

    if (!opened) {
      opened = true;
      // Put on today while Days is not the screen showing (the app opened on
      // Money, or in the background): Days counts as last seen today, so
      // coming to it on a later day moves the rail on (R32).
      if (!timer) leftOn = now.date;
      jump(openDayIndex({ ...s.trip, tz }, days, nowMs, now.date));
      awaitLoad(s, !s.loads);
      drawnStops = s.stops;
      return;
    }
    // Keep the day in view where it was, without animation.
    const keep = inView ? dates.indexOf(inView) : -1;
    if (!sameDays) goDay(keep >= 0 ? keep : cur);
    // Moved by the redraw: back on the day in view, never on the spot it was
    // read at (that may be part way through a glide, and writing it stops the
    // glide there, between two days, with no snap and no scrollend).
    else if (rail.scrollLeft !== left) goDay(cur);
    else showDay();
    stand(was, s);
    drawnStops = s.stops;
  }

  const tzOf = (s) => s.trip.tz || TRIP_TZ;
  const tripReady = (s) => s.status === "ready" && s.trip && s.trip.start;

  // Ask the clock again: redraw when the trip zone's minute or day moved on.
  function tick() {
    showDemo();
    if (timer && period() !== running) retime();
    const s = store.state;
    if (!tripReady(s)) return;
    const now = tripNow(s, clock.now());
    if (!seen || now.date !== seen.date || now.minutes !== seen.minutes) render(s);
    checkSlip();
  }

  // The clock is asked only while the app is on screen and Days is the
  // screen showing; at once when either comes back. Coming back on a later
  // trip day than Days was last seen on, the rail moves to today's ticket
  // (R32); it never moves while the screen is being looked at.
  let timer = null;
  // Fast only while a demo runs; at its end of day it stands still.
  const period = () => (clock.demoDay() && !clock.holding() ? DEMO_MS : TICK_MS);
  let running = TICK_MS; // the period the timer was set with
  function retime() {
    if (!timer) return;
    clearInterval(timer);
    running = period();
    timer = setInterval(tick, running);
  }
  let leftOn = null; // the trip-zone date when Days was last on screen
  // Days on screen again: on a later trip day than leftOn, the rail goes to
  // today's ticket. A sheet over Days still in use counts as being looked at
  // (R32): the earlier date is then kept, and this is tried again each time
  // something over the day comes or goes, so closing it glides to today
  // (issue #162: a ticket left up overnight, put back in the morning).
  function catchUp(smooth = false) {
    if (!leftOn || !timer) return;
    const s = store.state;
    if (tripReady(s) && dates.length && held()) return;
    const back = leftOn;
    leftOn = null;
    if (!tripReady(s) || !dates.length) return;
    const nowMs = clock.now();
    const today = tripNow(s, nowMs).date;
    if (today > back) jump(openDayIndex({ ...s.trip, tz: tzOf(s) }, dates.map((date) => ({ date })), nowMs, today), smooth);
  }
  function wake() {
    const live = document.visibilityState !== "hidden" && root.classList.contains("is-active");
    const s = store.state;
    if (live && !timer) {
      running = period();
      timer = setInterval(tick, running);
      tick();
      catchUp();
    } else if (!live && timer) {
      clearInterval(timer);
      timer = null;
      // A date still kept from an earlier day (a sheet was over Days, #162) stays the one to compare with.
      if (!leftOn) leftOn = tripReady(s) ? tripNow(s, clock.now()).date : null;
    }
  }
  document.addEventListener("visibilitychange", wake);
  new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ["class"] });
  // The stub, the booking sheet, the stop sheet and Edit stay (held()) mark the phone while they are up.
  const heldOn = root.closest(".phone");
  if (heldOn) new MutationObserver(() => catchUp(true)).observe(heldOn, { attributes: true, attributeFilter: ["class"] });
  // The next ticket's slot comes up over the foot of the day (its tickets
  // arrive after the day is drawn): today's next stop is brought clear of it.
  const phoneEl = root.closest(".phone");
  // The strip at the top coming (net-on: since version 50 it also says, on Days, that pictures
  // are missing) pushes the day down by its height: the next stop is brought clear the same way,
  // with or without the slot (with none, the tab bar can still cover its foot).
  // Either only while the view stands where the app last put it, and no glide is under way:
  // never once the reader has scrolled (a phone losing signal in a subway must not move them).
  if (phoneEl) {
    let slotWas = phoneEl.classList.contains("has-slot");
    let netWas = phoneEl.classList.contains("net-on");
    new MutationObserver(() => {
      const on = phoneEl.classList.contains("has-slot");
      const net = phoneEl.classList.contains("net-on");
      const came = (on && !slotWas) || (net && !netWas);
      slotWas = on;
      netWas = net;
      if (!came) return;
      // Never under something standing over the day (any sheet, the stub, the register, the book).
      const covered = !!phoneEl.querySelector(".sheet.is-open") || /(^|\s)[a-z]+-open(\s|$)/.test(phoneEl.className);
      const placed = steer === null && placedAt !== null && Math.abs(root.scrollTop - placedAt) <= 1;
      if (placed && root.classList.contains("is-active") && dates.length && settledOn === cur && !held() && !covered) {
        revealNext();
        placedAt = root.scrollTop;
      }
    }).observe(phoneEl, { attributes: true, attributeFilter: ["class"] });
  }

  render(store.state);
  store.subscribe(render);
  if (where) where.subscribe(() => render(store.state));
  // A picture reaching this phone updates its ticket line.
  if (tickets && tickets.subscribe) tickets.subscribe(() => render(store.state));
  // The desk's changes (its index, a shot added): the frame lines are drawn again; the slip may go.
  if (frames && frames.subscribe) frames.subscribe(() => {
    render(store.state);
    checkSlip();
  });
  // Starting or stopping a demo is a deliberate jump: the rail goes to the
  // day the clock now says is today, whatever R32 would otherwise hold.
  let demoWas = clock.demoDay();
  if (clock.subscribe) {
    clock.subscribe(() => {
      const now = clock.demoDay();
      retime();
      render(store.state);
      if (now === demoWas) return;
      demoWas = now;
      const s = store.state;
      if (tripReady(s) && dates.length) {
        const nowMs = clock.now();
        jump(openDayIndex({ ...s.trip, tz: tzOf(s) }, dates.map((date) => ({ date })), nowMs, tripNow(s, nowMs).date));
        // The demo's day is held until a finger, a wheel or another day's key moves the rail: on an iPhone
        // the rail snapped back onto the day it had stood on after the pick (the version 12 iPhone check,
        // 4 of 4). A move away is not followed, and its rest glides the rail back (atRest, toDay).
        keptDay = true;
      }
    });
  }
  wake();

  // A stop found by name (js/find.js): its day, as a jump that names the day,
  // with that stop open (any other closed) and all of it on screen under the
  // strip. The view's place afterwards is the reader's place (v48). False when
  // the stop is not on the plan.
  function goStop(id) {
    const stop = list(store.state.stops).find((x) => x && x.id === id && !x.deleted);
    let index = stop ? dates.indexOf(stop.date) : -1;
    // A stop on the evening before is on the ticket of the day after it.
    if (stop && index < 0) index = dates.findIndex((d) => { const e = eveBefore(store.state.eves, d); return !!e && e.date === stop.date; });
    if (index < 0) return false;
    jump(index, false);
    const pg = rail.children[cur];
    const r = pg ? pg.querySelector('.r[data-id="' + CSS.escape(id) + '"]') : null;
    if (!r) return false;
    toggle(r);
    noteReader();
    placedAt = root.scrollTop;
    return true;
  }

  return {
    // Sent to the day the demo has just put the rail on (js/app.js onDemo), the hold stays.
    goDay: (index, smooth) => {
      const same = keptDay && clamp(index) === cur;
      jump(index, smooth);
      if (same) keptDay = true;
    },
    arrival,
    // The new day's edition is gone: today's page, placed (js/views/edition.js).
    rest: () => place(true),
    goStop,
    // The frame prompt: js/app.js draws it (a frame) or takes it away (null), only at an open.
    frameSlip: (f) => frameSlip(f || null),
    slipFrame: () => frN,
    // The door slip is up (arrival night): the frame prompt waits.
    doorShown: () => !door.hidden,
    day: () => (cur >= 0 ? dates[cur] : null),
    // The .tk of day i on the rail, read only (the new-day punch, js/views/punch.js).
    ticketAt: (i) => {
      return tkOf(rail.children[i]);
    },
  };
}
