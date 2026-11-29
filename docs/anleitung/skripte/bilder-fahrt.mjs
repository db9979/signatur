// Fotos der Grundfahrt: Start, Einführung, Lagebrief, Ausrüstung, Fahrt (ruhig, Details-Blatt, Warnung,
// Rückmeldung, Bildkarte), Nachbesprechung mit Gegnersicht, Anflug mit Abwehr, Einstellungen. Feste Startwerte aus
// apps/signatur/src/szenen.ts, damit die Bilder bei jedem Lauf dieselbe Lage zeigen.
import { ANFLUG_SEED, FAHRT_SEED } from "../../../apps/signatur/src/szenen.ts";
import { HANDY, PC, blattAuf, blattZu, freieFahrt, radio, zielWaehlen } from "./bilder-hilfen.mjs";

const T = (id) => `[data-testid="${id}"]`;

export async function startbilder(album, browser, base) {
  for (const [vp, suf] of [
    [HANDY, "handy"],
    [PC, "pc"],
  ]) {
    await album.szene(`Start ${suf}`, async () => {
      const { ctx, page } = await album.geraet(browser, vp);
      await page.goto(base);
      await page.getByTestId("tagesfahrt-info").waitFor();
      await album.foto(page, `start-${suf}`, {
        voll: suf === "pc",
        marks: [
          ["tagesfahrt", T("tagesfahrt-info")],
          ["feldzug", T("feldzug-neu")],
          ["frei", T("schiff-korvette")],
          ["lagebrief", T("lagebrief")],
          ["auszeichnungen", T("auszeichnungen-oeffnen")],
          ["bestenliste", T("bestenliste-oeffnen")],
          ["konto", T("konto-oeffnen")],
          ["anleitung", T("anleitung-link")],
          ["menue", T("menue")],
        ],
      });
      if (suf === "handy") {
        await page.getByTestId("menue").click();
        await page.getByTestId("lehrmodus-schalter").waitFor();
        await album.foto(page, "einstellungen-handy", {
          marks: [
            ["lehrmodus", T("lehrmodus-schalter")],
            ["ton", T("ton-schalter")],
            ["einfuehrung", T("einfuehrung-starten")],
            ["anleitung", T("anleitung-pdf")],
          ],
        });
      }
      await ctx.close();
    });
  }
  await album.szene("Einführung", async () => {
    const { ctx, page } = await album.geraet(browser, HANDY, { einstellungen: { introSeen: false, theme: "light" } });
    await page.goto(base);
    await album.foto(page, "neu-an-bord-handy", { marks: [["einfuehrung", T("einfuehrung-start")], ["nein", T("einfuehrung-nein")]] });
    await page.getByTestId("einfuehrung-start").click();
    await page.getByTestId("einfuehrung").waitFor();
    await album.foto(page, "einfuehrung-handy", { marks: [["schritt", T("einfuehrung")]] });
    await ctx.close();
  });
}

/** Die Grundfahrt (Korvette, Normal, Sund, FAHRT_SEED) auf einem Gerät – auf Handy und PC mit gleichen Befehlen. */
async function grundfahrt(album, browser, base, vp, suf) {
  const { ctx, page } = await album.geraet(browser, vp);
  const handy = suf === "handy";
  await page.goto(base);
  await freieFahrt(page, { seed: FAHRT_SEED });
  await page.getByTestId("vorhersage").waitFor();
  await album.foto(page, `lagebrief-${suf}`, {
    voll: true,
    marks: [
      ["karte", T("karte")],
      ["text", T("lagebrief-text")],
      ["verlass", T("lagebrief-verlass")],
      ["vorhersage", T("vorhersage")],
      ["legende", T("legende")],
      ["weiter", T("zur-ausruestung")],
    ],
  });
  await page.getByTestId("zur-ausruestung").click();
  await page.getByTestId("ausruestung").waitFor();
  for (const k of ["ram", "entmag", "heli", "tkPlus", "schlepptk"]) await page.getByTestId(`ausruestung-${k}`).click();
  await album.foto(page, `ausruestung-${suf}`, { voll: true, marks: [["punkte", T("punkte-frei")], ["gewaehlt", T("ausruestung-ram")], ["gesperrt", T("ausruestung-abgas")], ["auslaufen", T("auslaufen")]] });
  await page.getByTestId("auslaufen").click();
  await page.getByTestId("zug-ausfuehren").waitFor();

  // Zug 1: ruhige Lage, Marsch und still, Ziel gewählt
  await radio(page, /Marsch/);
  await radio(page, /Still/);
  await blattZu(page);
  await zielWaehlen(page);
  await album.foto(page, `fahrt-${suf}`, {
    voll: !handy,
    marks: handy
      ? [
          ["kopf", T("kopf")],
          ["kette", T("kette")],
          ["karte", T("karte")],
          ["schiff", T("schiff")],
          ["weg", T("geplanter-weg")],
          ["aktionsleiste", T("aktionsleiste")],
          ["massnahmen", T("massnahmen")],
          ["ausfuehren", T("zug-ausfuehren")],
        ]
      : [
          ["kopf", T("kopf")],
          ["kette", T("kette")],
          ["karte", T("karte")],
          ["schiff", T("schiff")],
          ["weg", T("geplanter-weg")],
          ["risiko", T("risiko")],
          ["signatur", T("signaturleiste")],
          ["haltung", T("haltung")],
          ["ausfuehren", T("zug-ausfuehren")],
        ],
  });
  if (!handy) {
    await album.foto(page, "signaturleiste", { element: T("signaturleiste") });
    await album.foto(page, "kette-panel", { element: T("kette") });
    await album.foto(page, "kopfzeile", { element: T("kopf"), marks: [["umwelt", T("umwelt")], ["vorrat", T("vorrat")]] });
    await album.foto(page, "risiko", { element: T("risiko") });
    await album.foto(page, "haltung", { element: T("haltung") });
  } else {
    // Bildkarte: eine Marke antippen, dann „i“
    const mark = page.locator("[data-mark]").first();
    if (await mark.count()) {
      await mark.dispatchEvent("click");
      await page.getByTestId("marke-info").waitFor();
      await album.foto(page, "marke-gewaehlt-handy", { marks: [["info", T("marke-info")], ["bezug", T("bezug-linie")]] });
      await page.getByTestId("marke-info").click();
      await page.getByTestId("bildkarte").waitFor();
      await album.foto(page, "bildkarte-handy", { marks: [["bildkarte", T("bildkarte")]] });
      await page.keyboard.press("Escape");
      await page.waitForTimeout(150);
      if (await page.getByTestId("bildkarte").count()) await page.getByRole("button", { name: /Schließen|Zurück|✕/ }).first().click();
    }
    await blattAuf(page);
    await page.getByTestId("blatt").waitFor();
    await page.getByTestId("risiko").scrollIntoViewIfNeeded();
    await album.foto(page, "blatt-handy", { marks: [["risiko", T("risiko")], ["signatur", T("signaturleiste")], ["bezug", T("bezugspeilung")], ["griff", T("blatt-griff")]] });
    await page.getByTestId("entmagnetisierung").scrollIntoViewIfNeeded();
    await album.foto(page, "blatt-massnahmen-handy", {
      marks: [
        ["ir", T("ir")],
        ["abdunkeln", T("abdunkeln")],
        ["entmag", T("entmagnetisierung")],
        ["heli", T("hubschrauber")],
        ["brand", T("brand")],
        ["kp", T("kp")],
      ],
    });
    await blattZu(page);
  }

  // Weiterfahren bis zur ersten Warnung; Zug 2 mit Hubschrauber, Entmagnetisierung wenn möglich
  let warn = false;
  let rueck = 0;
  for (let turn = 1; turn <= 13; turn++) {
    if (await page.getByTestId("nachbesprechung").count()) break;
    await radio(page, /Marsch/);
    await radio(page, /Still/);
    await blattAuf(page);
    if (turn === 2) await page.getByTestId("hubschrauber").click();
    const deg = page.getByTestId("entmagnetisierung");
    if ((await deg.getAttribute("aria-checked")) !== "true" && (await deg.isEnabled())) await deg.click();
    const fire = page.getByTestId("brand");
    if (await fire.isEnabled()) await fire.click();
    await blattZu(page);
    await zielWaehlen(page);
    if (!warn && (await page.getByTestId("warnung").count())) {
      warn = true;
      await page.getByTestId("warnung").first().scrollIntoViewIfNeeded();
      await album.foto(page, `warnung-${suf}`, { voll: !handy, marks: [["warnung", T("warnung")], ["hilfe", T("hilfe")], ["kette", T("kette")]] });
      if (!handy) await album.foto(page, "warnung-ausschnitt", { element: T("warnungen") });
    }
    await page.getByTestId("zug-ausfuehren").click();
    await page.waitForTimeout(120);
    if ((await page.getByTestId("rueckmeldung").count()) && ++rueck === 2 && handy) await album.foto(page, "rueckmeldung", { element: T("rueckmeldung") });
  }
  await page.getByTestId("nachbesprechung").waitFor({ timeout: 8000 });
  await album.foto(page, `nachbesprechung-${suf}`, {
    voll: true,
    marks: [
      ["ergebnis", T("ergebnis")],
      ["rang", T("rang")],
      ["punkte", T("punkte")],
      ["karte", T("karte")],
      ["regler", T("zug-regler")],
    ],
  });
  if (handy) {
    for (const id of ["verraeter", "kettenverlauf", "wahre-lage", "wetter-verlauf"]) await album.foto(page, `nb-${id}`, { element: T(id) });
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  // Gegnersicht Zug für Zug: erster Zug mit Würfen
  const turns = Number(await page.getByTestId("zug-regler").getAttribute("max"));
  for (let t = 1; t <= turns; t++) {
    await page.getByTestId("zug-vor").click();
    if (await page.getByTestId("zug-wuerfe").count()) break;
  }
  await page.getByTestId("gegnersicht").scrollIntoViewIfNeeded();
  await album.foto(page, `gegnersicht-${suf}`, {
    marks: [
      ["titel", T("zug-titel")],
      ["regler", T("zug-regler")],
      ["karte", T("gegnersicht-karte")],
      ["wuerfe", T("zug-wuerfe")],
      ["kette", T("zug-kette")],
    ],
  });
  if (!handy) await album.foto(page, "gegnersicht-ausschnitt", { element: T("gegnersicht") });
  await ctx.close();
}

export async function fahrtbilder(album, browser, base) {
  await album.szene("Grundfahrt Handy", () => grundfahrt(album, browser, base, HANDY, "handy"));
  await album.szene("Grundfahrt PC", () => grundfahrt(album, browser, base, PC, "pc"));
}

/** Nachts mit Äußerster Fahrt und freiem Radar: Flugkörperanflug mit Abwehr (ANFLUG_SEED, Fregatte). */
export async function anflugbilder(album, browser, base) {
  for (const [vp, suf] of [
    [HANDY, "handy"],
    [PC, "pc"],
  ]) {
    await album.szene(`Anflug ${suf}`, async () => {
      const { ctx, page } = await album.geraet(browser, vp, { bewegung: "no-preference" });
      await page.goto(base);
      await freieFahrt(page, { ship: "fregatte", seed: ANFLUG_SEED });
      await page.getByTestId("zur-ausruestung").click();
      for (const k of ["flaPlus", "tkPlus", "ram", "abgas"]) await page.getByTestId(`ausruestung-${k}`).click();
      await page.getByTestId("auslaufen").click();
      await page.getByTestId("zug-ausfuehren").waitFor();
      for (let turn = 1; turn <= 12; turn++) {
        if (await page.getByTestId("nachbesprechung").count()) break;
        const full = page.getByRole("radio", { name: /Äußerste/ });
        if (await full.isEnabled()) await full.click();
        else await radio(page, /Marsch/);
        await radio(page, /Frei/);
        await blattZu(page);
        await zielWaehlen(page);
        await page.getByTestId("zug-ausfuehren").click();
        try {
          await page.getByTestId("angriff").waitFor({ timeout: 1800 });
        } catch {
          continue;
        }
        await page.waitForTimeout(1300);
        await album.foto(page, `anflug-${suf}`, { pause: 0 });
        await page.getByTestId("angriff").waitFor({ state: "detached", timeout: 8000 });
        await page.getByTestId("rueckmeldung").scrollIntoViewIfNeeded();
        if (suf === "handy") await album.foto(page, "anflug-rueckmeldung", { element: T("rueckmeldung") });
        else await album.foto(page, "anflug-danach-pc", { voll: true, marks: [["rueckmeldung", T("rueckmeldung")], ["kette", T("kette")], ["kopf", T("kopf")]] });
        break;
      }
      await ctx.close();
    });
  }
}
