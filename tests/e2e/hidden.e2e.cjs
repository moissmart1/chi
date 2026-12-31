// Hidden stops (a surprise, 2026-12-25): a stop with a row in the Sheet's Hidden tab is its cover for the
// people named until its reveal time, and the real stop for everyone else (the organiser's phone shows a
// "Surprise" line and locks the hidden fields). The plan is tests/fixtures/plan.json with Dinner
// (planstop1204, 19:00 on Dec 12) renamed "Mystery Outing", the cover; the Hidden row makes it a made-up
// "River Cruise" for everyone but Aron. It is 13:20 on Dec 12 in Chicago; the clock stands still until a
// case moves it. Every place and value here is made up. Pictures only when MAT_HIDDEN_SHOTS names a folder.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { WITH_PLAN, NOON12, makeBackend, open, ownKey, advance, until, atRest, text, expectText, visible, openStop, stopPageOf } = require("./helpers.cjs");
const { png } = require("./pictures.cjs");

const SHOTS = process.env.MAT_HIDDEN_SHOTS || "";
async function shot(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  await page.screenshot({ path: path.join(SHOTS, name + ".png") });
}

const HID = "planstop1204";
const COVER = "Mystery Outing";
const REAL = "River Cruise";
const PLACE = "Pier Nine Dock";
// ISO with its zone and no milliseconds, as reveal_at is typed.
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
// 19:30 on Dec 12 in Chicago (a Saturday): the owner's line reads "until 19:30 Sat".
const LATER = Date.parse("2037-12-12T19:30:00-06:00");
const row = (reveal) => ({ stop_id: HID, hidden_from: "Aron", reveal_at: iso(reveal), title: REAL, place: PLACE, detail: "Boarding at the blue gate", tk_ref: "RC-48213" });
// The words of the surprise: none of them may reach Aron's phone before the reveal, anywhere.
const SECRETS = [REAL, PLACE, "blue gate", "RC-48213"];

const seedWith = (reveal) => {
  const seed = JSON.parse(JSON.stringify(WITH_PLAN));
  seed.stops = seed.stops.map((s) => (s.id === HID ? { ...s, title: COVER } : s));
  seed.hidden = [row(reveal)];
  return seed;
};
// A backend with the Hidden row (reveal at `reveal`) and a ticket picture on the hidden stop, put there from
// Mika's own link (she may see the stop).
async function backendWith(reveal, nowMs = NOON12) {
  const be = makeBackend(seedWith(reveal), { now: nowMs });
  const r = await be.fake({ key: ownKey(be, "Mika"), action: "addTicket", args: { ticket: { id: "tkhid0000001", stop: HID, who: "", seat: "", page: 1, mime: "image/png", w: 120, h: 120, data: png(120, 120, 41) } } });
  assert.equal(r.ok, true, r.message);
  return be;
}
const ready = (page) => until(() => page.evaluate(() => globalThis.__matTest && globalThis.__matTest.store.state.status === "ready" && document.querySelectorAll("#rail .pg .tk").length === 11), "the tickets draw");
async function phone(page, who, be, nowMs = NOON12) {
  await open(page, { backend: be, own: who, tab: "days", nowMs });
  await ready(page);
}

// The stop's name on its day's row (without the Next tag), and in the phone's own plan.
const rowTitle = (page) => page.evaluate((id) => {
  const n = document.querySelector('#rail .r[data-id="' + id + '"] .r-n');
  return n ? n.lastChild.textContent.trim() : null;
}, HID);
const stateStop = (page) => page.evaluate((id) => (globalThis.__matTest.store.state.stops || []).find((s) => s.id === id) || null, HID);
const ticketsOn = (page) => page.evaluate((id) => ((globalThis.__matTest.store.state.tickets || []).filter((t) => t.stop === id && !t.gone)).length, HID);
// The stop page's facts as [term, words] pairs.
const facts = (page) => page.evaluate((sel) => {
  const box = document.querySelector(sel);
  if (!box) return null;
  const dds = [...box.querySelectorAll(".sp-facts dd")];
  return [...box.querySelectorAll(".sp-facts dt")].map((dt, i) => [dt.textContent.trim(), dds[i] ? dds[i].textContent.replace(/\s+/g, " ").trim() : ""]);
}, stopPageOf(HID));
// Everything the page holds, as one string: the page, its storage, its saved plan and pictures, its state.
const everything = (page) => page.evaluate(async () => {
  const out = [document.documentElement.outerHTML, location.href];
  for (const s of [localStorage, sessionStorage]) for (let i = 0; i < s.length; i++) out.push(s.key(i) + "=" + s.getItem(s.key(i)));
  for (const d of await indexedDB.databases()) {
    await new Promise((done) => {
      const r = indexedDB.open(d.name);
      r.onerror = r.onblocked = done;
      r.onsuccess = () => {
        const db = r.result;
        const names = [...db.objectStoreNames];
        if (!names.length) { db.close(); return done(); }
        const tx = db.transaction(names, "readonly");
        for (const n of names) tx.objectStore(n).getAll().onsuccess = (ev) => out.push(JSON.stringify(ev.target.result));
        tx.oncomplete = tx.onerror = tx.onabort = () => { db.close(); done(); };
      };
    });
  }
  out.push(JSON.stringify(globalThis.__matTest.store.state));
  return out.join("\n");
});
async function noSecret(page, label) {
  const all = await everything(page);
  for (const s of SECRETS) assert.equal(all.toLowerCase().includes(s.toLowerCase()), false, label + ": the phone holds " + JSON.stringify(s));
}
const waitSheet = (page) => atRest(page, "#stop");
const waitSheetClosed = (page) => atRest(page, "#stop", { open: false });
const disabled = (page, sel) => page.evaluate((s) => document.querySelector(s).disabled, sel);

const cases = [  {
    name: "Who paid? on a stop still hidden: the expense opens under the cover's name, never the real one",
    async run({ page }) {
      // 20:15: past the first hour, when Lost? stands in its place (#188 B), and before the reveal at 21:00;
      // nothing on the stop says it was paid for before.
      const at = Date.parse("2037-12-12T20:15:00-06:00");
      const reveal = Date.parse("2037-12-12T21:00:00-06:00");
      const seed = seedWith(reveal);
      seed.stops = seed.stops.map((s) => (s.id === HID ? { ...s, booked: false, tkRef: "" } : s));
      seed.hidden = [{ ...row(reveal), tk_ref: "" }];
      const be = makeBackend(seed, { now: at });
      await phone(page, "Mika", be, at);
      assert.equal(await rowTitle(page), REAL, "her own phone shows the real stop");
      const ask = '#rail .r[data-id="' + HID + '"] .r-who';
      await until(() => page.evaluate((s) => !!document.querySelector(s), ask), "Who paid? is asked");
      await page.click(ask);
      await atRest(page, "#reg", { message: "the register opens" });
      assert.equal(await page.inputValue("#xWhat"), COVER);
    },
  },
];

cases.push({
  name: "the organiser's phone: the real stop on its day and its page, the Surprise line with the time and the cover, its picture",
  async run({ page }) {
    const be = await backendWith(LATER);
    await phone(page, "Mika", be);
    await until(async () => (await rowTitle(page)) === REAL, "the day's row shows the real stop");
    await openStop(page, HID);
    await expectText(page, stopPageOf(HID) + " .sp-name", REAL);
    const f = await facts(page);
    assert.deepEqual(f.find((x) => x[0] === "Surprise"), ["Surprise", "Hidden from Aron until 19:30 Sat. Aron sees “" + COVER + "”."]);
    const at = (k) => f.findIndex((x) => x[0] === k);
    if (at("Note") !== -1) assert.ok(at("Surprise") > at("Note"), "after the note");
    assert.equal(await ticketsOn(page), 1, "the picture on the stop is on the organiser's phone");
    assert.equal(be.fake.tables.Stops.find((s) => s.id === HID).title, COVER, "the Stops tab keeps the cover");
    await shot(page, "owner-stop-page");
  },
});

cases.push({
  name: "the organiser's edit sheet: the hidden fields are locked with one sentence; a new time saves, and the Sheet keeps the cover",
  async run({ page }) {
    const be = await backendWith(LATER);
    await phone(page, "Mika", be);
    await openStop(page, HID);
    // Dispatched, as booking.e2e.cjs does: the undo bar or the next ticket's slot may lie over the key.
    await page.dispatchEvent(stopPageOf(HID) + " .r-edit", "click");
    await waitSheet(page);
    for (const sel of ["#stWhat", "#stDetail", "#stGo", "#stMin", "#stPlace", "#stLink"]) assert.equal(await disabled(page, sel), true, sel + " is locked");
    assert.equal(await disabled(page, "#stTime"), false, "the time can change");
    assert.equal(await page.evaluate(() => document.getElementById("stWhat").value), REAL, "the sheet shows the real name");
    assert.match(await text(page, "#stLed"), /A surprise until its reveal time\. Its details change in the trip Sheet\./);
    await shot(page, "owner-edit-sheet");
    await page.fill("#stTime", "19:45");
    await page.click("#stSave");
    await waitSheetClosed(page);
    await until(() => be.fake.tables.Stops.find((s) => s.id === HID).time === "19:45", "the new time is in the Stops tab");
    const saved = be.fake.tables.Stops.find((s) => s.id === HID);
    assert.equal(saved.title, COVER, "the title written is still the cover");
    assert.equal(saved.place || "", "", "no place was written");
    for (const r of be.fake.tables.Log) for (const s of SECRETS) assert.equal(JSON.stringify(r).includes(s), false, "the Log holds " + s);
    await until(async () => (await rowTitle(page)) === REAL, "the organiser still sees the real stop");
  },
});

cases.push({
  name: "Aron's phone: the cover on the day, its page and All days; no Surprise line, no picture, and no word of it anywhere on the phone",
  async run({ page }) {
    const be = await backendWith(LATER);
    await phone(page, "Aron", be);
    await until(async () => (await rowTitle(page)) === COVER, "the day's row shows the cover");
    await openStop(page, HID);
    await expectText(page, stopPageOf(HID) + " .sp-name", COVER);
    const f = await facts(page);
    assert.equal(f.some((x) => x[0] === "Surprise"), false, "no Surprise line");
    assert.equal(await visible(page, stopPageOf(HID) + " .r-tk"), false, "no Show ticket");
    assert.equal(await ticketsOn(page), 0, "no picture of it on this phone");
    const st = await stateStop(page);
    assert.equal(st.title, COVER);
    assert.equal("hidden" in st, false, "the phone is not told the stop is hidden");
    await page.click("#stopPage .sp-x");
    await until(() => page.evaluate(() => document.getElementById("stopPage").hidden), "the stop's page closes");
    await page.click("#allDaysKey");
    await atRest(page, "#allDays");
    await page.fill("#allDaysFind", "Mystery");
    await until(() => page.evaluate(() => document.querySelectorAll("#allDaysHits .ad-hit").length === 1), "All days finds the cover");
    await page.fill("#allDaysFind", "River");
    await until(() => page.evaluate(() => document.querySelectorAll("#allDaysHits .ad-hit").length === 0), "All days finds nothing of the real stop");
    await noSecret(page, "before the reveal");
    await shot(page, "named-person-day");
  },
});

cases.push({
  name: "at the reveal: Aron's open phone shows the real stop within one check, with no tap",
  async run({ page }) {
    const be = await backendWith(NOON12 + 5000);
    await phone(page, "Aron", be);
    assert.equal(await rowTitle(page), COVER);
    await noSecret(page, "just before the reveal");
    // Past the reveal and one check (20 s) on both clocks.
    await advance(page, be, 21000);
    await until(async () => (await rowTitle(page)) === REAL, "the real stop on the day's row, within one check", 10000);
    const st = await stateStop(page);
    assert.equal(st.place, PLACE);
    assert.equal("hidden" in st, false, "after the reveal nobody's phone is told it was hidden");
    await until(async () => (await ticketsOn(page)) === 1, "the picture on the stop comes with it");
  },
});

cases.push({
  name: "after the reveal: a phone opened then shows the real stop at once",
  async run({ page }) {
    const at = NOON12 + 60000;
    const be = await backendWith(NOON12 + 5000, at);
    await phone(page, "Aron", be, at);
    await until(async () => (await rowTitle(page)) === REAL, "the real stop on the first draw");
    await openStop(page, HID);
    await expectText(page, stopPageOf(HID) + " .sp-name", REAL);
    assert.equal((await facts(page)).some((x) => x[0] === "Surprise"), false, "no Surprise line once it is open");
  },
});

cases.push({
  name: "a phone with no signal over the reveal keeps the cover, then shows the real stop when signal is back",
  async run({ page }) {
    const be = await backendWith(NOON12 + 5000);
    await phone(page, "Aron", be);
    be.failWith = "network";
    await advance(page, be, 21000);
    await until(() => page.evaluate(() => globalThis.__matTest.store.state.online === false), "the phone knows it has no signal");
    assert.equal(await rowTitle(page), COVER, "no signal: still the cover it had");
    be.failWith = null;
    await advance(page, be, 21000);
    await until(async () => (await rowTitle(page)) === REAL, "the real stop once signal is back", 10000);
  },
});

// The Surprise line on a short phone and a small one: it wraps inside the page, nothing runs off the side.
for (const [w, h] of [[393, 852], [320, 568]]) {
  cases.push({
    name: "the Surprise line at " + w + "x" + h + ": inside the page, wrapped, nothing runs off the side",
    async run({ page }) {
      await page.setViewportSize({ width: w, height: h });
      const be = await backendWith(LATER);
      await phone(page, "Mika", be);
      await openStop(page, HID);
      const box = await page.evaluate((sel) => {
        const p = document.querySelector(sel);
        // The Surprise fact found by its label, wherever it stands among the facts.
        const dt = [...p.querySelectorAll(".sp-facts dt")].find((n) => n.textContent.trim() === "Surprise");
        const dd = dt && dt.nextElementSibling;
        if (!dd) return null;
        dd.scrollIntoView({ block: "center" });
        const r = dd.getBoundingClientRect();
        return { left: r.left, right: r.right, width: innerWidth, over: p.scrollWidth - p.clientWidth, ddOver: dd.scrollWidth - dd.clientWidth };
      }, stopPageOf(HID));
      assert.ok(box, "the Surprise fact is on the page");
      assert.ok(box.left >= 0 && box.right <= box.width, "the line is inside the screen: " + JSON.stringify(box));
      assert.ok(box.over <= 0 && box.ddOver <= 0, "nothing runs off the side: " + JSON.stringify(box));
      await shot(page, "owner-line-" + w);
    },
  });
}

module.exports = cases;
