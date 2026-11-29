// Mailvorlagen (HTML + Text, keine externen Bilder, Namen escaped), Zeitgruppe, Abmelde-Link ohne Anmeldung,
// Einstellungen, Wochenrückblick, Testpush, Übernahme lokaler Ergebnisse.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ADMIN, account, dailyRun, invite, start } from "./hilfe.ts";
import { zeitgruppe } from "../src/mail/layout.ts";
import { mailBestaetigung, mailDran, mailEinladung, mailEnde, mailErinnerung, mailReset, mailTest, mailWochenrueckblick } from "../src/mail/vorlagen.ts";
import { weeklyReview } from "../src/jobs.ts";

const L = { publicUrl: "https://signatur.example", unsubscribe: "https://signatur.example/api/abmelden?u=1&a=alle&s=abc" };
const TURN = { matchId: 7, turn: 7, ship: "Korvette", theater: "Fjord", lage: "Funkstille, Kette 2 bei der Küstenwache.", due: "Mo 18:00", opponent: "Bert" };

test("Zeitgruppe im Marineformat (deutsche Zeit)", () => {
  assert.equal(zeitgruppe(new Date("2026-11-29T18:30:00Z")), "291930A NOV 26");
  assert.equal(zeitgruppe(new Date("2026-07-04T06:05:00Z")), "040805B JUL 26");
});

test("Alle Vorlagen rendern: Betreff, Knopf, Textfassung, Abmelde-Link, keine externen Bilder", () => {
  const all = [
    mailBestaetigung("Anna", "https://signatur.example/bestaetigen?t=x", L),
    mailReset("Anna", "https://signatur.example/passwort-neu?t=x", L),
    mailWochenrueckblick("Anna", { week: "KW 48 · 23.11.–29.11.", dailies: [{ date: "2026-11-28", place: 2, of: 9, score: 640, success: true }], awards: [{ name: "Schatten", text: "" }], runs: 3, weekPlace: 2, weekOf: 9 }, L),
    mailTest(L),
    mailDran("Anna", TURN, L),
    mailErinnerung("Anna", TURN, L),
    mailEnde("Anna", { matchId: 7, result: "Durchbruch", opponent: "Bert", summary: "Ziel erreicht." }, L),
    mailEinladung("Anna", { from: "Bert", mode: "Jäger gegen Gejagten", code: "K7Q2PX", days: 7 }, L),
  ];
  for (const m of all) {
    assert.ok(m.subject.length > 5);
    assert.match(m.html, /^<!DOCTYPE html>/);
    assert.ok(m.html.includes("abmelden?u=1&amp;a=alle&amp;s=abc"), "Abmelde-Link im HTML");
    assert.ok(m.text.includes(L.unsubscribe), "Abmelde-Link im Text");
    assert.ok(!/<img|<link|<script|url\(/i.test(m.html), "keine externen Bilder, Stile, Skripte");
    assert.match(m.html, /ZEITGRUPPE/);
    assert.ok(m.text.includes("ENDE DER MELDUNG"));
  }
  assert.equal(all[4]?.subject, "FUNKSPRUCH · Zug 7 · Ihr Befehl wird erwartet");
  assert.ok(all[4]?.html.includes("Zum Befehl"));
  assert.ok(all[4]?.text.includes("https://signatur.example/partie/7"));
});

test("Namen und Texte werden in Mails escaped", () => {
  const m = mailDran("<b>Anna</b>", { ...TURN, lage: '"><script>alert(1)</script>' }, L);
  assert.ok(!m.html.includes("<script>"));
  assert.ok(m.html.includes("&lt;script&gt;"));
});

test("Abmelde-Link: signiert, ohne Anmeldung, falsche Signatur abgewiesen; Einstellungen", async () => {
  const s = await start();
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const me = (await admin.get("/api/konto")).data;
    assert.equal(me.prefs.mail.weekly, true);
    const url = new URL(s.ctx.mailer.unsubscribeUrl(me.user.id, "weekly"));
    let r = await fetch(`${s.base}${url.pathname}${url.search.replace(/s=[^&]+/, "s=falsch")}`);
    assert.equal(r.status, 400);
    r = await fetch(`${s.base}${url.pathname}${url.search}`);
    assert.equal(r.status, 200);
    assert.match(await r.text(), /Abgemeldet/);
    let prefs = (await admin.get("/api/konto")).data.prefs;
    assert.equal(prefs.mail.weekly, false);
    assert.equal(prefs.mail.turn, true, "nur die eine Art abbestellt");
    // One-Click per POST (List-Unsubscribe-Post), ohne CSRF-Kopfzeile
    const all = new URL(s.ctx.mailer.unsubscribeUrl(me.user.id, "alle"));
    r = await fetch(`${s.base}${all.pathname}${all.search}`, { method: "POST", body: "List-Unsubscribe=One-Click", headers: { "Content-Type": "application/x-www-form-urlencoded" } });
    assert.equal(r.status, 200);
    prefs = (await admin.get("/api/konto")).data.prefs;
    assert.ok(Object.values(prefs.mail).every((v) => v === false));
    assert.equal(prefs.push.turn, true, "Push bleibt getrennt");
    const put = await admin.req("PUT", "/api/konto/einstellungen", { mail: { weekly: true, unbekannt: true }, push: { turn: "ja" } });
    assert.equal(put.data.prefs.mail.weekly, true);
    assert.equal(put.data.prefs.push.turn, true);
    assert.equal(put.data.prefs.mail.unbekannt, undefined);
  } finally {
    s.close();
  }
});

test("Wochenrückblick an Spieler mit Fahrten; nur einmal je Woche", async () => {
  const s = await start();
  try {
    const admin = await account(s, ADMIN, "Admiral");
    const code = await invite(admin);
    const a = await account(s, "a@example.org", "Anna", code);
    await account(s, "b@example.org", "Bert", code);
    await a.post("/api/fahrten", dailyRun().submission);
    const n = await weeklyReview(s.ctx, new Date());
    assert.equal(n, 1, "nur wer etwas eingereicht hat");
    const m = s.ctx.mailer.sent.find((x) => x.kind === "weekly");
    assert.ok(m && m.to === "a@example.org");
    assert.match(m.mail.subject, /Wochenrückblick/);
    assert.ok(m.mail.text.includes("Platz 1 von 1"));
    assert.ok(m.unsubscribeUrl.includes("a=weekly"));
    assert.equal(await weeklyReview(s.ctx, new Date()), 0, "zweiter Lauf derselben Woche schickt nichts");
  } finally {
    s.close();
  }
});

test("Push-Abo und Testpush (Versand ersetzt), lokale Ergebnisse übernehmen", async () => {
  const pushed: string[] = [];
  const s = await start({}, { pushSender: async (sub, payload) => (pushed.push(`${sub.endpoint} ${payload}`), { statusCode: 201 }) });
  try {
    const admin = await account(s, ADMIN, "Admiral");
    let r = await admin.post("/api/push/test");
    assert.equal(r.status, 409);
    assert.ok((await admin.get("/api/push/schluessel")).data.publicKey.length > 40);
    r = await admin.post("/api/push/abo", { endpoint: "https://push.example/abc", keys: { p256dh: "BKey_x-1", auth: "auth_1" } });
    assert.equal(r.data.devices, 1);
    r = await admin.post("/api/push/test");
    assert.equal(r.data.delivered, 1);
    assert.match(pushed[0] as string, /Funkprobe/);
    r = await admin.post("/api/push/abo", { endpoint: "http://unsicher.example/x", keys: { p256dh: "a", auth: "b" } });
    assert.equal(r.status, 400);

    const local = [
      { seed: "a", mission: "durchbruch", theater: "sund", shipClass: "korvette", difficulty: "normal", status: "durchbruch", turns: 8, turnsMax: 12, hits: 0, maxChain: 1, score: 700, shotsFired: 0, defenseUsed: 0 },
      { seed: "b", mission: "erfunden", theater: "sund", shipClass: "korvette", difficulty: "normal", status: "durchbruch" },
    ];
    r = await admin.post("/api/konto/uebernehmen", { results: local });
    assert.equal(r.status, 200);
    assert.equal(r.data.stats.count, 1, "ungültige Einträge verworfen");
    assert.ok(r.data.stats.awards.includes("schatten"));
    r = await admin.post("/api/konto/uebernehmen", { results: local });
    assert.equal(r.status, 409, "nur einmal");
    const list = await admin.get("/api/bestenliste?art=ewig");
    assert.equal(list.data.entries.length, 0, "übernommene Ergebnisse erscheinen nicht in der Bestenliste");
  } finally {
    s.close();
  }
});
