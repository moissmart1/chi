// A stop photo's credit line (js/photocredit.js): the author and licence from the photo's own Commons page,
// keyed by a short hash of its address so the public file never lists the trip's photos or places.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { photoKey, photoCredit, CREDITS } from "../js/photocredit.js";
import { fileOf, plain, nameOf, authorsFrom, creditsFor } from "../scripts/photo-credits.mjs";
import "./stand-in-dom.mjs";
import { stopPageEl } from "../js/views/ticket.js";

const SRC = readFileSync(new URL("../js/photocredit.js", import.meta.url), "utf8");
const MADE_UP = "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0a/Made_up_test_square.jpg/640px-Made_up_test_square.jpg";

test("the key is 8 hex figures, the same for the same address (trimmed), different for another", () => {
  assert.match(photoKey(MADE_UP), /^[0-9a-f]{8}$/);
  assert.equal(photoKey(" " + MADE_UP + " "), photoKey(MADE_UP));
  assert.notEqual(photoKey(MADE_UP), photoKey(MADE_UP + "x"));
  assert.equal(photoKey(undefined), photoKey(""));
});

test("a Commons photo not in the list keeps the plain line; a photo from elsewhere has none", () => {
  assert.equal(photoCredit(MADE_UP), "Photo: Wikimedia Commons");
  assert.equal(photoCredit("https://example.com/a.jpg"), "");
  assert.equal(photoCredit(""), "");
  assert.equal(photoCredit(null), "");
});

test("a photo in the list: Photo: author, licence (Wikimedia Commons), on the stop's page too", () => {
  const k = photoKey(MADE_UP);
  CREDITS[k] = ["A. Maker", "CC BY-SA 4.0"];
  try {
    assert.equal(photoCredit(MADE_UP), "Photo: A. Maker, CC BY-SA 4.0 (Wikimedia Commons)");
    const p = stopPageEl({ id: "s1", date: "2037-12-28", time: "10:00", title: "A square", photo: MADE_UP }, {
      day: { date: "2037-12-28" }, number: 1, count: 2, state: "later", header: {}, stops: [], stays: [], total: 0, stay: null, nextId: null, minutes: 0, today: "2037-12-27", tripName: "Test trip",
    });
    assert.equal(p.querySelector(".sp-ph figcaption").textContent, "Photo: A. Maker, CC BY-SA 4.0 (Wikimedia Commons)");
  } finally {
    delete CREDITS[k];
  }
});

test("a photo's credit is found with the crop or without it", () => {
  const url = "https://upload.wikimedia.org/wikipedia/commons/0/0a/Made_up_tall.jpg";
  assert.equal(photoKey(url + "#y=14"), photoKey(url));
  CREDITS[photoKey(url)] = ["A. Maker", "CC0"];
  try {
    assert.equal(photoCredit(url + "#y=14"), "Photo: A. Maker, CC0 (Wikimedia Commons)");
  } finally {
    delete CREDITS[photoKey(url)];
  }
});

const UNSPLASH = "https://images.unsplash.com/photo-0000000000000-made0up0test?w=1280&q=80&fm=jpg";
const SOON = "https://upload.wikimedia.org/wikipedia/commons/0/0b/Made_up_soon.jpg";
const PEXELS = "https://images.pexels.com/photos/1/made-up-photo-1.jpeg?auto=compress&w=1280";

test("Unsplash and Pexels: the author and the site when the list has the photo, no line when it does not", () => {
  for (const [url, licence, line] of [[UNSPLASH, "Unsplash License", "Photo: A. Maker, Unsplash"], [PEXELS, "Pexels License", "Photo: A. Maker, Pexels"]]) {
    assert.equal(photoCredit(url), "", "not in the list: no line, as before");
    CREDITS[photoKey(url)] = ["A. Maker", licence];
    try {
      assert.equal(photoCredit(url), line);
      assert.equal(photoCredit(url + "#y=12"), line);
    } finally {
      delete CREDITS[photoKey(url)];
    }
  }
});

test("only those three hosts have a credit: another address has none even with an entry", () => {
  for (const url of ["https://example.test/a.jpg", "http://images.unsplash.com/a", "https://images.unsplash.com.example.test/a", "https://unsplash.com/a", "https://example.test/images.pexels.com/a.jpg"]) {
    CREDITS[photoKey(url)] = ["A. Maker", "Unsplash License"];
    try {
      assert.equal(photoCredit(url), "", url);
    } finally {
      delete CREDITS[photoKey(url)];
    }
  }
});

test("every entry is a hash key and two short plain strings, an author and a known licence; no address, file or host in them", () => {
  for (const [k, v] of Object.entries(CREDITS)) {
    assert.match(k, /^[0-9a-f]{8}$/);
    assert.ok(Array.isArray(v) && v.length === 2, "two strings");
    const [author, licence] = v;
    assert.ok(typeof author === "string" && author.length > 0 && author.length <= 60, "an author");
    assert.match(licence, /^(CC BY(-SA)? \d\.\d|CC0|Public domain|Unsplash License|Pexels License)$/);
    for (const s of v) assert.doesNotMatch(s, /https?:|www\.|\.(jpe?g|png|gif|tiff?|svg|webp)\b|upload\.|\/|<|>/i);
  }
});

test("the generator's helpers: a file's name from either address form, the author's words from Commons' HTML", () => {
  assert.equal(fileOf(MADE_UP), "Made up test square.jpg");
  assert.equal(fileOf("https://upload.wikimedia.org/wikipedia/commons/0/0a/Made_up%20square.jpg"), "Made up square.jpg");
  assert.equal(fileOf("https://example.com/x.jpg"), "");
  assert.equal(plain('<a href="//commons.wikimedia.org/wiki/User:Someone" title="User:Someone">Some&nbsp;One</a>'), "Some One");
  assert.equal(plain("User:Someone"), "Someone");
  assert.equal(plain("x".repeat(61)), "", "too long: no credit");
});

test("the generator: Commons from its own pages or the private list with its licence, the other two from the private list, the crop never in a key", () => {
  assert.equal(nameOf(UNSPLASH), "photo-0000000000000-made0up0test");
  assert.equal(nameOf(PEXELS + "#y=12"), "made-up-photo-1.jpeg");
  assert.equal(nameOf(MADE_UP), "Made up test square.jpg");
  assert.equal(nameOf("https://example.com/x.jpg"), "");
  const list = authorsFrom([
    { url: UNSPLASH + "#y=12", author: " <b>Una</b> Maker ", licence: "anything", focus: "12%" },
    { url: PEXELS, author: "" },
    { url: MADE_UP, author: "Not Read", licence: "All rights reserved" },
    { url: SOON + "#y=14", author: "B. Maker", licence: "CC BY 2.0" },
    null,
  ]);
  const { credits, missing } = creditsFor([MADE_UP + "#y=14", SOON, UNSPLASH, PEXELS, "https://example.com/x.jpg"], new Map([["Made up test square.jpg", { author: "A. Maker", licence: "CC0" }]]), list);
  assert.deepEqual(credits, { [photoKey(MADE_UP)]: ["A. Maker", "CC0"], [photoKey(SOON)]: ["B. Maker", "CC BY 2.0"], [photoKey(UNSPLASH)]: ["Una Maker", "Unsplash License"] });
  assert.equal(missing, 1, "the Pexels photo with no author");
  assert.deepEqual([...authorsFrom({})], [], "a file that is not a list gives none");
});

// Held against the live trip: scripts/photo-credits.mjs writes the trip's photo addresses, their files' names
// and the stops' and stays' titles and places to ~/.config/chi/photo-check.json (outside the repository). On a
// machine without it (CI) this case has nothing to hold the file against and says so. It never prints them.
const CHECK = join(process.env.CHI_PRIVATE_DIR || join(homedir(), ".config", "chi"), "photo-check.json");
test("the public file holds no photo address, no file name and no title or place from the live trip", { skip: existsSync(CHECK) ? false : "no " + CHECK + " on this machine" }, () => {
  const c = JSON.parse(readFileSync(CHECK, "utf8"));
  const low = SRC.toLowerCase();
  const stem = (f) => f.replace(/\.[a-z0-9]+$/i, "");
  const hits = (list) => list.filter((s) => typeof s === "string" && s.trim().length >= 4 && low.includes(s.trim().toLowerCase())).length;
  assert.ok(c.urls.length > 0 && c.words.length > 0, "the check file has the trip's photos and places");
  assert.equal(hits(c.urls), 0, "photo addresses in the file");
  assert.equal(hits(c.files), 0, "file names in the file");
  assert.equal(hits(c.files.map(stem)), 0, "file names (without their ending) in the file");
  assert.equal(hits(c.words), 0, "titles or places in the file");
  // And the list is not stale: every entry belongs to a photo the trip has.
  const live = new Set(c.urls.map(photoKey));
  assert.equal(Object.keys(CREDITS).filter((k) => !live.has(k)).length, 0, "entries for photos the trip no longer has");
});
