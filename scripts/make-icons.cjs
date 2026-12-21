// Draws the home-screen icons from one SVG (Mo's pick A, 2026-12-21): the Bean
// (Cloud Gate) printed in brown halftone on ivory, a little above the middle,
// with the four six-point stars of Chicago's flag in a row under it. Writes
// icons/icon.svg (the master), icons/icon-180.png (iOS), icons/icon-192.png
// and icons/icon-512.png, and icons/favicon.svg (the Bean alone, for the tab
// and any badge). Everything sits inside the middle 80%, so the same picture
// is safe as a maskable icon. No transparency; no font needed.
//
// Run with: node scripts/make-icons.cjs   (needs local Chrome)

const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright-core");

const ROOT = path.join(__dirname, "..");
const IVORY = "#F5EFE2";
const BROWN = "#7A3E1D";
const BEAN = "M24,98 C6,98 0,76 5,58 C14,22 56,4 100,4 C144,4 186,22 195,58 C200,76 194,98 176,98 L146,98 C138,98 130,66 100,66 C70,66 62,98 54,98 Z";
// A six-point star, outer radius 10, inner 4.2 (the flag's star, as in the look's ornament).
const STAR = "0,-10 2.1,-3.64 8.66,-5 4.2,0 8.66,5 2.1,3.64 0,10 -2.1,3.64 -8.66,5 -4.2,0 -8.66,-5 -2.1,-3.64";

// The Bean in its own 200 x 102 box: 45° dots, faded toward the top, and a thin outline.
function bean(id) {
  return (
    `<defs><pattern id="d${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="2.5" cy="2.5" r="1.9" fill="${BROWN}"/></pattern>` +
    `<linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".45" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>` +
    `<mask id="m${id}"><path d="${BEAN}" fill="url(#g${id})"/></mask></defs>` +
    `<rect width="200" height="102" fill="url(#d${id})" mask="url(#m${id})"/>` +
    `<path d="${BEAN}" fill="none" stroke="${BROWN}" stroke-width="1.6"/>`
  );
}

// 512 x 512: the Bean 400 wide from x 56 (the safe zone is 51.2 to 460.8),
// y 122 to 326; the stars 29 px, 12.8 apart, from y 361; the block is centred.
function iconSVG() {
  const s = 29 / 20;
  const stars = [0, 1, 2, 3].map((i) => {
    const cx = 178.8 + 14.5 + i * (29 + 12.8);
    return `<polygon fill="${BROWN}" transform="translate(${cx.toFixed(1)} 375.5) scale(${s})" points="${STAR}"/>`;
  });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">` +
    `<rect width="512" height="512" fill="${IVORY}"/>` +
    `<g transform="translate(56 122) scale(2)">${bean("i")}</g>` +
    stars.join("") +
    `</svg>`
  );
}

// The Bean alone, centred on ivory, for the browser tab and a badge.
function faviconSVG() {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">` +
    `<rect width="64" height="64" rx="12" fill="${IVORY}"/>` +
    `<g transform="translate(5 19.5) scale(.27)">${bean("f")}</g>` +
    `</svg>`
  );
}

const ICONS = [
  { size: 180, file: "icon-180.png" },
  { size: 192, file: "icon-192.png" },
  { size: 512, file: "icon-512.png" },
];

async function main() {
  const svg = iconSVG();
  fs.mkdirSync(path.join(ROOT, "icons"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "icons", "icon.svg"), svg + "\n");
  fs.writeFileSync(path.join(ROOT, "icons", "favicon.svg"), faviconSVG() + "\n");
  console.log("wrote icons/icon.svg and icons/favicon.svg");
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const icon of ICONS) {
      const ctx = await browser.newContext({ viewport: { width: icon.size, height: icon.size }, deviceScaleFactor: 1 });
      const p = await ctx.newPage();
      const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:${icon.size}px;height:${icon.size}px;background:${IVORY};overflow:hidden}svg{display:block;width:${icon.size}px;height:${icon.size}px}</style></head><body>${svg}</body></html>`;
      await p.setContent(html, { waitUntil: "load" });
      await p.screenshot({ path: path.join(ROOT, "icons", icon.file), omitBackground: false });
      await ctx.close();
      console.log("wrote icons/" + icon.file);
    }
  } finally {
    await browser.close();
  }
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
}

module.exports = { iconSVG, faviconSVG };
