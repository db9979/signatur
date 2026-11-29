// Hilfen für die Bildschirmfotos der Anleitung: feste Geräte (Handy 390×844, PC 1440×900, Pixeldichte 2), feste
// Uhrzeit, Foto mit Markierungen (Rahmen der markierten Elemente werden für die nummerierten Overlays gespeichert),
// fehlertolerant: Fehlt nach einem Umbau der Oberfläche ein Element, fehlt nur dieses Bild bzw. diese Markierung.
import { writeFileSync } from "node:fs";
import { join } from "node:path";

export const HANDY = { width: 390, height: 844 };
export const PC = { width: 1440, height: 900 };
/** Feste Zeit für alle Fotos (Tagesfahrt am 9.12.2026: Korvette, Normal, Inselkette, Durchbruch). */
export const UHR = new Date("2026-12-09T10:00:00+01:00");

export class Fotoalbum {
  constructor(dir) {
    this.dir = dir;
    this.bilder = {};
    this.fehler = [];
    this.offen = [];
  }

  /** Neues Gerät; `einstellungen` landet vor dem ersten Laden im Speicher des Spiels. */
  async geraet(browser, vp, { uhr = true, einstellungen = { introSeen: true, theme: "light" }, bewegung = "reduce", stand = null, bleibt = false } = {}) {
    const mobile = vp.width < 600;
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, colorScheme: "light", reducedMotion: bewegung, locale: "de-DE", timezoneId: "Europe/Berlin" });
    if (uhr) await ctx.clock.setFixedTime(UHR);
    await ctx.addInitScript(
      ([e, g]) => {
        if (sessionStorage.getItem("anleitung-geladen")) return;
        sessionStorage.setItem("anleitung-geladen", "1");
        if (e) localStorage.setItem("signatur.einstellungen.v1", JSON.stringify(e));
        if (g) localStorage.setItem("signatur.stand.v1", g);
      },
      [einstellungen, stand],
    );
    const page = await ctx.newPage();
    page.mobile = mobile;
    if (!bleibt) this.offen.push(ctx);
    return { ctx, page };
  }

  /**
   * Foto aufnehmen. marks: [[id, selector], …] – Reihenfolge = Nummerierung im Bild. element: nur dieses Element
   * (Ausschnitt), sonst der sichtbare Bildschirm.
   */
  async foto(page, name, { marks = [], element = null, art = null, pause = 250, voll = false } = {}) {
    try {
      await page.waitForTimeout(pause);
      let clip = { x: 0, y: 0, width: page.viewportSize().width, height: page.viewportSize().height };
      let altesFenster = null;
      if (voll) {
        // ganze Seite (oben beginnend), höchstens 1,5 Bildschirmhöhen
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(100);
        const h = await page.evaluate(() => document.documentElement.scrollHeight);
        clip.height = Math.min(h, Math.round(clip.height * 1.5));
      }
      let target = null;
      if (element) {
        target = page.locator(element).first();
        // mittig ins Bild holen: oben klebt sonst die feste Kopfzeile darüber
        await target.evaluate((e) => e.scrollIntoView({ block: "center" }));
        await page.waitForTimeout(150);
        let b = await target.boundingBox();
        if (!b) throw new Error(`Ausschnitt ${element} nicht sichtbar`);
        if (b.height > clip.height - 120) {
          // höher als der Bildschirm: Fenster für dieses Bild vergrößern (Kopfzeile bleibt so an ihrem Platz)
          altesFenster = page.viewportSize();
          await page.setViewportSize({ width: altesFenster.width, height: Math.ceil(b.height + 200) });
          await target.evaluate((e) => e.scrollIntoView({ block: "center" }));
          await page.waitForTimeout(200);
          b = (await target.boundingBox()) ?? b;
        }
        clip = { x: b.x, y: b.y, width: b.width, height: b.height };
        // feste Kopfzeile des Spiels nicht mit abbilden
        const kopf = await target.evaluate((e) => {
          const h = document.querySelector("header");
          return h && !h.contains(e) && getComputedStyle(h).position !== "static" ? h.getBoundingClientRect().bottom : 0;
        });
        if (clip.y < kopf) {
          clip.height -= kopf - clip.y;
          clip.y = kopf;
        }
      }
      const datei = `${name}.jpg`;
      const opts = { path: join(this.dir, datei), type: "jpeg", quality: 84 };
      const vp = page.viewportSize();
      const passt = target && clip.y >= 0 && clip.y + clip.height <= vp.height;
      if (passt) await page.screenshot({ ...opts, clip });
      else if (target) await target.screenshot(opts);
      else if (voll) await page.screenshot({ ...opts, fullPage: true, clip });
      else await page.screenshot(opts);
      const marken = [];
      for (const [id, sel] of marks) {
        const loc = page.locator(sel).first();
        if (!(await loc.count())) {
          this.fehler.push(`${name}: Markierung „${id}“ (${sel}) nicht gefunden`);
          continue;
        }
        const b = await loc.boundingBox();
        if (!b) continue;
        const x = Math.max(0, b.x - clip.x);
        const y = Math.max(0, b.y - clip.y);
        const w = Math.min(clip.width, b.x - clip.x + b.width) - x;
        const h = Math.min(clip.height, b.y - clip.y + b.height) - y;
        if (w < 4 || h < 4) {
          this.fehler.push(`${name}: Markierung „${id}“ liegt außerhalb des Bildes`);
          continue;
        }
        marken.push({ id, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
      }
      if (altesFenster) await page.setViewportSize(altesFenster);
      this.bilder[name] = { datei, w: Math.round(clip.width), h: Math.round(clip.height), art: art ?? (element ? "ausschnitt" : page.mobile ? "handy" : "pc"), marken };
      console.log(`  Bild ${name}${marken.length ? ` (${marken.length} Markierungen)` : ""}`);
    } catch (e) {
      this.fehler.push(`${name}: ${String(e).split("\n")[0]}`);
    }
  }

  /** Eine Szene ausführen (bei einem Fehler ein zweites Mal); Fehler kosten nur die Bilder dieser Szene. */
  async szene(titel, fn) {
    for (const versuch of [1, 2]) {
      console.log(`Szene: ${titel}${versuch > 1 ? " (zweiter Versuch)" : ""}`);
      try {
        await fn();
        return;
      } catch (e) {
        if (versuch === 2) this.fehler.push(`Szene „${titel}“ abgebrochen: ${String(e).split("\n")[0]}`);
      } finally {
        // offene Geräte dieser Szene schließen (auch nach einem Fehler)
        for (const c of this.offen.splice(0)) await c.close().catch(() => undefined);
      }
    }
  }

  speichern() {
    writeFileSync(join(this.dir, "bilder.json"), JSON.stringify(this.bilder, null, 1));
    for (const f of this.fehler) console.warn(`  Hinweis: ${f}`);
    console.log(`${Object.keys(this.bilder).length} Bilder, ${this.fehler.length} Hinweise.`);
  }
}

/** Ein erreichbares Feld Richtung Ziel antippen (synthetischer Klick, wie die Durchspieltests). */
export async function zielWaehlen(page) {
  const targets = await page.$$eval("polygon[data-reach]", (els) => els.map((e) => [e.getAttribute("data-hex"), Number(e.getAttribute("data-exit"))]));
  const best = targets.sort((a, b) => a[1] - b[1])[0];
  if (best) await page.locator(`polygon[data-hex="${best[0]}"]`).dispatchEvent("click");
  return !!best;
}

export async function radio(page, name) {
  const r = page.getByRole("radio", { name }).first();
  if ((await r.count()) && (await r.isEnabled())) await r.click();
}

export async function blattZu(page) {
  if (await page.getByTestId("blatt").count()) await page.getByTestId("blatt-griff").click();
}

export async function blattAuf(page) {
  if ((await page.getByTestId("massnahmen").count()) && !(await page.getByTestId("blatt").count())) await page.getByTestId("massnahmen").click();
}

/** Freie Fahrt wählen und den Lagebrief öffnen. */
export async function freieFahrt(page, { ship = "korvette", theater = "sund", mission = "durchbruch", seed, diff = null }) {
  await page.getByTestId(`schiff-${ship}`).click();
  await page.getByTestId(`schauplatz-${theater}`).click();
  await page.getByTestId(`mission-${mission}`).click();
  if (diff) await page.getByTestId("schwierigkeit").getByRole("radio", { name: new RegExp(diff, "i") }).click();
  await page.fill("#seed", seed);
  await page.getByTestId("lagebrief").click();
  await page.getByTestId("lagebrief-text").waitFor();
}

/** Einen Zug fahren: Haltung einstellen (each), Ziel wählen, ausführen. */
export async function zug(page, each) {
  if (each) await each();
  await blattZu(page);
  await zielWaehlen(page);
  await page.getByTestId("zug-ausfuehren").click();
  await page.waitForTimeout(120);
}

/** Bis zur Nachbesprechung fahren. */
export async function bisZumEnde(page, max, each) {
  for (let t = 1; t <= max; t++) {
    if (await page.getByTestId("nachbesprechung").count()) return;
    await zug(page, each);
  }
  await page.getByTestId("nachbesprechung").waitFor({ timeout: 8000 });
}
