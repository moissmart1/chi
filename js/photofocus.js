/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// Where a place's photo is cropped from. A photo is cropped to its frame from the middle; one that would lose
// what matters says so in the Sheet, at the end of its address: "….jpg#y=14", a whole number from 0 (the top)
// to 100 (the foot). It comes off before the photo is fetched. Any other fragment is left as it is and
// changes nothing; a phone on an older version shows such a photo from the middle.
const CROP = /^([^#]*)#y=(100|[1-9]?\d)$/;

// { src, y }: the address to fetch, and the crop (null: the middle).
export function photoAt(url) {
  const s = typeof url === "string" ? url : "";
  const m = CROP.exec(s);
  return m ? { src: m[1], y: Number(m[2]) } : { src: s, y: null };
}

// Gives img its address and its crop. A style property, never an attribute: the page's rules refuse those.
export function placePhoto(img, url) {
  const { src, y } = photoAt(url);
  if (y !== null) img.style.objectPosition = "50% " + y + "%";
  img.src = src;
}
