/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// A new day's edition (look C1, "Sunday Magazine"; it stands in for the
// new-day punch of the transfer look, js/views/punch.js). On the first open of
// a new trip day the new page comes down over Days from the top: the head of
// the paper, "This morning's edition", the date set as a headline one line at
// a time, two facts (yesterday; the first thing today) and one
// key, Open today's page. Yesterday's head is greyed at the very top. About
// 1.6 s, then it stays until the key (or any tap, or Escape): it lifts away
// and Days is on the new day: at its top before the first stop, on Next once
// something is over (rest). No sound. Whether it plays, and its
// once-only mark, are js/app.js's (js/punch.js punchDue), as for the punch.
//
// mountEdition(root, { ticketAt, rest, onEnd }) -> { play(i, { today, yesterday, nowMs }), cancel(), isPlaying(), turning(i) }
// The same contract as mountPunch:
// - rest(): places today's page under it (js/views/days.js); without it, the top.
// - onEnd(): called once each time an edition that played is gone, however it ended.
// - ticketAt(i): the .tk of day i on the rail, read only (its words are copied).
// - play: false (nothing drawn) when either day's page is missing or not the day it should be.
// - One layer is laid over the phone (above the views and the bar, under the
//   no-signal strip), aria-modal with its own key focused; Days under it only
//   gets ed-under while it plays. Ends at once on a tap anywhere, Escape, the
//   page going hidden, and cancel() (a tab change): every timer and listener
//   goes with it. Everything is set with textContent.

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

const LIFT_MS = 260;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// "Sunday," and "December 27": the two lines of the headline.
export function headlineOf(date) {
  const [y, m, d] = String(date).split("-").map(Number);
  if (!y || !m || !d) return ["", ""];
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return [DAYS[wd] + ",", MONTHS[m - 1] + " " + d];
}

// "This morning's edition", by the hour on the trip's clock.
export function kickerOf(hour) {
  if (hour < 12) return "This morning’s edition";
  if (hour < 17) return "This afternoon’s edition";
  return "Tonight’s edition";
}

// The words of a page, read from the rail: never its markup.
const words = (node, drop = "") => {
  if (!node) return "";
  const c = node.cloneNode(true);
  if (drop) c.querySelectorAll(drop).forEach((n) => n.remove());
  return c.textContent.replace(/\s+/g, " ").trim();
};

// Yesterday's facts and today's first stop, from the two pages.
export function factsOf(prev, now) {
  const stops = prev ? prev.querySelectorAll(".rows > .r:not(.is-pack)").length : 0;
  // The day's spending, on its line of facts ("US$12.00 spent"; none while Money is hidden).
  const spent = (prev ? words(prev.querySelector(".tk-spent")) : "").replace(/ spent$/, "");
  const y = [stops === 1 ? "1 stop" : stops + " stops"];
  if (spent) y.push(spent + " spent");
  const first = now ? now.querySelector(".rows > .r:not(.is-pack)") : null;
  const time = first ? words(first.querySelector(".r-t"), "small") : "";
  const name = first ? words(first.querySelector(".r-n"), ".tag, .here, .vh, .r-tm") : "";
  return { yesterday: y.join(" · "), first: first ? (time ? time + " " : "") + name : "Nothing planned yet." };
}

export function mountEdition(root, { ticketAt, rest = null, onEnd = () => {}, hourOf = () => new Date().getHours() } = {}) {
  let layer = null;
  let timers = [];
  let off = null;

  function end(quiet = false) {
    if (!layer) return;
    for (const t of timers) clearTimeout(t);
    timers = [];
    if (off) off();
    off = null;
    const gone = layer;
    layer = null;
    root.classList.remove("ed-under");
    if (rest) rest();
    else root.scrollTop = 0;
    // The lift is drawn by the layer on its way out; it is no longer the edition (isPlaying is false at once).
    gone.inert = true;
    gone.classList.add("is-lift");
    if (quiet) gone.remove();
    else setTimeout(() => gone.remove(), LIFT_MS);
    try {
      onEnd();
    } catch {
      // the caller's trouble
    }
  }

  function play(i, { today, yesterday, nowMs = Date.now() } = {}) {
    if (layer || typeof ticketAt !== "function" || !(i >= 1)) return false;
    const now = ticketAt(i);
    const prev = ticketAt(i - 1);
    const phone = root.closest(".phone") || root.parentElement;
    if (!now || !prev || !root.isConnected || !phone) return false;
    // The day's page holds its card, which holds the article (lane D: .pg > .d-card > .tk).
    const dateOf = (tk) => { const pg = tk.closest(".pg"); return pg ? pg.dataset.date || "" : ""; };
    if (dateOf(now) !== today || dateOf(prev) !== yesterday) return false;

    const lay = el("div", "ed-lay c1-mo");
    lay.id = "edition";
    lay.setAttribute("role", "dialog");
    lay.setAttribute("aria-modal", "true");
    lay.setAttribute("aria-label", "Today’s edition");

    // Yesterday's head, greyed, at the very top.
    const old = el("div", "ed-old");
    old.setAttribute("aria-hidden", "true");
    // Its name (the owner's words for it, Days.main) over its date; with none, the date alone.
    const oldName = words(prev.querySelector(".tk-day > b"));
    const oldDate = headlineOf(yesterday).join(" ");
    old.append(el("b", "", oldName || oldDate));
    if (oldName) old.append(el("span", "", oldDate));

    // The new page: the head of the paper as it stands (the new day is chosen), then the edition.
    const page = el("div", "ed-page");
    const bar = root.querySelector(".bar");
    if (bar) {
      const head = bar.cloneNode(true);
      head.removeAttribute("id");
      head.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
      head.setAttribute("aria-hidden", "true");
      head.inert = true;
      head.classList.add("ed-head");
      page.append(head);
    }
    const body = el("div", "ed-b");
    const k = el("p", "ed-k", kickerOf(hourOf(nowMs)));
    const h = el("h2", "ed-h");
    headlineOf(today).forEach((line, n) => {
      const s = el("span", "", line);
      s.style.setProperty("--n", String(n));
      h.append(s);
    });
    body.append(k, h);
    const f = factsOf(prev, now);
    const list = el("ul", "ed-l");
    [["Yesterday", f.yesterday], ["First today", f.first]].forEach(([label, text], n) => {
      const li = el("li");
      li.style.setProperty("--n", String(n));
      li.append(el("b", "", label), el("span", "", text));
      list.append(li);
    });
    const go = el("button", "ed-go", "Open today’s page");
    go.type = "button";
    go.id = "edGo";
    body.append(list, go);
    page.append(body);
    lay.append(old, page);
    phone.append(lay);
    layer = lay;
    root.classList.add("ed-under");

    const stop = (ev) => {
      if (ev.type === "keydown" && ev.key !== "Escape" && !(ev.target === go && (ev.key === "Enter" || ev.key === " "))) return;
      end();
    };
    const hidden = () => {
      if (document.visibilityState === "hidden") end(true);
    };
    document.addEventListener("pointerdown", stop, { capture: true, passive: true });
    document.addEventListener("keydown", stop, { capture: true });
    document.addEventListener("visibilitychange", hidden);
    go.addEventListener("click", () => end());
    off = () => {
      document.removeEventListener("pointerdown", stop, { capture: true });
      document.removeEventListener("keydown", stop, { capture: true });
      document.removeEventListener("visibilitychange", hidden);
    };
    // The key takes focus once the page is down, so a reader starts there.
    timers.push(setTimeout(() => {
      if (layer === lay) go.focus({ preventScroll: true });
    }, 520));
    return true;
  }

  // No fan in this look: a page is never turned.
  const turning = () => false;

  return { play, cancel: () => end(true), isPlaying: () => !!layer, turning };
}
