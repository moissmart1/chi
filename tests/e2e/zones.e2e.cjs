// A phone set to a Canadian time zone (final review M4): Days still follows
// Chicago. For America/Toronto and America/Vancouver, at three instants in the
// trip (just before and just after Chicago midnight, mid-afternoon in Chicago)
// and three before it: today's ticket, the used days, leave-by and the
// countdown. Toronto is an hour ahead (already on the next day just before
// Chicago midnight) and Vancouver behind (one or two hours, by the browser's
// time-zone data: BC is on permanent -07 from 2026b; still on the day before
// just after it either way), so a phone-zone date would show the wrong day.

const assert = require("node:assert/strict");
const { WITH_PLAN, open, until, text, expectText } = require("./helpers.cjs");

// A wall-clock time in Chicago (December: CST).
const ct = (iso) => Date.parse(iso + "-06:00");
const tk = (date) => '#rail .pg[data-date="' + date + '"]';
const row = (id) => '.r[data-id="' + id + '"]';

// Stops whose leave-by line each instant can read.
const EXTRA = [
  { id: "zonestop0001", date: "2037-12-12", time: "16:00", title: "Tower Records", travelMin: 30 },
  { id: "zonestop0002", date: "2037-12-12", time: "23:58", title: "Last train", travelMin: 5 },
  { id: "zonestop0003", date: "2037-12-13", time: "00:30", title: "Night bus", travelMin: 10 },
];
const SEED = { ...WITH_PLAN, stops: [...WITH_PLAN.stops, ...EXTRA] };

async function ready(page, nowMs) {
  await open(page, { seed: SEED, tab: "days", nowMs });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the tickets draw");
}

// The squares filled as used, as "1110000…".
const used = (page) => page.evaluate(() => [...document.querySelectorAll("#pager .sq")].map((b) => (b.classList.contains("is-done") ? "1" : "0")).join(""));
// The day whose ticket sits in the middle of the rail.
const inView = (page) =>
  page.evaluate(() => {
    const rail = document.getElementById("rail").getBoundingClientRect();
    const mid = rail.left + rail.width / 2;
    let best = null;
    for (const pg of document.querySelectorAll("#rail .pg")) {
      const r = pg.getBoundingClientRect();
      const off = Math.abs(r.left + r.width / 2 - mid);
      if (!best || off < best.off) best = { date: pg.dataset.date, off };
    }
    return best && best.off < 2 ? best.date : null;
  });

const TRIP = [
  { at: "2037-12-12T23:50:00", label: "just before Chicago midnight", day: "2037-12-12", count: /^Day 3 of 11 ?today$/, used: "11000000000", next: "zonestop0002", leave: "Leave by 23:53, in 3 min." },
  { at: "2037-12-13T00:10:00", label: "just after Chicago midnight", day: "2037-12-13", count: /^Day 4 of 11 ?today$/, used: "11100000000", next: "zonestop0003", leave: "Leave by 00:20, in 10 min." },
  { at: "2037-12-12T15:00:00", label: "mid-afternoon in Chicago", day: "2037-12-12", count: /^Day 3 of 11 ?today$/, used: "11000000000", next: "zonestop0001", leave: "Leave by 15:30, in 30 min." },
];
const BEFORE = [
  { at: "2037-12-09T23:50:00", label: "just before Chicago midnight on the eve", count: /^Day 1 of 11 ?tomorrow$/ },
  { at: "2037-12-10T00:10:00", label: "just after Chicago midnight on Day 1", count: /^Day 1 of 11 ?today$/ },
  { at: "2037-11-15T15:00:00", label: "mid-afternoon in Chicago, weeks before", count: /^Day 1 of 11 ?in 25 days$/ },
];

const cases = [];
for (const zone of ["America/Toronto", "America/Vancouver"]) {
  for (const t of TRIP) {
    cases.push({
      name: zone + ", " + t.label + ": today's ticket, used days and leave-by follow Chicago",
      timezoneId: zone,
      async run({ page }) {
        await ready(page, ct(t.at));
        assert.notEqual(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone), "America/Chicago");
        await expectText(page, "#dayCount", t.count);
        await until(async () => (await inView(page)) === t.day, "today's ticket is in view");
        assert.equal(await used(page), t.used);
        assert.equal(await page.evaluate((sel) => document.querySelector(sel + " .tk").classList.contains("is-today"), tk(t.day)), true, "today's ticket is today's, not a used one");
        await until(() => page.evaluate((sel) => document.querySelector(sel).classList.contains("is-next"), row(t.next)), t.next + " is next");
        // Version 13: the next stop's row prints the leave-by time and how long as two pieces.
        assert.equal((await text(page, row(t.next) + " .r-lv")) + ", " + (await text(page, row(t.next) + " .r-in")) + ".", t.leave);
      },
    });
  }
  for (const t of BEFORE) {
    cases.push({
      name: zone + ", " + t.label + ": the countdown follows Chicago",
      timezoneId: zone,
      async run({ page }) {
        await ready(page, ct(t.at));
        await expectText(page, "#dayCount", t.count);
        assert.equal(await used(page), "00000000000");
        // Version 13: the first day's page no longer prints "Valid tomorrow / in N days"; the day counter
        // (asserted above, by Chicago's date) is where the countdown reads.
      },
    });
  }
}

module.exports = cases;
