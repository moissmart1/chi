// A place's photo is shown as it is, in its own colours (the owner, 2026-12-23: "i also dont like the dotted pictures
// theyre hard to make out"): on a stop's page and on the hotel's card nothing filters, blends or lies over it once it
// has developed. The photos are drawn here: two flat halves, so a pixel says whether the colour is the photo's own.

const assert = require("node:assert/strict");
const { WITH_PLAN, open, until, ended, atRest, openStop, stopPageOf } = require("./helpers.cjs");

const SKY = "planstop1203";
const PHOTO = "https://example.test/flat-photo.svg";
// Left a light sky, right a dark brick.
const FLAT = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><rect width="400" height="400" fill="#dce8f4"/><rect x="400" width="400" height="400" fill="#6e2f22"/></svg>';

// A tall one in three flat bands: red to 35% down, green to 65%, blue to the foot.
const TALL = "https://example.test/tall-photo.svg";
const BANDS = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="1000"><rect width="400" height="350" fill="#c83232"/><rect y="350" width="400" height="300" fill="#32a050"/><rect y="650" width="400" height="350" fill="#3250c8"/></svg>';
const RED = [200, 50, 50], GREEN = [50, 160, 80], BLUE = [50, 80, 200];

const seed = () => ({
  ...WITH_PLAN,
  stops: WITH_PLAN.stops.map((s) => (s.id === SKY ? { ...s, photo: PHOTO } : s)),
  stays: WITH_PLAN.stays.map((s) => (s.id === "planstay0001" ? { ...s, photo: PHOTO } : s)),
});

// Everything that could change a photo's colours, on the picture, its frame and all that holds them.
const plain = (page, frame) => page.evaluate((frame) => {
  const w = document.querySelector(frame), img = w.querySelector("img"), out = [];
  for (const n of [img, img.parentElement, w]) {
    const c = getComputedStyle(n);
    for (const [k, v] of [["filter", "none"], ["mixBlendMode", "normal"], ["opacity", "1"], ["maskImage", "none"]]) if (c[k] !== undefined && c[k] !== v) out.push(n.className + " " + k + ": " + c[k]);
    if (n !== img) {
      if (/gradient|url/.test(c.backgroundImage)) out.push(n.className + " background: " + c.backgroundImage);
      for (const p of ["::before", "::after"]) { const q = getComputedStyle(n, p); if (q.content !== "none" && q.content !== "normal") out.push(n.className + p); }
    }
    if (n.getAnimations().some((a) => a.playState === "running")) out.push(n.className + " still moves");
  }
  const over = (x) => { const b = w.getBoundingClientRect(); const h = document.elementFromPoint(b.left + b.width * x, b.top + b.height / 2); return h === img; };
  if (!over(0.25) || !over(0.75)) out.push("something lies over the photo");
  return out;
}, frame);

// The colours on the screen at a quarter and three quarters across, and what lies outside its top left corner.
async function colours(page, frame) {
  const b = await page.evaluate((frame) => { const r = document.querySelector(frame).getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }, frame);
  const png = await page.screenshot({ clip: b });
  return page.evaluate(async (b64) => {
    const img = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/png" }));
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    const at = (x, y) => [...g.getImageData(Math.round(img.width * x), Math.round(img.height * y), 1, 1).data].slice(0, 3);
    return { sky: at(0.25, 0.5), brick: at(0.75, 0.5), corner: at(0.01, 0.03) };
  }, png.toString("base64"));
}
const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 3);

module.exports = [
  {
    name: "a stop's photo and the hotel's, at rest: no filter, no blend, nothing over them, and the colours on the screen are the photo's own to its edges",
    viewport: { width: 393, height: 852 },
    async run({ page }) {
      await page.context().route(PHOTO, (route) => route.fulfill({ status: 200, contentType: "image/svg+xml", body: FLAT }));
      await open(page, { money: false, seed: seed(), tab: "days", storage: { "chi.where": "off" } });
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .r[data-id]").length > 0), "the stops draw");
      const check = async (frame, height) => {
        await until(() => page.evaluate((f) => !!document.querySelector(f + "[data-ld]"), frame), "the photo has loaded: " + frame);
        await ended(page, frame, "its development");
        assert.deepEqual(await plain(page, frame), [], frame);
        assert.equal(await page.evaluate((f) => Math.round(document.querySelector(f).getBoundingClientRect().height), frame), height);
        const c = await colours(page, frame);
        assert.ok(near(c.sky, [220, 232, 244]) && near(c.brick, [110, 47, 34]) && near(c.corner, [220, 232, 244]), frame + ": " + JSON.stringify(c));
      };
      await openStop(page, SKY);
      await ended(page, "#stopPage", "the stop's page");
      await check(stopPageOf(SKY) + " .ht-w", 200);
      await page.keyboard.press("Escape");
      await until(() => page.evaluate(() => document.getElementById("stopPage").hidden || !document.querySelector("#stopPage .sp-in")), "the page closes");
      await page.click('#rail .pg[data-date="2037-12-12"] .tk-stay');
      await atRest(page, "#stay", { message: "the hotel card opens" });
      await check("#stay .ht-w", 176);
    },
  },
  {
    name: "a tall photo is cropped from where its address says (#y=14, #y=100), from the middle without it or with any other fragment, on a stop's page and the hotel's card",
    viewport: { width: 393, height: 852 },
    async run({ page }) {
      const ask = [];
      await page.context().route(TALL, (route) => { ask.push(route.request().url()); return route.fulfill({ status: 200, contentType: "image/svg+xml", body: BANDS }); });
      // [the end of the address, what is at the middle of the frame, how the picture is placed, its address]
      const CROPS = [["#y=14", RED, "50% 14%", TALL], ["", GREEN, "50% 50%", TALL], ["#y=100", BLUE, "50% 100%", TALL], ["#y=140", GREEN, "50% 50%", TALL + "#y=140"]];
      const ids = WITH_PLAN.stops.filter((s) => s.date === "2037-12-12").slice(0, CROPS.length).map((s) => s.id);
      assert.equal(ids.length, CROPS.length, "the day has a stop for each");
      const plan = {
        ...WITH_PLAN,
        stops: WITH_PLAN.stops.map((s) => (ids.includes(s.id) ? { ...s, photo: TALL + CROPS[ids.indexOf(s.id)][0] } : s)),
        stays: WITH_PLAN.stays.map((s) => (s.id === "planstay0001" ? { ...s, photo: TALL + "#y=12" } : s)),
      };
      await open(page, { money: false, seed: plan, tab: "days", storage: { "chi.where": "off" } });
      await until(() => page.evaluate(() => document.querySelectorAll("#rail .r[data-id]").length > 0), "the stops draw");
      const check = async (frame, colour, place, src) => {
        await until(() => page.evaluate((f) => !!document.querySelector(f + "[data-ld]"), frame), "the photo has loaded: " + frame);
        await ended(page, frame, "its development");
        assert.deepEqual(await page.evaluate((f) => { const i = document.querySelector(f + " img"); return [getComputedStyle(i).objectPosition, i.src]; }, frame), [place, src]);
        const c = await colours(page, frame);
        assert.ok(near(c.sky, colour) && near(c.brick, colour), frame + " " + place + ": " + JSON.stringify(c));
      };
      for (const [i, id] of ids.entries()) {
        await openStop(page, id);
        await ended(page, "#stopPage", "the stop's page");
        await check(stopPageOf(id) + " .ht-w", ...CROPS[i].slice(1));
      }
      await page.keyboard.press("Escape");
      await until(() => page.evaluate(() => document.getElementById("stopPage").hidden || !document.querySelector("#stopPage .sp-in")), "the page closes");
      await page.click('#rail .pg[data-date="2037-12-12"] .tk-stay');
      await atRest(page, "#stay", { message: "the hotel card opens" });
      await check("#stay .ht-w", RED, "50% 12%", TALL);
      assert.ok(ask.length > 0 && ask.every((u) => u === TALL), "the photo is asked for by its plain address");
    },
  },
];
