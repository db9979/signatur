// Fotos der eigenen Waffen (REGELN 21) und der Hilfen 0.8.1: je Waffe eine vorbereitete Lage (Spielstand im Speicher,
// wie e2e/waffen.mjs) – Luftabwehr mit Zielwahl, Seezielflugkörper und U-Jagd über die Zielknöpfe, Mine legen mit dem
// U-Boot; Rückmeldung, Nachbesprechung „Eigene Waffen und ihre Folgen“, Werft lädt nach. Dazu eine kurze Einführung,
// „Was ist neu“ und die Hilfe im Menü.
import { FAHRT_SEED } from "../../../apps/signatur/src/szenen.ts";
import { RULES, allHexes, applyEquipment, dist, hasLos, isWater, neighbors, newGame, terrain } from "../../../packages/signatur-core/src/index.ts";
import { HANDY, KURZ_ALLE, PC, aufRueckmeldung, blattAuf, blattZu, bisZumEnde, radio, zielWaehlen } from "./bilder-hilfen.mjs";

const T = (id) => `[data-testid="${id}"]`;

/** Fahrt mit einer selbst georteten Einheit in `d` Hex (freie Sicht). */
function lage(cls, equip, unit, d, source = "sicht") {
  const s = structuredClone(applyEquipment(newGame({ seed: FAHRT_SEED, difficulty: "normal", shipClass: cls }), equip, RULES));
  const pos = allHexes(s.map).find((h) => isWater(s.map, h) && dist(h, s.ship.pos) === d && hasLos(s.map, s.ship.pos, h));
  const t = { id: "anleitung-ziel", side: "kueste", pos, alive: true, ammo: 2, active: true, dir: 1, row: pos.r, ...unit };
  s.threats.push(t);
  if (!s.sides.some((x) => x.id === t.side)) s.sides.push({ id: t.side, chain: 0, maxChain: 0, report: null, track: null, assigned: null });
  s.marks.push({ id: "sicht-anleitung-ziel-0", kind: t.type, label: unit.label ?? "Ziel", pos, source, turn: 0, threatId: t.id });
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

/** Gerät mit gespeicherter Fahrt: öffnet sich direkt (sonst über „Fahrt fortsetzen“). */
async function mitFahrt(album, browser, vp, state, opts = {}) {
  const dev = await album.geraet(browser, vp, { stand: JSON.stringify(state), ...opts });
  const { page } = dev;
  await page.goto(opts.base);
  await page.locator(`${T("zug-ausfuehren")}, ${T("fortsetzen")}, ${T("einfuehrung-nein")}`).first().waitFor();
  if (await page.getByTestId("einfuehrung-nein").count()) await page.getByTestId("einfuehrung-nein").click();
  if (!(await page.getByTestId("zug-ausfuehren").count())) await page.getByTestId("fortsetzen").first().click();
  await page.getByTestId("zug-ausfuehren").waitFor();
  return dev;
}

async function ausfuehren(page) {
  await blattZu(page);
  await page.getByTestId("zug-ausfuehren").click();
  await aufRueckmeldung(page, 6000);
}

export async function waffenbilder(album, browser, base) {
  await album.szene("Waffen: Luftabwehr Handy", async () => {
    const st = lage("korvette", [], { type: "aufklaerer", label: "Seefernaufklärer" }, 2);
    // mit kurzer Einführung (einmalig beim ersten Ziel in Reichweite)
    const ohneWaffen = Object.fromEntries(KURZ_ALLE.filter((k) => k !== "waffen").map((k) => [k, 1]));
    const { page } = await mitFahrt(album, browser, HANDY, st, { base, einfuehrungen: true, speicher: { "signatur.einfuehrungen.v1": JSON.stringify({ gesehen: ohneWaffen, neu: "99.0.0" }) } });
    await page.getByTestId("kurz-einfuehrung").waitFor({ timeout: 5000 });
    await album.foto(page, "kurz-waffen-handy", { marks: [["einfuehrung", T("kurz-einfuehrung")], ["schritt", T("kurz-schritt")], ["weiter", T("kurz-weiter")], ["ende", T("kurz-ende")]] });
    await page.getByTestId("kurz-ende").click();
    await blattAuf(page, "massnahmen");
    await page.getByTestId("waffen").waitFor();
    await page.getByTestId("waffe-fla-karte").click();
    await page.locator('[data-mark="sicht-anleitung-ziel-0"]').dispatchEvent("click");
    if (!(await page.getByTestId("waffen").count())) await blattAuf(page, "massnahmen");
    await page.getByTestId("waffe-fla").scrollIntoViewIfNeeded();
    await album.foto(page, "waffe-fla-handy", { marks: [["fla", T("waffe-fla")], ["folgen", T("waffe-fla-folgen")]] });
    await ausfuehren(page);
    await page.getByTestId("rueckmeldung-zeile").click();
    await page.getByTestId("rueckmeldung-voll").waitFor();
    await album.foto(page, "waffe-fla-rueckmeldung", { element: T("rueckmeldung-voll") });
  });

  await album.szene("Waffen: Seezielflugkörper PC", async () => {
    const st = lage("fregatte", ["seeziel"], { type: "schnellboot", label: "Schnellboot" }, 3);
    const { page } = await mitFahrt(album, browser, PC, st, { base });
    await page.getByTestId("waffen").waitFor();
    await album.foto(page, "waffen-pc", { element: T("waffen") });
    await page.getByTestId("waffe-seeziel").getByTestId("waffe-ziel").first().click();
    await album.foto(page, "waffe-seeziel-pc", { marks: [["seeziel", T("waffe-seeziel")], ["warnung", T("waffe-warnung")], ["vorrat", T("vorrat")]] });
    await ausfuehren(page);
    for (let i = 0; i < 16 && !(await page.getByTestId("nachbesprechung").count()); i++) {
      await radio(page, /Marsch/);
      await radio(page, /Still/);
      await zielWaehlen(page);
      await ausfuehren(page);
    }
    await page.getByTestId("nachbesprechung").waitFor({ timeout: 8000 });
    await album.foto(page, "nb-waffen-folgen", { element: T("waffen-folgen") });
  });

  await album.szene("Waffen: U-Jagd und Mine Handy", async () => {
    const st = lage("fregatte", ["schleppsonar"], { type: "uboot", side: "uboot-9", label: "U-Boot" }, 2, "sonar");
    const a = await mitFahrt(album, browser, HANDY, st, { base });
    await blattAuf(a.page, "massnahmen");
    await a.page.getByTestId("waffe-ujagd").getByTestId("waffe-ziel").first().click();
    await a.page.getByTestId("waffe-ujagd").scrollIntoViewIfNeeded();
    await album.foto(a.page, "waffe-ujagd-handy", { marks: [["ujagd", T("waffe-ujagd")], ["warnung", T("waffe-warnung")]] });
    await a.ctx.close();
    const b = await mitFahrt(album, browser, HANDY, ubootLage(), { base });
    await blattAuf(b.page, "massnahmen");
    await b.page.getByTestId("waffe-mine").waitFor();
    await b.page.getByTestId("waffe-mine-legen").click();
    await b.page.getByTestId("waffe-mine").scrollIntoViewIfNeeded();
    await album.foto(b.page, "waffe-mine-handy", { marks: [["mine", T("waffe-mine")], ["warnung", T("waffe-warnung")]] });
    await ausfuehren(b.page);
    await album.foto(b.page, "mine-gelegt-handy", { marks: [["mine", T("eigene-mine")], ["rueckmeldung", T("rueckmeldung")]] });
  });

  await album.szene("Werft lädt Waffen nach", async () => {
    const { page } = await album.geraet(browser, PC);
    await page.goto(base);
    await page.getByTestId("feldzug-schiff-fregatte").click();
    await page.getByTestId("feldzug-neu").click();
    for (const k of ["ram", "tkPlus"]) await page.getByTestId(`ausruestung-${k}`).click();
    await page.getByTestId("auslaufen").click();
    await page.getByTestId("lagebrief-text").waitFor();
    await page.getByTestId("zur-ausruestung").click();
    await page.getByTestId("zug-ausfuehren").waitFor();
    // Ein Leichttorpedo „verschossen“ (die Fregatte hat sie ohne Ausrüstung): Vorrat im gespeicherten Stand senken, damit
    // die Werft nachladen kann
    await page.evaluate(() => {
      const k = "signatur.stand.v1";
      const s = JSON.parse(localStorage.getItem(k) ?? "null");
      if (s?.ship) {
        s.ship.ujagd = Math.max(0, (s.ship.ujagd ?? 0) - 1);
        localStorage.setItem(k, JSON.stringify(s));
      }
    });
    await page.reload();
    await page.locator(`${T("zug-ausfuehren")}, ${T("fortsetzen")}`).first().waitFor();
    if (!(await page.getByTestId("zug-ausfuehren").count())) await page.getByTestId("fortsetzen").first().click();
    await bisZumEnde(page, 24, async () => {
      await radio(page, /Marsch/);
      await radio(page, /Still/);
    });
    await page.getByTestId("zur-werft").click();
    await page.getByTestId("werft").waitFor();
    if (await page.getByTestId("werft-ujagd-plus").count()) await page.getByTestId("werft-ujagd-plus").click();
    await album.foto(page, "werft-waffen-pc", { voll: true, marks: [["vorrat", T("werft-waffenvorrat")], ["punkte", T("werftpunkte")], ["ujagd", T("werft-ujagd")]] });
  });

  await album.szene("Hilfe: Was ist neu und Menü", async () => {
    const alle = Object.fromEntries(KURZ_ALLE.map((k) => [k, 1]));
    const { page } = await album.geraet(browser, HANDY, { einfuehrungen: true, speicher: { "signatur.einfuehrungen.v1": JSON.stringify({ gesehen: alle, neu: "0.7.2" }) } });
    await page.goto(base);
    await page.getByTestId("was-ist-neu").waitFor({ timeout: 6000 });
    await album.foto(page, "was-ist-neu-handy", { marks: [["eintrag", T("neu-eintrag")], ["ok", T("neu-ok")]] });
    await page.getByTestId("neu-ok").click();
    await page.getByTestId("menue").click();
    await page.getByTestId("menue-einfuehrungen").locator("summary").click();
    await album.foto(page, "menue-hilfe-handy", { element: 'section[aria-label="Hilfe"]', marks: [["einfuehrung", T("einfuehrung-starten")], ["kurz", T("menue-einfuehrungen")], ["neu", T("menue-neu")], ["pdf", T("anleitung-pdf")]] });
  });
}
