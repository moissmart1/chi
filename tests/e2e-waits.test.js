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
// totop and days joined on 2026-12-22 (v12 gate, WebKit): a timer on the page's clock judged after a set real time.
// seal joined the same day (v13 hotfix gate, Chromium): "before" was measured 400 ms after the stamp's 0.2 s
// shake began, while the shake still had half a pixel to go, and compared later.
const FILES = readdirSync(DIR).filter((f) => /^(effects.*|sunday|totop|days|seal)\.e2e\.cjs$/.test(f)).sort();
const REAL_WAIT = /\b(until|ended|atRest)\(|\.finished\b/;
const CASE_END = /^(\}\);|cases\.push\(|module\.exports\b)|^\s*name:/; // the case ends, or the next one begins

// Lines (1-based) of the fixed waits followed by an assertion, or by a reading of the page kept for a later
// assertion (const or let x = await ...), before any real wait.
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
      const a = l.search(/\bassert\b|^\s*(const|let)\s+[\w{}\[\], ]+\s*=\s*await\b/);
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
  assert.ok(["effects-c1", "sunday", "totop", "days"].every((f) => FILES.includes(f + ".e2e.cjs")), FILES.join(", "));
});

// The back-to-top circle's drawn state (shown, gone: its computed opacity and visibility) is only ever
// waited for. Read once, WebKit can report a faded-in circle at an opacity of 0.02 to 0.17 for a moment
// with its class on and nothing changed (v12 gate, 2026-12-22: "still there just before the wait ends"
// failed once on GitHub, and 9 of 24 runs locally read it so within 60 reads). What the idle wait sets
// (the class and aria-hidden) is what a timing assertion reads.
export function drawnReadOnce(src) {
  return src.split("\n").flatMap((l, i) => (/\bassert\b[^;]*\bawait (shown|gone)\(/.test(l) ? [i + 1] : []));
}
test("totop.e2e.cjs: no assertion reads the drawn circle once", () => {
  assert.deepEqual(drawnReadOnce(readFileSync(new URL("totop.e2e.cjs", DIR), "utf8")), []);
});
test("the scan sees the gate's misread: a timing assertion on the drawn circle", () => {
  assert.deepEqual(drawnReadOnce('      assert.equal(await shown(page), true, "still there just before the wait ends");'), [1]);
  assert.deepEqual(drawnReadOnce('      assert.equal(await isOn(page), true, "still there just before the wait ends");'), []);
  assert.deepEqual(drawnReadOnce('      await until(() => gone(page), "gone under the register");'), []);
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
  // The hotfix gate's race (seal, 2026-12-22): a place measured after a fixed wait, compared later.
  const kept = ["      await page.waitForTimeout(400);", "      const before = await places(page);", "      await until(() => split(page), \"split\");", "      assert.ok(same(before, await places(page)));"].join("\n");
  assert.deepEqual(racyWaits(kept), [1]);
  assert.deepEqual(racyWaits(kept.replace("await page.waitForTimeout(400);", "await ended(page, \"#slip\");")), []);
  assert.deepEqual(racyWaits("    await page.waitForTimeout(90); // fixed window: nothing may come in it\n    assert.ok(x);"), []);
});
