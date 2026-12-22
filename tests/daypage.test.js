// Version 13, the newspaper: the words of a day's page (js/daypage.js). Made-up days and stops.
import test from "node:test";
import assert from "node:assert/strict";
import { dayKicker, daySentence, dayFacts, daySlots, mealRow, leaveParts, titleRoute, rateLine } from "../js/daypage.js";

test("the kicker: arrival, going home, today, else the weekday alone", () => {
  assert.equal(dayKicker("2037-12-26", 0, 7, "ahead"), "Arrival day · Saturday");
  assert.equal(dayKicker("2038-01-01", 6, 7, "today"), "Going home · Friday");
  assert.equal(dayKicker("2037-12-28", 2, 7, "today"), "Today · Monday");
  assert.equal(dayKicker("2037-12-29", 3, 7, "ahead"), "Tuesday");
  assert.equal(dayKicker("2037-12-29", 0, 1, "today"), "Arrival day · Tuesday", "a one-day trip is its arrival day");
});

test("the day's sentence: the title's plus signs read out, then up to two fixed times; never a raw plus sign", () => {
  const stops = [
    { id: "a", title: "Morning walk", time: "09:00" },
    { id: "b", title: "Lantern show", time: "15:00", fixed: true },
    { id: "c", title: "Late show", time: "20:00", fixed: true },
    { id: "d", title: "Night train", time: "23:00", fixed: true },
  ];
  assert.equal(daySentence({ title: "the park + lanterns + a show" }, stops), "The park, lanterns and a show. Lantern show at 15:00, Late show at 20:00.");
  assert.equal(daySentence({ title: "Museums + shops" }, []), "Museums and shops.");
  assert.equal(daySentence({ title: "A slow day." }, []), "A slow day.");
  assert.equal(daySentence({ title: "" }, [stops[1]]), "Lantern show at 15:00.");
  assert.equal(daySentence({ title: "" }, []), "");
  assert.equal(daySentence({ title: "a + b", main: "the owner's own words" }, stops), "The owner's own words.");
  // A fixed stop with no time, or deleted, is not a fixed time.
  assert.equal(daySentence({ title: "x" }, [{ title: "Doors", fixed: true }, { title: "Gone", time: "10:00", fixed: true, deleted: true }]), "X.");
  assert.doesNotMatch(daySentence({ title: "a+b + c" }, []), /\+/);
});

test("the facts line counts stops, tickets and bookings, then the night", () => {
  const stops = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d", deleted: true }];
  assert.deepEqual(dayFacts(stops, { a: { kind: "pics" }, b: { kind: "bk" } }, "Night 3 of 6"), ["3 stops", "1 ticket", "1 booking", "Night 3 of 6"]);
  assert.deepEqual(dayFacts([{ id: "a" }], null, "Home tonight"), ["1 stop", "Home tonight"]);
  assert.deepEqual(dayFacts([], null, ""), []);
  assert.deepEqual(dayFacts([{ id: "a" }], { a: { kind: "pages" } }, "", "US$12.00"), ["1 stop", "1 ticket", "US$12.00 spent"]);
});

test("meals sit in time order among the stops, at the end when nothing comes after their hour", () => {
  const st = (id, time) => ({ id, time, title: id });
  const meal = (m, name = "Pick") => ({ meal: m, status: "", picks: [{ name, order: "", walk: "" }] });
  const order = (stops, meals) => daySlots(stops, meals).map((x) => (x.stop ? x.stop.id : x.meal.meal));
  const meals = [meal("breakfast"), meal("lunch"), meal("dinner")];
  assert.deepEqual(order([st("s09", "09:30"), st("s14", "14:00"), st("s20", "20:00")], meals), ["breakfast", "s09", "lunch", "s14", "dinner", "s20"]);
  assert.deepEqual(order([st("s07", "07:00"), st("s12", "12:30")], meals), ["s07", "breakfast", "lunch", "s12", "dinner"]);
  assert.deepEqual(order([], meals), ["breakfast", "lunch", "dinner"]);
  // A stop with no time is passed over; a meal with nothing to show is left out.
  assert.deepEqual(order([st("x", ""), st("s13", "13:00")], [{ meal: "breakfast", empty: true, picks: [] }, meal("lunch")]), ["x", "lunch", "s13"]);
  assert.deepEqual(order([st("s9", "09:00")], null), ["s9"]);
});

test("a meal's row: its label, the first pick, then the order, the walk and the picks", () => {
  const e = { meal: "lunch", status: "", picks: [{ name: "Corner Griddle", order: "The house special", walk: "8 min from the hotel" }, { name: "Noodle Bar" }] };
  assert.deepEqual(mealRow(e), { label: "Lunch", name: "Corner Griddle", line: "The house special. 8 min, 2 picks." });
  assert.deepEqual(mealRow({ meal: "dinner", status: "", picks: [{ name: "One place", order: "", walk: "" }] }), { label: "Dinner", name: "One place", line: "" });
  assert.deepEqual(mealRow({ meal: "breakfast", status: "included", time: "07:00", picks: [] }), { label: "Breakfast", name: "With the room", line: "07:00" });
});

test("the next stop's line: the leave-by time in red, the time left after it", () => {
  assert.deepEqual(leaveParts("Leave by 13:35, in 25 min."), { main: "Leave by 13:35", rest: "in 25 min" });
  assert.deepEqual(leaveParts("Next, in 25 min."), { main: "", rest: "in 25 min" });
  assert.deepEqual(leaveParts("Leave now."), { main: "Leave now", rest: "" });
  assert.deepEqual(leaveParts("Now."), { main: "Now", rest: "" });
  assert.deepEqual(leaveParts(""), { main: "", rest: "" });
});

test("the title's route: the day's two places, or a city written with an arrow", () => {
  assert.deepEqual(titleRoute({ route: { fromEn: "Toronto", toEn: "Chicago" }, city: "" }), ["Toronto", "Chicago"]);
  assert.deepEqual(titleRoute({ route: null, city: "Toronto → Chicago" }), ["Toronto", "Chicago"]);
  assert.deepEqual(titleRoute({ route: null, city: "Toronto -> Chicago" }), ["Toronto", "Chicago"]);
  assert.equal(titleRoute({ route: null, city: "Lincoln Park" }), null);
  // The Sheet's city holds the area, with the journey's arrow and sometimes where in town: the arrow still splits it.
  assert.deepEqual(titleRoute({ route: null, city: "Home → Chicago (Test Area)" }), ["Home", "Chicago (Test Area)"]);
  assert.equal(titleRoute({ route: null, city: "North Side / Old Streets" }), null);
});

test("the rate line: from the backend's rate only, never guessed", () => {
  assert.equal(rateLine(0.7194), "$1 USD = C$1.39");
  assert.equal(rateLine(null), "");
  assert.equal(rateLine(0), "");
  assert.equal(rateLine("x"), "");
});
