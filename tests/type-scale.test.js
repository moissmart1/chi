// The type scale (version 16): the two look sheets use six sizes and two fixed ones, each with one job, and no more.
// display 22 · name 17 · body 15 · key 14.5 · detail 13 · label 11.5; the nameplate 21, the bottom bar and initials 11.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SCALE = [11, 11.5, 13, 14.5, 15, 17, 21, 22];
const TYPED = 16; // a field a person types into: under 16 px an iPhone zooms the page when it is tapped

const read = (f) => readFileSync(new URL("../css/" + f, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// Every rule that sets a size: [selector, px].
function sizes(css) {
  const out = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].trim();
    if (sel.startsWith("@font-face")) continue;
    for (const d of m[2].split(";")) {
      const [prop, ...rest] = d.split(":");
      const p = prop.trim(), v = rest.join(":");
      if (p !== "font" && p !== "font-size" && !p.startsWith("--t-")) continue;
      const px = v.match(/(\d*\.?\d+)px/);
      if (px) out.push([sel, +px[1]]);
      else if (p === "font-size" && /(em|rem|%|vw)/.test(v)) out.push([sel, v.trim()]);
    }
  }
  return out;
}

// Figures read at arm's length or across a counter, not running text: they keep a size of their own.
const FIGURES = [
  /^(\.stay )?\.bk-g b$/,                  // the booking number on the hotel's card, on a narrow phone
  /^#tix \.tstub\.is-stay \.ref-big b(\.is-long)?$/, // the stay's booking number, held up at the desk
  /\.en-code/,                           // the door code
];
const field = (sel) => /input|textarea|select|\.ba-pick|\.lk-in/.test(sel);
const hidden = (sel) => /\.bar-t$/.test(sel); // read aloud only: 1 px, nothing on the screen

for (const f of ["look-sunday.css", "paper-sheets.css"]) {
  test("type scale: " + f + " sets no size outside the scale", () => {
    const odd = sizes(read(f)).filter(([sel, px]) => !SCALE.includes(px)
      && !(px === TYPED && field(sel)) && !FIGURES.some((r) => r.test(sel)) && !(px <= 1 && hidden(sel)));
    assert.deepEqual(odd, []);
  });
}

test("type scale: every size of it is in use", () => {
  const used = new Set([...sizes(read("look-sunday.css")), ...sizes(read("paper-sheets.css"))].map(([, px]) => px));
  assert.deepEqual(SCALE.filter((px) => !used.has(px)), []);
});
