/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// A meal's slip (the meal line, option B): a tap on a box with picks on the
// day's ticket opens it. The reservation pad's paper (.sheet.ck), read-only:
// the meal and the day, then each pick (two at most): First pick / Or with
// its score, the name, Why, Order, Walk and Know, and the key Map ↗ (a Maps
// search built on the phone, js/meals.js mapsUrl). An optional Commons photo of a
// pick beside its name, with its credit; a photo that fails to load (no
// signal) is left out with its credit.
//
// mountMealSheet(phone, store) -> { open(date, meal, opener), close(restoreFocus), isOpen() }
// - open(date, meal, opener): false when that meal has no picks. Focus goes to
//   Close; Close, Escape and the scrim close it and give focus back to the
//   opener (an element, or a function giving one: a redraw may replace the box).
// - It redraws from the store on a sync; when the meal's picks are gone it closes.
// meal-open is on the phone while it is up (a new release waits; no arrow keys).
// Every word from the Sheet goes in with textContent; no URL is taken from it
// but a photo's (https only, and only Commons by the backend).

import { mealsFor, mapsUrl, LABEL } from "../meals.js";
import { dayHead } from "../format.js";
import { placePhoto } from "../photofocus.js";
import { paintInk, dateInk } from "./sheetink.js";

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

// A photo that failed to load is not asked for again (this visit).
const failed = new Set();

export function mountMealSheet(phone, store) {
  const scrim = el("div", "scrim");
  scrim.id = "mealScrim";
  scrim.hidden = true;
  const sheet = el("div", "sheet ck mls");
  sheet.id = "meal";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-label", "Meal");
  sheet.inert = true;
  const head = el("div", "mls-h");
  const tag = el("span");
  const which = el("span", "mls-w");
  tag.append(which);
  const day = el("strong");
  const done = el("button", "", "Close");
  done.type = "button";
  done.id = "mealClose";
  head.append(tag, day, done);
  const body = el("div", "mls-b");
  const foot = el("p", "mls-f", "Suggestions only. Nothing is booked.");
  sheet.append(head, body, foot);
  phone.append(scrim, sheet);

  let at = null; // { date, meal }
  let opener = null;
  let opened = false;
  let sig = "";

  const entryOf = () => {
    if (!at) return null;
    const day = mealsFor(store.state.meals, at.date);
    const e = day ? day.find((x) => x.meal === at.meal) : null;
    return e && !e.status && e.picks.length ? e : null;
  };

  function pickEl(pick, i) {
    const p = el("div", "mls-pk");
    const h = el("div", "mls-pk-h");
    h.append(el("span", "", i === 0 ? "First pick" : "Or"));
    if (pick.score) h.append(el("i", "", pick.score));
    p.append(h);
    const top = el("div", "mls-top");
    const names = el("div");
    names.append(el("strong", "", pick.name));
    top.append(names);
    let credit = null;
    if (pick.img && !failed.has(pick.img)) {
      const img = el("img", "mls-ph");
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      img.addEventListener("error", () => {
        failed.add(pick.img);
        img.remove();
        if (credit) credit.remove();
        top.classList.remove("has-ph");
      }, { once: true });
      placePhoto(img, pick.img);
      top.classList.add("has-ph");
      top.append(img);
      if (pick.credit) credit = el("small", "mls-cr", pick.credit);
    }
    p.append(top);
    for (const [word, text] of [["Why", pick.why], ["Order", pick.order], ["Walk", pick.walk], ["Know", pick.note]]) {
      if (!text) continue;
      const r = el("p");
      r.append(el("b", "", word), el("span", "", text));
      p.append(r);
    }
    const keys = el("div", "mls-keys");
    const map = el("a", "r-map alt", "Map ↗\uFE0E"); // text arrow, never the iOS emoji
    map.href = mapsUrl(pick);
    map.target = "_blank";
    map.rel = "noopener";
    keys.append(map);
    p.append(keys);
    if (credit) p.append(credit);
    return p;
  }

  function signature(e) {
    return JSON.stringify([at, e && e.picks]);
  }

  function draw() {
    const e = entryOf();
    if (!e) {
      close(false);
      return;
    }
    const next = signature(e);
    if (next === sig) return;
    sig = next;
    const hadFocus = sheet.contains(document.activeElement);
    const en = LABEL[e.meal];
    which.textContent = en;
    day.textContent = dayHead(at.date).en + " · " + (e.picks.length === 2 ? "2 suggestions" : "1 suggestion");
    sheet.setAttribute("aria-label", en + ", " + dayHead(at.date).en);
    body.replaceChildren(...e.picks.map(pickEl));
    if (hadFocus && opened && !sheet.contains(document.activeElement)) done.focus({ preventScroll: true });
  }

  function open(date, meal, from = null) {
    if (typeof date !== "string" || typeof meal !== "string") return false;
    if (opened) close(false);
    at = { date, meal };
    if (!entryOf()) {
      at = null;
      return false;
    }
    opener = from;
    opened = true;
    sig = "";
    draw();
    paintInk(sheet, dateInk(store.state, date)); // a meal's picks print in their day's ink (js/views/sheetink.js)
    sheet.classList.add("is-open");
    sheet.inert = false;
    scrim.hidden = false;
    phone.classList.add("meal-open");
    sheet.scrollTop = 0;
    done.focus({ preventScroll: true });
    return true;
  }

  function close(restoreFocus = true) {
    if (!opened) return;
    opened = false;
    sheet.classList.remove("is-open");
    sheet.inert = true;
    scrim.hidden = true;
    phone.classList.remove("meal-open");
    if (sheet.contains(document.activeElement)) document.activeElement.blur();
    body.replaceChildren();
    sig = "";
    at = null;
    const was = opener;
    opener = null;
    if (!restoreFocus) return;
    const back = typeof was === "function" ? was() : was;
    if (back && back.isConnected && back.getClientRects().length) back.focus({ preventScroll: true });
  }

  done.addEventListener("click", () => close());
  scrim.addEventListener("click", () => close());
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !ev.isComposing && !ev.defaultPrevented && opened) close();
  });
  store.subscribe(() => {
    if (opened) draw();
  });

  return { open, close: (restoreFocus) => close(restoreFocus), isOpen: () => opened };
}
