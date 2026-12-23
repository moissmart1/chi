/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// Papers for the whole trip (issue #94, the owner's pick B, Documents): the slip behind
// the pass case opens a sheet of the reservation pad listing the papers as
// ledger rows; ＋ Add a paper opens the paper's sheet (kind, name, note, its
// pictures); a paper with pictures is held up as a stub, with no signal too;
// Edit, Remove (two taps) and Undo; before the trip, You's Documents row
// (fix round 1: the Before key stays); 320 px. It is 13:20 on Sat Dec 12 in Chicago unless a case
// says otherwise. Every paper, note and picture here is made up (pictures
// drawn by tests/e2e/pictures.cjs).

const assert = require("node:assert/strict");
const fs = require("node:fs");
const { WITH_PLAN, NOON12, makeBackend, open, advance, until, atRest, expectText, visible, touchBoxes } = require("./helpers.cjs");
const { png, pngBytes } = require("./pictures.cjs");

const SHOTS = process.env.MAT_TAB_SHOTS || "";
const KEY = "test-key";
const file = (name, mimeType, buffer) => ({ name, mimeType, buffer });
const BEFORE = Date.parse("2037-11-30T12:00:00-06:00");

async function shot(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || (a.effect && a.effect.getTiming().iterations === Infinity)), null, { timeout: 2000 }).catch(() => {});
  await page.screenshot({ path: SHOTS + "/" + name });
}

// The planner's Before list (made up), for the cases before the trip.
const BHEAD = ["#", "Item", "Who", "Book by", "Status", "Notes", "Booking link"];
const CHEAD = ["#", "Date / time", "Agent / session", "Tab", "Cell(s)", "Item", "Old value", "New value", "Why", "Proof / source", "Verified?"];
const ITEMS = [{ "#": 1, Item: "Made-up snow park bus", "Book by": "2037-12-14", Status: "Not booked" }];

// A backend with the plan; papers: [{ id, kind, title, note, pics: [{ who, page }] }] added by Mika;
// before: the planner's Before list pulled.
async function papersBackend({ nowMs = NOON12, papers = [], before = false } = {}) {
  const seed = JSON.parse(JSON.stringify(WITH_PLAN));
  if (before) {
    seed.plannerId = "fakePlannerSheet_papers";
    seed.plannerTabs = { "Book Now": [["Before we go: bookings"], BHEAD, ...ITEMS.map((o) => BHEAD.map((h) => (o[h] === undefined ? "" : o[h])))], "Change Log": [CHEAD] };
  }
  const backend = makeBackend(seed, { now: nowMs - 300000 });
  const as = (action, args, actor = "Mika") => backend.fake({ key: KEY, actor, action, args });
  if (before) assert.equal((await as("syncTodos", {}, "Mika")).ok, true);
  let n = 0;
  for (const p of papers) {
    const r = await as("addPaper", { paper: { id: p.id, kind: p.kind, title: p.title, note: p.note || "" } });
    assert.equal(r.ok, true, r.message);
    for (const pic of p.pics || []) {
      const t = await as("addTicket", { ticket: { id: "papic" + String(++n).padStart(7, "0"), paper: p.id, who: pic.who || "", seat: "", page: pic.page || 1, mime: "image/png", w: 300, h: 300, data: png(300, 300, 60 + n) } });
      assert.equal(t.ok, true, t.message);
    }
  }
  backend.now = nowMs;
  backend.requests.length = 0;
  backend.call = as;
  return backend;
}

async function ready(page, { backend, nowMs = NOON12 } = {}) {
  await open(page, { backend, nowMs, tab: "days" });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .tk").length > 0), "the tickets draw");
  return backend;
}
async function goTickets(page) {
  await until(() => visible(page, "#ticketsBtn"), "the Tickets key is in the bar");
  await page.click("#ticketsBtn");
  await until(() => page.evaluate(() => document.getElementById("vTickets").classList.contains("is-active") && !!document.querySelector("#vTickets .pc-case")), "the pass case shows");
}
async function openPapers(page) {
  await until(() => visible(page, "#ppSlip"), "the Documents slip");
  await page.click("#ppSlip");
  await atRest(page, "#papers", { message: "the papers sheet opens" });
}
const rows = (page) => page.evaluate(() => [...document.querySelectorAll("#papers .pp-r")].map((r) => r.textContent));
const stubUp = (page) => until(() => page.evaluate(() => !document.getElementById("tix").hidden && !!document.querySelector("#tix .tstub.is-doc")), "the paper is held up");
const noSideways = (page) => page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth);

module.exports = [
  {
    name: "the Documents slip and the papers sheet: add an eSIM with one picture for Aron; its row; held up with the backend unreachable",
    async run({ page }) {
      const backend = await ready(page, { backend: await papersBackend() });
      await goTickets(page);
      await expectText(page, "#ppSlip", "Documents for the whole tripOpen");
      assert.equal(await page.getAttribute("#ppSlip", "aria-label"), "Documents for the whole trip, none yet. Open");
      // Not a pocket in the case (look B): the papers live behind it.
      assert.equal(await page.evaluate(() => !!document.querySelector('#vTickets [data-pocket="papers"]')), false);
      await openPapers(page);
      await expectText(page, "#papers .ck-sec", "For the whole trip, not for one day");
      assert.deepEqual(await rows(page), []);
      await expectText(page, "#papers .ck-foot", "Kept on this phone like any ticket. Opens with no signal.");
      // ＋ Add a paper: its sheet over the papers sheet.
      await page.click("#papersAdd");
      // Version 14: Save prints in today's ink, as on the stop and stay forms, never the sepia fallback.
      const inks = await page.evaluate(() => { const q = document.getElementById("paperSheet"); const probe = document.createElement("i"); probe.style.background = "var(--accent)"; q.append(probe); const r = [q.style.getPropertyValue("--spot"), getComputedStyle(q.querySelector(".st-save")).backgroundColor, getComputedStyle(probe).backgroundColor]; probe.remove(); return r; });
      assert.ok(inks[0], "the form has today's ink");
      assert.notEqual(inks[1], inks[2], "Save is not the sepia");
      await atRest(page, "#paperSheet", { message: "the paper's sheet opens" });
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#ppKinds button")].map((b) => [b.textContent, b.getAttribute("aria-pressed")])), [["Insurance", "false"], ["eSIM", "true"], ["Transit pass", "false"], ["Passport copy", "false"], ["Other", "false"]]);
      assert.equal(await page.inputValue("#ppTitle"), "eSIM");
      // The name follows the kind until it is typed in.
      await page.click('#ppKinds [data-kind="insurance"]');
      assert.equal(await page.inputValue("#ppTitle"), "Travel insurance");
      await page.click('#ppKinds [data-kind="esim"]');
      assert.equal(await page.inputValue("#ppTitle"), "eSIM");
      await page.fill("#ppNote", "Scan it when we land");
      await expectText(page, "#paperSheet .pp-who", "Every phone on the trip keeps these. Add only what you’d show the others.");
      await page.setInputFiles("#ppTkFile", [file("esim.png", "image/png", pngBytes(300, 300, 44))]);
      await until(() => page.evaluate(() => !!document.querySelector('#paperSheet [data-for$="|Aron"]')), "the picture is picked");
      await page.click('#paperSheet [data-for$="|Aron"]');
      await shot(page, "94-sheet.png");
      await page.click("#ppSave");
      await atRest(page, "#paperSheet", { open: false, message: "saved, the paper's sheet closes" });
      const added = backend.requests.find((b) => b.action === "addPaper");
      assert.deepEqual({ ...added.args.paper, id: "" }, { kind: "esim", title: "eSIM", note: "Scan it when we land", id: "" });
      const pic = backend.fake.tables.Tickets.find((r) => r.paper === added.args.paper.id);
      assert.deepEqual([pic.who, pic.stop, pic.stay], ["Aron", "", ""]);
      // Its row in the papers sheet, still open under it.
      await until(async () => /^eSIMeSIMScan it when we land · 1 code/.test((await rows(page))[0]), "the row's words");
      await expectText(page, "#papers .ck-sec em", "1 on this phone", 10000);
      assert.equal(await page.getAttribute("#papers .pp-r", "aria-label"), "Document: eSIM, 1 code, on this phone, none for you yet");
      await shot(page, "94-list.png");
      await page.click("#papersDone");
      await atRest(page, "#papers", { open: false });
      await expectText(page, "#ppSlip", "Documents for the whole trip · 1Open");
      assert.equal(await page.evaluate(() => document.activeElement.id), "ppSlip", "focus back on the slip");
      // Held up with no signal: the picture is on this phone.
      backend.failWith = "network";
      await page.context().setOffline(true);
      await openPapers(page);
      await page.click("#papers .pp-r");
      await stubUp(page);
      await expectText(page, "#tix .oa-top span", "Document · whole trip");
      // Aron's code alone, on Mika's phone: the band says whose (#142, the owner's pick A).
      await expectText(page, "#tix .stub-band", "ARON’S CODENot yours");
      await expectText(page, "#tix .stub-k", "eSIM");
      await expectText(page, "#tix .stub-t", "eSIM");
      await expectText(page, "#tix .stub-w", "Scan it when we land");
      await expectText(page, "#tix .stub-foot", /Good for the whole trip$/);
      await until(() => page.evaluate(() => {
        const img = document.querySelector("#tix .stub-code img");
        return img && img.complete && img.naturalWidth > 0;
      }), "the picture shows with no signal");
      await shot(page, "94-stub.png");
      await page.click("#tix [data-close]");
      await until(() => page.evaluate(() => document.getElementById("tix").hidden), "the stub goes");
      assert.equal(await page.evaluate(() => document.activeElement.classList.contains("pp-r")), true, "focus back on the row");
      await page.context().setOffline(false);
    },
  },
  {
    name: "Aron's own paper reads Yours; edit its note from the stub; remove it with two taps and Undo on the bar",
    async run({ page }) {
      const backend = await papersBackend({ papers: [{ id: "paperESIM001", kind: "esim", title: "eSIM", note: "Scan it when we land", pics: [{ who: "Mika" }] }, { id: "paperINS0001", kind: "insurance", title: "Travel insurance", note: "Policy TEST-2048", pics: [{ page: 1 }, { page: 2 }] }] });
      await ready(page, { backend });
      await goTickets(page);
      await expectText(page, "#ppSlip", "Documents for the whole trip · 2Open");
      await openPapers(page);
      await until(async () => (await rows(page)).length === 2, "two rows");
      await until(async () => (await rows(page))[0].includes("Yours") && (await rows(page))[1].includes("All of us"), "whose each is", 10000);
      assert.match((await rows(page))[1], /^InsuranceTravel insurancePolicy TEST-2048 · 2 pages/);
      // From the stub, Edit opens its sheet.
      await page.click('#papers .pp-r[data-id="paperESIM001"]');
      await stubUp(page);
      await page.click("#tix .stub-ed button");
      await atRest(page, "#paperSheet", { message: "Edit opens its sheet" });
      assert.equal(await page.inputValue("#ppNote"), "Scan it when we land");
      await page.fill("#ppNote", "Needs Wi-Fi once");
      await page.click("#ppSave");
      await atRest(page, "#paperSheet", { open: false });
      assert.deepEqual(backend.requests.find((b) => b.action === "updatePaper").args, { id: "paperESIM001", patch: { note: "Needs Wi-Fi once" } });
      await until(async () => (await rows(page))[0].includes("Needs Wi-Fi once"), "the row's new note");
      // Escape on the paper's sheet closes that sheet only: the papers sheet stays.
      await page.click('#papers .pp-r[data-id="paperINS0001"]');
      await stubUp(page);
      await page.click("#tix .stub-ed button");
      await atRest(page, "#paperSheet");
      await page.keyboard.press("Escape");
      await atRest(page, "#paperSheet", { open: false });
      assert.equal(await page.evaluate(() => document.getElementById("papers").classList.contains("is-open")), true, "the papers sheet is still up");
      // Remove: the first tap asks, the second removes; Undo on the bar brings it back.
      await page.click('#papers .pp-r[data-id="paperESIM001"]');
      await stubUp(page);
      await page.click("#tix .stub-ed button");
      await atRest(page, "#paperSheet");
      await page.click("#ppDel");
      await expectText(page, "#ppDel", "Tap again to delete");
      assert.equal(backend.requests.filter((b) => b.action === "removePaper").length, 0);
      await page.click("#ppDel");
      await atRest(page, "#paperSheet", { open: false });
      await until(async () => (await rows(page)).length === 1, "the row goes");
      await expectText(page, "#ubarT", "Removed eSIM.");
      await page.click("#ubarU");
      await until(async () => (await rows(page)).length === 2, "Undo brings it back", 10000);
      assert.equal(backend.fake.tables.Papers.find((r) => r.id === "paperESIM001").deleted_at, "");
      const h = (await backend.call("history", {})).data.entries.map((e) => e.summary);
      assert.deepEqual(h.slice(0, 3), ["undid: removed a paper: eSIM", "removed a paper: eSIM", "changed a paper: eSIM"]);
    },
  },
  {
    // A field tells of its change as it loses the focus, in the middle of the tap: keys drawn again there lose it.
    name: "after typing in a document's fields the first tap works: a kind key, Delete, Save",
    async run({ page }) {
      const backend = await papersBackend({ papers: [{ id: "paperESIM001", kind: "esim", title: "eSIM", note: "Scan it when we land", pics: [{ who: "Mika" }] }] });
      await ready(page, { backend });
      await goTickets(page);
      await openPapers(page);
      await page.click('#papers .pp-r[data-id="paperESIM001"]');
      await stubUp(page);
      await page.click("#tix .stub-ed button");
      await atRest(page, "#paperSheet", { message: "Edit opens its sheet" });
      await page.fill("#ppNote", "One");
      await page.click('#ppKinds [data-kind="pass"]');
      assert.equal(await page.evaluate(() => document.querySelector("#ppKinds .is-on").dataset.kind), "pass", "the kind is picked");
      await page.fill("#ppNote", "Two");
      await page.click("#ppDel");
      await expectText(page, "#ppDel", "Tap again to delete");
      await page.fill("#ppNote", "Three");
      await expectText(page, "#ppDel", "Delete");
      await page.click("#ppSave");
      await atRest(page, "#paperSheet", { open: false });
      assert.deepEqual(backend.requests.filter((b) => b.action === "updatePaper").map((b) => b.args.patch.note), ["Three"], "sent once");
    },
  },
  {
    name: "fix 1: before the trip papers are in You (Documents, next to Add tickets); adding the first one leaves the Before key and brings no Tickets key",
    async run({ page }) {
      const backend = await papersBackend({ nowMs: BEFORE, before: true });
      await ready(page, { backend, nowMs: BEFORE });
      await until(() => visible(page, "#beforeBtn"), "Before is in the bar");
      assert.equal(await visible(page, "#ticketsBtn"), false);
      await page.click("#youBtn");
      await until(() => visible(page, "#setPapers"), "You shows the Papers row");
      await expectText(page, "#setPapers", "DocumentsInsurance, eSIM, transit passOpen");
      const ids = await page.$$eval("#you .set-r", (els) => els.map((e) => e.id));
      // Papers sits in the add group under Add tickets; the owner's Take from the planner (#157) may sit between them.
      const between = ids.slice(ids.indexOf("setBulk") + 1, ids.indexOf("setPapers"));
      assert.ok(ids.indexOf("setBulk") >= 0 && ids.indexOf("setPapers") > ids.indexOf("setBulk"), "Papers comes after Add tickets");
      assert.deepEqual(between.filter((id) => id !== "setPlanTake"), [], "nothing but Take from the planner between Add tickets and Papers");
      await page.click("#setPapers");
      await atRest(page, "#papers", { message: "the papers sheet opens from You" });
      await page.click("#papersAdd");
      await atRest(page, "#paperSheet");
      await page.click('#ppKinds [data-kind="pass"]');
      await page.fill("#ppNote", "7 days from Dec 13");
      await page.click("#ppSave");
      await atRest(page, "#paperSheet", { open: false });
      await until(async () => /^Transit passTransit pass7 days from Dec 13 · No picture yet/.test(((await rows(page))[0] || "")), "the transit pass row");
      await page.click("#papersDone");
      await atRest(page, "#papers", { open: false });
      assert.equal(await page.evaluate(() => document.activeElement.id), "youBtn", "focus back on the You key");
      // On every phone: the Before key stays; no Tickets key before the trip.
      await advance(page, backend, 25000);
      assert.equal(await visible(page, "#beforeBtn"), true, "Before keeps its key");
      assert.equal(await visible(page, "#ticketsBtn"), false, "no Tickets key before the trip");
      assert.equal(backend.fake.tables.Papers.length, 1);
    },
  },
  {
    name: "the kind of each document stands clear of the line beside it, at 320 and 393",
    viewport: { width: 393, height: 852 },
    async run({ page }) {
      const kinds = ["insurance", "esim", "pass", "passport", "other"];
      const backend = await papersBackend({ papers: kinds.map((kind, i) => ({ id: "paperKIND00" + i, kind, title: "Made-up document " + (i + 1), note: "TEST-" + i })) });
      await ready(page, { backend });
      await goTickets(page);
      await openPapers(page);
      await until(async () => (await rows(page)).length === kinds.length, "a row for each");
      for (const width of [393, 320]) {
        await page.setViewportSize({ width, height: 700 });
        const r = await page.evaluate(() => [...document.querySelectorAll("#papers .pp-r")].map((row) => {
          const g = document.createRange();
          g.selectNodeContents(row.querySelector(".ck-d i"));
          const words = g.getBoundingClientRect(), box = row.getBoundingClientRect(), line = row.querySelector(".ck-b").getBoundingClientRect().left;
          return { word: g.toString(), left: words.left - box.left, clear: line - words.right, title: row.querySelector(".ck-b b").clientWidth };
        }));
        assert.deepEqual(r.map((x) => x.word), ["Insurance", "eSIM", "Transit pass", "Passport", "Document"]);
        assert.deepEqual(r.filter((x) => x.clear < 4 || x.left < 0 || x.title < 110), [], "at " + width + ": " + JSON.stringify(r));
        await shot(page, "kinds-" + width + ".png");
      }
    },
  },
  {
    name: "320 × 568: the slip, the sheet's rows and the paper's sheet fit; every key a full tap",
    viewport: { width: 320, height: 568 },
    async run({ page }) {
      const backend = await papersBackend({ papers: [{ id: "paperINS0001", kind: "insurance", title: "Travel insurance with a long made-up name for three", note: "Policy TEST-2048-771, call the number on the back if anything happens", pics: [{ page: 1 }] }, { id: "paperPASS001", kind: "pass", title: "Rail pass", pics: [{ who: "Mika" }] }] });
      await ready(page, { backend });
      await goTickets(page);
      assert.equal(await noSideways(page), true);
      await shot(page, "94-320-case.png");
      await openPapers(page);
      await until(async () => (await rows(page)).length === 2, "two rows");
      const r = await page.evaluate(() => {
        const sh = document.getElementById("papers");
        const over = [...sh.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5).map((e) => e.className);
        const title = sh.querySelector(".pp-r .ck-b b");
        return { over, ellipsis: title.scrollWidth > title.clientWidth };
      });
      assert.deepEqual(r, { over: [], ellipsis: true });
      // Done is drawn smaller than it is to touch (version 16).
      assert.deepEqual((await touchBoxes(page, "#papers button")).filter((b) => b.h < 44 || b.w < 44), []);
      assert.equal(await noSideways(page), true);
      await shot(page, "94-320-list.png");
      await page.click("#papersAdd");
      await atRest(page, "#paperSheet");
      const k = await page.evaluate(() => [...document.querySelectorAll("#paperSheet .pp-kinds button, #paperSheet .st-btns button")].filter((b) => !b.hidden && b.getBoundingClientRect().height < 44).map((b) => b.id || b.textContent));
      assert.deepEqual(k, []);
      assert.equal(await noSideways(page), true);
    },
  },
];
