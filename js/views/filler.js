/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// A history line at the foot of a screen (look C1): four stars, a kicker ("On the grid"), the sentence,
// between two hairlines. The words are js/nuggets.js's, each with its source. With more than one for a
// screen, the trip day's index picks, so it is the same all day. The transfer look hides it (css/days.css).
// Never inside a sheet that takes typing; placed by each screen after its last control.
//
// C1, four stars, four stories (Mo 2026-12-21, a true secret: no hint, no tip): the four stars are a key.
// Each tap lights the next star and sets its story (js/nuggets.js FLAG_STARS) in the kicker's line, so the
// line never changes height; 6 s after the last tap it is back at rest. No storage, no network, no sound.
// The Extra's and All square's stars (js/views/extra.js starsEl) are not keys.

import { footNugget, FLAG_STARS } from "../nuggets.js";

const STAR_MS = 6000;

// The four stars as a key: each star an i inside its own span.st, so one can glow alone.
function starsKey(p, kicker) {
  const key = document.createElement("button");
  key.type = "button";
  key.className = "stars-k";
  key.setAttribute("aria-label", "The four stars of Chicago’s flag");
  const row = document.createElement("span");
  row.className = "stars";
  row.setAttribute("aria-hidden", "true");
  for (let i = 0; i < FLAG_STARS.length; i++) {
    const st = document.createElement("span");
    st.className = "st";
    st.append(document.createElement("i"));
    row.append(st);
  }
  key.append(row);
  const say = document.createElement("span");
  say.className = "star-say";
  say.setAttribute("aria-live", "polite");
  say.hidden = true;
  let on = -1;
  let timer = 0;
  const rest = () => {
    timer = 0;
    on = -1;
    key.removeAttribute("data-on");
    say.hidden = true;
    say.replaceChildren();
    kicker.hidden = false;
    p.classList.remove("is-star");
  };
  key.addEventListener("click", () => {
    on = (on + 1) % FLAG_STARS.length;
    const star = FLAG_STARS[on];
    key.dataset.on = String(on);
    const b = document.createElement("b");
    b.textContent = star.name + ".";
    say.replaceChildren(b, document.createTextNode(" " + star.text));
    say.hidden = false;
    kicker.hidden = true;
    p.classList.add("is-star");
    if (timer) clearTimeout(timer);
    timer = setTimeout(rest, STAR_MS);
  });
  return { key, say };
}

// date: the page's own day ("YYYY-MM-DD"), for a line kept for a date (js/nuggets.js on).
export function fillerEl(at, dayIndex = 0, date = "") {
  const n = footNugget(at, dayIndex, date);
  if (!n) return null;
  const p = document.createElement("p");
  p.className = "nug is-fill";
  p.dataset.nug = n.id;
  const k = document.createElement("b");
  k.className = "nug-k";
  k.textContent = n.kicker || "";
  const { key, say } = starsKey(p, k);
  p.append(key, k, say, document.createTextNode(n.text));
  return p;
}

// B3, the end mark (Mo 2026-12-21): "– 30 –" between two rules with its one line, for the foot of the trip's
// last page. The look shows it once the last day's last stop has come (js/views/days.js, js/effects.js).
export function endMarkEl() {
  const n = footNugget("last-foot");
  if (!n) return null;
  const p = document.createElement("p");
  p.className = "nug is-end";
  p.dataset.nug = n.id;
  const b = document.createElement("b");
  b.textContent = n.kicker;
  const t = document.createElement("span");
  t.textContent = n.text;
  p.append(b, t);
  return p;
}

// Put the filler for at in box (replacing any there), or take it away when there is none.
export function setFiller(box, at, dayIndex = 0) {
  if (!box) return;
  const old = box.querySelector(":scope > .nug.is-fill");
  const want = footNugget(at, dayIndex);
  if (old && want && old.dataset.nug === want.id) return;
  const fresh = fillerEl(at, dayIndex);
  if (old && fresh) old.replaceWith(fresh);
  else if (old) old.remove();
  else if (fresh) box.append(fresh);
}
