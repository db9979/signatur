// Bestenliste: Server spielt nach und wertet selbst; Fälschungen werden abgewiesen; Tagesliste zählt nur den ersten
// Versuch; ewige Liste, Woche, Freunde; Fahrt ansehen (Tagesfahrt erst nach eigener Einreichung).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ADMIN, account, dailyRun, dailyToken, freeRun, invite, start } from "./hilfe.ts";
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

test("Tagesliste: nur mit erstem Start-Token, Fingerabdruck global, fremde Befehle erst nach Tagesende (M4)", async () => {
  let shift = 0;
  const s = await start({}, { now: () => Date.now() + shift });
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const code = await invite(admin);
    const a = await account(s, "a@example.org", "Anna", code);
    const b = await account(s, "b@example.org", "Bert", code);
    const first = dailyRun(undefined, 0);
    const second = dailyRun(undefined, -1); // liegt nur still: sicher ein anderer Versuch
    const tokA = await dailyToken(a);
    let r = await a.post("/api/fahrten", { ...first.submission, startToken: tokA });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.counts, true);
    assert.equal(r.data.place, 1);
    const firstRun = r.data.runId;
    // Zweites Token des Tages zählt nicht; das erste lässt sich kein zweites Mal verwenden
    const tokA2 = await dailyToken(a);
    r = await a.post("/api/fahrten", { ...second.submission, startToken: tokA2 });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.counts, false, "zweiter Versuch zählt nicht für die Tagesliste");
    assert.equal(r.data.tagesliste, "wiederholt");
    let list = await a.get("/api/bestenliste?art=heute");
    assert.equal(list.data.entries.length, 1);
    assert.equal(list.data.entries[0].runId, firstRun);
    assert.equal(list.data.entries[0].me, true);

    // Bert: Annas Befehlsfolge wird abgelehnt (global), fremdes oder kein Token zählt nicht
    r = await b.post("/api/fahrten", { ...first.submission, startToken: await dailyToken(b) });
    assert.equal(r.status, 409, "gleiche Befehle eines anderen Kontos");
    const cand = [1, 2, 3, 4].map((v) => dailyRun(undefined, v)).find((x) => JSON.stringify(x.submission.orders) !== JSON.stringify(first.submission.orders) && JSON.stringify(x.submission.orders) !== JSON.stringify(second.submission.orders));
    assert.ok(cand, "andere Variante");
    r = await b.post("/api/fahrten", { ...cand.submission, startToken: tokA2 });
    assert.equal(r.data.counts, false, "Token eines anderen Kontos");
    assert.equal(r.data.tagesliste, "ungueltig");
    // Ohne Token (offline begonnen): einreichbar, aber nicht für die Tagesliste
    const tokB = await dailyToken(b);
    assert.ok(tokB);
    r = await b.get(`/api/fahrten/${firstRun}`);
    assert.equal(r.status, 403, "heute nie fremde Tagesbefehle");

    // Nach Tagesende (Folgetag): nur wer selbst eingereicht hat; zwei Tage später alle
    shift = 86400000;
    assert.equal((await b.get(`/api/fahrten/${firstRun}`)).status, 200);
    const c3 = await account(s, "c@example.org", "Clara", code);
    assert.equal((await c3.get(`/api/fahrten/${firstRun}`)).status, 403);
    shift = 2 * 86400000;
    r = await c3.get(`/api/fahrten/${firstRun}`);
    assert.equal(r.status, 200);
    assert.equal(r.data.orders.length, first.submission.orders.length);
    assert.equal(r.data.name, "Anna");
    shift = 0;

    list = await a.get("/api/bestenliste?art=woche");
    assert.equal(list.data.entries.length, 1, "nur Annas gezählte Tagesfahrt");

    // Freie Fahrt in der ewigen Liste, gefiltert
    const free = freeRun("Kimm-777");
    await b.post("/api/fahrten", free.submission);
    list = await a.get("/api/bestenliste?art=ewig&mission=durchbruch&schiff=korvette&stufe=leicht&schauplatz=sund");
    const bert = list.data.entries.find((e: { name: string }) => e.name === "Bert");
    assert.ok(bert);
    assert.equal(bert.seedFrei, true, "freie Fahrt: Startwert frei gewählt");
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
    list = await a.get("/api/bestenliste?art=woche&kreis=freunde");
    assert.deepEqual(list.data.entries.map((e: { name: string }) => e.name).sort(), ["Anna"]);
    list = await a.get("/api/bestenliste?art=ewig&kreis=freunde");
    assert.deepEqual([...new Set(list.data.entries.map((e: { name: string }) => e.name))].sort(), ["Anna", "Bert"]);

    // Admin entfernt einen Eintrag
    r = await admin.post(`/api/admin/fahrten/${firstRun}/entfernen`);
    assert.equal(r.status, 200);
    list = await a.get("/api/bestenliste?art=heute");
    assert.ok(!list.data.entries.some((e: { runId: number }) => e.runId === firstRun));
  } finally {
    s.close();
  }
});
