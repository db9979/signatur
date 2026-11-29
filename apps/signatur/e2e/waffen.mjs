// Waffen (REGELN 21) im Browser: je Waffe eine Aktion aus einer vorbereiteten Lage (Spielstand im localStorage) –
// Luftabwehr mit Zielwahl auf der Karte, Seezielflugkörper und U-Jagd über die Zielknöpfe, Mine legen mit dem U-Boot.
// Prüft Kosten/Folgen-Anzeige, Warnung, Rückmeldung nach dem Zug, eigene Mine auf der Karte und am PC die
// Nachbesprechung „Eigene Waffen und ihre Folgen“. Bilder für Handy und PC.
// Eigenständig: npm run build && node e2e/waffen.mjs [Bildordner]; sonst Teil von e2e/durchspielen.mjs.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { closeSheet, fail, noOverflow, openMeasures, pickTowardExit, vorbereiten, waitFeedback, watch } from "./hilfen.mjs";
import { FAHRT_SEED } from "../src/szenen.ts";
import { RULES, allHexes, applyEquipment, dist, hasLos, isWater, neighbors, newGame, terrain } from "../../../packages/signatur-core/src/index.ts";

/** Fahrt mit einer selbst georteten Einheit in `d` Hex (freie Sicht). */
function lage(cls, equip, unit, d, source = "sicht") {
  const s = structuredClone(applyEquipment(newGame({ seed: FAHRT_SEED, difficulty: "normal", shipClass: cls }), equip, RULES));
  const pos = allHexes(s.map).find((h) => isWater(s.map, h) && dist(h, s.ship.pos) === d && hasLos(s.map, s.ship.pos, h));
  const t = { id: "e2e-ziel", side: "kueste", pos, alive: true, ammo: 2, active: true, dir: 1, row: pos.r, ...unit };
  s.threats.push(t);
  if (!s.sides.some((x) => x.id === t.side)) s.sides.push({ id: t.side, chain: 0, maxChain: 0, report: null, track: null, assigned: null });
  s.marks.push({ id: "sicht-e2e-ziel-0", kind: t.type, label: unit.label ?? "Ziel", pos, source, turn: 0, threatId: t.id });
  delete t.label;
  return s;
}

/** U-Boot mit Minen auf einem Flachwasserfeld. */
function ubootLage() {
  const s = structuredClone(applyEquipment(newGame({ seed: FAHRT_SEED, difficulty: "normal", shipClass: "uboot", theater: "sund", mission: "durchbruch" }), ["ubMinen", "ubAnechoic", "ubBatterie"], RULES));
  const flach = allHexes(s.map).find((h) => terrain(s.map, h) === "flach" && h.r > s.map.rows / 2 && neighbors(h).filter((n) => isWater(s.map, n)).length >= 3);
  s.ship.pos = flach;
  s.ship.track = [flach];
  return s;
}

async function start(browser, base, viewport, state) {
  const mobile = viewport.width < 600;
  const ctx = await vorbereiten(await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile }));
  await ctx.addInitScript((v) => localStorage.setItem("signatur.stand.v1", v), JSON.stringify(state));
  const page = await ctx.newPage();
  const errors = watch(page);
  await page.goto(base);
  // Eine gespeicherte Fahrt öffnet sich sofort; sonst über „Fahrt fortsetzen“
  await page.locator('[data-testid="zug-ausfuehren"], [data-testid="fortsetzen"], [data-testid="einfuehrung-nein"]').first().waitFor();
  if (await page.getByTestId("einfuehrung-nein").count()) await page.getByTestId("einfuehrung-nein").click();
  if (!(await page.getByTestId("zug-ausfuehren").count())) await page.getByTestId("fortsetzen").first().click();
  await page.getByTestId("zug-ausfuehren").waitFor();
  return { ctx, page, errors, mobile };
}

async function ausfuehren(page, mobile) {
  if (mobile) await closeSheet(page);
  await page.getByTestId("zug-ausfuehren").click();
  await waitFeedback(page, 6000);
}

async function feedbackHas(page, re, what) {
  const txt = (await page.getByTestId("rueckmeldung").first().textContent().catch(() => "")) ?? "";
  if (!re.test(txt)) fail(`${what}: Rückmeldung ohne ${re} („${txt.slice(0, 160)}“)`);
}

/** Luftabwehr: Zielwahl über die Karte, Abstrahlung springt auf Frei, Warnung nennt den Preis. */
async function fla(browser, base, out, tag, viewport) {
  const { ctx, page, errors, mobile } = await start(browser, base, viewport, lage("korvette", [], { type: "aufklaerer", label: "Seefernaufklärer" }, 2));
  await openMeasures(page);
  await page.getByTestId("waffen").waitFor();
  const folgen = await page.getByTestId("waffe-fla-folgen").textContent();
  if (!/verrät dich: IR \+1, Sicht \+1 · Kette Küste \+2/.test(folgen)) fail(`${tag}: Folgen der Luftabwehr fehlen („${folgen}“)`);
  await page.getByTestId("waffe-fla-karte").click();
  if (!(await page.getByTestId("zielhinweis").textContent()).includes("Luftabwehr")) fail(`${tag}: kein Hinweis zur Zielwahl auf der Karte`);
  await page.locator('[data-mark="sicht-e2e-ziel-0"]').dispatchEvent("click");
  if (mobile && !(await page.getByTestId("waffen").count())) await openMeasures(page);
  const warn = await page.getByTestId("waffe-warnung").textContent();
  if (!/verrät dich/.test(warn) || !/Frei/.test(warn)) fail(`${tag}: Warnung zur Luftabwehr unvollständig („${warn}“)`);
  await page.getByTestId("waffe-fla").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}/${tag}-1-luftabwehr.png` });
  await noOverflow(page, `${tag} Luftabwehr`);
  await ausfuehren(page, mobile);
  await feedbackHas(page, /Luftabwehr|Abschuss verrät dich/, `${tag} Luftabwehr`);
  await page.screenshot({ path: `${out}/${tag}-2-luftabwehr-folgen.png` });
  if (errors.length) fail(`${tag} Luftabwehr: Konsolenfehler: ${errors.join(" | ")}`);
  await ctx.close();
}

/** Seezielflugkörper und U-Jagd über die Zielknöpfe; am PC danach zu Ende fahren und die Nachbesprechung prüfen. */
async function schuss(browser, base, out, tag, viewport, art) {
  const st = art === "seeziel" ? lage("fregatte", ["seeziel"], { type: "schnellboot", label: "Schnellboot" }, 3) : lage("fregatte", ["schleppsonar"], { type: "uboot", side: "uboot-9", label: "U-Boot" }, 2, "sonar");
  const { ctx, page, errors, mobile } = await start(browser, base, viewport, st);
  await openMeasures(page);
  const block = page.getByTestId(`waffe-${art}`);
  await block.waitFor();
  await block.getByTestId("waffe-ziel").first().click();
  const warn = await page.getByTestId("waffe-warnung").textContent();
  if (!/verrät dich/.test(warn) || !/Treffer \d+ %/.test(warn)) fail(`${tag}: Warnung ${art} unvollständig („${warn}“)`);
  if (art === "seeziel" && !/Abstrahlung \+2, IR \+2, Sicht \+2/.test(warn)) fail(`${tag}: Seezielflugkörper ohne Signaturaufschlag in der Warnung`);
  await block.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}/${tag}-3-${art}.png` });
  await ausfuehren(page, mobile);
  await feedbackHas(page, art === "seeziel" ? /Seezielflugkörper|Abschuss verrät dich/ : /Leichttorpedo|Abschuss verrät dich/, `${tag} ${art}`);
  if (!mobile && art === "seeziel") {
    if (!(await page.getByTestId("vorrat-seeziel").textContent()).startsWith(String(RULES.waffen.seeziel.vorrat - 1))) fail(`${tag}: Vorrat Seezielflugkörper nicht gesunken`);
    for (let i = 0; i < 14 && !(await page.getByTestId("nachbesprechung").count()); i++) {
      const marsch = page.getByRole("radio", { name: /Marsch/ });
      if (await marsch.isEnabled()) await marsch.click();
      await page.getByRole("radio", { name: /Still/ }).click();
      await pickTowardExit(page);
      await ausfuehren(page, mobile);
    }
    await page.getByTestId("nachbesprechung").waitFor({ timeout: 5000 });
    const card = page.getByTestId("waffen-folgen");
    if (!(await card.count())) fail(`${tag}: Nachbesprechung ohne „Eigene Waffen und ihre Folgen“`);
    else {
      if (!/Zug 1: Seezielflugkörper/.test(await card.textContent())) fail(`${tag}: Waffeneinsatz in der Nachbesprechung fehlt`);
      await card.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${out}/${tag}-5-nachbesprechung-waffen.png` });
    }
  }
  if (errors.length) fail(`${tag} ${art}: Konsolenfehler: ${errors.join(" | ")}`);
  await ctx.close();
}

/** U-Boot legt eine Mine im Flachwasser; sie steht danach auf der Karte. */
async function mine(browser, base, out, tag, viewport) {
  const { ctx, page, errors, mobile } = await start(browser, base, viewport, ubootLage());
  await openMeasures(page);
  await page.getByTestId("waffe-mine").waitFor();
  await page.getByTestId("waffe-mine-legen").click();
  if (!/Akustik \+1/.test(await page.getByTestId("waffe-warnung").textContent())) fail(`${tag}: Warnung zur Mine ohne Akustik +1`);
  await page.getByTestId("waffe-mine").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}/${tag}-4-mine.png` });
  await ausfuehren(page, mobile);
  await feedbackHas(page, /Mine gelegt/, `${tag} Mine`);
  if (!(await page.getByTestId("eigene-mine").count())) fail(`${tag}: eigene Mine fehlt auf der Karte`);
  if (errors.length) fail(`${tag} Mine: Konsolenfehler: ${errors.join(" | ")}`);
  await ctx.close();
}

export async function waffenRuns(browser, base, out) {
  mkdirSync(out, { recursive: true });
  for (const [tag, viewport] of [
    ["handy", { width: 375, height: 812 }],
    ["pc", { width: 1440, height: 900 }],
  ]) {
    await fla(browser, base, out, tag, viewport);
    await schuss(browser, base, out, tag, viewport, "seeziel");
    await schuss(browser, base, out, tag, viewport, "ujagd");
    await mine(browser, base, out, tag, viewport);
  }
  console.log("Waffen: Luftabwehr, Seezielflugkörper, U-Jagd und Mine je auf Handy und PC durchgespielt");
}

if (process.argv[1]?.endsWith("waffen.mjs")) {
  const out = process.argv[2] ?? new URL("../../../.screens/waffen/", import.meta.url).pathname;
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
    await waffenRuns(browser, base, out);
  } catch (e) {
    fail(String(e));
  } finally {
    await browser.close();
    server.kill();
  }
}
