// Durchlauf gegen den Server (0.5.0): Admin registriert sich (ADMIN_EMAIL, ohne Code), bestätigt per Link aus der
// Mail, legt einen Einladungscode an, verschickt eine Testmail, löst eine Sicherung aus; ein Spieler registriert sich
// mit dem Code, bestätigt, meldet sich an, reicht eine Tagesfahrt ein, sieht die Bestenliste und die Fahrt als
// Wiederholung (eigene Sicht und Gegnersicht). Ab 0.6.0 zusätzlich (e2e/abgleich.mjs): Spielstand-Abgleich zwischen
// zwei Browser-Kontexten, Spieldaten-Hinweis und -Schalter, Admin-Seite „Statistik“. Ab 0.7.0 (e2e/partie.mjs): komplette
// Partie „Jäger gegen Gejagten“ zwischen zwei Browser-Kontexten mit Fristablauf über die Test-Hilfe (TEST_HILFEN=1),
// Mails „Du bist dran“, Nachbesprechung und Revanche. Ab 0.8.0 (e2e/partie-080.mjs): je eine komplette Partie „U-Boot
// gegen U-Jäger“ und „Gemeinsam gegen die KI“ (Datenlink, Fla-Schirm, Funk, Melden, Admin). Bilder auf Handy (375×812)
// und Desktop (1440×900).
//
// Aufruf:
//   lokal (startet den Server selbst, nach npm run build):  node apps/signatur/e2e/server.mjs [Bildordner]
//   gegen den Container (mit TEST_HILFEN=1):  E2E_BASE=http://localhost:18081 E2E_DATA=/pfad/zu/data E2E_ADMIN=admin@example.org node apps/signatur/e2e/server.mjs [Bildordner]
// Mails liest der Test im Testbetrieb (MAIL_MODE=datei) aus <data>/mails.
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import { einfuehrungenStumm, fail, shot, watch } from "./hilfen.mjs";
import { abgleichDurchlauf } from "./abgleich.mjs";
import { partieDurchlauf } from "./partie.mjs";
import { gemeinsamDurchlauf, ujagdDurchlauf } from "./partie-080.mjs";
import { RULES, applyEquipment, berlinDate, dailyConfig, defaultOrders, newGame, planPath, reachable, resolveTurn, validateOrders } from "../../../packages/signatur-core/src/index.ts";

const out = process.argv[2] ?? new URL("../../../.screens/server-060/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const ADMIN = process.env.E2E_ADMIN ?? "admin@example.org";
const PW = "Leuchtfeuer-2026!";
let base = process.env.E2E_BASE;
let data = process.env.E2E_DATA;
let server = null;

if (!base) {
  data = mkdtempSync(join(tmpdir(), "signatur-e2e-"));
  const port = 18082;
  base = `http://localhost:${port}`;
  server = spawn("node", ["--disable-warning=ExperimentalWarning", new URL("../../server/src/main.ts", import.meta.url).pathname], {
    env: { ...process.env, PORT: String(port), DATA_DIR: data, MAIL_MODE: "datei", APP_SECRET: "e2e-leuchtturm-7f3a9c2b1d8e4f60a5c3", ADMIN_EMAIL: ADMIN, PUBLIC_URL: base, JOBS: "0", TEST_HILFEN: "1", STATIC_DIR: new URL("../dist", import.meta.url).pathname },
    stdio: "inherit",
  });
}
for (let i = 0; i < 50; i++) {
  try {
    if ((await fetch(`${base}/healthz`)).ok) break;
  } catch {
    /* startet noch */
  }
  await new Promise((r) => setTimeout(r, 200));
}

/** Link aus der neuesten Mail an `to` mit `path` (Testbetrieb: Mails als Datei). */
async function mailLink(to, path) {
  const dir = join(data, "mails");
  for (let i = 0; i < 30; i++) {
    let files = [];
    try {
      files = readdirSync(dir).filter((f) => f.endsWith(".txt") && f.includes(to.replace(/[^a-z0-9@._-]/gi, "_"))).sort();
    } catch {
      /* noch keine Mail */
    }
    for (const f of files.reverse()) {
      const m = new RegExp(`(https?://[^\\s]+${path}\\?t=[A-Za-z0-9_-]+)`).exec(readFileSync(join(dir, f), "utf8"));
      if (m) return m[1].replace(/^https?:\/\/[^/]+/, base);
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  fail(`keine Mail mit ${path} an ${to}`);
  return base;
}

/** Fertige Tagesfahrt im Kern spielen (Richtung Ziel, sonst liegen bleiben). */
function finishedDaily() {
  const c = dailyConfig(berlinDate(), RULES);
  let g = applyEquipment(newGame({ seed: c.seed, difficulty: c.difficulty, shipClass: c.shipClass, mission: c.mission, theater: c.theater, daily: c.date }, RULES), [], RULES);
  while (g.status === "laufend") {
    let o = { ...defaultOrders(), speed: "schleich", emission: "still" };
    for (const speed of ["marsch", "schleich"]) {
      const t = reachable(g, speed, RULES).sort((a, b) => a.r - b.r)[0];
      const cand = { ...defaultOrders(), emission: "still", speed, path: t ? (planPath(g, t, speed, RULES) ?? []) : [] };
      if (t && !validateOrders(g, cand, RULES)) {
        o = cand;
        break;
      }
    }
    g = resolveTurn(g, o, RULES);
  }
  return g;
}

async function register(page, email, name, code) {
  await page.goto(base);
  await page.getByTestId("konto-oeffnen").click();
  await page.getByRole("radio", { name: "Registrieren" }).click();
  await page.getByTestId("feld-email").fill(email);
  await page.getByTestId("feld-name").fill(name);
  await page.getByTestId("feld-passwort").fill(PW);
  if (code) await page.getByTestId("feld-code").fill(code);
  await page.getByTestId("konto-absenden").click();
  await page.getByTestId("konto-meldung-ok").waitFor();
  await page.goto(await mailLink(email, "/bestaetigen"));
  await page.getByTestId("link-meldung-ok").waitFor();
  await page.getByTestId("link-weiter").click();
  await page.getByTestId("feld-email").fill(email);
  await page.getByTestId("feld-passwort").fill(PW);
  await page.getByTestId("konto-absenden").click();
  await page.getByTestId("kapitaen-name").waitFor();
  if ((await page.getByTestId("kapitaen-name").textContent()) !== name) fail("falscher Kapitänsname nach dem Anmelden");
}

const browser = await chromium.launch();
einfuehrungenStumm(browser); // kurze Einführungen prüft e2e/kurz.mjs
const ctxOpts = (vp) => ({ viewport: vp, deviceScaleFactor: 2, isMobile: vp.width < 600, hasTouch: vp.width < 600 });
const MOBILE = { width: 375, height: 812 };
const DESKTOP = { width: 1440, height: 900 };
const suffix = Date.now().toString(36).slice(-4);

// ——— Admin (Desktop) ———
const adminCtx = await browser.newContext(ctxOpts(DESKTOP));
const admin = await adminCtx.newPage();
const adminErr = watch(admin);
await admin.addInitScript(() => localStorage.setItem("signatur.einstellungen.v1", JSON.stringify({ introSeen: true })));
await admin.goto(base);
await shot(admin, out, "desktop-1-start", "Start (Desktop)");
await admin.getByTestId("konto-oeffnen").click();
await admin.getByRole("radio", { name: "Registrieren" }).click();
await shot(admin, out, "desktop-2-registrieren", "Registrieren (Desktop)");
await register(admin, ADMIN, `Admiral${suffix}`.slice(0, 20), null).catch(async () => {
  // Läuft der Container schon länger, gibt es den Admin bereits: dann nur anmelden
  await admin.goto(base);
  await admin.getByTestId("konto-oeffnen").click();
  await admin.getByTestId("feld-email").fill(ADMIN);
  await admin.getByTestId("feld-passwort").fill(PW);
  await admin.getByTestId("konto-absenden").click();
  await admin.getByTestId("kapitaen-name").waitFor();
});
await admin.getByTestId("admin-oeffnen").click();
await admin.getByTestId("admin").waitFor();
await admin.getByRole("radio", { name: "Codes" }).click();
await admin.getByTestId("code-anlegen").click();
await admin.getByTestId("code-ok").waitFor();
const code = (await admin.getByTestId("code-ok").textContent()).match(/[A-Z2-9]{6}/)?.[0];
if (!code) fail("kein Einladungscode angelegt");
await shot(admin, out, "desktop-3-admin-codes", "Admin Codes");
await admin.getByRole("radio", { name: "E-Mail" }).click();
await admin.getByTestId("testmail").click();
await admin.getByTestId("testmail-ok").waitFor();
await shot(admin, out, "desktop-4-admin-mail", "Admin E-Mail");
await admin.getByRole("radio", { name: "Betrieb" }).click();
await admin.getByTestId("sicherung-jetzt").click();
await admin.getByTestId("sicherung-ok").waitFor();
await shot(admin, out, "desktop-5-admin-betrieb", "Admin Betrieb");

// ——— Spieler (Handy) ———
const ctx = await browser.newContext(ctxOpts(MOBILE));
const page = await ctx.newPage();
const errors = watch(page);
const game = finishedDaily();
await page.addInitScript(
  ([g]) => {
    if (!sessionStorage.getItem("e2e-geladen")) {
      sessionStorage.setItem("e2e-geladen", "1");
      localStorage.setItem("signatur.einstellungen.v1", JSON.stringify({ introSeen: true }));
      localStorage.setItem("signatur.stand.v1", g);
    }
  },
  [JSON.stringify(game)],
);
await page.goto(base);
await shot(page, out, "mobil-1-start", "Start (Handy)");
await page.getByTestId("konto-oeffnen").click();
await page.getByRole("radio", { name: "Registrieren" }).click();
await page.getByTestId("feld-email").fill(`maat${suffix}@example.org`);
await page.getByTestId("feld-name").fill(`Maat ${suffix}`);
await page.getByTestId("feld-passwort").fill(PW);
await page.getByTestId("feld-code").fill(code ?? "");
await shot(page, out, "mobil-2-registrieren", "Registrieren (Handy)");
await register(page, `maat${suffix}@example.org`, `Maat ${suffix}`, code);
await shot(page, out, "mobil-3-konto", "Konto (Handy)");
if ((await page.getByTestId("admin-oeffnen").count()) !== 0) fail("Admin-Knopf für einen Spieler sichtbar");

// Tagesfahrt einreichen (fertige Fahrt aus dem Kern, Nachbesprechung im Spiel). Ab 0.8.1 zählt sie für die Tagesliste
// nur mit dem Start-Token, das das Spiel beim Auslaufen angemeldet holt – hier nachgestellt, weil die Fahrt fertig geladen wird.
await page.evaluate(async (day) => {
  const r = await fetch("/api/fahrten/start", { method: "POST", headers: { "X-Signatur": "1", "Content-Type": "application/json" }, body: JSON.stringify({ art: "tages" }) });
  const j = await r.json();
  localStorage.setItem("signatur.starttoken.v1", JSON.stringify({ [day]: j.token }));
}, game.daily);
await page.getByTestId("zurueck").click(); // „◀ Start“ oben links im Konto
await page.getByTestId("fortsetzen").click();
await page.getByTestId("nachbesprechung").waitFor();
await page.getByTestId("einreichen").click();
await page.getByTestId("eingereicht").waitFor();
if (!(await page.getByTestId("eingereicht").textContent()).includes("Punkte")) fail("Einreichen ohne Punkte");
if (!/Tagesliste: Platz|Zählt für die Tagesliste/.test(await page.getByTestId("eingereicht").textContent())) fail("Tagesfahrt mit Start-Token zählt nicht für die Tagesliste");
await page.getByTestId("eingereicht").scrollIntoViewIfNeeded();
await page.screenshot({ path: `${out}/mobil-4-eingereicht.png` });
await page.getByTestId("zur-bestenliste").click();
await page.getByTestId("bestenliste-eintraege").waitFor();
if ((await page.locator('[data-testid="eintrag"][data-eigen="1"]').count()) < 1) fail("Bestenliste: eigener Eintrag nach dem Einreichen nicht markiert");
if ((await page.locator('[data-testid="eintrag"][data-neu="1"]').count()) !== 1) fail("Bestenliste: eingereichte Fahrt nicht hervorgehoben");
await shot(page, out, "mobil-5-bestenliste", "Bestenliste (Handy)");
await page.getByTestId("ansehen").first().click();
await page.getByTestId("eigene-sicht").waitFor();
await page.getByTestId("eigen-vor").click();
await shot(page, out, "mobil-6-fahrt-eigene-sicht", "Fahrt ansehen, eigene Sicht");
await page.getByRole("radio", { name: "Gegnersicht" }).click();
await page.getByTestId("gegnersicht").waitFor();
await shot(page, out, "mobil-7-fahrt-gegnersicht", "Fahrt ansehen, Gegnersicht");

// Admin sieht die Fahrt und die Bestenliste am Desktop
await admin.getByRole("radio", { name: "Fahrten" }).click();
await admin.getByTestId("admin-fahrten").waitFor();
await admin.getByRole("radio", { name: "Spieler" }).click();
await admin.getByTestId("admin-spieler-zeile").first().waitFor();
await shot(admin, out, "desktop-6-admin-spieler", "Admin Spieler");
await admin.goto(`${base}/bestenliste`);
await admin.getByTestId("bestenliste-eintraege").waitFor();
await shot(admin, out, "desktop-7-bestenliste", "Bestenliste (Desktop)");
await admin.getByTestId("ansehen").first().click();
await admin.getByTestId("eigene-sicht").waitFor();
await shot(admin, out, "desktop-8-fahrt-ansicht", "Fahrt ansehen (Desktop)");

// Anordnung der Konto-Bildschirme je Größe (Handy 390×844, PC 1280×720): Konto, Admin (alle Bereiche), Bestenliste,
// Fahrt ansehen; kein waagerechtes Überlaufen (shot prüft es).
for (const [tag, vp] of [["pc", { width: 1280, height: 720 }], ["handy", { width: 390, height: 844 }]]) {
  await admin.setViewportSize(vp);
  await admin.goto(`${base}/konto`);
  await admin.getByTestId("kapitaen-name").waitFor();
  await shot(admin, out, `${tag}-konto`, `Konto (${tag})`);
  await admin.getByTestId("admin-oeffnen").click();
  for (const [name, wait] of [["Spieler", "admin-spieler-zeile"], ["Codes", "code-anlegen"], ["E-Mail", "mail-protokoll"], ["Fahrten", "admin-fahrten"], ["Betrieb", "betrieb"]]) {
    await admin.getByRole("radio", { name }).click();
    await admin.getByTestId(wait).first().waitFor();
    await admin.waitForTimeout(150);
    await shot(admin, out, `${tag}-admin-${name.toLowerCase().replace("-", "")}`, `Admin ${name} (${tag})`);
  }
  await admin.goto(`${base}/bestenliste`);
  await admin.getByTestId("bestenliste-eintraege").waitFor();
  await shot(admin, out, `${tag}-bestenliste`, `Bestenliste (${tag})`);
  await admin.getByTestId("ansehen").first().click();
  await admin.getByTestId("eigene-sicht").waitFor();
  await admin.getByTestId("eigen-vor").click();
  await admin.waitForTimeout(200);
  await shot(admin, out, `${tag}-fahrt-ansicht`, `Fahrt ansehen (${tag})`);
  await admin.getByRole("radio", { name: "Gegnersicht" }).click();
  await admin.getByTestId("gegnersicht").waitFor();
  await admin.waitForTimeout(200);
  await shot(admin, out, `${tag}-fahrt-ansicht-gegner`, `Fahrt ansehen, Gegnersicht (${tag})`);
  if (tag === "pc") {
    const scroll = await admin.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    if (scroll > 1) fail(`Fahrt ansehen (PC): Seite scrollt um ${scroll} px`);
  }
}

// Abmelden
await page.goto(base);
await page.getByTestId("konto-oeffnen").click();
await page.getByTestId("abmelden").click();
await page.getByTestId("feld-email").waitFor();
await shot(page, out, "handy-anmelden", "Anmelden (Handy)");
await page.setViewportSize({ width: 1280, height: 720 });
await shot(page, out, "pc-anmelden", "Anmelden (PC)");

// 0.6.0: Abgleich zwischen zwei Geräten, Spieldaten, Statistik
await abgleichDurchlauf({ browser, base, out, pw: PW, email: `maat${suffix}@example.org`, admin, ctxOpts, MOBILE, DESKTOP });

// 0.7.0: komplette Partie „Jäger gegen Gejagten“ zwischen zwei Browser-Kontexten (Server mit TEST_HILFEN=1)
await partieDurchlauf({ browser, base, data, out, pw: PW, admin, register, ctxOpts, MOBILE, DESKTOP, suffix });
await ujagdDurchlauf({ browser, base, data, out, admin, register, ctxOpts, MOBILE, DESKTOP, suffix });
await gemeinsamDurchlauf({ browser, base, data, out, admin, register, ctxOpts, MOBILE, DESKTOP, suffix });

for (const [who, list] of [["Spieler", errors], ["Admin", adminErr]]) {
  const real = list.filter((e) => !/401|403|Failed to load resource/.test(e));
  if (real.length) fail(`${who}: Konsolenfehler: ${real.join(" | ")}`);
}
await browser.close();
server?.kill();
console.log(process.exitCode ? "Server-Durchlauf mit Fehlern." : `Server-Durchlauf in Ordnung. Bilder in ${out}`);
