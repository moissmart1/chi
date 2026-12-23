// The meals (version 13, the newspaper): each meal is a row among the day's stops, in time order
// (breakfast before the first stop from 08:30, lunch from 12:30, dinner from 18:30), the meals gone by
// faded on today; a tap opens the meal's slip (two picks, Map). A meal with nothing to show has no row. A made-up trip over the plan
// fixture: a normal day (Dec 12), a ryokan night (Dec 14), a travel day
// (Dec 15). Every place is made up. The phone opens on Mika's own link
// (the shared key's load has no meals).

const assert = require("node:assert/strict");
const { WITH_PLAN, PLAN, open, until, advance, atRest } = require("./helpers.cjs");

const D = (n) => "2037-12-" + n;
const at = (d, hm) => Date.parse(`${d}T${hm}:00-06:00`);
const LONG = "Kissaten Hinode no Atsugiri Toast Honten"; // 40 letters
const M = (date, meal, rank, name, name_jp, more = {}) => ({ date, meal, rank: String(rank), status: "", time: "", name, name_jp, order: "", walk: "", note: "", score: "", maps_q: "", img: "", credit: "", why: "", ...more });
const S = (date, meal, status, time, name = "") => ({ date, meal, rank: "", status, time, name, name_jp: "", order: "", walk: "", note: "", score: "", maps_q: "", img: "", credit: "" });
const MEALS = [
  M(D(12), "breakfast", 1, "Kissa Hinode", "喫茶 ひので", { walk: "3 min from the hotel" }),
  M(D(12), "breakfast", 2, "Onigiri Tsubame", "おにぎり つばめ", { walk: "5 min from the hotel" }),
  M(D(12), "lunch", 1, "Kiri Soba", "霧そば", { order: "Ten-zaru: cold soba with tempura", walk: "4 min from Kumo Stn", note: "Cash only · about ¥1,400", score: "Tabelog 3.6", maps_q: "霧そば 雲駅", why: "Locals queue here at noon" }),
  M(D(12), "lunch", 2, "Tonkatsu Maru", "とんかつ まる", { order: "Rosu katsu set", walk: "6 min from Kumo Stn", score: "Tabelog 3.5" }),
  M(D(12), "dinner", 1, "Yakitori Sumika", "焼鳥 すみか", { walk: "5 min from Kumo Stn" }),
  M(D(12), "dinner", 2, "Ramen Kogane", "らーめん こがね", { walk: "7 min from Kumo Stn" }),
  M(D(13), "lunch", 1, LONG, "", { walk: "2 min" }),
  M(D(14), "breakfast", 1, "Kissa Hinode", "喫茶 ひので", { walk: "3 min from the hotel" }),
  M(D(14), "lunch", 1, "Yamabiko Shokudo", "山びこ食堂", { walk: "6 min from the park gate" }),
  M(D(14), "lunch", 2, "Soba Tsukikage", "そば 月影", { walk: "8 min from the park gate" }),
  S(D(14), "dinner", "included", "18:30", "At the ryokan"),
  S(D(15), "breakfast", "included", "07:30", "At the ryokan"),
  S(D(15), "lunch", "flight", "", "In the air"),
  S(D(15), "dinner", "planned", "19:00", "Crab at the market"),
];
const STOPS = [
  { id: "mkstop1201", date: D(12), time: "09:30", title: "Meiji Shrine" },
  { id: "mkstop1202", date: D(12), time: "11:00", title: "Backstreets" },
  { id: "mkstop1204", date: D(12), time: "16:30", title: "Buy gloves", detail: "Sports floor" },
  { id: "mkstop1401", date: D(14), time: "10:20", title: "Train to the hot springs", fixed: true },
  { id: "mkstop1501", date: D(15), time: "09:10", title: "Bus down to the station" },
];
const seed = (over = {}) => ({ ...WITH_PLAN, stops: [...PLAN.stops, ...STOPS].map((x) => ({ ...x })), meals: MEALS, ...over });

async function ready(page, nowMs, opts = {}) {
  const backend = await open(page, { seed: opts.seed || seed(), tab: "days", nowMs, own: "Mika", storage: { "chi.where": "off" }, ...opts });
  await until(() => page.evaluate(() => globalThis.__matTest && globalThis.__matTest.store.state.status === "ready" && document.querySelectorAll("#rail .pg .tk").length === 11), "the tickets draw");
  return backend;
}
const pg = (d) => '#rail .pg[data-date="' + d + '"]';
const box = (d, meal) => pg(d) + ' .r-ml[data-meal="' + meal + '"]';
// The words as written: a look may print a label in capitals (look C1's kickers, text-transform), which innerText
// would report; the read sets the case aside for its moment and puts it back.
const boxes = (page, d) => page.evaluate((s) => {
  const all = [...document.querySelectorAll(s + " .r-ml, " + s + " .r-ml *")];
  const was = all.map((n) => n.style.textTransform);
  all.forEach((n) => n.style.setProperty("text-transform", "none", "important"));
  // The picks count (.r-ml-k, at the leader's end in the look) is read apart from the row's words.
  const ks = [...document.querySelectorAll(s + " .r-ml-k")];
  const kWas = ks.map((k) => k.style.display);
  ks.forEach((k) => k.style.setProperty("display", "none", "important"));
  const out = [...document.querySelectorAll(s + " .r-ml")].map((n) => ({
    meal: n.dataset.meal, tag: n.tagName, cls: n.className, text: n.innerText.replace(/\s+/g, " ").replace(" ›", "").trim(), label: n.getAttribute("aria-label") || "",
    count: n.querySelector(".r-ml-k") ? n.querySelector(".r-ml-k").textContent : "",
    countFirst: !!n.querySelector(".r-ml-n > .r-ml-k:first-child") && n.querySelector(".r-ml-k").getAttribute("aria-hidden") === "true",
  }));
  ks.forEach((k, i) => (kWas[i] ? k.style.setProperty("display", kWas[i]) : k.style.removeProperty("display")));
  all.forEach((n, i) => (was[i] ? n.style.setProperty("text-transform", was[i]) : n.style.removeProperty("text-transform")));
  return out;
}, pg(d));
// The day's rows in order: a meal's name, or a stop's time.
const order = (page, d) => page.evaluate((s) => [...document.querySelectorAll(s + " .tk .rows > .r-ml, " + s + " .tk .rows > .r[data-id]")].map((n) => n.dataset.meal || n.querySelector(".r-t").textContent), pg(d));
const slipUp = (page) => atRest(page, "#meal");
const focused = (page) => page.evaluate(() => { const a = document.activeElement; return a ? (a.id || a.className) + "|" + (a.dataset.meal || "") : ""; });
const stopPage = (page) => page.evaluate(() => { const p = document.getElementById("stopPage"); return !!p && !p.hidden; });
const AT = { breakfast: "08:30", lunch: "12:30", dinner: "18:30" };

module.exports = [
  {
    name: "11:40 on a normal day: each meal a row among the stops at its hour, lunch the next meal, breakfast faded",
    async run({ page }) {
      await ready(page, at(D(12), "11:40"));
      const b = await boxes(page, D(12));
      assert.deepEqual(b.map((x) => [x.meal, x.tag]), [["breakfast", "BUTTON"], ["lunch", "BUTTON"], ["dinner", "BUTTON"]]);
      assert.deepEqual(b.map((x) => x.text), [
        "Breakfast Kissa Hinode 3 min.",
        "Lunch Kiri Soba Ten-zaru: cold soba with tempura. 4 min.",
        "Dinner Yakitori Sumika 5 min.",
      ]);
      // The count ends the row's leader (first in the name, unread: the button's name says it).
      assert.deepEqual(b.map((x) => [x.count, x.countFirst]), [["2 suggestions", true], ["2 suggestions", true], ["2 suggestions", true]]);
      assert.ok(b[0].cls.includes("is-done"), "breakfast is gone by");
      assert.ok(!b[1].cls.includes("is-done") && !b[2].cls.includes("is-done"));
      assert.equal(b[1].label, "Lunch, next meal: Kiri Soba, 4 min, 2 suggestions");
      // In time order. Lunch and dinner have stops of their own that day ("Lunch in Harajuku", "Dinner"), not
      // booked: their suggestions follow those stops. Breakfast has none: it stands at its hour.
      const rows = await order(page, D(12));
      assert.equal(rows.filter((x) => /^\d\d:\d\d$/.test(x)).length, PLAN.stops.filter((x) => x.date === D(12) && x.time).length + 3, "the stops' rows are all there");
      assert.deepEqual([rows[rows.indexOf("lunch") - 1], rows[rows.indexOf("dinner") - 1]], ["12:30", "19:00"]);
      for (const meal of ["breakfast"]) {
        const i = rows.indexOf(meal);
        const before = rows.slice(0, i).filter((x) => /^\d\d:\d\d$/.test(x));
        const after = rows.slice(i + 1).filter((x) => /^\d\d:\d\d$/.test(x));
        assert.ok(before.every((t) => t < AT[meal]) && (!after.length || after[0] >= AT[meal]), meal + " in its place: " + rows.join(" "));
      }
    },
  },
  {
    name: "a ryokan night: dinner is a row with nothing to open, With the room at 18:30; a tap does nothing",
    async run({ page }) {
      await ready(page, at(D(14), "12:20"));
      const b = await boxes(page, D(14));
      assert.deepEqual(b.map((x) => x.tag), ["BUTTON", "BUTTON", "DIV"]);
      assert.equal(b[2].text, "Dinner With the room 18:30");
      assert.equal(b[0].text, "Breakfast Kissa Hinode 3 min.");
      assert.equal(b[0].count, "Suggestion", "one pick says so");
      const opened = () => page.evaluate(() => [document.querySelector("#meal").classList.contains("is-open"), document.getElementById("phone").className]);
      const before = await opened();
      await page.click(box(D(14), "dinner"));
      await page.waitForTimeout(150); // fixed window: nothing is to happen within it
      assert.deepEqual(await opened(), before);
      assert.equal(await stopPage(page), false);
    },
  },
  {
    name: "a travel day: With the room, In flight, Planned",
    async run({ page }) {
      await ready(page, at(D(15), "08:10"));
      const b = await boxes(page, D(15));
      assert.deepEqual(b.map((x) => x.text), ["Breakfast With the room 07:30", "Lunch In flight", "Dinner Planned 19:00"]);
      assert.deepEqual(b.map((x) => x.tag), ["DIV", "DIV", "DIV"]);
    },
  },
  {
    name: "a tap on lunch opens its slip: two picks, Map is the Maps search; Escape closes and focus is back on the row",
    async run({ page }) {
      await ready(page, at(D(12), "11:40"));
      await page.click(box(D(12), "lunch"));
      await slipUp(page);
      const slip = await page.evaluate(() => ({
        head: document.querySelector("#meal .mls-h").innerText.replace(/\s+/g, " ").trim(),
        picks: [...document.querySelectorAll("#meal .mls-pk")].map((p) => p.innerText.replace(/\s+/g, " ").trim()),
        maps: [...document.querySelectorAll("#meal .mls-pk a.r-map.alt")].map((a) => [a.href, a.target, a.rel]),
        staff: document.querySelectorAll("#meal .mls-staff").length,
        foot: document.querySelector("#meal .mls-f").textContent,
        focus: document.activeElement.id,
      }));
      assert.equal(slip.head, "Lunch Sat Dec 12 · 2 suggestions Close");
      assert.equal(slip.picks.length, 2);
      assert.match(slip.picks[0], /^First pick Tabelog 3\.6 Kiri Soba Why Locals queue here at noon Order Ten-zaru: cold soba with tempura Walk 4 min from Kumo Stn Know Cash only · about ¥1,400 /i);
      assert.match(slip.picks[1], /^Or Tabelog 3\.5 Tonkatsu Maru Order Rosu katsu set Walk 6 min from Kumo Stn /i);
      assert.deepEqual(slip.maps[0], ["https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("霧そば 雲駅"), "_blank", "noopener"]);
      assert.equal(slip.maps[1][0], "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("とんかつ まる"), "no Maps words: the Japanese name");
      assert.equal(slip.staff, 0, "no Show staff key");
      assert.equal(slip.foot, "Suggestions only. Nothing is booked.");
      assert.equal(slip.focus, "mealClose");
      await page.keyboard.press("Escape");
      await atRest(page, "#meal", { open: false });
      assert.equal(await focused(page), "r-ml|lunch");
      // Not a stop: no stop's page opened.
      assert.equal(await stopPage(page), false);
    },
  },
  {
    name: "a trip with no Meals tab: no meal rows anywhere, the day otherwise the same",
    async run({ page, newPhone }) {
      await ready(page, at(D(12), "11:40"), { seed: seed({ meals: [], missingTabs: ["Meals"] }) });
      assert.equal(await page.evaluate(() => "meals" in globalThis.__matTest.store.state ? globalThis.__matTest.store.state.meals.length : -1), 0);
      assert.equal(await page.locator("#rail .r-ml").count(), 0);
      const other = await newPhone();
      await ready(other, at(D(12), "11:40"));
      const bare = (p) => p.evaluate((s) => {
        const t = document.querySelector(s + " .tk").cloneNode(true);
        t.querySelectorAll(".r-ml").forEach((n) => n.remove());
        return t.outerHTML;
      }, pg(D(12)));
      assert.equal(await other.locator(pg(D(12)) + " .r-ml").count(), 3);
      assert.equal(await bare(page), await bare(other));
    },
  },
  {
    name: "a reload with no signal: the meal rows and the slip still read",
    async run({ page }) {
      const backend = await ready(page, at(D(12), "11:40"));
      backend.failWith = "network";
      await page.reload();
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the days paint from saved data");
      await until(() => page.evaluate((s) => document.querySelectorAll(s + " .r-ml").length === 3, pg(D(12))), "the meal rows are drawn");
      await page.click(box(D(12), "dinner"));
      await slipUp(page);
      assert.equal(await page.locator("#meal .mls-pk").count(), 2);
      assert.match(await page.textContent("#meal .mls-pk strong"), /Yakitori Sumika/);
    },
  },
  {
    name: "the clock passes 15:00: lunch fades; a stop's open page stays open and the day does not move",
    async run({ page }) {
      const backend = await ready(page, at(D(12), "14:58"));
      await page.click(pg(D(12)) + ' .r[data-id="mkstop1201"] .r-b');
      await until(() => stopPage(page), "the stop's page opens");
      const place = () => page.evaluate(() => [document.getElementById("vDays").scrollTop, document.getElementById("rail").scrollLeft, document.querySelector("#stopPage .sp-in").dataset.id]);
      const was = await place();
      assert.equal(was[2], "mkstop1201");
      assert.equal(await page.evaluate((s) => document.querySelector(s).classList.contains("is-done"), box(D(12), "lunch")), false);
      await advance(page, backend, 3 * 60 * 1000);
      await until(() => page.evaluate((s) => document.querySelector(s).classList.contains("is-done"), box(D(12), "lunch")), "lunch fades");
      assert.equal(await page.getAttribute(box(D(12), "dinner"), "aria-label"), "Dinner, next meal: Yakitori Sumika, 5 min, 2 suggestions");
      assert.deepEqual(await place(), was);
    },
  },
  {
    name: "320 px wide: nothing runs sideways; a 40-letter name wraps whole inside its row; a day with one meal has one meal row",
    viewport: { width: 320, height: 640 },
    async run({ page }) {
      await ready(page, at(D(13), "08:00"));
      const m = await page.evaluate((s) => {
        const row = document.querySelector(s);
        const n = row.querySelector(".r-ml-n");
        const r = n.getBoundingClientRect();
        const rr = row.getBoundingClientRect();
        // The letters themselves: the leader's dots are longer than the row and cut by it, by design.
        const g = document.createRange();
        const words = [];
        const walk = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
        for (let t; (t = walk.nextNode()); ) if (!t.parentElement.closest(".r-ml-k")) { g.selectNodeContents(t); words.push(...g.getClientRects()); }
        return { lines: Math.round(r.height / parseFloat(getComputedStyle(n).lineHeight)), cut: !words.length || n.scrollHeight > n.clientHeight + 1 || words.some((w) => w.left < r.left - 1 || w.right > r.right + 1 || w.bottom > r.bottom + 4), inside: r.right <= rr.right + 0.5, sw: document.documentElement.scrollWidth, w: window.innerWidth };
      }, box(D(13), "lunch"));
      assert.equal(m.sw, m.w);
      assert.ok(m.lines >= 1 && m.lines <= 2, JSON.stringify(m));
      assert.equal(m.cut, false, "the whole name shows");
      assert.equal(m.inside, true);
      const b = await boxes(page, D(13));
      assert.deepEqual(b.map((x) => [x.tag, x.text]), [["BUTTON", "Lunch " + LONG + " 2 min."]]);
    },
  },
  {
    name: "the suggestions count never covers a name, at 390, 360 and 320: the words end clear of it, on as few lines as they need",
    async run({ page }) {
      const names = ["Kissa Hinode", "The Example Pancake House", "Corner Griddle and Coffee Bar", LONG, "Made-up Grill by the River Bend", "Pannenkoekenhuisjeaanderivier"];
      const days = [11, 12, 13, 14, 16, 17];
      const meals = days.flatMap((d, i) => [M(D(d), "lunch", 1, names[i], ""), M(D(d), "dinner", 1, names[i], ""), M(D(d), "dinner", 2, "Ramen Kogane", "")]);
      await ready(page, at(D(12), "08:00"), { seed: seed({ meals }) });
      for (const width of [390, 360, 320]) {
        await page.setViewportSize({ width, height: 844 });
        const r = await page.evaluate(() => [...document.querySelectorAll("#rail button.r-ml")].map((row) => {
          const n = row.querySelector(".r-ml-n"), k = n.querySelector(".r-ml-k"), kb = k.getBoundingClientRect();
          const words = [];
          const walk = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
          for (let t; (t = walk.nextNode()); ) {
            if (k.contains(t)) continue;
            const g = document.createRange();
            g.selectNodeContents(t);
            words.push(...g.getClientRects());
          }
          const beside = words.filter((w) => w.bottom > kb.top + 2 && w.top < kb.bottom - 2);
          return { name: n.textContent, gap: beside.length ? Math.round(kb.left - Math.max(...beside.map((w) => w.right))) : 0, out: words.some((w) => w.right > n.getBoundingClientRect().right + 0.5) };
        }));
        assert.equal(r.length, days.length * 2);
        assert.deepEqual(r.filter((x) => x.gap < 0 || x.out), [], "at " + width);
      }
    },
  },
  {
    name: "another day than today: nothing faded, no next meal",
    async run({ page }) {
      await ready(page, at(D(12), "11:40"));
      for (const d of [D(14), D(13)]) {
        const b = await boxes(page, d);
        assert.ok(b.length > 0, d);
        assert.ok(b.every((x) => !x.cls.includes("is-done") && !/next meal/.test(x.label)), d);
      }
      assert.equal(await page.locator("#rail .r-ml[aria-label*='next meal']").count(), 1, "only today's");
    },
  },
];
