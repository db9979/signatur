// Konto-Ablauf: Registrierung (Admin ohne Code, sonst nur mit Einladungscode), Bestätigung, Anmelden, Passwort
// vergessen, Abmelden, Konto löschen, CSRF-Schutz, Ratenbegrenzung.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ADMIN, PW, account, invite, lastLink, start } from "./hilfe.ts";

test("Registrierung, Bestätigung, Anmelden, Abmelden", async () => {
  const s = await start();
  try {
    const c = s.client();
    // Ohne Code nur die ADMIN_EMAIL
    let r = await c.post("/api/konto/registrieren", { email: "fremd@example.org", name: "Fremder", password: PW });
    assert.equal(r.status, 400);
    assert.match(r.data.error, /Einladungscode/);
    const admin = await account(s, ADMIN, "Admiral");
    const me = await admin.get("/api/konto");
    assert.equal(me.data.user.role, "admin");

    const code = await invite(admin, 1);
    r = await c.post("/api/konto/registrieren", { email: "Lotse@Example.org", name: "Lotse", password: PW, code: code.toLowerCase() });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    // Code aufgebraucht
    r = await s.client().post("/api/konto/registrieren", { email: "zweiter@example.org", name: "Zweiter", password: PW, code });
    assert.equal(r.status, 400);
    // Vor der Bestätigung keine Anmeldung
    r = await c.post("/api/konto/anmelden", { email: "lotse@example.org", password: PW });
    assert.equal(r.status, 403);
    assert.equal(r.data.unconfirmed, true);
    await s.ctx.mailer.idle();
    const mail = s.ctx.mailer.sent.find((m) => m.to === "lotse@example.org");
    assert.ok(mail, "Bestätigungsmail fehlt");
    assert.match(mail.mail.subject, /FUNKSPRUCH/);
    const token = lastLink(s.ctx, "lotse@example.org", "/bestaetigen");
    r = await c.post("/api/konto/bestaetigen", { token });
    assert.equal(r.status, 200);
    r = await c.post("/api/konto/bestaetigen", { token });
    assert.equal(r.status, 400, "Link nur einmal");
    r = await c.post("/api/konto/anmelden", { email: "lotse@example.org", password: "falsch-falsch" });
    assert.equal(r.status, 401);
    r = await c.post("/api/konto/anmelden", { email: "lotse@example.org", password: PW });
    assert.equal(r.status, 200);
    assert.equal(r.data.user.name, "Lotse");
    const cookie = r.headers.getSetCookie()[0] as string;
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
    assert.equal((await c.get("/api/konto")).data.user.role, "spieler");
    await c.post("/api/konto/abmelden");
    assert.equal((await c.get("/api/konto")).data.user, null);
  } finally {
    s.close();
  }
});

test("Name eindeutig, gleiche Anschrift verrät nichts, Eingaben werden geprüft", async () => {
  const s = await start();
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const code = await invite(admin, 10);
    const c = s.client();
    let r = await c.post("/api/konto/registrieren", { email: "x@example.org", name: "admiral", password: PW, code });
    assert.equal(r.status, 409);
    r = await c.post("/api/konto/registrieren", { email: ADMIN, name: "Neuer", password: PW, code });
    assert.equal(r.status, 200, "keine Auskunft über vorhandene Anschriften");
    r = await c.post("/api/konto/registrieren", { email: "y@example.org", name: "<script>", password: PW, code });
    assert.equal(r.status, 400);
    r = await c.post("/api/konto/registrieren", { email: "kein-mail", name: "Gut Name", password: PW, code });
    assert.equal(r.status, 400);
    r = await c.post("/api/konto/registrieren", { email: "z@example.org", name: "Gut Name", password: "kurz", code });
    assert.equal(r.status, 400);
  } finally {
    s.close();
  }
});

test("Passwort vergessen und zurücksetzen; Konto löschen", async () => {
  const s = await start();
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const code = await invite(admin);
    const c = await account(s, "maat@example.org", "Maat", code);
    const other = s.client();
    let r = await other.post("/api/konto/passwort-vergessen", { email: "maat@example.org" });
    assert.equal(r.status, 200);
    r = await other.post("/api/konto/passwort-vergessen", { email: "niemand@example.org" });
    assert.equal(r.status, 200, "gleiche Antwort für unbekannte Anschriften");
    await s.ctx.mailer.idle();
    const t = lastLink(s.ctx, "maat@example.org", "/passwort-neu");
    r = await other.post("/api/konto/passwort-neu", { token: t, password: "Neues-Passwort-42" });
    assert.equal(r.status, 200);
    assert.equal((await c.get("/api/konto")).data.user, null, "alte Sitzungen sind abgemeldet");
    r = await other.post("/api/konto/anmelden", { email: "maat@example.org", password: "Neues-Passwort-42" });
    assert.equal(r.status, 200);
    r = await other.post("/api/konto/loeschen", { password: "falsch-falsch-1" });
    assert.equal(r.status, 403);
    r = await other.post("/api/konto/loeschen", { password: "Neues-Passwort-42" });
    assert.equal(r.status, 200);
    r = await other.post("/api/konto/anmelden", { email: "maat@example.org", password: "Neues-Passwort-42" });
    assert.equal(r.status, 401);
    // Der einzige Admin kann sich nicht löschen
    r = await admin.post("/api/konto/loeschen", { password: PW });
    assert.equal(r.status, 409);
  } finally {
    s.close();
  }
});

test("CSRF: ohne eigene Kopfzeile oder mit fremdem Origin abgewiesen", async () => {
  const s = await start();
  try {
    let r = await fetch(`${s.base}/api/konto/anmelden`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: ADMIN, password: PW }) });
    assert.equal(r.status, 403);
    r = await fetch(`${s.base}/api/konto/anmelden`, { method: "POST", headers: { "Content-Type": "application/json", "X-Signatur": "1", Origin: "https://boese.example" }, body: JSON.stringify({ email: ADMIN, password: PW }) });
    assert.equal(r.status, 403);
    r = await fetch(`${s.base}/api/konto/anmelden`, { method: "POST", headers: { "Content-Type": "text/plain", "X-Signatur": "1" }, body: "x" });
    assert.equal(r.status, 415);
    r = await fetch(`${s.base}/api/konto/anmelden`, { method: "POST", headers: { "Content-Type": "application/json", "X-Signatur": "1" }, body: "x".repeat(20000) });
    assert.equal(r.status, 413);
  } finally {
    s.close();
  }
});

test("Ratenbegrenzung beim Anmelden und beim Mailversand", async () => {
  const s = await start();
  try {
    const c = s.client();
    const codes: number[] = [];
    for (let i = 0; i < 10; i++) codes.push((await c.post("/api/konto/anmelden", { email: "ziel@example.org", password: "falsch-falsch" })).status);
    assert.deepEqual(codes.slice(0, 8), Array(8).fill(401));
    assert.equal(codes[8], 429);
    const r = await c.post("/api/konto/anmelden", { email: "ziel@example.org", password: "x" });
    assert.ok(Number(r.headers.get("retry-after")) > 0);
    const m: number[] = [];
    for (let i = 0; i < 5; i++) m.push((await c.post("/api/konto/passwort-vergessen", { email: "ziel@example.org" })).status);
    assert.equal(m[3], 429);
  } finally {
    s.close();
  }
});

test("Spieldateien, Kopfzeilen, healthz und version", async () => {
  const s = await start();
  try {
    let r = await fetch(`${s.base}/healthz`);
    assert.equal(await r.text(), "ok\n");
    r = await fetch(`${s.base}/version`);
    assert.equal(await r.text(), "9.9.9\n");
    r = await fetch(`${s.base}/assets/app-abc.js`);
    assert.equal(r.headers.get("cache-control"), "public, max-age=31536000, immutable");
    r = await fetch(`${s.base}/bestenliste`);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("cache-control"), "no-cache");
    assert.match(r.headers.get("content-security-policy") ?? "", /connect-src 'self'/);
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    r = await fetch(`${s.base}/assets/fehlt.js`);
    assert.equal(r.status, 404);
    r = await fetch(`${s.base}/../../etc/passwd`);
    assert.notEqual(await r.text(), "");
    r = await fetch(`${s.base}/api/unbekannt`);
    assert.equal(r.status, 404);
    assert.equal(r.headers.get("cache-control"), "no-store");
  } finally {
    s.close();
  }
});
