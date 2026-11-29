// 0.8.0: Partie-Arten „ujagd“ (U-Boot gegen U-Jäger) und „gemeinsam“ (Gemeinsam gegen die KI) über den Server –
// Einladung, Rollen, Schiffswahl, Befehle, nur eigene Sicht (auch zwischen Partnern ohne Datenlink), Fristen mit KI,
// Nachrichten (Filter, Ratenbegrenzung, Melden, Admin), Bestenlisten je Art, Migration.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { ADMIN, account, invite, start, type Client, type TestServer } from "./hilfe.ts";
import type { GameState, Hex, Orders } from "../src/core.ts";
import { RULES, allHexes, defaultOrders, dist, isWater, leereBefehle, planPath, platzFelder, reachable } from "../src/core.ts";
import { tickPartien } from "../src/partien/ablauf.ts";
import { partienIdle } from "../src/partien/benachrichtigung.ts";
import { migrate } from "../src/db.ts";

const H = 3600000;

async function setup(s: TestServer) {
  const admin = await account(s, ADMIN, "Admiral");
  const code = await invite(admin, 10);
  const a = await account(s, "a@example.org", "Hai", code);
  const b = await account(s, "b@example.org", "Hering", code);
  return { admin, a, b };
}

function leise(g: GameState, extra: Partial<Orders> = {}): Orders {
  const sub = g.ship.cls === "uboot";
  const t = reachable(g, "schleich", RULES, sub ? "sehrohr" : undefined).sort((x, y) => x.r - y.r)[0];
  return { ...defaultOrders(), speed: "schleich", emission: "still", ...(sub ? { depth: "sehrohr" as const } : {}), path: t ? (planPath(g, t, "schleich", RULES, sub ? "sehrohr" : undefined) ?? []) : [], ...extra };
}

async function anlegen(a: Client, b: Client, body: Record<string, unknown>, fest?: { s: TestServer; seed: string }): Promise<number> {
  const n = await a.post("/api/partien", { gegner: "Hering", stufe: "normal", frist: 24, ...body });
  assert.equal(n.status, 200, JSON.stringify(n.data));
  // Fester Startwert, wo der Ablauf von der Karte abhängt (sonst wäre der Test vom Zufall abhängig)
  if (fest) fest.s.ctx.db.prepare("UPDATE matches SET seed = ? WHERE id = ?").run(fest.seed, n.data.id);
  const info = await b.get(`/api/einladung/${n.data.code}`);
  assert.equal(info.data.art, body.art);
  const acc = await b.post(`/api/einladung/${n.data.code}/annehmen`);
  assert.equal(acc.status, 200, JSON.stringify(acc.data));
  return n.data.id as number;
}

test("U-Jagd: Katalog, U-Boot, Jäger-Befehle aktives Sonar und Bojen – jeder nur seine Sicht", async () => {
  const s = await start();
  try {
    const { a, b } = await setup(s);
    assert.equal((await a.post("/api/partien", { art: "ujagd", schauplatz: "kueste", mission: "geleit", rolle: "jaeger" })).status, 400);
    const id = await anlegen(a, b, { art: "ujagd", schauplatz: "kueste", mission: "lauschposten", rolle: "jaeger" }, { s, seed: "a3" });
    let va = await a.get(`/api/partien/${id}`);
    assert.equal(va.data.art, "ujagd");
    assert.equal(va.data.mission, "lauschposten");
    assert.equal(va.data.aufstellung.art, "ujagd");
    const m = va.data.aufstellung.map;
    assert.equal((await a.post(`/api/partien/${id}/aufstellung`, { aufstellung: [{ art: "batterie", pos: platzFelder(m, "batterie")[0] }] })).status, 400, "Batterie nicht im U-Jagd-Katalog");
    const fr = platzFelder(m, "ujagdfregatte").sort((x: Hex, y: Hex) => dist(x, m.start) - dist(y, m.start))[1] as Hex;
    const auf = [
      { art: "ujagdfregatte", pos: fr },
      { art: "aufklaerer", pos: platzFelder(m, "aufklaerer")[0] },
      { art: "kuestenradar", pos: platzFelder(m, "kuestenradar")[1] },
    ];
    assert.equal((await a.post(`/api/partien/${id}/aufstellung`, { aufstellung: auf })).status, 200);
    let vb = await b.get(`/api/partien/${id}`);
    assert.deepEqual(vb.data.schiffe, ["uboot"]);
    assert.equal((await b.post(`/api/partien/${id}/schiff`, { cls: "korvette", ausruestung: [] })).status, 400);
    assert.equal((await b.post(`/api/partien/${id}/schiff`, { cls: "uboot", ausruestung: ["ubMinen"] })).status, 200);
    vb = await b.get(`/api/partien/${id}`);
    va = await a.get(`/api/partien/${id}`);
    assert.equal(vb.data.lage.ship.cls, "uboot");
    assert.equal(vb.data.lage.threats.length, 0);
    assert.ok(!JSON.stringify(vb.data).includes("ujagdfregatte-1"), "keine Einheiten-ID beim U-Boot");
    assert.ok(!JSON.stringify(va.data).includes('"battery"') && !JSON.stringify(va.data).includes('"ship"'), "Jäger sieht kein U-Boot");
    const frId = va.data.jaeger.einheiten.find((e: { art: string }) => e.art === "ujagdfregatte").id;
    // U-Boot-Befehle (Tiefe) gehen durch; Datenlink gibt es hier nicht
    assert.equal((await b.post(`/api/partien/${id}/befehle`, { zug: 1, befehle: { ...leise(vb.data.lage), datenlink: true } })).status, 400);
    assert.equal((await b.post(`/api/partien/${id}/befehle`, { zug: 1, befehle: leise(vb.data.lage) })).status, 200);
    assert.equal((await a.post(`/api/partien/${id}/befehle`, { zug: 1, befehle: { ...leereBefehle(), aktiv: ["kuestenradar-3"] } })).status, 400);
    const r = await a.post(`/api/partien/${id}/befehle`, { zug: 1, befehle: { ...leereBefehle(), aktiv: [frId] } });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.ausgewertet, true);
    va = await a.get(`/api/partien/${id}`);
    assert.equal(va.data.jaeger.einheiten.find((e: { id: string }) => e.id === frId).aktiv, true);
    // bis der Aufklärer fliegt, dann ein Bojenfeld
    for (let z = 2; z <= 3; z++) {
      vb = await b.get(`/api/partien/${id}`);
      await b.post(`/api/partien/${id}/befehle`, { zug: z, befehle: leise(vb.data.lage) });
      await a.post(`/api/partien/${id}/befehle`, { zug: z, befehle: leereBefehle() });
    }
    va = await a.get(`/api/partien/${id}`);
    const air = va.data.jaeger.einheiten.find((e: { art: string }) => e.art === "aufklaerer");
    assert.ok(air.active && air.bojen === 2);
    const w = allHexes(va.data.jaeger.map).find((h) => isWater(va.data.jaeger.map, h) && dist(h, air.pos) <= 2) as Hex;
    vb = await b.get(`/api/partien/${id}`);
    await b.post(`/api/partien/${id}/befehle`, { zug: 4, befehle: leise(vb.data.lage) });
    const rb = await a.post(`/api/partien/${id}/befehle`, { zug: 4, befehle: { ...leereBefehle(), bojen: { [air.id]: w } } });
    assert.equal(rb.status, 200, JSON.stringify(rb.data));
    va = await a.get(`/api/partien/${id}`);
    assert.ok(va.data.jaeger.einheiten.some((e: { name: string }) => e.name === "Bojenfeld"));
    vb = await b.get(`/api/partien/${id}`);
    assert.ok(!JSON.stringify(vb.data).includes("bojen-"), "Bojenfeld bleibt dem U-Boot verborgen");
    // Aufgabe und Bestenliste je Art
    assert.equal((await b.post(`/api/partien/${id}/aufgeben`)).status, 200);
    const bl = await a.get("/api/partien/bestenliste?art=ujagd&rolle=jaeger");
    assert.equal(bl.data.art, "ujagd");
    assert.equal(bl.data.eintraege[0]?.name, "Hai");
    assert.equal((await a.get("/api/partien/bestenliste?art=jagd&rolle=jaeger")).data.eintraege.length, 0, "U-Jagd zählt nicht für „Jäger gegen Gejagten“");
  } finally {
    s.close();
  }
});

async function gemeinsamLaufend(s: TestServer, a: Client, b: Client, frist = 24): Promise<number> {
  const id = await anlegen(a, b, { art: "gemeinsam", mission: "geleit", schauplatz: "sund", rolle: "geleitschutz", frist });
  const va = await a.get(`/api/partien/${id}`);
  const vb = await b.get(`/api/partien/${id}`);
  assert.equal(va.data.rolle, "geleitschutz");
  assert.equal(vb.data.rolle, "partner");
  assert.ok(va.data.amZug && vb.data.amZug, "beide wählen ihr Schiff");
  assert.deepEqual(vb.data.schiffe, ["uboot"]);
  assert.equal(vb.data.lage.threats.length, 0);
  assert.equal((await b.post(`/api/partien/${id}/schiff`, { cls: "korvette", ausruestung: [] })).status, 400);
  assert.equal((await b.post(`/api/partien/${id}/schiff`, { cls: "uboot", ausruestung: [] })).status, 200);
  assert.equal((await a.post(`/api/partien/${id}/schiff`, { cls: "fregatte", ausruestung: [] })).status, 200);
  return id;
}

test("Gemeinsam: Rollen, Schiffswahl, Befehle mit Datenlink und Fla-Schirm, kein Leck zwischen Partnern", async () => {
  const s = await start();
  try {
    const { a, b, admin } = await setup(s);
    await partienIdle();
    const id = await gemeinsamLaufend(s, a, b);
    await partienIdle();
    assert.ok(s.ctx.mailer.sent.some((m) => m.to === "b@example.org" && m.kind === "invite" && /Einladung von Hai/.test(m.mail.subject)), "Einladung für Gemeinsam");
    let va = await a.get(`/api/partien/${id}`);
    let vb = await b.get(`/api/partien/${id}`);
    assert.equal(va.data.phase, "laufend");
    assert.ok(va.data.gemeinsam && !va.data.jaeger && !va.data.lage);
    assert.equal(va.data.gemeinsam.partner.cls, "uboot");
    assert.deepEqual(va.data.gemeinsam.partner.pos, vb.data.gemeinsam.lage.ship.pos, "Partnerort bekannt");
    assert.equal(va.data.gemeinsam.lage.threats.length, 0);
    assert.equal((await b.post(`/api/partien/${id}/befehle`, { zug: 1, befehle: { orders: leise(vb.data.gemeinsam.lage), schirm: true } })).status, 400, "Schirm nur Geleitschutz");
    assert.equal((await b.post(`/api/partien/${id}/befehle`, { zug: 1, befehle: { orders: leise(vb.data.gemeinsam.lage, { datenlink: true }) } })).status, 200);
    const r = await a.post(`/api/partien/${id}/befehle`, { zug: 1, befehle: { orders: leise(va.data.gemeinsam.lage, { emission: "frei", datenlink: false }), schirm: true } });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.ausgewertet, true);
    va = await a.get(`/api/partien/${id}`);
    vb = await b.get(`/api/partien/${id}`);
    assert.equal(va.data.zug, 2);
    assert.equal(vb.data.gemeinsam.link, false);
    assert.ok(!vb.data.gemeinsam.lage.marks.some((m: { id: string }) => m.id.startsWith("dl-")), "ohne Datenlink keine Partner-Marken");
    assert.ok(!JSON.stringify(vb.data).includes('"threatPos":{"'), "keine wahren Einheitenorte");
    assert.equal(vb.data.gemeinsam.partner.datenlink, false);
    // Zug 2: beide senden Datenlink
    await b.post(`/api/partien/${id}/befehle`, { zug: 2, befehle: { orders: leise(vb.data.gemeinsam.lage, { datenlink: true }) } });
    await a.post(`/api/partien/${id}/befehle`, { zug: 2, befehle: { orders: leise(va.data.gemeinsam.lage, { datenlink: true }), schirm: true } });
    vb = await b.get(`/api/partien/${id}`);
    assert.equal(vb.data.gemeinsam.link, true);
    // Admin sieht die Art
    const ap = await admin.get("/api/admin/partien");
    assert.equal(ap.data.partien.find((p: { id: number }) => p.id === id)?.art, "gemeinsam");
  } finally {
    s.close();
  }
});

test("Gemeinsam: Nachrichten – Vorlagen, Filter, Kürzung, Ratenbegrenzung, Melden, Admin entfernt", async () => {
  const s = await start();
  try {
    const { a, b, admin } = await setup(s);
    const id = await gemeinsamLaufend(s, a, b);
    const v = await a.post(`/api/partien/${id}/nachrichten`, { vorlage: "stoere", peilung: 30 });
    assert.equal(v.status, 200, JSON.stringify(v.data));
    assert.equal(v.data.nachricht.text, "Störe Radar 030");
    const f = await a.post(`/api/partien/${id}/nachrichten`, { text: `Treffpunkt www.boese.de <b>fett</b> ${"x".repeat(300)}` });
    assert.equal(f.status, 200);
    assert.ok(f.data.nachricht.text.includes("[Link entfernt]"));
    assert.ok(f.data.nachricht.text.includes("<b>fett</b>"), "Text bleibt Text (Anzeige maskiert)");
    assert.ok([...f.data.nachricht.text].length <= 200);
    assert.equal((await a.post(`/api/partien/${id}/nachrichten`, { text: "   " })).status, 400);
    assert.equal((await a.post(`/api/partien/${id}/nachrichten`, { vorlage: "gibtsnicht" })).status, 400);
    const lb = await b.get(`/api/partien/${id}/nachrichten`);
    assert.equal(lb.data.nachrichten.length, 2);
    assert.equal(lb.data.nachrichten[0].eigene, false);
    assert.equal(lb.data.nachrichten[0].von, "Hai");
    const vb = await b.get(`/api/partien/${id}`);
    assert.equal(vb.data.nachrichten.length, 2, "Nachrichten in der Ansicht");
    // Melden: nur fremde
    const nid = lb.data.nachrichten[1].id;
    assert.equal((await a.post(`/api/partien/${id}/nachrichten/${nid}/melden`)).status, 400);
    assert.equal((await b.post(`/api/partien/${id}/nachrichten/${nid}/melden`)).status, 200);
    const c3 = await account(s, "dritter@example.org", "Dorsch", await invite(admin, 1));
    assert.equal((await c3.get(`/api/partien/${id}/nachrichten`)).status, 404, "Unbeteiligte lesen nichts");
    assert.equal((await c3.get("/api/admin/nachrichten")).status, 403);
    const an = await admin.get("/api/admin/nachrichten");
    const g = an.data.nachrichten.find((x: { id: number }) => x.id === nid);
    assert.equal(g.report_status, "offen");
    assert.equal(g.von, "Hai");
    assert.equal(g.melder, "Hering");
    assert.equal((await admin.post(`/api/admin/nachrichten/${nid}`, { aktion: "entfernen" })).status, 200);
    assert.equal((await b.get(`/api/partien/${id}/nachrichten`)).data.nachrichten.length, 1, "entfernte Nachricht verschwindet");
    // Ratenbegrenzung: 10 je 10 Minuten und Partie
    let last = 200;
    for (let i = 0; i < 10; i++) last = (await a.post(`/api/partien/${id}/nachrichten`, { vorlage: "still" })).status;
    assert.equal(last, 429);
    // Nur in „Gemeinsam“
    const j = await a.post("/api/partien", { gegner: "Hering", stufe: "normal", rolle: "jaeger", schauplatz: "sund" });
    await b.post(`/api/einladung/${j.data.code}/annehmen`);
    assert.equal((await b.post(`/api/partien/${j.data.id}/nachrichten`, { vorlage: "still" })).status, 409);
  } finally {
    s.close();
  }
});

test("Gemeinsam: Frist – die KI fährt den säumigen Partner, nach 3 verpassten Zügen aufgegeben", async () => {
  let now = Date.UTC(2026, 10, 30, 9, 0);
  const s = await start({}, { now: () => now });
  try {
    const { a, b } = await setup(s);
    const id = await gemeinsamLaufend(s, a, b, 12);
    const va = await a.get(`/api/partien/${id}`);
    await a.post(`/api/partien/${id}/befehle`, { zug: 1, befehle: { orders: leise(va.data.gemeinsam.lage), schirm: true } });
    now += 10.5 * H;
    tickPartien(s.ctx);
    await partienIdle();
    assert.ok(s.ctx.mailer.sent.some((m) => m.to === "b@example.org" && m.kind === "reminder" && /mit Kapitän Hai/.test(m.mail.text)), "Erinnerung an den Partner");
    now += 2 * H;
    assert.equal(tickPartien(s.ctx).ausgewertet, 1);
    const vb = await b.get(`/api/partien/${id}`);
    assert.equal(vb.data.zug, 2);
    assert.equal(vb.data.verpasst, 1);
    const auto = s.ctx.db.prepare("SELECT auto, orders FROM match_orders WHERE match_id = ? AND turn = 1 AND auto = 1").get(id) as { auto: number; orders: string } | undefined;
    assert.ok(auto && JSON.parse(auto.orders).orders, "KI-Befehl protokolliert");
    for (let i = 0; i < 2; i++) {
      now += 12.1 * H;
      tickPartien(s.ctx);
    }
    const end = await b.get(`/api/partien/${id}`);
    assert.equal(end.data.status, "beendet");
    assert.equal(end.data.ende.grund, "aufgabe");
    assert.ok(end.data.ende.gemeinsam.fahrten.geleitschutz.threats, "nach dem Ende: wahre Lage für die Nachbesprechung");
    const pl = s.ctx.db.prepare("SELECT role, result, score FROM match_players WHERE match_id = ? ORDER BY role").all(id) as { role: string; result: string; score: number }[];
    assert.deepEqual(pl.map((x) => x.result), ["niederlage", "niederlage"]);
    assert.equal(pl.find((x) => x.role === "partner")?.score, 0, "der Säumige bekommt nichts");
    const bl = await a.get("/api/partien/bestenliste?art=gemeinsam");
    assert.equal(bl.data.rolle, null);
    assert.ok(bl.data.eintraege.some((e: { name: string }) => e.name === "Hai"));
  } finally {
    s.close();
  }
});

test("Migration 6: Art in alten Partien nachgetragen, Nachrichtentabelle", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  const n = migrate(db, 6);
  assert.ok(n >= 6);
  db.exec("PRAGMA user_version = 5; DROP TABLE match_messages; DROP INDEX matches_kind;");
  db.prepare("INSERT INTO matches(kind, status, rules_version, seed, config, created_at, updated_at) VALUES('jagd','beendet',1,'s','{\"stufe\":\"normal\",\"schauplatz\":\"sund\",\"mission\":\"durchbruch\"}',1,1)").run();
  migrate(db);
  const cfg = JSON.parse((db.prepare("SELECT config FROM matches").get() as { config: string }).config);
  assert.equal(cfg.art, "jagd");
  assert.equal(cfg.stufe, "normal");
  assert.equal(Number((db.prepare("SELECT COUNT(*) n FROM match_messages").get() as { n: number }).n), 0);
});
