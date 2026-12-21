import test from "node:test";
import assert from "node:assert/strict";
import { forgetPhone, clearTrip } from "../js/forget.js";

const SCOPE = "https://host.test/chi/";

function stand() {
  const deleted = { dbs: [], caches: [], unregistered: [] };
  const indexedDB = {
    databases: async () => ["chi-tickets", "chi-plan", "chi.extra", "mat-tickets", "mat-plan", "mat.extra", "chips", "other"].map((name) => ({ name })),
    deleteDatabase(name) {
      deleted.dbs.push(name);
      const req = {};
      setTimeout(() => req.onsuccess && req.onsuccess(), 0);
      return req;
    },
  };
  const caches = {
    keys: async () => ["chi-shell-28", "chi-fonts", "mat-shell-3", "mat-fonts", "chimera", "other"],
    delete: async (n) => deleted.caches.push(n),
  };
  const reg = (scope) => ({ scope, unregister: async () => deleted.unregistered.push(scope) });
  const serviceWorker = {
    getRegistrations: async () => [reg(SCOPE), reg("https://host.test/mat/"), reg("https://host.test/"), reg("https://host.test/chi/sub/"), reg("https://other.test/chi/")],
  };
  return { deleted, indexedDB, caches, serviceWorker };
}

test("forgetPhone removes only this app's caches, databases and worker", async () => {
  const s = stand();
  await forgetPhone({ storages: [], indexedDB: s.indexedDB, caches: s.caches, serviceWorker: s.serviceWorker, scope: SCOPE });
  assert.deepEqual(s.deleted.caches.sort(), ["chi-fonts", "chi-shell-28"]);
  assert.deepEqual(s.deleted.dbs.sort(), ["chi-plan", "chi-tickets", "chi.extra"]); // chi-plan: the plan too big for chi.cache (#133)
  assert.deepEqual(s.deleted.unregistered, [SCOPE]);
});

test("forgetPhone with no scope given unregisters no worker", async () => {
  const s = stand();
  await forgetPhone({ storages: [], serviceWorker: s.serviceWorker });
  assert.deepEqual(s.deleted.unregistered, []);
});

test("forgetPhone works on a phone without indexedDB.databases", async () => {
  const s = stand();
  await forgetPhone({ storages: [], indexedDB: { deleteDatabase: () => assert.fail("nothing to delete") }, caches: s.caches, serviceWorker: s.serviceWorker, scope: SCOPE });
  assert.deepEqual(s.deleted.caches.sort(), ["chi-fonts", "chi-shell-28"]);
  assert.deepEqual(s.deleted.unregistered, [SCOPE]);
});

test("Forget this phone and a refused key take chi.bulkBatch (Take all back's record) and chi.cacheStale (issue #126) with the rest; a refused key keeps only the queue", async () => {
  const mem = () => {
    const m = new Map([["chi.bulkBatch", "[]"], ["chi.listSkip", "[]"], ["chi.cacheStale", "7"], ["chi.key", "k"], ["chi.queue", "[1]"], ["other.app", "x"], ["mat.key", "jk"], ["mat.queue", "[9]"]]);
    return { m, get length() { return m.size; }, key: (i) => [...m.keys()][i], removeItem: (k) => m.delete(k), setItem: (k, v) => m.set(k, v), getItem: (k) => m.get(k) ?? null };
  };
  const forgot = mem();
  await forgetPhone({ storages: [forgot] });
  assert.deepEqual([...forgot.m.keys()], ["other.app", "mat.key", "mat.queue"], "the Japan app's keys on the same origin stay");
  const refused = mem();
  clearTrip(refused, { queue: "[1]" });
  assert.deepEqual([...refused.m.keys()].sort(), ["chi.queue", "mat.key", "mat.queue", "other.app"]);
});

// ---------- wave C2 (#7) ----------

// "done", or "hung" when forgetPhone has not ended after 1 s (a timer keeps
// the test alive, so a promise that never settles fails instead of passing).
const ends = (opts) => Promise.race([forgetPhone(opts).then(() => "done"), new Promise((r) => setTimeout(() => r("hung"), 1000))]);

test("C2 R1-10: a refused key keeps the small settings (sound, the how-to, which pictures are fetched); Forget this phone takes them too", async () => {
  const mem = () => {
    const m = new Map([["chi.sound", "off"], ["chi.how", "1"], ["chi.tixFetch", "open"], ["chi.where", "on"], ["chi.key", "k"], ["chi.me", "Mika"], ["chi.cache", "{}"], ["chi.tab", "money"], ["other.app", "x"], ["mat.key", "jk"], ["mat.queue", "[9]"]]);
    return { m, get length() { return m.size; }, key: (i) => [...m.keys()][i], removeItem: (k) => m.delete(k), setItem: (k, v) => m.set(k, v), getItem: (k) => m.get(k) ?? null };
  };
  const refused = mem();
  clearTrip(refused, { queue: "[1]", keepSettings: true });
  assert.deepEqual([...refused.m.keys()].sort(), ["chi.how", "chi.queue", "chi.sound", "chi.tixFetch", "mat.key", "mat.queue", "other.app"], "the Location choice goes (it is reset with the link)");
  const plain = mem();
  clearTrip(plain);
  assert.deepEqual([...plain.m.keys()], ["other.app", "mat.key", "mat.queue"]);
  const forgot = mem();
  await forgetPhone({ storages: [forgot] });
  assert.deepEqual([...forgot.m.keys()], ["other.app", "mat.key", "mat.queue"], "the Japan app's keys on the same origin stay");
});

test("C2 V-2: an IndexedDB whose list of databases never answers holds Forget up at most the listing limit; caches and the worker go first", async () => {
  const s = stand();
  const order = [];
  const caches = { keys: async () => { order.push("caches"); return ["chi-shell-28"]; }, delete: async (n) => s.deleted.caches.push(n) };
  const serviceWorker = { getRegistrations: async () => { order.push("worker"); return [{ scope: SCOPE, unregister: async () => s.deleted.unregistered.push(SCOPE) }]; } };
  const indexedDB = { databases: () => { order.push("databases"); return new Promise(() => {}); }, deleteDatabase: () => assert.fail("nothing listed") };
  assert.equal(await ends({ storages: [], indexedDB, caches, serviceWorker, scope: SCOPE, waitMs: 40 }), "done", "it ends by itself");
  assert.deepEqual(order, ["caches", "worker", "databases"]);
  assert.deepEqual(s.deleted.caches, ["chi-shell-28"]);
  assert.deepEqual(s.deleted.unregistered, [SCOPE]);
});

test("C2 V-2: a database delete that never answers holds Forget up at most the limit too", async () => {
  const indexedDB = { databases: async () => [{ name: "chi-tickets" }], deleteDatabase: () => ({}) };
  assert.equal(await ends({ storages: [], indexedDB, waitMs: 40 }), "done");
});

test("C2 V-2: the limit is 3 seconds unless given", async () => {
  const { FORGET_WAIT_MS } = await import("../js/forget.js");
  assert.equal(FORGET_WAIT_MS, 3000);
});

test("C2 fix round 1, I3: caches and the worker that never answer hold Forget up at most the limit too", async () => {
  const never = () => new Promise(() => {});
  const cases = [
    { caches: { keys: never } },
    { caches: { keys: async () => ["chi-shell-x"], delete: never } },
    { serviceWorker: { getRegistrations: never }, scope: SCOPE },
    { serviceWorker: { getRegistrations: async () => [{ scope: SCOPE, unregister: never }] }, scope: SCOPE },
  ];
  for (const [i, c] of cases.entries()) assert.equal(await ends({ storages: [], waitMs: 40, ...c }), "done", "case " + i);
});
