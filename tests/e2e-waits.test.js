// A fixed wait is never the proof that a motion has ended. The gate caught two cases that waited
// a set time (150 + 600 ms, 260 + 340 ms) and then required the motion's end state; on a slow runner
// the motion was still going (effects-c1 A1 and C2, 2026-12-21). The rule for the effects files:
// after a page.waitForTimeout, no assertion comes before a real wait for the condition (until, ended,
// atRest, or an animation's finished promise). A fixed wait may stay for a mid-motion picture (a
// shot asserts nothing). A fixed window that is itself the point (nothing happens within it) says
// so on its line: "fixed window:" and why.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const DIR = new URL("./e2e/", import.meta.url);
const FILES = readdirSync(DIR).filter((f) => /^(effects.*|sunday)\.e2e\.cjs$/.test(f)).sort();
const REAL_WAIT = /\b(until|ended|atRest)\(|\.finished\b/;
const CASE_END = /^(\}\);|cases\.push\()/;

// Lines (1-based) of the fixed waits followed by an assertion before any real wait.
export function racyWaits(src) {
  const lines = src.split("\n");
  const bad = [];
  lines.forEach((line, i) => {
    const at = line.indexOf("waitForTimeout(");
    if (at < 0 || /fixed window:\s*\S/.test(line)) return;
    const rest = [line.slice(at + "waitForTimeout(".length), ...lines.slice(i + 1)];
    for (const [j, l] of rest.entries()) {
      if (j > 0 && (CASE_END.test(l) || /waitForTimeout\(/.test(l))) break;
      // The real wait comes first on its line when it is before the assertion there.
      const w = l.search(REAL_WAIT);
      const a = l.search(/\bassert\b/);
      if (a >= 0 && (w < 0 || a < w)) {
        bad.push(i + 1);
        break;
      }
      if (w >= 0) break;
    }
  });
  return bad;
}

test("the effects e2e files are found", () => {
  assert.ok(FILES.includes("effects-c1.e2e.cjs") && FILES.includes("sunday.e2e.cjs"), FILES.join(", "));
});

for (const f of FILES) {
  test(f + ": no assertion after a fixed wait before a real wait for its condition", () => {
    assert.deepEqual(racyWaits(readFileSync(new URL(f, DIR), "utf8")), []);
  });
}

test("the scan sees the gate's race: a fixed wait, then the end state asserted", () => {
  const src = [
    "    await page.waitForTimeout(260);",
    "    await shot(page, \"c2-peak\");",
    "    await page.waitForTimeout(340);",
    "    const river = await page.evaluate(() => getComputedStyle(n, \"::after\").transform);",
    "    assert.equal(river, \"none\");",
  ].join("\n");
  assert.deepEqual(racyWaits(src), [3]);
  assert.deepEqual(racyWaits(src.replace("await page.waitForTimeout(340);", "await ended(page, sel);")), []);
  assert.deepEqual(racyWaits("    await page.waitForTimeout(90); assert.ok(x);"), [1]);
  assert.deepEqual(racyWaits("    await page.waitForTimeout(90); // fixed window: nothing may come in it\n    assert.ok(x);"), []);
});
