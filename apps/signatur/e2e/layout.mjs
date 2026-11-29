// Anordnung je Bildschirmgröße: Fahrt ohne senkrechtes Seiten-Scrollen (Handy 390×844, Tablet 820×1180, PC 1280×720
// und 1920×1080), kein waagerechtes Überlaufen, keine Konsolenfehler; Lageband, Blatt (Ausblenden, Karte antippen),
// Tastenkürzel am PC (1–3, Q/W/E, Enter, Esc, ?). Bilder: Fahrt ruhig, mit Warnung, Blatt offen, U-Boot, Dunkel und
// Nacht am Handy; Fahrt, Lagebrief, Ausrüstung, Nachbesprechung am PC (1280×720, 1920×1080, 1024×768, Handlungen der
// Nachbesprechung ohne Scrollen sichtbar); Fahrt am Tablet.
// Aufruf allein: npm run build && node e2e/layout.mjs [Bildordner]   (sonst aus durchspielen.mjs)
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { closePanel, fail, noOverflow, noPageScroll, pickTowardExit, watch, vorbereiten } from "./hilfen.mjs";
import { ANFLUG_SEED, FAHRT_SEED } from "../src/szenen.ts";

async function open(browser, base, viewport, theme = "light") {
  const mobile = viewport.width < 600;
  const ctx = await vorbereiten(await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, colorScheme: theme }));
  const page = await ctx.newPage();
  const errors = watch(page);
  await page.goto(base);
  if (await page.getByTestId("einfuehrung-nein").count()) await page.getByTestId("einfuehrung-nein").click();
  return { ctx, page, errors, mobile };
}

async function toBrief(page, { seed, ship }) {
  if (ship) await page.getByTestId(`schiff-${ship}`).click();
  await page.fill("#seed", seed);
  await page.getByTestId("lagebrief").click();
  await page.getByTestId("lagebrief-text").waitFor();
}

async function snap(page, out, name, where) {
  await page.screenshot({ path: `${out}/${name}.png` });
  await noOverflow(page, where);
}

async function turn(page) {
  await closePanel(page);
  if (await page.getByTestId("blatt").count()) await page.getByTestId("blatt-schliessen").click();
  await pickTowardExit(page);
  await page.getByTestId("zug-ausfuehren").click();
  await page.waitForTimeout(60);
}

/** Handy: ruhig, mit Warnung, Blatt offen (und zu per Karte), U-Boot, Dunkel bei Nacht. */
async function handy(browser, base, out) {
  const vp = { width: 390, height: 844 };
  let { ctx, page, errors } = await open(browser, base, vp);
  await toBrief(page, { seed: FAHRT_SEED });
  await page.getByTestId("zur-ausruestung").click();
  await page.getByTestId("auslaufen").click();
  await page.getByTestId("zug-ausfuehren").waitFor();
  await page.waitForTimeout(400);
  await noPageScroll(page, "Handy Fahrt ruhig");
  const mapH = await page.getByTestId("karte").evaluate((e) => e.getBoundingClientRect().height);
  const head = await page.evaluate(() => document.querySelector("header").getBoundingClientRect().height);
  const bar = await page.getByTestId("aktionsleiste").evaluate((e) => e.getBoundingClientRect().height);
  if (mapH < 0.6 * (vp.height - head - bar)) fail(`Handy: Karte nur ${Math.round(mapH)} px hoch`);
  await snap(page, out, "handy-fahrt-ruhig", "Handy Fahrt ruhig");
  // Blatt öffnen, per Antippen der Karte wieder schließen
  await page.getByTestId("blatt-griff").click();
  await page.getByTestId("signaturleiste").waitFor();
  await snap(page, out, "handy-blatt-offen", "Handy Blatt");
  await page.getByTestId("karte-abdecken").click({ position: { x: 20, y: 20 } });
  if (await page.getByTestId("blatt").count()) fail("Handy: Antippen der Karte schließt das Blatt nicht");
  let warn = false;
  for (let t = 1; t <= 10 && !warn; t++) {
    await page.getByRole("radio", { name: /Marsch/ }).click();
    await page.getByRole("radio", { name: /Frei/ }).click();
    await turn(page);
    if (await page.getByTestId("nachbesprechung").count()) break;
    await noPageScroll(page, `Handy Zug ${t}`);
    if (await page.getByTestId("warnung-kurz").count()) {
      warn = true;
      await page.waitForTimeout(900);
      await snap(page, out, "handy-fahrt-warnung", "Handy Warnung");
      await page.getByTestId("lageband").getByTestId("kette").click();
      await page.getByTestId("lage-tafel").waitFor();
      await snap(page, out, "handy-lage-tafel", "Handy Lage-Tafel");
      await closePanel(page);
    }
  }
  if (!warn) fail("Handy: keine Warnung im Lageband");
  if (errors.length) fail(`Handy: Konsolenfehler: ${errors.join(" | ")}`);
  await ctx.close();

  ({ ctx, page, errors } = await open(browser, base, vp));
  await page.getByTestId("schiff-uboot").click();
  await page.getByTestId("schauplatz-kueste").click();
  await toBrief(page, { seed: "Tide-421" });
  await page.getByTestId("zur-ausruestung").click();
  await page.getByTestId("auslaufen").click();
  await page.getByTestId("tiefe").waitFor();
  await page.waitForTimeout(400);
  await noPageScroll(page, "Handy U-Boot");
  await snap(page, out, "handy-uboot", "Handy U-Boot");
  if (errors.length) fail(`Handy U-Boot: Konsolenfehler: ${errors.join(" | ")}`);
  await ctx.close();

  ({ ctx, page, errors } = await open(browser, base, vp, "dark"));
  await page.getByTestId("schiff-fregatte").click();
  await toBrief(page, { seed: ANFLUG_SEED });
  await page.getByTestId("zur-ausruestung").click();
  await page.getByTestId("auslaufen").click();
  await page.getByTestId("zug-ausfuehren").waitFor();
  await turn(page);
  await page.waitForTimeout(1500);
  await noPageScroll(page, "Handy dunkel");
  await snap(page, out, "handy-nacht-dunkel", "Handy Nacht dunkel");
  if (errors.length) fail(`Handy dunkel: Konsolenfehler: ${errors.join(" | ")}`);
  await ctx.close();
}

/** PC (und Tablet): Lagebrief, Ausrüstung, Fahrt mit Tastenkürzeln, Nachbesprechung. */
async function wide(browser, base, out, name, vp, full, theme = "light") {
  const { ctx, page, errors } = await open(browser, base, vp, theme);
  if (full) await snap(page, out, `${name}-start`, `${name} Start`);
  await toBrief(page, { seed: FAHRT_SEED });
  if (full) {
    await noPageScroll(page, `${name} Lagebrief`);
    await snap(page, out, `${name}-lagebrief`, `${name} Lagebrief`);
  }
  await page.getByTestId("zur-ausruestung").click();
  for (const k of ["ram", "heli"]) await page.getByTestId(`ausruestung-${k}`).click();
  if (full) await snap(page, out, `${name}-ausruestung`, `${name} Ausrüstung`);
  await page.getByTestId("auslaufen").click();
  await page.getByTestId("zug-ausfuehren").waitFor();
  await page.waitForTimeout(400);
  await noPageScroll(page, `${name} Fahrt`);
  await snap(page, out, `${name}-fahrt`, `${name} Fahrt`);
  if (!full) {
    if (errors.length) fail(`${name}: Konsolenfehler: ${errors.join(" | ")}`);
    return ctx.close();
  }
  // Tastenkürzel
  const checked = (re) => page.getByRole("radio", { name: re }).first().getAttribute("aria-checked");
  await page.locator("body").click({ position: { x: 5, y: vp.height - 5 } });
  await page.keyboard.press("1");
  if ((await checked(/Schleich/)) !== "true") fail(`${name}: Taste 1 wählt nicht Schleichfahrt`);
  await page.keyboard.press("e");
  if ((await checked(/Still/)) !== "true") fail(`${name}: Taste E wählt nicht „Still“`);
  await page.keyboard.press("?");
  await page.getByTestId("kuerzelhilfe").waitFor();
  await page.keyboard.press("Escape");
  if (await page.getByTestId("kuerzelhilfe").count()) fail(`${name}: Esc schließt die Kürzelhilfe nicht`);
  await pickTowardExit(page);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(100);
  if (!(await page.getByTestId("kopf").textContent()).includes("Zug 2/")) fail(`${name}: Enter führt den Zug nicht aus`);
  // Kurzinfo beim Überfahren einer Marke
  const mark = page.locator('[data-testid="marke"]').first();
  if (await mark.count()) {
    await mark.hover({ force: true });
    if (!(await page.getByTestId("kurzinfo").count())) fail(`${name}: keine Kurzinfo beim Überfahren einer Marke`);
  }
  await noPageScroll(page, `${name} Fahrt nach Zug 1`);
  for (let t = 2; t <= 14; t++) {
    if (await page.getByTestId("nachbesprechung").count()) break;
    const fast = page.getByRole("radio", { name: /Äußerste/ });
    if (await fast.isEnabled()) await fast.click();
    await turn(page);
  }
  await page.getByTestId("nachbesprechung").waitFor({ timeout: 5000 });
  await page.getByTestId("zug-vor").click();
  await page.getByTestId("zug-vor").click();
  await page.waitForTimeout(300);
  await snap(page, out, `${name}-nachbesprechung`, `${name} Nachbesprechung`);
  // Handlungen der Nachbesprechung ohne Scrollen im ersten Bildschirm
  for (const id of ["neue-fahrt", "nochmal", "teilen", "einreichen-zum-konto"]) {
    const box = await page.getByTestId(id).boundingBox().catch(() => null);
    if (!box) {
      if (id !== "einreichen-zum-konto") fail(`${name}: Nachbesprechung ohne „${id}“`);
      continue;
    }
    if (box.y < 0 || box.y + box.height > vp.height + 1) fail(`${name}: „${id}“ in der Nachbesprechung nicht im ersten Bildschirm`);
  }
  if (errors.length) fail(`${name}: Konsolenfehler: ${errors.join(" | ")}`);
  await ctx.close();
}

export async function layoutRuns(browser, base, out) {
  mkdirSync(out, { recursive: true });
  await handy(browser, base, out);
  await wide(browser, base, out, "pc-1280x720", { width: 1280, height: 720 }, true);
  await wide(browser, base, out, "pc-1920x1080", { width: 1920, height: 1080 }, true);
  await wide(browser, base, out, "pc-1280x720-dunkel", { width: 1280, height: 720 }, false, "dark");
  await wide(browser, base, out, "tablet-820x1180", { width: 820, height: 1180 }, false);
  await wide(browser, base, out, "pc-1024x768", { width: 1024, height: 768 }, true);
  console.log(`Anordnung: Handy, Tablet, PC ohne Seiten-Scrollen in der Fahrt – Bilder in ${out}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] ?? new URL("../../../.screens/layout/", import.meta.url).pathname;
  const PORT = 5192;
  const server = spawn("node", [new URL("../../../node_modules/vite/bin/vite.js", import.meta.url).pathname, "preview", "--port", String(PORT), "--strictPort"], {
    cwd: new URL("..", import.meta.url).pathname,
    stdio: "pipe",
  });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`http://localhost:${PORT}`)).ok) break;
    } catch {
      /* Server startet noch */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  const browser = await chromium.launch();
  try {
    await layoutRuns(browser, `http://localhost:${PORT}`, out);
  } catch (e) {
    fail(String(e));
  } finally {
    await browser.close();
    server.kill();
  }
}
