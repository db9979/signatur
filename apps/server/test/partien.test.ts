// 0.7.0: Briefwechsel „Jäger gegen Gejagten“ – Einladung, Rollen, Aufstellung, Schiffswahl, geheime Befehle,
// Auswertung, Fristen (automatischer Zug, Erinnerung, Aufgabe nach 3 verpassten), Wertung, Revanche, Bestenlisten,
// Admin, Rechte. Jeder Spieler bekommt NUR seine Sicht.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ADMIN, account, invite, start, type Client, type TestServer } from "./hilfe.ts";
import type { Aufstellung, GameState, Hex, Orders } from "../src/core.ts";
import { RULES, defaultOrders, leereBefehle, planPath, platzFelder, reachable } from "../src/core.ts";
import { tickPartien, checkRules } from "../src/partien/ablauf.ts";
import { partienIdle } from "../src/partien/benachrichtigung.ts";

const H = 3600000;

async function setup(s: TestServer) {
  const admin = await account(s, ADMIN, "Admiral");
  const code = await invite(admin, 10);
  const a = await account(s, "jaeger@example.org", "Hai", code);
  const b = await account(s, "gejagt@example.org", "Hering", code);
  return { admin, a, b };
}

function aufstellung(map: GameState["map"]): Aufstellung {
  const f = (art: Aufstellung[number]["art"], i: number) => platzFelder(map, art)[i] as Hex;
  return [
    { art: "kuestenradar", pos: f("kuestenradar", 1) },
    { art: "peilstation", pos: f("peilstation", 4) },
    { art: "schnellboot", pos: f("schnellboot", 3) },
  ];
}

function nord(g: GameState): Orders {
  const t = reachable(g, "schleich", RULES).sort((x, y) => x.r - y.r)[0];
  return { ...defaultOrders(), speed: "schleich", emission: "still", path: t ? (planPath(g, t, "schleich", RULES) ?? []) : [] };
}

/** Bis „läuft“: A Jäger, B Gejagter. */
async function bisLaufend(s: TestServer, a: Client, b: Client, frist = 24): Promise<number> {
  const n = await a.post("/api/partien", { gegner: "Hering", stufe: "normal", frist, rolle: "jaeger", schauplatz: "sund" });
  assert.equal(n.status, 200, JSON.stringify(n.data));
  const acc = await b.post(`/api/einladung/${n.data.code}/annehmen`);
  assert.equal(acc.status, 200, JSON.stringify(acc.data));
  const id = n.data.id as number;
  const va = await a.get(`/api/partien/${id}`);
  assert.equal((await a.post(`/api/partien/${id}/aufstellung`, { aufstellung: aufstellung(va.data.aufstellung.map) })).status, 200);
  assert.equal((await b.post(`/api/partien/${id}/schiff`, { cls: "korvette", ausruestung: [] })).status, 200);
  return id;
}

test("Partie: Einladung, Aufstellung, Schiffswahl, geheime Befehle, Auswertung – jeder nur seine Sicht", async () => {
  const s = await start();
  try {
    const { a, b, admin } = await setup(s);
    const n = await a.post("/api/partien", { gegner: "Hering", stufe: "normal", frist: 24, rolle: "jaeger", schauplatz: "sund" });
    assert.equal(n.status, 200, JSON.stringify(n.data));
    assert.match(n.data.code, /^[A-Z0-9]{6}$/);
    assert.match(n.data.link, /\/einladung\/[A-Z0-9]{6}$/);
    await partienIdle();
    assert.ok(s.ctx.mailer.sent.some((m) => m.to === "gejagt@example.org" && m.kind === "invite"), "Einladungsmail");
    const lb = await b.get("/api/partien");
    assert.ok(lb.data.partien.some((p: { eingeladen: boolean; id: number }) => p.eingeladen && p.id === n.data.id));
    // Fremde dürfen die gezielte Einladung nicht annehmen
    const c3 = await account(s, "dritter@example.org", "Dorsch", await invite(admin, 1));
    assert.equal((await c3.post(`/api/einladung/${n.data.code}/annehmen`)).status, 403);
    assert.equal((await a.post(`/api/einladung/${n.data.code}/annehmen`)).status, 400, "eigene Einladung");
    const info = await b.get(`/api/einladung/${n.data.code}`);
    assert.equal(info.data.rolle, "gejagter");
    assert.equal((await b.post(`/api/einladung/${n.data.code}/annehmen`)).status, 200);
    const id = n.data.id as number;
    assert.equal((await c3.get(`/api/partien/${id}`)).status, 404, "Unbeteiligte sehen nichts");

    // Aufstellung: nur der Jäger, mit Prüfung
    let va = await a.get(`/api/partien/${id}`);
    assert.equal(va.data.phase, "aufstellung");
    assert.equal(va.data.amZug, true);
    assert.ok(va.data.aufstellung.map);
    let vb = await b.get(`/api/partien/${id}`);
    assert.equal(vb.data.amZug, false);
    assert.equal(vb.data.lage, undefined);
    assert.equal(vb.data.jaeger, undefined);
    assert.equal((await b.post(`/api/partien/${id}/aufstellung`, { aufstellung: [] })).status, 403);
    const zuViel = [...aufstellung(va.data.aufstellung.map), { art: "batterie", pos: platzFelder(va.data.aufstellung.map, "batterie")[6] }, { art: "uboot", pos: platzFelder(va.data.aufstellung.map, "uboot")[0] }, { art: "batterie", pos: platzFelder(va.data.aufstellung.map, "batterie")[8] }];
    const bad = await a.post(`/api/partien/${id}/aufstellung`, { aufstellung: zuViel });
    assert.equal(bad.status, 400);
    assert.match(bad.data.error, /Punkte/);
    assert.equal((await a.post(`/api/partien/${id}/aufstellung`, { aufstellung: [{ art: "atombombe", pos: { c: 1, r: 1 } }] })).status, 400);
    assert.equal((await a.post(`/api/partien/${id}/aufstellung`, { aufstellung: aufstellung(va.data.aufstellung.map) })).status, 200);
    await partienIdle();
    assert.ok(s.ctx.mailer.sent.some((m) => m.to === "gejagt@example.org" && m.kind === "turn" && /Ihr Befehl wird erwartet/.test(m.mail.subject)), "„Du bist dran“ an den Gejagten");

    // Gejagter: Lagebrief, aber keine Einheiten
    vb = await b.get(`/api/partien/${id}`);
    assert.equal(vb.data.phase, "ausruestung");
    assert.equal(vb.data.lage.threats.length, 0);
    assert.ok(vb.data.lage.brief.length > 2);
    assert.ok(!JSON.stringify(vb.data).includes("schnellboot-3"), "keine Einheiten-ID beim Gejagten");
    assert.equal((await b.post(`/api/partien/${id}/schiff`, { cls: "uboot", ausruestung: [] })).status, 400);
    assert.equal((await b.post(`/api/partien/${id}/schiff`, { cls: "fregatte", ausruestung: ["ram"] })).status, 200);

    // Zug 1: geheim bis zur Auswertung
    vb = await b.get(`/api/partien/${id}`);
    va = await a.get(`/api/partien/${id}`);
    assert.equal(vb.data.phase, "laufend");
    assert.ok(va.data.jaeger && !va.data.lage, "Jäger: nur Jäger-Sicht");
    assert.ok(vb.data.lage && !vb.data.jaeger, "Gejagter: nur bereinigter Spielstand");
    assert.ok(!JSON.stringify(va.data).includes('"ship"'), "kein Schiff in der Jäger-Sicht");
    assert.equal(va.data.zug, 1);
    const g: GameState = vb.data.lage;
    const o = nord(g);
    assert.equal((await b.post(`/api/partien/${id}/befehle`, { zug: 1, befehle: { ...o, path: [{ c: 0, r: 0 }] } })).status, 400, "unmöglicher Weg");
    assert.equal((await b.post(`/api/partien/${id}/befehle`, { zug: 2, befehle: o })).status, 409, "falscher Zug");
    const r1 = await b.post(`/api/partien/${id}/befehle`, { zug: 1, befehle: o });
    assert.equal(r1.status, 200, JSON.stringify(r1.data));
    assert.equal(r1.data.ausgewertet, false);
    vb = await b.get(`/api/partien/${id}`);
    va = await a.get(`/api/partien/${id}`);
    assert.equal(vb.data.abgegeben, true);
    assert.deepEqual(vb.data.eigeneBefehle.path, o.path);
    assert.equal(va.data.abgegeben, false);
    assert.equal(va.data.eigeneBefehle, null, "Befehle des Gegners bleiben geheim");
    assert.ok(!JSON.stringify(va.data).includes(JSON.stringify(o.path)), "Weg des Gejagten nicht beim Jäger");
    const sb = va.data.jaeger.einheiten.find((e: { art: string }) => e.art === "schnellboot");
    const vierBP = { ...leereBefehle(), schein: { vorlage: "gemeldet" }, feuer: [], kurs: {}, bewegen: { [sb.id]: sb.pos } };
    assert.equal((await a.post(`/api/partien/${id}/befehle`, { zug: 1, befehle: { ...vierBP, bewegen: { [sb.id]: { c: 0, r: 0 } } } })).status, 400);
    assert.equal((await a.post(`/api/partien/${id}/befehle`, { zug: 1, befehle: { ...leereBefehle(), feuer: ["kueste"] } })).status, 400, "Feuer erst ab Kette 4");
    const r2 = await a.post(`/api/partien/${id}/befehle`, { zug: 1, befehle: { ...leereBefehle(), schein: { vorlage: "gemeldet" } } });
    assert.equal(r2.status, 200, JSON.stringify(r2.data));
    assert.equal(r2.data.ausgewertet, true);
    vb = await b.get(`/api/partien/${id}`);
    assert.equal(vb.data.zug, 2);
    assert.ok(vb.data.lage.messages.some((m: { text: string; turn: number }) => m.turn === 1 && m.text.includes("Funkspruch abgefangen")), "Scheinmeldung kommt an");
    assert.deepEqual(vb.data.lage.log[0].contacts, []);
    va = await a.get(`/api/partien/${id}`);
    assert.ok(va.data.jaeger.meldungen.some((m: { text: string }) => m.text === "Scheinmeldung abgesetzt."));
    // CSRF und Anmeldung
    assert.equal((await b.req("POST", `/api/partien/${id}/befehle`, { zug: 2, befehle: o }, { "X-Signatur": "0" })).status, 403);
    assert.equal((await s.client().get(`/api/partien/${id}`)).status, 401);
  } finally {
    s.close();
  }
});

test("Fristen: Erinnerung 2 h vorher, automatischer Zug, Aufgabe nach 3 verpassten Zügen", async () => {
  let now = Date.UTC(2026, 10, 30, 9, 0);
  const s = await start({}, { now: () => now });
  try {
    const { a, b } = await setup(s);
    const id = await bisLaufend(s, a, b, 12);
    await partienIdle();
    const before = s.ctx.mailer.sent.length;
    // Gejagter gibt ab, Jäger schweigt
    const vb = await b.get(`/api/partien/${id}`);
    assert.equal((await b.post(`/api/partien/${id}/befehle`, { zug: 1, befehle: nord(vb.data.lage) })).status, 200);
    now += 10.5 * H;
    tickPartien(s.ctx);
    await partienIdle();
    const rem = s.ctx.mailer.sent.slice(before).filter((m) => m.kind === "reminder");
    assert.deepEqual(rem.map((m) => m.to), ["jaeger@example.org"], "Erinnerung nur an den Säumigen");
    tickPartien(s.ctx);
    await partienIdle();
    assert.equal(s.ctx.mailer.sent.slice(before).filter((m) => m.kind === "reminder").length, 1, "nur einmal je Zug");
    now += 2 * H;
    assert.equal(tickPartien(s.ctx).ausgewertet, 1);
    let va = await a.get(`/api/partien/${id}`);
    assert.equal(va.data.zug, 2);
    assert.equal(va.data.verpasst, 1);
    assert.ok(va.data.jaeger.meldungen.some((m: { text: string }) => /Dienstvorschrift/.test(m.text)), "Jäger: KI hat übernommen");
    // Beide säumig: Gejagter hält Haltung ohne Bewegung
    const pos = (await b.get(`/api/partien/${id}`)).data.lage.ship.pos;
    now += 12.1 * H;
    tickPartien(s.ctx);
    const vb2 = await b.get(`/api/partien/${id}`);
    assert.deepEqual(vb2.data.lage.ship.pos, pos);
    assert.equal(vb2.data.verpasst, 1);
    now += 12.1 * H;
    tickPartien(s.ctx);
    va = await a.get(`/api/partien/${id}`);
    assert.equal(va.data.status, "beendet", "dritter verpasster Zug des Jägers = Aufgabe");
    assert.equal(va.data.ende.grund, "aufgabe");
    assert.equal(va.data.ende.aufgegeben, "jaeger");
    assert.equal(va.data.ende.sieger, "gejagter");
    await partienIdle();
    assert.ok(s.ctx.mailer.sent.some((m) => m.kind === "end" && m.to === "gejagt@example.org" && /Sieg als Gejagter/.test(m.mail.subject)));
    // Nachbesprechung: beide Sichten, wahre Lage
    const vb3 = await b.get(`/api/partien/${id}`);
    assert.ok(vb3.data.ende.spiel.threats.length > 0, "nach dem Ende: wahre Lage");
    assert.ok(vb3.data.ende.jaeger.einheiten.length > 0);
    assert.equal(vb3.data.ende.zuege.length, 2, "der dritte verpasste Zug wird nicht mehr gespielt");
    assert.ok(vb3.data.ende.zuege.some((z: { autoJaeger: boolean }) => z.autoJaeger));
  } finally {
    s.close();
  }
});

test("Revanche mit getauschten Rollen, Bestenlisten, Admin bricht ab, höchstens 10 laufende Partien", async () => {
  const s = await start();
  try {
    const { a, b, admin } = await setup(s);
    const id = await bisLaufend(s, a, b);
    assert.equal((await a.post(`/api/partien/${id}/revanche`)).status, 409, "erst nach dem Ende");
    assert.equal((await b.post(`/api/partien/${id}/aufgeben`)).status, 200);
    const va = await a.get(`/api/partien/${id}`);
    assert.equal(va.data.ende.sieger, "jaeger");
    assert.ok(va.data.ende.wertung.jaeger.summe > 0);
    const rv = await a.post(`/api/partien/${id}/revanche`);
    assert.equal(rv.status, 200);
    assert.equal((await a.post(`/api/partien/${id}/revanche`)).data.id, rv.data.id, "nur eine Revanche");
    const vb = await b.get(`/api/partien/${id}`);
    assert.equal(vb.data.revanche.id, rv.data.id);
    const code = vb.data.revanche.code ?? (await b.get("/api/partien")).data.partien.find((p: { id: number }) => p.id === rv.data.id)?.code;
    const info = await b.get(`/api/einladung/${code}`);
    assert.equal(info.data.rolle, "jaeger", "B ist jetzt Jäger");
    assert.equal(info.data.revanche, true);
    assert.equal((await b.post(`/api/einladung/${code}/annehmen`)).status, 200);
    const r2 = await b.get(`/api/partien/${rv.data.id}`);
    assert.equal(r2.data.rolle, "jaeger");
    assert.equal(r2.data.phase, "aufstellung");
    // Bestenlisten
    const bj = await a.get("/api/partien/bestenliste?rolle=jaeger");
    assert.equal(bj.data.eintraege[0].name, "Hai");
    const bg = await a.get("/api/partien/bestenliste?rolle=gejagter");
    assert.equal(bg.data.eintraege[0].name, "Hering");
    // Admin
    assert.equal((await a.get("/api/admin/partien")).status, 403);
    const list = await admin.get("/api/admin/partien");
    assert.ok(list.data.partien.some((p: { id: number }) => p.id === rv.data.id));
    assert.equal((await admin.post(`/api/admin/partien/${rv.data.id}/abbrechen`)).status, 200);
    const ab = await b.get(`/api/partien/${rv.data.id}`);
    assert.equal(ab.data.status, "beendet");
    assert.equal(ab.data.ende.wertung.gewertet, false);
    // Höchstens 10 laufende
    for (let i = 0; i < 10; i++) assert.equal((await a.post("/api/partien", { stufe: "leicht" })).status, 200);
    const voll = await a.post("/api/partien", { stufe: "leicht" });
    assert.equal(voll.status, 409);
    assert.match(voll.data.error, /10 laufende/);
    const own = (await a.get("/api/partien")).data.partien.find((p: { code: string | null }) => p.code);
    assert.equal((await a.post(`/api/partien/${own.id}/zurueckziehen`)).status, 200);
    assert.equal((await a.post("/api/partien", { stufe: "leicht", frist: 5 })).status, 400, "nur 1/12/24/72 h");
  } finally {
    s.close();
  }
});

test("Test-Hilfe nur mit TEST_HILFEN; Regelversion: gleicher Verlauf läuft weiter", async () => {
  const s = await start();
  try {
    const { a, b } = await setup(s);
    assert.equal((await a.post("/api/test/uhr", { minuten: 60 })).status, 404);
    const id = await bisLaufend(s, a, b);
    s.ctx.db.prepare("UPDATE matches SET rules_version = 1 WHERE id = ?").run(id);
    assert.deepEqual(checkRules(s.ctx), { weiter: 1, beendet: 0 });
    s.ctx.db.prepare("UPDATE matches SET rules_version = 1, state = json_set(state, '$.spiel.ship.hull', 99) WHERE id = ?").run(id);
    assert.deepEqual(checkRules(s.ctx), { weiter: 0, beendet: 1 });
    const v = await a.get(`/api/partien/${id}`);
    assert.equal(v.data.ende.grund, "regeln");
  } finally {
    s.close();
  }
  const t = await start({ testHilfen: true });
  try {
    const { a } = await setup(t);
    const r = await a.post("/api/test/uhr", { minuten: 90 });
    assert.equal(r.status, 200);
    assert.ok(r.data.jetzt > Date.now() + 80 * 60000);
  } finally {
    t.close();
  }
});
