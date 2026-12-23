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

test("a meal's row: its label, the first pick, then the order, the walk and the suggestions", () => {
  const e = { meal: "lunch", status: "", picks: [{ name: "Corner Griddle", order: "The house special", walk: "8 min from the hotel" }, { name: "Noodle Bar" }] };
  // The count goes to the row's right (count), not the line under the name (the designer's request 3).
  assert.deepEqual(mealRow(e), { label: "Lunch", name: "Corner Griddle", line: "The house special. 8 min.", count: "2 suggestions" });
  assert.deepEqual(mealRow({ meal: "dinner", status: "", picks: [{ name: "One place", order: "", walk: "" }] }), { label: "Dinner", name: "One place", line: "", count: "Suggestion" });
  assert.deepEqual(mealRow({ meal: "breakfast", status: "included", time: "07:00", picks: [] }), { label: "Breakfast", name: "With the room", line: "07:00", count: "" });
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

// Lane D, the menu's sheets (the owner's pick, 2026-12-22): a day's rows in parts with their own heads.
import { DAY_PARTS, ANY_TIME, dayParts, houseLine, datedLine } from "../js/daypage.js";

test("the day's parts: Morning before 12:00, Afternoon to 17:00, Evening after; only parts with something in them", () => {
  assert.deepEqual(DAY_PARTS.map((p) => [p.key, p.head, p.from]), [["morning", "Morning", 0], ["afternoon", "Afternoon", 720], ["evening", "Evening", 1020]]);
  const s = (id, time) => ({ stop: { id, time } });
  const m = (meal, time = "") => ({ meal: { meal, time } });
  const got = dayParts([s("a", "09:00"), m("lunch"), s("b", "12:00"), s("c", "16:59"), s("d", "17:00"), m("dinner")]);
  assert.deepEqual(got.map((g) => [g.part.key, g.slots.map((x) => (x.stop ? x.stop.id : x.meal.meal))]), [
    ["morning", ["a"]],
    ["afternoon", ["lunch", "b", "c"]],
    ["evening", ["d", "dinner"]],
  ]);
  // No morning: no Morning head.
  assert.deepEqual(dayParts([s("x", "14:00")]).map((g) => g.part.key), ["afternoon"]);
  assert.deepEqual(dayParts([]), []);
});

test("a stop with no time goes in a last part of its own, Any time, in the day's order (review item 4: never under Evening or Morning)", () => {
  const s = (id, time) => ({ stop: { id, time } });
  const got = dayParts([s("u", ""), s("a", "13:00"), s("v", "TBD"), s("b", "10:00"), s("c", "19:00")]);
  // The timed ones keep their order: a part never goes back to an earlier one.
  assert.deepEqual(got.map((g) => [g.part.key, g.part.head, g.slots.map((x) => x.stop.id)]), [
    ["afternoon", "Afternoon", ["a", "b"]],
    ["evening", "Evening", ["c"]],
    ["anytime", "Any time", ["u", "v"]],
  ]);
  assert.deepEqual([ANY_TIME.key, ANY_TIME.head], ["anytime", "Any time"]);
  // Only untimed stops: only Any time. A meal with no time still goes by its usual hour.
  assert.deepEqual(dayParts([s("u", "")]).map((g) => g.part.key), ["anytime"]);
  assert.deepEqual(dayParts([s("u", ""), { meal: { meal: "dinner", time: "" } }]).map((g) => g.part.key), ["evening", "anytime"]);
});

test("the heads are data: another set of parts works the same (Later today, Tonight)", () => {
  const two = [{ key: "later", head: "Later today", from: 0 }, { key: "tonight", head: "Tonight", from: 18 * 60 }];
  const got = dayParts([{ stop: { id: "a", time: "11:00" } }, { stop: { id: "b", time: "20:00" } }], two);
  assert.deepEqual(got.map((g) => [g.part.head, g.slots.length]), [["Later today", 1], ["Tonight", 1]]);
});

test("the house lines at the card's foot, and its date printed in full", () => {
  assert.equal(houseLine("2037-12-26", 0, 7), "Good night. Same table tomorrow.");
  assert.equal(houseLine("2037-12-31", 5, 7), "Good night, and a happy new year.");
  assert.equal(houseLine("2038-01-01", 6, 7), "Thank you. Your table is kept.");
  assert.equal(datedLine("2037-12-28"), "Monday, December 28, 2037");
  assert.equal(datedLine("x"), "");
});

test("the first card's welcome, and none on the others", async () => {
  const { welcomeLine } = await import("../js/daypage.js");
  assert.equal(welcomeLine(0), "Your table is ready.");
  assert.equal(welcomeLine(3), "");
});

test("a title that already tells a time is not given it again", () => {
  const fixed = (title, time) => ({ title, time, fixed: true });
  assert.equal(daySentence({ title: "" }, [fixed("Night train (22:10 local time)", "23:10"), fixed("Lanterns at midnight", "23:00")]), "Night train (22:10 local time), Lanterns at midnight.");
  assert.equal(daySentence({ title: "" }, [fixed("Noon bells", "12:00"), fixed("Late show", "20:00")]), "Noon bells, Late show at 20:00.");
});

test("a meal with a stop of its own: hidden once that stop is booked, else it follows the stop", () => {
  const st = (id, time, title, more = {}) => ({ id, time, title, ...more });
  const dinner = { meal: "dinner", status: "", time: "", picks: [{ name: "Pick", order: "", walk: "" }] };
  const order = (stops, meals = [dinner]) => daySlots(stops, meals).map((x) => (x.stop ? x.stop.id : x.meal.meal));
  assert.deepEqual(order([st("a", "18:00", "Dinner: Made-up Grill", { booked: true }), st("b", "21:00", "Walk")]), ["a", "b"]);
  assert.deepEqual(order([st("a", "18:00", "Made-up Grill, dinner", { tkRef: "TEST-1" })]), ["a"]);
  assert.deepEqual(order([st("a", "20:30", "Dinner in the old town"), st("b", "22:00", "Walk")]), ["a", "dinner", "b"]);
  assert.deepEqual(order([st("a", "16:00", "Dinner in the old town"), st("b", "21:00", "Walk")]), ["a", "dinner", "b"]);
  assert.deepEqual(order([st("a", "17:00", "Dinnerware market"), st("b", "21:00", "Walk")]), ["a", "dinner", "b"]);
  assert.deepEqual(order([st("a", "21:00", "Dinnerware market")]), ["dinner", "a"], "another word is not the meal's");
  assert.deepEqual(order([st("x", "09:00", "Dinner out", { deleted: true }), st("a", "21:00", "Walk")]), ["x", "dinner", "a"], "a removed stop is not the meal's");
  // Beside the meal is not the meal: the booked club never hides the suggestions, nor holds them.
  for (const title of ["Jazz after dinner", "Walk before dinner", "After-dinner jazz", "Drinks before our dinner", "Pre-dinner drinks", "Boat cruise (no dinner)", "Boat cruise, dinner not included"]) {
    assert.deepEqual(order([st("a", "21:00", title, { booked: true })]), ["dinner", "a"], title);
  }
  assert.deepEqual(order([st("a", "18:00", "Walk before dinner"), st("b", "19:30", "Dinner out"), st("c", "21:30", "Jazz after dinner", { booked: true })]), ["a", "b", "dinner", "c"]);
  for (const title of ["New Year’s Eve dinner: Grill", "Dinner before the show", "After dinner: a second dinner"]) assert.deepEqual(order([st("a", "20:00", title, { booked: true })]), ["a"], title);
  // Several: a booked one wins, whichever comes first.
  assert.deepEqual(order([st("a", "18:00", "Dinner ideas"), st("b", "20:00", "Dinner: Made-up Grill", { booked: true })]), ["a", "b"]);
  // A status entry (with the room) stays at its hour.
  assert.deepEqual(order([st("a", "20:00", "Dinner out", { booked: true })], [{ meal: "dinner", status: "included", time: "", picks: [] }]), ["dinner", "a"]);
  // The suggestions stay in their stop's part of the day, never parted from it.
  const parts = (time) => dayParts(daySlots([st("a", time, "Dinner out")], [dinner])).map((g) => [g.part.key, g.slots.length]);
  assert.deepEqual(parts("16:00"), [["afternoon", 2]]);
  assert.deepEqual(parts(""), [["anytime", 2]]);
});
