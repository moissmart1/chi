// Review I1 (chi v11): chi v10 kept a stay's street address in Stays.address_jp,
// and its hotel card and "Show the driver" read it there. v11 reads address_en,
// a column migrate adds empty. So: migrate copies address_jp into a blank
// address_en once (never over a filled one; a second run changes nothing), and
// until then the app and locate read address_en, else address_jp. Every place
// and address here is made up.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createFakeBackend } = require("./fake-backend.cjs");

const KEY = "test-key";
const SEED = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "seed.json"), "utf8"));
const PLAN = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "plan.json"), "utf8"));
const V10 = "12 Sample Avenue, Testville";

// A Sheet as chi v10 left it: Stays has no address_en column; one stay's address is in address_jp.
function v10() {
  const fake = createFakeBackend(JSON.parse(JSON.stringify({ ...SEED, ...PLAN, missingColumns: ["Stays.address_en"] })));
  const one = fake.tables.Stays.find((r) => r.id === "planstay0001");
  one.address_jp = V10;
  return fake;
}
const stay = async (fake, id) => (await fake({ key: KEY, actor: "Mika", action: "load", args: {} })).data.stays.find((s) => s.id === id);

test("migrate copies a v10 stay's address_jp into the new, blank address_en; a second migrate changes nothing", async () => {
  const fake = v10();
  const m = await fake({ key: KEY, action: "migrate", args: {} });
  assert.equal(m.ok, true, JSON.stringify(m));
  assert.ok(m.data.added.includes("Stays.address_en"));
  assert.equal(m.data.addresses, 1, "one stay filled");
  const s = await stay(fake, "planstay0001");
  assert.deepEqual([s.addressEn, s.addressJp], [V10, V10], "the old cell is kept as it was");
  assert.equal((await stay(fake, "planstay0002")).addressEn, "", "a stay with no address stays blank");
  const again = await fake({ key: KEY, action: "migrate", args: {} });
  assert.deepEqual([again.data.added, again.data.addresses], [[], undefined], "nothing to fill: not said");
});

test("migrate never writes over an address_en that is already filled", async () => {
  const fake = createFakeBackend(JSON.parse(JSON.stringify({ ...SEED, ...PLAN })));
  const one = fake.tables.Stays.find((r) => r.id === "planstay0001");
  one.address_jp = V10;
  one.address_en = "3 Other Road, Testville";
  const m = await fake({ key: KEY, action: "migrate", args: {} });
  assert.equal(m.data.addresses, undefined, "nothing filled");
  assert.equal((await stay(fake, "planstay0001")).addressEn, "3 Other Road, Testville");
});

test("locate asks for a v10 stay's address (address_jp) when address_en is blank", async () => {
  const fake = v10();
  await fake({ key: KEY, action: "migrate", args: {} });
  // As if migrate had not filled it (address_en blank, address_jp set): locate still asks for the street address.
  const one = fake.tables.Stays.find((r) => r.id === "planstay0001");
  one.address_en = "";
  one.lat = one.lng = "";
  const asked = [];
  fake.geocoder.answer = (q) => { asked.push(q); return null; };
  const r = await fake({ key: fake.personKey("Mika"), action: "locate", args: {} });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(asked.includes(V10), "asked for the street address: " + JSON.stringify(asked));
});
