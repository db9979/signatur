// Bestenliste: Server spielt nach und wertet selbst; Fälschungen werden abgewiesen; Tagesliste zählt nur den ersten
// Versuch; ewige Liste, Woche, Freunde; Fahrt ansehen (Tagesfahrt erst nach eigener Einreichung).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ADMIN, account, dailyRun, freeRun, invite, start } from "./hilfe.ts";
import { buildDebrief, RULES } from "../src/core.ts";
import { replay } from "../src/nachspielen.ts";

test("Nachspielen ergibt dieselbe Fahrt wie im Spiel", () => {
  const { submission, game } = freeRun("Nebel-123");
  const g = replay(submission);
  assert.equal(g.status, game.status);
  assert.equal(buildDebrief(g, RULES).total, buildDebrief(game, RULES).total);
});

test("Einreichen, Wertung durch den Server, Fälschungen abgewiesen", async () => {
  const s = await start();
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const { submission, game } = freeRun("Brandung-404");
    let r = await admin.post("/api/fahrten", { ...submission, score: 99999 });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.result.score, buildDebrief(game, RULES).total, "Punkte rechnet der Server");
    assert.equal(r.data.counts, true);
    const again = await admin.post("/api/fahrten", submission);
    assert.equal(again.data.duplicate, true);

    // Fälschungsversuche
    const sub = structuredClone(submission);
    r = await admin.post("/api/fahrten", { ...sub, orders: sub.orders.slice(0, -1) });
    assert.equal(r.status, 422, "unvollständige Fahrt");
    r = await admin.post("/api/fahrten", { ...sub, orders: [...sub.orders, sub.orders[0]] });
    assert.equal(r.status, 422, "überzählige Befehle");
    const teleport = structuredClone(sub);
    teleport.orders[0].path = [{ c: 0, r: 0 }];
    r = await admin.post("/api/fahrten", teleport);
    assert.equal(r.status, 422, "unmöglicher Weg");
    assert.match(r.data.error, /Zug 1/);
    r = await admin.post("/api/fahrten", { ...sub, equipment: ["ram", "abgas", "entkopplung", "heli", "entmag", "stoer"] });
    assert.equal(r.status, 422, "zu viel Ausrüstung");
    r = await admin.post("/api/fahrten", { ...sub, rulesVersion: RULES.version - 1 });
    assert.equal(r.status, 422, "alte Regelversion");
    r = await admin.post("/api/fahrten", { ...sub, daily: "2020-01-01" });
    assert.equal(r.status, 422, "falsche Tagesfahrt");
    r = await s.client().post("/api/fahrten", sub);
    assert.equal(r.status, 401, "nur mit Konto");
  } finally {
    s.close();
  }
});

test("Tagesliste zählt nur den ersten Versuch; Woche, ewig, Freunde; Fahrt ansehen", async () => {
  const s = await start();
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const code = await invite(admin);
    const a = await account(s, "a@example.org", "Anna", code);
    const b = await account(s, "b@example.org", "Bert", code);
    const first = dailyRun(undefined, 0);
    const second = dailyRun(undefined, -1); // liegt nur still: sicher ein anderer Versuch
    let r = await a.post("/api/fahrten", first.submission);
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.counts, true);
    assert.equal(r.data.place, 1);
    const firstRun = r.data.runId;
    r = await a.post("/api/fahrten", second.submission);
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.counts, false, "zweiter Versuch zählt nicht für die Tagesliste");
    let list = await a.get("/api/bestenliste?art=heute");
    assert.equal(list.data.entries.length, 1);
    assert.equal(list.data.entries[0].runId, firstRun);
    assert.equal(list.data.entries[0].me, true);

    // Bert sieht Annas Tagesfahrt erst nach eigener Einreichung
    r = await b.get(`/api/fahrten/${firstRun}`);
    assert.equal(r.status, 403);
    r = await b.post("/api/fahrten", first.submission);
    assert.equal(r.status, 200);
    r = await b.get(`/api/fahrten/${firstRun}`);
    assert.equal(r.status, 200);
    assert.equal(r.data.orders.length, first.submission.orders.length);
    assert.equal(r.data.name, "Anna");

    list = await a.get("/api/bestenliste?art=woche");
    assert.equal(list.data.entries.length, 2);
    assert.ok(list.data.entries.every((e: { days: number }) => e.days === 1));

    // Freie Fahrt in der ewigen Liste, gefiltert
    const free = freeRun("Kimm-777");
    await b.post("/api/fahrten", free.submission);
    list = await a.get("/api/bestenliste?art=ewig&mission=durchbruch&schiff=korvette&stufe=leicht&schauplatz=sund");
    assert.ok(list.data.entries.some((e: { name: string }) => e.name === "Bert"));
    assert.equal(new Set(list.data.entries.map((e: { name: string }) => e.name)).size, list.data.entries.length, "ein Eintrag je Spieler");

    // Freunde: vor der Freundschaft sieht Anna nur sich
    list = await a.get("/api/bestenliste?art=heute&kreis=freunde");
    assert.deepEqual(list.data.entries.map((e: { name: string }) => e.name), ["Anna"]);
    r = await a.post("/api/freunde", { name: "bert" });
    assert.equal(r.data.status, "angefragt");
    const fb = await b.get("/api/freunde");
    assert.equal(fb.data.incoming[0].name, "Anna");
    r = await b.post(`/api/freunde/${fb.data.incoming[0].id}/annehmen`);
    assert.equal(r.status, 200);
    list = await a.get("/api/bestenliste?art=heute&kreis=freunde");
    assert.deepEqual(list.data.entries.map((e: { name: string }) => e.name).sort(), ["Anna", "Bert"]);

    // Admin entfernt einen Eintrag
    r = await admin.post(`/api/admin/fahrten/${firstRun}/entfernen`);
    assert.equal(r.status, 200);
    list = await a.get("/api/bestenliste?art=heute");
    assert.ok(!list.data.entries.some((e: { runId: number }) => e.runId === firstRun));
  } finally {
    s.close();
  }
});
