// Look C1 ("Sunday Magazine", css/look-sunday.css): its contrast, and the pure parts of its head and moments.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { folioDate, weekLetter, dateline, plateLine } from "../js/format.js";

const css = readFileSync(new URL("../css/look-sunday.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const root = {};
for (const m of css.matchAll(/:root\s*\{([^}]*)\}/g)) {
  for (const part of m[1].split(";")) {
    const at = part.indexOf(":");
    if (at > 0 && part.trim().startsWith("--")) root[part.slice(0, at).trim()] = part.slice(at + 1).trim();
  }
}
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test("the look names itself and every colour token it prints with is a plain colour", () => {
  assert.equal(root["--look"], "sunday");
  for (const k of ["--bg", "--tint", "--ink", "--ink2", "--muted", "--accent", "--accent2", "--warn", "--ok", "--hair"]) assert.match(root[k] || "", /^#[0-9A-F]{6}$/i, k);
});

for (const ground of ["--bg", "--tint"]) {
  for (const [ink, least] of [["--ink", 7], ["--ink2", 7], ["--muted", 4.5], ["--accent", 4.5], ["--accent2", 4.5], ["--warn", 4.5], ["--ok", 4.5]]) {
    test("contrast: " + ink + " on " + ground + " is at least " + least + ":1 (WCAG)", () => {
      const r = ratio(root[ink], root[ground]);
      assert.ok(r >= least, ink + " on " + ground + " is " + r.toFixed(2) + ":1");
    });
  }
}

// B1, the lamps on at sunset: the day's lamp and the evening's together, at their peak, over the page.
test("the evening lamp over the day lamp: the words still read (ink 12:1, ink2 8:1, muted and accent 4.5:1)", () => {
  const peak = (v) => Math.max(...[...String(v).matchAll(/rgba\(\s*236\s*,\s*160\s*,\s*70\s*,\s*([\d.]+)\s*\)/g)].map((m) => Number(m[1])));
  const a = peak(root["--lamp"]);
  const b = peak(root["--lamp-eve"]);
  assert.equal(a, 0.13);
  assert.equal(b, 0.105);
  const alpha = 1 - (1 - a) * (1 - b);
  const bg = [1, 3, 5].map((i) => parseInt(root["--bg"].slice(i, i + 2), 16));
  const lit = "#" + [0xec, 0xa0, 0x46].map((c, i) => Math.round(c * alpha + bg[i] * (1 - alpha)).toString(16).padStart(2, "0")).join("");
  for (const [ink, least] of [["--ink", 12], ["--ink2", 8], ["--muted", 4.5], ["--accent", 4.5]]) {
    const r = ratio(root[ink], lit);
    assert.ok(r >= least, ink + " under both lamps is " + r.toFixed(2) + ":1");
  }
});

test("a filled key (the page's colour on ink) is at least 7:1", () => {
  assert.ok(ratio(root["--bg"], root["--ink"]) >= 7);
});

test("the head's words: the folio date, the week letter, the dateline and the nameplate's line", () => {
  assert.equal(folioDate("2026-12-26"), "Sat Dec 26");
  assert.equal(folioDate("2027-01-01"), "Fri Jan 1");
  assert.deepEqual(["2026-12-26", "2026-12-27", "2026-12-28", "2027-01-01"].map(weekLetter), ["S", "S", "M", "F"]);
  assert.equal(dateline("Chicago", "2026-12-26"), "Chicago, Dec. 26");
  assert.equal(dateline("Chicago", "2027-01-01"), "Chicago, Jan. 1");
  assert.equal(dateline("Lima", "2027-04-08"), "Lima, April 8");
  assert.equal(dateline("Cusco", "2027-09-02"), "Cusco, Sept. 2");
  assert.equal(plateLine("Chicago", "2026-12-26"), "Chicago · Winter 2026");
  assert.equal(plateLine("Lima", "2027-04-08"), "Lima · Spring 2027");
  assert.equal(plateLine("Chicago", ""), "Chicago");
});

test("the look never styles the placemat: no rule in the look layer names #book or a class of the placemat's", () => {
  assert.equal(/#book\b/.test(css), false);
  // The placemat's own classes, as css/placemat.css names them (the booking slip's .bk-form, .bk-g, .bk-mark are not its).
  const mat = readFileSync(new URL("../css/placemat.css", import.meta.url), "utf8");
  const own = [...new Set(mat.match(/\.bk-[\w-]+/g))];
  assert.ok(own.length > 20, "the placemat's classes were read");
  assert.deepEqual(own.filter((c) => new RegExp("\\" + c + "(?![\\w-])").test(css)), []);
});

test("All square's line: one payment names who paid whom, how much and when; more give the count and the total", async () => {
  await import("./stand-in-dom.mjs");
  const { squareLine } = await import("../js/views/slip.js");
  const at = new Date(2026, 11, 27, 21, 14).toISOString(); // the phone's own clock, as a stamp's day is
  assert.equal(squareLine([{ from: "Izzah", to: "Mo", cad: 827.97, stampedAt: at }], "Mo"), "Izzah paid you $827.97. Sun Dec 27, 21:14.");
  assert.equal(squareLine([{ from: "Mo", to: "Izzah", cad: 12.5, stampedAt: at }], "Mo"), "You paid Izzah $12.50. Sun Dec 27, 21:14.");
  assert.equal(squareLine([{ from: "Izzah", to: "Mo", cad: 1000, stampedAt: at }, { from: "Mo", to: "Ana", cad: 349.01, stampedAt: at }], "Mo"), "2 payments, $1,349.01 in all. The last Sun Dec 27, 21:14.");
  assert.equal(squareLine([], "Mo"), "");
});
