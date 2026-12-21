import { test } from "node:test";
import assert from "node:assert/strict";
import { metres, walkMinutes, usable, distanceText, pointFromLink, linkProblem, DIRECTIONS_LINK, point, FRESH_MS, gridMetres, gridParts, blocksOf, compass, milesText, gridSpot, GRID_ORIGIN, MILE_M, BLOCK_M, WALK_M_PER_MIN } from "../js/geo.js";

const GION = { lat: 35.0037, lng: 135.7788 };
const NOW = Date.parse("2037-12-15T13:20:00+09:00");

test("metres: the haversine distance", () => {
  assert.equal(metres(GION, GION), 0);
  // One degree of latitude is about 111.2 km.
  assert.ok(Math.abs(metres({ lat: 35, lng: 135 }, { lat: 36, lng: 135 }) - 111195) < 20);
  // Kyoto Station to Gion-Shijo, about 2.4 km in a straight line.
  const d = metres({ lat: 34.9858, lng: 135.7588 }, { lat: 35.0037, lng: 135.7726 });
  assert.ok(d > 2200 && d < 2500, String(d));
  // Numbers as text, as the Sheet keeps them.
  assert.equal(metres({ lat: "35", lng: "135" }, { lat: 35, lng: 135 }), 0);
  for (const bad of [null, {}, { lat: "", lng: "" }, { lat: 91, lng: 0 }, { lat: 0, lng: 181 }, { lat: "x", lng: 1 }]) assert.ok(Number.isNaN(metres(bad, GION)), JSON.stringify(bad));
});

// Chicago's measures (the Chicago app's chi#8 and chi#12): along the grid, in miles, at a winter pace.
// A made-up spot, and a point `north` metres north and `east` metres east of a base.
const P = { lat: 41.9, lng: -87.7 };
const DEG = (6371008.8 * Math.PI) / 180;
const off = (base, north, east) => ({
  lat: +(base.lat + north / DEG).toFixed(6),
  lng: +(base.lng + east / (DEG * Math.cos((base.lat * Math.PI) / 180))).toFixed(6),
});

test("walkMinutes: 70 m a minute along the grid, rounded up, never under 1", () => {
  assert.equal(WALK_M_PER_MIN, 70);
  const table = [[0, 1], [1, 1], [70, 1], [71, 2], [140, 2], [805, 12], [1609, 23], [3000, 43]];
  for (const [m, want] of table) assert.equal(walkMinutes(m), want, String(m));
});

test("blocksOf: eight blocks to a mile", () => {
  assert.equal(MILE_M, 1609.344);
  assert.equal(BLOCK_M, MILE_M / 8);
  const table = [[0, 0], [100, 0], [101, 1], [805, 4], [1609.344, 8], [3300, 16], [3400, 17]];
  for (const [m, want] of table) assert.equal(blocksOf(m), want, String(m));
});

test("milesText", () => {
  const table = [[0, "under 0.1 mi"], [79, "under 0.1 mi"], [81, "0.1 mi"], [241, "0.1 mi"], [805, "0.5 mi"], [2250, "1.4 mi"], [15300, "9.5 mi"], [16020, "10 mi"], [NaN, ""], [-1, ""]];
  for (const [m, want] of table) assert.equal(milesText(m), want, String(m));
});

test("gridMetres is north-south plus east-west; metres stays the straight line", () => {
  const q = off(P, -400, 300);
  assert.ok(Math.abs(gridMetres(P, q) - 700) < 1, String(gridMetres(P, q)));
  assert.ok(Math.abs(metres(P, q) - 500) < 1, String(metres(P, q)));
  assert.ok(Number.isNaN(gridMetres(P, { lat: "", lng: "" })));
  assert.equal(gridParts(null, P), null);
});

test("compass: the longer way decides", () => {
  assert.equal(compass(P, off(P, -805, 0)), "S");
  assert.equal(compass(P, off(P, 0, 320)), "E");
  assert.equal(compass(P, off(P, 600, -200)), "N");
  assert.equal(compass(P, off(P, -100, -300)), "W");
  assert.equal(compass(P, P), "");
  assert.equal(compass(P, null), "");
});

test("gridSpot: the city's own grid", () => {
  assert.equal(gridSpot(off(GRID_ORIGIN, -201, 201)), "100 S · 100 E");
  assert.equal(gridSpot(off(GRID_ORIGIN, 1609, -805)), "800 N · 400 W");
  for (const [miles, address] of [[0.5, 600], [1, 1200], [1.5, 1700], [2, 2200], [3, 3100], [4, 3900], [20, 16700]]) {
    assert.equal(gridSpot(off(GRID_ORIGIN, -miles * MILE_M, 0)), address + " S · 0 E");
  }
  assert.equal(gridSpot(off(GRID_ORIGIN, -21 * MILE_M, 0)), "");
  assert.equal(gridSpot(GRID_ORIGIN), "0 N · 0 E");
  assert.equal(gridSpot(off(GRID_ORIGIN, 40000, 0)), "");
  assert.equal(gridSpot({ lat: "", lng: "" }), "");
});

test("usable: at most 3 minutes old and 300 m or better", () => {
  const pos = { ...GION, at: NOW, accuracy: 40 };
  assert.equal(usable(pos, NOW), true);
  assert.equal(usable({ ...pos, at: NOW - FRESH_MS }, NOW), true, "exactly 3 minutes");
  assert.equal(usable({ ...pos, at: NOW - FRESH_MS - 1 }, NOW), false, "stale");
  assert.equal(usable({ ...pos, accuracy: 300 }, NOW), true);
  assert.equal(usable({ ...pos, accuracy: 301 }, NOW), false, "rough");
  assert.equal(usable({ ...pos, accuracy: NaN }, NOW), false);
  assert.equal(usable({ ...pos, at: NOW + 2 * 60000 }, NOW), false, "from the future");
  assert.equal(usable({ ...pos, at: NOW + 30000 }, NOW), true, "a clock a little ahead");
  for (const bad of [null, undefined, {}, { lat: 35, lng: 135 }, { ...pos, lat: 99 }]) assert.equal(usable(bad, NOW), false, JSON.stringify(bad));
});

test("distanceText says miles, as this trip does", () => {
  assert.equal(distanceText(79), "under 0.1 mi");
  assert.equal(distanceText(2250), "1.4 mi");
  assert.equal(distanceText(16020), "10 mi");
  assert.equal(distanceText(NaN), "");
  assert.equal(distanceText(-1), "");
});

test("pointFromLink: the pin, else the map's centre, else nothing", () => {
  const full = "https://www.google.com/maps/place/Tenryu-ji/@35.0158,135.6721,17z/data=!3m1!4b1!4m6!3m5!1s0x6001!8m2!3d35.0156286!4d135.6737472!16s";
  assert.deepEqual(pointFromLink(full), { lat: 35.0156286, lng: 135.6737472 });
  assert.deepEqual(pointFromLink("https://www.google.com/maps/place/Kyoto+Station/@34.9858,135.7588,15z"), { lat: 34.9858, lng: 135.7588 });
  assert.deepEqual(pointFromLink("  https://www.google.com/maps/search/ramen/@-33.8688,151.2093,12z "), { lat: -33.8688, lng: 151.2093 });
  for (const none of ["https://maps.app.goo.gl/abc123", "Kyoto Station", "", null, 7, "https://www.google.com/maps/@95.1,135.1,15z"]) assert.equal(pointFromLink(none), null, String(none));
  assert.deepEqual(point({ lat: "35.1", lng: "135.2" }), { lat: 35.1, lng: 135.2 });
});

test("I3: a directions link is refused; the map's centre is read only from a place or search link", () => {
  const dir = "https://www.google.com/maps/dir/35.0036,135.7787/Kyoto+Station/@35.0,135.76,14z/data=!3m1!4b1!4m9!4m8!1m1!4e1!1m5!1m1!1s0x0:0x0!2m2!1d135.7588!2d34.9858";
  assert.equal(DIRECTIONS_LINK, "That’s a directions link. Paste the place’s own link.");
  assert.equal(linkProblem(dir), DIRECTIONS_LINK);
  assert.equal(pointFromLink(dir), null, "never read, it may say where a person was");
  assert.equal(pointFromLink("https://www.google.com/maps/dir/?api=1&destination=x!3d35.1!4d139.1"), null);
  // A bare map view's centre is where someone was looking (or standing): not read.
  assert.equal(pointFromLink("https://www.google.com/maps/@34.9858,135.7588,15z"), null);
  assert.equal(linkProblem("https://www.google.com/maps/@34.9858,135.7588,15z"), "");
  // The pin is read from any other Maps link, as before.
  assert.deepEqual(pointFromLink("https://www.google.com/maps/@1,2,3z/data=!3d35.5!4d139.5"), { lat: 35.5, lng: 139.5 });
  assert.equal(linkProblem("https://www.google.com/maps/place/x/@35,139,17z"), "");
  assert.equal(linkProblem(""), "");
});
