// Where a place's photo is cropped from (js/photofocus.js): the Sheet's address may end in "#y=14", a whole
// number from 0 (the top) to 100 (the foot). It is taken off before the photo is fetched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { photoAt, placePhoto } from "../js/photofocus.js";
import "./stand-in-dom.mjs";
import { stopPageEl } from "../js/views/ticket.js";

const A = "https://example.test/tall.jpg";

test("#y= and a whole number from 0 to 100 is the crop, and comes off the address", () => {
  for (const y of [0, 7, 14, 50, 99, 100]) assert.deepEqual(photoAt(A + "#y=" + y), { src: A, y });
  assert.deepEqual(photoAt(A + "?w=1280&q=80#y=12"), { src: A + "?w=1280&q=80", y: 12 });
});

test("no fragment, or any other, changes nothing", () => {
  for (const f of ["", "#", "#y", "#y=", "#y=101", "#y=1000", "#y=-1", "#y=14.5", "#y=14%", "#y=014", "#y=1e1", "#Y=14", "#x=14", "#y=14&x=3", "#top#y=14", "#y= 14", "?y=14"]) assert.deepEqual(photoAt(A + f), { src: A + f, y: null }, f);
  assert.deepEqual(photoAt(""), { src: "", y: null });
  assert.deepEqual(photoAt(undefined), { src: "", y: null });
});

test("the picture gets the address without it, and is placed only when it was given", () => {
  const img = () => ({ style: {} });
  const a = img(), b = img();
  placePhoto(a, A + "#y=14");
  assert.deepEqual(a, { src: A, style: { objectPosition: "50% 14%" } });
  placePhoto(b, A);
  assert.deepEqual(b, { src: A, style: {} });
});

test("the stop's page: the photo's address has no fragment and the picture is placed", () => {
  const page = (photo) => stopPageEl({ id: "s1", date: "2037-12-28", time: "10:00", title: "A square", photo }, {
    day: { date: "2037-12-28" }, number: 1, count: 2, state: "later", header: {}, stops: [], stays: [], total: 0, stay: null, nextId: null, minutes: 0, today: "2037-12-27", tripName: "Test trip",
  }).querySelector(".r-ph");
  assert.equal(page(A + "#y=14").src, A);
  assert.equal(page(A + "#y=14").style.objectPosition, "50% 14%");
  assert.equal(page(A).src, A);
  assert.equal(page(A).style.objectPosition, undefined);
});
