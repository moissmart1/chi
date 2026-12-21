// Ring up's money fixes from the Dec 3 pilot: what the line under the amount
// says (#143), US$ and $ on the currency key (#144, with #141's rule: a
// Chicago day opens in US$), a chip on a typed name (#147), "Already rung up"
// (#148), and the seals' on or off for a screen reader (#149 part). The seed
// trip (made-up names), Dec 10 to 20 in Chicago, at noon Dec 12.

const assert = require("node:assert/strict");
const P = require("../../backend/Pure.js");
const { SEED, NOON12, makeBackend, open, advance, until, atRest, text, expectText, visible } = require("./helpers.cjs");

const saved = (backend) => backend.fake.primitives.readTable_("Expenses").map(P.expenseFromRow).filter((e) => !e.deleted);
const titled = (backend, title) => saved(backend).filter((e) => e.title === title);
const idle = (page) => page.evaluate(() => globalThis.__matTest.store.idle());
const seal = (group, name) => "#" + group + ' .seal[data-p="' + name + '"]';
const pressed = (page, group) => page.evaluate((g) => [...document.querySelectorAll("#" + g + " .seal")].map((b) => b.dataset.p + ":" + b.getAttribute("aria-pressed")), group);
const GUARD = 400; // the question's keys ignore taps this long

async function keys(page, seq) {
  for (const k of seq.split(" ")) await page.click('#pad .key[data-k="' + k + '"]');
}

// The seed at noon Dec 12, today's rate 0.72 US$ per $.
async function ready(page) {
  const backend = makeBackend(SEED, { now: NOON12 });
  backend.fake.setRate(0.72, "live");
  await open(page, { backend, nowMs: NOON12 });
  await until(() => page.evaluate(() => document.querySelectorAll("#rc .rc-row").length === 8), "the receipt");
  return backend;
}

async function ringOpen(page) {
  await page.click("#ring");
  await atRest(page, "#reg", { message: "the register opens" });
}

async function stepTo(page, label) {
  for (let i = 0; i < 4 && (await text(page, "#xDay")) !== label; i++) await page.click("#dPrev");
  await expectText(page, "#xDay", label);
}

async function ringUp(page, title) {
  await page.fill("#xWhat", title);
  await until(() => page.evaluate(() => !document.getElementById("kGo").disabled), "Ring it up is ready");
  await page.click("#kGo");
}

const dupShows = (page) => visible(page, "#xDup");

module.exports = [
  {
    name: "#143: the line under the amount says the total in $ and each share in $; one person, the total only",
    async run({ page }) {
      await ready(page);
      await ringOpen(page);
      await expectText(page, "#xAmt", "US$0");
      await keys(page, "9 6");
      // US$96 at 0.72: $133.33 (13333.3 cents), 4444 or 4445 cents each as the money page splits it.
      await expectText(page, "#xConv", "≈ $133.33 · $44.44–44.45 each");
      await page.click(seal("xSplit", "Aron"));
      await expectText(page, "#xConv", "≈ $133.33 · $66.66–66.67 each");
      await page.click(seal("xSplit", "Tess"));
      await expectText(page, "#xConv", "≈ $133.33");
    },
  },
  {
    name: "#144: US$ and $ on the key and the amount; a Chicago day opens in US$, before the trip in $; a US$ line is saved in US$",
    async run({ page }) {
      const backend = await ready(page);
      await ringOpen(page);
      // #141: a day in Chicago opens in US$; the key goes to $ and back.
      await expectText(page, "#xDay", "Sat 12");
      await expectText(page, "#xAmt", "US$0");
      await expectText(page, "#kCur", "US$ → $");
      await page.click("#kCur");
      await expectText(page, "#xAmt", "$0");
      await expectText(page, "#kCur", "$ → US$");
      await page.click("#kCur");
      await expectText(page, "#xAmt", "US$0");
      // Before the trip: $ first, then US$.
      await page.click("#regDone");
      await atRest(page, "#reg", { open: false });
      await ringOpen(page);
      await stepTo(page, "Before");
      await expectText(page, "#xAmt", "$0");
      await expectText(page, "#kCur", "$ → US$");
      await page.click("#kCur");
      await expectText(page, "#xAmt", "US$0");
      await expectText(page, "#kCur", "US$ → $");
      await keys(page, "4 1 . 8 5");
      // 4185 / 0.72 = 5812.5 cents.
      await expectText(page, "#xConv", "≈ $58.13 · $19.37–19.38 each");
      await ringUp(page, "Sandwiches");
      await idle(page);
      const [line] = titled(backend, "Sandwiches");
      assert.deepEqual([line.currency, line.amount, line.day], ["USD", 41.85, "pre"]);
      const row = '#rc .rc-row[data-id="' + line.id + '"]';
      await expectText(page, row + " .rc-amt", "US$41.85");
      // The next entry starts in $ again, by its day.
      await expectText(page, "#xAmt", "$0");
    },
  },
  {
    name: "#147: a chip on a typed name sets only the kind; on an empty name (or a chip's word) it fills it",
    async run({ page }) {
      const backend = await ready(page);
      await ringOpen(page);
      await page.fill("#xWhat", "ramen");
      await page.click('#xQuick .chip[data-q="Dinner"]');
      assert.equal(await page.inputValue("#xWhat"), "ramen");
      assert.equal(await page.evaluate(() => document.querySelector('#xQuick .chip[data-q="Dinner"]').classList.contains("is-on")), true);
      await keys(page, "1 1 0 0");
      await page.click("#kGo");
      await idle(page);
      const [r] = titled(backend, "ramen");
      assert.equal(r.kind, "food");
      // Empty: the chip's word; another chip replaces a chip's word.
      await page.click('#xQuick .chip[data-q="Taxi"]');
      assert.equal(await page.inputValue("#xWhat"), "Taxi");
      await page.click('#xQuick .chip[data-q="Train"]');
      assert.equal(await page.inputValue("#xWhat"), "Train");
    },
  },
  {
    name: "#148: the same amount on the same day asks once; Don't saves nothing; Add it saves; never twice for one receipt",
    async run({ page }) {
      const backend = await ready(page);
      const before = saved(backend).length;
      await ringOpen(page);
      await stepTo(page, "Thu 10");
      await keys(page, "5 0 . 2 5");
      await ringUp(page, "Train");
      await until(() => dupShows(page), "the question shows");
      await expectText(page, "#xDupQ", "Already added: Skyliner US$50.25 by Tess. Add another?");
      assert.equal(await visible(page, "#pad"), false, "the keys are put away");
      await advance(page, backend, GUARD);
      await page.click("#dupNo");
      await idle(page);
      assert.equal(saved(backend).length, before, "Don't saves nothing");
      await expectText(page, "#xAmt", "US$0");
      assert.equal(await visible(page, "#pad"), true);

      // Again, then Escape (back to the keys): the next Ring it up adds without asking again.
      await advance(page, backend, GUARD);
      await keys(page, "5 0 . 2 5");
      await ringUp(page, "Train");
      await until(() => dupShows(page), "asked for the new receipt");
      await page.keyboard.press("Escape");
      await until(async () => !(await dupShows(page)), "back to the keys");
      await expectText(page, "#xAmt", "US$50.25");
      await advance(page, backend, GUARD);
      await page.click("#kGo");
      await idle(page);
      assert.equal(titled(backend, "Train").length, 1, "added, asked once");

      // A deleted line does not count (the seed's Konbini snacks US$7.80 is deleted).
      await keys(page, "7 . 8 0");
      await ringUp(page, "Snacks");
      await idle(page);
      assert.equal(await dupShows(page), false);
      assert.equal(titled(backend, "Snacks").length, 1);

      // A line just rung up on this phone counts too; Add it adds it.
      await keys(page, "7 . 8 0");
      await ringUp(page, "Snacks again");
      await until(() => dupShows(page), "the question shows");
      await expectText(page, "#xDupQ", "Already added: Snacks US$7.80 by you. Add another?");
      await advance(page, backend, GUARD);
      await page.click("#dupAdd");
      await idle(page);
      assert.equal(titled(backend, "Snacks again").length, 1);
    },
  },
  {
    name: "#148: a line queued on this phone without signal counts",
    async run({ page }) {
      const backend = await ready(page);
      await ringOpen(page);
      backend.failWith = "network"; // no signal: the line stays queued on this phone
      await keys(page, "7 7 7");
      await ringUp(page, "Gum");
      await until(() => page.evaluate(() => globalThis.__matTest.store.state.expenses.some((e) => e.title === "Gum")), "the line is on the phone");
      await keys(page, "7 7 7");
      await ringUp(page, "Gum");
      await until(() => dupShows(page), "the question shows");
      await expectText(page, "#xDupQ", "Already added: Gum US$777.00 by you. Add another?");
      assert.equal(titled(backend, "Gum").length, 0, "nothing reached the backend");
      assert.equal(await page.evaluate(() => globalThis.__matTest.store.state.expenses.find((e) => e.title === "Gum").pending), true, "queued");
    },
  },
  {
    name: "#149: payer and split seals say on or off (aria-pressed)",
    async run({ page }) {
      await ready(page);
      await ringOpen(page);
      assert.deepEqual(await pressed(page, "xPayer"), ["Mika:true", "Aron:false", "Tess:false"]);
      assert.deepEqual(await pressed(page, "xSplit"), ["Mika:true", "Aron:true", "Tess:true"]);
      await page.click(seal("xSplit", "Aron"));
      await page.click(seal("xPayer", "Tess"));
      await until(async () => (await pressed(page, "xSplit")).join() === "Mika:true,Aron:false,Tess:true", "Aron off");
      assert.deepEqual(await pressed(page, "xPayer"), ["Mika:false", "Aron:false", "Tess:true"]);
    },
  },
];
