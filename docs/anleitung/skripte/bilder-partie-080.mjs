// Fotos der Partien 0.8.0 (wie apps/signatur/e2e/partie-080.mjs): U-Boot gegen U-Jäger (Aufstellung aus dem
// U-Jagd-Katalog, aktives Sonar, Tauchpunkt, Bojenfeld, Fahrt des U-Boots, Nachbesprechung) und Gemeinsam gegen die KI
// (Geleitschutz am PC, Partner im U-Boot am Handy: Partner auf der Karte, Datenlink, Fla-Schirm, Funk, Melden,
// Nachbesprechung mit gemeinsamer Wertung, Bestenlisten je Art). Aufgerufen aus bilder-partie.mjs.
import { T, api, einladen, schiffZieht, setze, wait, zweiSpieler } from "./bilder-partie.mjs";

export async function ujagdBilder(album, browser, srv, code) {
  const base = srv.base;
  const { A, B, bName, bMail } = await zweiSpieler(album, browser, srv, code, ["Orca", "Wal"]);
  const j = A.page;
  const u = B.page;
  const id = await einladen(album, j, u, srv, bName, bMail, { art: /U-Boot gegen U-Jäger/, mission: /Durchbruch getaucht/, rolle: /U-Jäger/, key: "ujagd" });

  await j.goto(`${base}/partie/${id}`);
  await j.getByTestId("aufstellung").waitFor();
  await setze(j, "ujagdfregatte", 8);
  await setze(j, "ujagdheli", 4);
  await setze(j, "aufklaerer", 2);
  await album.foto(j, "ujagd-aufstellung-pc", { marks: [["katalog", T("katalog")], ["punkte", T("aufstellung-punkte")], ["senden", T("aufstellung-senden")]] });
  await j.getByTestId("aufstellung-senden").click();
  await j.getByTestId("rueckfrage-ja").click();
  await j.getByTestId("partie-warten").waitFor();

  await u.goto(`${base}/partie/${id}`);
  await u.getByTestId("lagebrief-text").waitFor();
  await u.getByTestId("zur-ausruestung").click();
  await u.getByTestId("schiff-uboot").click();
  await u.getByTestId("weiter-ausruestung").click();
  await u.getByTestId("auslaufen").click();
  await u.getByTestId("karte").waitFor();

  let bojen = false;
  let gepingt = false;
  for (let i = 0; i < 30; i++) {
    let v = (await api(u, "GET", `${base}/api/partien/${id}`)).data;
    if (v.status === "beendet") break;
    if (gepingt && !album.bilder["ujagd-uboot-handy"]) {
      await u.goto(`${base}/partie/${id}`);
      await u.getByTestId("karte").waitFor();
      await album.foto(u, "ujagd-uboot-handy", { marks: [["karte", T("karte")], ["kette", T("kette")]] });
    }
    if (!v.abgegeben) await schiffZieht(u, base, id);
    v = (await api(u, "GET", `${base}/api/partien/${id}`)).data;
    if (v.status === "beendet") break;
    await j.goto(`${base}/partie/${id}`);
    await j.locator(`${T("jaeger-zug")}, ${T("partie-nachbesprechung")}`).first().waitFor();
    if (await j.getByTestId("partie-nachbesprechung").count()) break;
    const fr = j.locator('[data-testid^="einheit-ujagdfregatte"]').first();
    if (await fr.count()) {
      await fr.locator("button").first().click();
      const chip = j.getByTestId("aktivsonar");
      if (v.zug % 2 === 1 && (await chip.count())) {
        await chip.click();
        gepingt = true;
      }
      if (v.zug === 1) {
        await j.getByTestId("bewegen").click();
        await j.locator('polygon[data-testid="feld-waehlbar"]').first().dispatchEvent("click");
        await album.foto(j, "ujagd-jaeger-pc", { marks: [["einheit", '[data-testid^="einheit-ujagdfregatte"]'], ["sonar", T("aktivsonar")], ["bewegen", T("bewegen-aufheben")], ["bp", T("bp")]] });
      }
    }
    const heli = j.locator('[data-testid^="einheit-ujagdheli"]').first();
    if (v.zug >= 2 && (await heli.count())) {
      await heli.locator("button").first().click();
      const t = j.getByTestId("bewegen");
      if ((await t.count()) && (await t.isEnabled())) {
        await t.click();
        await j.locator('polygon[data-testid="feld-waehlbar"]').nth(3).dispatchEvent("click");
        if (!album.bilder["ujagd-tauchpunkt-pc"]) await album.foto(j, "ujagd-tauchpunkt-pc", { marks: [["einheit", '[data-testid^="einheit-ujagdheli"]'], ["aufheben", T("bewegen-aufheben")]] });
      }
    }
    const air = j.locator('[data-testid^="einheit-aufklaerer"]').first();
    if (!bojen && (await air.count())) {
      await air.locator("button").first().click();
      const bb = j.getByTestId("bojen");
      if ((await bb.count()) && (await bb.isEnabled())) {
        await bb.click();
        await j.locator('polygon[data-testid="feld-waehlbar"]').first().dispatchEvent("click");
        bojen = true;
        await album.foto(j, "ujagd-bojen-pc", { marks: [["einheit", '[data-testid^="einheit-aufklaerer"]'], ["bojen", T("bojen-aufheben")]] });
      }
    }
    const f = j.getByTestId("feuer-kueste");
    if ((await f.count()) && (await f.isEnabled())) {
      await f.click();
      await j.getByTestId("rueckfrage-ja").click();
    }
    if (await j.getByTestId("befehle-abgeben").count()) await j.getByTestId("befehle-abgeben").click();
    await wait(200);
  }
  if ((await api(u, "GET", `${base}/api/partien/${id}`)).data.status !== "beendet") throw new Error("U-Jagd nicht zu Ende gespielt");
  await u.goto(`${base}/partie/${id}`);
  await u.getByTestId("partie-nachbesprechung").waitFor();
  await album.foto(u, "ujagd-nb-handy", { voll: true, marks: [["ergebnis", T("partie-ergebnis")], ["wertung", T("wertung-beide")]] });
}

export async function gemeinsamBilder(album, browser, srv, code) {
  const base = srv.base;
  const { A, B, bName, bMail } = await zweiSpieler(album, browser, srv, code, ["Möwe", "Delfin"]);
  const g = A.page;
  const p = B.page;
  const id = await einladen(album, g, p, srv, bName, bMail, { art: /Gemeinsam gegen die KI/, mission: /^Geleit/, rolle: /Geleitschutz/, key: "gemeinsam", fotoAnlegen: "gemeinsam-anlegen-pc" });

  await p.goto(`${base}/partie/${id}`);
  await p.getByTestId("lagebrief-text").waitFor();
  await p.getByTestId("zur-ausruestung").click();
  await p.getByTestId("schiff-uboot").click();
  await p.getByTestId("weiter-ausruestung").click();
  await p.getByTestId("auslaufen").click();
  await p.getByTestId("partie-warten").waitFor();
  await g.goto(`${base}/partie/${id}`);
  await g.getByTestId("lagebrief-text").waitFor();
  await g.getByTestId("zur-ausruestung").click();
  await g.getByTestId("schiff-fregatte").click();
  await g.getByTestId("weiter-ausruestung").click();
  await g.getByTestId("auslaufen").click();
  await g.getByTestId("karte").waitFor();
  await g.getByTestId("partner-status").waitFor();
  await g.getByTestId("datenlink").click();
  await g.getByTestId("vorlage-fla").click();
  await g.getByTestId("nachricht").first().waitFor();
  await album.foto(g, "gemeinsam-pc", {
    marks: [
      ["partner", T("partner-schiff")],
      ["status", T("partner-status")],
      ["datenlink", T("datenlink")],
      ["schirm", T("fla-schirm-schalter")],
      ["funk", T("nachrichten")],
    ],
  });

  await p.goto(`${base}/partie/${id}`);
  await p.getByTestId("karte").waitFor();
  await album.foto(p, "gemeinsam-handy", { marks: [["partner", T("partner-schiff")], ["leiste", T("partner-leiste-knopf")]] });
  await p.getByTestId("partner-leiste-knopf").click();
  await p.getByTestId("partner-leiste").waitFor();
  await p.getByTestId("datenlink").click();
  await p.getByTestId("nachricht-text").fill("Komme längsseits, siehe www.example.com");
  await p.getByTestId("nachricht-senden").click();
  await p.locator(T("nachricht"), { hasText: "längsseits" }).waitFor();
  await album.foto(p, "gemeinsam-leiste-handy", { marks: [["datenlink", T("datenlink")], ["liste", T("nachrichten-liste")], ["melden", T("nachricht-melden")], ["text", T("nachricht-text")]] });
  await p.getByTestId("nachricht-melden").first().click();
  await p.getByTestId("rueckfrage-ja").click();
  await p.locator(T("nachricht"), { hasText: "gemeldet" }).first().waitFor();
  await p.getByRole("button", { name: "Leiste schließen" }).click();

  const linkAn = (handy) => async (page) => {
    if (handy) await page.getByTestId("partner-leiste-knopf").click();
    const chip = page.getByTestId("datenlink");
    if ((await chip.count()) && (await chip.isEnabled()) && /aus/.test((await chip.textContent()) ?? "")) await chip.click();
    if (handy) await page.getByRole("button", { name: "Leiste schließen" }).click();
  };
  for (let i = 0; i < 40; i++) {
    let v = (await api(g, "GET", `${base}/api/partien/${id}`)).data;
    if (v.status === "beendet") break;
    if (v.amZug && !v.abgegeben) await schiffZieht(g, base, id, v.zug <= 3 ? linkAn(false) : null);
    v = (await api(p, "GET", `${base}/api/partien/${id}`)).data;
    if (v.status === "beendet") break;
    if (v.amZug && !v.abgegeben) await schiffZieht(p, base, id, v.zug <= 3 ? linkAn(true) : null);
    const w = (await api(g, "GET", `${base}/api/partien/${id}`)).data;
    if (w.status === "laufend" && w.gemeinsam?.link && !album.bilder["gemeinsam-datenlink-pc"]) {
      await g.goto(`${base}/partie/${id}`);
      await g.getByTestId("karte").waitFor();
      await album.foto(g, "gemeinsam-datenlink-pc", { marks: [["stand", T("datenlink-stand")], ["schirm", T("schirm-stand")], ["karte", T("karte")]] });
    }
  }
  if ((await api(p, "GET", `${base}/api/partien/${id}`)).data.status !== "beendet") throw new Error("Gemeinsam nicht zu Ende gespielt");
  await g.goto(`${base}/partie/${id}`);
  await g.getByTestId("partie-nachbesprechung").waitFor();
  await album.foto(g, "gemeinsam-nb-pc", { voll: true, marks: [["ergebnis", T("partie-ergebnis")], ["wertung", T("wertung-gemeinsam")], ["summe", T("wertung-summe")], ["zuege", T("gemeinsam-zuege")]] });

  // Bestenlisten je Art (Partienliste)
  await g.goto(`${base}/partien`);
  await g.getByTestId("partien-bestenliste").waitFor();
  await g.getByTestId("bestenliste-art").getByRole("radio", { name: /Jäger gegen Gejagten/ }).click();
  await wait(400);
  await album.foto(g, "partien-bestenliste", { element: T("partien-bestenliste"), marks: [["art", T("bestenliste-art")]] });
}
