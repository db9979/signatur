// Fotos der weiteren Inhalte: U-Boot (Ausrüstung, Blatt mit Tiefe/Batterie, Fahrt), Offene See (Lagebrief mit
// Überflugplan, Deckung, Satellit), Geleit, Minenlücke, Tagesfahrt mit Ergebnis, Auszeichnungen, Feldzug mit Werft.
// Startwerte wie in den Durchspieltests (e2e/inhalte.mjs), Tagesfahrt am festen Datum (bilder-hilfen.mjs).
import { HANDY, PC, bisZumEnde, blattAuf, blattZu, freieFahrt, radio, zug } from "./bilder-hilfen.mjs";

const T = (id) => `[data-testid="${id}"]`;

export async function ubootbilder(album, browser, base) {
  for (const [vp, suf] of [
    [HANDY, "handy"],
    [PC, "pc"],
  ]) {
    await album.szene(`U-Boot ${suf}`, async () => {
      const { ctx, page } = await album.geraet(browser, vp);
      await page.goto(base);
      await freieFahrt(page, { ship: "uboot", theater: "kueste", mission: "durchbruch", seed: "Tide-421" });
      if (suf === "handy") await album.foto(page, "uboot-lagebrief-handy", { oben: T("zurueck"), marks: [["text", T("lagebrief-text")]] });
      await page.getByTestId("zur-ausruestung").click();
      for (const k of ["ubAnechoic", "ubBatterie", "ubGtk", "ubSchnorchel"]) await page.getByTestId(`ausruestung-${k}`).click();
      if (suf === "handy") await album.foto(page, "uboot-ausruestung-handy", { marks: [["punkte", T("punkte-frei")]] });
      await page.getByTestId("auslaufen").click();
      await page.getByTestId("tiefe").waitFor();
      await blattAuf(page);
      await page.getByTestId("tiefe").getByRole("radio", { name: /Sehrohr/ }).click();
      await page.getByTestId("schnorcheln").click();
      if (suf === "handy") {
        await page.getByTestId("tiefe").scrollIntoViewIfNeeded();
        await album.foto(page, "uboot-blatt-handy", {
          marks: [
            ["tiefe", T("tiefe")],
            ["batterie", T("batterie")],
            ["schnorcheln", T("schnorcheln")],
            ["schicht", T("sprungschicht")],
          ],
        });
      } else {
        await album.foto(page, "uboot-massnahmen", { element: T("uboot-massnahmen") });
      }
      await page.getByTestId("schnorcheln").click(); // wieder aus
      const deep = page.getByTestId("tiefe").getByRole("radio", { name: /Tief/ });
      if (await deep.isEnabled()) await deep.click();
      if (suf === "pc") await album.foto(page, "uboot-signatur-tief", { element: T("signaturleiste") });
      await blattZu(page);
      await radio(page, /Schleich/);
      await album.foto(page, `uboot-fahrt-${suf}`, { marks: [["tiefe", T("kopf-tiefe")], ["vorrat", T("vorrat")], ["karte", T("karte")], ["kette", T("kette")]] });
      // ein paar Züge: Torpedoziel, wenn es sich zeigt
      for (let t = 1; t <= 6; t++) {
        if (await page.getByTestId("nachbesprechung").count()) break;
        await zug(page, async () => {
          await radio(page, /Schleich/);
        });
        await blattAuf(page);
        if (await page.getByTestId("torpedo-ziel").count()) {
          await page.getByTestId("torpedo-ziele").scrollIntoViewIfNeeded();
          await album.foto(page, `uboot-torpedo-${suf}`, { marks: [["ziele", T("torpedo-ziele")]] });
          break;
        }
        await blattZu(page);
      }
      await ctx.close();
    });
  }
}

export async function offenbilder(album, browser, base) {
  for (const [vp, suf] of [
    [HANDY, "handy"],
    [PC, "pc"],
  ]) {
    await album.szene(`Offene See ${suf}`, async () => {
      const { ctx, page } = await album.geraet(browser, vp);
      await page.goto(base);
      await freieFahrt(page, { ship: "korvette", theater: "offen", mission: "sperrlinie", seed: "Dünung-512" });
      if (suf === "handy") await album.foto(page, "offen-lagebrief-handy", { oben: T("satellitenplan"), marks: [["plan", T("satellitenplan")]] });
      else {
        await album.foto(page, "offen-lagebrief-pc", { voll: true, marks: [["karte", T("karte")], ["text", T("lagebrief-text")]] });
        await album.foto(page, "satellitenplan", { element: T("satellitenplan") });
      }
      await page.getByTestId("zur-ausruestung").click();
      await page.getByTestId("auslaufen").click();
      await page.getByTestId("zug-ausfuehren").waitFor();
      await album.foto(page, `offen-fahrt-${suf}`, {
        marks: [
          ["regen", T("regenschauer")],
          ["frachter", T("frachter")],
          ["weg", T("schifffahrtsweg")],
          ["schall", T("schallbereich")],
          ["auftrag", T(suf === "handy" ? "auftrag-plakette" : "auftrag")],
          ...(suf === "handy" ? [] : [["plan", T("satellitenplan")]]),
        ],
      });
      if (suf === "handy") {
        await page.getByTestId("auftrag-plakette").click();
        await page.getByTestId("auftrag-tafel").waitFor();
        await album.foto(page, "offen-auftrag-handy", { marks: [["auftrag", T("auftrag")], ["plan", T("satellitenplan")]] });
        await page.getByTestId("tafel-schliessen").click();
      }
      if (suf === "pc") {
        for (let t = 1; t <= 16; t++) {
          if (await page.getByTestId("nachbesprechung").count()) break;
          if (await page.getByTestId("satellitenstreifen").count()) {
            await album.foto(page, "offen-satellit-pc", { marks: [["streifen", T("satellitenstreifen")], ["schiff", T("schiff")]] });
            break;
          }
          await zug(page, async () => {
            await radio(page, /Marsch/);
            await radio(page, /Still/);
          });
        }
      }
      await ctx.close();
    });
  }
}

export async function geleitbilder(album, browser, base) {
  await album.szene("Geleit", async () => {
    const { ctx, page } = await album.geraet(browser, PC);
    await page.goto(base);
    await freieFahrt(page, { ship: "fregatte", theater: "fjord", mission: "geleit", seed: "Bake-233" });
    await page.getByTestId("zur-ausruestung").click();
    for (const k of ["flaPlus", "tkPlus", "ram"]) await page.getByTestId(`ausruestung-${k}`).click();
    await page.getByTestId("auslaufen").click();
    await page.getByTestId("zug-ausfuehren").waitFor();
    for (let t = 1; t <= 3; t++)
      await zug(page, async () => {
        await radio(page, /Marsch/);
        await radio(page, /Still/);
      });
    await album.foto(page, "geleit-pc", { marks: [["versorger", T("versorger")], ["schiff", T("schiff")], ["stand", T("versorger-stand")]] });
    await ctx.close();
  });
  await album.szene("Minenlücke", async () => {
    const { ctx, page } = await album.geraet(browser, PC);
    await page.goto(base);
    await freieFahrt(page, { ship: "korvette", theater: "kueste", mission: "minenluecke", seed: "Lot-77" });
    await album.foto(page, "minenluecke-lagebrief-pc", { marks: [["luecke", T("luecke")], ["text", T("lagebrief-text")]] });
    await ctx.close();
  });
  await album.szene("Lauschposten", async () => {
    const { ctx, page } = await album.geraet(browser, PC);
    await page.goto(base);
    await freieFahrt(page, { ship: "korvette", theater: "fjord", mission: "lauschposten", seed: "Horch-5" });
    await page.getByTestId("zur-ausruestung").click();
    await page.getByTestId("auslaufen").click();
    await page.getByTestId("zug-ausfuehren").waitFor();
    await album.foto(page, "lauschposten-pc", { marks: [["ziel", T("ziel")], ["auftrag", T("auftrag")], ["stand", T("lauschposten-stand")]] });
    await ctx.close();
  });
}

export async function tagesbilder(album, browser, base) {
  await album.szene("Tagesfahrt und Auszeichnungen", async () => {
    const { ctx, page } = await album.geraet(browser, HANDY);
    await page.goto(base);
    await page.getByTestId("tagesfahrt-info").scrollIntoViewIfNeeded();
    await album.foto(page, "tagesfahrt-karte", { element: T("tagesfahrt-info") });
    await page.getByTestId("tagesfahrt-start").click();
    await page.getByTestId("zur-ausruestung").click();
    await page.getByTestId("auslaufen").click();
    await page.getByTestId("zug-ausfuehren").waitFor();
    await bisZumEnde(page, 24, async () => {
      await radio(page, /Schleich/);
    });
    await page.getByTestId("zum-start").click();
    await page.getByTestId("tagesfahrt-gefahren").waitFor();
    await album.foto(page, "tagesfahrt-gefahren", { element: T("tagesfahrt-gefahren") });
    await page.getByTestId("auszeichnungen-oeffnen").click();
    await page.getByTestId("statistik").waitFor();
    await album.foto(page, "auszeichnungen-handy", { voll: true, marks: [["auszeichnungen", T("auszeichnungen")], ["statistik", T("statistik")], ["bestwerte", T("bestwerte")]] });
    await ctx.close();
  });
}

export async function feldzugbilder(album, browser, base) {
  for (const [vp, suf] of [
    [HANDY, "handy"],
    [PC, "pc"],
  ]) {
    await album.szene(`Feldzug ${suf}`, async () => {
      const { ctx, page } = await album.geraet(browser, vp);
      await page.goto(base);
      await page.getByTestId("feldzug-schiff-korvette").click();
      await page.getByTestId("feldzug-neu").click();
      for (const k of ["ram", "flaPlus", "tkPlus"]) await page.getByTestId(`ausruestung-${k}`).click();
      if (suf === "handy") await album.foto(page, "feldzug-ausruestung-handy", { voll: true, marks: [["punkte", T("punkte-frei")]] });
      await page.getByTestId("auslaufen").click();
      await page.getByTestId("lagebrief-text").waitFor();
      await page.getByTestId("zur-ausruestung").click();
      await page.getByTestId("zug-ausfuehren").waitFor();
      await bisZumEnde(page, 24, async () => {
        await radio(page, /Marsch/);
        await radio(page, /Still/);
      });
      await page.getByTestId("zur-werft").click();
      await page.getByTestId("werft").waitFor();
      await page.getByTestId("werft-fla-plus").click();
      await album.foto(page, `werft-${suf}`, { voll: true, marks: [["punkte", T("werftpunkte")], ["rumpf", T("werft-rumpf")], ["fla", T("werft-fla")], ["fahrten", T("feldzug-fahrten")], ["weiter", T("feldzug-weiter")]] });
      if (suf === "handy") {
        await page.getByTestId("feldzug-weiter").click();
        await page.getByTestId("lagebrief-text").waitFor();
        await page.getByTestId("logo").click();
        await page.getByTestId("feldzug-stand").waitFor();
        await album.foto(page, "feldzug-stand", { element: T("feldzug-stand") });
      }
      await ctx.close();
    });
  }
}
