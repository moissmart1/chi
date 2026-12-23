// The strip at the very top (#net: no signal, a picture not downloaded, check-in open) on a Home Screen app whose
// screens run under the clock and the camera (an icon with a top inset, 59 points on the owner's phone): its words
// stand below the inset, the screens meet it with no empty band, and nothing the reader is on moves against the head
// when it comes and goes. The insets are the real thing in Chrome (Emulation.setSafeAreaInsetsOverride). WebKit has
// no such switch, so there the sheets are served with the inset written in: the same rules, computed the same way.

const assert = require("node:assert/strict");
const { WITH_PLAN, NOON12, open, until, ended, railOn } = require("./helpers.cjs");

const PHONE = { width: 393, height: 852 };
const WORDS = [
  ["1 picture could not be downloaded", "Retry"],
  ["Check-in is open · Test Air 204 · airline app", ""],
  ["Saving 3 of 12 pictures to this phone, about a minute left", "Stop"],
  ["No signal. 3 ticket pictures are not on this phone.", ""],
];
const KEEP = "Couldn’t save unsent changes on this device. Keep the app open to avoid losing them.";

async function inset(page, top) {
  const name = page.context().browser().browserType().name();
  if (name === "chromium") {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, bottom: top ? 34 : 0 } });
    return;
  }
  await page.route(/\/css\/[a-z-]+\.css(\?|$)/, async (route) => {
    const r = await route.fetch();
    const body = (await r.text()).replaceAll("env(safe-area-inset-top, 0px)", top + "px").replaceAll("env(safe-area-inset-bottom, 0px)", (top ? 34 : 0) + "px");
    await route.fulfill({ response: r, body });
  });
}

const signal = async (page, backend, on) => {
  backend.failWith = on ? null : "network";
  await page.evaluate(() => globalThis.__matTest.store.checkRev().catch(() => {}));
  await until(() => page.evaluate((on) => globalThis.__matTest.store.state.online === on && document.getElementById("net").hidden === on, on), on ? "the strip has gone" : "the strip is up");
};

// Where the strip, its words, the screen's first thing and the ground above them stand.
const stand = (page, view) => page.evaluate((view) => {
  const r = (n) => { const b = n.getBoundingClientRect(); return { t: Math.round(b.top * 10) / 10, b: Math.round(b.bottom * 10) / 10, h: Math.round(b.height * 10) / 10 }; };
  const net = document.getElementById("net");
  const v = document.querySelector(view);
  const words = [...net.querySelectorAll("span, b, button")].filter((n) => n.getClientRects().length && n.textContent.trim());
  const ground = getComputedStyle(document.getElementById("phone"), "::before");
  const first = [...v.children].find((n) => n.getClientRects().length && n.getBoundingClientRect().height > 0);
  return {
    net: net.hidden ? null : r(net),
    words: Math.min(...words.map((n) => r(n).t)), low: Math.max(...words.map((n) => r(n).b)),
    first: first ? r(first).t - parseFloat(getComputedStyle(first).marginTop) : null, scroll: v.scrollTop, pad: parseFloat(getComputedStyle(v).paddingTop),
    ground: { h: parseFloat(ground.height), solid: !/rgba\([^)]*, ?0?\.?\d*\)$/.test(ground.backgroundColor) && ground.backgroundColor !== "transparent", z: +ground.zIndex },
  };
}, view);

// The first row of the day in view, against the foot of the head: the reader's place.
const place = (page) => page.evaluate(() => {
  const bar = document.querySelector("#vDays > .bar").getBoundingClientRect();
  const i = [...document.querySelectorAll("#pager .sq")].findIndex((q) => q.classList.contains("is-cur"));
  const pg = document.querySelectorAll("#rail .pg")[i];
  const row = [...pg.querySelectorAll(".r")].map((n) => n.getBoundingClientRect()).find((b) => b.top >= bar.bottom);
  const next = pg.querySelector(".r.is-next");
  return { head: Math.round(bar.height * 10) / 10, top: Math.round(bar.top * 10) / 10, row: Math.round((row.top - bar.bottom) * 10) / 10, scroll: document.getElementById("vDays").scrollTop,
    next: next ? next.getBoundingClientRect().top - bar.bottom : null };
});

module.exports = [59, 0].flatMap((top) => [
  {
    name: "inset " + top + ": the strip's words stand below the clock, the ground above it is solid, and every screen meets its foot with no empty band",
    viewport: PHONE,
    async run({ page }) {
      await inset(page, top);
      const backend = await open(page, { seed: WITH_PLAN, tab: "days", nowMs: NOON12, storage: { "chi.where": "off" } });
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the days draw");
      await ended(page, "#vDays", "Days");
      const bare = await stand(page, "#vDays");
      assert.equal(bare.net, null);
      assert.equal(bare.pad, top, "the inset is really set");
      await signal(page, backend, false);
      for (const [view, tab] of [["#vDays", "days"], ["#vTickets", "tickets"], ["#vBefore", "before"], ["#vMoney", "money"]]) {
        const key = page.locator('#nav button[data-tab="' + tab + '"]:visible');
        if (!(await key.count())) continue;
        await key.click();
        await until(() => page.evaluate((v) => document.querySelector(v).classList.contains("is-active"), view), view + " shows");
        await ended(page, view, view);
        const s = await stand(page, view);
        assert.equal(s.net.t, top, view + ": the strip begins where the clock's ground ends: " + JSON.stringify(s));
        assert.ok(s.words >= top, view + ": no word under the clock: " + JSON.stringify(s));
        assert.ok(s.net.h >= 44 && s.net.h <= 46, view + ": one line's height: " + JSON.stringify(s));
        assert.ok(Math.abs(s.pad - s.net.b) <= 0.5, view + ": the screen begins at the strip's foot: " + JSON.stringify(s));
        assert.deepEqual([s.ground.h, s.ground.solid], [top, true], view + ": " + JSON.stringify(s));
        if (view === "#vDays") assert.ok(Math.abs(s.first - s.net.b) <= 1, "the head stands on the strip's foot: " + JSON.stringify(s));
      }
    },
  },
  {
    name: "inset " + top + ": every wording, with and without its key, at 393 and 320: whole, below the clock, clear of the strip's own edges",
    viewport: PHONE,
    async run({ page }) {
      await inset(page, top);
      const backend = await open(page, { seed: WITH_PLAN, tab: "days", nowMs: NOON12, storage: { "chi.where": "off" } });
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the days draw");
      await signal(page, backend, false);
      const bad = [];
      for (const size of [PHONE, { width: 320, height: 568 }]) {
        await page.setViewportSize(size);
        for (const [text, key, plain] of [...WORDS, [KEEP, "", true]]) {
          await page.evaluate(([text, key, plain]) => {
            const net = document.getElementById("net"), go = document.getElementById("netWords"), k = document.getElementById("netKey"), words = net.querySelector(":scope > span");
            net.hidden = false;
            go.hidden = !!plain; words.textContent = plain ? text : ""; go.querySelector("span").className = ""; go.querySelector("span").textContent = plain ? "" : text;
            k.hidden = !key; k.querySelector("span").textContent = key;
          }, [text, key, !!plain]);
          await page.waitForTimeout(80); // the strip tells the screens its new height (a ResizeObserver, on real frames: the page's own clock stands)
          const s = await page.evaluate(([key, plain]) => {
            const net = document.getElementById("net"), go = document.getElementById("netWords"), k = document.getElementById("netKey"), words = net.querySelector(":scope > span");
            const n = net.getBoundingClientRect();
            const box = document.createRange(); box.selectNodeContents(plain ? words : go.querySelector("span"));
            const t = box.getBoundingClientRect(), kb = key ? k.getBoundingClientRect() : null;
            return { top: n.top, over: t.top - n.top, under: n.bottom - t.bottom, right: innerWidth - t.right, key: kb ? { over: kb.top - n.top, under: n.bottom - kb.bottom, clear: kb.left - t.right } : null,
              pad: parseFloat(getComputedStyle(document.getElementById("vDays")).paddingTop) - n.bottom };
          }, [key, !!plain]);
          const ok = s.top === top && s.over >= 5 && s.under >= 5 && s.right >= 8 && Math.abs(s.pad) <= 0.5 && (!s.key || (s.key.over >= 4 && s.key.under >= 4 && s.key.clear >= 4));
          if (!ok) bad.push(size.width + " " + text.slice(0, 24) + ": " + JSON.stringify(s));
        }
      }
      assert.deepEqual(bad, []);
    },
  },
  {
    name: "inset " + top + ": the strip coming and going leaves the reader's row where it was under the head, the head its height; a day opens on its next stop with the strip up; back to top works",
    viewport: PHONE,
    async run({ page }) {
      await inset(page, top);
      const backend = await open(page, { seed: WITH_PLAN, tab: "days", nowMs: NOON12, storage: { "chi.where": "off" } });
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11), "the days draw");
      await railOn(page, 3);
      await ended(page, "#vDays", "Days");
      const opened = await place(page);
      await page.evaluate(() => { document.getElementById("vDays").scrollTop += 130; });
      const before = await place(page);
      await signal(page, backend, false);
      const up = await place(page);
      // Chrome moves the page down with its head; WebKit holds the row where it is on the screen (scroll anchoring) and
      // the head comes down over it by the strip's height. Either way the row the reader is on does not run off.
      const strip = up.top - before.top;
      const under = up.scroll === before.scroll && up.row === before.row;
      const still = Math.abs(up.scroll - before.scroll - strip) <= 0.5 && Math.abs(up.row + strip - before.row) <= 0.5;
      assert.ok((under || still) && up.head === before.head, "with the strip up: " + JSON.stringify([before, up]));
      await page.locator("#pager .sq:nth-child(4)").click();
      await railOn(page, 4);
      await page.locator("#pager .sq:nth-child(3)").click();
      await railOn(page, 3);
      // The page scrolls behind the head and the strip, never between or over them.
      const seam = await page.evaluate(() => {
        const net = document.getElementById("net").getBoundingClientRect(), bar = document.querySelector("#vDays > .bar").getBoundingClientRect();
        const at = (y) => { const n = document.elementFromPoint(196, y); return !!n && !!n.closest("#net, .bar") || (n && n.id); };
        return { gap: Math.round((bar.top - net.bottom) * 10) / 10, at: [net.top + 2, net.bottom - 2, bar.top + 2].map(at) };
      });
      assert.deepEqual(seam, { gap: 0, at: [true, true, true] });
      await page.evaluate(() => { document.getElementById("vDays").scrollTop = 0; });
      await page.waitForTimeout(100);
      await page.evaluate(() => { document.getElementById("vDays").scrollTop = 320; }); // past 240, where the key comes (js/views/totop.js)
      await until(() => page.evaluate(() => !!document.querySelector(".to-top.is-on")), "the back-to-top key shows");
      await page.locator(".to-top.is-on").click();
      await until(() => page.evaluate(() => document.getElementById("vDays").scrollTop === 0), "the top");
      await signal(page, backend, true);
      const gone = await place(page);
      assert.deepEqual([gone.top, gone.head], [top, before.head], "the strip gone: " + JSON.stringify(gone));
      // Opened with no signal from the start.
      backend.failWith = "network";
      await page.reload();
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length === 11 && !document.getElementById("net").hidden), "the days draw from the phone, the strip up");
      await railOn(page, 3);
      await ended(page, "#vDays", "Days");
      const again = await place(page);
      assert.equal(again.head, opened.head);
      if (opened.next !== null) assert.ok(again.next >= -0.5 && Math.abs(again.next - opened.next) <= 46, "the next stop is under the head: " + JSON.stringify([opened, again]));
    },
  },
]);
