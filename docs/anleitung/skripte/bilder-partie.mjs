// Fotos der Partien (Mehrspieler) mit Server, zwei Geräten je Partie (PC und Handy) wie apps/signatur/e2e/partie.mjs
// und partie-080.mjs: Jäger gegen Gejagten (Anlegen, Einladung, Aufstellung, Lagebrief, Züge beider Seiten,
// Scheinmeldung, Feuer frei, Fristablauf über die Uhr der Test-Hilfe, Nachbesprechung, Revanche, Partienliste),
// U-Boot gegen U-Jäger und Gemeinsam (bilder-partie-080.mjs), Admin „Partien“ mit gemeldeter Nachricht.
// Der Server läuft mit TEST_HILFEN=1 (Uhr vorstellen) und echter Zeit.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ADMIN, register, startServer } from "./bilder-server.mjs";
import { HANDY, PC } from "./bilder-hilfen.mjs";
import { gemeinsamBilder, ujagdBilder } from "./bilder-partie-080.mjs";

export const T = (id) => `[data-testid="${id}"]`;
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const stempel = () => new Date().toISOString().replace(/[:.]/g, "-");

export async function api(page, method, path, data) {
  const r = await page.request.fetch(path, { method, headers: { "X-Signatur": "1", "Content-Type": "application/json" }, data: data === undefined ? undefined : JSON.stringify(data) });
  return { status: r.status(), data: await r.json().catch(() => ({})) };
}

/** Neueste Mail einer Art (invite, turn, reminder, end) an `to` seit `after`: Text und Pfad der HTML-Fassung. */
export async function mail(data, to, kind, after = "") {
  const dir = join(data, "mails");
  const tag = to.replace(/[^a-z0-9@._-]/gi, "_");
  for (let i = 0; i < 60; i++) {
    let files = [];
    try {
      files = readdirSync(dir).filter((f) => f.endsWith(".txt") && f.includes(`-${kind}-${tag}`) && f > after).sort();
    } catch {
      /* noch keine Mail */
    }
    const f = files[files.length - 1];
    if (f) return { text: readFileSync(join(dir, f), "utf8"), html: join(dir, f.replace(/\.txt$/, ".html")) };
    await wait(150);
  }
  throw new Error(`keine Mail „${kind}“ an ${to}`);
}

/** Mittel der Aufstellung auf das `i`-te erlaubte Feld setzen. */
export async function setze(page, art, i = 0) {
  await page.getByTestId(`mittel-${art}`).click();
  await page.locator('polygon[data-testid="feld-waehlbar"]').nth(i).dispatchEvent("click");
}

/** Erreichbares Feld Richtung Ziel antippen (wie die Durchspieltests). */
export async function richtungZiel(page) {
  const targets = await page.$$eval("polygon[data-reach]", (els) => els.map((e) => [e.getAttribute("data-hex"), Number(e.getAttribute("data-exit"))]));
  const best = targets.sort((a, b) => a[1] - b[1])[0];
  if (best) await page.locator(`polygon[data-hex="${best[0]}"]`).dispatchEvent("click");
}

/** Schiff (oder U-Boot) zieht in der Fahrtansicht Richtung Ziel; reicht die Batterie nicht, andere Fahrt/Tiefe. */
export async function schiffZieht(page, base, id, prep = null) {
  await page.goto(`${base}/partie/${id}`);
  await page.getByTestId("karte").waitFor();
  if (await page.getByTestId("befehl-aendern").count()) return false;
  if (prep) await prep(page);
  await richtungZiel(page);
  for (const k of ["1", "q"]) {
    if (await page.getByTestId("zug-ausfuehren").first().isEnabled()) break;
    await page.keyboard.press(k);
    await richtungZiel(page);
  }
  await page.getByTestId("zug-ausfuehren").first().click();
  await page.locator(`${T("warte-auf-gegner")}, ${T("partie-nachbesprechung")}, ${T("partie-leiste")}`).first().waitFor();
  return true;
}

/** Partie anlegen (Einladung per Kapitänsname), Mail-Link beim Eingeladenen öffnen und annehmen; liefert die Partie-ID. */
export async function einladen(album, a, b, srv, bName, bMail, opts) {
  const t0 = stempel();
  await a.goto(`${srv.base}/partien`);
  await a.getByTestId("partie-neu").click();
  await a.getByTestId("partie-art").getByRole("radio", { name: opts.art }).click();
  await a.getByTestId("gegner-name").fill(bName);
  if (opts.mission) await a.getByTestId("partie-mission").getByRole("radio", { name: opts.mission }).click();
  await a.getByTestId("partie-rolle").getByRole("radio", { name: opts.rolle }).click();
  await a.getByTestId("partie-ort").getByRole("radio", { name: "Kalvarsund" }).click();
  if (opts.fotoAnlegen)
    await album.foto(a, opts.fotoAnlegen, {
      voll: true,
      marks: [
        ["art", T("partie-art")],
        ["einladen", T("einladen-art")],
        ["gegner", T("gegner-name")],
        ["stufe", T("partie-stufe")],
        ...(opts.mission ? [["mission", T("partie-mission")]] : []),
        ["frist", T("partie-frist")],
        ["rolle", T("partie-rolle")],
        ["ort", T("partie-ort")],
        ["senden", T("partie-anlegen-senden")],
      ],
    });
  await a.getByTestId("partie-anlegen-senden").click();
  await a.getByTestId("einladung-code-anzeige").waitFor();
  if (opts.fotoVerschickt) await album.foto(a, opts.fotoVerschickt, { voll: true, marks: [["code", T("einladung-code-anzeige")], ["link", T("einladung-link")], ["teilen", T("einladung-teilen")]] });
  const inv = await mail(srv.data, bMail, "invite", t0);
  const link = /(https?:\/\/[^\s]+\/einladung\/[A-Z0-9]{6})/.exec(inv.text)?.[1];
  if (!link) throw new Error("kein Einladungslink in der Mail");
  await b.goto(link.replace(/^https?:\/\/[^/]+/, srv.base));
  await b.getByTestId("einladung-annehmen").waitFor();
  if (opts.fotoEinladung) await album.foto(b, opts.fotoEinladung, { marks: [["rolle", T("einladung-rolle")], ["annehmen", T("einladung-annehmen")], ["ablehnen", T("einladung-ablehnen")]] });
  await b.getByTestId("einladung-annehmen").click();
  await wait(400);
  const list = (await api(b, "GET", `${srv.base}/api/partien`)).data.partien;
  const id = Number(list.find((p) => p.art === opts.key && p.status === "laufend")?.id);
  if (!id) throw new Error("keine Partie-ID");
  return id;
}

/** Zwei angemeldete Spieler (PC und Handy) für eine Szene; Namen beim zweiten Versuch mit Ziffer. */
export async function zweiSpieler(album, browser, srv, code, [a, b]) {
  const n = (album.zaehler = (album.zaehler ?? 0) + 1);
  const sfx = n > 3 ? ` ${n}` : "";
  const A = await album.geraet(browser, PC, { uhr: false });
  const B = await album.geraet(browser, HANDY, { uhr: false });
  const aName = `${a}${sfx}`;
  const bName = `${b}${sfx}`;
  const aMail = `${a.toLowerCase().replace(/[^a-z]/g, "")}${n}@example.org`;
  const bMail = `${b.toLowerCase().replace(/[^a-z]/g, "")}${n}@example.org`;
  await register(A.page, srv, aMail, aName, code);
  await register(B.page, srv, bMail, bName, code);
  return { A, B, aName, bName, aMail, bMail };
}

/** HTML-Fassung einer Mail am Handy zeigen und fotografieren. */
async function mailFoto(album, ctx, file, name) {
  const page = await ctx.newPage();
  page.mobile = true;
  await page.setContent(readFileSync(file, "utf8"), { waitUntil: "load" });
  await album.foto(page, name, { voll: true });
  await page.close();
}

async function jaegerOeffnen(j, base, id) {
  await j.goto(`${base}/partie/${id}`);
  await j.locator(`${T("jaeger-zug")}, ${T("partie-nachbesprechung")}`).first().waitFor();
  return (await j.getByTestId("partie-nachbesprechung").count()) === 0;
}

async function feuerFrei(j, album, foto) {
  for (const side of ["kueste", "uboot-1"]) {
    const b = j.getByTestId(`feuer-${side}`);
    if ((await b.count()) && (await b.isEnabled())) {
      await b.click();
      if (foto && !album.bilder["feuer-rueckfrage-pc"]) await album.foto(j, "feuer-rueckfrage-pc", { marks: [["rueckfrage", T("rueckfrage")], ["ja", T("rueckfrage-ja")]] });
      await j.getByTestId("rueckfrage-ja").click();
    }
  }
}

async function jagd(album, browser, srv, code) {
  const { A, B, bName, aMail, bMail } = await zweiSpieler(album, browser, srv, code, ["Hai", "Hering"]);
  const j = A.page;
  const g = B.page;
  const base = srv.base;
  await j.goto(`${base}/partien`);
  await j.getByTestId("partien").waitFor();
  const id = await einladen(album, j, g, srv, bName, bMail, { art: /Jäger gegen Gejagten/, rolle: /Jäger/, key: "jagd", fotoAnlegen: "partie-anlegen-pc", fotoVerschickt: "einladung-verschickt-pc", fotoEinladung: "einladung-handy" });

  // Aufstellung des Jägers (PC)
  await j.goto(`${base}/partie/${id}`);
  await j.getByTestId("aufstellung").waitFor();
  await j.getByTestId("mittel-kuestenradar").click();
  await album.foto(j, "aufstellung-platz-pc", { marks: [["katalog", T("katalog")], ["platz", T("platzregel")], ["karte", T("aufstellung-karte")], ["punkte", T("aufstellung-punkte")]] });
  await setze(j, "kuestenradar", 3);
  await setze(j, "batterie", 6);
  await setze(j, "schnellboot", 12);
  await setze(j, "peilstation", 9);
  await setze(j, "fischer", 20);
  await setze(j, "minenfeld", 0);
  if (await j.getByTestId("minenfeld-fertig").count()) await j.getByTestId("minenfeld-fertig").click();
  await album.foto(j, "aufstellung-pc", { marks: [["punkte", T("aufstellung-punkte")], ["senden", T("aufstellung-senden")]] });
  await j.getByTestId("aufstellung-senden").click();
  await j.getByTestId("rueckfrage-ja").click();
  await j.getByTestId("partie-warten").waitFor();

  // Gejagter: Lagebrief, Schiff, Ausrüstung (Handy)
  await g.goto(`${base}/partie/${id}`);
  await g.getByTestId("lagebrief-text").waitFor();
  await album.foto(g, "partie-lagebrief-handy", { oben: T("lagebrief-text"), marks: [["text", T("lagebrief-text")], ["weiter", T("zur-ausruestung")]] });
  await g.getByTestId("zur-ausruestung").click();
  await g.getByTestId("schiffswahl").waitFor();
  await g.getByTestId("schiff-fregatte").click();
  await album.foto(g, "schiffswahl-handy", { marks: [["wahl", T("schiffswahl")], ["weiter", T("weiter-ausruestung")]] });
  await g.getByTestId("weiter-ausruestung").click();
  await g.getByTestId("auslaufen").click();
  await g.getByTestId("karte").waitFor();

  for (let zug = 1; zug <= 3; zug++) {
    await schiffZieht(g, base, id);
    await g.getByTestId("warte-auf-gegner").waitFor();
    if (zug === 1) await album.foto(g, "warte-auf-gegner-handy", { marks: [["warte", T("warte-auf-gegner")], ["aendern", T("befehl-aendern")]] });
    await jaegerOeffnen(j, base, id);
    if (zug === 1) {
      await album.foto(j, "jaeger-zug-pc", { marks: [["lage", T("jaeger-lage")], ["karte", T("jaeger-karte")], ["befehle", T("jaeger-befehle")], ["bp", T("bp")], ["abgeben", T("befehle-abgeben")]] });
      await j.locator('[data-testid^="einheit-schnellboot"]').first().locator("button").first().click();
      await j.getByTestId("bewegen").click();
      await j.locator('polygon[data-testid="feld-waehlbar"]').first().dispatchEvent("click");
      await j.getByTestId("schein").click();
      await album.foto(j, "jaeger-befehle-pc", { element: T("jaeger-befehle"), marks: [["sensor", T("sensor-schalter")], ["bewegen", T("bewegen-aufheben")], ["schein", T("schein")], ["vorlage", T("schein-vorlage")], ["bp", T("bp")]] });
    }
    await feuerFrei(j, album, true);
    await j.getByTestId("befehle-abgeben").click();
    await j.locator(`${T("jaeger-zug")}, ${T("partie-nachbesprechung")}`).first().waitFor();
    if ((await api(g, "GET", `${base}/api/partien/${id}`)).data.status === "beendet") break;
  }
  await g.goto(`${base}/partie/${id}`);
  await g.getByTestId("karte").waitFor();
  await album.foto(g, "gejagter-fahrt-handy", { marks: [["karte", T("karte")], ["kette", T("kette")], ["ausfuehren", T("zug-ausfuehren")]] });

  // Frist: der Gejagte gibt ab, der Jäger nicht – Uhr vorstellen (Erinnerung, dann übernimmt die KI)
  if ((await api(g, "GET", `${base}/api/partien/${id}`)).data.status === "laufend") {
    const t1 = stempel();
    await schiffZieht(g, base, id);
    const r = await api(j, "POST", `${base}/api/test/uhr`, { minuten: 22 * 60 + 30 });
    if (r.status !== 200) throw new Error(`Test-Hilfe Uhr fehlt (${r.status})`);
    const erinnerung = await mail(srv.data, aMail, "reminder", t1);
    await mailFoto(album, A.ctx, erinnerung.html, "mail-erinnerung");
    await api(j, "POST", `${base}/api/test/uhr`, { minuten: 120 });
    const dran = await mail(srv.data, bMail, "turn", t1);
    await mailFoto(album, B.ctx, dran.html, "mail-du-bist-dran");
    await jaegerOeffnen(j, base, id);
    await j.getByTestId("jaeger-meldungen").waitFor();
    await album.foto(j, "jaeger-frist-pc", { element: T("jaeger-meldungen") });
  }

  for (let i = 0; i < 24; i++) {
    const v = (await api(g, "GET", `${base}/api/partien/${id}`)).data;
    if (v.status === "beendet") break;
    if (!v.abgegeben) await schiffZieht(g, base, id);
    if (await jaegerOeffnen(j, base, id)) {
      await feuerFrei(j, album, true);
      if (await j.getByTestId("befehle-abgeben").count()) await j.getByTestId("befehle-abgeben").click();
      await wait(300);
    }
  }
  if ((await api(g, "GET", `${base}/api/partien/${id}`)).data.status !== "beendet") throw new Error("Partie nicht zu Ende gespielt");

  // Nachbesprechung beider Seiten
  await g.goto(`${base}/partie/${id}`);
  await g.getByTestId("partie-nachbesprechung").waitFor();
  await album.foto(g, "partie-nb-handy", { voll: true, marks: [["ergebnis", T("partie-ergebnis")], ["wertung", T("wertung-beide")], ["sicht", T("sicht-umschalter")]] });
  await g.getByTestId("sicht-umschalter").getByRole("radio", { name: /Lagebild des Jägers/ }).click();
  await g.getByTestId("nb-jaeger-karte").waitFor();
  await album.foto(g, "partie-nb-jaeger-handy", { marks: [["karte", T("nb-jaeger-karte")]] });
  await j.goto(`${base}/partie/${id}`);
  await j.getByTestId("partie-nachbesprechung").waitFor();
  await album.foto(j, "partie-nb-pc", { marks: [["ergebnis", T("partie-ergebnis")], ["wertung", T("wertung-beide")], ["revanche", T("revanche")]] });

  // Revanche mit getauschten Rollen
  await j.getByTestId("revanche").click();
  await j.getByTestId("revanche-gesendet").waitFor();
  await g.goto(`${base}/partie/${id}`);
  await g.getByTestId("revanche-annehmen").click();
  await g.getByTestId("aufstellung").waitFor();
  await album.foto(g, "revanche-aufstellung-handy", { marks: [["punkte", T("aufstellung-punkte")], ["katalog", T("katalog")]] });

  // Partienliste
  await j.goto(`${base}/partien`);
  await j.getByTestId("gruppe-beendet").waitFor();
  await album.foto(j, "partien-pc", { voll: true, marks: [["neu", T("partie-neu")], ["code", T("einladung-code")], ["wartet", T("gruppe-wartet")], ["beendet", T("gruppe-beendet")], ["bestenliste", T("partien-bestenliste")]] });
  await g.goto(`${base}/partien`);
  await g.getByTestId("gruppe-am-zug").waitFor();
  await album.foto(g, "partien-handy", { marks: [["amzug", T("gruppe-am-zug")], ["neu", T("partie-neu")]] });
}

export async function partiebilder(album, browser) {
  const srv = await startServer(18094, { env: { TEST_HILFEN: "1" } });
  try {
    const adm = await album.geraet(browser, PC, { uhr: false, bleibt: true });
    await register(adm.page, srv, ADMIN, "Admiral", null);
    const code = (await api(adm.page, "POST", `${srv.base}/api/admin/einladungen`, { anzahl: 30, tage: 7, notiz: "Anleitung" })).data.code;
    if (!code) throw new Error("kein Einladungscode");
    await album.szene("Partie: Jäger gegen Gejagten", () => jagd(album, browser, srv, code));
    await album.szene("Partie: U-Boot gegen U-Jäger", () => ujagdBilder(album, browser, srv, code));
    await album.szene("Partie: Gemeinsam", () => gemeinsamBilder(album, browser, srv, code));
    await album.szene("Admin: Partien und Nachrichten", async () => {
      const a = adm.page;
      await a.goto(`${srv.base}/konto`);
      await a.getByTestId("admin-oeffnen").click();
      await a.getByRole("radio", { name: "Partien" }).click();
      await a.getByTestId("admin-partien").waitFor();
      await a.getByTestId("admin-nachrichten").waitFor();
      await album.foto(a, "admin-partien-pc", {
        voll: true,
        marks: [
          ["partien", T("admin-partien")],
          ["abbrechen", T("partie-abbrechen")],
          ["gemeldet", T("gemeldete-nachricht")],
          ["entfernen", T("nachricht-entfernen")],
          ["behalten", T("nachricht-behalten")],
        ],
      });
    });
    await adm.ctx.close();
  } finally {
    srv.stop();
  }
}
