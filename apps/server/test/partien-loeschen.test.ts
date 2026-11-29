// 0.8.1 (M5): Konto löschen mitten in einer Partie beendet sie sauber (Gegner gewinnt bzw. ohne Wertung, mit
// Benachrichtigung); Fristen laufen je Partie für sich, ein Fehler hält die anderen nicht auf; verpasste Schritte
// zählen je Schritt nur einmal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ADMIN, PW, account, invite, start, type Client, type TestServer } from "./hilfe.ts";
import { tickPartien } from "../src/partien/ablauf.ts";
import { partienIdle } from "../src/partien/benachrichtigung.ts";

async function setup(s: TestServer) {
  const admin = await account(s, ADMIN, "Admiral");
  const code = await invite(admin, 10);
  const a = await account(s, "a@example.org", "Hai", code);
  const b = await account(s, "b@example.org", "Hering", code);
  return { admin, a, b };
}

async function partie(a: Client, b: Client, body: Record<string, unknown> = {}): Promise<number> {
  const n = await a.post("/api/partien", { gegner: "Hering", stufe: "normal", frist: 24, rolle: "jaeger", schauplatz: "sund", ...body });
  assert.equal(n.status, 200, JSON.stringify(n.data));
  assert.equal((await b.post(`/api/einladung/${n.data.code}/annehmen`)).status, 200);
  return n.data.id as number;
}

const row = (s: TestServer, id: number) => s.ctx.db.prepare("SELECT status, end_reason, winner_role FROM matches WHERE id = ?").get(id) as { status: string; end_reason: string; winner_role: string | null };

test("Konto löschen in laufender Partie: Gegner gewinnt, wird benachrichtigt; offene Einladungen geschlossen", async () => {
  const s = await start();
  try {
    const { a, b } = await setup(s);
    const id = await partie(a, b);
    const offen = await b.post("/api/partien", { gegner: "Hai", stufe: "normal", frist: 24, rolle: "jaeger", schauplatz: "sund" });
    assert.equal(offen.status, 200);
    await partienIdle();
    await s.ctx.mailer.idle();
    s.ctx.mailer.sent.length = 0;
    const r = await b.post("/api/konto/loeschen", { password: PW });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(row(s, id).status, "beendet");
    assert.equal(row(s, id).winner_role, "jaeger", "Hai (Jäger) gewinnt durch Aufgabe des Gelöschten");
    const res = s.ctx.db.prepare("SELECT result FROM match_players WHERE match_id = ?").all(id) as { result: string }[];
    assert.deepEqual(res.map((x) => x.result), ["sieg"]);
    assert.equal(row(s, offen.data.id).status, "zurueckgezogen");
    await partienIdle();
    await s.ctx.mailer.idle();
    assert.ok(s.ctx.mailer.sent.some((m) => m.to === "a@example.org" && m.kind === "end"), "Benachrichtigung an den Gegner");
    assert.ok(!s.ctx.mailer.sent.some((m) => m.to === "b@example.org"), "keine Mail an das gelöschte Konto");
    // Hai sieht die Partie weiterhin, Liste und Fristen laufen ohne Fehler
    assert.equal((await a.get(`/api/partien/${id}`)).status, 200);
    assert.equal((await a.get("/api/partien")).status, 200);
    assert.equal(tickPartien(s.ctx).fehler, 0);
  } finally {
    s.close();
  }
});

test("Admin löscht Partner in „Gemeinsam“: Partie endet ohne Wertung", async () => {
  const s = await start();
  try {
    const { admin, a, b } = await setup(s);
    const id = await partie(a, b, { art: "gemeinsam", rolle: "geleitschutz", mission: "geleit" });
    const bid = (await b.get("/api/konto")).data.user.id as number;
    const r = await admin.req("DELETE", `/api/admin/spieler/${bid}`);
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(row(s, id).status, "beendet");
    const res = s.ctx.db.prepare("SELECT result, score FROM match_players WHERE match_id = ?").all(id) as { result: string; score: number | null }[];
    assert.deepEqual(res.map((x) => ({ ...x })), [{ result: "ohne", score: null }]);
  } finally {
    s.close();
  }
});

test("Fristen: Fehler in einer Partie hält die anderen nicht auf; verpasst zählt je Schritt einmal", async () => {
  const s = await start();
  const logs: string[] = [];
  s.ctx.log = (m) => void logs.push(m);
  try {
    const { a, b } = await setup(s);
    const kaputt = await partie(a, b);
    const gut = await partie(a, b);
    const past = s.ctx.now() - 1000;
    // kaputter Stand: Phase lesbar, die automatische Aufstellung scheitert
    s.ctx.db.prepare("UPDATE matches SET state = ?, turn_due = ? WHERE id = ?").run(JSON.stringify({ phase: "aufstellung" }), past - 1000, kaputt);
    s.ctx.db.prepare("UPDATE matches SET turn_due = ? WHERE id = ?").run(past, gut);
    const r1 = tickPartien(s.ctx);
    assert.equal(r1.fehler, 1);
    assert.equal(r1.ausgewertet, 1, "die gute Partie läuft trotzdem weiter");
    assert.ok(logs.some((l) => l.includes(`Partie ${kaputt}`)));
    const r2 = tickPartien(s.ctx);
    assert.equal(r2.fehler, 1);
    const missed = s.ctx.db.prepare("SELECT missed FROM match_players WHERE match_id = ? AND role = 'jaeger'").get(kaputt) as { missed: number };
    assert.equal(missed.missed, 1, "zwei Läufe im selben Schritt: nur einmal verpasst");
    assert.equal(row(s, kaputt).status, "laufend", "keine Aufgabe nach wiederholten Fehlläufen");
  } finally {
    s.close();
  }
});
