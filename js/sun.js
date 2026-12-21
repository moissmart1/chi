/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// Sunset for a place on a date: the NOAA solar calculator's approximation
// (the one in NOAA's spreadsheet), good to about a minute at Chicago's
// latitude. Pure: no clock, no storage. Times are printed in the given zone.

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

// Minutes after 00:00 UTC of the given UTC day when the sun sets, or null
// when it does not set (polar day or night).
function sunsetUtcMin(y, m, d, lat, lng) {
  // Two passes: the first at local noon guessed from the longitude, the
  // second at the noon the first pass found.
  let min = 720 - 4 * lng;
  for (let pass = 0; pass < 2; pass++) {
    const jd = Date.UTC(y, m - 1, d) / 86400000 + 2440587.5 + min / 1440;
    const t = (jd - 2451545) / 36525;
    const l0 = (280.46646 + t * (36000.76983 + t * 0.0003032)) % 360;
    const ma = 357.52911 + t * (35999.05029 - 0.0001537 * t);
    const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
    const c = Math.sin(rad(ma)) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
      Math.sin(rad(2 * ma)) * (0.019993 - 0.000101 * t) + Math.sin(rad(3 * ma)) * 0.000289;
    const om = 125.04 - 1934.136 * t;
    const app = l0 + c - 0.00569 - 0.00478 * Math.sin(rad(om));
    const obl0 = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
    const obl = obl0 + 0.00256 * Math.cos(rad(om));
    const dec = Math.asin(Math.sin(rad(obl)) * Math.sin(rad(app)));
    const yv = Math.tan(rad(obl / 2)) ** 2;
    const eqt = 4 * deg(yv * Math.sin(2 * rad(l0)) - 2 * e * Math.sin(rad(ma)) +
      4 * e * yv * Math.sin(rad(ma)) * Math.cos(2 * rad(l0)) -
      0.5 * yv * yv * Math.sin(4 * rad(l0)) - 1.25 * e * e * Math.sin(2 * rad(ma)));
    const cosH = Math.cos(rad(90.833)) / (Math.cos(rad(lat)) * Math.cos(dec)) - Math.tan(rad(lat)) * Math.tan(dec);
    if (cosH < -1 || cosH > 1) return null;
    const noon = 720 - 4 * lng - eqt;
    min = noon + 4 * deg(Math.acos(cosH));
  }
  return min;
}

// "16:25": sunset on the calendar day `date` ("YYYY-MM-DD") at `at`
// ({ lat, lng }), printed on the clock of `tz`. "" when there is none.
export function sunsetAt(date, at, tz) {
  const [y, m, d] = String(date).split("-").map(Number);
  if (!y || !m || !d || !at) return "";
  const min = sunsetUtcMin(y, m, d, at.lat, at.lng);
  if (min == null) return "";
  // West of Greenwich the evening sunset can fall after 00:00 UTC of the next
  // day; minutes past 1440 carry over on their own in Date.UTC.
  const ms = Date.UTC(y, m - 1, d) + Math.round(min) * 60000;
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ms));
  const get = (k) => (parts.find((p) => p.type === k) || {}).value || "";
  return get("hour") + ":" + get("minute");
}
