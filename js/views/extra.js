/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The New Year's Extra (look C1): at 00:00 on New Year's Day a page over
// whatever screen is open: the head of the paper, a full-width EXTRA bar, the
// dateline, "Happy New Year" with everyone's names, four stars, one line on
// the two clocks, the first thing of the day, the Extra's history line and
// Done. Type and rules only; no sound (people are outdoors with the phone in
// a pocket). When it is due is js/extra.js's; js/app.js plays it.
//
// mountExtra(phone, { onEnd }) -> { show(model), close(), isOpen() }
// model: { kicker, headline, deck, rows: [[label, text]], nugget: { kicker, text } | null, folio: "Fri Jan 1" }
// Ends on Done, a tap outside the page's key, or Escape: the page fades out
// in 200 ms and the screen under it is as it was. Every word with textContent.

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

export function starsEl() {
  const s = el("span", "stars");
  s.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 4; i++) {
    const star = el("i");
    star.style.setProperty("--n", String(i));
    s.append(star);
  }
  return s;
}

export function mountExtra(phone, { onEnd = () => {} } = {}) {
  let layer = null;
  let off = null;

  function close() {
    if (!layer) return;
    if (off) off();
    off = null;
    const gone = layer;
    layer = null;
    gone.inert = true;
    gone.classList.add("is-out");
    setTimeout(() => gone.remove(), 200);
    try {
      onEnd();
    } catch {
      // the caller's trouble
    }
  }

  function show(m) {
    if (layer || !phone) return false;
    const lay = el("div", "x-lay c1-mo");
    lay.id = "extra";
    lay.setAttribute("role", "dialog");
    lay.setAttribute("aria-modal", "true");
    lay.setAttribute("aria-label", "Extra: " + m.headline);
    // The page prints in the new day's ink (the look reads --spot); with none, the look's own accent.
    if (m.ink) lay.style.setProperty("--spot", m.ink);
    const bar = phone.querySelector("#vDays .bar");
    if (bar) {
      const head = bar.cloneNode(true);
      head.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
      head.removeAttribute("id");
      head.setAttribute("aria-hidden", "true");
      head.inert = true;
      head.classList.add("ed-head", "is-extra");
      // The running head carries the new day (the page under it may still be on New Year's Eve).
      const d = head.querySelector(".dh-d");
      if (d && m.folio) d.textContent = m.folio;
      const t = head.querySelector(".dh-t");
      if (t) t.textContent = "";
      lay.append(head);
    }
    const x = el("div", "x-bar");
    x.append(el("span", "", "Extra"));
    const body = el("div", "x-b");
    const h = el("h2", "x-h", m.headline);
    body.append(el("p", "x-k", m.kicker), h, starsEl());
    if (m.deck) body.append(el("p", "x-d", m.deck));
    if (m.rows && m.rows.length) {
      const list = el("ul", "ed-l");
      m.rows.forEach(([label, text], n) => {
        const li = el("li");
        li.style.setProperty("--n", String(n));
        li.append(el("b", "", label), el("span", "", text));
        list.append(li);
      });
      body.append(list);
    }
    if (m.nugget) {
      const p = el("p", "nug is-fill");
      p.append(starsEl(), el("b", "", m.nugget.kicker), m.nugget.text);
      body.append(p);
    }
    const done = el("button", "x-done", "Done");
    done.type = "button";
    done.id = "extraDone";
    body.append(done);
    lay.append(x, body);
    phone.append(lay);
    layer = lay;
    const tap = (ev) => {
      if (!lay.contains(ev.target) || ev.target === done) return;
      close();
    };
    const key = (ev) => {
      if (ev.key === "Escape") close();
    };
    done.addEventListener("click", close);
    lay.addEventListener("click", tap);
    document.addEventListener("keydown", key, { capture: true });
    off = () => document.removeEventListener("keydown", key, { capture: true });
    done.focus({ preventScroll: true });
    return true;
  }

  return { show, close, isOpen: () => !!layer };
}
