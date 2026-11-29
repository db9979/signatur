// Abgleich-Logik ohne Browser: zwei Geräte mit eigenem Speicher gegen einen nachgebauten Server (gleiche Regeln wie
// apps/server: Schreiben nur mit passender Revision). Konflikte: vereinigen, neuer gewinnt, Rückfrage; offline → online.
import { test } from "node:test";
import assert from "node:assert/strict";
import { noteChanges, syncOnce, unionById, type Meta, type PutResult, type Question, type RemoteItem, type SyncIO } from "../src/konto/abgleich.ts";

class FakeServer {
  items = new Map<string, RemoteItem>();
  online = true;
  private check() {
    if (!this.online) throw new Error("offline");
  }
  meta() {
    this.check();
    return [...this.items.values()].map(({ value: _v, ...m }) => m);
  }
  values(keys: string[]) {
    this.check();
    return keys.map((k) => this.items.get(k)).filter((x): x is RemoteItem => !!x).map((x) => structuredClone(x));
  }
  put(device: string, list: { key: string; value: unknown; baseRev: number; changedAt: number }[]): PutResult[] {
    this.check();
    return list.map((it) => {
      const cur = this.items.get(it.key);
      if ((cur?.rev ?? 0) !== it.baseRev) return { key: it.key, ok: false as const, conflict: cur ? structuredClone(cur) : null };
      const rev = (cur?.rev ?? 0) + 1;
      this.items.set(it.key, { key: it.key, value: structuredClone(it.value), rev, changedAt: it.changedAt, device, deviceName: device });
      return { key: it.key, ok: true as const, rev };
    });
  }
}

class Device {
  store = new Map<string, string>();
  meta: Meta = { user: 1, keys: {} };
  questions: Question[] = [];
  answer = true;
  clock: { t: number };
  name: string;
  server: FakeServer;
  constructor(name: string, server: FakeServer, clock: { t: number }) {
    this.name = name;
    this.server = server;
    this.clock = clock;
  }
  io(): SyncIO {
    return {
      get: (k) => this.store.get(k) ?? null,
      set: (k, v) => (v === null ? this.store.delete(k) : this.store.set(k, v)),
      now: () => this.clock.t,
      fetchMeta: async () => this.server.meta(),
      fetchValues: async (keys) => this.server.values(keys),
      put: async (items) => this.server.put(this.name, items),
      ask: async (q) => (this.questions.push(q), this.answer),
    };
  }
  sync() {
    return syncOnce(this.io(), this.meta);
  }
  set(k: string, v: unknown) {
    this.store.set(k, JSON.stringify(v));
    noteChanges(this.io(), this.meta); // wie der Merker in der App (alle paar Sekunden)
    this.clock.t += 1000;
  }
  get(k: string) {
    const r = this.store.get(k);
    return r === undefined ? undefined : JSON.parse(r);
  }
}

const FAHRT = "signatur.stand.v1";
const ERG = "signatur.ergebnisse.v1";
const EINST = "signatur.einstellungen.v1";
const FELDZUG = "signatur.feldzug.v1";

function setup() {
  const server = new FakeServer();
  const clock = { t: 1_000_000 };
  return { server, clock, a: new Device("A", server, clock), b: new Device("B", server, clock) };
}

test("zwei Geräte: Stand wandert ohne Rückfrage, wenn nur eines geändert hat", async () => {
  const { a, b } = setup();
  a.set(FAHRT, { zug: 3 });
  a.set(ERG, [{ id: "r1", at: 1 }]);
  let r = await a.sync();
  assert.deepEqual(r.pushed.sort(), ["ergebnisse", "fahrt"]);
  r = await b.sync();
  assert.deepEqual(r.applied.sort(), ["ergebnisse", "fahrt"]);
  assert.deepEqual(b.get(FAHRT), { zug: 3 });
  // B spielt weiter, A holt es sich
  b.set(FAHRT, { zug: 4 });
  await b.sync();
  r = await a.sync();
  assert.deepEqual(r.applied, ["fahrt"]);
  assert.deepEqual(a.get(FAHRT), { zug: 4 });
  assert.equal(a.questions.length + b.questions.length, 0);
  // Fahrt beendet (gelöscht) wandert ebenso
  a.store.delete(FAHRT);
  await a.sync();
  await b.sync();
  assert.equal(b.get(FAHRT), undefined);
  // nichts geändert: nichts zu tun
  r = await b.sync();
  assert.deepEqual([r.applied, r.pushed], [[], []]);
});

test("Konflikt: Ergebnislisten werden vereinigt, ohne Duplikate", async () => {
  const { a, b } = setup();
  a.set(ERG, [{ id: "r1", at: 1 }]);
  await a.sync();
  await b.sync();
  a.set(ERG, [{ id: "r1", at: 1 }, { id: "r2", at: 2 }]);
  b.set(ERG, [{ id: "r1", at: 1 }, { id: "r3", at: 3 }]);
  await a.sync();
  await b.sync();
  await a.sync();
  const ids = (x: { id: string }[]) => x.map((y) => y.id);
  assert.deepEqual(ids(b.get(ERG)), ["r1", "r2", "r3"]);
  assert.deepEqual(ids(a.get(ERG)), ["r1", "r2", "r3"]);
  assert.deepEqual(ids(unionById([{ id: "x", at: 5 }], [{ id: "x", at: 5 }, { id: "y", at: 1 }]) as { id: string }[]), ["y", "x"]);
});

test("Konflikt: laufende Fahrt und Feldzug fragen nach; Antwort wirkt auf beiden Geräten", async () => {
  const { a, b, server } = setup();
  a.set(FAHRT, { zug: 1 });
  await a.sync();
  await b.sync();
  a.set(FAHRT, { zug: 2, von: "A" });
  await a.sync();
  b.set(FAHRT, { zug: 2, von: "B" }); // B ist neuer
  b.answer = false; // B behält den eigenen Stand
  await b.sync();
  assert.equal(b.questions.length, 1);
  assert.equal(b.questions[0]?.deviceName, "A");
  assert.equal(b.questions[0]?.remoteNewer, false);
  assert.deepEqual(server.items.get("fahrt")?.value, { zug: 2, von: "B" });
  await a.sync();
  assert.deepEqual(a.get(FAHRT), { zug: 2, von: "B" });

  // Feldzug: A übernimmt den neueren Stand von B
  b.set(FELDZUG, { etappe: 1 });
  await b.sync();
  await a.sync();
  a.set(FELDZUG, { etappe: 2, von: "A" });
  b.set(FELDZUG, { etappe: 3, von: "B" });
  await b.sync();
  a.answer = true;
  await a.sync();
  assert.equal(a.questions.at(-1)?.remoteNewer, true);
  assert.deepEqual(a.get(FELDZUG), { etappe: 3, von: "B" });
});

test("Konflikt: Einstellungen – der neuere gewinnt still; erster Abgleich übernimmt das Konto", async () => {
  const { a, b } = setup();
  a.set(EINST, { theme: "dark" });
  await a.sync();
  b.set(EINST, { theme: "system" }); // frisches Gerät mit Standardwerten
  await b.sync();
  assert.deepEqual(b.get(EINST), { theme: "dark" }, "erster Abgleich: Konto geht vor");
  a.set(EINST, { theme: "light" });
  b.set(EINST, { theme: "system", sound: false }); // später geändert
  await a.sync();
  await b.sync();
  await a.sync();
  assert.deepEqual(a.get(EINST), { theme: "system", sound: false });
  assert.equal(a.questions.length + b.questions.length, 0);
});

test("offline weiterspielen, beim nächsten Netz abgleichen", async () => {
  const { a, b, server } = setup();
  a.set(FAHRT, { zug: 1 });
  await a.sync();
  server.online = false;
  a.set(FAHRT, { zug: 2 });
  a.set(ERG, [{ id: "off", at: 9 }]);
  await assert.rejects(a.sync());
  assert.deepEqual(a.get(FAHRT), { zug: 2 }, "lokal geht es weiter");
  server.online = true;
  const r = await a.sync();
  assert.deepEqual(r.pushed.sort(), ["ergebnisse", "fahrt"]);
  await b.sync();
  assert.deepEqual(b.get(FAHRT), { zug: 2 });
});

test("Daten am Server gelöscht (z. B. neues Konto): eigener Stand wird neu hinterlegt", async () => {
  const { a, server } = setup();
  a.set(ERG, [{ id: "r1", at: 1 }]);
  await a.sync();
  server.items.clear();
  const r = await a.sync();
  assert.deepEqual(r.pushed, ["ergebnisse"]);
  assert.equal(server.items.get("ergebnisse")?.rev, 1);
});
