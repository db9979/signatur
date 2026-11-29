// Kurze Einführungen (0.8.1) und „Was ist neu“ im Browser: Schnellfahrt zeigt ihre Einführung einmal (nach Neuladen
// nicht wieder), U-Boot mit Minen zeigt nacheinander U-Boot und Waffen, Überspringen schließt, Menü → Hilfe ruft eine
// Einführung erneut ab; „Was ist neu“ erscheint nach einem Update (gesehene Version älter) einmalig, bei der
// Erstinstallation nicht. Bilder (Präfix d-) für Handy und PC.
// Eigenständig: npm run build && node e2e/kurz.mjs [Bildordner]; sonst Teil von e2e/durchspielen.mjs.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright";
import { fail, noOverflow, vorbereiten, watch } from "./hilfen.mjs";
import { FAHRT_SEED } from "../src/szenen.ts";
import { RULES, applyEquipment, newGame } from "../../../packages/signatur-core/src/index.ts";

const K = "signatur.einfuehrungen.v1";
const version = JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8")).version;

async function geraet(browser, viewport, init) {
  const mobile = viewport.width < 600;
  const ctx = await vorbereiten(await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile }), { einfuehrungen: true });
  await ctx.addInitScript((kv) => {
    if (sessionStorage.getItem("e2e-geladen")) return;
    sessionStorage.setItem("e2e-geladen", "1");
    for (const [k, v] of Object.entries(kv)) localStorage.setItem(k, v);
  }, init);
  const page = await ctx.newPage();
  return { ctx, page, errors: watch(page) };
}

/** Einführung mit dem Schlüssel `key` sichtbar, Schrittzahl 3–5; bis zum Ende durchklicken (oder überspringen). */
async function durch(page, key, { skip = false, shot = null } = {}) {
  const box = page.getByTestId("kurz-einfuehrung");
  await box.waitFor({ timeout: 6000 }).catch(() => {});
  if ((await box.getAttribute("data-key").catch(() => null)) !== key) return fail(`Einführung „${key}“ erscheint nicht`);
  const n = Number((await page.getByTestId("kurz-schritt").textContent()).split("/")[1]);
  if (n < 3 || n > 5) fail(`Einführung „${key}“ hat ${n} Schritte`);
  if (shot) {
    await page.screenshot({ path: shot });
    await noOverflow(page, `Einführung ${key}`);
  }
  if (skip) return page.getByTestId("kurz-ende").click();
  for (let i = 1; i < n; i++) await page.getByTestId("kurz-weiter").click();
  if ((await page.getByTestId("kurz-weiter").textContent()) !== "Verstanden") fail(`Einführung „${key}“: letzter Schritt ohne „Verstanden“`);
  await page.getByTestId("kurz-weiter").click();
}

const stand = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), K);
const SETTINGS = JSON.stringify({ introSeen: true });

async function lauf(browser, base, out, name, viewport) {
  const schnell = applyEquipment(newGame({ seed: FAHRT_SEED, difficulty: "normal", shipClass: "korvette", mode: "schnell" }, RULES), ["ram"], RULES);
  // 1. Schnellfahrt: Einführung einmal, nach Neuladen nicht wieder
  {
    const { ctx, page, errors } = await geraet(browser, viewport, { "signatur.einstellungen.v1": SETTINGS, "signatur.stand.v1": JSON.stringify(schnell), [K]: JSON.stringify({ gesehen: {}, neu: version }) });
    await page.goto(base);
    await page.getByTestId("zug-ausfuehren").waitFor();
    await durch(page, "schnell", { shot: `${out}/d-${name}-kurz-schnell.png` });
    if (await page.getByTestId("kurz-einfuehrung").count()) fail("Schnellfahrt: Einführung schließt nicht");
    if (!(await stand(page))?.gesehen?.schnell) fail("Schnellfahrt: nicht als gesehen gemerkt");
    await page.reload();
    await page.getByTestId("zug-ausfuehren").waitFor();
    await page.waitForTimeout(500);
    if (await page.getByTestId("kurz-einfuehrung").count()) fail("Schnellfahrt: Einführung erscheint nach Neuladen wieder");
    // Menü → Hilfe → Kurze Einführungen → Feldzug
    await page.getByTestId("menue").click();
    await page.getByTestId("menue-einfuehrungen").locator("summary").click();
    await page.getByTestId("menue-kurz-feldzug").click();
    await durch(page, "feldzug", { skip: true });
    if (await page.getByTestId("kurz-einfuehrung").count()) fail("Überspringen schließt die Einführung nicht");
    if (errors.length) fail(`${name} Schnellfahrt: Konsolenfehler ${errors.join(" | ")}`);
    await ctx.close();
  }
  // 2. U-Boot mit Minen: erst U-Boot, dann Waffen
  {
    const uboot = applyEquipment(newGame({ seed: FAHRT_SEED, difficulty: "normal", shipClass: "uboot", theater: "sund", mission: "durchbruch" }, RULES), ["ubMinen"], RULES);
    const { ctx, page, errors } = await geraet(browser, viewport, { "signatur.einstellungen.v1": SETTINGS, "signatur.stand.v1": JSON.stringify(uboot), [K]: JSON.stringify({ gesehen: {}, neu: version }) });
    await page.goto(base);
    await page.getByTestId("zug-ausfuehren").waitFor();
    await durch(page, "uboot", { shot: `${out}/d-${name}-kurz-uboot.png` });
    await durch(page, "waffen", { skip: true, shot: `${out}/d-${name}-kurz-waffen.png` });
    const s = await stand(page);
    if (!s?.gesehen?.uboot || !s?.gesehen?.waffen) fail("U-Boot/Waffen: nicht als gesehen gemerkt");
    if (errors.length) fail(`${name} U-Boot: Konsolenfehler ${errors.join(" | ")}`);
    await ctx.close();
  }
  // 3. „Was ist neu“ nach einem Update (gesehen 0.7.0): einmalig, danach nicht wieder
  {
    const { ctx, page, errors } = await geraet(browser, viewport, { "signatur.einstellungen.v1": SETTINGS, [K]: JSON.stringify({ gesehen: {}, neu: "0.7.0" }) });
    await page.goto(base);
    await page.getByTestId("was-ist-neu").waitFor({ timeout: 6000 }).catch(() => fail("„Was ist neu“ erscheint nach Update nicht"));
    const vs = await page.getByTestId("neu-eintrag").evaluateAll((els) => els.map((e) => e.getAttribute("data-version")));
    if (!vs.length || vs.includes("0.7.0") || vs.some((v) => v.localeCompare(version, undefined, { numeric: true }) > 0)) fail(`„Was ist neu“ zeigt falsche Versionen: ${vs.join(", ")}`);
    await page.screenshot({ path: `${out}/d-${name}-was-ist-neu.png` });
    await noOverflow(page, "Was ist neu");
    await page.getByTestId("neu-ok").click();
    if ((await stand(page))?.neu !== version) fail("„Was ist neu“: gesehene Version nicht gemerkt");
    await page.reload();
    await page.getByTestId("logo").waitFor();
    await page.waitForTimeout(500);
    if (await page.getByTestId("was-ist-neu").count()) fail("„Was ist neu“ erscheint ein zweites Mal");
    if (errors.length) fail(`${name} Was ist neu: Konsolenfehler ${errors.join(" | ")}`);
    await ctx.close();
  }
  // 4. Erstinstallation: nichts zeigen, nur die Version merken
  {
    const { ctx, page } = await geraet(browser, viewport, {});
    await page.goto(base);
    await page.getByTestId("logo").waitFor();
    await page.waitForTimeout(500);
    if (await page.getByTestId("was-ist-neu").count()) fail("„Was ist neu“ bei der Erstinstallation");
    if ((await stand(page))?.neu !== version) fail("Erstinstallation: Version nicht gemerkt");
    await ctx.close();
  }
}

export async function kurzRuns(browser, base, out) {
  mkdirSync(out, { recursive: true });
  await lauf(browser, base, out, "handy", { width: 375, height: 812 });
  await lauf(browser, base, out, "pc", { width: 1440, height: 900 });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = process.argv[2] ?? new URL("../../../.screens/kurz/", import.meta.url).pathname;
  const PORT = 5193;
  const base = `http://localhost:${PORT}`;
  const server = spawn("node", [new URL("../../../node_modules/vite/bin/vite.js", import.meta.url).pathname, "preview", "--port", String(PORT), "--strictPort"], { cwd: new URL("..", import.meta.url).pathname, stdio: "pipe" });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(base)).ok) break;
    } catch {
      /* Server startet noch */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  const browser = await chromium.launch();
  try {
    await kurzRuns(browser, base, out);
  } finally {
    await browser.close();
    server.kill();
  }
  console.log(process.exitCode ? "kurz: FEHLER" : "kurz: ok");
}
