// 0.8.1 Betrieb: Fehlerberichte der App (ohne Konto, ohne Personenbezug, zusammengefasst, Mail bei neuem Fehlertyp
// höchstens stündlich, erledigt, Aufbewahrung) und Überwachung (Mailversand, Fristen-Lauf, Datenbank, Sicherung,
// Wächter-Protokoll; Mail an ADMIN_EMAIL gedrosselt; Anzeige im Admin „Betrieb“).
import { test } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { ADMIN, account, start } from "./hilfe.ts";
import { bereinigeText, cleanBericht, fehlerAufraeumen } from "../src/betrieb/fehler.ts";
import { pruefen, ueberwachen } from "../src/betrieb/ueberwachung.ts";
import { kvSet } from "../src/db.ts";

const bericht = (o: Record<string, unknown> = {}) => ({
  quelle: "fehler",
  message: "TypeError: x is undefined",
  stack: "TypeError: x is undefined\n    at zeichne (https://signatur.test/assets/index-AbC123xy.js:1:2345)\n    at https://signatur.test/assets/index-AbC123xy.js?seed=Kimm-777:9:10",
  version: "0.8.1",
  screen: "play",
  geraet: "handy",
  ...o,
});

test("Fehlerberichte: ohne Konto, bereinigt, zusammengefasst, Mail bei neuem Typ höchstens stündlich, erledigt", async () => {
  const s = await start();
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const c = s.client();
    await s.ctx.mailer.idle();
    s.ctx.mailer.sent.length = 0;
    let r = await c.post("/api/fehler", bericht({ message: "Fehler bei kapitaen@example.org auf https://signatur.test/partie/3?t=geheimtoken12345678" }));
    assert.equal(r.status, 200);
    assert.equal(r.data.angenommen, true);
    r = await c.post("/api/fehler", bericht({ message: "Fehler bei kapitaen@example.org auf https://signatur.test/partie/3?t=geheimtoken12345678" }));
    await c.post("/api/fehler", bericht({ message: "RangeError: zu tief", screen: "debrief" }));
    assert.equal((await c.post("/api/fehler", { quelle: "irgendwas", message: "x" })).status, 400);
    const list = await admin.get("/api/admin/fehler");
    assert.equal(list.status, 200);
    assert.equal(list.data.fehler.length, 2, "gleiche Fehler zusammengefasst");
    const f = list.data.fehler.find((x: { message: string }) => x.message.startsWith("Fehler bei"));
    assert.equal(f.count, 2);
    assert.ok(!f.message.includes("kapitaen@") && !f.message.includes("geheimtoken") && !f.message.includes("signatur.test"), f.message);
    assert.ok(!f.stack.includes("seed=") && !f.stack.includes("https://"), f.stack);
    assert.ok(f.first_at <= f.last_at);
    await s.ctx.mailer.idle();
    const mails = s.ctx.mailer.sent.filter((m) => m.to === ADMIN && m.kind === "betrieb");
    assert.equal(mails.length, 1, "zwei neue Fehlertypen in einer Stunde: eine Mail");
    assert.match(mails[0]?.mail.subject ?? "", /Neuer Fehler/);
    // erledigt; tritt er wieder auf, ist er wieder offen
    r = await admin.post(`/api/admin/fehler/${f.id}/erledigt`, { erledigt: true });
    assert.equal(r.data.offen, 1);
    assert.equal((await admin.get("/api/admin/fehler")).data.fehler.length, 1);
    assert.equal((await admin.get("/api/admin/fehler?alle=1")).data.fehler.length, 2);
    await c.post("/api/fehler", bericht({ message: "Fehler bei kapitaen@example.org auf https://signatur.test/partie/3?t=geheimtoken12345678" }));
    assert.equal((await admin.get("/api/admin/fehler")).data.offen, 2);
    // Rechte und Aufbewahrung
    assert.equal((await c.get("/api/admin/fehler")).status, 401);
    s.ctx.db.prepare("UPDATE fehler SET last_at = ? WHERE id = ?").run(Date.now() - 91 * 86400000, f.id);
    assert.equal(fehlerAufraeumen(s.ctx), 1);
    // Drosselung je Absender
    let last = 0;
    for (let i = 0; i < 25; i++) last = (await c.post("/api/fehler", bericht({ message: `E${i}` }))).status;
    assert.equal(last, 429);
  } finally {
    s.close();
  }
});

test("Fehlerberichte: Text ohne Personenbezug", () => {
  assert.equal(bereinigeText("at https://x.example/assets/a.js?v=1#h:1:2", 200), "at /assets/a.js:1:2");
  assert.equal(bereinigeText("Konto a.b@c.de", 200), "Konto [Anschrift]");
  assert.match(bereinigeText("Token abcDEF1234567890xyz", 200), /\[Kennung\]/);
  assert.equal(cleanBericht({ ...bericht(), screen: "Play Screen!", geraet: "iPhone 15", version: "<x>" })?.screen, "");
  assert.equal(cleanBericht({ ...bericht(), message: "x".repeat(1000) })?.message.length, 300);
});

test("Überwachung: Befunde, Mail an ADMIN_EMAIL gedrosselt, Wächter-Protokoll, Anzeige im Admin", async () => {
  const s = await start({ jobs: true, dbWarnMb: 1 });
  try {
    const admin = await account(s, ADMIN, "Admiral");
    await s.ctx.mailer.idle();
    s.ctx.mailer.sent.length = 0;
    const by = (k: string) => pruefen(s.ctx).find((b) => b.key === k);
    // Mailversand: fehlgeschlagene Mail in der letzten Stunde
    assert.equal(by("mail")?.stufe, "ok");
    s.ctx.db.prepare("INSERT INTO mail_log(at, user_id, to_addr, kind, subject, ok, error) VALUES(?, NULL, 'x@example.org', 'turn', 's', 0, 'Verbindung abgelehnt')").run(Date.now());
    assert.equal(by("mail")?.stufe, "fehler");
    assert.match(by("mail")?.text ?? "", /Verbindung abgelehnt/);
    // Fristen: Fehler, hängt, kein Lauf
    s.ctx.lauf.fristenOk = Date.now();
    assert.equal(by("fristen")?.stufe, "ok");
    s.ctx.lauf.fristenFehler = { at: Date.now() + 1, text: "kaputt" };
    assert.equal(by("fristen")?.text, "kaputt");
    s.ctx.lauf.fristenFehler = null;
    s.ctx.lauf.fristenStart = Date.now() - 6 * 60000;
    assert.match(by("fristen")?.text ?? "", /hängt/);
    s.ctx.lauf.fristenStart = null;
    s.ctx.lauf.fristenOk = Date.now() - 11 * 60000;
    assert.equal(by("fristen")?.stufe, "fehler");
    s.ctx.lauf.fristenOk = Date.now();
    // Sicherung älter als 36 h
    kvSet(s.ctx.db, "last_backup", String(Date.now() - 37 * 3600000));
    assert.equal(by("sicherung")?.stufe, "fehler");
    kvSet(s.ctx.db, "last_backup", String(Date.now() - 3600000));
    assert.equal(by("sicherung")?.stufe, "ok");
    // Datenbankgröße über der Schwelle (hier 1 MB, nach künstlichem Wachstum)
    assert.equal(by("datenbank")?.stufe, "ok");
    s.ctx.cfg.dbWarnMb = 0.00001 as number;
    assert.equal(by("datenbank")?.stufe, "warnung");
    s.ctx.cfg.dbWarnMb = 500;
    // Wächter: Einträge aus der Zeit, als der Server aus war
    appendFileSync(join(s.ctx.cfg.dataDir, "waechter.log"), "2026-11-29 03:10:00 AUSFALL: /healthz antwortet nicht – Container neu gestartet\n");
    assert.equal(by("waechter")?.stufe, "warnung");

    const b1 = await ueberwachen(s.ctx);
    assert.ok(b1.some((b) => b.stufe !== "ok"));
    await s.ctx.mailer.idle();
    let mails = s.ctx.mailer.sent.filter((m) => m.to === ADMIN && m.kind === "betrieb");
    assert.equal(mails.length, 1);
    assert.match(mails[0]?.mail.text ?? "", /Mailversand/);
    assert.match(mails[0]?.mail.text ?? "", /AUSFALL/);
    assert.equal(by("waechter")?.stufe, "ok", "gemeldete Wächter-Einträge gelten als gelesen");
    await ueberwachen(s.ctx);
    await s.ctx.mailer.idle();
    mails = s.ctx.mailer.sent.filter((m) => m.to === ADMIN && m.kind === "betrieb");
    assert.equal(mails.length, 1, "bestehendes Problem nicht gleich erneut gemeldet");

    const r = await admin.get("/api/admin/betrieb");
    assert.ok(Array.isArray(r.data.ueberwachung) && r.data.ueberwachung.length === 5);
    assert.ok(r.data.waechter.some((l: string) => l.includes("AUSFALL")));
    assert.equal(r.data.proxy.mode, "aus");
    assert.equal((await s.client().get("/api/admin/betrieb")).status, 401);
  } finally {
    s.close();
  }
});

test("healthz prüft die Datenbank", async () => {
  const s = await start();
  try {
    assert.equal((await fetch(`${s.base}/healthz`)).status, 200);
    s.ctx.db.close();
    assert.equal((await fetch(`${s.base}/healthz`)).status, 503);
  } finally {
    try {
      s.close();
    } catch {
      /* schon geschlossen */
    }
  }
});
