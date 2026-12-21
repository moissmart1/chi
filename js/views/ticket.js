/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// One day as a transfer slip (a 1990s CTA paper transfer): the date large and
// vertical down a left column, a top line with the line or city and "No. 3 of 7",
// the route in large type, the date, a perforation, the day's stops as printed
// rows (only the next one punched) and a fine-print footer. Ported from the mockup's ticket(), built node by node:
// every name, title and note from the Sheet goes in with textContent, and a
// link or photo from the Sheet becomes an href or src only through safeHref.
//
// ticketEl(model) -> HTMLElement (an <article class="tk">), where
// model = { day, number, count, state, header, stops, stays, total, mark,
//           stay, nextId, minutes, toGo, tripName, stampOpen }
// - day: the Days row ({ date, city, title, ... }); header: header(day) from
//   js/plan.js; stops: stopsFor(...) for the day, in order; stays: every stay;
//   number:
//   1-based; mark: the issuer's mark ("MAT"); tripName: printed when the day
//   has no route and no city.
// - state: dayState(...) ("used", "today", "ahead"); minutes: the trip zone's
//   minutes past midnight; nextId: today's next stop (nextStopId, which keeps
//   a stop just started for a while, R38), else null;
//   total: the day's logged spending in US cents (dayTotalTrip), printed as the fare when above
//   zero; toGo: days until the trip starts (daysToGo), counted down on Day 1;
//   stampOpen: today's stamp in the stamp book is open and not yet pressed,
//   so the ticket carries a line, .tk-stampline, that opens the book.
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
// .tk-add[data-date]; each open stop has an Edit button, .r-edit, beside its
// links. Both open the stop sheet (the Days view sees to the taps).
// Every row is drawn closed: the Days view opens one (.is-open on the .r, and
// aria-expanded on its [role=button], and un-inerts its .r-more).
// A used day's gate stamp is made once per day, place and mark, and reused.
// - stayTag: { kind, label, saved, n, total, state } (js/tickets.js stayMark
//   and js/plan.js nightOf for that ticket's night) when the night's stay has
//   a booking: the Tonight line carries how the booking stands and the night in plain type. Absent, the line
//   reads exactly as it did.
// - zone: on a day whose zone is not the trip's (T1 local time), { word,
//   clocks } where word names the zone ("Eastern") and clocks, only while the
//   day is today, is { local, trip, tripDate } (js/plan.js zoneClocks): the
//   two clocks over a hotel desk, the local one and the trip's own (Chicago), at the end of .tk-head
//   (.zs > .zc ×2), then the line .zs-say "Times on this ticket are local,
//   Eastern." On any other day only that line. null on a day in the trip's
//   zone: the ticket is then node for node as it was.
// - eve: the evening before this day (a Days row of kind "eve"), when it
//   has stops: { date, local, stops, state, minutes, nextId, hereNext?, stay?,
//   stayTag? }, a strip between the band and .tk-head (.eve > .eve-h, .rows,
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
//   for the stops that have a ticket or a booking. Ticket pictures: the ticket
//   line under the name (whether every picture is on this phone, or one
//   still needs signal) and, when open, Show ticket (.r-tk) above the
//   links. A booking (bk: { n, saved, ref, name }, version 50, 1A): when open,
//   the cream slip of the reservation pad (.r-bk, Booking and its number) after
//   Show ticket; a booking alone (kind "bk") has "Booking · 2 pages"
//   (or its number) in indigo under the name, and no Show ticket. A real
//   ticket still to come (later: "boarding", "pickup", "later", while there
//   is no ticket picture) has its words under the name, and
//   when open a dashed empty place (.r-tk0) where Show ticket will stand,
//   with a sentence, before the slip. Absent, a
//   stop reads exactly as it did. With whose ({ kind, seat, count }, js/tickets.js
//   whoseOf) the ticket line says whose it is (a seal and words: Yours, all of
//   us, none for you yet) and so does Show ticket's right side; seal
//   ({ name, url }) is your picture for your own code (url a blob: address).
// - meals: the day's three meals (js/meals.js mealsFor), or absent/null when
//   the day has no Meals rows; mealNow: { next, past } (mealNow). The strip
//   .ms after .tk-perf (mealStripEl): never inside .rows, never a .r.
// - viewer: a look-only link (issue 103). No key that changes, copies or asks
//   anything is drawn: no Add a stop, Edit, Copy meeting details, Lost?, Who
//   paid?, From here?, ticket or booking line, fare; the
//   stay row is a plain div; an open stop's map key is Map ↗, the place
//   on a map (js/plan.js viewMapsUrl), never directions from the phone.

import { minutesOf, issueLine, isPast, nextLine, mapsUrl, viewMapsUrl, safeHref, gateDate } from "../plan.js";
import { dayHead, tripMoney, weekdayOf, dateline } from "../format.js";
import { TRIP_PLACE } from "../trip.js";
import { rng, gateStampSVG } from "../stamp.js";
import { nightsShort, nightsLong } from "../staywords.js";
import { sealFor } from "./nextticket.js";
import { halftone } from "./halftone.js";
import { stopNugget } from "../nuggets.js";
import { detailShown } from "../tickets.js";
import { bagsFor, cutoffs } from "../flightbags.js";
import { LABEL as MEAL_LABEL, boxWords, boxLabel } from "../meals.js";

const SVG = "http://www.w3.org/2000/svg";

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

const str = (v) => (typeof v === "string" ? v.trim() : "");

// The large type shrinks with the name's length, as the mockup's fsFor does.
// A Latin letter counts as a little over half of a wide character. `wide`: the name has the ticket's whole width
// to itself (no arrow, no second station), so it may be twice as long.
export function fsFor(name, wide = false) {
  let n = 0;
  for (const c of name) n += c.codePointAt(0) < 0x2e80 ? 0.55 : 1;
  if (wide) n /= 2;
  return n <= 2 ? 46 : n <= 3 ? 38 : n <= 4 ? 31 : n <= 5 ? 26 : 22;
}

// A station: its name large.
function station(big, cls, wide = false) {
  const s = el("div", cls);
  const b = el("b", "", big);
  const size = fsFor(big, wide);
  if (wide) b.style.fontSize = size + "px";
  else {
    // Full-width glyphs plus the station heading’s .07em tracking.
    const ems = Math.max(1, Array.from(big).length) * 1.07;
    s.style.setProperty("--station-width", Math.ceil(ems * size) + "px");
    // Leave a little room for glyph rounding at fractional pixel sizes.
    b.style.fontSize = "clamp(14px, calc(97cqi / " + ems + "), " + size + "px)";
  }
  s.append(b);
  return s;
}

function arrow() {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", "arr");
  svg.setAttribute("viewBox", "0 0 48 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", "M0 8h30V0l18 12-18 12v-8H0z");
  svg.append(path);
  return svg;
}

// The slip's top line: the line or the city in capitals, after a route square in
// the line's colour (css/days.css), and the transfer's number, "No. 3 of 7".
function band(h, number, count) {
  const b = el("div", "tk-band");
  if (h.line) {
    b.append(el("span", "", h.line.en));
  } else if (h.city) {
    b.append(el("span", "", h.city));
  }
  const num = el("span", "num");
  num.append(el("small", "", "No."), " " + number + (count > 0 ? " of " + count : ""));
  b.append(num);
  return b;
}

const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

// The date printed large and vertical down the slip's left column: "DEC 28".
export function slipDate(date) {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(String(date));
  return m ? MON[Number(m[1]) - 1] + " " + Number(m[2]) : "";
}

// The slip's left column (transfer look, pick 3): the date, read bottom to top.
// Printed only: the date row under the route says the same in words.
function vdate(date) {
  const c = el("div", "tk-vd");
  c.setAttribute("aria-hidden", "true");
  c.append(el("span", "", slipDate(date)));
  return c;
}

function route(h, tripName) {
  const r = el("div", "tk-route");
  if (h.route) {
    const { fromEn, toEn } = h.route;
    r.append(station(fromEn, "stn"), arrow(), station(toEn, "stn to"));
    return r;
  }
  // No route: the city alone, or the trip's name, across the whole ticket.
  r.classList.add("is-one");
  const name = h.city || str(tripName);
  if (name) r.append(station(name, "stn", true));
  return r;
}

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
  const photo = safeHref(stop.photo);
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
  img.src = photo;
  return img;
}

// What shows when the stop is open: the photo, how to get there, the note,
// and the buttons (directions from here, and the stop's own link). Under the
// keys, drawn hidden, the line that says where directions start: the Days
// view shows it on the first stop opened in a visit (.r-why).
function more(stop, tix, viewer = false) {
  if (viewer) return lookOnly(stop);
  const wrap = el("div", "r-more");
  wrap.inert = true;
  const inner = el("div");
  const img = stopPhoto(stop);
  if (img) inner.append(halftone(img, str(stop.title)));
  // A line of the place's history under the photo (look C1 prints it): js/nuggets.js, each fact with its source.
  const nug = stopNugget(stop);
  if (nug) inner.append(nugLine(nug));
  const go = str(stop.gettingThere);
  if (go) inner.append(el("div", "r-go", go));
  const note = str(stop.note);
  if (note) inner.append(el("div", "r-note", note));
  // Show ticket: a stub-shaped key (the Days view opens the stub), only for ticket pictures.
  if (tix && tix.kind !== "bk") {
    const show = el("button", "r-tk");
    show.type = "button";
    const w = el("span");
    w.append("Show ticket");
    show.append(w, el("i", "", showWords(tix)));
    inner.append(show);
  }
  // A real ticket still to come: its empty place where Show ticket will stand, and a sentence.
  if (tix && tix.later && LATER[tix.later]) inner.append(...laterPlace(tix.later));
  // The booking's slip, after Show ticket (the Days view opens the booking sheet).
  if (tix && tix.bk) inner.append(slip(tix.bk));
  const btns = el("div", "r-btns");
  const link = (cls, text, href) => {
    const a = el("a", cls, text);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  };
  const map = mapsUrl(stop);
  if (map) {
    btns.append(link("r-map", "Directions from here ↗", map));
  }
  const own = safeHref(stop.link);
  if (own) btns.append(link("r-map alt", "Ticket or booking ↗", own));
  // Opens the stop sheet on this stop (js/views/stopsheet.js).
  const edit = el("button", "r-edit", "Edit");
  edit.type = "button";
  btns.append(edit);
  // Copy meeting details: copies the stop's name, time and place (the Days view sees to the tap).
  const msg = el("button", "r-msg");
  msg.type = "button";
  msg.append("Copy meeting details");
  btns.append(msg);
  inner.append(btns);
  if (map) {
    const why = el("p", "r-why", "Opens Maps from where your phone is, by train and bus.");
    why.hidden = true;
    inner.append(why);
  }
  wrap.append(inner);
  return wrap;
}

// An open stop on a look-only link (issue 103): its photo and one key, the
// place on a map. Nothing that changes, copies or reads where the phone is.
function lookOnly(stop) {
  const wrap = el("div", "r-more");
  wrap.inert = true;
  const inner = el("div");
  const img = stopPhoto(stop);
  if (img) inner.append(halftone(img, str(stop.title)));
  // A line of the place's history under the photo (look C1 prints it): js/nuggets.js, each fact with its source.
  const nug = stopNugget(stop);
  if (nug) inner.append(nugLine(nug));
  const map = viewMapsUrl(stop);
  if (map) {
    const btns = el("div", "r-btns");
    const a = el("a", "r-map");
    a.href = map;
    a.target = "_blank";
    a.rel = "noopener";
    a.append("Map ↗");
    btns.append(a);
    inner.append(btns);
  }
  wrap.append(inner);
  return wrap;
}

const pagesWord = (n) => (n === 1 ? "1 page" : n + " pages");

// The booking line under a stop's name for a booking alone, in indigo: its pages
// ("Booking · 2 pages", and "needs signal once" while one is not on this
// phone), else its number ("Booking · TEST6K"), else "Booking".
function bookingLine(bk) {
  const fx = el("div", "r-fx tk-mark bk-mark");
  const words = bk.n ? "Booking · " + pagesWord(bk.n) + (bk.saved ? "" : " · needs signal once") : bk.ref ? "Booking · " + bk.ref : "Booking";
  fx.append(el("span", "", words));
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
function slip(bk) {
  const b = el("button", "r-bk");
  b.type = "button";
  const pages = bk.n ? pagesWord(bk.n) : "";
  b.setAttribute("aria-label", "Booking" + (bk.ref ? ", reference " + bk.ref : bk.name ? ", under " + bk.name : "") + (pages ? ", " + pages : "") + ". Open");
  const m = el("span", "r-bk-m");
  m.append(el("small", "", "Booking"), el("b", "", bk.ref || bk.name || "Confirmation"));
  b.append(m, el("i", "", !bk.n ? "›" : !bk.saved ? "needs signal ›" : pages + " ›"));
  return b;
}

// The ticket line under a stop's name: whose it is (your seal and seat, all
// of us, or a dashed seal and none for you yet) and whether its pictures are
// on this phone. A booking alone has its booking line instead.
function markLine(tix) {
  if (tix.kind === "bk") return tix.later && LATER[tix.later] ? laterLine(tix.later) : bookingLine(tix.bk);
  const fx = el("div", "r-fx tk-mark");
  const w = tix.whose;
  const k = w ? w.kind : "";
  if (!w) {
    fx.append(el("span", "", tix.label + " · " + (tix.saved ? "on this phone" : "needs signal once")));
    return fx;
  }
  fx.classList.add("is-whose");
  const words = el("span", "wh-w");
  if (k === "mine") {
    words.append(el("u", "", "Yours"), " · " + (!tix.saved ? "needs signal once" : w.seat || "on this phone"));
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

function row(stop, model) {
  const { state, minutes, nextId } = model;
  const next = state === "today" && stop.id === nextId;
  const r = el("div", "r");
  r.dataset.id = stop.id;
  if (state === "used" || (state === "today" && isPast(stop, minutes, nextId))) r.classList.add("is-done");
  if (next) r.classList.add("is-next");

  // The name and the line under it: the part that opens and closes the stop.
  const body = el("div", "r-b");
  body.setAttribute("role", "button");
  body.tabIndex = 0;
  body.setAttribute("aria-expanded", "false");
  // A look-only link (issue 103): no position, no ticket, nothing to tap but the row.
  const viewer = model.viewer === true;
  const title = str(stop.title);
  const near = !viewer && model.near && model.near[stop.id] ? model.near[stop.id] : null;
  if (title || next) {
    const n = el("div", "r-n");
    if (next) n.append(el("span", "tag", "Next"));
    else if (near && near.near) n.append(el("span", "tag near", "Near"));
    if (title) n.append(title);
    body.append(n);
  }
  // A time that cannot slip, under the name.
  if (stop.fixed === true) {
    const fx = el("div", "r-fx");
    fx.append(el("span", "", "Fixed time"));
    body.append(fx);
  }
  const tix = !viewer && model.tix && model.tix[stop.id] ? model.tix[stop.id] : null;
  if (tix) {
    body.append(markLine(tix));
  }
  // A flight's bags line (Bags tab): this phone's person's allowance and the bag drop time, never on a used day.
  const bagsLine = !viewer && state !== "used" && model.bags ? bagsDays(stop, model) : "";
  if (bagsLine) {
    const bx = el("div", "r-fx bgB-d");
    bx.append(el("span", "", bagsLine));
    body.append(bx);
  }
  const here = next && !viewer && model.hereNext ? model.hereNext : null;
  if (here) body.append(hereRow(here.dist));
  else if (near) body.append(hereRow(near.dist));
  const lead = here ? here.lead : next ? nextLine(stop, minutes) : "";
  const detail = detailShown(stop, tix ? tix.whose : null, model.today);
  if (lead || detail) {
    const s = el("div", "r-s");
    if (lead) s.append(el("b", here && here.late ? "r-lv is-late" : "r-lv", lead));
    if (lead && detail) s.append(" ");
    if (detail) s.append(detail);
    body.append(s);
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
  // Only the next stop is punched (transfer look, pick 3 C): a round hole through the
  // slip, the table showing, beside "Next · 09:00" and the name (css/days.css).
  if (next) {
    const hole = el("span", "r-hole");
    hole.setAttribute("aria-hidden", "true");
    r.append(hole);
  }
  r.append(el("div", "r-t", minutesOf(stop.time) === null ? "—" : stop.time), body);
  // Q4 C: Location is not on and can be asked: the next stop says so right under its leave-by line.
  if (next && !viewer && model.ask && !here) r.append(hereOff());
  // Lost? (#152 C): its own button in the middle column, never inside .r-b (a role=button).
  if (!viewer && model.out && model.out === stop.id) {
    const lost = el("button", "r-lost");
    lost.type = "button";
    const spot = str(model.outSpot);
    lost.setAttribute("aria-label", (spot ? "Meet at " + spot + ". " : "") + "Lost? Send this to the chat");
    const sp = el("span", "");
    sp.append(el("strong", "", spot ? "Meet at " + spot : ""), el("small", "", "Lost? "));
    sp.lastChild.append(el("u", "", "Send this to the chat"));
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
  r.append(more(stop, tix, viewer));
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

// Drawn once per day, place and mark; a redraw reuses the string.
const stamps = new Map();

// A used day's gate stamp, the same on every phone: seeded from the date's
// digits; its place the day's last station, else the city.
function gate(day, h, mark) {
  const seed = Number(day.date.replace(/-/g, "")) || 1;
  const place = str(day.toEn) || h.city;
  const key = seed + "|" + place + "|" + mark;
  if (!stamps.has(key)) {
    stamps.set(key, { svg: gateStampSVG(seed, place, gateDate(day.date), mark), rot: (-14 + rng(seed)() * 22).toFixed(1) + "deg" });
  }
  const { svg, rot } = stamps.get(key);
  const insp = el("div", "insp");
  insp.style.setProperty("--rot", rot);
  insp.innerHTML = svg; // escaped by gateStampSVG
  return insp;
}

// The right-hand side of the date row: on Day 1 before the trip, how many
// days until it is valid; else nothing (the foot says it is good for this day only).
function validity(number, toGo) {
  if (number === 1 && toGo > 0) return el("span", "", toGo === 1 ? "Valid tomorrow" : "Valid in " + toGo + " days");
  return null;
}

// Under the date, on the day whose stamp is open and not yet pressed: a line
// that opens the stamp book (the Days view sees to the tap).
function stampLine() {
  const b = el("button", "tk-stampline");
  b.type = "button";
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle class="d" cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="4.2"/></svg>';
  b.append(el("span", "", "Today’s stamp is open"), el("i", "", "›"));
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

// Tonight and the stay's name: a button that opens the hotel card.
// tag: { kind, label, saved, n, total, state } when the stay has a booking
// (look A): how it stands under the name, and the night in
// plain type on the right ("1 / 3 nights"). Without it the row is as it always was.
// viewer (issue 103): the same drawing as a div: nothing to open, not focusable.
function stayRow(stay, tag = null, viewer = false) {
  const b = el(viewer ? "div" : "button", "tk-stay");
  if (!viewer) {
    b.type = "button";
    b.dataset.stay = stay.id;
  }
  const label = el("span", "tk-stay-l");
  label.append(el("span", "", "Tonight"));
  b.append(label);
  const name = str(stay.name);
  if (!tag || viewer) {
    if (name) b.append(el("span", "tk-stay-n", name));
    return b;
  }
  b.classList.add("has-bk");
  const mid = el("span");
  if (name) mid.append(el("span", "tk-stay-n", name));
  const fx = el("span", "r-fx");
  const pics = tag.kind === "pics";
  fx.append(el("span", "", !pics ? "Reference only" : "Booking · " + (tag.saved ? "on this phone" : "needs signal once")));
  mid.append(fx);
  const nt = el("span", "tk-stay-nt", nightsShort(tag));
  nt.setAttribute("aria-hidden", "true");
  b.append(mid, nt);
  const nights = nightsLong(tag).toLowerCase();
  b.setAttribute("aria-label", "Tonight: " + name + ". Booking, " + nights + ".");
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

// The meal line (option B): three boxes, Breakfast, Lunch and Dinner, between the
// perforation and the stops. A box with picks is a button (the Days view
// opens its slip); a meal that needs no pick, or has no row, is a div.
// model.meals: mealsFor(...) (js/meals.js); model.mealNow: mealNow(...).
export function mealStripEl(model) {
  const now = model.mealNow || { next: null, past: [] };
  const strip = el("div", "ms");
  strip.setAttribute("role", "group");
  strip.setAttribute("aria-label", "Meals");
  for (const entry of model.meals) {
    const open = !entry.status && entry.picks.length > 0;
    const c = el(open ? "button" : "div", "ms-c");
    if (open) c.type = "button";
    if (entry.status) c.classList.add("is-st");
    if (now.past.includes(entry.meal)) c.classList.add("is-past");
    const next = now.next === entry.meal;
    if (next) {
      c.classList.add("is-next");
      c.setAttribute("aria-current", "true");
    }
    c.dataset.meal = entry.meal;
    const label = el("small", "", MEAL_LABEL[entry.meal]);
    c.append(label);
    const w = boxWords(entry);
    if (w.main) c.append(el("strong", "", w.main));
    if (w.sub) c.append(el("i", "", w.sub));
    if (open) c.setAttribute("aria-label", boxLabel(entry, next));
    strip.append(c);
  }
  return strip;
}

export function ticketEl(model) {
  const { day, number, header: h, stops, mark, tripName, state, toGo } = model;
  const viewer = model.viewer === true;
  // A look-only link (issue 103) prints no fare, no meal line and no stamp line.
  const total = viewer ? 0 : model.total;
  const date = day.date;
  const tk = el("article", "tk");
  // The line's colour; without a valid one the band stays neutral (css/days.css).
  if (h.colour) {
    tk.style.setProperty("--line", h.colour);
    tk.style.setProperty("--line-ink", h.ink);
  }

  const head = el("div", "tk-head");
  const kind = el("div", "tk-kind");
  const k = el("span", "", "1-Day Ticket");
  const fare = el("span", "fare", total > 0 ? tripMoney(total) : "");
  // The day's spending says what it is (#174 A).
  if (total > 0) {
    fare.prepend(el("small", "", "Spent"));
  }
  kind.append(k, fare);
  head.append(kind, route(h, tripName));
  if (h.title) {
    const deck = el("div", "tk-title", h.title);
    // The dateline, "Chicago, Dec. 26": an attribute a look layer prints before the deck (css/look-sunday.css
    // .tk-title::before), so the deck's own words stay the deck's.
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) deck.dataset.dl = dateline(TRIP_PLACE, date);
    head.append(deck);
  }
  const dh = dayHead(date);
  const when = el("span", "", dh.en);
  const dateRow = el("div", "tk-date");
  const valid = validity(number, toGo);
  dateRow.append(when);
  if (valid) dateRow.append(valid);
  head.append(dateRow);
  if (model.stampOpen && !viewer) head.append(stampLine());
  if (model.zone) head.append(zoneStrip(model.zone));
  if (state === "used") head.append(gate(day, h, mark));

  const rows = el("div", "rows");
  if (stops.length) rows.append(...stops.map((stop) => row(stop, model)));
  else rows.append(el("div", "r-none", "Nothing planned yet."));

  const foot = el("div", "tk-foot");
  foot.append(el("span", "", issueLine(date, number, mark)), el("span", "", "Good for this day only"));

  // A used day is punched on the perforation, clear of the print.
  const perf = el("div", "tk-perf");
  if (state === "used") perf.append(el("span", "punch"));
  tk.append(band(h, number, model.count));
  if (model.eve && model.eve.stops.length) tk.append(eveStrip(model.eve, model));
  tk.append(head, perf);
  if (model.meals && !viewer) tk.append(mealStripEl(model));
  tk.append(rows);
  // A stay typed into the Sheet by hand with no id cannot be opened: no row.
  const stay = model.stay;
  // ＋ Add a stop: after the day's stops, before the night's stay. Never on a look-only link.
  if (!viewer) {
    const add = el("button", "tk-add", "＋ Add a stop");
    add.type = "button";
    add.dataset.date = date;
    tk.append(add);
  }
  if (stay && typeof stay.id === "string" && stay.id) tk.append(stayRow(stay, model.stayTag || null, viewer));
  tk.append(foot);
  // The date column is drawn last and placed by css/days.css down the slip's left edge.
  if (slipDate(date)) {
    tk.classList.add("has-vd");
    tk.append(vdate(date));
  }
  return tk;
}
