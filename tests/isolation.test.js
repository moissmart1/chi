// This app and the Japan one (MAT) are served from the same origin, so they
// share localStorage, sessionStorage, IndexedDB, Cache Storage, Web Locks and
// the worker's messages. Nothing here may use the Japan app's names for any of
// them: every name is built from js/config.js (STORAGE_PREFIX, CACHE_PREFIX,
// NEW_VERSION_MESSAGE), or from sw.js's own PREFIX.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { APP_NAME, STORAGE_PREFIX, NEW_VERSION_MESSAGE, CACHE_PREFIX } from "../js/config.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function jsFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = dir + "/" + entry.name;
    if (entry.isDirectory()) out.push(...jsFiles(rel));
    else if (entry.name.endsWith(".js")) out.push(rel);
  }
  return out;
}

const FILES = [...jsFiles("js"), "sw.js"];
// A Japan storage key, database, cache, lock or message name in quotes
// ("mat.key", 'mat-tickets', `mat.`), the Japan worker's cache names anywhere,
// and the Japan app's published address.
const FORBIDDEN = [/["'`]mat[.-]/, /\bmat-shell/, /\bmat-fonts/, /\bmat-new-version/, /\bmat-keep-shell/, /moissmart1\.github\.io\/mat/];

test("no file in js/ or sw.js uses the Japan app's storage keys, databases, caches, messages or address", () => {
  const found = [];
  for (const f of FILES) {
    const lines = fs.readFileSync(path.join(ROOT, f), "utf8").split("\n");
    lines.forEach((line, i) => {
      for (const re of FORBIDDEN) if (re.test(line)) found.push(f + ":" + (i + 1) + "  " + line.trim());
    });
  }
  assert.deepEqual(found, []);
});

test("the storage and cache prefixes are written in one place only", () => {
  assert.equal(STORAGE_PREFIX, "chi.");
  assert.equal(CACHE_PREFIX, "chi-");
  const found = [];
  for (const f of jsFiles("js")) {
    if (f === "js/config.js") continue;
    const src = fs.readFileSync(path.join(ROOT, f), "utf8");
    if (/["'`](chi|mat)[.-]/.test(src)) found.push(f);
  }
  assert.deepEqual(found, [], "build every key and name from STORAGE_PREFIX / CACHE_PREFIX (js/config.js)");
});

test("the worker's caches and messages carry this app's own prefix", () => {
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert.match(sw, /^const PREFIX = "chi-";$/m);
  assert.match(sw, /^const SHELL_CACHE = PREFIX \+ "shell-" \+ SW_VERSION;$/m);
  assert.match(sw, /^const FONT_CACHE = PREFIX \+ "fonts";$/m);
  assert.match(sw, /n\.startsWith\(PREFIX \+ "shell-"\)/, "the purge only ever deletes this app's shells");
  assert.equal(NEW_VERSION_MESSAGE, "chi-new-version");
  assert.match(sw, /const NEW_VERSION = PREFIX \+ "new-version";/);
  assert.match(sw, /const KEEP_SHELL = PREFIX \+ "keep-shell";/);
  assert.equal(CACHE_PREFIX, "chi-", "Forget this phone removes only the caches named like sw.js's");
  const app = fs.readFileSync(path.join(ROOT, "js/app.js"), "utf8");
  assert.match(app, /type: CACHE_PREFIX \+ "keep-shell"/, "the page asks with the worker's own message");
  assert.match(app, /ev\.data\.type !== NEW_VERSION_MESSAGE/);
});

test("the manifest, the page and the offline page are this app's own", () => {
  assert.equal(APP_NAME, "Wendy’s");
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.webmanifest"), "utf8"));
  assert.equal(m.id, "./?app=chi");
  assert.equal(m.start_url, "./");
  assert.equal(m.scope, "./");
  assert.equal(m.short_name, "Wendy’s");
  assert.equal(m.name, "Wendy’s Chicago 2026");
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.match(html, /<title>Wendy’s<\/title>/);
  assert.match(html, /<meta name="apple-mobile-web-app-title" content="Wendy’s">/);
  assert.doesNotMatch(html, /\bMAT\b/);
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert.match(sw, /<title>Wendy’s<\/title>/);
  assert.doesNotMatch(sw, /\bMAT\b/);
});

// The Japan stamp book's crest and cover ("MAT 記念スタンプ帳", "JAPAN ★ MAT")
// are Japan content, left for the stage that remakes them.
const NAME_LEFT = new Set(["js/stampbook.js", "js/views/stampbook.js"]);

test("no words a person reads in js/ name the app MAT: they use APP_NAME", () => {
  const found = [];
  for (const f of jsFiles("js")) {
    if (NAME_LEFT.has(f)) continue;
    fs.readFileSync(path.join(ROOT, f), "utf8").split("\n").forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
      const strings = line.match(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g) || [];
      if (strings.some((s) => /\bMAT\b/.test(s))) found.push(f + ":" + (i + 1) + "  " + line.trim());
    });
  }
  assert.deepEqual(found, []);
});
