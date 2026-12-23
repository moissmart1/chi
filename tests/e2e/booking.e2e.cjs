// A picture is a ticket or a booking (version 50, 1A, the owner's pick on
// 2026-11-28). A ticket is torn off as before (Show ticket); a booking is
// the buff slip of the reservation pad on a stop's page (#stopPage) (.r-bk, Booking and its
// number) that opens a sheet of the pad (#bks), never a stub. A stop with only
// a booking has Booking under its name; a number alone is a booking too. At the
// four sizes the owner uses. The plan is tests/fixtures/plan.json; 13:20 on Dec 12
// in Chicago. Every picture is drawn by the test (tests/e2e/pictures.cjs) and
// every number and name is made up. Pictures of the screens only when
// MAT_BOOKING_SHOTS names a folder.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { WITH_PLAN, makeBackend, open, until, atRest, text, expectText, stopPageOf, openStop, picturesKept, printed, GONE, FULL } = require("./helpers.cjs");
const { png, pngBytes } = require("./pictures.cjs");

const D12 = "2037-12-12";
const MEIJI = "planstop1201"; // 09:00: one code for all three
const LUNCH = "planstop1202"; // 12:30: a booking alone, two pages
const SKY = "planstop1203"; // 14:00: three per-person codes and a booking page
const DINNER = "planstop1204"; // 19:00: a number alone
const NOON12 = Date.parse("2037-12-12T13:20:00-06:00");
const KEY = "test-key";

const SIZES = [
  { tag: "393", viewport: { width: 393, height: 852 } },
  { tag: "320", viewport: { width: 320, height: 568 } },
  { tag: "844", viewport: { width: 844, height: 390 } },
  { tag: "1440", viewport: { width: 1440, height: 900 }, mobile: false },
];

const SHOTS = process.env.MAT_BOOKING_SHOTS || "";
async function shot(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, name + ".png") });
}

let n = 0;
const tid = () => "tkb" + String(++n).padStart(9, "0");
const as = (backend, action, args, actor = "Aron") => backend.fake({ key: KEY, actor, action, args });

// The day: a booking alone at lunch, codes and a booking page at Sky, a number alone at dinner.
async function booked() {
  const backend = makeBackend(WITH_PLAN, { now: NOON12 });
  const add = async (stop, who, page, seed, role = "", w = 300, h = 300) => {
    const ticket = { id: tid(), stop, who, seat: "", page, mime: "image/png", w, h, data: png(w, h, seed) };
    if (role) ticket.role = role;
    const r = await as(backend, "addTicket", { ticket });
    assert.equal(r.ok, true, r.message);
    return r.data.ticket;
  };
  await add(MEIJI, "", 1, 51);
  await as(backend, "updateStop", { id: LUNCH, patch: { tkRef: "TEST-1230", tkName: "SAM" } });
  await add(LUNCH, "", 1, 61, "booking", 300, 424);
  await add(LUNCH, "", 2, 62, "booking", 300, 424);
  await as(backend, "updateStop", { id: SKY, patch: { tkRef: "TEST-3001", tkName: "MIKA", tkPeople: "3 adults" } });
  await add(SKY, "Mika", 1, 11);
  await add(SKY, "Aron", 1, 23);
  await add(SKY, "Tess", 1, 37);
  await add(SKY, "", 1, 71, "booking", 300, 424);
  await as(backend, "updateStop", { id: DINNER, patch: { tkRef: "TEST6K", tkName: "SAM", tkPeople: "3" } });
  return backend;
}

async function ready(page, opts) {
  const backend = await open(page, { tab: "days", ...opts });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the tickets draw");
  return backend;
}
const row = (id) => '#rail .pg[data-date="' + D12 + '"] .r[data-id="' + id + '"]';
const sp = stopPageOf; // a stop opened: its page over Days
// Every picture of the day reached this phone's keep.
const allKept = (page) => picturesKept(page, [MEIJI, SKY, LUNCH]);
// The parts of the stop's page that are its ticket, booking and keys, in order (the ticket's box, the
// empty place, the slip, the keys and the caption under them).
const parts = (page, id) => page.evaluate((sel) => [...document.querySelector(sel).children].map((n) => n.className.split(" ")[0]).filter((c) => /^(sp-tk|r-tk0|r-tk0n|r-bk|r-btns|r-why)$/.test(c)), sp(id));
const sheetUp = (page) => atRest(page, "#bks", { message: "the booking sheet opens" });
const sheetDown = (page) => atRest(page, "#bks", { open: false, message: "the booking sheet closes" });
const pagesDrawn = (page, n) => until(() => page.evaluate((k) => {
  const imgs = [...document.querySelectorAll("#bks .bks-pages img")];
  return imgs.length === k && imgs.every((i) => i.complete && i.naturalWidth > 0);
}, n), n + " pages drawn");
// Nothing runs off the side: the screen, the stop's page, the sheet.
const noSideways = (page) => page.evaluate((stop) => {
  const s = document.getElementById("bks");
  const over = (root, edge) => [...root.querySelectorAll("*")].filter((x) => x.getClientRects().length && x.getBoundingClientRect().right > edge + 0.5).map((x) => x.className || x.tagName);
  const r = document.querySelector(stop);
  return { doc: document.scrollingElement.scrollWidth <= innerWidth, rail: over(r, r.getBoundingClientRect().right).length === 0, sheet: s.classList.contains("is-open") ? over(s, Math.min(innerWidth, s.getBoundingClientRect().right)) : [] };
}, "#stopPage");
// Every pill matching sel is 44 px to touch: a tap 6 px above its top edge and 6 px below its
// bottom edge (at its middle) lands on it (review I4). Returns the ones that do not.
const short44 = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((b) => b.getClientRects().length).filter((b) => {
  b.scrollIntoView({ block: "center" });
  const r = b.getBoundingClientRect();
  const x = r.left + r.width / 2;
  return ![r.top - 6, r.bottom + 6].every((y) => { const hit = document.elementFromPoint(x, y); return hit === b || b.contains(hit); });
}).map((b) => b.textContent + " (" + Math.round(b.getBoundingClientRect().height) + " px)"), sel);
const focusIs = (page, sel) => page.evaluate((s) => document.activeElement === document.querySelector(s), sel);

const cases = [];
for (const size of SIZES) {
  const base = { viewport: size.viewport, ...(size.mobile === false ? { mobile: false } : {}) };
  cases.push({
    name: size.tag + ": a booking alone has its Booking line and the slip, no Show ticket; a stop with both has Show ticket then the slip; a number alone has the slip with its number; on a stop gone by the line is grey, not faded, and the booking still opens",
    ...base,
    async run({ page }) {
      const backend = await booked();
      await ready(page, { backend });
      await allKept(page);
      // Closed: the booking words, grey on a stop gone by and never faded, not grey on one to come; a number
      // alone says its number; the stop with both reads as a ticket.
      await expectText(page, row(LUNCH) + " .tk-mark", "Booked · TEST-1230");
      assert.equal(await page.evaluate((s) => document.querySelector(s + " .tk-mark").classList.contains("bk-mark"), row(LUNCH)), true);
      await expectText(page, row(DINNER) + " .tk-mark", "Booked · TEST6K");
      assert.equal(await page.evaluate((s) => document.querySelector(s + " .tk-mark").classList.contains("bk-mark"), row(SKY)), false);
      assert.equal(await page.evaluate((s) => document.querySelector(s).classList.contains("is-done"), row(LUNCH)), true, "lunch has gone by at 13:20");
      assert.deepEqual(await printed(page, row(LUNCH), ".tk-mark > span"), GONE, "the past stop's booking line is grey, not faded");
      assert.deepEqual(await printed(page, row(DINNER), ".tk-mark > span"), FULL, "dinner's, still to come, is not grey");
      await page.evaluate(() => document.getElementById("vDays").scrollTo(0, 0));
      await shot(page, "1A-closed-" + size.tag);

      // Lunch: the slip, no Show ticket. A real tap on the past row still opens it, and its booking below.
      await page.click(row(LUNCH) + " .r-b");
      await until(() => page.evaluate((s) => { const p = document.getElementById("stopPage"); return !p.hidden && !!document.querySelector(s); }, sp(LUNCH)), "the past stop's page opens");
      assert.equal(await page.evaluate((s) => document.querySelectorAll(s + " .r-tk").length, sp(LUNCH)), 0, "no Show ticket for a booking");
      await expectText(page, sp(LUNCH) + " .r-bk", "BookingTEST-12302 pages ›");
      assert.equal(await page.getAttribute(sp(LUNCH) + " .r-bk", "aria-label"), "Booking, reference TEST-1230, 2 pages. Open");
      assert.ok((await page.evaluate((s) => document.querySelector(s + " .r-bk").getBoundingClientRect().height, sp(LUNCH))) >= 44, "44 px to touch");
      assert.deepEqual(await parts(page, LUNCH), ["r-bk", "r-btns", "r-why"]);
      await shot(page, "1A-lunch-open-" + size.tag);

      // The sheet: focus on Done, the slip's facts, the sentence for staff, the pages from the keep.
      await page.click(sp(LUNCH) + " .r-bk");
      await sheetUp(page);
      assert.equal(await focusIs(page, "#bksDone"), true, "focus on Done");
      assert.equal(await page.evaluate(() => document.getElementById("phone").classList.contains("bk-open")), true);
      assert.equal(await page.getAttribute("#bks", "aria-label"), "Booking: Lunch in Harajuku");
      await expectText(page, "#bks .sheet-top span", "Booking");
      await expectText(page, "#bks .rv-stub", "12:30");
      await expectText(page, "#bks .rv-l", "Sat Dec 12 · 12:30");
      await expectText(page, "#bks .bks-t", "Lunch in Harajuku");
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#bks .bks-f > div")].map((d) => [d.querySelector("dt").textContent, d.querySelector("dd").textContent])), [["Booking ref", "TEST-1230"], ["Name", "SAM"]]);
      assert.equal(await page.locator("#bks .bks-say b").count(), 0, "the sentence for staff is English only");
      await expectText(page, "#bks .bks-say span", "We have a booking at 12:30 under SAM.");
      await expectText(page, "#bks .bks-cap", "Confirmation, 2 pagesTap to enlarge");
      await pagesDrawn(page, 2);
      await expectText(page, "#bks .bks-kept", "On this phone. Works with no signal.");
      assert.deepEqual(await noSideways(page), { doc: true, rail: true, sheet: [] });
      await shot(page, "1A-sheet-" + size.tag);
      if (size.mobile === false) {
        const box = await page.evaluate(() => ({ s: document.getElementById("bks").getBoundingClientRect().right, d: document.getElementById("vDays").getBoundingClientRect().right }));
        assert.ok(box.s <= box.d + 1, "the sheet stands over the Days pane");
      }
      await page.keyboard.press("Escape");
      await sheetDown(page);
      assert.equal(await focusIs(page, sp(LUNCH) + " .r-bk"), true, "focus back on the slip");

      // Sky: Show ticket, then the slip right under it.
      await openStop(page, SKY);
      assert.deepEqual((await parts(page, SKY)).filter((c) => c === "sp-tk" || c === "r-bk"), ["sp-tk", "r-bk"]); // Show ticket stands in the ticket's box
      assert.equal(await page.evaluate((s) => !!document.querySelector(s + " .sp-tk + .r-bk"), sp(SKY)), true, "the slip right under Show ticket");
      await expectText(page, sp(SKY) + " .r-bk", "BookingTEST-30011 page ›");
      await expectText(page, sp(SKY) + " .r-tk", /^Show ticket/);
      await shot(page, "1A-sky-open-" + size.tag);

      // Dinner: a number alone is a booking: the slip with the number, no pages, Text only.
      await openStop(page, DINNER);
      assert.equal(await page.evaluate((s) => document.querySelectorAll(s + " .r-tk").length, sp(DINNER)), 0);
      await expectText(page, sp(DINNER) + " .r-bk", "BookingTEST6K›");
      await page.click(sp(DINNER) + " .r-bk");
      await sheetUp(page);
      assert.equal(await page.locator("#bks .bks-say b").count(), 0, "English only");
      await expectText(page, "#bks .bks-say span", "We have a booking for 3 at 19:00 under SAM.");
      assert.equal(await page.evaluate(() => document.querySelectorAll("#bks .bks-cap, #bks .bks-pages").length), 0, "no pages");
      await expectText(page, "#bks .bks-kept", "Text only, always on this phone.");
      await page.click("#bksDone");
      await sheetDown(page);
      assert.equal(await focusIs(page, sp(DINNER) + " .r-bk"), true);
      void backend;
    },
  });
}

// Its own cases, so their result does not hang on anything checked before the sheet opens above.
for (const size of SIZES) {
  cases.push({
    name: size.tag + ": over the open booking sheet, no next ticket or Show ticket key of Days or the stop's page is seen or tapped",
    viewport: size.viewport,
    ...(size.mobile === false ? { mobile: false } : {}),
    async run({ page }) {
      const backend = await booked();
      await ready(page, { backend });
      await allKept(page);
      await openStop(page, LUNCH);
      await page.click(sp(LUNCH) + " .r-bk");
      await sheetUp(page);
      // What a point on each would hit is the sheet or its scrim. Those on Days are inert too, under the stop's page.
      const behind = await page.evaluate(() => [...document.querySelectorAll("#rail .tk-nt, #rail .r-k-tk, #stopPage .r-tk")].map((k) => {
        const r = k.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        const hit = r.width && x >= 0 && y >= 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null;
        return { key: k.className, days: !!k.closest("#rail"), inert: !!k.closest("[inert]"), over: !!hit && !hit.closest("#bks, #bksScrim") };
      }));
      assert.ok(behind.some((b) => b.days), "Days has a next-ticket key behind to look for");
      assert.deepEqual(behind.filter((b) => b.over || (b.days && !b.inert)), [], "none of them over the sheet, none on Days in reach");
    },
  });
}

// Its own case: the box round a past stop's booking line is part of the mark, grey with its words.
cases.push({
  name: "on a stop gone by the booking mark's box is ruled grey too, as its words are",
  viewport: SIZES[0].viewport,
  async run({ page }) {
    const backend = await booked();
    await ready(page, { backend });
    const box = await page.evaluate((s) => {
      const row = document.querySelector(s);
      const probe = row.appendChild(document.createElement("span"));
      probe.style.color = "var(--done)";
      const done = getComputedStyle(probe).color;
      probe.remove();
      const m = getComputedStyle(row.querySelector(".tk-mark"));
      return { done: row.classList.contains("is-done"), ruled: parseFloat(m.borderTopWidth) > 0, grey: m.borderTopColor === done };
    }, row(LUNCH));
    assert.deepEqual(box, { done: true, ruled: true, grey: true });
  },
});

cases.push({
  name: "with no signal the sheet's pages draw from the keep; a page enlarges alone; Back gives focus to it and the sheet stays; the scrim closes the sheet",
  viewport: SIZES[0].viewport,
  async run({ page }) {
    const backend = await booked();
    await ready(page, { backend });
    await allKept(page);
    backend.failWith = "network";
    await page.evaluate(() => globalThis.__matTest.store.checkRev().catch(() => {}));
    await until(() => page.evaluate(() => globalThis.__matTest.store.state.online === false), "the phone knows it has no signal");
    const asked = backend.requests.filter((b) => b.action === "ticket").length;
    await openStop(page, LUNCH);
    await page.click(sp(LUNCH) + " .r-bk");
    await sheetUp(page);
    await pagesDrawn(page, 2);
    assert.equal(backend.requests.filter((b) => b.action === "ticket").length, asked, "nothing asked: from the keep");
    await expectText(page, "#bks .bks-kept", "On this phone. Works with no signal.");
    // A page enlarges on its own, over the sheet.
    await page.click("#bks .bks-pages .can-zoom >> nth=1");
    await until(() => page.evaluate(() => { const z = document.querySelector("#tix .zoom img"); return !!z && z.naturalWidth > 0 && !document.getElementById("tix").hidden; }), "the page is enlarged");
    assert.equal(await page.evaluate(() => document.querySelector("#tix .zoom img").alt), "Page 2 of 2");
    assert.equal(await page.evaluate(() => !!document.querySelector("#tix .tstub")), false, "no stub: the page alone");
    // Fitted to the screen's width (#167): never wider, nothing sideways.
    assert.deepEqual(await page.evaluate(() => {
      const z = document.querySelector("#tix .zoom");
      const r = z.querySelector("img").getBoundingClientRect();
      return { fits: r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && Math.abs(r.width - z.clientWidth) <= 1, sideways: z.scrollWidth > z.clientWidth };
    }), { fits: true, sideways: false });
    await shot(page, "1A-page-zoom-393");
    // Escape puts the page back and leaves the sheet up; focus on the page.
    await page.keyboard.press("Escape");
    await until(() => page.evaluate(() => document.getElementById("tix").hidden), "the page goes");
    assert.equal(await page.evaluate(() => document.getElementById("bks").classList.contains("is-open")), true, "the sheet stays");
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.dataset.id), await page.evaluate(() => document.querySelectorAll("#bks .bks-pages .can-zoom")[1].dataset.id));
    // Enter on a page enlarges it too; Back puts it back.
    await page.keyboard.press("Enter");
    await until(() => page.evaluate(() => !document.getElementById("tix").hidden), "enlarged again");
    await page.click("#tix .zoom-x");
    await until(() => page.evaluate(() => document.getElementById("tix").hidden), "Back puts it back");
    assert.equal(await page.evaluate(() => document.getElementById("bks").classList.contains("is-open")), true);
    // A page enlarged alone goes when its picture is removed (review M6).
    backend.failWith = null;
    await page.evaluate(() => globalThis.__matTest.store.checkRev().catch(() => {}));
    await until(() => page.evaluate(() => globalThis.__matTest.store.state.online !== false), "signal is back");
    await page.click("#bks .bks-pages .can-zoom >> nth=0");
    await until(() => page.evaluate(() => !document.getElementById("tix").hidden), "enlarged");
    const first = await page.evaluate(() => document.querySelectorAll("#bks .bks-pages .can-zoom")[0].dataset.id);
    await page.evaluate((id) => globalThis.__matTest.store.removeTicket(id), first);
    await until(() => page.evaluate(() => document.getElementById("tix").hidden), "the enlarged page goes with its picture");
    // The scrim closes the sheet (tapped between the undo bar, now at the top, and the sheet).
    // Both are still moving just after the removal (the bar slides in, the sheet settles to
    // one page), so the gap is measured only once the sheet is at rest and the two edges
    // read the same on two looks in a row (gate v51, 2026-11-29: a tap aimed mid-slide missed).
    await atRest(page, "#bks", { message: "the booking sheet settles after the removal" });
    let y = null;
    await until(async () => {
      const g = await page.evaluate(() => [document.getElementById("ubar").getBoundingClientRect().bottom, document.getElementById("bks").getBoundingClientRect().top]);
      const ok = y && y[0] === g[0] && y[1] === g[1] && g[1] - g[0] > 20;
      y = g;
      return ok;
    }, "the undo bar and the sheet stand still, with scrim between them");
    y = (y[0] + y[1]) / 2;
    await page.mouse.click(200, y);
    await sheetDown(page);
  },
});

cases.push({
  name: "the stub of a stop with both shows only the codes (Ticket, three people), never the booking page",
  viewport: SIZES[0].viewport,
  async run({ page }) {
    const backend = await booked();
    await ready(page, { backend, me: "Aron" });
    await allKept(page);
    await openStop(page, SKY);
    await page.dispatchEvent(sp(SKY) + " .r-tk", "click");
    await until(() => page.evaluate(() => !document.getElementById("tix").hidden && !!document.querySelector("#tix .tstub")), "the stub is up");
    assert.equal(await page.evaluate(() => document.querySelectorAll("#tix .stub-code").length), 3, "three codes, no booking page");
    await expectText(page, "#tix .stub-k > span:first-child", "Ticket");
    assert.equal(await page.evaluate(() => document.querySelectorAll("#tix .ref-big").length), 0);
    await expectText(page, "#tix .facts", /TEST-3001/);
    const booking = backend.fake.tables.Tickets.find((r) => r.stop === SKY && r.role === "booking").id;
    assert.equal(await page.evaluate((id) => !!document.querySelector('#tix [data-id="' + id + '"]'), booking), false);
  },
});

cases.push({
  name: "the Tickets key does not count bookings: today's only ticket still to come is Sky",
  viewport: SIZES[0].viewport,
  async run({ page }) {
    const backend = await booked();
    await ready(page, { backend });
    // Still to come today: Sky (ticket) and dinner (a number alone, a booking). Only Sky counts.
    await expectText(page, "#ticketsN", "1");
    assert.equal(await page.getAttribute("#ticketsBtn", "aria-label"), "Tickets, 1 still to come today");
    await page.click("#ticketsBtn");
    await until(() => page.evaluate(() => document.getElementById("vTickets").classList.contains("is-active")), "the Tickets tab");
    // Version 15 names the next booking over the ticket: lunch at 12:30, begun and not two hours old. It is that block
    // alone, never a ticket: in no pocket, not the window, not counted; dinner (TEST6K) waits its turn.
    const r = await page.evaluate(() => {
      const c = document.querySelector("#vTickets .pc-case");
      return { foils: [...c.querySelectorAll(":scope > .pc-foil")].slice(0, 2).map((f) => f.textContent), booking: [...c.querySelectorAll(".pc-none b")].map((b) => b.textContent),
        tickets: document.querySelector("#pcWin").innerText + [...c.querySelectorAll(".pc-slots")].map((n) => n.innerText).join(" "), words: c.innerText };
    });
    assert.deepEqual(r.foils, ["Next bookingToday", "Next ticketToday · 1 left"]);
    assert.deepEqual(r.booking, ["Lunch in Harajuku"]);
    assert.equal(/Lunch in Harajuku|TEST-1230/.test(r.tickets), false, "no booking among the tickets");
    assert.equal(/TEST6K/.test(r.words), false, "one booking at a time");
  },
});

cases.push({
  name: "in Edit: a tap on Booking on a picture already on the stop marks it at once; Undo puts it back",
  viewport: { width: 375, height: 812 }, // the session asked for a 375 px picture of this part
  async run({ page }) {
    const backend = await booked();
    await ready(page, { backend });
    await allKept(page);
    await openStop(page, MEIJI);
    await page.dispatchEvent(sp(MEIJI) + " .r-edit", "click");
    await atRest(page, "#stop", { message: "the stop sheet opens" });
    await expectText(page, "#stTix .tkp-h", /^Ticket or booking/);
    const pill = (v) => "#stTix .tkp-have .file .file-role [data-setrole$='|" + v + "']";
    assert.equal(await page.getAttribute(pill(""), "aria-pressed"), "true", "a ticket by default");
    assert.deepEqual(await short44(page, "#stTix .file-role button, #stTix .tkp-later button"), [], "every pill 44 px to touch");
    await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: "center" }), "#stTix .tkp-have");
    await shot(page, "1A-edit-have-375");
    await page.click(pill("booking"));
    await until(() => backend.fake.tables.Tickets.find((r) => r.stop === MEIJI).role === "booking", "marked a booking on the backend");
    await expectText(page, "#ubarT", "Made a booking.");
    await until(async () => (await page.getAttribute(pill("booking"), "aria-pressed")) === "true", "the pill follows");
    await page.click("#ubarU");
    await until(() => backend.fake.tables.Tickets.find((r) => r.stop === MEIJI).role === "", "Undo puts it back");
    assert.equal(backend.fake.tables.Tickets.find((r) => r.stop === MEIJI).gone, "", "still on the stop");
    await until(async () => (await page.getAttribute(pill(""), "aria-pressed")) === "true", "a ticket again");
    // With no signal the pills are off, as Remove is (review M2).
    backend.failWith = "network";
    await page.evaluate(() => globalThis.__matTest.store.checkRev().catch(() => {}));
    await until(() => page.evaluate((s) => document.querySelector(s).disabled, pill("booking")), "the pill is off with no signal");
    backend.failWith = null;
  },
});

cases.push({
  name: "in Edit: a picked file marked Booking loses its For row and is sent as a booking, on a second page",
  viewport: { width: 375, height: 812 }, // the session asked for a 375 px picture of this part
  async run({ page, newPhone }) {
    const backend = await booked();
    await ready(page, { backend });
    await openStop(page, SKY);
    await page.dispatchEvent(sp(SKY) + " .r-edit", "click");
    await atRest(page, "#stop", { message: "the stop sheet opens" });
    await page.setInputFiles("#stTkFile", [{ name: "confirmation.png", mimeType: "image/png", buffer: pngBytes(300, 424, 81) }]);
    await until(() => page.evaluate(() => document.querySelectorAll("#stTix .tkp-picked .file").length === 1), "picked");
    const pickedRow = "#stTix .tkp-picked .file";
    assert.equal(await page.evaluate((s) => document.querySelectorAll(s + " .file-for").length, pickedRow), 2, "For and This is");
    await page.click(pickedRow + " [data-role$='|booking']");
    assert.equal(await page.evaluate((s) => document.querySelectorAll(s + " .file-for:not(.file-role)").length, pickedRow), 0, "no For row for a booking");
    assert.equal(await page.getAttribute(pickedRow + " [data-role$='|booking']", "aria-pressed"), "true");
    assert.deepEqual(await short44(page, "#stTix .file-for button"), [], "every pill 44 px to touch, the For row's too");
    await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: "center" }), pickedRow);
    await shot(page, "1A-edit-picked-375");
    await page.dispatchEvent("#stSave", "click");
    await atRest(page, "#stop", { open: false, timeout: 15000, message: "the sheet closes" });
    const rows = backend.fake.tables.Tickets.filter((r) => r.stop === SKY && r.role === "booking" && r.gone === "");
    assert.deepEqual(rows.map((r) => [r.page, r.who, r.seat]), [["1", "", ""], ["2", "", ""]], "a second booking page");
    await openStop(page, SKY);
    await expectText(page, sp(SKY) + " .r-bk", /2 pages ›$|needs signal ›$/);
    // Another phone sees it as a booking.
    const other = await newPhone();
    await ready(other, { backend, me: "Tess" });
    await openStop(other, SKY);
    await until(async () => /TEST-3001/.test(await text(other, sp(SKY) + " .r-bk")), "the slip on the other phone");
    await until(async () => /2 pages ›$/.test(await text(other, sp(SKY) + " .r-bk")), "with its two pages", 10000);
  },
});

// ---------- a real ticket still to come (slice 3): dinner stands in for the flight ----------

for (const size of [SIZES[0], SIZES[1]]) {
  cases.push({
    name: size.tag + ": a ticket still to come: its words, the empty place and its sentence, then the slip; no Show ticket; the empty place opens Edit at the Ticket part",
    viewport: size.viewport,
    async run({ page }) {
      const backend = await booked();
      assert.equal((await as(backend, "updateStop", { id: DINNER, patch: { tkLater: "boarding" } })).ok, true);
      await ready(page, { backend });
      await expectText(page, row(DINNER) + " .tk-mark", "Boarding pass comes at check-in");
      assert.equal(await page.evaluate((s) => document.querySelector(s + " .tk-mark b"), row(DINNER)), null, "the words alone, no box");
      await openStop(page, DINNER);
      assert.equal(await page.evaluate((s) => document.querySelectorAll(s + " .r-tk").length, sp(DINNER)), 0);
      await expectText(page, sp(DINNER) + " .r-tk0", "Boarding passNot yet");
      assert.equal(await page.getAttribute(sp(DINNER) + " .r-tk0", "aria-label"), "Boarding pass, not issued yet. Add it");
      await expectText(page, sp(DINNER) + " .r-tk0n", "It comes from the airline’s app when you check in. Add it here then, and this becomes Show ticket.");
      assert.deepEqual((await parts(page, DINNER)).filter((c) => /^(r-tk0|r-tk0n|r-bk|sp-tk)$/.test(c)), ["r-tk0", "r-tk0n", "r-bk"]);
      await expectText(page, sp(DINNER) + " .r-bk", "BookingTEST6K›");
      assert.ok((await page.evaluate((s) => document.querySelector(s + " .r-tk0").getBoundingClientRect().height, sp(DINNER))) >= 44);
      assert.equal(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), true);
      await shot(page, "1A-flight-" + size.tag);
      // The empty place opens the stop's Edit sheet at its Ticket part.
      await page.click(sp(DINNER) + " .r-tk0");
      await atRest(page, "#stop", { message: "the stop sheet opens" });
      const at = await page.evaluate(() => {
        const s = document.getElementById("stop").getBoundingClientRect();
        const t = document.getElementById("stTix").getBoundingClientRect();
        return { inView: t.top >= s.top - 1 && t.top < s.bottom - 40, scrolled: document.getElementById("stop").scrollTop > 0 };
      });
      assert.deepEqual(at, { inView: true, scrolled: true }, "scrolled to the Ticket part");
      assert.equal(await page.getAttribute("#stTix [data-later='boarding']", "aria-pressed"), "true");
      await expectText(page, "#stTix .tkp-later", /^Real ticket still to come\? NoBoarding passCollect thereLater$/);
      await page.click("#stDone");
      await atRest(page, "#stop", { open: false });
    },
  });
}

cases.push({
  name: "a ticket still to come is set and cleared from the pills, and once a picture is added as a ticket the row reads Show ticket (tk_later kept, ignored)",
  viewport: { width: 375, height: 812 },
  async run({ page }) {
    const backend = await booked();
    await ready(page, { backend });
    const editDinner = async () => {
      await openStop(page, DINNER);
      await page.dispatchEvent(sp(DINNER) + " .r-edit", "click");
      await atRest(page, "#stop", { message: "the stop sheet opens" });
    };
    const save = async () => {
      await page.dispatchEvent("#stSave", "click");
      await atRest(page, "#stop", { open: false, timeout: 15000, message: "the sheet closes" });
    };
    const dinnerRow = () => backend.fake.tables.Stops.find((s) => s.id === DINNER);
    await editDinner();
    assert.equal(await page.getAttribute("#stTix [data-later='']", "aria-pressed"), "true", "No by default");
    await page.click("#stTix [data-later='pickup']");
    await save();
    await until(() => dinnerRow().tk_later === "pickup", "saved");
    await expectText(page, row(DINNER) + " .tk-mark", "Ticket is collected there");
    await openStop(page, DINNER);
    await expectText(page, sp(DINNER) + " .r-tk0", "Ticket to collectNot yet");
    await expectText(page, sp(DINNER) + " .r-tk0n", "You collect it there, with the booking below.");
    // Cleared: a number alone again.
    await editDinner();
    await page.click("#stTix [data-later='']");
    await save();
    await until(() => dinnerRow().tk_later === "", "cleared");
    await expectText(page, row(DINNER) + " .tk-mark", "Booked · TEST6K");
    // Later, then a picture added as a ticket: Show ticket, no empty place; tk_later is kept.
    await editDinner();
    await page.click("#stTix [data-later='later']");
    await save();
    await until(() => dinnerRow().tk_later === "later", "set to later");
    await expectText(page, row(DINNER) + " .tk-mark", "Ticket still to come");
    await editDinner();
    await page.setInputFiles("#stTkFile", [{ name: "ticket.png", mimeType: "image/png", buffer: pngBytes(300, 300, 91) }]);
    await until(() => page.evaluate(() => document.querySelectorAll("#stTix .tkp-picked .file").length === 1), "picked");
    await save();
    await until(() => backend.fake.tables.Tickets.some((r) => r.stop === DINNER && r.role === "" && r.gone === ""), "the ticket is saved");
    await openStop(page, DINNER);
    await until(() => page.evaluate((s) => !!document.querySelector(s + " .r-tk"), sp(DINNER)), "Show ticket");
    assert.equal(await page.evaluate((s) => document.querySelectorAll(s + " .r-tk0, " + s + " .r-tk0n").length, sp(DINNER)), 0, "no empty place");
    assert.equal(dinnerRow().tk_later, "later", "kept, not cleared");
  },
});

cases.push({
  name: "a booking for one traveller says whose on another's phone, on the row, the stop's page and the sheet; on their own it reads Booked",
  viewport: SIZES[1].viewport,
  async run({ page, newPhone }) {
    const backend = await booked();
    await as(backend, "updateStop", { id: DINNER, patch: { tkPeople: "Aron" } });
    await ready(page, { backend, own: "Mika" });
    await expectText(page, row(DINNER) + " .tk-mark", "Aron’s booking · TEST6K");
    await openStop(page, DINNER);
    await expectText(page, sp(DINNER) + " .r-bk", "Aron’s bookingTEST6K›");
    assert.equal(await page.getAttribute(sp(DINNER) + " .r-bk", "aria-label"), "Aron’s booking, reference TEST6K. Open");
    await expectText(page, sp(DINNER) + " .r-tk0n", "This is Aron’s booking. Yours is in your own email.");
    await page.click(sp(DINNER) + " .r-bk");
    await sheetUp(page);
    await expectText(page, "#bks .r-tk0n", "This is Aron’s booking. Yours is in your own email.");
    assert.deepEqual(await noSideways(page), { doc: true, rail: true, sheet: [] });

    const own = await newPhone();
    await ready(own, { backend, own: "Aron" });
    await expectText(own, row(DINNER) + " .tk-mark", "Booked · TEST6K");
    await openStop(own, DINNER);
    await expectText(own, sp(DINNER) + " .r-bk", "BookingTEST6K›");
    assert.equal(await own.evaluate((s) => document.querySelectorAll(s + " .r-tk0n").length, sp(DINNER)), 0);
  },
});

module.exports = cases;
