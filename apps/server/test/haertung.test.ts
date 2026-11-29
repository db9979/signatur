// 0.8.1 Härtung (je Befund ein Test): Proxy-Adresse und Ratenbegrenzung (M1), Registrierung (N3), Fehlversuche (N4),
// Namen (N7), APP_SECRET und GCM (N9), Passwort-Hash (N10), Sitzungen und Cookies, Inhaltsrichtlinie, tiefes JSON,
// Entsperren, Einladungscodes, Reset-Token.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { IncomingMessage } from "node:http";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ADMIN, PW, account, invite, lastLink, start } from "./hilfe.ts";
import { clientIp, parseTrustProxy, rateKey } from "../src/netz.ts";
import { checkSecret, loadConfig } from "../src/config.ts";
import { FailCounter, RateLimiter, decryptSecret, encryptSecret, hashPassword, inviteCode, needsRehash, setScryptCost } from "../src/security.ts";
import { nameReserviert, normName } from "../src/auth.ts";
import { jsonDepth } from "../src/http.ts";

const raw = (remote: string, xff?: string) => ({ socket: { remoteAddress: remote }, headers: xff ? { "x-forwarded-for": xff } : {} }) as unknown as IncomingMessage;

test("M1: X-Forwarded-For nur vom eingetragenen Proxy; Altwert 1 mit Warnung; IPv6 als /64", () => {
  const t = parseTrustProxy("192.168.178.218, 172.16.0.0/12");
  assert.equal(t.mode, "liste");
  assert.equal(clientIp(raw("192.168.178.218", "203.0.113.7"), t), "203.0.113.7");
  assert.equal(clientIp(raw("::ffff:192.168.178.218", "203.0.113.7"), t), "203.0.113.7", "IPv4 in IPv6");
  assert.equal(clientIp(raw("172.18.0.1", "198.51.100.1, 203.0.113.8"), t), "203.0.113.8", "Docker-Brücke als Proxy eingetragen");
  let ignored = "";
  assert.equal(clientIp(raw("203.0.113.99", "1.2.3.4"), t, (r) => (ignored = r)), "203.0.113.99", "fremde Gegenstelle: Kopf ignoriert");
  assert.equal(ignored, "203.0.113.99");
  assert.equal(clientIp(raw("192.168.178.218", "1.2.3.4, 192.168.178.218"), t), "1.2.3.4", "Proxy-Einträge von rechts übersprungen");
  assert.equal(clientIp(raw("192.168.178.218", "kein-ip"), t), "192.168.178.218");
  assert.equal(parseTrustProxy("").mode, "aus");
  assert.equal(clientIp(raw("10.0.0.5", "1.2.3.4"), parseTrustProxy(undefined)), "10.0.0.5");
  const alt = loadConfig({ TRUST_PROXY: "1" });
  assert.equal(alt.trustProxy.mode, "alle");
  assert.ok(alt.warnings.some((w) => w.includes("TRUST_PROXY=1")));
  assert.equal(clientIp(raw("10.0.0.5", "1.2.3.4"), alt.trustProxy), "1.2.3.4", "Altwert funktioniert weiter");
  assert.ok(loadConfig({ TRUST_PROXY: "300.1.1.1" }).warnings.some((w) => w.includes("ungültig")));
  assert.equal(rateKey("2001:db8:1:2:aaaa:bbbb:cccc:dddd"), "2001:db8:1:2::/64");
  assert.equal(rateKey("2001:db8:1:2::5"), "2001:db8:1:2::/64");
  assert.equal(rateKey("2001:db8::1"), "2001:db8:0:0::/64");
  assert.equal(rateKey("::ffff:10.1.2.3"), "10.1.2.3");
});

test("M1: Ratenbegrenzer mit Obergrenze im Speicher (älteste fallen weg)", () => {
  const l = new RateLimiter(() => 1000, 100);
  for (let i = 0; i < 1000; i++) l.take(`k${i}`, 5, 60000);
  assert.ok(l.size <= 100, `Größe ${l.size}`);
  assert.ok(l.take("k999", 1, 60000) > 0, "jüngster Eintrag noch da");
  assert.equal(l.take("k0", 1, 60000), 0, "ältester verworfen");
});

test("M1: über HTTP – vertrauter Proxy trennt Absender, fremder nicht", async () => {
  for (const [proxy, expect429] of [["127.0.0.1", false], ["10.9.9.9", true]] as const) {
    const s = await start({ trustProxy: parseTrustProxy(proxy) });
    try {
      const c = s.client();
      let last = 0;
      for (let i = 0; i < 6; i++) last = (await c.req("POST", "/api/konto/bestaetigung-erneut", { email: `x${i}@example.org` }, { "X-Forwarded-For": `203.0.113.${i + 1}` })).status;
      assert.equal(last === 429, expect429, `Proxy ${proxy}`);
    } finally {
      s.close();
    }
  }
});

test("N3: Registrierung mit bekannter Anschrift antwortet gleich (inkl. Hash-Aufwand)", async () => {
  const s = await start();
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const code = await invite(admin, 5);
    const t0 = performance.now();
    const neu = await s.client().post("/api/konto/registrieren", { email: "neu@example.org", name: "Neuling", password: PW, code });
    const t1 = performance.now();
    const alt = await s.client().post("/api/konto/registrieren", { email: ADMIN, name: "Zweitname", password: PW, code });
    const t2 = performance.now();
    assert.equal(neu.status, 200);
    assert.equal(alt.status, 200);
    assert.equal(alt.data.message, neu.data.message);
    assert.ok(t2 - t1 > (t1 - t0) * 0.3, `bekannte Anschrift nicht auffällig schneller (${Math.round(t2 - t1)} vs. ${Math.round(t1 - t0)} ms)`);
  } finally {
    s.close();
  }
});

test("N4: Fehlversuche je Anschrift und Absender; steigende Verzögerung; anderer Absender bleibt frei", async () => {
  const f = new FailCounter(() => 0);
  assert.equal(f.delay("k"), 0);
  for (let i = 0; i < 3; i++) f.fail("k", 60000);
  assert.equal(f.delay("k"), 500);
  f.fail("k", 60000);
  assert.equal(f.delay("k"), 1000);
  for (let i = 0; i < 10; i++) f.fail("k", 60000);
  assert.equal(f.delay("k"), 8000, "höchstens 8 s");
  const s = await start({ trustProxy: parseTrustProxy("127.0.0.1") });
  try {
    await account(s, ADMIN, "Admiral");
    const c = s.client();
    s.ctx.fails.delay = () => 0; // Verzögerung hier nicht abwarten
    for (let i = 0; i < 8; i++) await c.req("POST", "/api/konto/anmelden", { email: ADMIN, password: "falsch-falsch" }, { "X-Forwarded-For": "203.0.113.50" });
    assert.equal((await c.req("POST", "/api/konto/anmelden", { email: ADMIN, password: PW }, { "X-Forwarded-For": "203.0.113.50" })).status, 429, "Angreifer gesperrt");
    assert.equal((await c.req("POST", "/api/konto/anmelden", { email: ADMIN, password: PW }, { "X-Forwarded-For": "198.51.100.2" })).status, 200, "Inhaber von anderswo nicht ausgesperrt");
  } finally {
    s.close();
  }
});

test("N7: keine gemischten Schriften, vorbehaltene Namen", async () => {
  assert.throws(() => normName("Аdmiral"), /eine Schrift/, "kyrillisches А in lateinischem Namen");
  assert.throws(() => normName("Kapitänοs"), /eine Schrift/, "griechisches ο");
  assert.equal(normName("Капитан"), "Капитан", "rein kyrillisch erlaubt");
  assert.equal(normName("Lotse 7"), "Lotse 7");
  assert.ok(nameReserviert("Admin"));
  assert.ok(nameReserviert("ADM1N"));
  assert.ok(nameReserviert("Signatur-Team"));
  assert.ok(!nameReserviert("Kapitän Nemo"));
  const s = await start();
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const code = await invite(admin);
    const r = await s.client().post("/api/konto/registrieren", { email: "x@example.org", name: "Administrator", password: PW, code });
    assert.equal(r.status, 400);
    assert.match(r.data.error, /vorbehalten/);
  } finally {
    s.close();
  }
});

test("N9: APP_SECRET mindestens 32 Zeichen, kein Platzhalter; GCM nur mit voller Prüfsumme", () => {
  const w: string[] = [];
  assert.equal(checkSecret("kurz", w), null);
  assert.equal(checkSecret("bitte-ersetzen-durch-langen-zufallswert", w), null);
  assert.equal(checkSecret("x".repeat(40), w), null);
  assert.equal(w.length, 3);
  const good = "q8V2nZr4LwT9yB1mK6sD3fH7jP0cX5aE";
  assert.equal(checkSecret(good, w), good);
  assert.equal(loadConfig({ APP_SECRET: "nur-zwanzig-zeichen!" }).appSecret, null);
  const box = encryptSecret(good, "smtp-passwort");
  assert.equal(decryptSecret(good, box), "smtp-passwort");
  const [v, iv, tag, enc] = box.split(".");
  const kurz = `${v}.${iv}.${Buffer.from(tag as string, "base64url").subarray(0, 4).toString("base64url")}.${enc}`;
  assert.equal(decryptSecret(good, kurz), null, "gekürzte Prüfsumme abgewiesen");
});

test("N10: Hash mit N=2^17, alte Hashes werden beim Anmelden erneuert", async () => {
  setScryptCost(131072);
  const h = await hashPassword("ein-langes-passwort");
  setScryptCost(16384);
  assert.match(h, /^scrypt\$131072\$8\$1\$/);
  setScryptCost(131072);
  assert.ok(needsRehash("scrypt$16384$8$1$a$b"));
  assert.ok(!needsRehash(h));
  setScryptCost(16384);
  const s = await start();
  try {
    await account(s, ADMIN, "Admiral"); // Hash mit 2^14 (Testkosten)
    setScryptCost(32768);
    const c = s.client();
    assert.equal((await c.post("/api/konto/anmelden", { email: ADMIN, password: PW })).status, 200);
    const stored = (s.ctx.db.prepare("SELECT pw_hash FROM users WHERE email = ?").get(ADMIN) as { pw_hash: string }).pw_hash;
    assert.match(stored, /^scrypt\$32768\$/, "beim Anmelden neu gehasht");
    assert.equal((await s.client().post("/api/konto/anmelden", { email: ADMIN, password: PW })).status, 200);
  } finally {
    setScryptCost(16384);
    s.close();
  }
});

test("Hinweise: Reset-Token nach Passwortwechsel weg, Sitzung höchstens 60 Tage, __Host-Cookie mit Umstellung", async () => {
  let shift = 0;
  const s = await start({ cookieSecure: true }, { now: () => Date.now() + shift });
  try {
    const c = await account(s, ADMIN, "Admiral");
    assert.ok(c.cookies.has("__Host-sg_sitzung"), "neuer Cookie-Name hinter HTTPS");
    await s.client().post("/api/konto/passwort-vergessen", { email: ADMIN });
    await s.ctx.mailer.idle();
    const t = lastLink(s.ctx, ADMIN, "/passwort-neu");
    assert.equal((await c.post("/api/konto/passwort-aendern", { old: PW, password: "Neues-Passwort-77" })).status, 200);
    assert.equal((await s.client().post("/api/konto/passwort-neu", { token: t, password: "Fremdes-Passwort-1" })).status, 400, "alter Reset-Link ungültig");
    // Altes Cookie (vor 0.8.1) gilt weiter und wird umgestellt
    const token = c.cookies.get("__Host-sg_sitzung") as string;
    const old = s.client();
    old.cookies.set("sg_sitzung", token);
    const r = await old.get("/api/konto");
    assert.equal(r.data.user?.email, ADMIN);
    assert.ok(old.cookies.has("__Host-sg_sitzung") && !old.cookies.has("sg_sitzung"));
    assert.ok(r.headers.getSetCookie().some((x) => x.startsWith("__Host-sg_sitzung=") && x.includes("Secure") && x.includes("Path=/") && !/Domain/i.test(x)));
    // Gleitende Verlängerung endet nach 60 Tagen ab der Anmeldung
    for (const d of [20, 40, 59]) {
      shift = d * 86400000;
      assert.ok((await c.get("/api/konto")).data.user, `Tag ${d}`);
    }
    shift = 61 * 86400000;
    assert.equal((await c.get("/api/konto")).data.user, null, "nach 60 Tagen neu anmelden");
  } finally {
    s.close();
  }
});

test("Hinweise: CSP mit Hash statt 'unsafe-inline', tiefes JSON → 400, Entsperren bestätigt nicht, Codes gleichverteilt", async () => {
  const inline = "document.documentElement.dataset.x='1';";
  const s = await start();
  try {
    let csp = (await fetch(s.base + "/")).headers.get("content-security-policy") ?? "";
    assert.match(csp, /script-src 'self'(;| )/);
    assert.ok(!/script-src[^;]*unsafe-inline/.test(csp), "kein unsafe-inline für Skripte");
    const { createHash } = await import("node:crypto");
    const { mkdtempSync, mkdirSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const dist = mkdtempSync(join(tmpdir(), "signatur-csp-"));
    mkdirSync(join(dist, "assets"));
    writeFileSync(join(dist, "index.html"), `<!doctype html><script>${inline}</script><script type="module" src="/assets/app-abc.js"></script>`);
    const s2 = await start({ staticDir: dist });
    csp = (await fetch(s2.base + "/")).headers.get("content-security-policy") ?? "";
    s2.close();
    assert.ok(csp.includes(`'sha256-${createHash("sha256").update(inline).digest("base64")}'`), "Hash des eingebetteten Skripts");

    assert.equal(jsonDepth('{"a":[1,{"b":"[[[["}]}'), 3);
    const tief = "[".repeat(5000) + "]".repeat(5000);
    const r = await fetch(s.base + "/api/spieldaten", { method: "POST", headers: { "X-Signatur": "1", "Content-Type": "application/json" }, body: tief });
    assert.equal(r.status, 400);

    const admin = await account(s, ADMIN, "Admiral");
    const code = await invite(admin);
    await s.client().post("/api/konto/registrieren", { email: "neu@example.org", name: "Neuling", password: PW, code });
    const id = (s.ctx.db.prepare("SELECT id FROM users WHERE email = 'neu@example.org'").get() as { id: number }).id;
    await admin.post(`/api/admin/spieler/${id}/sperren`, { gesperrt: true });
    const ent = await admin.post(`/api/admin/spieler/${id}/sperren`, { gesperrt: false });
    assert.equal(ent.data.status, "unbestaetigt", "Entsperren schaltet unbestätigte Konten nicht frei");

    const counts = new Map<string, number>();
    for (let i = 0; i < 3100; i++) for (const ch of inviteCode()) counts.set(ch, (counts.get(ch) ?? 0) + 1);
    const vals = [...counts.values()];
    assert.equal(counts.size, 31);
    assert.ok(Math.max(...vals) / Math.min(...vals) < 1.35, "keine Bevorzugung einzelner Zeichen");
  } finally {
    s.close();
  }
});
