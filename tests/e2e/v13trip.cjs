// The made-up trip version 13's browser tests share (tests/e2e/newspaper.e2e.cjs, stoppage.e2e.cjs): seven days in
// Chicago, two made-up people, a ticket at 19:00 on the third day and three meals a day. Public places only, so
// that a history line has something to match.

const assert = require("node:assert/strict");
const { makeBackend, open, until, ended } = require("./helpers.cjs");
const { png } = require("./pictures.cjs");

const ct = (iso) => Date.parse(iso + "-06:00"); // Chicago in winter
const D = ["2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"];
// [day's title, [[time, title, detail, kind, place]]]; kind: tk a ticket for both.
const T = {
  "2026-12-26": ["Arrive + a first walk", [["12:00", "Arrive"], ["15:00", "Check in"], ["18:00", "A first walk"]]],
  "2026-12-27": ["Museums", [["10:00", "Museum morning"], ["15:00", "Coffee"]]],
  // The day the cases look at: 13:10, the next stop at 14:00 (leave by 13:35), a ticket at 19:00.
  "2026-12-28": ["Plazas + a late show", [["09:30", "Breakfast walk"], ["11:00", "Bookshop", "Upstairs, the quiet corner"], ["14:00", "Picasso sculpture", "Free. Stand on the south side.", "", "Daley Plaza"], ["16:00", "Hot chocolate"], ["19:00", "Late show", "Doors 18:30", "tk"]]],
  "2026-12-29": ["Galleries", [["10:00", "Gallery"], ["14:00", "Walk"]]],
  "2026-12-30": ["Shops", [["11:00", "Shops"]]],
  "2026-12-31": ["The last night of the year", [["19:00", "Dinner"]]],
  "2027-01-01": ["", [["11:00", "Pack"], ["14:00", "Leave for home"]]],
};
const sid = (date, i) => "v13st" + date.slice(5).replace("-", "") + String(i).padStart(4, "0");
const NEXT = sid(D[2], 2);

let tk = 0;
// names: the owner's word for each day (Days.main), none unless a case gives them. before: the to-do rows.
async function trip(nowMs, { names = [] } = {}) {
  const stops = [];
  for (const d of D) T[d][1].forEach(([time, title, detail, k, place], i) => stops.push({ id: sid(d, i), date: d, time, title, ...(detail ? { detail } : {}), place: place || title, gettingThere: "Two stops on the train, then 6 min on foot.", travelMin: 25, ...(k === "tk" ? { fixed: true } : {}), _k: k }));
  const P = [["Test Bagels", "Test Griddle"], ["Test Soup", "Test Noodles"], ["Test Dumplings", "Test Grill"]];
  const meals = [];
  for (const d of D) ["breakfast", "lunch", "dinner"].forEach((meal, i) => [0, 1].forEach((r) => meals.push({ date: d, meal, rank: String(r + 1), status: "", time: "", name: P[i][r], name_jp: "", order: "The house special", walk: 5 + i + " min", note: "", score: "", maps_q: "", img: "", credit: "", why: "" })));
  const seed = {
    seedRows: {
      Trip: [["name", "Test trip"], ["start", D[0]], ["end", D[6]], ["home", "CAD"], ["currency", "USD"], ["tz", "America/Chicago"]].map(([key, value]) => ({ key, value })),
      People: [{ name: "Mika", initials: "MI", order: 1, etransfer: "", simplify: true, email: "", photo: "" }, { name: "Aron", initials: "AR", order: 2, etransfer: "", simplify: true, email: "", photo: "" }],
      Days: D.map((date) => ({ date, city: date === D[0] ? "Home → Chicago" : "The Loop", title: T[date][0], ...(names[D.indexOf(date)] ? { main: names[D.indexOf(date)] } : {}) })),
    },
    stops: stops.map(({ _k, ...x }) => x),
    stays: [{ id: "v13stay00001", name: "The Test Inn", addressEn: "1 Test St, Chicago, IL 60600", firstNight: D[0], lastNight: D[5], place: "Test Inn" }],
    meals,
  };
  const b = makeBackend(seed, { now: nowMs - 300000 });
  const as = (action, args) => b.fake({ key: "test-key", actor: "Mika", action, args });
  for (const x of stops) {
    if (x._k === "tk") for (const who of ["Mika", "Aron"]) assert.ok((await as("addTicket", { ticket: { id: "tkv13" + String(++tk).padStart(7, "0"), stop: x.id, who, seat: "", page: 1, mime: "image/png", w: 300, h: 300, data: png(300, 300, tk) } })).ok);
  }
  D.forEach((date, i) => b.fake.tables.StampDefs.push({ id: "s0" + (i + 1), date, name_ja: "", name_en: "Spot " + (i + 1), place: "Place " + (i + 1), motif: "star", ink: "shu", shape: "round" }));
  b.now = nowMs;
  return b;
}

async function ready(page, iso, size = { width: 390, height: 844 }, opts = {}) {
  await page.setViewportSize(size);
  const nowMs = ct(iso);
  const backend = await trip(nowMs, opts);
  await open(page, { backend, nowMs, tab: "days", own: "Mika", money: false, storage: { "chi.where": "off" } });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .r[data-id]").length > 0), "the stops draw", 15000);
  await ended(page, "#vDays", "Days");
  return backend;
}

module.exports = { ct, D, T, sid, NEXT, trip, ready };
