// Fills js/photocredit.js's CREDITS from the live trip, keyed by photoKey (a short hash of the address): for
// each Commons photo the author and licence its own Commons page gives. ~/.config/chi/photo-authors.json, a
// private list outside the repository ([{ "url", "author", "licence" }], mode 600), holds the photos of the
// two sites that are not read (Unsplash, Pexels: the author; the licence is the site's) and the photos that
// are about to go into the Sheet (a Commons one with its licence). Run it after the trip's Sheet gains photos:
//
//   node scripts/photo-credits.mjs
//   node scripts/photo-credits.mjs --private   the private list only, added to the credits there are; the
//                                              live trip is not asked (before the Sheet has the photos)
//
// It also writes ~/.config/chi/photo-check.json (mode 600, outside the repository): the trip's photo
// addresses, their files' names and the stops' and stays' titles and places, which
// tests/photocredit.test.js holds the public file against. Prints counts, never those strings.
import { existsSync, readFileSync, writeFileSync, mkdirSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { PRIVATE_DIR, ROOT, call, checkKey, privateEnv, readConfig, tripLoaded } from "./release-lib.mjs";
import { photoKey, COMMONS, CREDITS, siteOf } from "../js/photocredit.js";
import { photoAt } from "../js/photofocus.js";

export const CHECK_NAME = "photo-check.json";
export const AUTHORS_NAME = "photo-authors.json";

// "…/commons/thumb/a/ab/Some_place.jpg/1280px-Some_place.jpg" or "…/commons/a/ab/Some_place.jpg" → "Some place.jpg".
export function fileOf(url) {
  const m = /\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?#]+)/i.exec(String(url || ""));
  if (!m) return "";
  try {
    return decodeURIComponent(m[1]).replace(/_/g, " ");
  } catch {
    return m[1].replace(/_/g, " ");
  }
}

// Commons' Artist field is HTML ("<a href=…>Name</a>"): its words only, one line, at most 60 characters.
export function plain(html) {
  const t = String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ").replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^User:\s*/i, "");
  return t.length > 60 ? "" : t;
}

// The photo's file as its site names it: "Some place.jpg" on Commons, the last part of the path on the other two.
export function nameOf(url) {
  if (!siteOf(url)) return fileOf(url);
  return String(url).split(/[?#]/)[0].split("/").filter(Boolean).pop() || "";
}

// The private list -> photoKey: { author, licence }. A Commons photo needs a licence of the kinds shown.
const LICENCE = /^(CC BY(-SA)? \d\.\d|CC0|Public domain)$/;
export function authorsFrom(list) {
  const out = new Map();
  for (const x of Array.isArray(list) ? list : []) {
    if (!x) continue;
    const site = siteOf(x.url);
    const author = plain(x.author);
    const licence = site ? site.licence : COMMONS.test(x.url) && LICENCE.test(x.licence) ? x.licence : "";
    if (author && licence) out.set(photoKey(x.url), { author, licence });
  }
  return out;
}

// { credits, missing } for the trip's photo addresses. meta: a Commons file's { author, licence }.
export function creditsFor(urls, meta, authors) {
  const credits = {};
  let missing = 0;
  for (const u of urls) {
    if (!siteOf(u) && !COMMONS.test(u)) continue;
    const m = authors.get(photoKey(u)) || meta.get(fileOf(u));
    if (m && m.author && m.licence) credits[photoKey(u)] = [m.author, m.licence];
    else missing++;
  }
  return { credits, missing };
}

async function commonsMeta(files) {
  const out = new Map();
  for (let i = 0; i < files.length; i += 40) {
    const batch = files.slice(i, i + 40);
    const q = new URLSearchParams({ action: "query", format: "json", prop: "imageinfo", iiprop: "extmetadata", titles: batch.map((f) => "File:" + f).join("|") });
    const r = await fetch("https://commons.wikimedia.org/w/api.php?" + q, { headers: { "User-Agent": "trip-app-photo-credits/1.0" } });
    const j = await r.json();
    const norm = new Map(((j.query && j.query.normalized) || []).map((n) => [n.to, n.from]));
    for (const p of Object.values((j.query && j.query.pages) || {})) {
      const m = p.imageinfo && p.imageinfo[0] && p.imageinfo[0].extmetadata;
      if (!m) continue;
      const asked = (norm.get(p.title) || p.title).replace(/^File:/, "");
      out.set(asked, { author: plain(m.Artist && m.Artist.value), licence: plain(m.LicenseShortName && m.LicenseShortName.value) });
    }
  }
  return out;
}

const parsed = (file, none) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : none);

async function main() {
  mkdirSync(PRIVATE_DIR, { recursive: true, mode: 0o700 });
  const only = process.argv.includes("--private");
  const check = join(PRIVATE_DIR, CHECK_NAME);
  const mine = parsed(join(PRIVATE_DIR, AUTHORS_NAME), []);
  const soon = (Array.isArray(mine) ? mine : []).map((x) => photoAt(String((x && x.url) || "").trim()).src);
  let known = { urls: [], words: [] };
  if (only) known = parsed(check, known);
  else {
    const env = privateEnv();
    const r = await call(readConfig().apiUrl, checkKey(env), "load");
    if (!tripLoaded(r)) {
      console.error("photo-credits: the live trip did not answer (" + ((r && r.error) || "no trip") + ")");
      process.exit(1);
    }
    const things = [...(r.data.stops || []), ...(r.data.stays || [])];
    known.urls = things.map((s) => photoAt(String(s.photo || "").trim()).src);
    known.words = [...new Set(things.flatMap((s) => [s.title, s.name, s.place, s.nameJp, s.addressJp]).map((w) => String(w || "").trim()).filter((w) => w.length >= 4))];
  }
  const words = known.words;
  const urls = [...new Set([...known.urls, ...soon].filter(Boolean))];
  const commons = urls.filter((u) => COMMONS.test(u));
  const others = urls.filter(siteOf);
  const files = [...commons, ...others].map(nameOf);
  writeFileSync(check, JSON.stringify({ urls, files: files.filter(Boolean), words }) + "\n", { mode: 0o600 });
  chmodSync(check, 0o600);
  const authors = authorsFrom(mine);
  // With --private the photos already credited are left as they are.
  const ask = only ? soon : urls;
  const meta = await commonsMeta([...new Set(ask.filter((u) => COMMONS.test(u) && !authors.has(photoKey(u))).map(fileOf).filter(Boolean))]);
  const found = creditsFor(ask, meta, authors);
  const credits = only ? { ...CREDITS, ...found.credits } : found.credits;
  const missing = found.missing;
  const keys = Object.keys(credits).sort();
  const body = "export const CREDITS = {\n" + keys.map((k) => "  " + JSON.stringify(k) + ": " + JSON.stringify(credits[k]) + ",\n").join("") + "};\n";
  const file = join(ROOT, "js", "photocredit.js");
  const src = readFileSync(file, "utf8");
  const next = src.replace(/(\/\/ BEGIN CREDITS[^\n]*\n)[\s\S]*?(\/\/ END CREDITS)/, (_, a, b) => a + body + b);
  writeFileSync(file, next);
  console.log("photo-credits: " + commons.length + " Commons photos and " + others.length + " from Unsplash or Pexels, " + keys.length + " credited, " + missing + " without an author or licence (Commons keeps the plain line, the others have none); check file " + check);
}

if (import.meta.url === "file://" + process.argv[1]) main();
