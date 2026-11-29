// Rechte und Admin-Bereich: Spieler ohne Rechte werden abgewiesen, Sperren wirkt sofort, Einladungscodes, SMTP mit
// verschlüsseltem Passwort, Testmail, Protokoll, Sicherung.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ADMIN, PW, account, invite, start } from "./hilfe.ts";
import { kvGet } from "../src/db.ts";

const ADMIN_ROUTES: [string, string][] = [
  ["GET", "/api/admin/spieler"],
  ["GET", "/api/admin/einladungen"],
  ["POST", "/api/admin/einladungen"],
  ["GET", "/api/admin/mail"],
  ["PUT", "/api/admin/mail"],
  ["POST", "/api/admin/mail/test"],
  ["GET", "/api/admin/mail/protokoll"],
  ["GET", "/api/admin/fahrten"],
  ["POST", "/api/admin/fahrten/1/entfernen"],
  ["GET", "/api/admin/betrieb"],
  ["POST", "/api/admin/betrieb/sicherung"],
  ["POST", "/api/admin/spieler/1/sperren"],
  ["DELETE", "/api/admin/spieler/1"],
];

test("Admin-Routen: 401 ohne Anmeldung, 403 für Spieler", async () => {
  const s = await start();
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const code = await invite(admin);
    const p = await account(s, "p@example.org", "Pirat", code);
    const anon = s.client();
    for (const [m, path] of ADMIN_ROUTES) {
      assert.equal((await anon.req(m, path, m === "GET" ? undefined : {})).status, 401, `${m} ${path} ohne Anmeldung`);
      assert.equal((await p.req(m, path, m === "GET" ? undefined : {})).status, 403, `${m} ${path} als Spieler`);
    }
    // Zweite Registrierung mit ADMIN_EMAIL-ähnlicher Anschrift wird kein Admin
    assert.equal((await p.get("/api/konto")).data.user.role, "spieler");
  } finally {
    s.close();
  }
});

test("Sperren, Name ändern, Reset auslösen, löschen", async () => {
  const s = await start();
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const code = await invite(admin);
    const p = await account(s, "p@example.org", "Pirat", code);
    const list = await admin.get("/api/admin/spieler?q=pir");
    assert.equal(list.data.users.length, 1);
    const id = list.data.users[0].id;
    assert.equal(list.data.users[0].invite, code);
    let r = await admin.post(`/api/admin/spieler/${id}/sperren`, { gesperrt: true });
    assert.equal(r.status, 200);
    assert.equal((await p.get("/api/konto")).data.user, null, "Sitzung sofort ungültig");
    r = await p.post("/api/konto/anmelden", { email: "p@example.org", password: PW });
    assert.equal(r.status, 403);
    await admin.post(`/api/admin/spieler/${id}/sperren`, { gesperrt: false });
    r = await admin.post(`/api/admin/spieler/${id}/name`, { name: "Admiral" });
    assert.equal(r.status, 409);
    r = await admin.post(`/api/admin/spieler/${id}/name`, { name: "Freibeuter" });
    assert.equal(r.data.name, "Freibeuter");
    r = await admin.post(`/api/admin/spieler/${id}/reset`);
    assert.equal(r.status, 200);
    await s.ctx.mailer.idle();
    assert.ok(s.ctx.mailer.sent.some((m) => m.to === "p@example.org" && m.kind === "reset"));
    r = await admin.req("DELETE", `/api/admin/spieler/${id}`);
    assert.equal(r.status, 200);
    assert.equal((await admin.get("/api/admin/spieler?q=frei")).data.users.length, 0);
  } finally {
    s.close();
  }
});

test("Einladungscodes: Ablauf und Sperre", async () => {
  let now = Date.now();
  const s = await start({}, { now: () => now });
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const r = await admin.post("/api/admin/einladungen", { anzahl: 3, tage: 1, notiz: "Stammtisch" });
    assert.match(r.data.code, /^[A-Z2-9]{6}$/);
    const c = s.client();
    await admin.post(`/api/admin/einladungen/${r.data.id}/sperren`, { gesperrt: true });
    let x = await c.post("/api/konto/registrieren", { email: "q@example.org", name: "Quartier", password: PW, code: r.data.code });
    assert.equal(x.status, 400);
    await admin.post(`/api/admin/einladungen/${r.data.id}/sperren`, { gesperrt: false });
    now += 2 * 86400000;
    x = await c.post("/api/konto/registrieren", { email: "q@example.org", name: "Quartier", password: PW, code: r.data.code });
    assert.equal(x.status, 400, "abgelaufen");
    const list = await admin.get("/api/admin/einladungen");
    assert.equal(list.data.invites[0].note, "Stammtisch");
  } finally {
    s.close();
  }
});

test("SMTP-Einstellungen: Passwort nur verschlüsselt, Testmail, Protokoll, Sicherung", async () => {
  const s = await start();
  try {
    const admin = await account(s, ADMIN, "Admiral");
    let r = await admin.req("PUT", "/api/admin/mail", { host: "smtp.example.org", port: 465, security: "tls", user: "signatur", password: "sehr-geheim-99", from: "Signatur <signatur@example.org>" });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.settings.hasPassword, true);
    assert.equal(r.data.settings.password, undefined);
    const raw = kvGet(s.ctx.db, "smtp") as string;
    assert.ok(!raw.includes("sehr-geheim-99"), "Klartext-Passwort in der Datenbank");
    assert.equal(s.ctx.mailer.settings().host, "smtp.example.org");
    r = await admin.post("/api/admin/mail/test", {});
    assert.equal(r.status, 200, JSON.stringify(r.data));
    const log = await admin.get("/api/admin/mail/protokoll");
    assert.ok(log.data.log.some((l: { kind: string; ok: number }) => l.kind === "test" && l.ok === 1));
    r = await admin.post("/api/admin/betrieb/sicherung");
    assert.equal(r.status, 200);
    assert.ok(r.data.lastBackup);
    assert.ok(existsSync(join(s.ctx.cfg.dataDir, "sicherung", r.data.backups[0].file)));
    const b = await admin.get("/api/admin/betrieb");
    assert.equal(b.data.version.length > 0, true);
    assert.ok(b.data.dbSize > 0);
    assert.ok(readFileSync(join(s.ctx.cfg.dataDir, "vapid.json"), "utf8").includes("publicKey"));
  } finally {
    s.close();
  }
});

test("Ohne APP_SECRET wird keine Mail verschickt; im Protokoll nur der Link zum Passwort-Setzen (N5)", async () => {
  const logs: string[] = [];
  const s = await start({ appSecret: null });
  try {
    s.ctx.log = (m) => void logs.push(m);
    const c = s.client();
    const r = await c.post("/api/konto/registrieren", { email: ADMIN, name: "Admiral", password: PW });
    assert.equal(r.status, 200);
    assert.match(r.data.message, /nicht eingerichtet/);
    await s.ctx.mailer.idle();
    assert.equal(s.ctx.mailer.sent.length, 0);
    assert.ok(!logs.some((l) => l.includes("/bestaetigen?t=")), "nie der Bestätigungslink");
    const line = logs.find((l) => l.includes("/passwort-neu?t="));
    assert.ok(line, "Link zum Passwort-Setzen fehlt");
    const t = /passwort-neu\?t=([A-Za-z0-9_-]+)/.exec(line)?.[1] as string;
    // Wer den Link hat, setzt sein eigenes Passwort; das Konto ist danach freigeschaltet
    assert.equal((await c.post("/api/konto/passwort-neu", { token: t, password: "Eigenes-Passwort-42" })).status, 200);
    assert.equal((await c.post("/api/konto/anmelden", { email: ADMIN, password: PW })).status, 401);
    const l = await c.post("/api/konto/anmelden", { email: ADMIN, password: "Eigenes-Passwort-42" });
    assert.equal(l.status, 200);
    assert.equal(l.data.user.role, "admin");
  } finally {
    s.close();
  }
});
