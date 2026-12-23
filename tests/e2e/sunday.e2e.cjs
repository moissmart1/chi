// Look C1, "Sunday Magazine" (css/look-sunday.css, Mo's pick 2026-12-21): the look layer itself, the
// three-tier head on Days, the halftone photo, the history lines, and the three big moments (a new day's
// edition, All square, the New Year's Extra). Every name, place and time is made up, except Chicago's own
// facts the app prints (its sunset, its history lines: js/sun.js, js/nuggets.js).
// Pictures are taken only when MAT_C1_SHOTS names a folder.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { lettersWhole, tok, WITH_PLAN, makeBackend, open, advance, until, ended, railOn, text, expectText } = require("./helpers.cjs");

const SHOTS = process.env.MAT_C1_SHOTS || "";
// A picture is of the screen at rest: finite animations (the edition's drop, the stamp's thud) have ended.
// top: the Days page scrolled to its head, to show the masthead.
// el: only that element (the bottom bar, close up).
async function shot(page, name, { top = false, el = null } = {}) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  if (top) await page.evaluate(() => { scrollTo(0, 0); document.querySelectorAll("#vDays, #vDays *").forEach((n) => { if (n.scrollTop > 0) n.scrollTop = 0; }); });
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect && Number.isFinite(a.effect.getComputedTiming().endTime)).map((a) => a.finished.catch(() => {}))));
  if (el) await page.locator(el).screenshot({ path: path.join(SHOTS, name + ".png") });
  else await page.screenshot({ path: path.join(SHOTS, name + ".png") });
}

const row = (id) => '.r[data-id="' + id + '"]';
const SKY = "planstop1203"; // Dec 12, the plan fixture's evening view
const ct = (iso) => Date.parse(iso + "-06:00"); // Chicago in winter
// A made-up photo (a drawn skyline): the stop's own address answers this picture.
const PHOTO = "https://example.test/c1-photo.svg";
const SKYLINE = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300">' +
  '<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9cc4e8"/><stop offset="1" stop-color="#f3e2c4"/></linearGradient></defs>' +
  '<rect width="480" height="300" fill="url(#s)"/><circle cx="380" cy="80" r="34" fill="#fff6d8"/>' +
  [[20, 140, 50], [75, 90, 40], [120, 160, 60], [185, 60, 34], [225, 120, 70], [300, 100, 44], [350, 150, 56], [410, 110, 60]].map(([x, h, w]) => '<rect x="' + x + '" y="' + (250 - h) + '" width="' + w + '" height="' + h + '" fill="#3c4650"/>').join("") +
  '<rect y="250" width="480" height="50" fill="#5b6f7d"/><path d="M0 262h480M0 276h480" stroke="#8fa3b0" stroke-width="3"/></svg>';
async function photos(page) {
  await page.context().route(PHOTO, (route) => route.fulfill({ status: 200, contentType: "image/svg+xml", body: SKYLINE }));
}
// Version 13: a tap on a stop's name opens its own page over Days (#stopPage); nothing opens by itself.
const sp = (id) => '#stopPage .sp-in[data-id="' + id + '"]';
async function opened(page, id) {
  await page.click(row(id) + " .r-n");
  await until(() => page.evaluate((sel) => !!document.querySelector(sel) && !document.getElementById("stopPage").hidden, sp(id)), "the stop's page is up");
}
function withSkyPhoto(photo = PHOTO) {
  const seed = JSON.parse(JSON.stringify(WITH_PLAN));
  Object.assign(seed.stops.find((s) => s.id === SKY), { photo, title: "Sky deck at the Art Institute" });
  return seed;
}
const waitRows = (page) => until(() => page.evaluate(() => document.querySelectorAll("#rail .r[data-id]").length > 0), "the stops draw");

// A Chicago trip of two people, Dec 26 to Jan 1 (for the New Year's Extra and the folio's home clock).
const CHI_DAYS = ["2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"];
const CHI = {
  seedRows: {
    Trip: [["name", "Chicago 2026"], ["start", "2026-12-26"], ["end", "2027-01-01"], ["home", "CAD"], ["currency", "USD"], ["tz", "America/Chicago"]].map(([key, value]) => ({ key, value })),
    People: [{ name: "Mika", initials: "MI", order: 1, etransfer: "", simplify: true, email: "", photo: "" }, { name: "Aron", initials: "AR", order: 2, etransfer: "", simplify: true, email: "", photo: "" }],
    Days: CHI_DAYS.map((date) => ({ date, city: "Chicago", title: "" })),
  },
  stops: [
    { id: "c1stop00001", date: "2027-01-01", time: "00:30", title: "Corner diner" },
    { id: "c1stop00002", date: "2027-01-01", time: "11:00", title: "Train to the airport", fixed: true },
    { id: "c1stop00003", date: "2026-12-28", time: "10:00", title: "Corner museum" },
  ],
};

// Every head control at its drawn size and its tap size; the page never scrolls sideways.
async function headShape(page) {
  return page.evaluate(() => {
    const bar = document.querySelector("#vDays .bar");
    const b = bar.getBoundingClientRect();
    const kids = ["#pager", "#todayKey", "#allDaysKey", ".rh-prev", ".rh-m", ".rh-next", "#vDays .bar > .set-seal"]
      .map((s) => [s, bar.querySelector(s.replace("#vDays .bar > ", ":scope > "))])
      .filter(([, n]) => n && n.getClientRects().length && getComputedStyle(n).display !== "none");
    const out = [];
    for (const [s, n] of kids) {
      const r = n.getBoundingClientRect();
      if (r.left < b.left - 0.5 || r.right > b.right + 0.5) out.push(s + " outside the head");
      if (n.matches("button") && r.height < 44 - 0.5) out.push(s + " is " + r.height + " px high");
      if (n.scrollWidth > n.clientWidth + 1 && !n.matches("#pager")) out.push(s + " overflows");
    }
    const lines = (n) => {
      if (!n) return 0;
      const range = document.createRange();
      range.selectNodeContents(n);
      return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
    };
    for (const n of bar.querySelectorAll(".dh-d, .dh-t, .rh-k > span")) if (lines(n) > 1) out.push(n.className || n.tagName + " wraps");
    // Version 16: the head is the week and the running head; the house's name, the clock and the counter are not in it.
    if (bar.querySelector(".plate, .fol, #stampBtn")) out.push("the old head's parts");
    if (bar.querySelector("#dayCount").getClientRects().length) out.push("the counter is drawn");
    // The squares and the keys of the week's row do not overlap.
    const pg = bar.querySelector("#pager").getBoundingClientRect();
    // A square is seen only inside the week's row (it scrolls when the trip is longer than the row).
    const seen = (n) => {
      const r = n.getBoundingClientRect();
      if (!n.classList.contains("sq")) return r;
      const left = Math.max(r.left, pg.left);
      const right = Math.min(r.right, pg.right);
      return right - left > 0.5 ? { left, right, top: r.top, bottom: r.bottom } : null;
    };
    const keys = [...bar.querySelectorAll(".sq, #todayKey:not([hidden]), #allDaysKey")].map(seen).filter(Boolean);
    for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
      const [p, q] = [keys[i], keys[j]];
      if (p.left < q.right - 0.5 && q.left < p.right - 0.5 && p.top < q.bottom - 0.5 && q.top < p.bottom - 0.5) out.push("week controls " + i + " and " + j + " overlap");
    }
    if (document.scrollingElement.scrollWidth > innerWidth) out.push("the page scrolls sideways");
    return out;
  });
}

const cases = [];

cases.push({
  name: "the look is on: the table's linen ground, ink names, Bodoni day title, Newsreader text, Libre Franklin keys",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { seed: WITH_PLAN, tab: "days" });
    await waitRows(page);
    const got = await page.evaluate(() => {
      const cs = (s) => getComputedStyle(document.querySelector(s));
      return {
        look: getComputedStyle(document.documentElement).getPropertyValue("--look").trim(),
        phone: cs(".phone").backgroundColor,
        name: cs("#rail .r:not(.is-done) .r-n").color,
        title: cs("#vDays .dh-t").fontFamily.split(",")[0].replace(/"/g, ""),
        body: cs("#rail .r .r-n").fontFamily.split(",")[0].replace(/"/g, ""),
        key: cs("#allDaysKey").fontFamily.split(",")[0].replace(/"/g, ""),
      };
    });
    // Menu B: the phone is the table (--ground, the linen behind each day's card), not the page's ivory.
    assert.deepEqual(got, { look: "sunday", phone: tok("--ground"), name: tok("--ink"), title: "Bodoni Moda", body: "Newsreader", key: "Libre Franklin" });
  },
});

cases.push({
  name: "Days head at 390: the week, a letter and a date on each square; under it the day on screen between the day before and the day after; Wendy's and the Placemat key at the day's foot, the sunset and the two clocks after Tonight",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { seed: WITH_PLAN, tab: "days" });
    await waitRows(page);
    // Today's bulb warms up when it is lit (A2, a transition on the document's clock): read at its end.
    await ended(page, "#vDays .bar", "the week's squares");
    const h = await page.evaluate(() => {
      const bar = document.querySelector("#vDays .bar");
      const vis = (n) => !!n && n.getClientRects().length > 0 && getComputedStyle(n).display !== "none";
      const pg = document.querySelector("#rail .pg:has(.tk.is-today)");
      return {
        rows: [...bar.children].filter(vis).map((n) => n.className.split(" ")[0]),
        keys: [...bar.querySelectorAll(".rh-k")].map((k) => [k.textContent, k.getAttribute("aria-label")]),
        date: bar.querySelector(".dh-d").textContent,
        name: bar.querySelector(".dh-t").textContent,
        count: bar.querySelector("#dayCount").textContent,
        plate: pg.querySelector(".d-foot .d-plate").textContent,
        facts: [...pg.querySelector(".d-facts .tk-quiet").children].slice(0, 3).map((n) => n.className),
        sun: pg.querySelector(".tk-sun").textContent,
        squares: [...bar.querySelectorAll(".sq")].map((q) => [q.querySelector("small").textContent, q.querySelector("span").textContent]),
        cur: [...bar.querySelectorAll(".sq")].findIndex((q) => q.classList.contains("is-cur")),
        bulb: (() => { const c = getComputedStyle(bar.querySelector(".sq.is-today span"), "::before"); return { on: c.opacity, fill: c.backgroundColor, image: c.backgroundImage, glow: c.boxShadow, ink: c.color, round: c.borderTopLeftRadius }; })(),
        ring: getComputedStyle(bar.querySelector(".sq.is-cur"), "::before").opacity,
      };
    });
    assert.deepEqual(h.rows, ["bar-2", "bar-3"], "two lines, and nothing over the week");
    assert.deepEqual(h.keys, [["‹Fri", "Day before, Fri 11"], ["Sun›", "Next day, Sun 13"]]);
    assert.equal(h.date, "Today · Sat Dec 12");
    assert.equal(h.name, "", "no name typed for the day: the date alone");
    assert.equal(h.count, "Day 3 of 11 today", "the base sheets' counter keeps its words");
    assert.equal(h.plate, "Wendy’s");
    assert.deepEqual(h.facts, ["tk-sun", "tk-here", "tk-home"]);
    assert.match(h.sun, /^Sunset \d{2}:\d{2}$/);
    assert.equal(h.squares.length, 11);
    assert.deepEqual(h.squares[2], ["S", "12"]);
    assert.deepEqual(h.squares[0], ["T", "10"]);
    assert.equal(h.cur, 2);
    // Menu B (approved 2026-12-22): today is the lit bulb, a flat amber disc (--lamp-lit) with no gradient and
    // no light round it by day (the light comes at sunset); the day in view wears the ring. The bulb is the
    // number's own layer (::before, effect A2). Never a filled square, never the ink disc.
    assert.equal(h.bulb.on, "1");
    assert.equal(h.bulb.round, "50%");
    assert.notEqual(h.bulb.fill, tok("--ink"), "not the ink disc");
    assert.equal(h.bulb.fill, tok("--lamp-lit"), "flat amber: " + h.bulb.fill);
    assert.equal(h.bulb.image, "none", "no gradient");
    assert.equal(h.bulb.glow, "none", "no light by day: " + h.bulb.glow);
    assert.equal(h.bulb.ink, tok("--ink"));
    // The ring rides the rail (the face's scroll-linked m-ring): whole once the rail rests on the day.
    await until(() => page.evaluate(() => getComputedStyle(document.querySelector("#vDays .bar .sq.is-cur"), "::before").opacity === "1"), "the day in view wears the ring once the rail is at rest");
    assert.deepEqual(await headShape(page), []);
    await shot(page, "1-days", { top: true });
    await shot(page, "9-bottom-bar", { el: "#nav" });
  },
});

for (const width of [320, 360, 390, 430]) {
  cases.push({
    name: "Days head at " + width + " px: nothing overflows or wraps, every control 44 px to tap, away from today (Today shown) and with the longest word",
    viewport: { width, height: 740 },
    async run({ page, context }) {
      // Before the trip: the date line has its longest words.
      await open(page, { seed: WITH_PLAN, tab: "days", nowMs: ct("2037-12-04T09:30:00") });
      await waitRows(page);
      await expectText(page, "#dayCount", /^Day 1 of 11 in 6 days$/);
      assert.match(await text(page, "#rail .pg:first-child .tk-quiet"), /^Sunset \d{2}:\d{2}Chicago \d{2}:\d{2}Toronto \d{2}:\d{2}/);
      assert.equal(await text(page, "#vDays .dh-d"), "Thu Dec 10, in 6 days");
      assert.deepEqual(await headShape(page), []);
      // On the trip, away from today: the Today key is in the week's row.
      page = await context.newPage();
      await open(page, { seed: WITH_PLAN, tab: "days" });
      await waitRows(page);
      await page.click('#pager .sq[data-i="8"]');
      await railOn(page, 9);
      await until(() => page.evaluate(() => !document.getElementById("todayKey").hidden), "the Today key shows");
      assert.deepEqual(await headShape(page), []);
    },
  });
}

cases.push({
  name: "the head's keys: a square changes the day, Today comes back, All days opens the list",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { seed: WITH_PLAN, tab: "days" });
    await waitRows(page);
    await page.click('#pager .sq[data-i="5"]');
    await railOn(page, 6);
    await expectText(page, "#dayCount", /^Day 6 of 11/);
    assert.equal(await page.evaluate(() => document.querySelector("#pager .sq.is-cur").dataset.i), "5");
    assert.equal(await page.evaluate(() => document.querySelector("#pager .sq.is-today").dataset.i), "2");
    await until(() => page.evaluate(() => !document.getElementById("todayKey").hidden), "Today shows away from today");
    await page.click("#todayKey");
    await railOn(page, 3);
    await expectText(page, "#dayCount", "Day 3 of 11 today");
    for (const key of ["#allDaysKey"]) {
      await page.click(key);
      await until(() => page.evaluate(() => !!document.querySelector(".sheet.is-open, [role=dialog][aria-modal=true]:not([hidden])")), key + " opens All days");
      await page.keyboard.press("Escape");
      await until(() => page.evaluate(() => !document.querySelector(".sheet.is-open")), "All days closes");
    }
  },
});

cases.push({
  name: "each day's line of facts has its sunset, the time in Chicago and the time at home, before the trip and on a Chicago day (version 16: after Tonight, no clock in the head)",
  viewport: { width: 390, height: 844 },
  async run({ page, context }) {
    const be = makeBackend(CHI, { now: ct("2026-12-20T10:00:00") });
    await open(page, { backend: be, me: "Mika", tab: "days", nowMs: ct("2026-12-20T10:00:00") });
    await waitRows(page);
    assert.match(await text(page, "#rail .pg:first-child .tk-quiet"), /^Sunset 16:2\dChicago 10:00Toronto 11:00/);
    const be2 = makeBackend(CHI, { now: ct("2026-12-28T10:00:00") });
    page = await context.newPage();
    await open(page, { backend: be2, me: "Mika", tab: "days", nowMs: ct("2026-12-28T10:00:00") });
    await waitRows(page);
    assert.match(await text(page, "#rail .tk.is-today .tk-quiet"), /^Sunset 16:2\dChicago 10:00Toronto 11:00/);
  },
});

cases.push({
  name: "an opened stop: its photo in the halftone frame, its keys, at most one history line; a photo that fails keeps its room",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await photos(page);
    await open(page, { seed: withSkyPhoto(), tab: "days" });
    await waitRows(page);
    await opened(page, SKY);
    await until(() => page.evaluate((sel) => { const i = document.querySelector(sel + " .ht img.r-ph"); return !!i && i.complete && i.naturalWidth > 0; }, sp(SKY)), "the photo shows in its frame");
    await ended(page, sp(SKY), "the open stop");
    const got = await page.evaluate((sel) => {
      const r = document.querySelector(sel);
      return { frame: Math.round(r.querySelector(".ht-w").getBoundingClientRect().height), nug: r.querySelectorAll(".nug").length, nugText: (r.querySelector(".nug") || {}).textContent || "", keys: r.querySelectorAll(".r-btns > *").length };
    }, sp(SKY));
    assert.equal(got.frame, 200, "the stop page's frame");
    assert.equal(got.nug, 1);
    assert.match(got.nugText, /Edward Kemeys/);
    assert.ok(got.keys >= 2);
    await shot(page, "2-stop-open");
  },
});

cases.push({
  // Review item 3 (2026-12-22): each minute's redraw of the next stop's page put in a new history line (and a photo
  // whose frame had developed lost it), so they played their entrance again every minute.
  name: "the next stop's page over two minutes: the leave-by line moves, its photo, its frame's developed state and its history line stay the same nodes",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await photos(page);
    await open(page, { seed: withSkyPhoto(), tab: "days" });
    await waitRows(page);
    await opened(page, SKY);
    await until(() => page.evaluate((sel) => !!document.querySelector(sel + " .ht-w[data-ld]") && !!document.querySelector(sel + " .nug"), sp(SKY)), "the photo has developed, the history line is there");
    const mark = () => page.evaluate((sel) => {
      const r = document.querySelector(sel);
      const out = {};
      for (const [k, q] of [["img", ".ht img"], ["frame", ".ht-w"], ["nug", ".nug"]]) {
        const n = r && r.querySelector(q);
        out[k] = !n ? "none" : n.__seen ? "same" : "new";
        if (n) n.__seen = true;
      }
      out.ld = !!(r && r.querySelector(".ht-w[data-ld]"));
      out.leave = ((r && r.querySelector(".sp-nx")) || {}).textContent || "";
      return out;
    }, sp(SKY));
    const first = await mark();
    assert.deepEqual([first.img, first.frame, first.nug], ["new", "new", "new"]);
    for (const n of [1, 2]) {
      await page.clock.runFor(61000);
      await until(async () => (await page.evaluate((sel) => ((document.querySelector(sel + " .sp-nx")) || {}).textContent || "", sp(SKY))) !== first.leave || n > 1, "the minute moved the leave-by line");
      const now = await mark();
      assert.deepEqual({ img: now.img, frame: now.frame, nug: now.nug, ld: now.ld }, { img: "same", frame: "same", nug: "same", ld: true }, "minute " + n);
    }
  },
});

cases.push({
  name: "a stop photo that fails to load: no broken picture, the frame keeps its 200 px with the place's name",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await photos(page);
    await open(page, { seed: withSkyPhoto("https://example.test/missing.jpg"), tab: "days" });
    await waitRows(page);
    await opened(page, SKY);
    await until(() => page.evaluate((sel) => !!document.querySelector(sel + " .ht-no"), sp(SKY)), "the frame says the place");
    const got = await page.evaluate((sel) => {
      const r = document.querySelector(sel);
      return { imgs: r.querySelectorAll("img.r-ph").length, h: Math.round(r.querySelector(".ht-w").getBoundingClientRect().height), name: r.querySelector(".ht-no").textContent };
    }, sp(SKY));
    assert.deepEqual(got, { imgs: 0, h: 200, name: "Sky deck at the Art Institute" });
  },
});

cases.push({
  name: "the history lines at the foot of Days, Money and Tickets: the same after a reload that day, never inside an open sheet",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { seed: WITH_PLAN, tab: "days" });
    await waitRows(page);
    const feet = () => page.evaluate(() => ["#vDays .pg:nth-child(3)", "#vMoney", "#vTickets"].map((s) => {
      const box = document.querySelector(s);
      // A day's page keeps its foot in a section of its own (lane D); Money and Tickets have it as a child.
      const f = box && box.querySelector(":scope > .nug.is-fill, :scope > .d-card > .d-foot > .nug.is-fill");
      return f ? f.dataset.nug + ": " + f.querySelector("b").textContent : null;
    }));
    const first = await feet();
    // Version 13's added lines are in the day's draw too: Dec 12's foot is the insurance building's.
    assert.deepEqual(first, ["homeinsurance: Up high", "deepdish: From the kitchen", first[2]]);
    assert.match(first[2], /^(orchard: At the airport|ferris: At the fair)$/);
    // The foot of Days is under the day's last stop, never above it.
    assert.equal(await page.evaluate(() => { const pg = document.querySelector("#vDays .pg:nth-child(3)"); const card = pg.querySelector(":scope > .d-card"); return card.lastElementChild.classList.contains("d-foot") && !!card.lastElementChild.querySelector(":scope > .nug.is-fill") && card.firstElementChild.classList.contains("tk"); }), true);
    await page.reload();
    await until(() => page.evaluate(() => document.querySelectorAll("#rail .r[data-id]").length > 0), "the stops draw again");
    assert.deepEqual(await feet(), first);
    assert.equal(await page.evaluate(() => document.querySelectorAll(".sheet .nug.is-fill").length), 0);
  },
});

cases.push({
  name: "no drawn objects: no outer shadow and no gradient on Days, Money, Tickets and To-do (the halftone, the placemat, a ticket's picture and the lights aside)",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { seed: WITH_PLAN, tab: "days" });
    await waitRows(page);
    const bad = [];
    for (const tab of ["days", "money", "tickets", "before"]) {
      await page.evaluate((t) => { const b = document.querySelector('.nav button[data-tab="' + t + '"]'); if (b) b.click(); }, tab);
      await ended(page, ".phone", "the " + tab + " tab");
      if (tab === "money" || tab === "tickets") await shot(page, tab === "money" ? "3-money" : "4-tickets");
      bad.push(...(await page.evaluate((t) => {
        const out = [];
        for (const n of document.querySelectorAll(".phone *")) {
          // The halftone's own dots, the placemat, a ticket's picture, and the meter of what is on this phone (.here-c em) aside.
          if (n.closest(".ht, #book, .tkp, .tstub, svg, .here-c em") || !n.getClientRects().length) continue;
          // The lights (MAT's, Mo 2026-12-21) glow by design: the lamp on the table (Add tickets), the bar with the lamp on its top, its round lamps,
          // Ring up lit from inside, the day in view, the register's glass display, the boards, the lit Today key
          // and the small lamps. Lit things only: each is named here, so a new shadow elsewhere still fails.
          // Version 13: the Days head and a stop's page lit from the top (the newspaper drawing's lamp light).
          if (n.matches("#bulk, #nav, #nav button, .ring-p, .sq span, .eve-lamp, .lcd, .led, .arv-b, .bar-today span, .ba-dots span, #setPhone b, .rcc-say .lamp, .net, #vDays > .bar, #stopPage")) continue;
          const drawn = (pseudo) => { const c = getComputedStyle(n, pseudo); return c.content !== "none" && c.content !== "normal" && c.display !== "none" ? c : null; };
          const parts = [["", getComputedStyle(n)], ["::before", drawn("::before")], ["::after", drawn("::after")]].filter(([, c]) => c);
          for (const [pseudo, c] of parts) {
            const v = c.boxShadow;
            if (v && v !== "none" && v.split(/,(?![^(]*\))/).some((part) => !/inset/.test(part))) out.push(t + " " + (n.id || n.className) + pseudo + " shadow: " + v);
            if (/gradient\(/.test(c.backgroundImage)) out.push(t + " " + (n.id || n.className) + pseudo + " gradient: " + c.backgroundImage.slice(0, 60));
          }
        }
        return out;
      }, tab)));
    }
    assert.deepEqual([...new Set(bad)], []);
  },
});

cases.push({
  name: "without the look layer the app is whole: the transfer look, the head's new parts hidden, Days, Money and Tickets work",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { seed: WITH_PLAN, tab: "days", look: false });
    await waitRows(page);
    const got = await page.evaluate(() => ({
      look: getComputedStyle(document.documentElement).getPropertyValue("--look").trim(),
      hidden: [".d-plate", ".bar-3", "#allDaysKey", ".nug.is-fill"].map((s) => { const n = document.querySelector(s); return !n || getComputedStyle(n).display === "none"; }),
      phone: getComputedStyle(document.querySelector(".phone")).backgroundColor,
      // The effects (Mo 2026-12-21): no evening lamp is mounted, and the four stars' key is inside the hidden line.
      lamp: !!document.querySelector(".eve-lamp"),
      stars: [...document.querySelectorAll("#vDays .stars-k")].some((k) => k.getClientRects().length > 0),
    }));
    assert.deepEqual(got, { look: "", hidden: [true, true, true, true], phone: tok("--ground", { look: false }), lamp: false, stars: false });
    await expectText(page, "#dayCount", "Day 3 of 11 today");
    await page.click("#dayCount");
    await until(() => page.evaluate(() => !!document.querySelector(".sheet.is-open")), "All days opens");
  },
});

// Every word on screen against what it is printed on (the first painted background behind it).
const legibility = (page, where) => page.evaluate((where) => {
  const rgb = (c) => { const m = /rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)/.exec(c); return m ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] } : null; };
  const lum = ({ r, g, b }) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const ground = (n) => {
    const layers = [];
    for (let e = n; e; e = e.parentElement) {
      const c = rgb(getComputedStyle(e).backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
    }
    return layers.reduceRight((acc, c) => over(c, acc), { r: 255, g: 255, b: 255, a: 1 });
  };
  const out = [];
  const root = document.querySelector(where);
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let t = walk.nextNode(); t; t = walk.nextNode()) {
    const n = t.parentElement;
    // Aside: the placemat, ticket pictures, the halftone, hidden words, a line's own colours, and the ghost of where a
    // stamp will land on the slip (a faint mark of the place, drawn as faint on purpose, not words to read).
    if (!t.textContent.trim() || !n || n.closest("#book, .tkp, .tstub, svg, .ht, [aria-hidden=true], .vh, .tk-vd, .tk-date, [style*='--line'], .ghost")) continue;
    const r = n.getBoundingClientRect();
    const cs = getComputedStyle(n);
    if (!r.width || !r.height || cs.visibility === "hidden" || +cs.opacity === 0 || r.bottom < 0 || r.top > innerHeight) continue;
    let fg = rgb(cs.color);
    if (!fg || fg.a === 0) continue;
    const bg = ground(n);
    fg = over(fg, bg);
    const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    if (ratio < 3) out.push(where + " " + (n.id ? "#" + n.id : n.className || n.tagName) + " \"" + t.textContent.trim().slice(0, 24) + "\" " + ratio.toFixed(2) + ":1");
  }
  return out;
}, where);

cases.push({
  name: "every word reads: no text printed in (near) its own ground on Days, Money, Tickets and To-do, at least 3:1 even for the faintest",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await photos(page);
    await open(page, { seed: withSkyPhoto(), tab: "days" });
    await waitRows(page);
    const bad = [];
    for (const tab of ["days", "money", "tickets", "before"]) {
      await page.evaluate((t) => { const b = document.querySelector('.nav button[data-tab="' + t + '"]'); if (b) b.click(); }, tab);
      await ended(page, ".phone", "the " + tab + " tab");
      const view = { days: "#vDays", money: "#vMoney", tickets: "#vTickets", before: "#vBefore" }[tab];
      for (let y = 0; y < 3; y++) {
        bad.push(...(await legibility(page, view)));
        await page.evaluate((v) => { const n = document.querySelector(v); n.scrollTop += innerHeight * 0.8; }, view);
        let last = -1; // the scroll at rest (a smooth scroll moves on its own time), not a guess
        await until(async () => { const t = await page.evaluate((v) => document.querySelector(v).scrollTop, view); const same = t === last; last = t; return same; }, "the scroll comes to rest");
      }
      bad.push(...(await legibility(page, ".nav")));
    }
    assert.deepEqual([...new Set(bad)], []);
  },
});

// ---- the three big moments ----

const same = (g) => ({ same: g.same, ink: g.ink });

const started = (page) => until(() => page.evaluate(() => !!globalThis.__matTest && globalThis.__matTest.started === true), "the start's open check has run");
const D11 = "2037-12-11";
const DAY2 = ct("2037-12-11T09:30:00");

cases.push({
  name: "a new day's edition: the first open of Day 2 lays the edition over Days, its date the headline; Open today's page lands on today at the top; not again that day",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await open(page, { seed: WITH_PLAN, tab: "days", nowMs: DAY2, storage: { "chi.punch": "", "chi.where": "off" } });
    await started(page);
    await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the tickets draw");
    await page.clock.runFor(1);
    await until(() => page.evaluate(() => !!document.getElementById("edition")), "the edition comes");
    const ed = await page.evaluate(() => ({
      k: document.querySelector("#edition .ed-k").textContent,
      h: [...document.querySelectorAll("#edition .ed-h span")].map((n) => n.textContent),
      go: document.getElementById("edGo").textContent,
      rows: [...document.querySelectorAll("#edition .ed-l li b")].map((n) => n.textContent),
      under: document.getElementById("vDays").classList.contains("ed-under"),
      punch: document.querySelectorAll(".pn").length,
    }));
    // The headline is wiped in with a clip-path that stays when it is done: it may not shave a g or a y.
    await ended(page, "#edition", "the edition");
    for (const n of [1, 2]) assert.deepEqual(same(await lettersWhole(page, "#edition .ed-h span:nth-child(" + n + ")")), { same: true, ink: true }, ed.h[n - 1]);
    assert.deepEqual(ed, { k: "This morning’s edition", h: ["Friday,", "December 11"], go: "Open today’s page", rows: ["Yesterday", "First today"], under: true, punch: 0 });
    // The first stop's time once, then its name (lane D: a row's line also carries its time at the right, .r-tm).
    const firstToday = await page.evaluate(() => document.querySelectorAll("#edition .ed-l li span")[1].textContent);
    assert.match(firstToday, /^\d\d:\d\d \D/, firstToday);
    assert.equal((firstToday.match(/\d\d:\d\d/g) || []).length, 1, "the time printed once: " + firstToday);
    assert.equal(await page.evaluate(() => localStorage.getItem("chi.punch")), D11, "written when it starts");
    await ended(page, ".phone", "the edition"); // the CSS settles (real time): its own end, not a guess
    // Yesterday's head is printed on opaque paper: nothing of the page under it shows through.
    const paper = await page.evaluate(() => { const c = getComputedStyle(document.querySelector(".ed-old")); return [c.opacity, c.backgroundColor]; });
    assert.deepEqual(paper, ["1", tok("--bg")], "yesterday's head is opaque");
    await shot(page, "5-new-day-edition");
    await page.click("#edGo");
    await page.clock.runFor(300);
    await until(() => page.evaluate(() => !document.getElementById("edition")), "the edition lifts away");
    await expectText(page, "#dayCount", /^Day 2 of 11 ?today$/);
    assert.equal(await page.evaluate(() => [document.getElementById("vDays").scrollTop, document.getElementById("vDays").classList.contains("ed-under")]).then((x) => x.join()), "0,false");
    await page.reload();
    await started(page);
    await page.clock.runFor(1);
    await page.waitForTimeout(200); // fixed window: the start's check has run (started); nothing may come in it
    assert.equal(await page.evaluate(() => !!document.getElementById("edition")), false, "once a day");
  },
});

cases.push({
  name: "after midnight Days opens with no edition over it and the way back to the hotel at its head; the first open after 04:00 brings the edition",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    const at = ct("2037-12-12T00:20:00");
    const be = makeBackend(WITH_PLAN, { now: at });
    await open(page, { backend: be, tab: "days", nowMs: at, storage: { "chi.punch": "", "chi.where": "off" } });
    await started(page);
    await advance(page, be, 1000);
    assert.equal(await page.evaluate(() => !!document.getElementById("edition")), false, "no edition at 00:20");
    assert.equal(await page.evaluate(() => (document.querySelector(".door-slip:not([hidden]) .door-h span") || {}).textContent), "Back to the hotel");
    await advance(page, be, 4 * 3600000);
    await page.reload();
    await started(page);
    await page.clock.runFor(1);
    await until(() => page.evaluate(() => !!document.getElementById("edition")), "the edition comes at 04:20");
  },
});

cases.push({
  name: "the edition ends at once on a tap anywhere, and with Reduce Motion it is in its end state at once, nothing longer than 150 ms",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, { seed: WITH_PLAN, tab: "days", nowMs: DAY2, storage: { "chi.punch": "", "chi.where": "off" } });
    await started(page);
    await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the tickets draw");
    await page.clock.runFor(1);
    await until(() => page.evaluate(() => !!document.getElementById("edition")), "the edition comes under Reduce Motion too");
    const long = await page.evaluate(() => document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest("#edition")).map((a) => a.effect.getTiming()).filter((t) => Number(t.duration) > 150 || Number(t.delay) > 0).length);
    assert.equal(long, 0, "every animation at most 150 ms, none delayed");
    await page.mouse.click(30, 400);
    await page.clock.runFor(300);
    await until(() => page.evaluate(() => !document.getElementById("edition")), "a tap ends it");
  },
});

const pay = (n, from, cad, at) => ({ id: "c1pay" + n + "aaaaaaa", from, to: "Mika", cad, seed: 300 + n, rot: 3, stampedBy: "Mika", stampedAt: at, removed: false });
const LAST_OPEN = { ...require("./helpers.cjs").SEED, payments: [pay(1, "Tess", 1124.29, "2037-12-11T03:00:00.000Z")] };
const SPOT = '#slip button.spot[data-key="Aron>Mika"]';
async function countThuds(page) {
  await page.addInitScript(() => {
    globalThis.__thuds = 0;
    const AC = globalThis.AudioContext;
    if (!AC) return;
    const make = AC.prototype.createOscillator;
    AC.prototype.createOscillator = function () {
      globalThis.__thuds++;
      return make.call(this);
    };
  });
}
const thuds = (page) => page.evaluate(() => globalThis.__thuds);
async function stampLast(page) {
  await page.click(SPOT);
  await until(() => page.evaluate(() => !!document.querySelector("#slip .spot.is-armed")), "armed");
  await page.click(SPOT);
  await until(() => page.evaluate(() => document.querySelectorAll("#slip .s-row.is-open").length === 0), "nothing left open");
}

cases.push({
  name: "All square: the last payment sets All square on the slip, $0.00, who paid whom and when, four stars; the thud on its last letter; Undo puts the slip back",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    await countThuds(page);
    const backend = await open(page, { seed: LAST_OPEN });
    await until(() => page.evaluate(() => document.querySelectorAll("#slip .s-row").length > 0), "the slip draws");
    await stampLast(page);
    assert.equal(await thuds(page), 1, "the stamp's thud");
    await advance(page, backend, 900);
    await until(() => page.evaluate(() => !!document.querySelector("#allSquare.is-land")), "All square is set");
    const sq = await page.evaluate(() => {
      const b = document.getElementById("allSquare");
      return {
        k: b.querySelector(".sq-k").textContent,
        w: b.querySelector(".sq-w").getAttribute("aria-label"),
        letters: [...b.querySelectorAll(".sq-w i")].map((i) => i.textContent).join(""),
        f: b.querySelector(".sq-f").textContent,
        s: b.querySelector(".sq-s").textContent,
        stars: b.querySelectorAll(".stars i").length,
        seal: !!document.getElementById("bigSeal") && getComputedStyle(document.getElementById("bigSeal")).display,
      };
    });
    assert.equal(sq.k, "Settled");
    assert.equal(sq.w, "All square");
    assert.equal(sq.letters, "All square");
    assert.equal(sq.f, "$0.00");
    // Two payments settled it (Tess's earlier, Aron's now): the count, the total and the last one's time.
    assert.match(sq.s, /^2 payments, \$1,349\.01 in all\. The last Sat Dec 12, \d{2}:\d{2}\.$/);
    assert.equal(sq.stars, 4);
    assert.equal(sq.seal, "none", "the drawn seal is not shown in this look");
    await advance(page, backend, 1349);
    assert.equal(await thuds(page), 1, "not before the last letter");
    await advance(page, backend, 1);
    assert.equal(await thuds(page), 2, "one thud on the last letter");
    await page.waitForTimeout(2200);
    await shot(page, "6-all-square");
    await advance(page, backend, 3700);
    await until(() => page.evaluate(() => document.getElementById("slip").classList.contains("is-filed")), "filed");
    assert.equal(await page.evaluate(() => !!document.querySelector("#allSquare:not(.is-land)") && !!document.getElementById("unfile")), true, "All square stays, with Open");
    await page.click("#ubarU");
    await until(() => page.evaluate(() => document.querySelectorAll("#slip .s-row.is-open").length === 1), "the owed slip is back");
    assert.equal(await page.evaluate(() => document.getElementById("allSquare")), null);
  },
});

cases.push({
  name: "the New Year's Extra: at 00:00 on Jan 1 on the trip's clock a page with EXTRA, the dateline, both names and the night's next stop; Done closes it; never again on this phone",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    const at = ct("2026-12-31T23:59:50");
    const be = makeBackend(CHI, { now: at });
    await open(page, { backend: be, me: "Mika", tab: "days", nowMs: at, storage: { "chi.where": "off" } });
    await started(page);
    await waitRows(page);
    assert.equal(await page.evaluate(() => !!document.getElementById("extra")), false, "not before midnight");
    await advance(page, be, 15000);
    await until(() => page.evaluate(() => !!document.getElementById("extra")), "the Extra comes at midnight");
    const x = await page.evaluate(() => ({
      bar: document.querySelector("#extra .x-bar").textContent,
      k: document.querySelector("#extra .x-k").textContent,
      h: document.querySelector("#extra .x-h").textContent,
      d: (document.querySelector("#extra .x-d") || {}).textContent,
      rows: [...document.querySelectorAll("#extra .ed-l li")].map((li) => li.querySelector("b").textContent + ": " + li.querySelector("span").textContent),
      nug: document.querySelector("#extra .nug b").textContent,
    }));
    await ended(page, "#extra", "the Extra");
    assert.deepEqual(same(await lettersWhole(page, "#extra .x-h")), { same: true, ink: true }, x.h);
    assert.deepEqual(x, {
      bar: "Extra",
      k: "Chicago, Jan. 1, 2027 · 00:00",
      h: "Happy New Year, Mika and Aron",
      d: "It has been 2027 in Toronto for an hour.",
      rows: ["Next: 00:30 Corner diner", "Day 7 of 7: 11:00 Train to the airport"],
      nug: "On the clock",
    });
    assert.equal(await page.evaluate(() => localStorage.getItem("chi.extra")), "2027");
    await page.waitForTimeout(2300);
    await shot(page, "7-new-year-extra");
    await page.click("#extraDone");
    await until(() => page.evaluate(() => !document.querySelector("#extra:not(.is-out)")), "Done closes it");
    await page.reload();
    await started(page);
    await advance(page, be, 6000);
    assert.equal(await page.evaluate(() => !!document.querySelector("#extra:not(.is-out)")), false, "not again");
  },
});

cases.push({
  name: "the Extra waits while a sheet is up, and comes when it closes",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    const at = ct("2026-12-31T23:59:50");
    const be = makeBackend(CHI, { now: at });
    await open(page, { backend: be, me: "Mika", tab: "days", nowMs: at, storage: { "chi.where": "off" } });
    await started(page);
    await waitRows(page);
    await page.click("#ring");
    await until(() => page.evaluate(() => document.querySelector(".reg").classList.contains("is-open")), "the register is up");
    await shot(page, "8-register");
    await advance(page, be, 15000);
    assert.equal(await page.evaluate(() => !!document.getElementById("extra")), false, "not over the register");
    await page.click("#regDone");
    await advance(page, be, 6000);
    await until(() => page.evaluate(() => !!document.getElementById("extra")), "the Extra comes after it closes");
  },
});

cases.push({
  name: "the Extra never comes over the Tickets tab (as the stamp pop-ups): it waits there, and comes at the next calm moment on another tab",
  viewport: { width: 390, height: 844 },
  async run({ page }) {
    const at = ct("2026-12-31T23:59:50");
    const be = makeBackend(CHI, { now: at });
    await open(page, { backend: be, me: "Mika", tab: "days", nowMs: at, storage: { "chi.where": "off" } });
    await started(page);
    await page.click('#nav [data-tab="tickets"]');
    await until(() => page.evaluate(() => document.querySelector('#nav [data-tab="tickets"]').classList.contains("is-active")), "Tickets is showing");
    await advance(page, be, 15000);
    await advance(page, be, 6000);
    assert.equal(await page.evaluate(() => !!document.getElementById("extra")), false, "not over Tickets");
    assert.equal(await page.evaluate(() => localStorage.getItem("chi.extra")), null, "not spent while it waits");
    await page.click('#nav [data-tab="days"]');
    await advance(page, be, 6000);
    await until(() => page.evaluate(() => !!document.getElementById("extra")), "the Extra comes on Days");
    assert.equal(await page.evaluate(() => localStorage.getItem("chi.extra")), "2027");
  },
});

module.exports = cases;
