// The Home Screen app's height must match its status-bar style (iPhone check, 2026-12-22).
// With "black-translucent" (MAT) the page runs under the status bar, 100% comes out short by
// the top inset, and 100lvh (the whole screen) is right. With "default" (Wendy's) the page
// starts below the status bar, so 100lvh is taller than the window by the status bar and the
// bottom bar is cut off at the screen's edge; 100dvh is the window there.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../css/base.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const style = (html.match(/apple-mobile-web-app-status-bar-style"\s+content="([^"]+)"/) || [])[1];
const standalone = (css.match(/@media\s*\(display-mode:\s*standalone\)\s*\{([\s\S]*?)\}\s*\}/) || [])[1] || "";

test("the Home Screen height rule fits the status-bar style", () => {
  assert.ok(style, "index.html names a status-bar style");
  assert.match(standalone, /html\s*\{[^}]*height:\s*100%/, "a phone without dvh/lvh keeps 100%");
  if (style === "black-translucent") {
    assert.match(standalone, /100lvh/, "under a see-through status bar the page takes the whole screen");
  } else {
    assert.doesNotMatch(standalone, /lvh/, "with a solid status bar the whole screen (lvh) overshoots the window by the status bar");
    assert.match(standalone, /100dvh/, "the window's own height");
  }
});
