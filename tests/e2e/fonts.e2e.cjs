// Check the glyphs Chromium actually used. A declared CSS family, or a
// successful document.fonts.check(), can still mean a system fallback.
const assert = require("node:assert/strict");
const { open, until } = require("./helpers.cjs");
const { FACES, FONT_HOSTS } = require("./font-routes.cjs");

module.exports = [{
  name: "the text renders with each face, weight and style the app asks for, from its own files: no request to a font host",
  async run({ page }) {
    const asked = [];
    page.on("request", (r) => {
      const host = new URL(r.url()).hostname;
      if (FONT_HOSTS.includes(host)) asked.push(r.url());
    });
    const own = [];
    page.on("response", (r) => {
      if (/\/fonts\/[\w-]+\.woff2$/.test(new URL(r.url()).pathname)) own.push(new URL(r.url()).pathname);
    });
    await open(page);
    const faces = FACES;
    const session = await page.context().newCDPSession(page);
    await session.send("DOM.enable");
    await session.send("CSS.enable");
    const { root } = await session.send("DOM.getDocument");
    for (const [family, weight, style] of faces) {
      const loadedFaces = await page.evaluate(async ([family, weight, style]) => {
        const sample = document.createElement("span");
        sample.id = "font-sample";
        sample.style.position = "fixed";
        sample.style.top = "0";
        sample.style.fontFamily = '"' + family + '"';
        sample.style.fontWeight = String(weight);
        sample.style.fontStyle = style;
        sample.textContent = "Chicago 12:30";
        document.body.append(sample);
        const loaded = await document.fonts.load(style + " " + weight + ' 16px "' + family + '"', sample.textContent);
        sample.getBoundingClientRect();
        return loaded.map(face => ({ weight: face.weight, style: face.style }));
      }, [family, weight, style]);
      const { nodeId } = await session.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#font-sample" });
      let fonts;
      await until(async () => {
        ({ fonts } = await session.send("CSS.getPlatformFontsForNode", { nodeId }));
        return fonts.length > 0;
      }, family + " was painted");
      assert.ok(fonts.every(f => f.isCustomFont && f.familyName.startsWith(family)),
        family + " " + weight + " " + style + " rendered with " + JSON.stringify(fonts));
      // A variable file is one face for a range of weights ("100 900"); a static one names its weight.
      const covers = (w) => { const [lo, hi = lo] = String(w).split(" ").map(Number); return lo <= weight && weight <= hi; };
      assert.ok(loadedFaces.length > 0 && loadedFaces.every(f => covers(f.weight) && f.style === style), family + " " + weight + " " + style + ": " + JSON.stringify(loadedFaces));
      await page.locator("#font-sample").evaluate(el => el.remove());
    }
    assert.deepEqual(asked, [], "no request to a font host");
    assert.ok(own.length >= 4, "the faces came from the app's own fonts/: " + JSON.stringify(own));
  },
}];

module.exports.push({
  name: "overlap checks distinguish glyphs that touch from overlapping font boxes",
  async run({ page }) {
    await open(page);
    const ink = await page.evaluateHandle(require("./text-ink.cjs"));
    const result = await page.evaluate(async (ink) => {
      await document.fonts.load('800 20px "Libre Franklin"', "M");
      const label = () => {
        const span = document.createElement("span");
        Object.assign(span.style, { position: "fixed", left: "10px", top: "10px", font: '800 20px "Libre Franklin"' });
        span.textContent = "M";
        document.body.append(span);
        return span;
      };
      const upper = label(), lower = label();
      const line = (el) => {
        const range = document.createRange();
        range.selectNodeContents(el.firstChild);
        return range.getBoundingClientRect();
      };
      const collides = () => ink(upper.firstChild)[0].bottom > ink(lower.firstChild)[0].top;
      lower.style.top = (10 + line(upper).height - 2) + "px";
      const boxesOverlap = line(upper).bottom > line(lower).top;
      const separatedInk = !collides();
      lower.style.top = upper.style.top;
      return { boxesOverlap, separatedInk, overprintedInk: collides() };
    }, ink);
    assert.deepEqual(result, { boxesOverlap: true, separatedInk: true, overprintedInk: true });
  },
});
