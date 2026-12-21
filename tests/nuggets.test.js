// History nuggets (look C1): every line has a source, a known place and fits.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NUGGETS, NUGGET_AT, FLAG_STARS, stopNugget, footNugget } from "../js/nuggets.js";

test("every nugget has a source, a known place, an id and at most 120 characters", () => {
  const ids = new Set();
  for (const n of NUGGETS) {
    assert.ok(n.id && !ids.has(n.id), "unique id " + n.id);
    ids.add(n.id);
    assert.ok(NUGGET_AT.includes(n.at), n.id + ": known at");
    assert.match(n.src || "", /^https:\/\//, n.id + ": has a source");
    assert.ok(n.text.length <= 120, n.id + ": " + n.text.length + " characters");
    if (n.at === "stop") assert.ok(Array.isArray(n.match) && n.match.length && n.match.every((m) => m === m.toLowerCase()), n.id + ": lower-case match words");
    else assert.ok(n.kicker, n.id + ": a filler has a kicker");
  }
});

test("a stop gets the first nugget whose words are in its name or line, and none otherwise", () => {
  assert.equal(stopNugget({ name: "Art Institute of Chicago" }).id, "lions");
  assert.equal(stopNugget({ name: "O’Hare to downtown" }, "CTA Blue Line").id, "blueline");
  assert.equal(stopNugget({ name: "Cloud Gate" }).id, "cloudgate");
  assert.equal(stopNugget({ name: "Dinner" }), null);
  assert.equal(stopNugget(null), null);
});

test("the flag's four stars (C1): in the flag's order, each named, each story short", () => {
  assert.equal(FLAG_STARS.length, 4);
  for (const s of FLAG_STARS) {
    assert.ok(s.name && s.text, "a name and a story");
    assert.ok(s.text.length <= 40, s.text);
  }
  assert.deepEqual(FLAG_STARS.map((s) => s.text.match(/Dearborn|Fire|1893|1933/)[0]), ["Dearborn", "Fire", "1893", "1933"]);
});

test("the new lines: each stop line by a name, the river's line by a date, the end mark's line", () => {
  // Made-up stop names that carry the match words.
  const by = { picasso: "Lunch by the Picasso", secondcity: "A night at Second City", navypier: "Walk on Navy Pier", marinacity: "Coffee by Marina City", watertower: "Magnificent Mile walk", tribune: "Tribune Tower lobby", zoo: "ZooLights after dark", cloudgate: "Lakefront walk to Millennium Park" };
  for (const [id, name] of Object.entries(by)) assert.equal(stopNugget({ name }).id, id, name);
  assert.equal(footNugget("days-foot", 6, "2027-01-01").id, "canal");
  for (let i = 0; i < 9; i++) for (const d of ["", "2026-12-31", "2027-01-02", "2037-12-12"]) assert.notEqual(footNugget("days-foot", i, d).id, "canal", i + " " + d);
  assert.equal(footNugget("days-foot", 0).id, "zero");
  assert.equal(footNugget("days-foot", 1).id, "fair1893");
  assert.equal(footNugget("last-foot").id, "thirty");
  for (const n of NUGGETS) if (n.on !== undefined) assert.match(n.on, /^\d\d-\d\d$/, n.id);
});

test("a screen's filler is picked by the trip day, the same all day", () => {
  assert.equal(footNugget("days-foot", 0).id, "zero");
  assert.equal(footNugget("tickets-foot", 0).id, "orchard");
  assert.equal(footNugget("tickets-foot", 1).id, "ferris");
  assert.equal(footNugget("tickets-foot", 2).id, "orchard");
  assert.equal(footNugget("nowhere", 0), null);
});
