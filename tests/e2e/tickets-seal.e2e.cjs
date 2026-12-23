// A tapped seal on a ticket with a code for each person: the band, the lit seal
// and the facts change with the page in view, never ahead of it, so one person's
// name never stands over another's code; and the ticket ends on the person
// tapped, whatever comes between. The plan is tests/fixtures/plan.json; it is
// 13:20 on Dec 12 in Chicago, the clock stopped until a case lets it run (frames and timers
// wait for it). Every picture is drawn by the test (tests/e2e/pictures.cjs).

const assert = require("node:assert/strict");
const { WITH_PLAN, NOON12, makeBackend, open, advance, until, openStop, stopPageOf } = require("./helpers.cjs");
const { png } = require("./pictures.cjs");

const KEY = "test-key";
const SKY = "planstop1203"; // 14:00, the next stop

// The ticket up, three codes on it, this phone's own first. hold: its pictures wait for release().
async function ticketUp(page, { hold = false } = {}) {
  const backend = makeBackend(WITH_PLAN, { now: NOON12 });
  let n = 0;
  for (const who of ["Mika", "Aron", "Tess"]) {
    const r = await backend.fake({ key: KEY, actor: "Aron", action: "addTicket", args: { ticket: { id: "tks" + String(++n).padStart(9, "0"), stop: SKY, who, seat: "", page: 1, mime: "image/png", w: 300, h: 300, data: png(300, 300, 13 * n) } } });
    assert.equal(r.ok, true, r.message);
  }
  let release = () => {};
  if (hold) {
    const held = new Promise((r) => (release = r));
    const plain = backend.handle;
    backend.handle = async (body) => {
      if (body && body.action === "ticket") await held;
      return plain(body);
    };
  }
  await open(page, { tab: "days", backend, storage: { "chi.tixFetch": "open" } });
  await until(() => page.evaluate(() => document.querySelectorAll("#rail .pg .tk").length > 0), "the tickets draw");
  await advance(page, backend, 21000);
  await openStop(page, SKY);
  await until(() => page.evaluate((sel) => !!document.querySelector(sel + " .r-tk"), stopPageOf(SKY)), "Show ticket shows");
  await page.dispatchEvent(stopPageOf(SKY) + " .r-tk", "click");
  await until(() => page.evaluate(() => document.querySelectorAll("#tix:not([hidden]) .who3 button").length === 3), "the stub is up, a seal each");
  if (!hold) await until(() => page.evaluate(() => document.querySelectorAll("#tix .stub-code img").length === 3), "the three codes are there");
  // What the ticket says, and whose page is most in view.
  await page.evaluate(() => {
    globalThis.__said = () => {
      const pp = document.querySelector("#tix [data-pp]");
      const pages = [...pp.querySelectorAll(".pp-pg")];
      const at = Math.round(pp.scrollLeft / pp.clientWidth);
      return {
        at,
        who: pages[at].dataset.who,
        lit: [...document.querySelectorAll("#tix .who3 button")].findIndex((b) => b.querySelector(".is-on")),
        band: document.querySelector("#tix .stub-band").textContent,
      };
    };
  });
  return { release };
}

const said = (page) => page.evaluate(() => globalThis.__said());
// The band over a page: this phone's own (the first) is not called someone else's; another's says whose.
const right = (s) => s.lit === s.at && (s.at === 0 ? !/not yours/i.test(s.band) : s.band.toUpperCase().includes(s.who.toUpperCase()) && /not yours/i.test(s.band));
const endsOn = async (page, at) => {
  await until(async () => {
    const s = await said(page);
    return s.at === at && right(s);
  }, "the ticket is on page " + at + ", and says so");
};

// Exactly on page at, not only most of it in view.
const flush = (page, at) => until(() => page.evaluate((n) => {
  const pp = document.querySelector("#tix [data-pp]");
  return Math.abs(pp.scrollLeft - n * pp.clientWidth) <= 1;
}, at), "page " + at + " stands exactly in the frame");
// The slide to a tapped seal, stopped by the browser at this share of a page; no snap to help it on.
// quiet: no scrollend reaches this ticket (an older Safari sends none).
const tapStopped = (page, nth, share, { quiet = false } = {}) => page.evaluate(({ nth, share, quiet }) => {
  const pp = document.querySelector("#tix [data-pp]");
  if (quiet) window.addEventListener("scrollend", (e) => { if (e.target === pp) e.stopImmediatePropagation(); }, true);
  pp.style.scrollSnapType = "none";
  pp.scrollTo = () => { pp.scrollLeft = share * pp.clientWidth; };
  document.querySelector("#tix .who3 button:nth-child(" + nth + ")").click();
}, { nth, share, quiet });
const threeCodes = (page) => until(() => page.evaluate(() => document.querySelectorAll("#tix .stub-code img").length === 3), "the three codes arrive");

module.exports = [
  {
    name: "a tapped seal: at every frame of the slide the band and the lit seal are those of the code in view",
    async run({ page }) {
      await ticketUp(page);
      assert.ok(right(await said(page)), "right as it opens");
      await page.clock.resume();
      const seen = await page.evaluate(() => new Promise((done) => {
        const out = [];
        const pp = document.querySelector("#tix [data-pp]");
        // At each scroll event, after the app's own listener: that is what the frame about to be drawn shows.
        // (requestAnimationFrame is the test clock's here, not the browser's: it can read the page between its
        // move and the event for it, which no one ever sees. Failed so once, Dec 23.)
        pp.addEventListener("scroll", () => out.push(globalThis.__said()), { passive: true });
        const till = performance.now() + 4000;
        document.querySelector("#tix .who3 button:nth-child(3)").click();
        out.push(globalThis.__said());
        const look = () => {
          if ((out.length > 1 && Math.abs(pp.scrollLeft - 2 * pp.clientWidth) <= 1) || performance.now() > till) done(out);
          else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }));
      assert.ok(seen.length > 1, "the slide was seen");
      const wrong = seen.filter((s) => !right(s));
      assert.deepEqual(wrong, [], "a name over another's code, in " + wrong.length + " of " + seen.length + " frames");
      await endsOn(page, 2);
    },
  },
  {
    name: "a picture arriving while the ticket slides to a tapped seal: it goes on to the person tapped, not back to the first",
    async run({ page }) {
      const { release } = await ticketUp(page, { hold: true });
      // The slide, held just as it sets off: a real one is over before the pictures can be let through.
      // Its scrollend is held back too, or the slide would be over before the redraw.
      await tapStopped(page, 3, 0.05, { quiet: true });
      release();
      await threeCodes(page);
      await page.clock.resume(); // each picture redrew the ticket, and no frame has run between
      await endsOn(page, 2);
    },
  },
  {
    name: "a slide the browser drops before it moves: the band stays with the code in view, and the ticket still gets there",
    async run({ page }) {
      await ticketUp(page);
      const now = await page.evaluate(() => {
        document.querySelector("#tix [data-pp]").scrollTo = () => {};
        document.querySelector("#tix .who3 button:nth-child(2)").click();
        return globalThis.__said();
      });
      assert.ok(now.at === 0 && right(now), "nothing said ahead of the page: " + JSON.stringify(now));
      await page.clock.resume();
      await endsOn(page, 1);
    },
  },
  ...[false, true].map((quiet) => ({
    name: "a slide the browser stops past half way" + (quiet ? ", with no scrollend" : "") + ": the ticket still ends exactly on the person tapped",
    async run({ page }) {
      await ticketUp(page);
      await tapStopped(page, 2, 0.6, { quiet });
      if (quiet) await page.clock.resume(); // the stillness timer has to see it
      else await page.evaluate(() => document.querySelector("#tix [data-pp]").dispatchEvent(new Event("scrollend"))); // the clock stands: only scrollend can
      await flush(page, 1);
      await endsOn(page, 1);
    },
  })),
  {
    name: "a finger on the codes while they slide to a tapped seal: they stay where the finger has them",
    async run({ page }) {
      await ticketUp(page);
      await tapStopped(page, 2, 0.6, { quiet: true });
      const at = () => page.evaluate(() => {
        const pp = document.querySelector("#tix [data-pp]");
        return pp.scrollLeft / pp.clientWidth;
      });
      await page.evaluate(() => {
        const pp = document.querySelector("#tix [data-pp]");
        pp.dispatchEvent(new Event("touchstart"));
        pp.dispatchEvent(new Event("scrollend"));
      });
      await page.clock.runFor(1000);
      assert.ok(Math.abs((await at()) - 0.6) < 0.02, "left where the finger has it: " + (await at()));
    },
  },
  ...[false, true].map((still) => ({
    name: "a seal tapped just after a picture redrew the ticket" + (still ? ", with Reduce Motion" : "") + ": it goes to that person, not on to the one tapped before",
    async run({ page }) {
      if (still) await page.emulateMedia({ reducedMotion: "reduce" });
      const { release } = await ticketUp(page, { hold: true });
      await tapStopped(page, 3, 0.05, { quiet: true });
      await page.evaluate(() => {
        const plain = globalThis.requestAnimationFrame, held = [];
        globalThis.requestAnimationFrame = (f) => held.push(f);
        globalThis.__letFrames = () => {
          globalThis.requestAnimationFrame = plain;
          for (const f of held.splice(0)) f(performance.now());
        };
      });
      release();
      await threeCodes(page);
      // The tap, and the redraw's frame straight after it, as on a phone: before the browser's slide has moved.
      // The page's clock stands but the browser's slide does not. Let through from here, the frame came whenever this
      // process got to it, part of the way through the slide; Chrome adds the rest of a slide to a place written then,
      // and the code stood up to 50 px out (GitHub, Dec 23). A phone's own frames never come so.
      await page.evaluate((still) => {
        document.querySelector("#tix .who3 button:nth-child(2)").click();
        if (!still) globalThis.__letFrames();
      }, still);
      if (still) { // there at once, its scrollend too, before that frame
        await flush(page, 1);
        await page.evaluate(() => {
          document.querySelector("#tix [data-pp]").dispatchEvent(new Event("scrollend"));
          globalThis.__letFrames(); // now the frame
        });
      }
      await page.clock.runFor(1000); // the stillness timer, where no scrollend comes
      await flush(page, 1);
      await endsOn(page, 1);
    },
  })),
];
