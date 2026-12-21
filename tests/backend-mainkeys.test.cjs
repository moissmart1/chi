// Chicago version 11 replaces chi main's backend (version 10). Every key main
// issued must still open the trip after the new backend is deployed, or a
// friend's phone gets bad_key and clears itself. The PERSON_KEYS entries here
// are written in the exact shapes chi main's Setup.js writes them
// (issueLinks / newLinkForPersonN: { hash, at }; mailLinks while it hands a
// new link to the mail desk: { hash, at, next } and, for someone with no link
// yet, { hash: "", at: "", next }), with keys made as main's newPersonKey_
// makes them (two UUIDs without dashes). Main's Claude token is 32 hex
// characters (ensureClaudeToken_), and its release check key is the one whose
// hash CheckKey.js holds. Through the fake backend (the real Pure.js, Keys.js,
// Actions.js, Mcp.js and Setup.js); every key here is made up.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { createFakeBackend, sha256 } = require("./fake-backend.cjs");

const SEED = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "seed.json"), "utf8"));
const PLAN = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "plan.json"), "utf8"));
const MAIN_AT = "2026-11-18T15:04:05.000Z";

// chi main's newPersonKey_: Utilities.getUuid() twice, dashes removed (64 hex).
const mainKey = () => crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
// chi main's ensureClaudeToken_: one UUID, dashes removed (32 hex).
const mainToken = () => crypto.randomUUID().replace(/-/g, "");

function world(entries) {
  const fake = createFakeBackend({ ...SEED, ...PLAN });
  fake.props.PERSON_KEYS = JSON.stringify(entries);
  return fake;
}
const load = (fake, key) => fake({ key, action: "load", args: {} });
const rev = (fake, key) => fake({ key, action: "rev", args: {} });

test("a link issued on chi main ({ hash, at }, from issueLinks or newLinkForPersonN) opens the trip as that person", async () => {
  const mika = mainKey(), aron = mainKey(), tess = mainKey();
  const fake = world({
    Mika: { hash: sha256(mika), at: MAIN_AT },
    Aron: { hash: sha256(aron), at: MAIN_AT },
    Tess: { hash: sha256(tess), at: MAIN_AT },
  });
  for (const [name, key] of [["Mika", mika], ["Aron", aron], ["Tess", tess]]) {
    const r = await load(fake, key);
    assert.equal(r.ok, true, name + ": " + r.error);
    assert.equal(r.data.me, name);
    assert.equal((await rev(fake, key)).ok, true, name + " rev");
    // A write is made as them, whatever actor says.
    const id = "exp" + String(["Mika", "Aron", "Tess"].indexOf(name) + 1).padStart(7, "0");
    const w = await fake({ key, actor: name, action: "addExpense", args: { expense: { id, day: "2037-12-12", title: "Coffee", amount: 4, currency: "USD", paidBy: name, split: ["Mika", "Aron", "Tess"] } } });
    assert.equal(w.ok, true, name + " write: " + w.error + " " + w.message);
  }
  // A key main never issued is still refused.
  assert.equal((await load(fake, mainKey())).error, "bad_key");
});

test("an entry with no at (the oldest chi main form) still opens", async () => {
  const k = mainKey();
  const fake = world({ Mika: { hash: sha256(k) } });
  const r = await load(fake, k);
  assert.equal(r.ok, true);
  assert.equal(r.data.me, "Mika");
});

test("a mailLinks hand-over left half way on chi main: both the old link and the mailed one open; nobody else's breaks", async () => {
  const old = mainKey(), mailed = mainKey(), first = mainKey(), mika = mainKey();
  const fake = world({
    Mika: { hash: sha256(mika), at: MAIN_AT },
    Aron: { hash: sha256(old), at: MAIN_AT, next: sha256(mailed) },
    Tess: { hash: "", at: "", next: sha256(first) },
  });
  for (const [who, key] of [["Aron", old], ["Aron", mailed], ["Tess", first], ["Mika", mika]]) {
    const r = await load(fake, key);
    assert.equal(r.ok, true, who + ": " + r.error);
    assert.equal(r.data.me, who);
  }
  // An entry with only a next is not "damaged": a wrong key is plainly bad_key, not server.
  assert.equal((await load(fake, mainKey())).error, "bad_key");
});

test("the owner's phone gives a new link over a waiting next: the old link and the mailed one both stop, and are spent", async () => {
  const old = mainKey(), mailed = mainKey(), mika = mainKey();
  const fake = world({
    Mika: { hash: sha256(mika), at: MAIN_AT },
    Aron: { hash: sha256(old), at: MAIN_AT, next: sha256(mailed) },
    Tess: { hash: sha256(mainKey()), at: MAIN_AT },
  });
  const fresh = mainKey();
  const was = sha256(old).slice(0, 12);
  const r = await fake({ key: mika, actor: "Mika", action: "setLink", args: { name: "Aron", hash: sha256(fresh), was } });
  assert.equal(r.ok, true, r.error + " " + r.message);
  assert.equal((await load(fake, fresh)).data.me, "Aron");
  for (const k of [old, mailed]) assert.equal((await load(fake, k)).error, "bad_key");
  const spent = JSON.parse(fake.props.LINK_SPENT).map((e) => e.m);
  assert.ok(spent.includes(sha256(old).slice(0, 12)) && spent.includes(sha256(mailed).slice(0, 12)), "both marks spent");
  // A spent hash can never be given again.
  const again = await fake({ key: mika, actor: "Mika", action: "setLink", args: { name: "Aron", hash: sha256(mailed), was: sha256(fresh).slice(0, 12) } });
  assert.equal(again.ok, false);
});

test("a waiting next counts as taken: no other person or viewer can be given it", async () => {
  const mika = mainKey(), mailed = mainKey();
  const fake = world({
    Mika: { hash: sha256(mika), at: MAIN_AT },
    Aron: { hash: sha256(mainKey()), at: MAIN_AT, next: sha256(mailed) },
    Tess: { hash: sha256(mainKey()), at: MAIN_AT },
  });
  const r = await fake({ key: mika, actor: "Mika", action: "setLink", args: { name: "Tess", hash: sha256(mailed), was: JSON.parse(fake.props.PERSON_KEYS).Tess.hash.slice(0, 12) } });
  assert.equal(r.ok, false);
  assert.equal(r.error, "bad_input");
});

test("chi main's Claude token (32 hex in CLAUDE_TOKEN) still opens the connector; a wrong one does not", async () => {
  const fake = world({ Mika: { hash: sha256(mainKey()), at: MAIN_AT } });
  const token = mainToken();
  fake.props.CLAUDE_TOKEN = token;
  const ok = await fake.mcp({ jsonrpc: "2.0", id: 1, method: "tools/list" }, { t: token });
  assert.equal(ok.error, undefined, JSON.stringify(ok.error));
  assert.ok(Array.isArray(ok.result.tools) && ok.result.tools.length > 0);
  const bad = await fake.mcp({ jsonrpc: "2.0", id: 2, method: "tools/list" }, { t: mainToken() });
  assert.equal(bad.error.code, -32001);
});

test("chi main's shared link (TRIP_KEY), while it is not retired, still opens", async () => {
  const fake = world({ Mika: { hash: sha256(mainKey()), at: MAIN_AT } });
  const shared = mainKey();
  fake.props.TRIP_KEY = shared;
  assert.equal((await load(fake, shared)).ok, true);
});

test("the release check key is chi's own: CheckKey.js holds the same hash as chi main", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "backend", "CheckKey.js"), "utf8");
  // chi main's backend/CheckKey.js (version 10): the hash of CHI_CHECK_KEY.
  assert.match(src, /^var CHECK_KEY_HASH = "ccbecf5ec04b34b3b359b820664cba1dbc2b184f372fd583fb76ccba0c86b99a";$/m);
});
