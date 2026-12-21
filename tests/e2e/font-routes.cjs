// The app's faces are its own files (fonts/, look C1 and the placemat; css/look-sunday.css and
// css/placemat.css), cached in the shell, so it never asks a font host. Should a page ask Google Fonts
// anyway, it gets nothing: the text would then fall back to a system face, which the fonts case catches.
// FACES is what the app asks for, family, weight and style: the fonts case renders each one.
const FACES = [
  ["Bodoni Moda", 500, "normal"], ["Bodoni Moda", 600, "normal"], ["Bodoni Moda", 500, "italic"], ["Bodoni Moda", 600, "italic"],
  ["Newsreader", 400, "normal"], ["Newsreader", 500, "normal"], ["Newsreader", 600, "normal"], ["Newsreader", 400, "italic"], ["Newsreader", 500, "italic"],
  ["Libre Franklin", 400, "normal"], ["Libre Franklin", 500, "normal"], ["Libre Franklin", 600, "normal"], ["Libre Franklin", 700, "normal"], ["Libre Franklin", 800, "normal"], ["Libre Franklin", 900, "normal"],
  // The placemat's own (chi main's look).
  ["Zilla Slab", 600, "normal"], ["Zilla Slab", 700, "normal"],
];

const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

function serveFont(route) {
  return route.fulfill({ status: 404, headers: { "Access-Control-Allow-Origin": "*" }, body: "" });
}

module.exports = { FACES, FONT_HOSTS, serveFont };
