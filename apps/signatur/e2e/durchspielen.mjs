// Spielt Signatur einmal headless durch (gebautes Spiel über `vite preview`), auf Handy (375×812) und Desktop (1440×900).
// Prüft: keine Konsolenfehler, kein waagerechtes Überlaufen, Lagebrief mit Vorhersage, Ausrüstung wählen, Wetter in der
// Kopfzeile, Züge mit Hubschrauber und Entmagnetisierung, Nachbesprechung aus Gegnersicht Zug für Zug, keine wahre Lage
// während der Fahrt. Aufruf: npm run build && node e2e/durchspielen.mjs [Bildordner]
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const out = process.argv[2] ?? new URL("../../../.screens/stufe-2/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const PORT = 5191;
const base = `http://localhost:${PORT}`;
const SEED = "Kimm-146"; // Normal: Dunst, ab Zug 3 Überreichweite, ab Zug 8 Seegang; Schnellboot und Fischer
const server = spawn("node", [new URL("../../../node_modules/vite/bin/vite.js", import.meta.url).pathname, "preview", "--port", String(PORT), "--strictPort"], {
  cwd: new URL("..", import.meta.url).pathname,
  stdio: "pipe",
});
for (let i = 0; i < 50; i++) {
  try {
    if ((await fetch(base)).ok) break;
  } catch {
    /* Server startet noch */
  }
  await new Promise((r) => setTimeout(r, 200));
}

const fail = (msg) => {
  console.error(`FEHLER: ${msg}`);
  process.exitCode = 1;
};

async function noOverflow(page, where) {
  const [sw, w] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  if (sw > w + 1) fail(`${where}: Seite ist breiter als das Fenster (${sw} > ${w})`);
}

async function shot(page, name, where) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  await noOverflow(page, where);
}

async function play(browser, name, viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: viewport.width < 600, hasTouch: viewport.width < 600 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(base);
  await page.fill("#seed", SEED);
  await shot(page, `${name}-1-start`, `${name} Start`);
  await page.getByTestId("lagebrief").click();
  await page.getByTestId("vorhersage").waitFor();
  const forecast = await page.getByTestId("vorhersage").textContent();
  if (!forecast.includes("Beim Auslaufen")) fail("Vorhersage fehlt im Lagebrief");
  if (!(await page.getByTestId("lagebrief-verlass").textContent()).includes("eine Angabe falsch")) fail("Hinweis auf Lagebrief-Fehler fehlt");
  await shot(page, `${name}-2-lagebrief`, `${name} Lagebrief`);

  // Ausrüstung: Beschichtung 3 + Entmagnetisierung 2 + Hubschrauber 3 + Täuschkörper 1 + Schlepptäuschkörper 1 = 10
  await page.getByTestId("zur-ausruestung").click();
  await page.getByTestId("ausruestung").waitFor();
  for (const k of ["ram", "entmag", "heli", "tkPlus", "schlepptk"]) await page.getByTestId(`ausruestung-${k}`).click();
  const left = await page.getByTestId("punkte-frei").textContent();
  if (!left.startsWith("0 von 10")) fail(`Punkte falsch verteilt: ${left}`);
  if (!(await page.getByTestId("ausruestung-abgas").isDisabled())) fail("zu teure Ausrüstung ist nicht gesperrt");
  await shot(page, `${name}-3-ausruestung`, `${name} Ausrüstung`);
  await page.getByTestId("auslaufen").click();

  // Lehrmodus ist standardmäßig aus
  await page.getByTestId("zug-ausfuehren").waitFor();
  if ((await page.getByTestId("lehrmodus").count()) !== 0) fail("Lehrmodus ist nicht standardmäßig aus");
  const env1 = await page.getByTestId("umwelt").textContent();
  if (!env1.includes("Dunst")) fail(`Wetter fehlt in der Kopfzeile: ${env1}`);
  if ((await page.locator('[data-testid="wahre-bedrohung"]').count()) !== 0) fail("wahre Lage während der Fahrt sichtbar");
  if (await page.getByTestId("entmagnetisierung").isDisabled()) fail("Entmagnetisierung trotz Anlage gesperrt");
  let sawDucting = false;
  for (let turn = 1; turn <= 13; turn++) {
    if ((await page.getByTestId("nachbesprechung").count()) > 0) break;
    const env = await page.getByTestId("umwelt").textContent();
    if (env.includes("Überreichweite")) sawDucting = true;
    await page.getByRole("radio", { name: /Marsch/ }).click();
    await page.getByRole("radio", { name: /Still/ }).click();
    if (turn === 2) await page.getByTestId("hubschrauber").click();
    const degauss = page.getByTestId("entmagnetisierung");
    if ((await degauss.getAttribute("aria-checked")) !== "true" && (await degauss.isEnabled())) await degauss.click();
    // Ziel: erreichbares Feld mit kürzestem Wasserweg zum Ausgang
    const targets = await page.$$eval("polygon[data-reach]", (els) => els.map((e) => [e.getAttribute("data-hex"), Number(e.getAttribute("data-exit"))]));
    const best = targets.sort((a, b) => a[1] - b[1])[0];
    if (best) await page.locator(`polygon[data-hex="${best[0]}"]`).dispatchEvent("click");
    if (turn === 3) await shot(page, `${name}-4-fahrt`, `${name} Fahrt`);
    const fire = page.getByTestId("brand");
    if (await fire.isEnabled()) await fire.click();
    await page.getByTestId("zug-ausfuehren").click();
    await page.waitForTimeout(80);
  }
  if (!sawDucting) fail("Wetterwechsel (Überreichweite) nicht angezeigt");

  // Nachbesprechung aus Gegnersicht: Gesamtbild, dann Zug für Zug
  await page.getByTestId("nachbesprechung").waitFor({ timeout: 5000 });
  const rank = await page.getByTestId("rang").textContent();
  const marks = await page.locator('[data-testid="wahre-bedrohung"]').count();
  if (marks === 0) fail("Nachbesprechung zeigt keine wahre Lage");
  if ((await page.getByTestId("wahre-lage").locator("li").count()) < 5) fail("Liste der wahren Lage unvollständig");
  if (!(await page.getByTestId("wahre-lage").textContent()).includes("Lagebrief")) fail("Lagebrief-Fehler nicht aufgedeckt");
  await shot(page, `${name}-5-nachbesprechung`, `${name} Nachbesprechung`);
  const turns = Number(await page.getByTestId("zug-regler").getAttribute("max"));
  let rolls = 0;
  for (let t = 1; t <= turns; t++) {
    await page.getByTestId("zug-vor").click();
    const title = await page.getByTestId("zug-titel").textContent();
    if (!title.startsWith(`Zug ${t} `)) fail(`Schritt ${t}: falscher Titel „${title}“`);
    await page.getByTestId("zug-kette").waitFor();
    if ((await page.getByTestId("zug-wuerfe").count()) > 0) {
      const txt = await page.getByTestId("zug-wuerfe").textContent();
      if (!/\d+ %/.test(txt)) fail(`Zug ${t}: Wahrscheinlichkeit fehlt`);
      rolls++;
    }
    if (t === Math.min(3, turns)) {
      await page.getByTestId("gegnersicht").scrollIntoViewIfNeeded();
      await shot(page, `${name}-6-gegnersicht-zug`, `${name} Gegnersicht`);
    }
  }
  if (rolls === 0) fail("kein einziger Wurf in der Gegnersicht");
  await page.getByTestId("zug-regler").fill("0");
  if ((await page.getByTestId("zug-titel").textContent()) !== "Gesamtbild") fail("Regler zurück auf Gesamtbild klappt nicht");

  // Spielstand bleibt nach Neuladen erhalten
  await page.reload();
  await page.getByTestId("fortsetzen").waitFor();
  if (errors.length) fail(`${name}: Konsolenfehler: ${errors.join(" | ")}`);
  console.log(`${name}: durchgespielt, ${rank}, ${marks} Bedrohungen enthüllt, ${turns} Züge Gegnersicht (${rolls} mit Würfen), Konsolenfehler: ${errors.length}`);
  await ctx.close();
}

const browser = await chromium.launch();
try {
  await play(browser, "handy", { width: 375, height: 812 });
  await play(browser, "desktop", { width: 1440, height: 900 });
} catch (e) {
  fail(String(e));
} finally {
  await browser.close();
  server.kill();
}
