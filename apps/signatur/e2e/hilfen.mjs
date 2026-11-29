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

/** Maßnahmen erreichbar machen: am Handy das Blatt öffnen. */
export async function openMeasures(page) {
  if ((await page.getByTestId("massnahmen").count()) && !(await page.getByTestId("blatt").count())) await page.getByTestId("massnahmen").click();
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
