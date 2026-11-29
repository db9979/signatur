// Fotos rund um den Start: Spieldaten-Hinweis, Startseite eines neuen Spielers (Fähnrich, gesperrte Inhalte) und
// einer erfahrenen Spielerin („Alles freischalten“, freie Fahrt aufgeklappt), Menü, Einstellungen (Spiel, Klang,
// Barrierefreiheit), Laufbahn, Tastenkürzel, Einführung.
import { HANDY, PC } from "./bilder-hilfen.mjs";

const T = (id) => `[data-testid="${id}"]`;

/** Neuer Spieler am Handy: Hinweis, Startseite mit Sperren, Menü, Einstellungen, Laufbahn. */
async function neuerSpieler(album, browser, base) {
  const { page } = await album.geraet(browser, HANDY, { faehnrich: true, spieldatenHinweis: true });
  await page.goto(base);
  await page.getByTestId("spieldaten-hinweis").waitFor();
  await album.foto(page, "spieldaten-hinweis-handy", {
    marks: [
      ["hinweis", T("spieldaten-hinweis")],
      ["ok", T("spieldaten-ok")],
      ["mehr", T("spieldaten-mehr")],
      ["aus", T("spieldaten-aus")],
    ],
  });
  await page.getByTestId("spieldaten-mehr").click();
  await page.getByTestId("datenschutz").waitFor();
  await album.foto(page, "datenschutz-handy", { element: T("datenschutz") });
  await page.getByTestId("spieldaten-ok").click();
  await page.getByTestId("tagesfahrt-info").waitFor();
  await album.foto(page, "start-handy", {
    marks: [
      ["laufbahn", T("laufbahn")],
      ["naechste", T("naechste-fahrt")],
      ["tagesfahrt", T("tagesfahrt-info")],
      ["menue", T("menue")],
    ],
  });
  await album.foto(page, "start-handy-unten", {
    oben: T("feldzug-gesperrt"),
    marks: [
      ["feldzug", T("feldzug-gesperrt")],
      ["bestenliste", T("bestenliste-oeffnen")],
      ["konto", T("konto-oeffnen")],
      ["auszeichnungen", T("auszeichnungen-oeffnen")],
      ["anleitung", T("anleitung-link")],
      ["frei", T("freie-fahrt")],
    ],
  });
  await page.getByTestId("freie-fahrt-anpassen").click();
  await page.getByTestId("schiff-fregatte").waitFor();
  await album.foto(page, "frei-gesperrt-handy", {
    oben: T("freie-fahrt"),
    marks: [
      ["art", T("art-schnell")],
      ["korvette", T("schiff-korvette")],
      ["gesperrt", '[data-gesperrt="1"]'],
    ],
  });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByTestId("menue").click();
  await page.getByTestId("menue-blatt").waitFor();
  await album.foto(page, "menue-handy", {
    marks: [
      ["seiten", T("menue-start")],
      ["laufbahn", T("menue-laufbahn")],
      ["konto", T("menue-konto")],
      ["einstellungen", T("menue-einstellungen")],
      ["einfuehrung", T("einfuehrung-starten")],
      ["anleitung", T("anleitung-pdf")],
    ],
  });
  await page.getByTestId("menue-einstellungen").click();
  await page.getByTestId("lehrmodus-schalter").waitFor();
  await album.foto(page, "einstellungen-handy", {
    marks: [
      ["zurueck", T("menue-zurueck")],
      ["lehrmodus", T("lehrmodus-schalter")],
      ["alles", T("alles-freischalten")],
      ["ton", T("ton-schalter")],
      ["kulisse", T("kulisse-schalter")],
    ],
  });
  await page.getByTestId("barrierefreiheit").scrollIntoViewIfNeeded();
  await album.foto(page, "einstellungen-barriere-handy", {
    marks: [
      ["schrift", T("schriftgroesse")],
      ["kontrast", T("kontrast-schalter")],
      ["bewegung", T("bewegung-schalter")],
      ["farbsehen", T("farbsehen-schalter")],
    ],
  });
  await page.getByTestId("spieldaten-schalter").scrollIntoViewIfNeeded();
  await album.foto(page, "einstellungen-daten-handy", { marks: [["spieldaten", T("spieldaten-schalter")]] });
  await page.getByTestId("menue-zurueck").click();
  await page.getByTestId("menue-laufbahn").click();
  await page.getByTestId("laufbahn-seite").waitFor();
  await album.foto(page, "laufbahn-handy", {
    voll: true,
    marks: [
      ["zurueck", T("zurueck")],
      ["dienstgrad", T("dienstgrad")],
      ["balken", T("erfahrung-balken")],
      ["leiter", T("dienstgrad-leiter")],
    ],
  });
}

export async function startbilder(album, browser, base) {
  await album.szene("Start handy (Fähnrich)", () => neuerSpieler(album, browser, base));
  await album.szene("Start pc", async () => {
    const { page } = await album.geraet(browser, PC);
    await page.goto(base);
    await page.getByTestId("tagesfahrt-info").waitFor();
    await album.foto(page, "start-pc", {
      voll: true,
      marks: [
        ["laufbahn", T("laufbahn")],
        ["tagesfahrt", T("tagesfahrt-info")],
        ["feldzug", T("feldzug-neu")],
        ["frei", T("freie-fahrt")],
        ["art", T("art-schnell")],
        ["lagebrief", T("lagebrief")],
        ["bestenliste", T("bestenliste-oeffnen")],
        ["konto", T("konto-oeffnen")],
        ["auszeichnungen", T("auszeichnungen-oeffnen")],
        ["anleitung", T("anleitung-link")],
        ["menue", T("menue")],
      ],
    });
  });
  await album.szene("Einführung", async () => {
    const { page } = await album.geraet(browser, HANDY, { einstellungen: { introSeen: false, theme: "light" }, faehnrich: true });
    await page.goto(base);
    await album.foto(page, "neu-an-bord-handy", { marks: [["einfuehrung", T("einfuehrung-start")], ["nein", T("einfuehrung-nein")]] });
    await page.getByTestId("einfuehrung-start").click();
    await page.getByTestId("einfuehrung").waitFor();
    await album.foto(page, "einfuehrung-handy", { marks: [["schritt", T("einfuehrung")], ["weiter", T("einfuehrung-weiter")]] });
  });
}
