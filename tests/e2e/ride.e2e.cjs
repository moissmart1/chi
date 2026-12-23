/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The ride card (js/ride.js, js/views/ridecard.js; look A, the reserved-seat
// ticket): Show ticket on a stop with a ride line holds up its face in type,
// not the picture; the picture is one tap away at the foot; each phone sees
// its own seat; unnamed seats are ours; the change coupon opens the next
// ride; the face is whole with no signal from load; nothing runs off the side
// at 320 px or held sideways; the Tickets tab's window and slot. It is 13:20 on
// Sat Dec 12 in Chicago. Every train, seat and picture here is made up.

const assert = require("node:assert/strict");
const { WITH_PLAN, NOON12, makeBackend, open, until, atRest, visible, openStop, stopPageOf } = require("./helpers.cjs");
const { pngBytes } = require("./pictures.cjs");

const R1 = "planride0001"; // Dec 12 15:00, named seats, a picture
const R2 = "planride0002"; // Dec 12 16:25, the change: paper, cash, no picture
const R3 = "planride0003"; // Dec 13 10:00, unnamed seats, a picture
const LINE1 = "board=Lakeshore 123 Northport; en=Lakeshore 123 for Northport; kind=train; from=Central; to=Northport; arr=16:10; track=24; car=7; seats=1A Mika, 1B Aron, 1C Tess; gate=card; off=Arrives track 15. The train goes on: don't stay on.";
const LINE2 = "board=Ltd Express Lakeview; en=Limited Express for Lakeview; kind=train; from=Northport; to=Lakeview; arr=19:20; gate=paper; fare=$9.90; nocard=yes; walk=Up the stairs to the next track.; miss=17:00 Ltd Express Lakeview";
const LINE3 = "board=Lakeshore 700 Southport; en=Lakeshore 700 for Southport; kind=train; from=Northport; to=Southport; arr=10:30; track=5; seats=2A, 2B, 2C; gate=card";

function seed() {
  const s = JSON.parse(JSON.stringify(WITH_PLAN));
  s.stops.push({ id: R1, date: "2037-12-12", time: "15:00", title: "Train to Northport", ride: LINE1 });
  s.stops.push({ id: R2, date: "2037-12-12", time: "16:25", title: "Express to Lakeview", ride: LINE2 });
  s.stops.push({ id: R3, date: "2037-12-13", time: "10:00", title: "Train to Southport", ride: LINE3 });
  return s;
}

let n = 0;
async function start(page, { own = "Mika", offline = false } = {}) {
  const backend = makeBackend(seed(), { now: NOON12 - 300000 });
  const as = (action, args) => backend.fake({ key: "test-key", actor: "Mika", action, args });
  for (const stop of [R1, R3]) {
    const ticket = { id: "tkride" + String(++n).padStart(6, "0"), stop, who: "", seat: "", page: 1, mime: "image/png", w: 60, h: 60, data: pngBytes(60, 60, 4).toString("base64") };
    assert.equal((await as("addTicket", { ticket })).ok, true);
  }
  await open(page, { backend, nowMs: NOON12, own, tab: "days" });
  await page.clock.resume();
  if (offline) {
    await until(() => page.evaluate(() => (localStorage.getItem("chi.cache") || "").includes("Lakeshore 123 Northport")), "the plan is kept on the phone");
    backend.handle = async () => { throw new Error("No signal"); };
    await page.reload();
  }
  return backend;
}

async function show(page, id = R1) {
  const row = page.locator('#rail .pg[data-date="2037-12-12"] .r[data-id="' + id + '"]');
  await row.waitFor({ state: "attached" });
  await openStop(page, id);
  await page.locator(stopPageOf(id) + " .r-tk").dispatchEvent("click");
  await page.locator("#tix .rd").waitFor();
}

const txt = (page, sel) => page.locator(sel).first().evaluate((e) => e.textContent.replace(/\s+/g, " ").trim());

const cases = [];

cases.push({
  name: "Show ticket on a ride holds up its face: board, track, car, my own seat; no picture until Booking email; Back returns to the face",
  async run({ page }) {
    await start(page);
    await show(page);
    assert.equal(await txt(page, "#tix .rd-board b"), "Lakeshore 123 Northport");
    assert.equal(await txt(page, "#tix .rd-board > span"), "Lakeshore 123 for Northport. That one is ours.");
    assert.equal(await txt(page, "#tix .rd-tr b"), "24");
    assert.equal(await txt(page, "#tix .rd-car b"), "7");
    assert.equal(await txt(page, "#tix .rd-seat.is-me b"), "1A");
    assert.deepEqual(await page.locator("#tix .rd-others > span").allTextContents(), ["1BAron", "1CTess"]);
    assert.equal(await page.locator("#tix .rd-gate b").innerText(), "TAP\nCARD");
    assert.match(await page.locator("#tix .rd").getAttribute("aria-label"), /^Lakeshore 123 for Northport\. Leaves Central 15:00 from track 24\. Car 7, your seat 1A\./);
    assert.equal(await page.locator("#tix img").count(), 0, "the face is type, no picture");
    assert.equal(await page.locator("#tix .tstub").count(), 0);
    // The booking email, enlarged over the face; Back puts the face back.
    await page.locator("#tix [data-ride-email]").click();
    await page.locator("#tix .zoom img").waitFor();
    await page.locator("#tix .zoom-x").click();
    await until(async () => (await page.locator("#tix .zoom").count()) === 0, "the zoom goes");
    assert.equal(await page.locator("#tix .rd").count(), 1, "the face is still up");
    assert.equal(await visible(page, "#tix .rd"), true);
  },
});

// Review of fca2e60, item 2: Booking email enlarges the picture to the width of the screen (less its quiet
// zone), as Japan's base does; no cap holds it to 300 px.
cases.push({
  name: "Booking email enlarges the picture to the screen's width, not capped",
  async run({ page }) {
    await start(page);
    // From the Tickets tab's window (the Days route is lane D's, being reworked).
    await until(() => visible(page, "#ticketsBtn"), "the Tickets key is in the bar");
    await page.click("#ticketsBtn");
    await page.locator("#pcWin .pc-tk.is-ride").click();
    await page.locator("#tix .rd").waitFor();
    await page.locator("#tix [data-ride-email]").click();
    await page.locator("#tix .zoom img").waitFor();
    const r = await page.evaluate(() => ({
      zoom: document.querySelector("#tix .zoom").getBoundingClientRect().width,
      img: document.querySelector("#tix .zoom img").getBoundingClientRect().width,
    }));
    assert.ok(r.img >= r.zoom - 2 * 23, "the picture is as wide as the screen less its quiet zone: " + JSON.stringify(r));
  },
});

cases.push({
  name: "another person's phone shows their own seat large",
  async run({ page }) {
    await start(page, { own: "Aron" });
    await show(page);
    assert.equal(await txt(page, "#tix .rd-seat.is-me b"), "1B");
    assert.deepEqual(await page.locator("#tix .rd-others > span").allTextContents(), ["1AMika", "1CTess"]);
  },
});

cases.push({
  name: "the change coupon says 15 min to change and opens the next ride's own card (no picture)",
  async run({ page }) {
    await start(page);
    await show(page);
    assert.equal(await txt(page, "#tix .rd-min"), "15 min to change");
    assert.equal(await txt(page, "#tix .rd-ch b small"), "Ltd Express");
    assert.deepEqual(await page.locator("#tix .rd-chg .rd-chips b").allTextContents(), ["CASH $9.90", "PAPER TICKET", "Transit card"]);
    const h = await page.locator("#tix .rd-chg").evaluate((b) => b.getBoundingClientRect().height);
    assert.ok(h >= 44, "the coupon is a full key: " + h);
    await page.locator("#tix .rd-chg").click();
    await until(async () => (await txt(page, "#tix .rd-board b")) === "Ltd Express Lakeview", "the next ride's card");
    assert.equal(await page.locator("#tix .rd-tr b").count(), 0, "no track: no figure");
    assert.equal(await txt(page, "#tix .rd-tr small"), "see the board", "no track: see the board");
    assert.equal(await page.locator("#tix .rd-seat").count(), 0);
    assert.equal(await page.locator("#tix [data-ride-email]").count(), 0, "no picture, no Booking email");
    assert.deepEqual(await page.locator("#tix .rd-mid .rd-chips b").allTextContents(), ["CASH $9.90", "PAPER TICKET", "Transit card"]);
    await page.locator("#tix [data-close]").click();
    await until(async () => !(await visible(page, "#tix")), "Put it back closes it");
  },
});

cases.push({
  name: "Tickets tab: the window shows the ride's seat box; a later ride's slot shows its line, and its card prints OUR SEATS",
  async run({ page }) {
    await start(page);
    await until(() => visible(page, "#ticketsBtn"), "the Tickets key is in the bar");
    await page.click("#ticketsBtn");
    await page.locator("#pcWin .pc-tk.is-ride").waitFor();
    assert.equal(await txt(page, "#pcWin .pc-rd-t"), "Lakeshore 123 Northport");
    assert.equal(await txt(page, "#pcWin .pc-rd-l"), "15:00 · Track 24 · Car 7");
    assert.equal(await txt(page, "#pcWin .pc-rd-s"), "Central → Northport 16:10 · tap your transit card");
    assert.equal(await txt(page, "#pcWin .pc-rd-seat"), "YOUR SEAT1A");
    const slot = page.locator('.pc-pk[data-id="' + R3 + '"]');
    assert.equal(await slot.locator(".pc-nt").textContent(), "Lakeshore 700 Southport");
    assert.equal(await slot.locator(".pc-rd-ln").textContent(), "10:00 · Track 5 · 2A 2B 2C");
    await slot.click();
    await page.locator("#tix .rd").waitFor();
    assert.equal(await txt(page, "#tix .rd-seat.is-ours .rd-lab"), "OUR SEATS");
    assert.equal(await txt(page, "#tix .rd-seat.is-ours b"), "2A 2B 2C");
    assert.equal(await txt(page, "#tix .rd-ours"), "All three are ours.");
    assert.equal(await page.locator("#tix .rd-chg").count(), 0, "no change the next morning");
  },
});

cases.push({
  name: "with no signal from load the face is whole",
  async run({ page }) {
    await start(page, { offline: true });
    await show(page);
    assert.equal(await txt(page, "#tix .rd-board b"), "Lakeshore 123 Northport");
    assert.equal(await txt(page, "#tix .rd-tr b"), "24");
    assert.equal(await txt(page, "#tix .rd-seat.is-me b"), "1A");
    assert.equal(await page.locator("#tix .rd-gate b").innerText(), "TAP\nCARD");
    assert.equal(await txt(page, "#tix .rd-min"), "15 min to change");
  },
});

for (const [width, height] of [[320, 568], [844, 390]]) {
  cases.push({
    name: "nothing runs off the side at " + width + "x" + height,
    viewport: { width, height },
    async run({ page }) {
      await start(page);
      await show(page);
      await atRest(page, "#tix .rd", { cls: "rd" });
      // Nothing on the card reaches past its edges (the card clips, so a part past them would be cut off).
      const wide = await page.evaluate(() => {
        const card = document.querySelector("#tix .rd").getBoundingClientRect();
        return [...document.querySelectorAll("#tix .rd *")].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && (r.left < card.left - 1 || r.right > card.right + 1);
        }).map((e) => e.className || e.tagName);
      });
      assert.deepEqual(wide, []);
      const fit = await page.evaluate(() => {
        const ov = document.querySelector("#tix .ov");
        const r = document.querySelector("#tix .rd").getBoundingClientRect();
        return [ov.scrollWidth === ov.clientWidth, r.left >= 0 && r.right <= innerWidth];
      });
      assert.deepEqual(fit, [true, true]);
    },
  });
}

// RIDE_ONLY=<words>: only the cases whose name holds them.
module.exports = process.env.RIDE_ONLY ? cases.filter((c) => c.name.includes(process.env.RIDE_ONLY)) : cases;
