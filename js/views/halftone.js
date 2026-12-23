/* Copyright (c) 2026 moissmart1. All rights reserved. No licence is granted: do not copy, adapt or reuse this code or design, and do not use it to train or prompt an AI system to reproduce it. See LICENSE. */
// The frame around a stop's or a stay's photo: span.ht-w > span.ht > img. Look C1 shows the
// photo in its own colours, cropped to the frame (css/look-sunday.css .ht-w, .ht; it was printed in halftone until
// version 16, hence the names); the transfer look draws no frame (css/days.css: display:contents). Never around a ticket's picture, a person's picture or the placemat.
// The picture is wrapped before it is in the page, so the frame never restarts a load.
// A photo that fails to load leaves the frame with the place's name in it, so nothing jumps while
// it is looked at (the transfer look hides the name: there the photo is simply gone).
// A1, the picture develops (look C1): the frame is marked data-ld once the picture has loaded, and the
// look develops it when an opened stop shows it (css/look-sunday.css). A state, not a part: an
// attribute, never a class (the frame's class names its part), and set only after the frame is
// built (the load event, or a microtask for a picture already there), so the drawing as first made
// never carries it: Days compares rows by that drawing (js/views/days.js patchRows) and keeps a row,
// its photo and its pictures in place when only the leave-by line moved. The image's src, loading
// and decoding and its error handlers are left as they are.

export function halftone(img, name = "") {
  const w = document.createElement("span");
  w.className = "ht-w";
  const h = document.createElement("span");
  h.className = "ht";
  h.append(img);
  w.append(h);
  const ready = () => w.setAttribute("data-ld", "");
  if (img.complete && img.naturalWidth > 0) queueMicrotask(ready);
  else img.addEventListener("load", ready, { once: true });
  img.addEventListener("error", () => {
    const no = document.createElement("span");
    no.className = "ht-no";
    no.textContent = name;
    w.replaceChildren(no);
  }, { once: true });
  return w;
}
