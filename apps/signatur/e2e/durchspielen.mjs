// Spielt Signatur einmal headless durch (gebautes Spiel über `vite preview`), auf Handy (375×812) und Desktop (1440×900).
// Prüft: keine Konsolenfehler, kein waagerechtes Überlaufen, Einführung einmal durchgeklickt, Lagebrief mit Vorhersage,
// Ausrüstung wählen, Wetter in der Kopfzeile, Kette und Rückmeldung nach jedem Zug, Aktionsleiste (Ausführen nach den
// Einstellungen), Züge mit Hubschrauber und Entmagnetisierung, Nachbesprechung aus Gegnersicht Zug für Zug, keine wahre
// Lage während der Fahrt; dazu Szenen (Nacht mit Anflug und Abwehr), der Dunkelmodus und die Anordnung je
// Bildschirmgröße (Fahrt ohne Seiten-Scrollen, e2e/layout.mjs), je Waffe eine Aktion (e2e/waffen.mjs) sowie kurze
// Einführungen und „Was ist neu“ (e2e/kurz.mjs).
// Aufruf: npm run build && node e2e/durchspielen.mjs [Bildordner]
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { abortRun, checkOrder, closePanel, closeSheet, fail, noOverflow, noPageScroll, openMeasures, openPanel, openSignature, pickTowardExit, shot, vorbereiten, waitFeedback, watch } from "./hilfen.mjs";
import { intro, scenes } from "./szenen.mjs";
import { contentRuns } from "./inhalte.mjs";
import { layoutRuns } from "./layout.mjs";
import { bedienungRuns } from "./bedienung.mjs";
import { waffenRuns } from "./waffen.mjs";
import { kurzRuns } from "./kurz.mjs";
import { FAHRT_SEED } from "../src/szenen.ts";

const out = process.argv[2] ?? new URL("../../../.screens/ui-inhalt/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const PORT = 5191;
const base = `http://localhost:${PORT}`;
const SEED = FAHRT_SEED; // Normal: Dunst, später Überreichweite (test/szenen.test.ts)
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

async function play(browser, name, viewport) {
  const mobile = viewport.width < 600;
  const ctx = await vorbereiten(await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile }));
  const page = await ctx.newPage();
  const errors = watch(page);
  await page.goto(base);
  await shot(page, out, `${name}-1-start`, `${name} Start`);
  await intro(page, out, name);
  await abortRun(page);
  await page.fill("#seed", SEED);
  await page.getByTestId("lagebrief").click();
  await page.getByTestId("vorhersage").waitFor();
  const forecast = await page.getByTestId("vorhersage").textContent();
  if (!forecast.includes("Beim Auslaufen")) fail("Vorhersage fehlt im Lagebrief");
  if (!(await page.getByTestId("lagebrief-verlass").textContent()).includes("eine Angabe falsch")) fail("Hinweis auf Lagebrief-Fehler fehlt");
  await shot(page, out, `${name}-3-lagebrief`, `${name} Lagebrief`);

  // Ausrüstung: Beschichtung 3 + Entmagnetisierung 2 + Hubschrauber 3 + Täuschkörper 1 + Schlepptäuschkörper 1 = 10
  await page.getByTestId("zur-ausruestung").click();
  await page.getByTestId("ausruestung").waitFor();
  for (const k of ["ram", "entmag", "heli", "tkPlus", "schlepptk"]) await page.getByTestId(`ausruestung-${k}`).click();
  const left = await page.getByTestId("punkte-frei").textContent();
  if (!left.startsWith("0 von 10")) fail(`Punkte falsch verteilt: ${left}`);
  if (!(await page.getByTestId("ausruestung-abgas").isDisabled())) fail("zu teure Ausrüstung ist nicht gesperrt");
  await page.getByTestId("auslaufen").click();

  // Lehrmodus ist standardmäßig aus; Kette ist immer da
  await page.getByTestId("zug-ausfuehren").waitFor();
  if ((await page.getByTestId("lehrmodus").count()) !== 0) fail("Lehrmodus ist nicht standardmäßig aus");
  if ((await page.getByTestId("kette").count()) !== 1) fail("Kette fehlt in der Fahrt");
  if ((await page.getByTestId("risiko-zeile").count()) === 0 && !mobile) fail("Risiko-Kurzzeile fehlt");
  await openSignature(page);
  if ((await page.getByTestId("risiko").count()) === 0) fail("Risiko-Vorschau fehlt");
  if (mobile) await checkOrder(page, `${name} Fahrt`);
  await noPageScroll(page, `${name} Fahrt`);
  const env1 = await page.getByTestId("umwelt").textContent();
  if (!env1.includes("Dunst")) fail(`Wetter fehlt in der Kopfzeile: ${env1}`);
  if ((await page.locator('[data-testid="wahre-bedrohung"]').count()) !== 0) fail("wahre Lage während der Fahrt sichtbar");
  // Risiko-Vorschau ändert sich mit der Haltung (ohne Lehrmodus qualitativ)
  const riskOf = () => page.getByTestId("risiko").textContent();
  await page.getByRole("radio", { name: /Frei/ }).click();
  const r1 = await riskOf();
  await page.getByRole("radio", { name: /Still/ }).click();
  if (/\d+ %/.test(r1)) fail("Risiko zeigt ohne Lehrmodus Prozent");
  await openMeasures(page);
  if (await page.getByTestId("entmagnetisierung").isDisabled()) fail("Entmagnetisierung trotz Anlage gesperrt");
  // Bezugspeilung durch Antippen einer Marke
  const mark = page.locator("[data-mark]").first();
  if (await mark.count()) {
    await mark.dispatchEvent("click");
    if ((await page.getByTestId("bezug-wert").textContent()).trim() === "–") fail("Marke antippen setzt keine Bezugspeilung");
  } else fail("keine antippbare Marke auf der Karte");

  let sawDucting = false;
  let sawFeedback = 0;
  let warnShot = false;
  for (let turn = 1; turn <= 13; turn++) {
    if ((await page.getByTestId("nachbesprechung").count()) > 0) break;
    const env = await page.getByTestId("umwelt").textContent();
    if (env.includes("Überreichweite")) sawDucting = true;
    await page.getByRole("radio", { name: /Marsch/ }).click();
    await page.getByRole("radio", { name: /Still/ }).click();
    await openMeasures(page);
    if (turn === 2) await page.getByTestId("hubschrauber").click();
    const degauss = page.getByTestId("entmagnetisierung");
    if ((await degauss.getAttribute("aria-checked")) !== "true" && (await degauss.isEnabled())) await degauss.click();
    const fire = page.getByTestId("brand");
    if (await fire.isEnabled()) await fire.click();
    if (mobile) await closeSheet(page);
    await pickTowardExit(page);
    if (turn === 1) await shot(page, out, `${name}-4-fahrt`, `${name} Fahrt`, false);
    if (!warnShot && (await page.getByTestId(mobile ? "warnung-kurz" : "warnung").count()) > 0) {
      warnShot = true;
      await openPanel(page, "lage"); // Handy: Antippen des Lagebands zeigt die Warnungen mit „Was hilft jetzt?“
      const help = page.getByTestId("hilfe").first();
      await page.getByTestId("warnung").first().scrollIntoViewIfNeeded();
      await shot(page, out, `${name}-5-warnung-kette`, `${name} Warnung`, false);
      if (await help.isEnabled()) await help.click();
      await closePanel(page);
    }
    await page.getByTestId("zug-ausfuehren").click();
    await waitFeedback(page);
    if ((await page.getByTestId("rueckmeldung").count()) > 0) {
      sawFeedback++;
      if (sawFeedback === 2) {
        await noPageScroll(page, `${name} Fahrt mit Rückmeldung`);
        await page.getByTestId("rueckmeldung").scrollIntoViewIfNeeded();
        await shot(page, out, `${name}-6-rueckmeldung`, `${name} Rückmeldung`, false);
      }
    }
  }
  if (!sawDucting) fail("Wetterwechsel (Überreichweite) nicht angezeigt");
  if (sawFeedback < 2) fail("Rückmeldung nach dem Zug fehlt");
  if (!warnShot) fail("keine Warnung in der ganzen Fahrt");

  // Nachbesprechung aus Gegnersicht: Gesamtbild, dann Zug für Zug
  await page.getByTestId("nachbesprechung").waitFor({ timeout: 5000 });
  const rank = await page.getByTestId("rang").textContent();
  const marks = await page.locator('[data-testid="wahre-bedrohung"]').count();
  if (marks === 0) fail("Nachbesprechung zeigt keine wahre Lage");
  if ((await page.getByTestId("wahre-lage").locator("li").count()) < 5) fail("Liste der wahren Lage unvollständig");
  if (!(await page.getByTestId("wahre-lage").textContent()).includes("Lagebrief")) fail("Lagebrief-Fehler nicht aufgedeckt");
  await shot(page, out, `${name}-9-nachbesprechung`, `${name} Nachbesprechung`);
  const turns = Number(await page.getByTestId("zug-regler").getAttribute("max"));
  // Versenkt: die Gegnersicht beginnt beim tödlichen Treffer – für den Rundgang zurück aufs Gesamtbild
  if ((await page.getByTestId("ergebnis").getAttribute("data-status")) === "versenkt") {
    if (!(await page.getByTestId("versenkt-durch").count())) fail("Versenkt ohne „Versenkt durch …“");
    if (!(await page.getByTestId("zug-titel").textContent()).startsWith("Zug ")) fail("Versenkt: Gegnersicht beginnt nicht beim tödlichen Treffer");
  }
  if ((await page.getByTestId("lehren").count()) === 0) fail("Nachbesprechung ohne „Lehren aus der Fahrt“");
  await page.getByTestId("zug-regler").fill("0");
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
  }
  if (rolls === 0) fail("kein einziger Wurf in der Gegnersicht");
  await page.getByTestId("zug-regler").fill("0");
  if ((await page.getByTestId("zug-titel").textContent()) !== "Gesamtbild") fail("Regler zurück auf Gesamtbild klappt nicht");

  // Spielstand bleibt nach Neuladen erhalten
  await page.reload();
  await page.getByTestId("fortsetzen").waitFor();
  await noOverflow(page, `${name} nach Neuladen`);
  if (errors.length) fail(`${name}: Konsolenfehler: ${errors.join(" | ")}`);
  console.log(`${name}: durchgespielt, ${rank}, ${marks} Bedrohungen enthüllt, ${turns} Züge Gegnersicht (${rolls} mit Würfen), Rückmeldungen ${sawFeedback}, Konsolenfehler: ${errors.length}`);
  await ctx.close();
}

const browser = await chromium.launch();
try {
  await play(browser, "handy", { width: 375, height: 812 });
  await play(browser, "desktop", { width: 1440, height: 900 });
  await scenes(browser, base, out);
  await contentRuns(browser, base, out);
  await layoutRuns(browser, base, `${out}/anordnung`);
  await bedienungRuns(browser, base, `${out}/bedienung`);
  await waffenRuns(browser, base, `${out}/waffen`);
  await kurzRuns(browser, base, `${out}/kurz`);
} catch (e) {
  fail(String(e));
} finally {
  await browser.close();
  server.kill();
}
