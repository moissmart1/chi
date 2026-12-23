// Version 16, the slim top of Days (the owner's pick, 2026-12-22): over the stops there are two lines, the week and
// the running head (the day before, the day on screen, the day after); each card shows 11 px of its neighbours; the
// facts, the house's name and the Placemat key are at the day's foot. The trip and its days' names are made up.

const assert = require("node:assert/strict");
const { open, until, railOn, touchBoxes, lettersWhole, touch, text, atRest, ended } = require("./helpers.cjs");
const { D, sid, ct, trip, ready } = require("./v13trip.cjs");

const PHONE = { width: 393, height: 852 };
const NAMES = ["Landing day", "Lakefront & blues", "Lincoln Park", "Skyline & comedy", "Garden & shops", "New Year’s Eve", "Flying home"];
const SHORT = ["Sat 26", "Sun 27", "Mon 28", "Tue 29", "Wed 30", "Thu 31", "Fri 1"];
const BEFORE = "2026-12-23T08:16:00";
const NO_TOUCH_SWIPE = "Playwright's mobile WebKit cannot make a native touch swipe (CDP is Chrome's)";

// The head, and the day in view against it and the bottom bar.
const look = (page, i) => page.evaluate((i) => {
  const box = (n) => { if (!n || !n.getClientRects().length) return null; const r = n.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, h: r.height }; };
  const bar = document.querySelector("#vDays > .bar");
  const pg = document.querySelectorAll("#rail .pg")[i];
  // The bottom bar's edge; held sideways and on a computer the bar stands beside the view, not over its foot.
  const nav = document.getElementById("nav").getBoundingClientRect();
  const view = document.getElementById("vDays").getBoundingClientRect();
  const floor = nav.left < view.right && nav.right > view.left ? Math.min(nav.top, view.bottom) : view.bottom;
  const roof = bar.getBoundingClientRect().bottom;
  const rows = [...pg.querySelectorAll(".d-later :is(.r, .r-ml)")].map(box);
  const whole = (r) => !!r && r.t >= roof - 0.5 && r.b <= floor + 0.5;
  // A line is cut when the head's edge runs through it.
  const cut = [...pg.querySelectorAll(".d-part-h")].filter((h) => { const r = box(h); return r && r.t < roof - 0.5 && r.b > roof + 0.5; }).map((h) => h.textContent);
  const next = box(pg.querySelector(".r.is-next"));
  return {
    bar: bar.getBoundingClientRect().height,
    plate: !!bar.querySelector(".plate, .d-plate, .bar-stamp"),
    day: bar.querySelector(".dh-d").textContent, name: bar.querySelector(".dh-t").textContent,
    nameCut: bar.querySelector(".dh-t").scrollWidth > bar.querySelector(".dh-t").clientWidth + 0.5,
    prev: [...bar.querySelectorAll(".rh-prev")].filter(box).map((k) => k.textContent + "|" + k.getAttribute("aria-label")).join(),
    next: [...bar.querySelectorAll(".rh-next")].filter(box).map((k) => k.textContent + "|" + k.getAttribute("aria-label")).join(),
    first: whole(rows[0]), second: !!rows[1] && rows[1].t < floor, cut, nextWhole: next ? whole(next) : null, scroll: document.getElementById("vDays").scrollTop,
  };
}, i);

// Which day's card is under a point at the screen's edge, 1 to 7, or 0 for none.
const edges = (page) => page.evaluate(() => {
  const v = document.getElementById("vDays").getBoundingClientRect();
  const y = Math.round((document.querySelector("#vDays > .bar").getBoundingClientRect().bottom + document.getElementById("nav").getBoundingClientRect().top) / 2);
  const at = (x) => { const c = document.elementFromPoint(x, y)?.closest("#rail .pg > .d-card"); return c ? [...document.querySelectorAll("#rail .pg")].indexOf(c.parentElement) + 1 : 0; };
  return [at(v.left + 4), at(v.right - 4)];
});

const goTo = async (page, i) => {
  await page.click("#pager .sq:nth-child(" + (i + 1) + ")");
  await railOn(page, i + 1);
};
// The day in view wears the ring, and only it.
const ringOn = (page, i) => until(() => page.evaluate((i) => {
  const on = [...document.querySelectorAll("#pager .sq")].map((q) => getComputedStyle(q, "::before").opacity === "1" && q.classList.contains("is-cur"));
  return on.indexOf(true) === i && on.lastIndexOf(true) === i;
}, i), "the ring is on day " + (i + 1));

const cases = [];

for (const [label, when] of [["before the trip", BEFORE], ["on the trip's third day", "2026-12-28T09:10:00"]]) {
  cases.push({
    name: "every day " + label + ": the first stop whole under two lines of head, the second in sight, the day between its two neighbours' keys and edges",
    viewport: PHONE,
    async run({ page }) {
      await ready(page, when, PHONE, { names: NAMES });
      const start = when === BEFORE ? 0 : 2;
      await railOn(page, start + 1);
      const trouble = [];
      for (let k = 0; k < 7; k++) {
        const i = (start + k) % 7;
        if (k) await goTo(page, i);
        await page.evaluate(() => { document.getElementById("vDays").scrollTop = 0; });
        await ringOn(page, i);
        const g = await look(page, i);
        const say = (w) => trouble.push(SHORT[i] + ": " + w);
        if (Math.abs(g.bar - 97) > 1) say("the head is " + g.bar + " px");
        if (g.plate) say("the name or the Placemat key is in the head");
        if (!g.first) say("the first stop is not whole");
        if (!g.second) say("the second stop is out of sight");
        const date = ["Sat Dec 26", "Sun Dec 27", "Mon Dec 28", "Tue Dec 29", "Wed Dec 30", "Thu Dec 31", "Fri Jan 1"][i];
        const want = when === BEFORE ? date + ", in " + (3 + i) + " days" : (i === 2 ? "Today · " : "") + date;
        if (g.day !== want) say("the date reads " + g.day);
        if (g.name !== NAMES[i] || g.nameCut) say("the name reads " + g.name + (g.nameCut ? ", cut" : ""));
        if (g.prev !== (i ? "‹" + SHORT[i - 1].slice(0, 3) + "|Day before, " + SHORT[i - 1] : "")) say("the key at the left reads " + g.prev);
        if (g.next !== (i < 6 ? SHORT[i + 1].slice(0, 3) + "›|Next day, " + SHORT[i + 1] : "")) say("the key at the right reads " + g.next);
        const e = await edges(page);
        if (e[0] !== i || e[1] !== (i < 6 ? i + 2 : 0)) say("the edges show days " + e);
        for (const b of await touchBoxes(page, "#vDays .rh-k:not([hidden])")) if (b.h < 44 || b.w < 44) say("a day key is " + b.w + " x " + b.h + " to touch");
      }
      assert.deepEqual(trouble, []);
    },
  });
}

for (const size of [PHONE, { width: 320, height: 568 }, { width: 375, height: 667 }]) {
  cases.push({
    name: "opened at 09:10 on each of the seven days at " + size.width + ": the next stop whole, and no part heading cut by the head",
    viewport: size,
    timeout: 180000,
    async run({ page, context }) {
      const trouble = [];
      for (let i = 0; i < 7; i++) {
        const p = i ? await context.newPage() : page;
        await ready(p, D[i] + "T09:10:00", size, { names: NAMES });
        await railOn(p, i + 1);
        const g = await look(p, i);
        if (g.cut.length) trouble.push(SHORT[i] + ": the head cuts " + g.cut);
        if (g.nextWhole !== true) trouble.push(SHORT[i] + ": the next stop is not whole in sight: " + g.nextWhole);
        if (i) await p.close();
      }
      assert.deepEqual(trouble, []);
    },
  });
}

// What arrives after the page is placed (the release run of 2026-12-23): the strip at the top pushes the day down
// with the head, and the browser's own scroll anchoring (WebKit's, since Safari 27) must not slide Next up under it.
cases.push({
  name: "the strip at the top coming and going after today's page is placed: the page is not scrolled, and the next stop is whole",
  viewport: { width: 320, height: 568 },
  async run({ page }) {
    const backend = await ready(page, D[0] + "T09:10:00", { width: 320, height: 568 }, { names: NAMES });
    await railOn(page, 1);
    const strip = async (on) => {
      backend.failWith = on ? "network" : null;
      await page.evaluate(() => globalThis.__matTest.store.checkRev().catch(() => {}));
      await until(() => page.evaluate((on) => document.getElementById("phone").classList.contains("net-on") === on, on), "the strip is " + (on ? "up" : "gone"));
      await page.waitForTimeout(250); // the browser's own anchoring comes with a later frame, in real time
      const g = await look(page, 0);
      return { scroll: Math.round(g.scroll), whole: g.nextWhole, cut: g.cut };
    };
    await until(() => page.evaluate(() => document.getElementById("rdy").dataset.kind === "ready"), "the pictures are saved");
    const first = await strip(false);
    assert.ok(first.scroll > 0, "the page is scrolled to Next");
    assert.deepEqual({ whole: first.whole, cut: first.cut }, { whole: true, cut: [] });
    assert.deepEqual([await strip(true), await strip(false), await strip(true)], [first, first, first]);
  },
});

// The app's own faces arrive after the page is placed (font-display: swap): long lines wrap otherwise in the
// stand-in face, so every row above Next changes height. The files are held back until the page stands.
const LONG = "Two lines of what to know about this one, long enough to wrap on a phone, and then a little more of it, as a real plan has: where to queue, what to carry and when the doors shut.";
const SLOW = [["09:10", "09:10:00", 0], ["13:00", "13:00:00", 0], ["17:00", "17:00:00", 0], ["23:50 (the first night, its slip)", "23:50:00", 0], ["23:50 (the second night, no slip)", "23:50:00", 1], ["00:20 (the way back to the hotel)", "00:20:00", 1]];
async function slowFonts(page, when, i, size) {
  let go;
  const gate = new Promise((ok) => (go = ok));
  let held = 0;
  await page.route(/\/fonts\/[^?]+\.woff2/, async (route) => { held += 1; await gate; await route.continue(); });
  await page.setViewportSize(size);
  const nowMs = ct(D[i] + "T" + when);
  const backend = await trip(nowMs, { names: NAMES });
  const rows = backend.fake.tables.Stops;
  for (const d of [D[0], D[1]]) {
    const one = rows.find((r) => r.date === d);
    for (const r of rows.filter((r) => r.date === d)) r.deleted_at = "2026-12-01T00:00:00.000Z";
    ["09:30", "11:00", "12:30", "14:30", "16:00", "18:00"].forEach((time, k) => rows.push({ ...one, id: "slow" + d.slice(5).replace("-", "") + "000" + k, deleted_at: "", time, title: "Made up place number " + (k + 1) + " by the river", detail: LONG, gettingThere: "Four stops on a made up line. " + LONG }));
  }
  const opening = open(page, { backend, nowMs, tab: "days", own: "Mika", money: false, storage: { "chi.where": "off" } });
  opening.catch(() => {}); // it is awaited below; the page is looked at first
  const standing = () => page.evaluate(() => { const v = document.getElementById("vDays"); return v && globalThis.__matTest && globalThis.__matTest.started === true && document.querySelectorAll("#rail .r[data-id]").length > 10 ? v.scrollTop : null; }).catch(() => null);
  await until(async () => (await standing()) !== null, when + ": the days draw in the stand-in face", 15000);
  await page.waitForTimeout(300); // the opening's own scroll has been told of
  assert.ok(held > 0, "the faces are held back");
  assert.equal(await page.evaluate(() => document.fonts.status), "loading");
  return {
    land: async () => {
      go();
      await opening;
      await until(() => page.evaluate(() => document.fonts.status === "loaded"), "the faces land");
      await page.waitForTimeout(250);
    },
  };
}
const under = (page) => page.evaluate(() => {
  const roof = document.querySelector("#vDays > .bar").getBoundingClientRect().bottom, floor = document.getElementById("nav").getBoundingClientRect().top;
  const box = (n) => { if (!n || !n.getClientRects().length) return null; const r = n.getBoundingClientRect(); return { top: r.top - roof, foot: floor - r.bottom, tall: r.height, room: floor - roof }; };
  const pg = document.querySelector("#rail .pg:has(.is-next)") || document.querySelectorAll("#rail .pg")[0];
  return { scroll: Math.round(document.getElementById("vDays").scrollTop), next: box(document.querySelector("#rail .r.is-next")), stay: box(pg.querySelector(".tk-stay")), slip: box(document.querySelector(".door-slip:not([hidden])")) };
});
for (const size of [{ width: 320, height: 568 }, PHONE]) {
  for (const [label, when, i] of SLOW) {
    cases.push({
      name: "the faces landing late at " + size.width + ", long lines, at " + label + ": today's page is placed again, on Next, the stay or the slip",
      viewport: size,
      timeout: 60000,
      async run({ page }) {
        await (await slowFonts(page, when, i, size)).land();
        const g = await under(page);
        const seen = JSON.stringify(g);
        if (/slip\)|hotel/.test(label) && !/no slip/.test(label)) assert.ok(g.scroll === 0 && g.slip && g.slip.top >= -0.5, "the slip is at the top " + seen);
        else if (when === "23:50:00") assert.ok(!g.slip && g.stay && g.stay.top >= -0.5 && g.stay.foot >= -0.5, "tonight's stay is whole " + seen);
        else assert.ok(g.next && g.next.top >= -0.5 && g.next.top <= g.next.room / 2 + 60 && (g.next.foot >= -0.5 || g.next.tall > g.next.room - 60), "Next is under the head, as much of it as fits " + seen);
      },
    });
  }
}
cases.push({
  name: "the faces landing late under someone who has scrolled: the page is left where they put it",
  viewport: { width: 320, height: 568 },
  async run({ page }) {
    const slow = await slowFonts(page, "13:00:00", 0, { width: 320, height: 568 });
    const to = await page.evaluate(() => {
      const v = document.getElementById("vDays");
      v.dispatchEvent(new Event("touchstart", { bubbles: true }));
      v.scrollTop -= 300;
      v.dispatchEvent(new Event("touchend", { bubbles: true }));
      return Math.round(v.scrollTop);
    });
    assert.ok(to > 0);
    await slow.land();
    assert.equal((await under(page)).scroll, to);
  },
});

cases.push({
  name: "with no name typed for any day the head is the date alone, on the same two lines' height, the date on the keys' line",
  viewport: PHONE,
  async run({ page }) {
    await ready(page, "2026-12-28T09:10:00", PHONE);
    await railOn(page, 3);
    const g = await look(page, 2);
    assert.equal(g.day, "Today · Mon Dec 28");
    assert.equal(g.name, "");
    assert.ok(Math.abs(g.bar - 97) <= 1, g.bar + " px");
    const mids = await page.evaluate(() => [".rh-prev > span", ".dh-d", ".rh-next > span"].map((s) => { const r = document.querySelector("#vDays " + s).getBoundingClientRect(); return (r.top + r.bottom) / 2; }));
    assert.ok(Math.max(...mids) - Math.min(...mids) <= 1.5, "one line: " + mids);
  },
});

cases.push({
  name: "a day's name too long for its room is cut on its one line, and the keys either side do not move",
  viewport: PHONE,
  async run({ page }) {
    await ready(page, "2026-12-28T09:10:00", PHONE, { names: ["", "", "A garden, a tower, two museums and a show"] });
    await railOn(page, 3);
    const g = await page.evaluate(() => {
      const r = (s) => document.querySelector("#vDays " + s).getBoundingClientRect();
      const n = document.querySelector("#vDays .dh-t");
      return { cut: n.scrollWidth > n.clientWidth, over: getComputedStyle(n).textOverflow, h: r(".dh-t").height, bar: r(".bar").height, clear: r(".dh-t").left >= r(".rh-prev > span").right && r(".dh-t").right <= r(".rh-next > span").left };
    });
    assert.deepEqual({ ...g, h: g.h < 30, bar: Math.abs(g.bar - 97) <= 1 }, { cut: true, over: "ellipsis", h: true, bar: true, clear: true }, JSON.stringify(g));
  },
});

cases.push({
  name: "the day's name keeps the whole of its g, y, f and p, drawn, on every day and at 320, with clear paper over the coloured rule",
  viewport: PHONE,
  sharp: 3, // at one pixel to a point the head's box rounds up past the tails, and the cut an iPhone shows is not drawn
  timeout: 60000, // seven days at two sizes, 28 pictures at 3x: 10 to 30 s on a GitHub Mac (step 13 of 14 at 30 s, 2026-12-23)
  async run({ page }) {
    await ready(page, "2026-12-28T09:10:00", PHONE, { names: NAMES });
    for (const size of [PHONE, { width: 320, height: 568 }]) {
      await page.setViewportSize(size);
      for (let i = 0; i < 7; i++) {
        await goTo(page, i);
        await until(async () => (await page.locator("#vDays .dh-t").textContent()) === NAMES[i], "the head says " + NAMES[i]);
        await ended(page, "#vDays", "Days");
        // The picture ends at the head's line, where the coloured rule begins.
        const g = await lettersWhole(page, "#vDays .dh-t", { upTo: ".bar-3", floor: "#vDays .bar-3" });
        assert.deepEqual({ same: g.same, ink: g.ink }, { same: true, ink: true }, NAMES[i] + " at " + size.width);
        assert.ok(g.below >= 2, NAMES[i] + ": " + g.below + " px of paper under the tails");
      }
    }
  },
});

// Every change of the page under a glide: cards drawn again and the head's height.
// (After the ticket's pictures are on the phone: its mark says so once, whenever they arrive.)
const watch = async (page) => {
  await until(() => page.evaluate((id) => /on this phone/.test((document.querySelector('.r[data-id="' + id + '"] .tk-mark') || {}).textContent || ""), sid(D[2], 4)), "the ticket's mark says it is on this phone");
  await page.evaluate(() => {
  const w = (globalThis.__watch = { drawn: 0, what: [], heights: new Set(), on: true });
  const bar = document.querySelector("#vDays > .bar");
  const o = new MutationObserver((l) => { const cards = l.filter((m) => m.target.closest && m.target.closest("#rail .d-card"));
    w.drawn += cards.length;
    for (const m of cards) w.what.push(m.target.className + ": " + m.target.textContent.slice(0, 40)); });
  o.observe(document.getElementById("rail"), { childList: true, subtree: true });
  const tick = () => { w.heights.add(Math.round(bar.getBoundingClientRect().height)); if (w.on) requestAnimationFrame(tick); };
  tick();
  });
};
const watched = (page) => page.evaluate(() => { const w = globalThis.__watch; w.on = false; return { drawn: w.drawn, what: w.what, heights: [...w.heights] }; });
const landed = (page) => page.evaluate(() => {
  const rail = document.getElementById("rail");
  const pages = [...rail.querySelectorAll(".pg")];
  const i = [...document.querySelectorAll("#pager .sq")].findIndex((q) => q.classList.contains("is-cur"));
  const v = document.getElementById("vDays").getBoundingClientRect();
  const c = pages[i].querySelector(".d-card").getBoundingClientRect();
  return { i, off: Math.round((rail.scrollLeft - i * (pages[1].offsetLeft - pages[0].offsetLeft)) * 10) / 10, centre: Math.round(((c.left + c.right) / 2 - (v.left + v.right) / 2) * 10) / 10 };
});

cases.push({
  name: "the day keys: a tap moves one day, two quick taps two; a tap while a date's glide runs, and a date far away, land exactly; the head never changes height, no card is drawn again, and the page keeps its place",
  viewport: PHONE,
  async run({ page }) {
    await ready(page, BEFORE, PHONE, { names: NAMES });
    await railOn(page, 1);
    await page.clock.resume(); // a paused page's clock holds its frames back: the glide would not be sampled, nor tapped during
    await watch(page);
    await page.click("#vDays .rh-next");
    await railOn(page, 2);
    await ringOn(page, 1);
    await page.evaluate(() => { const k = document.querySelector("#vDays .rh-next"); k.click(); k.click(); });
    await railOn(page, 4);
    await ringOn(page, 3);
    // During a glide to the last day the key goes on from the day the glide is going to: one back from it.
    await page.evaluate(() => { document.querySelector("#pager .sq:nth-child(7)").click(); requestAnimationFrame(() => document.querySelector("#vDays .rh-prev").click()); });
    await railOn(page, 6);
    await ringOn(page, 5);
    await page.click("#pager .sq:nth-child(1)");
    await railOn(page, 1);
    await ringOn(page, 0);
    const l = await landed(page);
    assert.deepEqual({ i: l.i, off: Math.abs(l.off) <= 1, centre: Math.abs(l.centre) <= 1 }, { i: 0, off: true, centre: true }, JSON.stringify(l));
    const w = await watched(page);
    assert.equal(w.drawn, 0, "drawn again under a glide: " + w.what);
    assert.equal(w.heights.length, 1, "the head's heights: " + w.heights);
    // The reader's place is kept from day to day, by a finger on a side key and on a date of the week.
    const place = () => page.evaluate(() => document.getElementById("vDays").scrollTop);
    await page.evaluate(() => { document.getElementById("vDays").scrollTop = 120; });
    for (const [sel, i] of [["#vDays .rh-next", 2], ["#pager .sq:nth-child(4)", 4], ["#vDays .rh-prev", 3], ["#pager .sq:nth-child(1)", 1]]) {
      await touch(page, sel);
      await railOn(page, i);
      await ringOn(page, i - 1);
      await page.waitForTimeout(400); // a glide of the view's own would have begun and ended
      assert.ok(Math.abs((await place()) - 120) <= 1, "the page keeps its place on day " + i + ": " + (await place()));
    }
    // So does a key that only gets the focus (Tab, VoiceOver): it is on screen already, and nothing scrolls to show it.
    const kept = await page.evaluate(() => { const v = document.getElementById("vDays"); return [...v.querySelectorAll(":scope > .bar button")].filter((b) => b.getClientRects().length).map((b) => { v.scrollTop = 120; b.focus(); b.scrollIntoView({ block: "nearest" }); return [b.textContent, v.scrollTop]; }).filter((x) => Math.abs(x[1] - 120) > 1); });
    assert.deepEqual(kept, []);
  },
});

cases.push({
  name: "onto today: a side key and a date keep the reader's place, as between any two days",
  viewport: PHONE,
  async run({ page }) {
    await ready(page, "2026-12-28T09:10:00", PHONE, { names: NAMES });
    await page.clock.resume();
    for (const [from, sel] of [[4, "#vDays .rh-prev"], [1, "#pager .sq:nth-child(3)"]]) {
      await touch(page, "#pager .sq:nth-child(" + from + ")");
      await railOn(page, from);
      await ringOn(page, from - 1);
      await page.evaluate(() => { document.getElementById("vDays").scrollTop = 120; });
      await page.waitForTimeout(100);
      await touch(page, sel);
      await railOn(page, 3);
      await ringOn(page, 2);
      await page.waitForTimeout(400);
      const top = await page.evaluate(() => document.getElementById("vDays").scrollTop);
      assert.ok(Math.abs(top - 120) <= 1, "from day " + from + " onto today: " + top);
    }
  },
});

cases.push({
  name: "two fast swipes: the week, the running head and its keys follow, the rail lands exactly on a day, nothing is drawn again",
  viewport: PHONE,
  skip: { webkit: NO_TOUCH_SWIPE },
  async run({ page }) {
    await ready(page, BEFORE, PHONE, { names: NAMES });
    await railOn(page, 1);
    await page.clock.resume(); // a paused page's clock holds its frames back: the glide would not be sampled, nor tapped during
    await watch(page);
    const touch = await page.context().newCDPSession(page);
    const swipe = () => touch.send("Input.synthesizeScrollGesture", { x: 330, y: 400, xDistance: -240, yDistance: 0, speed: 1600, gestureSourceType: "touch", preventFling: true });
    await swipe();
    await swipe();
    await until(() => page.evaluate(() => { const r = document.getElementById("rail"); return r.dataset.rest !== undefined && +r.dataset.rest >= 1; }), "the rail rests past the first day");
    const i = await page.evaluate(() => +document.getElementById("rail").dataset.rest);
    await railOn(page, i + 1);
    await ringOn(page, i);
    const l = await landed(page);
    assert.deepEqual({ i: l.i, off: Math.abs(l.off) <= 1, centre: Math.abs(l.centre) <= 1 }, { i, off: true, centre: true }, JSON.stringify(l));
    const g = await look(page, i);
    assert.equal(g.name, NAMES[i]);
    assert.deepEqual(await edges(page), [i, i < 6 ? i + 2 : 0]);
    const w = await watched(page);
    assert.deepEqual([w.drawn, w.heights.length], [0, 1], JSON.stringify(w));
  },
});

cases.push({
  name: "a tap on a neighbour's edge goes to that day and opens nothing, on either side",
  viewport: PHONE,
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00", PHONE, { names: NAMES });
    await railOn(page, 3);
    for (const [right, day] of [[true, 4], [false, 3], [false, 2]]) {
      const spot = await page.evaluate((right) => {
        const v = document.getElementById("vDays").getBoundingClientRect();
        const roof = document.querySelector("#vDays > .bar").getBoundingClientRect().bottom;
        // Over one of its stops where there is one, the spot a stray thumb would open.
        const x = right ? v.right - 4 : v.left + 4;
        let y = roof + 60;
        for (let t = roof + 10; t < innerHeight - 100; t += 6) { const n = document.elementFromPoint(x, t); if (n && n.closest(".r")) { y = t; break; } }
        return { x, y };
      }, right);
      await page.touchscreen.tap(spot.x, spot.y);
      await railOn(page, day);
      assert.equal(await page.evaluate(() => !!document.querySelector("#stopPage:not([hidden]), .sheet.is-open")), false, "nothing opened on the way to day " + day);
    }
  },
});

cases.push({
  name: "the day's foot, every day: Wendy's on the card's centre line and the screen's, the Placemat key under it on the same line, 44 px to touch, lit while today's stamp is open, never under the back-to-top circle",
  viewport: PHONE,
  async run({ page }) {
    await ready(page, "2026-12-28T09:10:00", PHONE, { names: NAMES });
    await railOn(page, 3);
    const trouble = [];
    for (let i = 0; i < 7; i++) {
      await goTo(page, i);
      await page.evaluate(() => { document.getElementById("vDays").scrollTop = 1e6; });
      await page.waitForTimeout(150);
      const g = await page.evaluate((i) => {
        const pg = document.querySelectorAll("#rail .pg")[i];
        const v = document.getElementById("vDays").getBoundingClientRect();
        const word = (n) => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); };
        const mid = (r) => (r.left + r.right) / 2;
        const plate = pg.querySelector(".d-plate");
        const key = pg.querySelector(".bar-stamp");
        const c = (v.left + v.right) / 2;
        const up = document.querySelector(".to-top");
        const u = up && !up.hidden && up.getClientRects().length ? up.getBoundingClientRect() : null;
        const meet = (a, b) => !!b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const nav = document.getElementById("nav").getBoundingClientRect().top;
        return { plate: mid(word(plate)) - c, key: mid(key.getBoundingClientRect()) - c, words: plate.textContent, id: key.id, lit: key.classList.contains("is-lit"), aria: key.getAttribute("aria-label"),
          gap: key.getBoundingClientRect().top - word(plate).bottom, seen: key.getBoundingClientRect().bottom <= nav, under: meet(key.getBoundingClientRect(), u) || meet(word(plate), u) };
      }, i);
      const say = (w) => trouble.push(SHORT[i] + ": " + w + " " + JSON.stringify(g));
      if (Math.abs(g.plate) > 1 || Math.abs(g.key) > 1) say("off the centre line");
      if (g.words !== "Wendy’s" || g.id !== "stampBtn" || !g.lit || !/Today’s stamp is open$/.test(g.aria)) say("the words, the lamp or the way in");
      if (g.gap < 4 || g.gap > 24) say("the name and the key are not together");
      if (!g.seen) say("the key is under the bottom bar at the day's end");
      if (g.under) say("the back-to-top circle covers it");
      // A short day's foot goes up under the head at the view's very end: to touch it is brought to the middle.
      await page.evaluate(() => document.getElementById("stampBtn").scrollIntoView({ block: "center" }));
      const [t] = await touchBoxes(page, "#stampBtn");
      if (!t || t.h < 44 || t.w < 44) say("to touch " + JSON.stringify(t));
    }
    assert.deepEqual(trouble, []);
    await page.click("#stampBtn");
    await atRest(page, "#book", { message: "the placemat opens" });
    await page.keyboard.press("Escape");
    await atRest(page, "#book", { open: false });
    assert.equal(await page.evaluate(() => document.activeElement.id), "stampBtn", "focus comes back to the key");
  },
});

cases.push({
  name: "Tonight says the hotel and what its card holds: no count of nights and no Reference only; the facts follow it, once",
  viewport: PHONE,
  async run({ page }) {
    await ready(page, "2026-12-28T09:10:00", PHONE, { names: NAMES });
    assert.equal(await text(page, "#rail .pg:nth-child(3) .tk-stay-w"), "The Test Inn. Address, map and compass.");
    assert.doesNotMatch(await page.evaluate(() => document.getElementById("rail").textContent), /Night \d|Reference only|\d stops\b/);
    const g = await page.evaluate(() => {
      const pg = document.querySelectorAll("#rail .pg")[2];
      return [".d-later", ".d-tonight", ".d-facts", ".d-plate"].map((s) => pg.querySelector(s).getBoundingClientRect().top);
    });
    assert.deepEqual(g, [...g].sort((a, b) => a - b), "in order down the page: " + g);
  },
});

for (const size of [{ width: 320, height: 568 }, { width: 844, height: 390 }, { width: 1440, height: 900 }]) {
  cases.push({
    name: "at " + size.width + " x " + size.height + ": the running head whole, the keys 44 px, the first stop in sight, no sideways scroll",
    viewport: size,
    mobile: size.width < 1000,
    async run({ page }) {
      await ready(page, BEFORE, size, { names: NAMES });
      await railOn(page, 1);
      await goTo(page, 1);
      await ended(page, "#vDays", "Days");
      const g = await look(page, 1);
      assert.equal(g.name, NAMES[1]);
      assert.equal(g.nameCut, false, "the longest name fits");
      assert.equal(g.first, true, "the first stop is whole in sight " + JSON.stringify(g));
      assert.ok((await touchBoxes(page, "#vDays .rh-k:not([hidden])")).every((b) => b.h >= 44 && b.w >= 44));
      assert.equal(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth && document.getElementById("vDays").scrollWidth <= document.getElementById("vDays").clientWidth), true);
    },
  });
}

cases.push({
  name: "the drawn-small keys are 44 px to touch: the next stop's, a stop's page and its Close, and the sheets' Done and Close",
  viewport: PHONE,
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00", PHONE, { names: NAMES });
    await railOn(page, 3);
    const small = async (sel) => {
      // Each brought to the middle first: a key under the bottom bar is no fault of its size.
      const all = [];
      const n = await page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e, i) => { e.dataset.tapT = i; return i; }).length, sel);
      assert.ok(n > 0, "nothing at " + sel);
      for (let i = 0; i < n; i++) {
        const one = ":is(" + sel + ')[data-tap-t="' + i + '"]';
        await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: "center" }), one);
        all.push(...(await touchBoxes(page, one)));
      }
      return all.filter((b) => b.h < 44 || b.w < 44);
    };
    assert.deepEqual(await small("#rail .r.is-next .r-k"), []);
    // Its frame is one ink all round, the last row on its sheet or not.
    const frames = await page.evaluate(() => { const n = document.querySelector("#rail .r.is-next"), next = n.nextElementSibling, ink = () => { const c = getComputedStyle(n); return new Set(["Top", "Right", "Bottom", "Left"].map((s) => c["border" + s + "Width"] + " " + c["border" + s + "Color"])).size; };
      const out = [ink()]; const rest = []; while (n.nextSibling) { rest.push(n.nextSibling); n.nextSibling.remove(); } out.push(n.matches(":last-child"), ink()); n.after(...rest); return out; });
    assert.deepEqual(frames, [1, true, 1]);
    await page.click("#rail .r.is-next .r-k-open");
    await until(() => page.evaluate(() => !!document.querySelector("#stopPage:not([hidden]) .sp-name")), "the stop's page opens");
    await ended(page, "#stopPage", "the stop's page");
    assert.deepEqual(await small("#stopPage button, #stopPage a.r-k"), []);
    await page.keyboard.press("Escape");
    await until(() => page.evaluate(() => !document.querySelector("#stopPage:not([hidden]) .sp-name")), "the stop's page closes");
    for (const [open, sheet, done] of [["#allDaysKey", "#allDays", "#allDaysDone"], ["#youBtn", "#you", "#youDone"]]) {
      await page.click(open);
      await atRest(page, sheet, { message: sheet + " opens" });
      assert.deepEqual(await small(done), []);
      await page.click(done);
      await atRest(page, sheet, { open: false });
    }
  },
});

module.exports = cases;
