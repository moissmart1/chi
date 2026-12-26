// The stop sheet's locks (js/views/stopsheet.js sheetLocks): what a stop the planner leads, or a hidden
// stop (a surprise, 2026-12-25), keeps from being typed into. A hidden stop's locks are the fields the
// backend refuses (the `fields` it sends), the ticket facts among them included, and nothing else.
// Made-up stops only.
import test from "node:test";
import assert from "node:assert/strict";
import { sheetLocks } from "../js/views/stopsheet.js";

const FIELDS = ["title", "place", "detail", "gettingThere", "travelMin", "note", "lat", "lng", "link", "photo", "tkRef", "tkName", "tkSeat", "tkHow", "tkManage", "hold"];
const hidden = { from: ["Aron"], revealAt: "2037-12-30T17:15:00-06:00", cover: "Mystery Outing", fields: FIELDS };
const stop = (more = {}) => ({ id: "hidstop00001", date: "2037-12-12", time: "19:00", title: "River Cruise", ...more });

test("a hidden stop locks the backend's fields: the sheet's, the pin, and its ticket facts (how to get in and the manage link too), never who is on it", () => {
  const l = sheetLocks(stop({ hidden }), { planFollow: false, withTix: true });
  assert.deepEqual(l.fields.slice().sort(), ["detail", "gettingThere", "link", "place", "title", "travelMin"]);
  assert.equal(l.pin, true);
  assert.deepEqual(l.facts.slice().sort(), ["tkHow", "tkManage", "tkName", "tkRef", "tkSeat"]);
  assert.equal(l.noDelete, false);
  assert.deepEqual(l.lines, ["A surprise until its reveal time. Its details change in the trip Sheet."]);
  assert.deepEqual(sheetLocks(stop({ hidden }), { planFollow: false, withTix: false }).facts, [], "no Ticket part shown: no facts to lock");
});

test("hidden with no field list locks all sixteen; no hidden locks nothing", () => {
  const l = sheetLocks(stop({ hidden: { ...hidden, fields: undefined } }), { planFollow: false, withTix: true });
  assert.deepEqual(l.facts.slice().sort(), ["tkHow", "tkManage", "tkName", "tkRef", "tkSeat"]);
  assert.equal(l.pin, true);
  assert.deepEqual(sheetLocks(stop(), { planFollow: false, withTix: true }), { fields: [], pin: false, facts: [], noDelete: false, lines: [] });
});

test("a stop the planner leads, as before: name, time and can't-slip, no Delete; its four ticket details when the Tickets tab leads", () => {
  const l = sheetLocks(stop({ fromPlanner: true, tkFromPlanner: true }), { planFollow: true, withTix: true });
  assert.deepEqual(l.fields, ["title", "time", "fixed"]);
  assert.deepEqual(l.facts, ["tkRef", "tkName", "tkPeople", "tkSeat"]);
  assert.equal(l.noDelete, true);
  assert.equal(l.lines.length, 2);
  assert.deepEqual(sheetLocks(stop({ fromPlanner: true }), { planFollow: false, withTix: true }).fields, [], "not following: nothing led");
  // Both: the planner's and the surprise's, together.
  const both = sheetLocks(stop({ fromPlanner: true, tkFromPlanner: true, hidden }), { planFollow: true, withTix: true });
  assert.deepEqual(both.facts.slice().sort(), ["tkHow", "tkManage", "tkName", "tkPeople", "tkRef", "tkSeat"]);
  assert.equal(both.lines.length, 3);
});
