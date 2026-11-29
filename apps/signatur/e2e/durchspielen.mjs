// Spielt Signatur einmal headless durch (gebautes Spiel über `vite preview`), auf Handy (375×812) und Desktop.
// Prüft: keine Konsolenfehler, Lagebrief, Züge, Nachbesprechung, keine wahre Lage während der Fahrt.
// Aufruf: npm run build && node e2e/durchspielen.mjs [Bildordner]
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const out = process.argv[2] ?? new URL("../.screens/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const PORT = 5191;
const base = `http://localhost:${PORT}`;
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

async function noOverflow(page, where) {
  const [sw, w] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  if (sw > w + 1) fail(`${where}: Seite ist breiter als das Fenster (${sw} > ${w})`);
}

const fail = (msg) => {
  console.error(`FEHLER: ${msg}`);
  process.exitCode = 1;
};

async function play(browser, name, viewport, seed) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: viewport.width < 600, hasTouch: viewport.width < 600 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(base);
  await page.fill("#seed", seed);
  await page.screenshot({ path: `${out}/${name}-1-start.png`, fullPage: true });
  await noOverflow(page, `${name} Start`);
  await page.getByTestId("lagebrief").click();
  await page.getByTestId("auslaufen").waitFor();
  await page.screenshot({ path: `${out}/${name}-2-lagebrief.png`, fullPage: true });
  await noOverflow(page, `${name} Lagebrief`);
  await page.getByTestId("auslaufen").click();
  // Lehrmodus einschalten (standardmäßig aus)
  if ((await page.getByTestId("lehrmodus").count()) !== 0) fail("Lehrmodus ist nicht standardmäßig aus");
  await page.getByTestId("menue").click();
  await page.getByTestId("lehrmodus-schalter").click();
  await page.getByRole("button", { name: "Schließen" }).click();
  if ((await page.locator('[data-testid="wahre-bedrohung"]').count()) !== 0) fail("wahre Lage während der Fahrt sichtbar");
  for (let turn = 1; turn <= 13; turn++) {
    if ((await page.getByTestId("nachbesprechung").count()) > 0) break;
    // Haltung: Marsch, still, IR-Unterdrückung; Ziel: erreichbares Feld am weitesten im Norden
    await page.getByRole("radio", { name: /Marsch/ }).click();
    await page.getByRole("radio", { name: /Still/ }).click();
    const targets = await page.$$eval("polygon[data-reach]", (els) => els.map((e) => e.getAttribute("data-hex")));
    const best = targets
      .map((k) => k.split(",").map(Number))
      .sort((a, b) => a[1] - b[1] || Math.abs(a[0] - 4) - Math.abs(b[0] - 4))[0];
    if (best) await page.locator(`polygon[data-hex="${best[0]},${best[1]}"]`).dispatchEvent("click");
    if (turn === 3) {
      await page.screenshot({ path: `${out}/${name}-3-fahrt.png`, fullPage: true });
      await noOverflow(page, `${name} Fahrt`);
    }
    const fire = page.getByTestId("brand");
    if (await fire.isEnabled()) await fire.click();
    await page.getByTestId("zug-ausfuehren").click();
    await page.waitForTimeout(80);
  }
  await page.getByTestId("nachbesprechung").waitFor({ timeout: 5000 });
  const rank = await page.getByTestId("rang").textContent();
  const marks = await page.locator('[data-testid="wahre-bedrohung"]').count();
  if (marks === 0) fail("Nachbesprechung zeigt keine wahre Lage");
  await page.screenshot({ path: `${out}/${name}-4-nachbesprechung.png`, fullPage: true });
  await noOverflow(page, `${name} Nachbesprechung`);
  // Spielstand bleibt nach Neuladen erhalten
  await page.reload();
  await page.getByTestId("fortsetzen").waitFor();
  if (errors.length) fail(`${name}: Konsolenfehler: ${errors.join(" | ")}`);
  console.log(`${name}: durchgespielt, ${rank}, ${marks} Bedrohungen enthüllt, Konsolenfehler: ${errors.length}`);
  await ctx.close();
}

const browser = await chromium.launch();
try {
  await play(browser, "handy", { width: 375, height: 812 }, "Kimm-417");
  await play(browser, "desktop", { width: 1440, height: 900 }, "Kimm-417");
} catch (e) {
  fail(String(e));
} finally {
  await browser.close();
  server.kill();
}
