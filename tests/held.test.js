// The words a name is printed with (js/format.js held): what must not part at a line's end is held together.
import test from "node:test";
import assert from "node:assert/strict";
import { held } from "../js/format.js";

const S = "\u00a0"; // a space no line ends at
const G = "\u2060"; // a join with no width
const plain = (w) => w.replaceAll(S, " ").replaceAll(G, "");

test("a train line keeps its name whole, for each of the eight colours and no other word", () => {
  for (const c of ["Blue", "Red", "Green", "Brown", "Orange", "Pink", "Purple", "Yellow"]) assert.equal(held("Take the " + c + " Line downtown"), "Take the " + c + S + "Line downtown");
  assert.equal(held("Pass, Blue Line, then Red Line"), "Pass, Blue" + S + "Line, then Red" + S + "Line");
  for (const w of ["Finish Line", "a blue line", "Blue Liner", "Bluer Line"]) assert.equal(held(w), w);
});

test("an arrow is never broken inside, and stands with its words when the three are short", () => {
  assert.equal(held("Flights AAA<->BBB (Dec 26)"), "Flights AAA" + G + "<" + G + "-" + G + ">" + G + "BBB (Dec 26)");
  assert.equal(held("Home -> Lakeport"), "Home" + S + "-" + G + ">" + S + "Lakeport");
  assert.equal(held("Home → Lakeport"), "Home" + S + "→" + S + "Lakeport");
  assert.equal(held("A <- B"), "A" + S + "<" + G + "-" + S + "B");
  // Too long for one line: whole still, with the word before it.
  assert.equal(held("Northernmosttown -> Southernmosttown"), "Northernmosttown" + S + "-" + G + "> Southernmosttown");
  assert.equal(held("go ->"), "go" + S + "-" + G + ">");
  for (const w of ["09:00-17:00", "a well-known place", "5 < 6", "River–North"]) assert.equal(held(w), w);
});

test("a plus never starts a line", () => {
  assert.equal(held("A plan + dinner + a show"), "A plan" + S + "+ dinner" + S + "+ a show");
  for (const w of ["+ Add", "a+b", "+1 555 0100", "call +1 555 0100"]) assert.equal(held(w), w);
});

test("the words themselves never change, and nothing is no words", () => {
  for (const w of ["AAA<->BBB + Blue Line -> C", "a → b → c", "x + y"]) assert.equal(plain(held(w)), w);
  assert.equal(held(""), "");
  assert.equal(held(null), "");
  assert.equal(held(undefined), "");
});

test("the edit form and the store are given the words as typed, never the held ones", async () => {
  const { readFileSync } = await import("node:fs");
  const read = (f) => readFileSync(new URL("../js/" + f, import.meta.url), "utf8");
  assert.doesNotMatch(read("views/stopsheet.js"), /\bheld\(/);
  assert.doesNotMatch(read("store.js"), /\bheld\(/);
});
