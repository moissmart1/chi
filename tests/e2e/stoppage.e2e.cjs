// Version 13, part 2: a stop opens as a page of its own over Days (js/views/ticket.js stopPageEl, #stopPage),
// not a row that grows. Each case fails on version 12 for the reason it names (there, the row opened in place
// and #stopPage did not exist). The trip is made up (tests/e2e/v13trip.cjs).

const assert = require("node:assert/strict");
const { until, advance, atRest } = require("./helpers.cjs");
const { D, sid, NEXT, ready } = require("./v13trip.cjs");

const row = (id) => '#rail .r[data-id="' + id + '"]';
const LATE = sid(D[2], 4); // 19:00, a ticket for each person
const SHOP = sid(D[2], 1); // 11:00, gone by at 13:10

// The open page as a reader sees it: shown, what it covers, its parts' words.
const pageNow = (page) => page.evaluate(() => {
  const p = document.getElementById("stopPage");
  if (!p || p.hidden || !p.getClientRects().length) return { shown: false };
  const v = document.getElementById("vDays").getBoundingClientRect();
  const r = p.getBoundingClientRect();
  const t = (s) => { const n = p.querySelector(s); return n ? n.textContent : null; };
  return {
    shown: true,
    covers: Math.abs(r.left - v.left) < 1 && Math.abs(r.top - v.top) < 1 && Math.abs(r.width - v.width) < 1,
    dialog: p.getAttribute("role") === "dialog",
    id: p.querySelector(".sp-in") && p.querySelector(".sp-in").dataset.id,
    top: t(".sp-day"),
    time: t(".sp-time"),
    name: t(".sp-name"),
    where: t(".sp-where"),
    nug: t(".nug"),
    ticket: t(".sp-tk-s"),
    facts: [...p.querySelectorAll(".sp-facts dt")].map((n) => n.textContent),
    keys: [...p.querySelectorAll(".sp-btns > *")].map((n) => n.textContent),
    focus: document.activeElement && document.activeElement.className,
  };
});

const cases = [];

cases.push({
  name: "Open the stop opens the next stop as a page over Days, and Close puts it away with the focus back on the stop",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    await page.click(row(NEXT) + " .r-k-open");
    await until(async () => (await pageNow(page)).shown, "the stop's page opens");
    const g = await pageNow(page);
    // Version 12: the row grew in place, under the next rows; there was no page.
    assert.equal(g.covers, true, "the page covers Days");
    assert.equal(g.dialog, true);
    assert.equal(g.id, NEXT);
    assert.equal(g.top, "Stop Mon Dec 28");
    assert.equal(g.name, "Picasso sculpture");
    assert.equal(g.where, "Daley Plaza");
    assert.match(g.time, /^14:00Next/);
    assert.match(g.nug || "", /Picasso/);
    assert.deepEqual(g.facts, ["The plan", "Getting there"]);
    assert.deepEqual(g.keys, ["Directions", "Map", "Copy meeting details", "Edit"]);
    assert.equal(g.focus.split(" ").includes("sp-x"), true, "Close has the focus");
    await page.click("#stopPage .sp-x");
    await until(async () => !(await pageNow(page)).shown, "Close puts the page away");
    assert.equal(await page.evaluate((s) => document.activeElement === document.querySelector(s), row(NEXT) + " .r-b"), true, "the focus is back on the stop");
  },
});

// Review item 2 (2026-12-22): the stop sheet and the stop's page shared the phone's class stop-open, so closing the
// sheet after Edit took it off while the page was still open, and Days' head came back over the page, Close and all.
// Days behind an open page is inert, and hit testing passes through inert nodes, so for the look Days' head is
// made hittable for the moment of the check (landscape.e2e clicked through it and never saw it on top).
const onTop = (page, sel) => page.evaluate((s) => {
  const n = document.querySelector(s);
  const behind = [...document.getElementById("vDays").children];
  const was = behind.map((c) => c.inert);
  behind.forEach((c) => { c.inert = false; });
  const b = n.getBoundingClientRect();
  const at = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
  behind.forEach((c, i) => { c.inert = was[i]; });
  return !!at && (at === n || n.contains(at));
}, sel);
for (const how of ["Done", "Save"]) {
  cases.push({
    name: "Edit from the stop's page, then " + how + ": the page is still in front, its Close on top (Days' head does not come over it)",
    async run({ page }) {
      await ready(page, "2026-12-28T13:10:00");
      await page.click(row(NEXT) + " .r-k-open");
      await until(async () => (await pageNow(page)).shown, "the stop's page opens");
      assert.equal(await onTop(page, "#stopPage .sp-x"), true, "Close is on top before Edit");
      await page.click("#stopPage .r-edit");
      await atRest(page, "#stop", { message: "the stop sheet opens" });
      await page.click(how === "Done" ? "#stDone" : "#stSave");
      await atRest(page, "#stop", { open: false, message: "the stop sheet closes" });
      assert.equal((await pageNow(page)).shown, true, "the stop's page is still open");
      await until(() => onTop(page, "#stopPage .sp-x"), "Close is on top again (elementFromPoint at its centre is Close)");
      await page.click("#stopPage .sp-x");
      await until(async () => !(await pageNow(page)).shown, "Close puts the page away");
    },
  });
}

// Review item 6 (2026-12-22): closing the stop sheet, or the ticket, looked for its key in a row that opens in place
// (version 12), so focus was lost on the stop's page.
const focusIn = (page) => page.evaluate(() => { const a = document.activeElement; return a && a.closest("#stopPage") ? a.className.split(" ")[0] : a ? a.tagName + "." + a.className : null; });
cases.push({
  name: "Edit on the stop's page, then Done: focus is back on the page's Edit",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    await page.click(row(NEXT) + " .r-k-open");
    await until(async () => (await pageNow(page)).shown, "the stop's page opens");
    await page.focus("#stopPage .r-edit");
    await page.keyboard.press("Enter");
    await atRest(page, "#stop", { message: "the stop sheet opens" });
    await page.click("#stDone");
    await atRest(page, "#stop", { open: false, message: "the stop sheet closes" });
    await until(async () => (await focusIn(page)) === "r-edit", "focus on the page's Edit");
  },
});
cases.push({
  name: "Show ticket on the stop's page, the page drawn again while the ticket is up (its key a new node), Escape: focus is back on the page's Show ticket",
  async run({ page }) {
    const backend = await ready(page, "2026-12-28T13:10:00");
    await page.click(row(LATE) + " .r-b");
    await until(async () => /^Yours is on this phone/.test((await pageNow(page)).ticket || ""), "the ticket box says it is on this phone", 15000);
    await page.focus("#stopPage .sp-tk .r-tk");
    await page.keyboard.press("Enter");
    await until(() => page.evaluate(() => document.getElementById("phone").classList.contains("stub-open")), "the ticket opens");
    // As a redraw does (the plan or the minute changed what the page says): the key is a new node.
    await page.evaluate(() => { const k = document.querySelector("#stopPage .sp-tk .r-tk"); k.replaceWith(k.cloneNode(true)); });
    void backend;
    await page.keyboard.press("Escape");
    await until(() => page.evaluate(() => !document.getElementById("phone").classList.contains("stub-open")), "the ticket closes");
    await until(async () => (await focusIn(page)) === "r-tk", "focus on the page's Show ticket");
  },
});

cases.push({
  name: "a tap on a stop gone by opens its page saying Done, and Escape closes it",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    await page.click(row(SHOP) + " .r-b");
    await until(async () => (await pageNow(page)).id === SHOP, "the bookshop's page opens");
    const g = await pageNow(page);
    assert.equal(g.time, "11:00Done");
    assert.equal(g.name, "Bookshop");
    assert.deepEqual(g.facts, ["The plan", "Getting there"]);
    await page.keyboard.press("Escape");
    await until(async () => !(await pageNow(page)).shown, "Escape puts the page away");
  },
});

cases.push({
  name: "the ticket stop's page: a box saying the ticket is on this phone, Show ticket opens the ticket, and the page is there after it",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    await page.click(row(LATE) + " .r-b");
    await until(async () => /^Yours is on this phone/.test((await pageNow(page)).ticket || ""), "the ticket box says it is on this phone", 15000);
    await page.click("#stopPage .sp-tk .r-tk");
    await until(() => page.evaluate(() => document.getElementById("phone").classList.contains("stub-open")), "the ticket opens");
    await page.keyboard.press("Escape");
    await until(() => page.evaluate(() => !document.getElementById("phone").classList.contains("stub-open")), "the ticket closes");
    const g = await pageNow(page);
    assert.equal(g.shown, true, "the stop's page is still open");
    assert.equal(g.id, LATE);
  },
});

cases.push({
  name: "Copy meeting details on the page copies the stop and says so under the keys",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    await page.click(row(NEXT) + " .r-k-open");
    await until(async () => (await pageNow(page)).shown, "the stop's page opens");
    await page.click("#stopPage .r-msg");
    await until(() => page.evaluate(() => /Picasso sculpture/.test((document.querySelector("#stopPage .r-memo pre") || {}).textContent || "")), "the note shows what was copied");
  },
});

cases.push({
  // Review item 5 (2026-12-22): the copy brought its note into view by scrolling Days (behind the page), not the page.
  name: "on a short screen, Copy meeting details scrolls the stop's page (not Days behind it) so the whole note shows above the bar",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00", { width: 390, height: 520 });
    await page.click(row(NEXT) + " .r-k-open");
    await until(async () => (await pageNow(page)).shown, "the stop's page opens");
    const daysAt = await page.evaluate(() => document.getElementById("vDays").scrollTop);
    // The key at the foot of the screen, as a reader who scrolled to it finds it.
    await page.evaluate(() => {
      const p = document.getElementById("stopPage"), k = p.querySelector(".r-msg");
      p.scrollTop += k.getBoundingClientRect().bottom - (p.getBoundingClientRect().bottom - 70);
    });
    await page.click("#stopPage .r-msg");
    await until(() => page.evaluate(() => {
      const p = document.getElementById("stopPage"), n = p.querySelector(".r-memo");
      if (!n) return false;
      const nav = document.getElementById("nav");
      const box = p.getBoundingClientRect(), r = n.getBoundingClientRect();
      const floor = nav && nav.offsetHeight ? Math.min(box.bottom, nav.getBoundingClientRect().top) : box.bottom;
      return r.top >= box.top + document.querySelector("#stopPage .sp-top").offsetHeight - 1 && r.bottom <= floor + 1;
    }), "the whole note is in view on the stop's page");
    assert.equal(await page.evaluate(() => document.getElementById("vDays").scrollTop), daysAt, "Days behind the page did not move");
  },
});

cases.push({
  name: "the open page keeps its place when the minute changes what it says",
  async run({ page }) {
    // A short screen, so the page is taller than it and has a place to keep (at 390 x 844 the made-up stop's
    // page fits whole and scrollTop stays 0).
    const backend = await ready(page, "2026-12-28T13:10:00", { width: 390, height: 520 });
    await page.click(row(NEXT) + " .r-k-open");
    await until(async () => (await pageNow(page)).shown, "the stop's page opens");
    const was = (await pageNow(page)).time;
    const at = await page.evaluate(() => {
      const p = document.getElementById("stopPage");
      p.scrollTop = Math.min(200, p.scrollHeight - p.clientHeight);
      return p.scrollTop;
    });
    assert.ok(at >= 80, "the page scrolls: " + at);
    await advance(page, backend, 5 * 60000);
    await until(async () => (await pageNow(page)).time !== was, "the leave-by line moves with the minute", 8000);
    const y = await page.evaluate(() => document.getElementById("stopPage").scrollTop);
    assert.ok(Math.abs(y - at) <= 1, "still where it was read: " + y + ", was " + at);
  },
});

cases.push({
  name: "the stop's page at 390, 375 and 320: no word under 12 px, nothing past the edge, and its top line stays on screen",
  async run({ page }) {
    await ready(page, "2026-12-28T13:10:00");
    await page.click(row(NEXT) + " .r-k-open");
    await until(async () => (await pageNow(page)).shown, "the stop's page opens");
    const trouble = [];
    for (const [width, height] of [[390, 844], [375, 667], [320, 568]]) {
      await page.setViewportSize({ width, height });
      // The page's clock is paused (open()), so a frame comes only when the test runs it.
      await page.clock.runFor(50);
      const g = await page.evaluate(() => {
        const p = document.getElementById("stopPage");
        const out = [];
        const edge = p.getBoundingClientRect();
        const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
        for (let t = walk.nextNode(); t; t = walk.nextNode()) {
          const n = t.parentElement;
          if (!t.textContent.trim() || n.closest("[hidden], svg")) continue;
          const r = n.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          const fs = parseFloat(getComputedStyle(n).fontSize);
          if (fs < 12) out.push("small " + fs + "px: " + t.textContent.trim().slice(0, 24));
          if (r.right > edge.right + 1 || r.left < edge.left - 1) out.push("past the edge: " + t.textContent.trim().slice(0, 24));
        }
        if (p.scrollWidth > p.clientWidth + 1) out.push("the page scrolls sideways by " + (p.scrollWidth - p.clientWidth));
        p.scrollTop = p.scrollHeight;
        const top = p.querySelector(".sp-top").getBoundingClientRect();
        if (Math.abs(top.top - edge.top) > 1 + parseFloat(getComputedStyle(p).paddingTop)) out.push("the top line scrolled away: " + (top.top - edge.top));
        p.scrollTop = 0;
        return out;
      });
      for (const x of g) trouble.push(width + ": " + x);
    }
    assert.deepEqual(trouble, []);
  },
});

module.exports = cases;
