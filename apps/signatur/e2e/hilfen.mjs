// Gemeinsame Hilfen für die Durchspieltests: Fehler sammeln, Überlaufen prüfen, Bilder, Ziel wählen, Zug ausführen.
export const fail = (msg) => {
  console.error(`FEHLER: ${msg}`);
  process.exitCode = 1;
};

export async function noOverflow(page, where) {
  // html und body schneiden waagerecht ab (overflow-x: clip) – zum Messen kurz aufheben, sonst bliebe Überlaufen unsichtbar
  const [sw, w] = await page.evaluate(() => {
    const els = [document.documentElement, document.body];
    const prev = els.map((e) => e.style.overflowX);
    for (const e of els) e.style.overflowX = "visible";
    const r = [document.documentElement.scrollWidth, window.innerWidth];
    els.forEach((e, i) => (e.style.overflowX = prev[i]));
    return r;
  });
  if (sw > w + 1) fail(`${where}: Seite ist breiter als das Fenster (${sw} > ${w})`);
}

export async function shot(page, out, name, where, full = true) {
  if (full) await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: full });
  await noOverflow(page, where);
}

export function watch(page) {
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  return errors;
}

/** Erreichbares Feld mit kürzestem Wasserweg zum Ausgang wählen (synthetischer Klick: wählt ohne Zoomschritt). */
export async function pickTowardExit(page) {
  const targets = await page.$$eval("polygon[data-reach]", (els) => els.map((e) => [e.getAttribute("data-hex"), Number(e.getAttribute("data-exit"))]));
  const best = targets.sort((a, b) => a[1] - b[1])[0];
  if (best) await page.locator(`polygon[data-hex="${best[0]}"]`).dispatchEvent("click");
  return !!best;
}

/** Ist die Aktionsleiste (Handy) da, liegt der Ausführen-Knopf nach den Einstellungen? */
export async function checkOrder(page, where) {
  const ok = await page.evaluate(() => {
    const go = document.querySelector('[data-testid="zug-ausfuehren"]');
    const speed = document.querySelector('[data-testid="fahrt"]');
    if (!go || !speed) return false;
    const after = !!(speed.compareDocumentPosition(go) & Node.DOCUMENT_POSITION_FOLLOWING);
    const g = go.getBoundingClientRect();
    const s = speed.getBoundingClientRect();
    return after && g.top >= s.top - 1;
  });
  if (!ok) fail(`${where}: Ausführen-Knopf liegt vor den Einstellungen`);
}

/** Maßnahmen erreichbar machen: am Handy das Blatt beim Reiter „Maßnahmen“ öffnen. */
export async function openMeasures(page) {
  if (!(await page.getByTestId("massnahmen").count())) return;
  if (await page.getByTestId("reiter-massnahmen").count()) await page.getByTestId("reiter-massnahmen").click();
  else await page.getByTestId("massnahmen").click();
}

/** Signatur und Risiko zeigen: am Handy Reiter „Signatur & Risiko“, am PC aufklappen. */
export async function openSignature(page) {
  if (await page.getByTestId("reiter-signatur").count()) return page.getByTestId("reiter-signatur").click();
  if (await page.getByTestId("blatt-griff").count()) return page.getByTestId("blatt-griff").click();
  if ((await page.getByTestId("signatur-aufklappen").count()) && (await page.getByTestId("signatur-aufklappen").getAttribute("aria-expanded")) !== "true") await page.getByTestId("signatur-aufklappen").click();
}

/** Blatt (Handy) schließen, falls offen. */
export async function closeSheet(page) {
  if (await page.getByTestId("blatt").count()) await page.getByTestId("blatt-schliessen").click();
}

/** Handy: Tafel über der Karte (Lage oder Auftrag) öffnen; am PC stehen Lage und Auftrag ohnehin in der Spalte. */
export async function openPanel(page, which) {
  const knob = which === "auftrag" ? "auftrag-plakette" : "lageband";
  if (!(await page.getByTestId(knob).count()) || (await page.getByTestId(`${which}-tafel`).count())) return;
  if (which === "auftrag") await page.getByTestId("auftrag-plakette").click();
  else await page.getByTestId("lageband").getByTestId("kette").click();
}

/** Offene Tafel schließen (Handy). */
export async function closePanel(page) {
  if (await page.getByTestId("tafel-schliessen").count()) await page.getByTestId("tafel-schliessen").click();
}

/** Liegt die Seite ganz im Fenster (kein senkrechtes Seiten-Scrollen)? */
export async function noPageScroll(page, where) {
  const [sh, h] = await page.evaluate(() => [document.scrollingElement.scrollHeight, window.innerHeight]);
  if (sh > h + 1) fail(`${where}: Seite scrollt senkrecht (${sh} > ${h})`);
}

/** Kurze Einführungen (0.8.1) und „Was ist neu“ als gesehen markieren, damit die Durchläufe nicht daran hängen bleiben
 *  (eigens geprüft in e2e/kurz.mjs). Als Init-Skript: ohne Bezüge nach außen. */
export function stillEinfuehrungen() {
  if (localStorage.getItem("signatur.einfuehrungen.v1")) return;
  const gesehen = Object.fromEntries(["uboot", "waffen", "ereignisse", "feldzug", "schnell", "jaeger", "gejagter", "ujagd", "gemeinsam"].map((k) => [k, 1]));
  localStorage.setItem("signatur.einfuehrungen.v1", JSON.stringify({ gesehen, neu: "99.0.0" }));
}

/** Alle neuen Browser-Kontexte ohne kurze Einführungen (Durchlauf gegen den Server). */
export function einfuehrungenStumm(browser) {
  const orig = browser.newContext.bind(browser);
  browser.newContext = async (o) => {
    const c = await orig(o);
    await c.addInitScript(stillEinfuehrungen);
    return c;
  };
}

/** Neues Gerät für die Durchspieltests: erfahrene Spielerin (Laufbahn „Alles freischalten“), freie Fahrt aufgeklappt.
 *  Gesperrte Inhalte prüft e2e/layout.mjs eigens (ohne diese Vorbereitung). */
export async function vorbereiten(ctx, { einfuehrungen = false } = {}) {
  if (!einfuehrungen) await ctx.addInitScript(stillEinfuehrungen);
  await ctx.addInitScript(() => {
    if (!localStorage.getItem("signatur.laufbahn.v1")) localStorage.setItem("signatur.laufbahn.v1", JSON.stringify({ allesFreischalten: true }));
    if (!localStorage.getItem("signatur.start.v1")) localStorage.setItem("signatur.start.v1", JSON.stringify({ offen: true }));
  });
  return ctx;
}

/** Auf die Rückmeldung des letzten Zugs warten (am Handy erst nach der Animation). */
export async function waitFeedback(page, ms = 4000) {
  await page
    .locator('[data-testid="rueckmeldung"], [data-testid="nachbesprechung"]')
    .first()
    .waitFor({ timeout: ms })
    .catch(() => {});
}

/** „Fahrt abbrechen“ im Menü samt Rückfrage. */
export async function abortRun(page) {
  await page.getByTestId("menue").click();
  await page.getByRole("button", { name: "Fahrt abbrechen" }).click();
  await page.getByTestId("rueckfrage-ja").click();
}
