// Fotos der Grundfahrt: Lagebrief, Ausrüstung, Fahrt (ruhig, Blatt mit Reitern, Lage- und Auftragstafel, Warnung,
// Rückmeldung, Bildkarte, Rückfrage „Fahrt abbrechen“), Nachbesprechung mit Lehren und Gegnersicht; Anflug mit
// Abwehr. Feste Startwerte aus apps/signatur/src/szenen.ts, damit die Bilder bei jedem Lauf dieselbe Lage zeigen.
import { ANFLUG_SEED, FAHRT_SEED } from "../../../apps/signatur/src/szenen.ts";
import { HANDY, PC, aufRueckmeldung, blattAuf, blattZu, freieFahrt, radio, zielWaehlen } from "./bilder-hilfen.mjs";

const T = (id) => `[data-testid="${id}"]`;

/** Die Grundfahrt (Korvette, Normal, Sund, FAHRT_SEED) auf einem Gerät – auf Handy und PC mit gleichen Befehlen. */
async function grundfahrt(album, browser, base, vp, suf) {
  const { page } = await album.geraet(browser, vp);
  const handy = suf === "handy";
  await page.goto(base);
  await freieFahrt(page, { seed: FAHRT_SEED });
  await page.getByTestId("vorhersage").waitFor();
  if (handy) {
    await album.foto(page, "lagebrief-handy", { marks: [["karte", T("karte")], ["legende", T("legende")], ["weiter", T("zur-ausruestung")]] });
    await album.foto(page, "lagebrief-text-handy", { oben: T("zurueck"), marks: [["zurueck", T("zurueck")], ["text", T("lagebrief-text")]] });
  } else
    await album.foto(page, "lagebrief-pc", {
      voll: true,
      marks: [
        ["zurueck", T("zurueck")],
        ["karte", T("karte")],
        ["text", T("lagebrief-text")],
        ["verlass", T("lagebrief-verlass")],
        ["legende", T("legende")],
        ["weiter", T("zur-ausruestung")],
      ],
    });
  if (!handy) await album.foto(page, "vorhersage", { element: T("vorhersage") });
  await page.getByTestId("zur-ausruestung").click();
  await page.getByTestId("ausruestung").waitFor();
  for (const k of ["ram", "entmag", "heli", "tkPlus", "schlepptk"]) await page.getByTestId(`ausruestung-${k}`).click();
  await album.foto(page, `ausruestung-${suf}`, { voll: true, marks: [["punkte", T("punkte-frei")], ["gewaehlt", T("ausruestung-ram")], ["gesperrt", T("ausruestung-abgas")], ["auslaufen", T("auslaufen")]] });
  await page.getByTestId("auslaufen").click();
  await page.getByTestId("zug-ausfuehren").waitFor();

  // Zug 1: ruhige Lage, erst ohne Ziel („Liegen bleiben“), dann Marsch und still mit Ziel
  await radio(page, /Marsch/);
  await radio(page, /Still/);
  if (handy) await album.foto(page, "liegen-handy", { element: T("aktionsleiste"), marks: [["liegen", T("zug-ausfuehren")]] });
  await zielWaehlen(page);
  if (handy) {
    await album.foto(page, "fahrt-handy", {
      marks: [
        ["kopf", T("kopf")],
        ["kette", T("kette")],
        ["auftrag", T("auftrag-plakette")],
        ["karte", T("karte")],
        ["schiff", T("schiff")],
        ["weg", T("geplanter-weg")],
        ["legende", T("legende-knopf")],
        ["haltung", T("fahrt")],
        ["massnahmen", T("massnahmen")],
        ["risiko", T("blatt-griff")],
        ["ausfuehren", T("zug-ausfuehren")],
      ],
    });
  } else {
    await blattAuf(page, "signatur");
    await album.foto(page, "fahrt-pc", {
      marks: [
        ["kopf", T("kopf")],
        ["kette", T("kette")],
        ["auftrag", T("auftrag")],
        ["karte", T("karte")],
        ["schiff", T("schiff")],
        ["weg", T("geplanter-weg")],
        ["fahrt", T("fahrt")],
        ["abstrahlung", T("abstrahlung")],
        ["massnahmen", T("haltung")],
        ["signatur", T("signatur-aufklappen")],
        ["risiko", T("risiko-zeile")],
        ["ausfuehren", T("zug-ausfuehren")],
        ["menue", T("menue")],
      ],
    });
    await album.foto(page, "befehle-pc", { element: T("befehle") });
    await album.foto(page, "signaturleiste", { element: T("signaturleiste") });
    await album.foto(page, "kette-panel", { element: T("kette") });
    await album.foto(page, "risiko", { element: T("risiko") });
    await album.foto(page, "haltung", { element: '[data-testid="befehle"] div:has([data-testid="fahrt"]):has([data-testid="abstrahlung"]):not(:has(div [data-testid="fahrt"] ~ * [data-testid="abstrahlung"])):not(:has(> div:has([data-testid="fahrt"]):has([data-testid="abstrahlung"])))' });
    await album.foto(page, "massnahmen-pc", { element: T("haltung") });
    await page.getByTestId("befehl-aufklappen").locator("summary").click();
    await page.getByTestId("einsatzbefehl").waitFor();
    await album.foto(page, "einsatzbefehl-pc", { element: T("befehl-aufklappen") });
    await page.getByTestId("befehl-aufklappen").locator("summary").click();
  }
  if (handy) {
    await album.foto(page, "kopfzeile", { element: T("kopf"), marks: [["umwelt", T("umwelt")], ["vorrat", T("vorrat")]] });
    // Bildkarte: eine Marke antippen, dann „i“
    const mark = page.locator("[data-mark]").first();
    await mark.dispatchEvent("click");
    await page.getByTestId("marke-info").waitFor();
    await album.foto(page, "marke-gewaehlt-handy", { marks: [["info", T("marke-info")], ["bezug", T("bezug-linie")]] });
    await page.getByTestId("marke-info").click();
    await page.getByTestId("bildkarte").waitFor();
    await album.foto(page, "bildkarte-handy", { marks: [["bildkarte", T("bildkarte")]] });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
    if (await page.getByTestId("bildkarte").count()) await page.getByRole("button", { name: /Schließen|Zurück|✕/ }).first().click();
    // Blatt mit Reitern
    await blattAuf(page, "signatur");
    await album.foto(page, "blatt-handy", { marks: [["reiter", T("reiter-signatur")], ["risiko", T("risiko")], ["signatur", T("signaturleiste")], ["schliessen", T("blatt-schliessen")]] });
    await blattAuf(page, "massnahmen");
    await album.foto(page, "blatt-massnahmen-handy", {
      marks: [
        ["reiter", T("reiter-massnahmen")],
        ["kp", T("kp")],
        ["ir", T("ir")],
        ["abdunkeln", T("abdunkeln")],
        ["entmag", T("entmagnetisierung")],
        ["heli", T("hubschrauber")],
        ["brand", T("brand")],
      ],
    });
    await page.getByTestId("bezugspeilung").scrollIntoViewIfNeeded();
    await album.foto(page, "blatt-bezug-handy", { marks: [["bezug", T("bezugspeilung")]] });
    await blattAuf(page, "legende");
    await album.foto(page, "blatt-legende-handy", { marks: [["reiter", T("reiter-legende")], ["legende", T("legende")]] });
    await blattZu(page);
    // Tafeln über der Karte: Auftrag (Plakette) und Lage (Lageband)
    await page.getByTestId("auftrag-plakette").click();
    await page.getByTestId("auftrag-tafel").waitFor();
    await album.foto(page, "auftrag-tafel-handy", { marks: [["auftrag", T("auftrag")], ["befehl", T("einsatzbefehl")], ["schliessen", T("tafel-schliessen")]] });
    await page.getByTestId("tafel-schliessen").click();
    // Menü während der Fahrt: Fahrt abbrechen mit Rückfrage (Antwort „Weiterfahren“)
    await page.getByTestId("menue").click();
    await page.getByRole("button", { name: "Fahrt abbrechen" }).click();
    await page.getByTestId("rueckfrage").waitFor();
    await album.foto(page, "rueckfrage-handy", { marks: [["rueckfrage", T("rueckfrage")], ["ja", T("rueckfrage-ja")], ["nein", T("rueckfrage-nein")]] });
    await page.getByTestId("rueckfrage-nein").click();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
    if (await page.getByTestId("menue-blatt").count()) await page.getByTestId("menue-blatt").getByRole("button", { name: /Schließen|✕/ }).first().click();
    await zielWaehlen(page);
  }

  // Weiterfahren bis zur ersten Warnung; Zug 2 mit Hubschrauber, Entmagnetisierung wenn möglich
  let warn = false;
  let rueck = 0;
  for (let turn = 1; turn <= 13; turn++) {
    if (await page.getByTestId("nachbesprechung").count()) break;
    await radio(page, /Marsch/);
    await radio(page, /Still/);
    await blattAuf(page, "massnahmen");
    if (turn === 2) await page.getByTestId("hubschrauber").click();
    const deg = page.getByTestId("entmagnetisierung");
    if ((await deg.getAttribute("aria-checked")) !== "true" && (await deg.isEnabled())) await deg.click();
    const fire = page.getByTestId("brand");
    if (await fire.isEnabled()) await fire.click();
    await blattZu(page);
    await zielWaehlen(page);
    if (!warn && (await page.getByTestId(handy ? "warnung-kurz" : "warnung").count())) {
      warn = true;
      if (handy) {
        await album.foto(page, "warnung-band-handy", { element: T("lageband"), marks: [["kette", T("kette")], ["warnung", T("warnung-kurz")]] });
        await page.getByTestId("lageband").getByTestId("kette").click();
        await page.getByTestId("lage-tafel").waitFor();
        await album.foto(page, "warnung-handy", { marks: [["warnung", T("warnung")], ["hilfe", T("hilfe")], ["kette", T("kette-voll")]] });
        await page.getByTestId("tafel-schliessen").click();
      } else {
        await page.getByTestId("warnung").first().scrollIntoViewIfNeeded();
        await album.foto(page, "warnung-pc", { marks: [["warnung", T("warnung")], ["hilfe", T("hilfe")], ["kette", T("kette")]] });
        await album.foto(page, "warnung-ausschnitt", { element: T("warnungen") });
      }
    }
    await page.getByTestId("zug-ausfuehren").click();
    await aufRueckmeldung(page);
    if ((await page.getByTestId("rueckmeldung").count()) && ++rueck === 2 && handy) {
      await album.foto(page, "rueckmeldung", { element: T("rueckmeldung") });
      await page.getByTestId("rueckmeldung-zeile").click();
      await page.getByTestId("rueckmeldung-voll").waitFor();
      await album.foto(page, "rueckmeldung-voll-handy", { marks: [["zeile", T("rueckmeldung-zeile")], ["voll", T("rueckmeldung-voll")]] });
      await page.getByTestId("rueckmeldung-zeile").click();
    }
  }
  await page.getByTestId("nachbesprechung").waitFor({ timeout: 8000 });
  const versenkt = (await page.getByTestId("ergebnis").getAttribute("data-status")) === "versenkt";
  if (versenkt) await page.getByTestId("zug-regler").fill("0");
  await album.foto(page, `nachbesprechung-${suf}`, {
    voll: true,
    marks: [
      ["ergebnis", T("ergebnis")],
      ["rang", T("rang")],
      ["punkte", T("punkte")],
      ["karte", T("karte")],
      ...(handy ? [] : [["regler", T("zug-regler")]]),
    ],
  });
  if (handy) {
    for (const id of ["lehren", "verraeter", "kettenverlauf", "wahre-lage", "wetter-verlauf", "erfahrung"]) if (await page.getByTestId(id).count()) await album.foto(page, `nb-${id}`, { element: T(id) });
    if (versenkt) await album.foto(page, "nb-versenkt-durch", { element: T("versenkt-durch") });
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  // Gegnersicht Zug für Zug: erster Zug mit Würfen
  await page.getByTestId("zug-regler").fill("0");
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
    ],
  });
  if (!handy) await album.foto(page, "gegnersicht-ausschnitt", { element: T("gegnersicht") });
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
        await aufRueckmeldung(page, 8000);
        if (suf === "handy") {
          await page.getByTestId("rueckmeldung-zeile").click();
          await page.getByTestId("rueckmeldung-voll").waitFor();
          await album.foto(page, "anflug-rueckmeldung", { element: T("rueckmeldung-voll") });
        } else await album.foto(page, "anflug-danach-pc", { voll: true, marks: [["warnung", T("warnung")], ["kette", T("kette")], ["kopf", T("kopf")]] });
        break;
      }
      await ctx.close();
    });
  }
}
