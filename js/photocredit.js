/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// Who took a stop's photo (from Wikimedia Commons, Unsplash or Pexels), for the line under it on the stop's page.
// The repository is public, so the list is keyed by a short hash of the photo's address, never the
// address or the file's name (a list of photos would spell out the trip). Each entry holds only the
// author and the licence, as the photo's own page gives them. scripts/photo-credits.mjs fills it from
// the live trip; a Commons photo not in it keeps the plain line, any other photo has none.
// Pure: no DOM.

// FNV-1a, 32 bits, over the address as the Sheet holds it (trimmed, and without its fragment, which says only
// how the photo is cropped: js/photofocus.js): 8 hex figures.
export function photoKey(url) {
  const s = typeof url === "string" ? url.trim().split("#")[0] : "";
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

// BEGIN CREDITS (scripts/photo-credits.mjs writes between these lines)
export const CREDITS = {
  "02b6fc20": ["Dough4872","CC BY-SA 4.0"],
  "034a0627": ["Kenneth C. Zirkel","CC BY-SA 4.0"],
  "04dcc69d": ["Daniel Schwen","CC BY-SA 4.0"],
  "0905532b": ["DimiTalen","CC0"],
  "0a05dbf7": ["Diego Delso","CC BY-SA 3.0"],
  "0ae3fc48": ["Ken Lund from Reno, Nevada, USA","CC BY-SA 2.0"],
  "0f8eea9a": ["Daniel Schwen","CC BY-SA 4.0"],
  "1d39e1fb": ["Daniel Hartwig","CC BY 2.0"],
  "21fa364d": ["paul goyette","CC BY-SA 2.0"],
  "233f9be0": ["ajay_suresh","CC BY 2.0"],
  "2e365684": ["Spheroidite","CC BY-SA 4.0"],
  "328627db": ["Jack Oughton","CC BY-SA 3.0"],
  "3517b86c": ["Wladyslaw","CC BY-SA 3.0"],
  "42712b99": ["daryl_mitchell from Saskatoon, Saskatchewan, Canada","CC BY-SA 2.0"],
  "4da77576": ["Ken Lund from Reno, Nevada, USA","CC BY-SA 2.0"],
  "4e684461": ["Fabian.aichwald","CC0"],
  "540a07e4": ["Christine Zenino from Chicago, US","CC BY 2.0"],
  "54c1ac24": ["prayitnophotography","CC BY 2.0"],
  "5a33f380": ["Christine Zenino from Chicago, US","CC BY 2.0"],
  "5ef233cc": ["Mattpopovich","CC0"],
  "5fb25e8b": ["Roman Boed from The Netherlands","CC BY 2.0"],
  "634786c2": ["Tsaylors","CC BY-SA 3.0"],
  "6442fb1f": ["Karson","Unsplash License"],
  "68525e14": ["Guillermo Gallegos","Pexels License"],
  "68e5c520": ["Chait Goli","Pexels License"],
  "6c57d084": ["Sarthak Banga","Pexels License"],
  "7206b8d9": ["Matt Kieffer from London, United Kingdom","CC BY-SA 2.0"],
  "72dc98cf": ["Gael D","Unsplash License"],
  "75890517": ["Quintin Soloviev","CC BY-SA 4.0"],
  "7b73fb25": ["Daniel X. O'Neil from USA","CC BY 2.0"],
  "84ff1fb2": ["PoetishBookwormus","CC BY-SA 4.0"],
  "8e3babd5": ["Victorgrigas","Public domain"],
  "90714684": ["Paul Natkin","CC BY-SA 4.0"],
  "943eb142": ["Spatms","CC BY-SA 4.0"],
  "96cb9bdb": ["Ken Lund from Reno, Nevada, USA","CC BY-SA 2.0"],
  "9f6bec71": ["NorbertNagel","CC BY-SA 4.0"],
  "a378191d": ["abdallahh","CC BY 2.0"],
  "aa79cb56": ["Fabian Roudra Baroi","CC BY-SA 4.0"],
  "abea6abd": ["Bex Walton from London, England","CC BY 2.0"],
  "b6fc9b40": ["Daniel X. O'Neil from USA","CC BY 2.0"],
  "bda1ddf7": ["4300streetcar","CC BY 4.0"],
  "c20f3829": ["Bex Walton from London, England","CC BY 2.0"],
  "c294558d": ["Amy Vosters","Unsplash License"],
  "c5bf6442": ["NorbertNagel","CC BY-SA 4.0"],
  "ca6234c0": ["Mateusz Walendzik","Pexels License"],
  "ce1df135": ["Spatms","CC BY-SA 4.0"],
  "d6058c81": ["The West End","CC BY 2.0"],
  "d9340de9": ["bclinesmith from Wilkes-Barre, PA, USA","CC BY-SA 2.0"],
  "daedf51c": ["Chicago Architecture Today","CC BY 2.0"],
  "defcecfd": ["Karsten Winegeart","Unsplash License"],
  "df05ff51": ["Austin Hervias","Unsplash License"],
  "e2a8a933": ["Tony Hisgett from Birmingham, UK","CC BY 2.0"],
  "e37c3526": ["Victorgrigas","CC BY-SA 3.0"],
  "e9a0c612": ["Victorgrigas (original uploader), English Wikipedia","CC BY-SA 2.5"],
  "e9c39a47": ["Christine Zenino from Chicago, US","CC BY 2.0"],
  "efbb6bde": ["Jonathan Chen","CC BY-SA 4.0"],
  "f0873924": ["User Gerald Farinas on en.wikipedia","CC BY 2.5"],
  "f36fb7cc": ["Awkwafaba","CC BY-SA 3.0"],
  "f6e0234b": ["Oleg Yunakov","CC BY-SA 4.0"],
  "f6e69d13": ["Krzysztof Ziarnek, Kenraiz","CC BY-SA 4.0"],
  "f7f0c8cf": ["Luiysia","CC BY-SA 4.0"],
};
// END CREDITS

export const COMMONS = /^https:\/\/upload\.wikimedia\.org\//i;

// The other two sites, and the licence each gives its photos.
export const SITES = [
  { at: /^https:\/\/images\.unsplash\.com\//i, name: "Unsplash", licence: "Unsplash License" },
  { at: /^https:\/\/images\.pexels\.com\//i, name: "Pexels", licence: "Pexels License" },
];
export const siteOf = (url) => SITES.find((s) => s.at.test(typeof url === "string" ? url.trim() : "")) || null;

// The line under a stop's photo: "Photo: <author>, <licence> (Wikimedia Commons)" when the list has it,
// "Photo: Wikimedia Commons" for any other Commons photo; "Photo: <author>, Unsplash" (or Pexels) when the
// list has it; "" for any other photo.
export function photoCredit(url) {
  const k = photoKey(url);
  const c = Object.prototype.hasOwnProperty.call(CREDITS, k) ? CREDITS[k] : null;
  if (COMMONS.test(typeof url === "string" ? url.trim() : "")) return c ? "Photo: " + c[0] + ", " + c[1] + " (Wikimedia Commons)" : "Photo: Wikimedia Commons";
  const site = siteOf(url);
  return c && site ? "Photo: " + c[0] + ", " + site.name : "";
}
