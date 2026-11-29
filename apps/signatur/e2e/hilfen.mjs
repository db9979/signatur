// Gemeinsame Hilfen für die Durchspieltests: Fehler sammeln, Überlaufen prüfen, Bilder, Ziel wählen, Zug ausführen.
export const fail = (msg) => {
  console.error(`FEHLER: ${msg}`);
  process.exitCode = 1;
};

export async function noOverflow(page, where) {
  const [sw, w] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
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

/** Maßnahmen erreichbar machen: am Handy das Blatt öffnen. */
export async function openMeasures(page) {
  if ((await page.getByTestId("massnahmen").count()) && !(await page.getByTestId("blatt").count())) await page.getByTestId("massnahmen").click();
}
