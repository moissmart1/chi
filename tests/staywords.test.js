/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The booking's words (js/staywords.js). Made-up data only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { nightsShort, nightsLong, nightLabel, stayArrow, stayDots, stayDayNums, peopleWord, cardCell, hotelBreakfast, withHotelBreakfast } from "../js/staywords.js";
import { mealsFor } from "../js/meals.js";
import { daySlots, mealRow } from "../js/daypage.js";

test("nights: before, on, after", () => {
  const before = { total: 3, n: 0, state: "before" };
  const on = { total: 3, n: 2, state: "on" };
  const after = { total: 3, n: 3, state: "after" };
  assert.deepEqual([nightsShort(before), nightsShort(on), nightsShort(after)], ["3 nights", "2 / 3 nights", "3 nights"]);
  assert.deepEqual([nightsLong(before), nightsLong(on), nightsLong(after)], ["3 nights", "Night 2 of 3", "3 nights"]);
  assert.deepEqual([nightLabel(before), nightLabel(on), nightLabel(after)], ["Nights", "Night", "Nights"]);
});

test("nights: one night reads the same in every state", () => {
  for (const state of ["before", "on", "after"]) {
    const n = { total: 1, n: state === "before" ? 0 : 1, state };
    assert.equal(nightsShort(n), "1 night");
    assert.equal(nightsLong(n), "1 night");
    assert.equal(nightLabel(n), "Night");
  }
});

test("nights: no total", () => {
  assert.equal(nightsShort({ total: 0, n: 0, state: "before" }), "");
  assert.equal(nightsLong({ total: 0, n: 0, state: "before" }), "");
  assert.equal(nightsShort(null), "");
});

test("stayArrow and stayDots", () => {
  assert.equal(stayArrow({ firstNight: "2037-12-10", lastNight: "2037-12-12" }), "Dec 10 → Dec 13");
  assert.equal(stayDots({ firstNight: "2037-12-10", lastNight: "2037-12-12" }), "12.10 → 12.13");
  assert.equal(stayArrow({ firstNight: "2037-12-09", lastNight: "2037-12-09" }), "Dec 9 → Dec 10");
  assert.equal(stayDots({ firstNight: "2037-12-09", lastNight: "2037-12-09" }), "12.09 → 12.10");
  assert.equal(stayArrow({ firstNight: "2037-12-30", lastNight: "2038-01-01" }), "Dec 30 → Jan 2");
  assert.equal(stayDots({ firstNight: "2037-12-30", lastNight: "2038-01-01" }), "12.30 → 1.02");
  for (const bad of [{}, null, { firstNight: "soon", lastNight: "2037-12-12" }, { firstNight: "2037-12-12", lastNight: "2037-12-10" }]) {
    assert.equal(stayArrow(bad), "");
    assert.equal(stayDots(bad), "");
  }
});

test("stayDayNums", () => {
  const days = [];
  for (let d = 10; d <= 20; d++) days.push({ date: "2037-12-" + d });
  assert.equal(stayDayNums({ firstNight: "2037-12-10", lastNight: "2037-12-12" }, days), "01–03");
  assert.equal(stayDayNums({ firstNight: "2037-12-10", lastNight: "2037-12-10" }, days), "01");
  assert.equal(stayDayNums({ firstNight: "2037-12-05", lastNight: "2037-12-12" }, days), "");
  assert.equal(stayDayNums({ firstNight: "2037-12-19", lastNight: "2037-12-22" }, days), "10");
  assert.equal(stayDayNums({ firstNight: "2037-12-19", lastNight: "2037-12-20" }, days), "10–11");
});

test("peopleWord", () => {
  assert.equal(peopleWord("3"), "3 people");
  assert.equal(peopleWord("1"), "1 person");
  assert.equal(peopleWord(" 2 adults "), "2 adults");
  assert.equal(peopleWord(""), "");
  assert.equal(peopleWord(undefined), "");
});

test("cardCell", () => {
  assert.deepEqual(cardCell({ tkRef: "TSB-4827-KQ" }, { kind: "ref" }), { en: "Booking no.", value: "TSB-4827-KQ" });
  assert.deepEqual(cardCell({}, { kind: "pics", label: "2 pages" }), { en: "Confirmation", value: "2 pages" });
  assert.deepEqual(cardCell({ tkName: "M. EXAMPLE" }, { kind: "ref" }), { en: "Booking", value: "M. EXAMPLE" });
  assert.deepEqual(cardCell({}, { kind: "ref" }), { en: "Booking", value: "Booked" });
});

// ---------- the hotel's breakfast (version 15, fix 6) ----------
// Dec 7, 2037 is a Monday.
const D = (n) => "2037-12-" + String(n).padStart(2, "0");
const noteOf = (note) => ({ id: "st1", name: "Inn One", firstNight: D(7), lastNight: D(13), note });
const HOURS = "Check-in from 15:00. Breakfast included: Mon–Fri 6:45–9:15, Sat–Sun 7:15–10:45. Pool on the roof.";
const hours = (note, day) => { const h = hotelBreakfast(noteOf(note), D(day)); return h && h.from + " " + h.to; };

test("hotelBreakfast: each weekday's hours, padded", () => {
  assert.deepEqual([7, 8, 9, 10, 11, 12, 13].map((d) => hours(HOURS, d)), [...Array(5).fill("06:45 09:15"), "07:15 10:45", "07:15 10:45"]);
  assert.equal(hours("breakfast included Daily 7:15-10:45", 9), "07:15 10:45", "any case, no colon, no full stop");
  assert.equal(hours("Breakfast included: every day 07:15 to 10:45.", 9), "07:15 10:45");
  assert.equal(hours("Breakfast included: Monday to Wednesday 6:45–9:15, Thu 8:00–9:00.", 10), "08:00 09:00");
  assert.equal(hours("Breakfast included: Sat–Mon 7:15–10:45.", 7), "07:15 10:45", "over the week's end");
  assert.equal(hours("Breakfast included: Sat–Mon 7:15–10:45.", 8), null, "a day in no part");
});

test("hotelBreakfast: null unless every part is understood", () => {
  for (const note of [
    "Breakfast included", "Breakfast included.", "Breakfast included from 7am.", "Breakfast included: Mon–Sun 7:15am–10:45am.",
    "Breakfast included: Mon–Fri 9:15–6:45.", "Breakfast included: Mon–Fri 6:45–9:15, ask at the desk.", "Breakfast included: Mon–Fri 6:45–9:15, weekends 7:15–10:45.",
    "Breakfast included: daily 3:30–9:00.", "Breakfast included: daily 7:15–12:30.", "Breakfast included: daily 7:15–25:00.",
    "Breakfast included: daily 7:15–10:45. Breakfast included: daily 7:15–10:45.", "Breakfast: daily 7:15–10:45.", "", undefined,
  ]) assert.equal(hotelBreakfast(noteOf(note), D(9)), null, String(note));
  assert.equal(hours("Breakfast included: Mon–Fri 6:45–9:15, Fri–Sun 7:15–10:45.", 11), null, "Friday twice");
  assert.equal(hotelBreakfast(null, D(9)), null);
  assert.equal(hotelBreakfast(noteOf(HOURS), "soon"), null);
});

test("hotelBreakfast: null when the note says anything else about breakfast; other plain sentences do no harm", () => {
  const SAID = "Breakfast included: daily 6:45–9:15.";
  assert.equal(hours(SAID, 12), "06:45 09:15");
  for (const more of [
    "Sat–Sun 7:15–10:45.", "Weekends from 8.", "Sundays till 11am.", "Closed on Tuesday.", "Dec 12: 8 to 10.", "Pool on the roof. Holidays 8–10.",
    "No breakfast on the last day.", "The breakfast room is on floor 2.",
  ]) assert.equal(hours(SAID + " " + more, 12), null, more);
  for (const more of [
    "Sundays are later.", "Not on Sundays.", "Closed Sun.", "Later on Saturday.", "On Sat & Sun from 8.", "Sun, 8:00–10:00.", "Sunday: ask.", "Saturday it starts at 8:00.",
    "Dec 12 has other hours.", "12 December from 8:00.", "8:00–10:00 on weekends.", "From 8am on Saturday.", "Served 8 to 10 on holidays.", "Pool on the roof; Sat–Sun 8:00–10:00.",
    "The meal starts later on Saturday.", "Brunch on Sundays.",
  ]) assert.equal(hours(SAID + " " + more, 12), null, more);
  for (const no of ["No breakfast included: daily 6:45–9:15.", "Breakfast not included: daily 6:45–9:15.", "Rates without breakfast included: daily 6:45–9:15.", "Ask if breakfast included: daily 6:45–9:15."]) assert.equal(hours(no, 12), null, no);
  assert.equal(hours("No city fee. " + SAID, 12), "06:45 09:15", "a no in the sentence before is another matter");
  assert.equal(hours("No breakfast on Sundays. " + SAID, 12), null, "said before it too");
  assert.equal(hours("Breakfast is on floor 2. " + SAID, 12), null);
  for (const more of ["Pool on the roof.", "Ask at the desk for towels.", "Room 1204, floor 12.", "Quiet street."]) assert.equal(hours(SAID + " " + more, 12), "06:45 09:15", more);
  // The hours may differ: a wrong hour is worse than none.
  for (const more of [
    "Hours differ on Mar 1.", "Times on Mar 1: 8:00–11:00.", "New hours from Mar 3: 7:00–10:00.", "Opens an hour later on weekends.", "Public holidays 8:00–11:00.", "Winter hours 7:00–10:00.", "Hours vary by season.",
    "New Year’s Day 8 to 11.", "It opens at 8 on the 1st.", "Closed in March.", "Different in summer.", "From noon there is tea.", "Quiet hours after 22:00.",
    "Check-out 11:00; Sundays 8:00–11:00.", "The bar has breakfast on Sundays.", "Brunch at the bar.", "Served in the bar from 8:00 on Sundays.",
  ]) assert.equal(hours(SAID + " " + more, 12), null, more);
  assert.equal(hours("From Mar 2 breakfast included: daily 7:00–10:00.", 12), null);
  for (const start of ["Rooms with breakfast included: daily 6:45–9:15.", "Check-in 15:00, breakfast included: daily 6:45–9:15."]) assert.equal(hours(start, 12), null, start);
  for (const first of ["Hours vary by season.", "Times differ on Mar 1.", "Later on weekends.", "Winter 7:00–10:00."]) assert.equal(hours(first + " " + SAID, 12), null, first);
  for (const first of ["Check-in hours vary.", "Pool 7:00–22:00.", "Front desk all night;"]) assert.equal(hours(first + " " + SAID, 12), "06:45 09:15", first);
  // Hours and days of other things.
  for (const more of [
    "Check-in 15:00, check-out 11:00.", "Check-out 11:00 Sun Dec 13.", "The desk can hold bags until 15:00.", "Sun terrace open until 21:00.", "Winter pool hours vary.", "Luggage room open 8:00–20:00, later on Sundays.", "Keys after 23:00: ring the bell.", "Towels are $3.50.",
    "Pool 7:00–22:00, Sat–Sun to 23:00.", "Daily housekeeping until 14:00.", "21 or over to check in.", "24-hour desk.",
  ]) assert.equal(hours(SAID + " " + more, 12), "06:45 09:15", more);
  const LONG = "Check-in 15:00 Mon Dec 7, check-out 10:30 Sun Dec 13. Breakfast included: Mon–Fri 6:45–9:15, Sat–Sun 7:15–10:45. Bring a photo card to check in; 18 or over. No city fee. Check-in from 15:00. Check-out 10:30. Holding bags isn’t confirmed: ask the desk to hold them until 16:00.";
  assert.deepEqual([8, 9, 10, 11, 12, 13].map((d) => hours(LONG, d)), [...Array(4).fill("06:45 09:15"), "07:15 10:45", "07:15 10:45"], "every morning of a stay whose note goes on to other things");
  assert.equal(hours("Front desk all night. Check-in from 15:00, Mon–Sun. Breakfast included: Mon–Fri 6:45–9:15, Sat–Sun 7:15–10:45.", 12), "07:15 10:45", "days and hours before it are other things");
});

test("withHotelBreakfast: first on the day after each night slept there, so not on arrival and yes on the way out", () => {
  const stays = [noteOf(HOURS)];
  const entry = { meal: "breakfast", status: "included", time: "At the hotel, 06:45 to 09:15", name: "", picks: [] };
  assert.equal(withHotelBreakfast(null, stays, D(7)), null, "the arrival day");
  assert.deepEqual(withHotelBreakfast(null, stays, D(8)), [entry]);
  assert.equal(withHotelBreakfast(null, stays, D(14))[0].time, "At the hotel, 06:45 to 09:15", "the morning after the last night");
  assert.equal(withHotelBreakfast(null, stays, D(15)), null);
  assert.equal(withHotelBreakfast(null, [null, noteOf("No meals.")], D(8)), null);
  assert.equal(withHotelBreakfast(null, undefined, D(8)), null);
  // The Sheet's picks stay, after it; the Sheet's own word for that breakfast wins.
  const picks = mealsFor([{ date: D(8), meal: "breakfast", rank: "1", name: "Kissa Hinode" }], D(8));
  const both = withHotelBreakfast(picks, stays, D(8));
  assert.deepEqual(both, [entry, ...picks]);
  const rows = daySlots([{ id: "a", time: "08:00" }, { id: "b", time: "10:00" }], both).map((x) => (x.stop ? x.stop.id : mealRow(x.meal).name + "|" + mealRow(x.meal).line));
  assert.deepEqual(rows, ["a", "With the room|At the hotel, 06:45 to 09:15", "Kissa Hinode|", "b"]);
  const own = mealsFor([{ date: D(8), meal: "breakfast", status: "included", time: "07:30" }], D(8));
  assert.equal(withHotelBreakfast(own, stays, D(8)), own);
});

test("a stay's booking held up: the address is its first fact (version 15, fix 3)", async () => {
  const { stayRows } = await import("../js/views/stub.js");
  const stay = { addressEn: "1-2-3 Tsubame Street, Testville", addressJp: "どこかの町 1-2", tkName: "M. EXAMPLE", tkPeople: "3" };
  assert.deepEqual(stayRows(stay, "3 nights", "Dec 10 to 13"), [["Address", "1-2-3 Tsubame Street, Testville", ""], ["Name on booking", "M. EXAMPLE", ""], ["In the room", "3 people", ""], ["Nights", "3 nights", "Dec 10 to 13"]]);
  assert.equal(stayRows({ addressJp: "どこかの町 1-2" }, "", "")[0][1], "どこかの町 1-2");
  assert.deepEqual(stayRows({}, "", ""), []);
});
