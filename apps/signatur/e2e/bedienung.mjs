// Bedienung 0.6.0: Laufbahn-Sperren für Neue, Menü (Seiten, Einstellungen, Hilfe), Barrierefreiheit (Schriftgröße,
// hoher Kontrast, Bewegung reduzieren, Farbsehschwäche – an <html> und nach Neuladen), Zurück-Taste (Blatt zuerst,
// dann Rückfrage in der Fahrt), Rückfrage bei neuer Fahrt über einer laufenden, Neuladen in die laufende Fahrt,
// Tastatur (Sprunglink, Ziel mit Pfeilen und Leertaste, M/L, Fokusfalle im Menü). Bilder für die Prüfung 0.6.0.
import { mkdirSync } from "node:fs";
import { closeSheet, fail, noOverflow, noPageScroll, pickTowardExit, vorbereiten, watch } from "./hilfen.mjs";
import { FAHRT_SEED } from "../src/szenen.ts";

const attr = (page, a) => page.evaluate((x) => document.documentElement.getAttribute(x), a);

async function snap(page, out, name, where) {
  await page.screenshot({ path: `${out}/${name}.png` });
  await noOverflow(page, where);
}

/** Neues Gerät ohne Vorbereitung: Laufbahn gesperrt; Menü und Einstellungen. */
async function neuling(browser, base, out, tag, viewport) {
  const mobile = viewport.width < 600;
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, colorScheme: "light" });
  const page = await ctx.newPage();
  const errors = watch(page);
  await page.goto(base);
  await page.getByTestId("einfuehrung-nein").click();
  await page.getByTestId("laufbahn").waitFor();
  if (!(await page.getByTestId("dienstgrad").textContent()).includes("Fähnrich")) fail(`${tag}: Neuling ist nicht Fähnrich zur See`);
  await snap(page, out, `${tag}-start`, `${tag} Start`);
  await page.getByTestId("freie-fahrt-anpassen").click();
  if ((await page.getByTestId("schiff-uboot").getAttribute("data-gesperrt")) !== "1") fail(`${tag}: U-Boot für Neulinge nicht gesperrt`);
  await page.getByTestId("schiff-uboot").click();
  if (!(await page.getByTestId("lagebrief").first().isDisabled())) fail(`${tag}: gesperrte Auswahl lässt sich starten`);
  if (!(await page.getByTestId("auswahl-gesperrt").count())) fail(`${tag}: kein Hinweis zur gesperrten Auswahl`);
  await page.getByTestId("schiff-korvette").click();
  // Menü
  await page.getByTestId("menue").click();
  await page.getByTestId("menue-blatt").waitFor();
  for (const id of ["menue-start", "menue-laufbahn", "menue-bestenliste", "menue-auszeichnungen", "menue-konto", "menue-einstellungen", "einfuehrung-starten", "anleitung-pdf"])
    if (!(await page.getByTestId(id).count())) fail(`${tag}: Menü ohne „${id}“`);
  if (await page.getByRole("button", { name: "Fahrt abbrechen" }).count()) fail(`${tag}: „Fahrt abbrechen“ ohne laufende Fahrt`);
  await snap(page, out, `${tag}-menue`, `${tag} Menü`);
  if (!mobile) {
    // Fokusfalle: Tab bleibt im Menü
    for (let i = 0; i < 14; i++) await page.keyboard.press("Tab");
    if (!(await page.evaluate(() => !!document.activeElement?.closest('[data-testid="menue-blatt"]')))) fail(`${tag}: Fokus verlässt das Menü`);
  }
  await page.getByTestId("menue-einstellungen").click();
  await page.getByTestId("barrierefreiheit").scrollIntoViewIfNeeded();
  await page.getByTestId("schriftgroesse").getByRole("radio", { name: /^Groß/ }).click();
  await page.getByTestId("kontrast-schalter").click();
  await page.getByTestId("bewegung-schalter").click();
  if ((await attr(page, "data-schrift")) !== "gross") fail(`${tag}: Schriftgröße wirkt nicht`);
  if ((await attr(page, "data-kontrast")) !== "hoch") fail(`${tag}: hoher Kontrast wirkt nicht`);
  if ((await attr(page, "data-bewegung")) !== "aus") fail(`${tag}: Bewegung reduzieren wirkt nicht`);
  await snap(page, out, `${tag}-einstellungen-barrierefreiheit`, `${tag} Einstellungen`);
  await page.getByTestId("kontrast-schalter").click();
  await page.getByTestId("schriftgroesse").getByRole("radio", { name: /^Normal/ }).click();
  await page.getByTestId("farbsehen-schalter").click();
  if ((await attr(page, "data-farbsehen")) !== "an") fail(`${tag}: Farbsehschwäche-Modus wirkt nicht`);
  await page.keyboard.press("Escape");
  if (await page.getByTestId("menue-blatt").count()) fail(`${tag}: Esc schließt das Menü nicht`);
  await page.reload();
  if ((await attr(page, "data-farbsehen")) !== "an" || (await attr(page, "data-bewegung")) !== "aus") fail(`${tag}: Barrierefreiheit nach Neuladen weg`);
  // Laufbahn-Seite
  await page.getByTestId("menue").click();
  await page.getByTestId("menue-laufbahn").click();
  await page.getByTestId("laufbahn-seite").waitFor();
  if ((await page.title()).indexOf("Laufbahn") < 0) fail(`${tag}: Seitentitel passt nicht (${await page.title()})`);
  await snap(page, out, `${tag}-laufbahn`, `${tag} Laufbahn`);
  await page.goBack();
  await page.getByTestId("laufbahn").waitFor();
  if (errors.length) fail(`${tag} Neuling: Konsolenfehler: ${errors.join(" | ")}`);
  await ctx.close();
}

/** Fahrt: Farbsehschwäche-Bild, Zurück-Taste, Rückfragen, Neuladen, Tastatur. */
async function fahrt(browser, base, out, tag, viewport) {
  const mobile = viewport.width < 600;
  const ctx = await vorbereiten(await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, colorScheme: "light" }));
  const page = await ctx.newPage();
  const errors = watch(page);
  await page.goto(base);
  await page.getByTestId("einfuehrung-nein").click();
  await page.fill("#seed", FAHRT_SEED);
  await page.getByTestId("lagebrief").last().click();
  await page.getByTestId("einsatzbefehl").waitFor();
  await snap(page, out, `${tag}-lagebrief-einsatzbefehl`, `${tag} Lagebrief`);
  // Zurück aus dem Lagebrief zum Start, vorwärts wieder hinein
  await page.goBack();
  await page.getByTestId("laufbahn").waitFor();
  await page.goForward();
  await page.getByTestId("zur-ausruestung").click();
  await page.getByTestId("auslaufen").click();
  await page.getByTestId("zug-ausfuehren").waitFor();
  await page.waitForTimeout(400);
  await noPageScroll(page, `${tag} Fahrt`);
  if ((await page.getByTestId("zug-ausfuehren").getAttribute("data-ziel")) !== "0") fail(`${tag}: ohne Ziel kein „Liegen bleiben“`);
  if (!(await page.getByTestId("zug-ausfuehren").textContent()).includes("Liegen bleiben")) fail(`${tag}: Knopf heißt ohne Ziel nicht „Liegen bleiben“`);
  await snap(page, out, `${tag}-fahrt-ruhig`, `${tag} Fahrt ruhig`);
  if (mobile) {
    // Plakette im Lageband, Karte frei
    if (!(await page.getByTestId("lageband").getByTestId("auftrag-plakette").count())) fail(`${tag}: Auftragsplakette nicht im Lageband`);
    await page.getByTestId("massnahmen").click();
    const h = await page.getByTestId("blatt").evaluate((e) => e.parentElement.getBoundingClientRect().height);
    if (h > viewport.height * 0.5 + 2) fail(`${tag}: Blatt höher als die halbe Seite (${Math.round(h)})`);
    await page.getByTestId("reiter-signatur").click();
    await page.getByTestId("signaturleiste").waitFor();
    await snap(page, out, `${tag}-blatt-reiter`, `${tag} Blatt mit Reitern`);
    // Zurück schließt zuerst das Blatt
    await page.goBack();
    await page.waitForTimeout(150);
    if (await page.getByTestId("blatt").count()) fail(`${tag}: Zurück schließt das Blatt nicht`);
    if (!(await page.getByTestId("zug-ausfuehren").count())) fail(`${tag}: Zurück verlässt mit offenem Blatt die Fahrt`);
  } else {
    // Tastatur: Sprunglink, Ziel mit Pfeil und Leertaste, M springt zu den Maßnahmen
    await page.locator("body").click({ position: { x: 5, y: viewport.height - 5 } });
    await page.keyboard.press("ArrowUp");
    if (!(await page.getByTestId("ziel-cursor").count())) fail(`${tag}: Pfeiltaste zeigt keinen Zielrahmen`);
    await page.keyboard.press(" ");
    if ((await page.getByTestId("zug-ausfuehren").getAttribute("data-ziel")) !== "1") fail(`${tag}: Leertaste übernimmt das Ziel nicht`);
    await page.keyboard.press("m");
    if (!(await page.evaluate(() => !!document.activeElement?.closest('[data-testid="haltung"]')))) fail(`${tag}: M springt nicht zu den Maßnahmen`);
    await page.keyboard.press("Escape");
    const first = await page.evaluate(() => document.querySelector("a[href], button, input, select, textarea, summary")?.getAttribute("data-testid"));
    if (first !== "sprunglink") fail(`${tag}: erstes Bedienelement ist nicht der Sprunglink (${first})`);
    await page.getByTestId("sprunglink").focus();
    if (((await page.getByTestId("sprunglink").boundingBox())?.y ?? -1) < 0) fail(`${tag}: Sprunglink mit Fokus nicht sichtbar`);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(100);
    if (!(await page.evaluate(() => !!document.activeElement?.closest("#befehle")))) fail(`${tag}: Sprunglink führt nicht zu den Befehlen`);
    await page.locator("body").click({ position: { x: 5, y: viewport.height - 5 } });
  }
  // Einen Zug fahren, dann Zurück: Rückfrage „Fahrt bleibt gespeichert“
  await closeSheet(page);
  await page.getByTestId("zug-ausfuehren").click();
  await page.waitForTimeout(900);
  await page.goBack();
  await page.getByTestId("rueckfrage").waitFor();
  await snap(page, out, `${tag}-rueckfrage-zurueck`, `${tag} Rückfrage`);
  await page.getByTestId("rueckfrage-nein").click();
  if (!(await page.getByTestId("zug-ausfuehren").count())) fail(`${tag}: „Weiterfahren“ verlässt die Fahrt`);
  await page.goBack();
  await page.getByTestId("rueckfrage-ja").click();
  await page.getByTestId("fortsetzen").first().waitFor();
  // Neue Fahrt über der laufenden: Rückfrage
  await page.getByTestId("lagebrief").last().click();
  await page.getByTestId("rueckfrage").waitFor();
  await page.getByTestId("rueckfrage-nein").click();
  // Neuladen führt in die laufende Fahrt
  await page.reload();
  await page.getByTestId("zug-ausfuehren").waitFor({ timeout: 5000 }).catch(() => fail(`${tag}: Neuladen führt nicht in die laufende Fahrt`));
  // Farbsehschwäche-Modus in der Fahrt
  await page.evaluate(() => {
    const k = "signatur.einstellungen.v1";
    const s = JSON.parse(localStorage.getItem(k) ?? "{}");
    localStorage.setItem(k, JSON.stringify({ ...s, colorSafe: true }));
  });
  await page.reload();
  await page.getByTestId("zug-ausfuehren").waitFor();
  for (let t = 0; t < 6 && !(await page.getByTestId(mobile ? "warnung-kurz" : "warnung").count()); t++) {
    if (await page.getByTestId("nachbesprechung").count()) break;
    await page.getByRole("radio", { name: /Frei/ }).click();
    await page.getByTestId("zug-ausfuehren").click();
    await page.waitForTimeout(900);
  }
  if (mobile && (await page.getByTestId("lageband").count())) await page.getByTestId("lageband").getByTestId("kette").click();
  if (!mobile) await page.getByTestId("signatur-aufklappen").click();
  await page.waitForTimeout(200);
  await snap(page, out, `${tag}-farbsehschwaeche`, `${tag} Farbsehschwäche`);
  if (errors.length) fail(`${tag} Fahrt: Konsolenfehler: ${errors.join(" | ")}`);
  await ctx.close();
}

/** U-Boot: Batterie leer fahren, bis die Warnung (ab 6) erscheint; leere Batterie sperrt „Ausführen“ mit Grund. */
async function batterie(browser, base, out, tag, viewport) {
  const mobile = viewport.width < 600;
  const ctx = await vorbereiten(await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, colorScheme: "light" }));
  const page = await ctx.newPage();
  const errors = watch(page);
  await page.goto(base);
  await page.getByTestId("einfuehrung-nein").click();
  await page.getByTestId("schiff-uboot").click();
  await page.getByTestId("schauplatz-sund").click();
  await page.fill("#seed", "Tide-421");
  await page.getByTestId("lagebrief").last().click();
  await page.getByTestId("zur-ausruestung").click();
  await page.getByTestId("auslaufen").click();
  await page.getByTestId("tiefe").waitFor();
  let warned = false;
  for (let t = 0; t < 14 && !warned; t++) {
    if (await page.getByTestId("nachbesprechung").count()) break;
    const fast = page.getByRole("radio", { name: /Äußerste/ });
    if (await fast.isEnabled()) await fast.click();
    if (await page.locator('[data-testid="kopf-batterie"][data-schwach="1"]').count()) {
      warned = true;
      if (!(await page.getByTestId(mobile ? "warnung-kurz" : "warnung").count())) fail(`${tag}: Batterie schwach ohne Warnung`);
      if (mobile) await page.getByTestId("lageband").getByTestId("kette").click();
      await page.waitForTimeout(300);
      await snap(page, out, `${tag}-uboot-batterie-warnung`, `${tag} U-Boot Batterie`);
      break;
    }
    if (await page.getByTestId("zug-ausfuehren").isDisabled()) break;
    await pickTowardExit(page);
    await page.getByTestId("zug-ausfuehren").click();
    await page.waitForTimeout(900);
  }
  if (!warned) fail(`${tag}: U-Boot-Batterie nie schwach geworden`);
  if (errors.length) fail(`${tag} U-Boot: Konsolenfehler: ${errors.join(" | ")}`);
  await ctx.close();
}

export async function bedienungRuns(browser, base, out) {
  mkdirSync(out, { recursive: true });
  const handy = { width: 390, height: 844 };
  const pc = { width: 1280, height: 720 };
  await neuling(browser, base, out, "handy", handy);
  await neuling(browser, base, out, "pc", pc);
  await fahrt(browser, base, out, "handy", handy);
  await fahrt(browser, base, out, "pc", pc);
  await batterie(browser, base, out, "handy", handy);
  await batterie(browser, base, out, "pc", pc);
  console.log("Bedienung: Laufbahn-Sperren, Menü, Barrierefreiheit, Zurück-Taste, Rückfragen, Neuladen, Tastatur – fertig");
}
