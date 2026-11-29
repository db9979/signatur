// Durchlauf 0.6.0 (aus server.mjs aufgerufen): Spielstand-Abgleich zwischen zwei Browser-Kontexten desselben Kontos
// (Handy A, Desktop B): Übernahme einer laufenden Fahrt, Konflikt mit Rückfrage „Stand von Gerät X übernehmen?“,
// offline weiterspielen und beim nächsten Netz abgleichen. Dazu Spieldaten: Hinweis beim ersten Start, Schalter in den
// Einstellungen, Admin-Seite „Statistik“ mit Markierung und CSV.
import { fail, shot, watch } from "./hilfen.mjs";
import { RULES, applyEquipment, defaultOrders, newGame, resolveTurn } from "../../../packages/signatur-core/src/index.ts";

const FAHRT = "signatur.stand.v1";
const ERG = "signatur.ergebnisse.v1";

/** Laufende Fahrt nach `turns` Zügen; `emission` ändert den letzten Zug (für zwei verschiedene Stände). */
function midGame(turns, emission = "still") {
  let g = applyEquipment(newGame({ seed: "Abgleich-101", difficulty: "normal", shipClass: "korvette", mission: "durchbruch", theater: "sund" }, RULES), [], RULES);
  for (let i = 0; i < turns && g.status === "laufend"; i++) g = resolveTurn(g, { ...defaultOrders(), speed: "schleich", emission: i === turns - 1 ? emission : "still" }, RULES);
  return g;
}

/** Zum Konto: mit laufender Fahrt öffnet das Spiel direkt die Fahrt (0.6.0), dann über das Menü. */
async function openKonto(page) {
  await page.locator('[data-testid="konto-oeffnen"], [data-testid="zug-ausfuehren"], [data-testid="lagebrief-text"]').first().waitFor();
  if (await page.getByTestId("konto-oeffnen").count()) return page.getByTestId("konto-oeffnen").click();
  await page.getByTestId("menue").click();
  await page.getByTestId("menue-konto").click();
  if (await page.getByTestId("rueckfrage").count()) await page.getByTestId("rueckfrage-ja").click();
}

async function login(page, base, email, pw) {
  await page.goto(base);
  await openKonto(page);
  await page.getByTestId("feld-email").fill(email);
  await page.getByTestId("feld-passwort").fill(pw);
  await page.getByTestId("konto-absenden").click();
  await page.getByTestId("kapitaen-name").waitFor();
}

/** Wert eines Abgleich-Schlüssels am Server (mit der Sitzung der Seite). */
const serverValue = (page, key) =>
  page.evaluate((k) => fetch(`/api/abgleich?keys=${k}`, { headers: { "X-Signatur": "1" } }).then((r) => r.json()).then((d) => d.items?.[0]?.value ?? null), key);

/** Wiederholt prüfen, bis `pred` gilt (höchstens 15 s). */
async function until(where, pred) {
  for (let i = 0; i < 60; i++) {
    try {
      if (await pred()) return true;
    } catch {
      /* noch nicht so weit */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  fail(where);
  return false;
}

const turnsOf = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null")?.log?.length ?? 0, FAHRT);
const lastEmission = (g) => g?.log?.at(-1)?.orders?.emission;

export async function abgleichDurchlauf({ browser, base, out, pw, email, admin, ctxOpts, MOBILE, DESKTOP }) {
  const prep = (extra) => {
    if (!sessionStorage.getItem("e2e-geladen")) {
      sessionStorage.setItem("e2e-geladen", "1");
      localStorage.setItem("signatur.einstellungen.v1", JSON.stringify({ introSeen: true }));
      localStorage.setItem("signatur.spieldaten.v1", JSON.stringify({ on: true, noticeSeen: true }));
      for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
    }
  };

  // ——— Spieldaten: Hinweis beim ersten Start (frischer Browser) ———
  const freshCtx = await browser.newContext(ctxOpts(MOBILE));
  const fresh = await freshCtx.newPage();
  await fresh.addInitScript(() => localStorage.setItem("signatur.einstellungen.v1", JSON.stringify({ introSeen: true })));
  await fresh.goto(base);
  await fresh.getByTestId("spieldaten-hinweis").waitFor();
  await fresh.getByTestId("spieldaten-mehr").click();
  await fresh.getByTestId("datenschutz").waitFor();
  await shot(fresh, out, "mobil-8-spieldaten-hinweis", "Spieldaten-Hinweis (Handy)");
  await fresh.getByTestId("spieldaten-ok").click();
  if (await fresh.getByTestId("spieldaten-hinweis").count()) fail("Hinweis verschwindet nach „Einverstanden“ nicht");
  await fresh.reload();
  if (await fresh.getByTestId("spieldaten-hinweis").count()) fail("Hinweis erscheint ein zweites Mal");
  await fresh.getByTestId("menue").click();
  await fresh.getByTestId("menue-einstellungen").click();
  await fresh.getByTestId("spieldaten-schalter").waitFor();
  await fresh.getByTestId("datenschutz-mehr").click();
  await fresh.screenshot({ path: `${out}/mobil-9-einstellungen-spieldaten.png` });
  await fresh.getByTestId("spieldaten-schalter").click();
  const off = await fresh.evaluate(() => JSON.parse(localStorage.getItem("signatur.spieldaten.v1") ?? "{}").on);
  if (off !== false) fail("Spieldaten-Schalter schaltet nicht ab");
  await freshCtx.close();

  // ——— Gerät A (Handy): laufende Fahrt nach 2 Zügen, dann anmelden → wird hochgeladen ———
  const ctxA = await browser.newContext(ctxOpts(MOBILE));
  const a = await ctxA.newPage();
  const errA = watch(a);
  await a.addInitScript(prep, { [FAHRT]: JSON.stringify(midGame(2)) });
  await login(a, base, email, pw);
  // Das Konto hat schon einen Stand (Tagesfahrt aus dem ersten Teil): erste Anmeldung hier fragt nach
  if (await a.getByTestId("abgleich-frage").waitFor({ timeout: 8000 }).then(() => true, () => false)) {
    await a.screenshot({ path: `${out}/mobil-10-abgleich-erstanmeldung.png` });
    await a.getByTestId("abgleich-behalten").click();
  }
  await until("Gerät A: laufende Fahrt kommt nicht am Server an", async () => (await serverValue(a, "fahrt"))?.log?.length === 2);
  await a.getByTestId("abgleich-stand").waitFor();
  await shot(a, out, "mobil-11-konto-spielstand", "Konto mit Spielstand (Handy)");

  // ——— Gerät B (Desktop): frisch anmelden → laufende Fahrt ist da ———
  const ctxB = await browser.newContext(ctxOpts(DESKTOP));
  const b = await ctxB.newPage();
  const errB = watch(b);
  await b.addInitScript(prep, {});
  await login(b, base, email, pw);
  await until("Gerät B hat die laufende Fahrt nicht übernommen", async () => (await turnsOf(b)) === 2);
  await b.getByTestId("zurueck").click();
  await b.getByTestId("fortsetzen").waitFor();
  await shot(b, out, "desktop-9-abgleich-fortsetzen", "Start mit übernommener Fahrt (Desktop)");

  // ——— Konflikt: beide spielen den 3. Zug verschieden; B gleicht zuerst ab, A wird gefragt ———
  await b.evaluate(([k, v]) => localStorage.setItem(k, v), [FAHRT, JSON.stringify(midGame(3, "frei"))]);
  await b.reload();
  await until("Gerät B: dritter Zug kommt nicht am Server an", async () => lastEmission(await serverValue(b, "fahrt")) === "frei");
  await a.evaluate(([k, v]) => localStorage.setItem(k, v), [FAHRT, JSON.stringify(midGame(3, "begrenzt"))]);
  await a.reload();
  try {
    await a.getByTestId("abgleich-frage").waitFor({ timeout: 15000 });
  } catch {
    fail("Gerät A: keine Rückfrage „Stand von Gerät X übernehmen?“");
  }
  if (!(await a.getByTestId("abgleich-frage").textContent())?.includes("auf Mac") && !(await a.getByTestId("abgleich-frage").textContent())?.includes("Chrome")) fail("Rückfrage nennt das andere Gerät nicht");
  await a.screenshot({ path: `${out}/mobil-12-abgleich-rueckfrage.png` });
  await a.getByTestId("abgleich-uebernehmen").click();
  await until("Gerät A hat den Stand von B nicht übernommen", async () => lastEmission(await a.evaluate((k) => JSON.parse(localStorage.getItem(k)), FAHRT)) === "frei");

  // ——— Offline → online: A beendet offline eine Fahrt (Ergebnis), B holt sie nach dem nächsten Netz ———
  await ctxA.setOffline(true);
  await a.evaluate((k) => localStorage.setItem(k, JSON.stringify([...JSON.parse(localStorage.getItem(k) ?? "[]"), { id: "e2e-offline", at: Date.now(), seed: "x", mission: "durchbruch", theater: "sund", shipClass: "korvette", difficulty: "leicht", status: "durchbruch", success: true, turns: 9, turnsMax: 12, hull: 6, hullMax: 6, hits: 0, maxChain: 1, score: 500, rank: "Lotse", shotsFired: 0, defenseUsed: 0, allNight: false, mineHits: 0, escortHits: null, neverSurfaced: null, briefMissing: 0, briefMissingFound: 0, firstAwards: [] }])), ERG);
  await a.waitForTimeout(800);
  await ctxA.setOffline(false);
  await a.evaluate(() => window.dispatchEvent(new Event("online")));
  await until("Gerät A: offline erspieltes Ergebnis kommt nach dem Netz nicht am Server an", async () => JSON.stringify(await serverValue(a, "ergebnisse")).includes("e2e-offline"));
  await b.goto(base);
  await openKonto(b);
  await b.getByTestId("abgleich-jetzt").click();
  try {
    await b.waitForFunction((k) => (localStorage.getItem(k) ?? "").includes("e2e-offline"), ERG, { timeout: 15000 });
  } catch {
    fail("Gerät B hat das offline erspielte Ergebnis nicht bekommen");
  }
  await shot(b, out, "desktop-10-konto-spielstand", "Konto mit Spielstand (Desktop)");

  // Abmelden: lokal bleibt alles, kein Zugriff mehr auf den Server-Stand
  await b.getByTestId("abmelden").click();
  await b.getByTestId("feld-email").waitFor();
  if ((await turnsOf(b)) !== 3) fail("Nach dem Abmelden fehlt der lokale Spielstand");
  const st = await b.evaluate(() => fetch("/api/abgleich", { headers: { "X-Signatur": "1" } }).then((r) => r.status));
  if (st !== 401) fail(`Abgleich nach dem Abmelden erreichbar (${st})`);

  // ——— Spieldaten: 26 anonyme Fahrten (eine Mission auffällig schwer), dann Admin-Seite „Statistik“ ———
  const day = new Date().toISOString().slice(0, 10);
  const rec = (o) => ({ day, appVersion: "0.6.0", rulesVersion: RULES.version, mode: "frei", ship: "korvette", difficulty: "normal", mission: "durchbruch", theater: "sund", status: "versenkt", aborted: false, turns: 7, maxChain: 3, score: 120, ...o });
  const records = [...Array.from({ length: 22 }, (_, i) => rec({ status: i < 2 ? "durchbruch" : "versenkt" })), rec({ mode: "tages", ship: "fregatte", status: "durchbruch", score: 700 }), rec({ mode: "feldzug", ship: "uboot", mission: "abfangen", theater: "kueste", status: "durchbruch" }), rec({ aborted: true, status: "laufend", turns: 3 }), rec({ aborted: true, status: "laufend", turns: 5, ship: "fregatte" })];
  const res = await fetch(`${base}/api/spieldaten`, { method: "POST", headers: { "X-Signatur": "1", "Content-Type": "application/json" }, body: JSON.stringify({ records }) });
  if (!res.ok) fail(`Spieldaten nicht angenommen (${res.status})`);
  await admin.goto(base);
  await admin.getByTestId("konto-oeffnen").click();
  await admin.getByTestId("admin-oeffnen").click();
  await admin.getByRole("radio", { name: "Statistik" }).click();
  await admin.getByTestId("statistik-alles").click();
  await admin.getByTestId("statistik-summe").waitFor();
  try {
    await admin.locator('[data-testid="statistik-mission"] tr[data-flag="1"]').first().waitFor({ timeout: 10000 });
  } catch {
    fail("Statistik: keine auffällige Mission markiert");
  }
  await shot(admin, out, "desktop-11-admin-statistik", "Admin Statistik");
  await admin.getByRole("radio", { name: "Felder" }).click();
  await admin.getByTestId("statistik-feld").waitFor();
  await shot(admin, out, "desktop-12-admin-statistik-felder", "Admin Statistik Felder");
  const [dl] = await Promise.all([admin.waitForEvent("download"), admin.getByTestId("statistik-csv").click()]);
  const csv = await (await dl.createReadStream()).toArray().then((c) => Buffer.concat(c).toString("utf8"));
  if (!/tag;version;regelversion;modus/.test(csv) || csv.trim().split(/\r?\n/).length < 27) fail("CSV-Export unvollständig");
  if (/Abgleich-101|e2e-offline/.test(csv)) fail("CSV enthält Seed oder Kennungen");

  // Admin-Statistik am Handy
  const mCtx = await browser.newContext({ ...ctxOpts(MOBILE), storageState: await admin.context().storageState() });
  const m = await mCtx.newPage();
  await m.goto(base);
  await m.getByTestId("konto-oeffnen").click();
  await m.getByTestId("admin-oeffnen").click();
  await m.getByRole("radio", { name: "Statistik" }).click();
  await m.getByTestId("statistik-alles").click();
  await m.getByTestId("statistik-summe").waitFor();
  await shot(m, out, "mobil-13-admin-statistik", "Admin Statistik (Handy)");
  await mCtx.close();

  for (const [who, list] of [["Gerät A", errA], ["Gerät B", errB]]) {
    const real = list.filter((e) => !/401|403|Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(e));
    if (real.length) fail(`${who}: Konsolenfehler: ${real.join(" | ")}`);
  }
  await ctxA.close();
  await ctxB.close();
}
