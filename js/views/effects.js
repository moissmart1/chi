/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// B1, the lamps on at sunset (look C1, Mo 2026-12-21): from today's sunset on the trip's clock until
// 04:00 (js/effects.js isEvening) the table lamp widens and warms a little, the lit day glows more and
// a small lit bulb stands before the sunset time on the folio. Silent. Mounted only with the look
// (js/app.js, as the Extra); the lamp is the phone's first child, behind .views, never over them.
//
// mountEvening(phone, { now, tz, quiet }) -> { check(), stop() }
// - now(): the clock (js/app.js clock.now, so a demo day works); tz(): the trip's zone.
// - quiet(): true while something else is up (the Tickets tab, a sheet, another moment): the state
//   still changes then, with no motion. The motion (is-eve-on, 1.4 s) only when the lamps come on
//   with nothing else up, never on the first check and never with Reduce Motion.

import { isEvening } from "../effects.js";

const ON_MS = 1400;
const calm = () => !!(globalThis.matchMedia && globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches);

export function mountEvening(phone, { now = () => Date.now(), tz = () => undefined, quiet = () => false } = {}) {
  const lamp = document.createElement("i");
  lamp.className = "eve-lamp";
  lamp.setAttribute("aria-hidden", "true");
  phone.prepend(lamp);
  let on = null; // null until the first check
  let onTimer = 0;
  const clearOn = () => {
    if (onTimer) clearTimeout(onTimer);
    onTimer = 0;
  };

  function check() {
    const z = tz();
    const next = isEvening(now(), z ? { tz: z } : {});
    if (next === on) return;
    const first = on === null;
    on = next;
    phone.classList.toggle("is-eve", next);
    clearOn();
    phone.classList.remove("is-eve-on");
    if (next && !first && !quiet() && document.visibilityState !== "hidden" && !calm()) {
      phone.classList.add("is-eve-on");
      onTimer = setTimeout(() => {
        onTimer = 0;
        phone.classList.remove("is-eve-on");
      }, ON_MS);
    }
  }

  const tick = setInterval(check, 15000);
  const seen = () => check();
  document.addEventListener("visibilitychange", seen);
  check();

  function stop() {
    clearInterval(tick);
    clearOn();
    document.removeEventListener("visibilitychange", seen);
  }
  return { check, stop };
}
