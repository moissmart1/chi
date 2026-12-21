// The views that redraw pictures let go of their blob: addresses through
// letGoUrls (js/tickets.js), never with a bare URL.revokeObjectURL: revoked
// while an <img> is still loading it, the load fails and Safari logs it. The
// WebKit run caught the ticket stub doing that (2026-12-12); the pass case and
// bulk add had the same loop.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

for (const file of ["js/views/stub.js", "js/views/passcase.js", "js/views/bulkadd.js", "js/views/bookingsheet.js", "js/views/ticketpart.js"]) {
  test(file + " lets go of its picture addresses through letGoUrls, never mid-load", () => {
    const src = read(file);
    assert.equal(/URL\.revokeObjectURL\(/.test(src), false, file + " revokes a blob: address directly");
    assert.match(src, /letGoUrls\(urls, document\.images\)/);
    assert.match(src, /import \{[^}]*\bletGoUrls\b[^}]*\} from "\.\.\/tickets\.js";/);
  });
}

// The class closed: under js/ the only URL.revokeObjectURL is the one inside letGoUrls.
test("no file under js/ revokes a blob: address except letGoUrls itself", () => {
  const found = [];
  const walk = (dir) => {
    for (const e of readdirSync(new URL("../" + dir, import.meta.url), { withFileTypes: true })) {
      const p = dir + "/" + e.name;
      if (e.isDirectory()) walk(p);
      else if (/\.(m?js|cjs)$/.test(e.name)) {
        read(p).split("\n").forEach((line, i) => {
          if (/revokeObjectURL/.test(line)) found.push(p + ":" + (i + 1) + ": " + line.trim());
        });
      }
    }
  };
  walk("js");
  assert.equal(found.length, 1, "revokeObjectURL outside letGoUrls:\n" + found.join("\n"));
  const src = read("js/tickets.js");
  const start = src.indexOf("export function letGoUrls(");
  const end = src.indexOf("\n}\n", start);
  assert.ok(start >= 0 && end > start, "letGoUrls is in js/tickets.js");
  assert.match(found[0], /^js\/tickets\.js:/);
  assert.ok(src.slice(start, end).includes("revokeObjectURL"), "the one revoke is letGoUrls' own");
});

// Let go before taking the pictures out of the page: letGoUrls sees a picture still loading only through
// document.images, so a view emptied first has its addresses revoked mid-load (the stub's close did that:
// the WebKit gate run, 2026-12-21). No emptying of a view is followed, within a few lines, by its letting go.
for (const file of ["js/views/stub.js", "js/views/passcase.js", "js/views/bulkadd.js", "js/views/bookingsheet.js", "js/views/ticketpart.js"]) {
  test(file + " lets go of its pictures before it takes them out of the page", () => {
    const lines = read(file).split("\n");
    const bad = [];
    lines.forEach((line, i) => {
      if (!/\.replaceChildren\(\);/.test(line)) return;
      const after = lines.slice(i + 1, i + 4).join("\n");
      if (/\bforget\(\);|letGoUrls\(urls/.test(after)) bad.push(file + ":" + (i + 1) + ": " + line.trim());
    });
    assert.deepEqual(bad, []);
  });
}

// A picture filled in after a wait makes its address only while its box is still in the page, checked
// after the last wait: one made for a box the view drew over goes into the next drawing's list on an
// <img> outside the page, and is revoked while it loads (the stub's sniff wait did that: WebKit gate,
// 2026-12-21). A fill that guards its box (box.isConnected) checks it again after its last wait.
// (The stub's openPage closes first and shows the new box itself: it has no box to outlive.)
for (const file of ["js/views/stub.js", "js/views/passcase.js"]) {
  test(file + " makes a picture address only for a box still in the page, after its last wait", () => {
    const src = read(file);
    const bad = [];
    for (const m of src.matchAll(/URL\.createObjectURL\(/g)) {
      const before = src.slice(Math.max(0, src.lastIndexOf("\n", m.index - 1) - 600), m.index);
      const lastAwait = before.lastIndexOf("await ");
      if (lastAwait < 0 || !/box\.isConnected/.test(before)) continue;
      const tail = before.slice(lastAwait);
      if (!/isConnected/.test(tail.slice(tail.indexOf("\n")))) bad.push(src.slice(0, m.index).split("\n").length);
    }
    assert.deepEqual(bad, [], file + ": createObjectURL after an await with no isConnected check since (lines)");
  });
}
