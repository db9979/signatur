// Fotos mit Server (Konto, Bestenliste, Fahrt ansehen, Admin-Bereich): startet den Server lokal mit Mails als Datei
// (MAIL_MODE=datei) in einem leeren Datenordner – wie apps/signatur/e2e/server.mjs. Echte Uhrzeit, weil der Server
// die Tagesfahrt nach seinem Datum prüft.
import { spawn } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { RULES, applyEquipment, berlinDate, dailyConfig, defaultOrders, newGame, planPath, reachable, resolveTurn, validateOrders } from "../../../packages/signatur-core/src/index.ts";
import { HANDY, PC } from "./bilder-hilfen.mjs";

const T = (id) => `[data-testid="${id}"]`;
export const PW = "Leuchtfeuer-2026!";
export const ADMIN = "admin@example.org";
const VERSION = JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8")).version;

/** Server lokal starten (leerer Datenordner, Mails als Datei). `env`: weitere Einstellungen (z. B. TEST_HILFEN=1 für die
 *  Uhr der Fristen); `waechter`: Zeilen für data/waechter.log, die der Server beim Start liest (Admin „Betrieb“). */
export async function startServer(port, { env = {}, waechter = [] } = {}) {
  const data = mkdtempSync(join(tmpdir(), "signatur-anleitung-"));
  if (waechter.length) writeFileSync(join(data, "waechter.log"), `${waechter.join("\n")}\n`);
  const repo = new URL("../../../", import.meta.url).pathname;
  const proc = spawn("node", ["--disable-warning=ExperimentalWarning", join(repo, "apps/server/src/main.ts")], {
    env: { ...process.env, PORT: String(port), DATA_DIR: data, MAIL_MODE: "datei", APP_SECRET: "anleitung-testserver-schluessel-7f3a9c2e5b1d4068", ADMIN_EMAIL: ADMIN, PUBLIC_URL: `http://localhost:${port}`, JOBS: "0", STATIC_DIR: join(repo, "apps/signatur/dist"), ...env },
    stdio: "ignore",
  });
  const base = `http://localhost:${port}`;
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${base}/healthz`)).ok) break;
    } catch {
      /* startet noch */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return { base, data, stop: () => (proc.kill(), rmSync(data, { recursive: true, force: true })) };
}

export async function mailLink(data, base, to, path) {
  const dir = join(data, "mails");
  for (let i = 0; i < 40; i++) {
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
  throw new Error(`keine Mail mit ${path} an ${to}`);
}

/** Fertige Tagesfahrt von heute (im Kern gespielt), damit es etwas einzureichen gibt. */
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

/** 26 anonyme Fahrten von heute: Durchbruch im Sund mit Korvette auffällig oft versenkt. */
function spieldaten() {
  const day = new Date().toISOString().slice(0, 10);
  const rec = (o) => ({ day, appVersion: VERSION, rulesVersion: RULES.version, mode: "frei", ship: "korvette", difficulty: "normal", mission: "durchbruch", theater: "sund", status: "versenkt", aborted: false, turns: 7, maxChain: 3, score: 120, ...o });
  return [
    ...Array.from({ length: 22 }, (_, i) => rec({ status: i < 2 ? "durchbruch" : "versenkt" })),
    rec({ mode: "tages", ship: "fregatte", status: "durchbruch", score: 700 }),
    rec({ mode: "feldzug", ship: "uboot", mission: "abfangen", theater: "kueste", status: "durchbruch" }),
    rec({ aborted: true, status: "laufend", turns: 3 }),
    rec({ aborted: true, status: "laufend", turns: 5, ship: "fregatte" }),
  ];
}

export async function register(page, srv, email, name, code, album, shotName) {
  await page.goto(srv.base);
  await page.getByTestId("konto-oeffnen").click();
  await page.getByRole("radio", { name: "Registrieren" }).click();
  await page.getByTestId("feld-email").fill(email);
  await page.getByTestId("feld-name").fill(name);
  await page.getByTestId("feld-passwort").fill(PW);
  if (code) await page.getByTestId("feld-code").fill(code);
  if (shotName)
    await album.foto(page, shotName, {
      marks: [
        ["modus", T("konto-modus")],
        ["email", T("feld-email")],
        ["name", T("feld-name")],
        ["passwort", T("feld-passwort")],
        ["code", T("feld-code")],
        ["absenden", T("konto-absenden")],
      ],
    });
  await page.getByTestId("konto-absenden").click();
  await page.getByTestId("konto-meldung-ok").waitFor();
  await page.goto(await mailLink(srv.data, srv.base, email, "/bestaetigen"));
  await page.getByTestId("link-meldung-ok").waitFor();
  await page.getByTestId("link-weiter").click();
  await page.getByTestId("feld-email").fill(email);
  await page.getByTestId("feld-passwort").fill(PW);
  await page.getByTestId("konto-absenden").click();
  await page.getByTestId("kapitaen-name").waitFor();
}

export async function serverbilder(album, browser) {
  const srv = await startServer(18093, {
    env: { TRUST_PROXY: "127.0.0.1" },
    waechter: ["2026-12-08 03:15:02 AUSFALL: /healthz antwortet nicht – starte den Container neu", "2026-12-08 03:15:44 Neustart erfolgreich"],
  });
  try {
    let code = null;
    const adminDev = await album.geraet(browser, PC, { uhr: false, bleibt: true });
    const admin = adminDev.page;
    await album.szene("Admin", async () => {
      await register(admin, srv, ADMIN, "Admiral", null, null, null);
      await admin.getByTestId("admin-oeffnen").click();
      await admin.getByTestId("admin").waitFor();
      await admin.getByRole("radio", { name: "Codes" }).click();
      await admin.getByTestId("code-anlegen").click();
      await admin.getByTestId("code-ok").waitFor();
      code = (await admin.getByTestId("code-ok").textContent()).match(/[A-Z2-9]{6}/)?.[0] ?? null;
      await album.foto(admin, "admin-codes-pc", { element: T("admin"), art: "pc", marks: [["tabs", T("admin-tabs")], ["anzahl", T("code-anzahl")], ["anlegen", T("code-anlegen")], ["neu", T("code-ok")], ["liste", T("codes")]] });
      await admin.getByRole("radio", { name: "E-Mail" }).click();
      await admin.getByTestId("smtp-host").waitFor();
      await album.foto(admin, "admin-mail-pc", { element: T("admin"), art: "pc", marks: [["host", T("smtp-host")], ["absender", T("smtp-absender")], ["speichern", T("smtp-speichern")], ["test", T("testmail")], ["protokoll", T("mail-protokoll")]] });
      await admin.getByRole("radio", { name: "Betrieb" }).click();
      await admin.getByTestId("sicherung-jetzt").click();
      await admin.getByTestId("sicherung-ok").waitFor();
      await admin.getByTestId("ueberwachung").waitFor();
      await album.foto(admin, "admin-betrieb-pc", { element: T("admin"), art: "pc", marks: [["ueberwachung", T("ueberwachung")], ["proxy", T("proxy-info")], ["betrieb", T("betrieb")], ["sicherung", T("sicherung-jetzt")]] });
      // Fehlerbericht der App (ohne Personenbezug), wie ihn die App nach einem Absturz schickt
      const bericht = { quelle: "react", message: "TypeError: Cannot read properties of undefined (reading 'pos')", stack: "TypeError: Cannot read properties of undefined (reading 'pos')\n    at Lagekarte (/assets/index.js:12:345)\n    at renderWithHooks (/assets/index.js:3:210)", version: VERSION, screen: "partie", geraet: "handy" };
      for (let i = 0; i < 3; i++) await fetch(`${srv.base}/api/fehler`, { method: "POST", headers: { "X-Signatur": "1", "Content-Type": "application/json" }, body: JSON.stringify(bericht) });
      await admin.getByRole("radio", { name: "Fehler" }).click();
      await admin.getByTestId("fehler-eintrag").first().waitFor({ timeout: 8000 });
      await album.foto(admin, "admin-fehler-pc", { element: T("admin"), art: "pc", marks: [["eintrag", T("fehler-eintrag")], ["erledigt", T("fehler-erledigt")], ["alle", T("fehler-alle")]] });
    });
    await album.szene("Spieler", async () => {
      const { ctx, page } = await album.geraet(browser, HANDY, { uhr: false, stand: JSON.stringify(finishedDaily()) });
      await page.goto(srv.base);
      await page.getByTestId("konto-oeffnen").click();
      await album.foto(page, "anmelden-handy", { marks: [["modus", T("konto-modus")], ["email", T("feld-email")], ["passwort", T("feld-passwort")], ["absenden", T("konto-absenden")]] });
      await register(page, srv, "maat@example.org", "Maat Lotte", code, album, "registrieren-handy");
      await page.getByTestId("abgleich-stand").waitFor();
      await album.foto(page, "konto-handy", { voll: true, marks: [["name", T("kapitaen-name")], ["bestenliste", T("konto-bestenliste")], ["abgleich", T("abgleich-stand")], ["abmelden", T("abmelden")]] });
      await album.foto(page, "konto-abgleich", { element: `section:has(${T("abgleich-stand")})`, marks: [["jetzt", T("abgleich-jetzt")]] });
      await album.foto(page, "konto-benachrichtigungen", { element: T("benachrichtigungen") });
      await album.foto(page, "konto-freunde", { element: `section:has(${T("freund-anfragen")})` });
      await page.getByTestId("zurueck").click(); // „◀ Start“ oben links im Konto
      await page.getByTestId("fortsetzen").click();
      await page.getByTestId("nachbesprechung").waitFor();
      await page.getByTestId("einreichen").scrollIntoViewIfNeeded();
      await album.foto(page, "einreichen-handy", { marks: [["einreichen", T("einreichen")]] });
      await page.getByTestId("einreichen").click();
      await page.getByTestId("eingereicht").waitFor();
      await album.foto(page, "eingereicht", { element: T("eingereicht") });
      await page.getByTestId("zur-bestenliste").click();
      await page.getByTestId("bestenliste-eintraege").waitFor();
      await album.foto(page, "bestenliste-handy", { marks: [["liste", T("liste-wahl")], ["kreis", T("kreis-wahl")], ["eintrag", T("eintrag")], ["ansehen", T("ansehen")]] });
      await ctx.close();
    });
    await album.szene("Bestenliste PC und Fahrt ansehen", async () => {
      // Ohne Start-Token (Fahrt im Kern gespielt) zählt die Tagesfahrt nur für die Bestwerte: Liste „Ewig“
      await admin.goto(`${srv.base}/bestenliste`);
      await admin.getByTestId("liste-wahl").getByRole("radio", { name: /Ewig/ }).click();
      await admin.getByTestId("bestenliste-eintraege").waitFor();
      await album.foto(admin, "bestenliste-pc", { element: T("bestenliste"), art: "pc", marks: [["liste", T("liste-wahl")], ["eintrag", T("eintrag")]] });
      await admin.getByTestId("ansehen").first().click();
      await admin.getByTestId("eigene-sicht").waitFor();
      await admin.getByTestId("eigen-vor").click();
      await admin.getByTestId("eigen-vor").click();
      await album.foto(admin, "fahrt-ansicht-pc", { voll: true, marks: [["sicht", T("sicht-wahl")], ["vor", T("eigen-vor")], ["befehl", T("eigen-befehl")], ["punkte", T("ansicht-punkte")]] });
      await admin.goto(srv.base);
      await admin.getByTestId("konto-oeffnen").click();
      await admin.getByTestId("admin-oeffnen").click();
      await admin.getByRole("radio", { name: "Spieler" }).click();
      await admin.getByTestId("admin-spieler-zeile").first().waitFor();
      await admin.getByTestId("admin-spieler-zeile").last().getByRole("button", { name: "Bearbeiten" }).click();
      await admin.getByTestId("admin-sperren").waitFor();
      await album.foto(admin, "admin-spieler-pc", { element: T("admin"), art: "pc", marks: [["suche", T("admin-suche")], ["zeile", T("admin-spieler-zeile")], ["sperren", T("admin-sperren")]] });
      await admin.getByRole("radio", { name: "Fahrten" }).click();
      await admin.getByTestId("admin-fahrten").waitFor();
      await album.foto(admin, "admin-fahrten-pc", { element: T("admin"), art: "pc", marks: [["fahrten", T("admin-fahrten")], ["entfernen", T("fahrt-entfernen")]] });
      // Statistik: anonyme Spieldaten (eine Mission auffällig schwer) wie e2e/abgleich.mjs
      const res = await fetch(`${srv.base}/api/spieldaten`, { method: "POST", headers: { "X-Signatur": "1", "Content-Type": "application/json" }, body: JSON.stringify({ records: spieldaten() }) });
      if (!res.ok) throw new Error(`Spieldaten: ${res.status}`);
      await admin.getByRole("radio", { name: "Statistik" }).click();
      await admin.getByTestId("statistik-alles").click();
      await admin.getByTestId("statistik-summe").waitFor();
      await admin.locator('[data-testid="statistik-mission"] tr[data-flag="1"]').first().waitFor({ timeout: 10000 });
      await album.foto(admin, "admin-statistik-pc", {
        voll: true,
        marks: [
          ["zeitraum", T("statistik-von")],
          ["summe", T("statistik-summe")],
          ["auffaellig", '[data-testid="statistik-mission"] tr[data-flag="1"]'],
          ["csv", T("statistik-csv")],
        ],
      });
    });
    await adminDev.ctx.close();
  } finally {
    srv.stop();
  }
}
