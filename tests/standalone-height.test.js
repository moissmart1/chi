// The Home Screen app fills the screen, whichever kind of icon opened it. iOS keeps the status-bar
// style an icon was added with, so the style in index.html says nothing about a phone that added
// the app earlier: version 12 was right for old icons and cut the bar off on new ones, version 14
// was right for new ones and left a dead band under the bar on old ones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../css/base.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const heights = [...css.matchAll(/(?:^|[}\s,])html(?:,body)?\s*\{([^}]*)\}/g)].flatMap((m) => [...m[1].matchAll(/height:\s*([^;}]+)/g)].map((h) => h[1].trim()));

// The rule's own sum, worked out for one phone.
function height(rule, { page, dvh, lvh, inset }) {
  const js = rule
    .replace(/env\(safe-area-inset-top,\s*0px\)/g, String(inset))
    .replace(/100dvh/g, String(dvh))
    .replace(/100lvh/g, String(lvh))
    .replace(/100%/g, String(page))
    .replace(/\b(max|min)\(/g, "Math.$1(")
    .replace(/\bcalc\(/g, "(");
  assert.match(js, /^[\d\s+\-*/().,Mathimnx]+$/, "only sizes this test knows: " + js);
  return Function("return " + js)();
}

const PHONES = [
  ["an icon added since version 11, solid status bar", { page: 793, dvh: 793, lvh: 852, inset: 0 }, 793],
  ["an icon added before it, dvh short by the status bar", { page: 793, dvh: 793, lvh: 852, inset: 59 }, 852],
  ["an icon added before it, dvh already the whole screen", { page: 793, dvh: 852, lvh: 852, inset: 59 }, 852],
  ["a browser tab whose toolbar is showing", { page: 714, dvh: 714, lvh: 754, inset: 0 }, 714],
  ["a phone with no inset, all sizes equal", { page: 740, dvh: 740, lvh: 740, inset: 0 }, 740],
];

test("a phone that knows none of the newer sizes keeps 100%", () => assert.equal(heights[0], "100%"));
for (const [name, phone, want] of PHONES) test("the app fills the window: " + name, () => assert.equal(height(heights.at(-1), phone), want));
// An old icon opens as an app and still answers "not standalone" (iOS 26.5): a rule behind that question never reached it.
test("the height does not wait for display-mode", () => assert.doesNotMatch(css, /display-mode/));
