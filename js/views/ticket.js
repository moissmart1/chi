/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// One day as a page (version 16, the owner's pick): the day's stops and meals as rows in time
// order from the very top, Before you go as one line after the first sheet, Tonight, then the
// facts that are not needed at once (sunset, the two clocks, the dollar). The day's name and date
// are said once, by the running head under the week (js/views/days.js .bar-3); the page carries
// them as a heading for a screen reader (.tk-head). Today's next stop is the one highlighted
// block: "Next · Leave by", its name, the way there, its line, its history line and two keys.
// Built node by node: every name, title and note from the Sheet goes in with
// textContent, and a link or photo from the Sheet becomes an href or src only
// through safeHref.
//
// ticketEl(model, live) -> HTMLElement (an <article class="tk">), where
// model = { day, number, count, state, header, stops, stays, total, mark,
//           stay, nextId, minutes, toGo, sunset, rate, nt, before }
// - day: the Days row ({ date, main, ... }): main is the owner's one or two words for the
//   day, all the heading says after the date; header: header(day) from js/plan.js (only
//   the line's colour is read); stops: stopsFor(...) for the day, in order; stays: every
//   stay; number: 1-based; count: the trip's days.
// - state: dayState(...) ("used", "today", "ahead"); minutes: the trip zone's
//   minutes past midnight; nextId: today's next stop (nextStopId, which keeps
//   a stop just started for a while, R38), else null;
//   total: the day's logged spending in US cents (dayTotalTrip), on the line of
//   facts at the foot when above zero (never while Money is hidden).
// - sunset: "16:27" or ""; rate: "$1 USD = C$1.39" or "".
// - live: { here, home } (not part of the model, so a minute's change does not draw
//   the page again): the trip's time and the time at home for the line of facts,
//   "Chicago 13:10" and "Toronto 14:10"; the Days view writes them into .tk-here
//   and .tk-home every minute.
// - nt: your next ticket as a block in the page ({ id, label, title, line, aria },
//   js/nextticket.js slotModel's words), or absent: a button .tk-nt[data-stop].
// - before: { open, due } before the trip, on the first day's page: "Before you
//   go", one line and a button (.tk-pre): "3 bookings still open", "First due Sat Dec
//   12". It opens the to-do list, and stands after the first sheet of stops.
// - ask: Location is not on and the phone can be asked: today's next stop
//   prints "From here? Turn on" under its leave-by line (.r-hereoff,
//   Q4 C; the Days view sees to the tap and to when it shows). No box, no
//   Not now. Without it the ticket is exactly as it was.
// - hereNext: leave-by from where you are (plan.js hereLine) for today's next
//   stop, or absent: a "From here" line under its name (distance, minutes on
//   foot) and the leave line from the walking minutes, in the warning ink when late.
//   Absent, the next stop reads exactly as it did.
// - near: { [stopId]: { dist, near } } (plan.js nearStops) on today's
//   ticket: each open stop gets its distance from here, the nearest the Near tag.
//   The order is never changed.
// - stay: the night's stay (stayShownFor: on today's ticket before 04:00,
//   last night's), or null. Drawn after the stops as one
//   button, .tk-stay[data-stay], that opens the hotel card; no stay, no row.
// After the stops (before the stay) every ticket has ＋ Add a stop, a button
// .tk-add[data-date]; each stop's page has an Edit button, .r-edit, beside its
// links. Both open the stop sheet (the Days view sees to the taps).
// A row never grows (version 13, part 2): a tap on it, or on Open the stop, opens the stop's
// own page (stopPageEl, drawn by the Days view into #stopPage).
// Today's next stop (.r.is-next) carries its leave-by line (.r-nx: Next, .r-lv,
// .r-in), the way there (.r-way), its history line (.nug, unless the stop before it
// printed the same one) and its keys (.r-keys): Show ticket (.r-k-tk) and Directions
// with a ticket, else Directions and Open the stop (.r-k-open, which opens its page).
// - stayTag: { kind, label, saved, n, total, state } (js/tickets.js stayMark
//   and js/plan.js nightOf for that ticket's night) when the night's stay has
//   a booking: the Tonight line says whether its pages are on this phone. Absent, the line
//   reads exactly as it did.
// - zone: on a day whose zone is not the trip's (T1 local time), { word,
//   clocks } where word names the zone ("Eastern") and clocks, only while the
//   day is today, is { local, trip, tripDate } (js/plan.js zoneClocks): the
//   two clocks over a hotel desk, the local one and the trip's own (Chicago), under the line of facts
//   (.zs > .zc ×2), then the line .zs-say "Times on this ticket are local,
//   Eastern." On any other day only that line. null on a day in the trip's
//   zone: the ticket is then node for node as it was.
// - eve: the evening before this day (a Days row of kind "eve"), when it
//   has stops: { date, local, stops, state, minutes, nextId, hereNext?, stay?,
//   stayTag? }, a strip before the day's rows (.eve > .eve-h, .rows,
//   and that night's .tk-stay row when stay is set) whose rows are
//   drawn as any stop's, judged by its own state and minutes; local: its zone
//   is not the trip's ("Local time" on the right). No ＋ Add a stop for it.
// - out: on today's ticket, the stop the group is out for (js/plan.js outId,
//   only when it has a place to meet), or null: its closed row carries a line
//   under its name, .r-lost, Lost? Send the meeting spot (#152 C), that
//   copies the meeting details as the open stop's Copy meeting details key does (the Days
//   view sees to the tap). Under a stop that is under way the row is dimmed
//   but the line is not.
// - frames: on today's ticket, { [stopId]: [{ n, text, when, done }] } (js/frames.js
//   cardFrames): each a line of its own on the stop's row (.r-fr, Frame 09 ·
//   its words · until 13:30, or added and dimmed), a button in the middle
//   column after Lost?, never inside .r-b; the row gets has-fr. Absent, the
//   row reads exactly as it did. frameLine(x) is shared with the stub.
// - tix: { [stopId]: { kind, label, saved, bk } } (js/tickets.js ticketMark)
//   for the stops that have a ticket or a booking. Ticket pictures: a small
//   mark under the name ("Ticket on this phone", "Ticket used", or that one
//   still needs signal) and, when open, Show ticket (.r-tk) above the
//   links. A booking (bk: { n, saved, ref, name }, version 50, 1A): when open,
//   the slip (.r-bk, Booking and its number) after
//   Show ticket; a booking alone (kind "bk") has "Booked · TEST12" (or its
//   pages) under the name, and no Show ticket. A real
//   ticket still to come (later: "boarding", "pickup", "later", while there
//   is no ticket picture) has its words under the name, and
//   when open a dashed empty place (.r-tk0) where Show ticket will stand,
//   with a sentence, before the slip. Absent, a
//   stop reads exactly as it did. With whose ({ kind, seat, count }, js/tickets.js
//   whoseOf) the mark says none for you yet, and your seat, and Show ticket's
//   right side says whose it is.
// - a stop's own hold (Stops.hold, a card on file or a paid cancellation): a double-ruled box under
//   the name, .r-holdl > .r-hold "Card on file", beside a booking's own box; the terms are on the
//   stop's page (.sp-hold). Absent, a stop reads exactly as it did.
// - meals: the day's three meals (js/meals.js mealsFor), or absent/null when
//   the day has no Meals rows; mealNow: { next, past } (mealNow). Each is a row
//   among the stops (js/daypage.js daySlots), .r-ml[data-meal], a button that
//   opens its picks (the Days view sees to the tap); never a .r.
// - viewer: a look-only link (issue 103). No key that changes, copies or asks
//   anything is drawn: no Add a stop, Edit, Copy meeting details, Lost?, Who
//   paid?, From here?, ticket or booking line, card on file line, fare; the
//   stay row is a plain div; an open stop's map key is Map ↗, the place
//   on a map (js/plan.js viewMapsUrl), never directions from the phone.

import { minutesOf, isPast, nextLine, mapsUrl, viewMapsUrl, safeHref } from "../plan.js";
import { tripMoney, weekdayOf, dayHead, folioDate, held, tripHourDay } from "../format.js";
import { TRIP_PLACE } from "../trip.js";
import { sealFor } from "./nextticket.js";
import { halftone } from "./halftone.js";
import { stopNugget } from "../nuggets.js";
import { detailShown } from "../tickets.js";
import { bagsFor, cutoffs, flightNoOf } from "../flightbags.js";
import { boxLabel } from "../meals.js";
import { photoCredit } from "../photocredit.js";
import { placePhoto } from "../photofocus.js";
import { daySlots, mealRow, leaveParts, dayParts, DAY_PARTS } from "../daypage.js";

// The leave-by line's class: is-late once late, is-close in the "Leave now" stretch before it (js/plan.js
// hereLine), never both; Days' minute repaint swaps the class with the words (js/views/days.js LEAD).
export const lvClass = (here) => (here && here.late ? "r-lv is-late" : here && here.close ? "r-lv is-close" : "r-lv");

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

// A stop with a card on file or a paid cancellation (Stops.hold, one line of terms): the words of its
// row's box, and of the small heading over the terms on its page.
const HOLD_LABEL = "Card on file";

const str = (v) => (typeof v === "string" ? v.trim() : "");
// "Meet at <spot>. ": one full stop, whether or not the place's own words end in one ("…and the lake.").
const meetAt = (spot) => (spot ? "Meet at " + spot + (/[.!?]$/.test(spot) ? " " : ". ") : "");

// A stop's history line, with its id (the look draws the river's rule by it: C2, css/look-sunday.css).
function nugLine(nug) {
  const p = el("p", "nug", nug.text);
  p.dataset.nug = nug.id;
  return p;
}

// A photo address that failed to load is not drawn again (this visit).
const failedPhotos = new Set();

// The stop's photo as an <img>, or null.
function stopPhoto(stop) {
  const photo = safeHref(stop.photo); // may end in its crop: js/photofocus.js
  if (!photo || failedPhotos.has(photo)) return null;
  const img = el("img", "r-ph");
  img.alt = "";
  img.loading = "lazy";
  img.decoding = "async";
  img.referrerPolicy = "no-referrer";
  img.addEventListener("error", () => {
    failedPhotos.add(photo);
    img.remove();
  }, { once: true });
  placePhoto(img, photo);
  return img;
}

// A stop, opened (version 13, part 2): a page of its own over Days, not a row that grows.
// stopPageEl(stop, model) -> a <div class="sp-in" data-id> for the Days view's page (#stopPage):
// its time and how it stands (Next and the leave-by time, Done, Fixed time), its name, its place
// in words, the photo, its history line, the ticket (Show ticket, .r-tk), the booking's
// slip (.r-bk) or the place a ticket still to come will stand (.r-tk0), what the Sheet says
// (The plan, Getting there, Note, Bags), the keys (.r-btns: Directions, Map, Copy meeting details,
// Edit), and Lost? when the group is out for it. model: the day's (ticketEl's) model. A look-only
// link (issue 103) draws the name, the place, the photo, the history line and Map only: nothing
// that changes, copies or reads where the phone is.
export function stopPageEl(stop, model) {
  const viewer = model.viewer === true;
  const tix = !viewer && model.tix && model.tix[stop.id] ? model.tix[stop.id] : null;
  const next = model.state === "today" && stop.id === model.nextId;
  const done = model.state === "used" || (model.state === "today" && isPast(stop, model.minutes, model.nextId));
  const box = el("div", "sp-in");
  box.dataset.id = stop.id;
  // A stop with no time prints none (no lone dash before Done): the line is marked is-untimed for the look.
  const untimed = minutesOf(stop.time) === null;
  const when = el("div", untimed ? "sp-time is-untimed" : "sp-time");
  if (!untimed) when.append(el("b", "", stop.time));
  if (next) {
    const here = !viewer && model.hereNext ? model.hereNext : null;
    const parts = leaveParts(here ? here.lead : nextLine(stop, model.minutes));
    const nx = el("span", "sp-nx");
    nx.append(el("span", "", "Next"), el("b", lvClass(here), [parts.main, parts.rest].filter(Boolean).join(", ")));
    when.append(nx);
  } else if (done && !(tix && tix.used === false)) when.append(el("span", "tk-lab", "Done"));
  // A stop with a ticket is not Done until its stub is used (tix.used, js/plan.js stubUsed: 2 hours past its
  // time): a flight 45 minutes late still boards. Other stops read Done once they have passed.
  else if (stop.fixed === true) when.append(el("span", "tk-lab", "Fixed time"));
  box.append(when);
  const title = str(stop.title);
  box.append(el("h2", "sp-name", held(title) || "Stop"));
  const place = str(stop.place);
  if (place && !/^[a-z][a-z0-9+.-]*:/i.test(place) && place.toLowerCase() !== title.toLowerCase()) box.append(el("p", "sp-where", place));
  const img = stopPhoto(stop);
  if (img) {
    const fig = el("figure", "sp-ph");
    fig.append(halftone(img, title));
    const credit = photoCredit(stop.photo);
    if (credit) fig.append(el("figcaption", "tk-lab", credit));
    box.append(fig);
  }
  const nug = stopNugget(stop);
  if (nug) box.append(nugLine(nug));
  const btns = el("div", "r-btns sp-btns");
  const link = (cls, text, href) => {
    const a = el("a", cls, text);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  };
  if (viewer) {
    const map = viewMapsUrl(stop);
    if (map) {
      btns.append(link("r-map r-k is-fill", "Map ↗\uFE0E", map));
      box.append(btns);
    }
    return box;
  }
  // The ticket: a box with whose it is, whether it is on this phone, and Show ticket (the Days view
  // opens the stub), only for ticket pictures.
  if (tix && tix.kind !== "bk") {
    const t = el("div", "sp-tk");
    t.append(el("small", "tk-lab is-red", "Ticket"), el("b", "", showWords(tix)));
    t.append(el("span", "sp-tk-s", ticketSay(tix)));
    const show = el("button", "r-tk r-k is-fill");
    show.type = "button";
    show.append(el("span", "", "Show ticket"));
    t.append(show);
    box.append(t);
  }
  // A real ticket still to come: its empty place where Show ticket will stand, and a sentence.
  if (tix && tix.later && LATER[tix.later]) box.append(...laterPlace(tix.later));
  // The booking's slip (the Days view opens the booking sheet).
  if (tix && tix.bk) box.append(slip(tix.bk, tix.other));
  // Not this traveller's booking: where their own is. Not .r-why, which the Days view shows on one page only.
  if (tix && tix.bk && tix.other) box.append(el("p", "r-tk0n", otherSay(stop, tix.other)));
  // A card on file or a paid cancellation: its terms, in the double rule of the row's box.
  const terms = str(stop.hold);
  if (terms) {
    const h = el("div", "sp-hold");
    // Terms that open with the label themselves say it once: no heading over them.
    if (!terms.toLowerCase().startsWith(HOLD_LABEL.toLowerCase())) h.append(el("small", "tk-lab", HOLD_LABEL));
    h.append(el("p", "", held(terms)));
    box.append(h);
  }
  // What the Sheet says, as a list of facts.
  const facts = el("dl", "sp-facts");
  const fact = (k, v) => {
    if (v) facts.append(el("dt", "", k), el("dd", "", held(v)));
  };
  fact("The plan", detailShown(stop, tix ? tix.whose : null, model.today));
  fact("Getting there", str(stop.gettingThere));
  fact("Note", str(stop.note));
  // A surprise (hidden stops, 2026-12-25): only a phone that may see the real stop gets `hidden`.
  if (stop.hidden && typeof stop.hidden === "object") fact("Surprise", surpriseLine(stop.hidden));
  fact("Bags", model.state !== "used" && model.bags ? bagsDays(stop, model) : "");
  if (facts.firstChild) box.append(facts);
  const map = mapsUrl(stop);
  if (map) btns.append(link("r-map r-k" + (tix && tix.kind !== "bk" ? "" : " is-fill"), "Directions", map));
  // Map: the place on a map, from nowhere (a Sheet link to a map is both keys at once: Directions only).
  const onMap = viewMapsUrl(stop);
  if (onMap && onMap !== map) btns.append(link("r-mapv r-k", "Map", onMap));
  const own = safeHref(stop.link);
  if (own) btns.append(link("r-map alt r-k", "Ticket or booking ↗\uFE0E", own));
  // Copy meeting details: copies the stop's name, time and place (the Days view sees to the tap).
  const msg = el("button", "r-msg r-k");
  msg.type = "button";
  msg.append("Copy meeting details");
  // Opens the stop sheet on this stop (js/views/stopsheet.js).
  const edit = el("button", "r-edit r-k", "Edit");
  edit.type = "button";
  btns.append(msg, edit);
  box.append(btns);
  if (map) box.append(el("p", "r-why", "Directions opens Maps from where your phone is, by train and bus."));
  // Lost? (#152 C): the meeting spot and the key that sends it.
  if (model.out === stop.id) {
    const lost = el("button", "r-lost sp-lost");
    lost.type = "button";
    const spot = str(model.outSpot);
    lost.setAttribute("aria-label", meetAt(spot) + LOST_ARIA);
    lost.append(el("b", "", "Lost?"), " " + meetAt(spot), el("u", "", "Send the meeting place"));
    box.append(lost, el("p", "r-tk0n", "This sends the stop’s name, time and meeting place. It does not send where you are."));
  }
  return box;
}

const pagesWord = (n) => (n === 1 ? "1 page" : n + " pages");

// "Aron", "Aron and Tess", "Aron, Tess and Nia".
const namesSaid = (names) => (names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names[names.length - 1]);

// The Surprise fact of a hidden stop, from its `hidden` ({ from, revealAt, cover }): who it is hidden
// from, until when on the trip's clock ("17:15 Wed"), and what they see. Names repeated, no pronoun.
// A reveal time that can't be read says so (the backend never opens such a stop), and so does a name
// in hidden_from that is not on the trip (the backend then sends no names).
export function surpriseLine(hidden) {
  const from = Array.isArray(hidden.from) ? hidden.from.filter((n) => typeof n === "string" && n.trim()).map((n) => n.trim()) : [];
  const who = from.length ? namesSaid(from) : "everyone else";
  const at = tripHourDay(typeof hidden.revealAt === "string" && hidden.revealAt ? Date.parse(hidden.revealAt) : NaN);
  // No names: the backend found a name in hidden_from that is not on the trip, so only the owner sees it.
  const why = from.length ? "" : ": a name in hidden_from is not on the trip";
  if (!at) return "Hidden from " + who + why + ". The reveal time can’t be read: fix reveal_at in the Sheet.";
  const sees = from.length ? who + (from.length > 1 ? " see" : " sees") : "Everyone else sees";
  return "Hidden from " + who + " until " + at + why + ". " + sees + " “" + str(hidden.cover) + "”.";
}

// The sentence for a booking that is another traveller's (name), on the stop's page and the booking sheet.
export const otherSay = (stop, name) =>
  "This is " + name + "’s booking. Yours is in your own email" + (flightNoOf(stop) ? " or the airline’s app." : ".");

// Lost?'s name for a screen reader: what it sends, and what it does not.
const LOST_ARIA = "Lost? Send the meeting place. It does not send where you are.";

// The mark under a booking alone (version 13: a small outlined mark): its number
// ("Booked · TEST6K"), else its pages ("Booked · 2 pages", "needs signal once"
// while one is not on this phone), else "Booked". Another traveller's (other):
// "Aron’s booking" in place of "Booked".
function bookingLine(bk, other = "") {
  const fx = el("div", "r-fx tk-mark bk-mark");
  const lead = other ? other + "’s booking" : "Booked";
  const words = bk.ref ? lead + " · " + bk.ref : bk.n ? lead + " · " + pagesWord(bk.n) : lead;
  fx.append(el("span", "", words + (bk.n && !bk.saved ? " · needs signal once" : "")));
  return fx;
}

// A real ticket still to come (version 50): the words for each kind.
const LATER = {
  boarding: { mark: "Boarding pass comes at check-in", en: "Boarding pass", aria: "Boarding pass, not issued yet. Add it", say: "It comes from the airline’s app when you check in. Add it here then, and this becomes Show ticket." },
  pickup: { mark: "Ticket is collected there", en: "Ticket to collect", aria: "Ticket to collect, not collected yet. Add it", say: "You collect it there, with the booking below." },
  later: { mark: "Ticket still to come", en: "Ticket", aria: "Ticket, not come yet. Add it", say: "It has not come yet. Add it here when it does, and this becomes Show ticket." },
};

// The line under a stop's name while its real ticket is still to come.
function laterLine(later) {
  const fx = el("div", "r-fx tk-mark");
  fx.append(el("span", "", LATER[later].mark));
  return fx;
}

// Where Show ticket will stand: the dashed, empty place (the Days view opens Edit at the Ticket part).
function laterPlace(later) {
  const w = LATER[later];
  const b = el("button", "r-tk0");
  b.type = "button";
  b.setAttribute("aria-label", w.aria);
  const sp = el("span");
  sp.append(w.en);
  b.append(sp, el("i", "", "Not yet"));
  return [b, el("p", "r-tk0n", w.say)];
}

// The slip of the reservation pad on an open stop (the Days view opens the booking sheet).
function slip(bk, other = "") {
  const b = el("button", "r-bk");
  b.type = "button";
  const pages = bk.n ? pagesWord(bk.n) : "";
  const what = other ? other + "’s booking" : "Booking";
  b.setAttribute("aria-label", what + (bk.ref ? ", reference " + bk.ref : bk.name ? ", under " + bk.name : "") + (pages ? ", " + pages : "") + ". Open");
  const m = el("span", "r-bk-m");
  m.append(el("small", "", what), el("b", "", bk.ref || bk.name || "Confirmation"));
  b.append(m, el("i", "", !bk.n ? "›" : !bk.saved ? "needs signal ›" : pages + " ›"));
  return b;
}

// The mark under a stop's name (version 13, in a small outlined box): whose the
// ticket is, as version 12 said it (a friend finds their ticket by it): a seal and
// "Yours · 14C" / "Yours · on this phone", "One code for all of us", "A code for all
// of us", "2 pages for all of us", "None for you yet" (a dashed seal); while a
// picture is not on this phone, "Yours · needs signal once" / "All of us · needs
// signal once", even on a stop gone by (it may still be needed); once the stop is
// done and the picture is here, "Ticket used". A ticket with no one's name on it:
// "Ticket on this phone" / "Ticket · needs signal once". A booking alone has its
// booking line, a ticket still to come its words.
// Used means the stub is used (tix.used, js/plan.js stubUsed: 2 h after the stop's time, set by js/views/days.js),
// never only that the stop is no longer next: a late flight keeps its seat (review item 1, 2026-12-22).
function markLine(tix) {
  const used = tix.used === true;
  if (tix.kind === "bk") return tix.later && LATER[tix.later] ? laterLine(tix.later) : bookingLine(tix.bk, tix.other);
  const fx = el("div", "r-fx tk-mark");
  const w = tix.whose;
  const k = w ? w.kind : "";
  // Whose and how it stands, as data for the look (the menu's ticket line: a solid rule on this phone, a
  // broken one while it needs signal, grey once used).
  if (k) fx.dataset.whose = k;
  fx.dataset.state = !tix.saved ? "signal" : used ? "used" : "here";
  if (used && tix.saved) {
    fx.append(el("span", "", "Ticket used"));
    return fx;
  }
  if (!w) {
    fx.append(el("span", "", tix.saved ? "Ticket on this phone" : (str(tix.label) || "Ticket") + " · needs signal once"));
    if (tix.saved) fx.classList.add("is-tk");
    return fx;
  }
  fx.classList.add("is-whose");
  if (tix.saved && k !== "none") fx.classList.add("is-tk");
  const words = el("span", "wh-w");
  if (k === "mine") {
    words.append(el("u", "", "Yours"), " · " + (!tix.saved ? "needs signal once" : str(w.seat) || "on this phone"));
  } else if (k === "none") {
    words.append("None for you yet");
  } else if (!tix.saved) {
    words.append(el("u", "", "All of us"), " · needs signal once");
  } else if (tix.kind === "pages") {
    words.append(tix.label + " for all of us");
  } else if (w.count > 0) {
    // Codes of their own for some, and a page for everyone: that page is yours.
    words.append("A code for all of us");
  } else {
    words.append("One code for all of us");
  }
  const seal = k === "mine" ? sealFor("me", null, tix.seal ? tix.seal.name : "", "s20") : sealFor(k === "none" ? "none" : "all", null, "", "s20");
  // Your picture, from its blob: address (the app makes it once per picture).
  if (k === "mine" && tix.seal && /^blob:/.test(tix.seal.url || "")) {
    const img = el("img");
    img.alt = "";
    img.draggable = false;
    img.src = tix.seal.url;
    seal.classList.add("has-pic");
    seal.replaceChildren(img);
  }
  const sp = el("span", "wh-l");
  sp.append(seal, words);
  fx.append(sp);
  return fx;
}

// Show ticket's right side: Yours · 1 of 3, Not yours · 2 codes, else the label.
// The sentence under a ticket on the stop's page.
function ticketSay(tix) {
  const w = tix.whose;
  const k = w ? w.kind : "";
  if (!tix.saved) return "Not on this phone yet. It needs signal once, then works with none.";
  if (tix.used === true) return "Used.";
  if (k === "none") return "None of these is yours yet.";
  const seat = k === "mine" && str(w.seat) ? " (" + str(w.seat) + ")" : "";
  return (k === "mine" ? "Yours is on this phone" : "It is on this phone") + seat + ". It works with no signal.";
}
function showWords(tix) {
  const w = tix.whose;
  if (!w) return tix.label;
  if (w.kind === "mine") return w.count > 1 ? "Yours · 1 of " + w.count : "Yours";
  if (w.kind === "none") return "Not yours · " + tix.label;
  // Per-person codes with a page for everyone, none yours: the key says so as the ticket line does.
  if (w.kind === "all" && w.count > 0) return "All of us";
  return tix.label;
}

// The Days line of a flight with a Bags row for this phone's person: "7 kg cabin · 20 kg checked · bag drop by 15:55".
// A part with no value is left out; a note that says "weigh" says the cabin bag is weighed; checked 0 is "no checked bag".
function bagsDays(stop, model) {
  const r = bagsFor(model.bags, stop, model.me);
  if (!r) return "";
  const weighed = r.notes.some((n) => /weigh/i.test(n.mark + " " + n.text));
  const drop = cutoffs(r, stop).find((c) => c.key === "drop");
  return [
    r.cabinKg ? r.cabinKg + " kg cabin" + (weighed ? ", weighed" : "") : "",
    r.checkedKg === "0" ? "no checked bag" : r.checkedKg ? r.checkedKg + " kg checked" : "",
    drop ? "bag drop by " + drop.time : "",
  ].filter(Boolean).join(" · ");
}

// The history line the next stop prints, or null: none when the stop before it today
// printed the same one as the next stop (the zoo, then its lights). Its own open part still has it.
function nextNug(stop, stops) {
  const nug = stopNugget(stop);
  if (!nug) return null;
  const all = Array.isArray(stops) ? stops : [];
  const i = all.indexOf(stop);
  const before = i > 0 ? stopNugget(all[i - 1]) : null;
  return before && before.id === nug.id ? null : nug;
}

// The next stop's keys (version 13), beside its words and never inside .r-b (a role=button):
// with a ticket on the phone Show ticket (filled) and Directions; else Directions (filled) and
// Open the stop, which opens its page. A look-only link: Open the stop alone.
function nextKeys(stop, tix, viewer) {
  const keys = el("div", "r-keys");
  const map = viewer ? "" : mapsUrl(stop);
  const dir = () => {
    const a = el("a", "r-k r-k-dir", "Directions");
    a.href = map;
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  };
  const btn = (cls, text) => {
    const b = el("button", "r-k " + cls, text);
    b.type = "button";
    return b;
  };
  if (!viewer && tix && tix.kind !== "bk") {
    keys.append(btn("is-fill r-k-tk", "Show ticket"));
    if (map) keys.append(dir());
  } else {
    if (map) {
      const d = dir();
      d.className += " is-fill";
      keys.append(d);
    }
    const open = btn("r-k-open", "Open the stop");
    open.setAttribute("aria-haspopup", "dialog");
    keys.append(open);
  }
  return keys;
}

function row(stop, model) {
  const { state, minutes, nextId } = model;
  const next = state === "today" && stop.id === nextId;
  const r = el("div", "r");
  r.dataset.id = stop.id;
  const done = state === "used" || (state === "today" && isPast(stop, minutes, nextId));
  if (done) r.classList.add("is-done");
  if (next) r.classList.add("is-next");

  // The name and the lines under it: the part that opens and closes the stop.
  const body = el("div", "r-b");
  body.setAttribute("role", "button");
  body.tabIndex = 0;
  body.setAttribute("aria-haspopup", "dialog"); // it opens the stop's page
  // A look-only link (issue 103): no position, no ticket, nothing to tap but the row.
  const viewer = model.viewer === true;
  const title = str(stop.title);
  const near = !viewer && model.near && model.near[stop.id] ? model.near[stop.id] : null;
  const here = next && !viewer && model.hereNext ? model.hereNext : null;
  const tix = !viewer && model.tix && model.tix[stop.id] ? model.tix[stop.id] : null;
  // The next stop: "Next · Leave by 13:35" in red, "in 25 min" after it (the Days view changes only
  // the words of .r-lv and .r-in each minute). The one place "Next" is printed on Days.
  if (next) {
    const parts = leaveParts(here ? here.lead : nextLine(stop, minutes));
    const nx = el("div", "r-nx");
    nx.append(el("span", "r-nw", "Next"), el("b", lvClass(here), parts.main), el("i", "r-in", parts.rest));
    body.append(nx);
  }
  if (title) {
    const n = el("div", "r-n");
    // The menu's line (lane D): the time where a price would be, at the line's right (the look places it and
    // draws the dotted leader as .r-n::after); read once, from .r-t. The name stays the line's last text.
    if (minutesOf(stop.time) !== null) {
      const tm = el("span", "r-tm", stop.time);
      tm.setAttribute("aria-hidden", "true");
      n.append(tm);
    }
    if (!next && near && near.near) n.append(el("span", "tag near", "Near"));
    n.append(held(title));
    body.append(n);
  }
  // The way there, on the next stop only (every stop's open part has it).
  const go = next ? str(stop.gettingThere) : "";
  if (go) body.append(el("div", "r-way", held(go)));
  if (here) body.append(hereRow(here.dist));
  else if (near) body.append(hereRow(near.dist));
  const detail = detailShown(stop, tix ? tix.whose : null, model.today);
  if (detail) body.append(el("div", "r-s", held(detail)));
  // The history line, printed on the next stop without a tap.
  const nug = next ? nextNug(stop, model.stops) : null;
  if (nug) body.append(nugLine(nug));
  // How its ticket or booking stands, on the next stop too: not yet on this phone, none for you, a booking, a seat.
  // A card on file has a double-ruled box: beside a booking's box, else on its own line under the mark.
  const mark = tix ? markLine(tix) : null;
  if (!viewer && str(stop.hold)) {
    // has-bk: the Days view compares rows without their mark (js/views/days.js MARK), so where the mark stands is told here.
    const boxed = !!mark && !mark.dataset.state;
    const line = el("div", boxed ? "r-holdl has-bk" : "r-holdl");
    if (boxed) line.append(mark);
    else if (mark) body.append(mark);
    line.append(el("span", "r-hold", HOLD_LABEL));
    body.append(line);
  } else if (mark) body.append(mark);
  // A flight's bags line (Bags tab): this phone's person's allowance and the bag drop time, never on a used day.
  const bagsLine = !viewer && state !== "used" && model.bags ? bagsDays(stop, model) : "";
  if (bagsLine) {
    const bx = el("div", "r-fx bgB-d");
    bx.append(el("span", "", bagsLine));
    body.append(bx);
  }
  // Who paid? (#181 C): printed under the stop that has just passed, at full strength on a dimmed row.
  if (state === "today" && !viewer && model.paidAsk === stop.id) {
    r.classList.add("is-ask");
    const ask = el("button", "r-who");
    ask.type = "button";
    const words = el("span", "", "Who paid? ");
    words.append(el("u", "", "Add expense"));
    ask.append(words);
    body.append(ask);
  }
  r.append(el("div", "r-t", minutesOf(stop.time) === null ? "—" : stop.time), body);
  if (next) r.append(nextKeys(stop, tix, viewer));
  // Q4 C: Location is not on and can be asked: the next stop says so under its keys.
  if (next && !viewer && model.ask && !here) r.append(hereOff());
  // Lost? (#152 C): its own button in the middle column, never inside .r-b (a role=button).
  if (!viewer && model.out && model.out === stop.id) {
    const lost = el("button", "r-lost");
    lost.type = "button";
    const spot = str(model.outSpot);
    lost.setAttribute("aria-label", meetAt(spot) + LOST_ARIA);
    const sp = el("span", "");
    sp.append(el("strong", "", spot ? "Meet at " + spot : ""), el("small", "", "Lost? "));
    sp.lastChild.append(el("u", "", "Send the meeting place"));
    lost.append(sp);
    r.classList.add("has-lost");
    r.append(lost);
  }
  // The frame lines (frame-on-cards brief 2.2): today's frames on this stop, each its own button in
  // the middle column, never inside .r-b. Never on a look-only link.
  const frs = !viewer && model.frames && Array.isArray(model.frames[stop.id]) ? model.frames[stop.id] : [];
  if (frs.length) {
    r.classList.add("has-fr");
    for (const x of frs) r.append(frameLine(x));
  }
  return r;
}

// One frame's line: Frame 09 · its words · until 13:30 (or added, dimmed). A button: it opens
// Photos on that frame (the Days view and the stub see to the tap). Words by textContent.
export function frameLine(x) {
  const b = el("button", "r-fr" + (x.done ? " is-done" : ""));
  b.type = "button";
  b.dataset.frame = String(x.n);
  const nn = String(x.n).padStart(2, "0");
  const small = x.done ? "added" : str(x.when);
  b.setAttribute("aria-label", "Frame " + nn + ". " + str(x.text) + ". " + (small ? small + ". " : "") + "Open Photos.");
  const sp = el("span");
  sp.append(el("strong", "", "Frame " + nn), " · " + str(x.text));
  if (small) sp.append(" ", el("small", "", "· " + small));
  b.append(sp);
  return b;
}

// "From here": the red box printed wherever the phone's position was used.
export function hereBox() {
  return el("span", "here", "From here");
}

// "From here" and a distance, under a stop's name like Fixed time. Where it has to
// wrap (a narrow phone), only after the dot: "1.2 km ·" / "20 min on foot".
function hereRow(text) {
  const fx = el("div", "r-fx at");
  const kept = text.replace(/ /g, "\u00a0").replace("\u00a0·\u00a0", "\u00a0· ");
  fx.append(hereBox(), el("span", "dist", kept));
  return fx;
}

// "From here? Turn on" (Q4 C): under the next stop's leave-by line, in
// the place where the distance prints once Location is on. A button in
// the middle column, never inside .r-b (a role=button). The Days view sees to the tap.
function hereOff() {
  const b = el("button", "r-hereoff");
  b.type = "button";
  b.setAttribute("aria-label", "Use where you are for leave-by times. Turn on");
  const words = el("span", "", "From here? ");
  words.append(el("u", "", "Turn on"));
  b.append(words);
  return b;
}

// Tonight: "Tonight", then "Name. Address, map and compass."; a button that opens the hotel card,
// which has the nights and the whole booking. tag: { kind, saved, ... } when the stay has a booking
// (js/tickets.js stayMark): its pages, once the trip has them, are on this phone or still need signal.
// Which night of how many, and that a booking is a number alone, are the hotel card's to say
// (the owner, 2026-12-23: no counts on the day).
// viewer (issue 103): the same drawing as a div: nothing to open, not focusable, no keys named.
function stayRow(stay, tag = null, viewer = false) {
  const b = el(viewer ? "div" : "button", "tk-stay");
  if (!viewer) {
    b.type = "button";
    b.dataset.stay = stay.id;
  }
  b.append(el("span", "tk-stay-l", "Tonight"));
  const name = str(stay.name);
  const words = el("span", "tk-stay-w");
  if (name) words.append(el("b", "tk-stay-n", name + "."));
  // Where the booking's pages are: a friend at the desk with no signal needs to know.
  if (tag && !viewer && tag.kind === "pics") words.append(tag.saved ? " Booking on this phone." : " Booking needs signal once.");
  if (!viewer) words.append(" Address, map and compass.");
  b.append(words);
  if (!viewer) {
    const chev = el("i", "chev", "›");
    chev.setAttribute("aria-hidden", "true");
    b.append(chev);
  }
  if (tag && !viewer) {
    b.classList.add("has-bk");
    b.setAttribute("aria-label", "Tonight: " + name + ". Booking. Open");
  }
  return b;
}

const hhmm = (n) => String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");

// A clock face at this many minutes past midnight (numbers only, no text).
function clockFace(minutes) {
  const hh = Math.floor(minutes / 60);
  const mm = minutes % 60;
  const ha = ((hh % 12) + mm / 60) * 30;
  const ma = mm * 6;
  let ticks = "";
  for (let i = 0; i < 12; i++) ticks += '<path d="M22 4.5v' + (i % 3 ? 2.2 : 4) + '" transform="rotate(' + i * 30 + ' 22 22)"/>';
  const wrap = el("span", "zc-face");
  wrap.innerHTML = '<svg class="zc-face" viewBox="0 0 44 44" aria-hidden="true" focusable="false"><circle class="zc-dial" cx="22" cy="22" r="20" stroke="currentColor" stroke-width="2.4"/><g stroke="currentColor" stroke-width="1.5">' + ticks +
    '</g><g class="zc-hand"><path d="M22 22V11.5" stroke="currentColor" stroke-width="3" stroke-linecap="round" transform="rotate(' + ha + ' 22 22)"/><path d="M22 22V6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" transform="rotate(' + ma + ' 22 22)"/><circle cx="22" cy="22" r="2.2" fill="currentColor"/></g></svg>';
  return wrap.firstChild;
}

// One clock and its words: Local · Eastern 07:00, or Chicago 20:00 Wed.
function zoneClock(en, minutes, wd, dim) {
  const c = el("div", dim ? "zc is-dim" : "zc");
  c.setAttribute("aria-hidden", "true");
  const words = el("div");
  const small = el("small", "", en);
  const b = el("b", "", hhmm(minutes));
  if (wd) b.append(el("em", "", wd));
  words.append(small, b);
  c.append(clockFace(minutes), words);
  return c;
}

// T1 local time: the two clocks (only while the day is today) and the line.
function zoneStrip(zone) {
  const zs = el("div", "zs");
  const c = zone.clocks;
  if (c) {
    const wd = weekdayOf(c.tripDate);
    zs.append(zoneClock("Local · " + zone.word, c.local, "", false), zoneClock(TRIP_PLACE, c.trip, wd.en, true));
    zs.append(el("span", "zs-vh", "Local time " + hhmm(c.local) + ", " + zone.word + ". " + TRIP_PLACE + " " + hhmm(c.trip) + ", " + wd.long + "."));
  } else {
    zs.classList.add("is-say");
  }
  const say = el("p", "zs-say");
  say.append("Times on this ticket are local, " + zone.word + ".");
  zs.append(say);
  return zs;
}

// The evening before, a strip at the head of the day after it.
function eveStrip(eve, model) {
  const d = el("div", "eve");
  const h = el("div", "eve-h");
  const left = el("span");
  left.append("The evening before · " + dayHead(eve.date).en);
  h.append(left);
  if (eve.local) h.append(el("span", "", "Local time"));
  const rows = el("div", "rows");
  const judged = { state: eve.state, minutes: eve.minutes, nextId: eve.nextId, today: model.today, tix: model.tix, hereNext: eve.hereNext || null, ask: !!model.ask, viewer: model.viewer === true, frames: model.frames || null };
  rows.append(...eve.stops.map((stop) => row(stop, judged)));
  d.append(h, rows);
  if (eve.stay) d.append(stayRow(eve.stay, eve.stayTag || null, model.viewer === true));
  return d;
}

// A meal as a row among the stops (version 13): its label in small capitals, the first pick's
// name and its line, and a ›. A button when it has picks (the Days view opens them), else a div.
// mealNow: { next, past } (js/meals.js): a past meal is dimmed as a done stop is.
function mealRowEl(entry, mealNow) {
  const open = !entry.status && entry.picks.length > 0;
  const w = mealRow(entry);
  const b = el(open ? "button" : "div", "r-ml");
  if (open) {
    b.type = "button";
    b.setAttribute("aria-label", boxLabel(entry, !!(mealNow && mealNow.next === entry.meal)));
  }
  b.dataset.meal = entry.meal;
  if (mealNow && mealNow.past.includes(entry.meal)) b.classList.add("is-done");
  b.append(el("span", "r-t"));
  const body = el("span", "r-ml-b");
  const name = el("b", "r-ml-n");
  // The picks count at the end of the row's leader (menu B), as a stop's time (.r-tm): first in the name, unread
  // (the button's name already says it), only on a meal that opens its picks.
  if (open && w.count) {
    const k = el("span", "r-ml-k", w.count);
    k.setAttribute("aria-hidden", "true");
    name.append(k);
    // Its last word goes with the leader (.r-ml-z), so only the last line leaves the count its room.
    const words = held(w.name);
    const cut = words.lastIndexOf(" ") + 1;
    name.append(words.slice(0, cut), el("span", "r-ml-z", words.slice(cut)));
  } else name.append(held(w.name));
  body.append(el("small", "r-ml-l", w.label), name);
  if (w.line) body.append(el("span", "r-ml-s", held(w.line)));
  b.append(body);
  if (open) {
    const chev = el("i", "chev", "›");
    chev.setAttribute("aria-hidden", "true");
    b.append(chev);
  }
  return b;
}

// A block in the page: one button with a label, a line in bold, a sentence and, at its end, a picture of
// a key (your next ticket). No key's words: a "›" in its place, and the whole block is one line
// (Before you go), its label for a screen reader.
function block(cls, label, bold, say, key = "", red = false) {
  const b = el("button", cls + " tk-blk");
  b.type = "button";
  b.append(el("small", key ? (red ? "tk-lab is-red" : "tk-lab") : "vh", key ? label : label + ". "), el("b", "", bold));
  if (say) b.append(key ? "" : " ", el("span", "tk-blk-s", say));
  const k = key ? el("span", "r-k is-fill", key) : el("i", "tk-blk-c", "›");
  k.setAttribute("aria-hidden", "true");
  b.append(k);
  return b;
}

// One of a day page's sections: head, next, later, tonight, facts (in .tk), foot (after it, in the page).
export function sectionEl(name) {
  return el("section", "d-sec d-" + name);
}

export function ticketEl(model, live = {}) {
  const { day, header: h, stops, state } = model;
  const viewer = model.viewer === true;
  // A look-only link (issue 103) prints no spending, no meals, no ticket and nothing to book.
  const total = viewer ? 0 : model.total;
  const date = day.date;
  const tk = el("article", state === "today" ? "tk is-today" : "tk");
  // The line's colour, kept for the transfer look's band (css/days.css) and any look that reads it; without a valid
  // one the band stays neutral. (Dropped in 2de10cf; the CSP case found it: tests/e2e/csp.e2e.cjs.)
  if (h && h.colour) {
    tk.style.setProperty("--line", h.colour);
    tk.style.setProperty("--line-ink", h.ink);
  }
  // The page's sections (lane D, 2026-12-22): the heading, what comes next, the rest of the day, tonight, the
  // facts. Each is always there, empty or not, so a look can give each its own surface (css: .d-sec, .d-head
  // and so on); the foot is the page's own (js/views/days.js, sectionEl("foot")).
  const [secHead, secNext, secLater, secTonight, secFacts] = ["head", "next", "later", "tonight", "facts"].map(sectionEl);
  tk.append(secHead, secNext, secLater, secTonight, secFacts);

  // The day's heading: its date, then the owner's one or two words for it (Days.main), never words made up
  // from the plan. The running head prints both (js/views/days.js .bar-3), so the look keeps this one for a
  // screen reader (css/look-sunday.css); the base sheets print it.
  const head = el("div", "tk-head");
  const h2 = el("h2", "tk-day", /^\d{4}-\d{2}-\d{2}$/.test(date) ? folioDate(date) : "");
  const named = str(day.main);
  if (named) h2.append(" ", el("b", "", named));
  head.append(h2);
  secHead.append(head);

  // Your next ticket, a block in the page and not a bar over it.
  const nt = !viewer && model.nt ? model.nt : null;
  if (nt) {
    const b = block("tk-nt", nt.label || "Your next ticket", held(nt.title), nt.line, "Show", !!nt.warn);
    b.dataset.stop = nt.id;
    if (nt.aria) b.setAttribute("aria-label", nt.aria);
    secNext.append(b);
  }
  if (model.eve && model.eve.stops.length) secNext.append(eveStrip(model.eve, model));

  // The day's stops and meals, in time order (js/daypage.js daySlots).
  // In sheets (lane D, the menu's Morning, Afternoon, Evening: js/daypage.js dayParts), each with its head
  // and its rows; only the parts with something in them. An empty day: its one line.
  const slots = daySlots(stops, model.meals && !viewer ? model.meals : null);
  // Before the trip, on the first day: what is still to book, one line after the first sheet, so the day's
  // stops are the first thing on the page.
  let pre = !viewer && model.before && model.before.open > 0 ? model.before : null;
  const sheet = (n) => {
    secLater.append(n);
    if (!pre) return;
    const open = pre.open === 1 ? "1 booking still open" : pre.open + " bookings still open";
    secLater.append(block("tk-pre", "Before you go", open, pre.due ? (pre.late ? "First was due " : "First due ") + pre.due : ""));
    pre = null;
  };
  if (!slots.length) {
    const rows = el("div", "rows");
    rows.append(el("div", "r-none", "Nothing planned yet."));
    sheet(rows);
  }
  for (const g of dayParts(slots, model.parts || DAY_PARTS)) {
    const part = el("div", "d-part");
    part.dataset.part = g.part.key;
    const rows = el("div", "rows");
    for (const x of g.slots) rows.append(x.stop ? row(x.stop, model) : mealRowEl(x.meal, model.mealNow));
    part.append(el("h3", "d-part-h", g.part.head), rows);
    sheet(part);
  }
  // ＋ Add a stop: after the day's rows, before the night's stay. Never on a look-only link.
  if (!viewer) {
    const add = el("button", "tk-add", "＋ Add a stop");
    add.type = "button";
    add.dataset.date = date;
    secLater.append(add);
  }
  // A stay typed into the Sheet by hand with no id cannot be opened: no row.
  const stay = model.stay;
  if (stay && typeof stay.id === "string" && stay.id) secTonight.append(stayRow(stay, model.stayTag || null, viewer));
  // The facts nobody needs at once, one quiet line: sunset, the trip's time and the time at home (the Days
  // view writes both each minute), the dollar, the day's spending while Money shows. A day in a zone of its
  // own has its clocks under it.
  const quiet = el("div", "tk-quiet");
  if (model.sunset) quiet.append(el("span", "tk-sun", "Sunset " + model.sunset));
  if (live.here !== undefined) quiet.append(el("span", "tk-here", live.here));
  if (live.home !== undefined) quiet.append(el("span", "tk-home", live.home));
  if (model.rate && !viewer) quiet.append(el("span", "tk-rate", model.rate));
  if (total > 0) quiet.append(el("span", "tk-spent", tripMoney(total) + " spent"));
  if (quiet.firstChild) secFacts.append(quiet);
  if (model.zone) secFacts.append(zoneStrip(model.zone));
  return tk;
}
