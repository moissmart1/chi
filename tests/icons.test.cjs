// The app icon (Mo's pick A, 2026-12-21): one SVG drawn by scripts/make-icons.cjs, the Bean in brown
// halftone on ivory with four Chicago stars under it; the favicon is the Bean alone. The PNGs are what
// the script renders, and the manifest and the page point at them.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { iconSVG, faviconSVG } = require("../scripts/make-icons.cjs");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f));

test("the master SVG: an ivory square, the Bean, four stars, no letters; the files on disk are the script's", () => {
  const svg = iconSVG();
  assert.match(svg, /<rect width="512" height="512" fill="#F5EFE2"\/>/);
  assert.equal((svg.match(/<polygon /g) || []).length, 4, "four stars");
  assert.ok((svg.match(/fill="#7A3E1D"/g) || []).length >= 5, "the stars and the dots in brown");
  assert.equal(/<text|font-family/.test(svg), false, "no letters");
  assert.equal(read("icons/icon.svg").toString().trim(), svg);
  assert.equal(read("icons/favicon.svg").toString().trim(), faviconSVG());
  assert.equal(/<polygon |<text/.test(faviconSVG()), false, "the favicon is the Bean alone");
});

test("everything sits inside the middle 80% (51.2 to 460.8), so a masked icon cuts nothing", () => {
  const svg = iconSVG();
  // The Bean: translate(56 122) scale(2) over its 200 x 102 box.
  const [, tx, ty, k] = /<g transform="translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)">/.exec(svg).map(Number);
  assert.ok(tx >= 51.2 && tx + 200 * k <= 460.8 && ty >= 51.2 && ty + 102 * k <= 460.8, "the Bean");
  for (const m of svg.matchAll(/translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)" points/g)) {
    const [x, y, s] = [Number(m[1]), Number(m[2]), Number(m[3])];
    assert.ok(x - 10 * s >= 51.2 && x + 10 * s <= 460.8 && y - 10 * s >= 51.2 && y + 10 * s <= 460.8, "a star at " + x + "," + y);
  }
});

test("the PNGs are 180, 192 and 512 square; the manifest and the page name them, in the look's ivory", () => {
  for (const n of [180, 192, 512]) {
    const png = read("icons/icon-" + n + ".png");
    assert.equal(png.toString("latin1", 1, 4), "PNG");
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [n, n], "icon-" + n);
  }
  const m = JSON.parse(read("manifest.webmanifest"));
  assert.equal(m.background_color, "#F5EFE2");
  assert.equal(m.theme_color, "#F5EFE2");
  assert.deepEqual(m.icons.map((i) => i.src + " " + i.sizes), ["icons/icon-180.png 180x180", "icons/icon-192.png 192x192", "icons/icon-512.png 512x512", "icons/icon-512.png 512x512"]);
  const html = read("index.html").toString();
  assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="icons\/favicon\.svg">/);
  assert.match(html, /<link rel="apple-touch-icon" href="icons\/icon-180\.png">/);
  assert.match(html, /<meta name="theme-color" content="#F5EFE2">/);
  assert.match(html, /<meta name="apple-mobile-web-app-status-bar-style" content="default">/);
});
