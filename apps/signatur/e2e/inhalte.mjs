// Durchspieltests der neuen Inhalte (Stufe 3): je ein Spiel U-Boot, Offene See (Sperrlinie, Satellit), Geleit,
// Tagesfahrt und Feldzug mit Werft; dazu Auszeichnungen, verworfener alter Spielstand und Dunkelmodus.
// Prüft jeweils: keine Konsolenfehler, kein waagerechtes Überlaufen (Handy 375×812, Desktop 1440×900).
import { closePanel, fail, noOverflow, noPageScroll, openMeasures, openPanel, pickTowardExit, shot, watch, openSignature, vorbereiten } from "./hilfen.mjs";

async function context(browser, viewport, theme = "light") {
  const mobile = viewport.width < 600;
  const ctx = await vorbereiten(await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, colorScheme: theme }));
  const page = await ctx.newPage();
  const errors = watch(page);
  return { ctx, page, errors, mobile };
}

async function fresh(page, base) {
  await page.goto(base);
  if (await page.getByTestId("einfuehrung-nein").count()) await page.getByTestId("einfuehrung-nein").click();
}

async function choose(page, { ship, theater, mission, seed, diff }) {
  await page.getByTestId(`schiff-${ship}`).click();
  await page.getByTestId(`schauplatz-${theater}`).click();
  await page.getByTestId(`mission-${mission}`).click();
  if (diff) await page.getByTestId("schwierigkeit").getByRole("radio", { name: new RegExp(diff, "i") }).click();
  await page.fill("#seed", seed);
  const info = await page.getByTestId(`mission-${mission}-info`).textContent();
  if (!/\d+×\d+ · \d+ Züge/.test(info)) fail(`Mission ohne Kartengröße/Zugzahl: ${info}`);
  await page.getByTestId("lagebrief").click();
  await page.getByTestId("lagebrief-text").waitFor();
}

/** Haltung wählen, falls erlaubt (Schaden oder Seegang sperren schnelle Fahrt). */
async function radio(page, name) {
  const r = page.getByRole("radio", { name }).first();
  if ((await r.count()) && (await r.isEnabled())) await r.click();
}

async function closeSheet(page) {
  if (await page.getByTestId("blatt").count()) await page.getByTestId("blatt-griff").click();
}

/** Bis zur Nachbesprechung fahren; `each(turn)` stellt vor dem Ziel die Haltung ein. */
async function playToEnd(page, max, each, mustEnd = true) {
  for (let turn = 1; turn <= max; turn++) {
    if (await page.getByTestId("nachbesprechung").count()) return turn - 1;
    if (each) await each(turn);
    await closeSheet(page);
    await pickTowardExit(page);
    await page.getByTestId("zug-ausfuehren").click();
    await page.waitForTimeout(60);
    if (await page.getByRole("alert").count()) {
      const t = await page.getByRole("alert").first().textContent();
      if (!/Achtung: Der Abschuss/.test(t)) fail(`Befehl abgelehnt in Zug ${turn}: ${t}`);
    }
  }
  if (mustEnd) await page.getByTestId("nachbesprechung").waitFor({ timeout: 5000 });
  return max;
}

async function uboot(browser, base, out, name, viewport, theme) {
  const { ctx, page, errors } = await context(browser, viewport, theme);
  await fresh(page, base);
  await choose(page, { ship: "uboot", theater: "kueste", mission: "durchbruch", seed: "Tide-421" });
  if (!(await page.getByTestId("lagebrief-text").textContent()).includes("Sprungschicht")) fail("U-Boot: Sprungschicht fehlt im Lagebrief");
  await page.getByTestId("zur-ausruestung").click();
  for (const k of ["ubAnechoic", "ubBatterie", "ubGtk", "ubSchnorchel"]) await page.getByTestId(`ausruestung-${k}`).click();
  if ((await page.getByTestId("ausruestung-ram").count()) !== 0) fail("U-Boot bietet Schiffsausrüstung an");
  await shot(page, out, `${name}-u1-ausruestung`, `${name} U-Boot Ausrüstung`);
  await page.getByTestId("auslaufen").click();
  await page.getByTestId("tiefe").waitFor();
  if ((await page.getByTestId("abstrahlung").count()) !== 0) fail("U-Boot getaucht: Abstrahlung sollte nicht wählbar sein");
  // Tief (falls erlaubt): Signaturleiste zeigt „nicht erfassbar“, Batterie mit Vorschau
  const deep = page.getByTestId("tiefe").getByRole("radio", { name: /Tief/ });
  await openMeasures(page);
  if (await deep.isEnabled()) {
    await deep.click();
    await openSignature(page);
    if ((await page.getByTestId("nicht-erfassbar").count()) < 3) fail("U-Boot tief: Signaturleiste zeigt nicht „nicht erfassbar“");
    await openMeasures(page);
    if (await page.getByTestId("schnorcheln").isEnabled()) fail("Schnorcheln trotz Tiefe „Tief“ möglich");
  }
  const bat = page.getByTestId("batterie").first();
  if ((await bat.getAttribute("data-danach")) === null) fail("Batterievorschau fehlt");
  await page.getByTestId("tiefe").getByRole("radio", { name: /Sehrohr/ }).click();
  await page.getByTestId("schnorcheln").click();
  if ((await page.getByTestId("schnorcheln").getAttribute("aria-checked")) !== "true") fail("Schnorcheln lässt sich nicht einschalten");
  await openSignature(page);
  await page.getByTestId("signaturleiste").scrollIntoViewIfNeeded();
  await shot(page, out, `${name}-u2-uboot-blatt`, `${name} U-Boot Blatt`, false);
  await closeSheet(page);
  await shot(page, out, `${name}-u3-uboot-fahrt`, `${name} U-Boot Fahrt`, false);
  let torpedo = false;
  let lowShot = false;
  await playToEnd(page, 20, async () => {
    await radio(page, /Schleich/);
    if (!lowShot && (await page.locator('[data-testid="kopf-batterie"][data-schwach="1"]').count())) {
      lowShot = true;
      await closeSheet(page);
      await shot(page, out, `${name}-u-batterie-warnung`, `${name} U-Boot Batterie-Warnung`, false);
    }
    const t = page.getByTestId("torpedo-ziel");
    await openMeasures(page);
    if (!torpedo && (await t.count())) {
      await t.first().click();
      torpedo = true;
      if (!(await page.getByTestId("torpedo-warnung").count())) fail("Torpedo ohne Warnung, dass er verrät");
      await shot(page, out, `${name}-u4-torpedo`, `${name} Torpedo`, false);
    }
  });
  await shot(page, out, `${name}-u5-nachbesprechung`, `${name} U-Boot Nachbesprechung`);
  if (errors.length) fail(`${name} U-Boot: Konsolenfehler: ${errors.join(" | ")}`);
  console.log(`${name} U-Boot (${theme}): ${await page.getByTestId("ergebnis").textContent()}${torpedo ? ", Torpedo geschossen" : ""}`);
  await ctx.close();
}

async function offeneSee(browser, base, out, name, viewport, theme) {
  const { ctx, page, errors } = await context(browser, viewport, theme);
  await fresh(page, base);
  await choose(page, { ship: "korvette", theater: "offen", mission: "sperrlinie", seed: "Dünung-512" });
  if (!(await page.getByTestId("satellitenplan").count())) fail("Offene See: Überflugplan fehlt im Lagebrief");
  await shot(page, out, `${name}-o1-lagebrief`, `${name} Offene See Lagebrief`);
  await page.getByTestId("zur-ausruestung").click();
  await page.getByTestId("auslaufen").click();
  await page.getByTestId("zug-ausfuehren").waitFor();
  await noPageScroll(page, `${name} Offene See Fahrt`);
  await openPanel(page, "auftrag"); // Handy: Auftrag als Plakette, Antippen zeigt Einzelheiten
  for (const id of ["regenschauer", "frachter", "schifffahrtsweg", "schallbereich", "satellitenplan", "auftrag"])
    if (!(await page.getByTestId(id).count())) fail(`Offene See: ${id} fehlt`);
  await closePanel(page);
  if ((await page.getByTestId("karte").getAttribute("data-cols")) !== "13") fail("Offene See: Karte nicht 13 Spalten breit");
  await shot(page, out, `${name}-o2-fahrt`, `${name} Offene See`, false);
  let stripe = false;
  const t0 = Date.now();
  await playToEnd(page, 18, async () => {
    await radio(page, /Marsch/);
    await radio(page, /Still/);
    if (!stripe && (await page.getByTestId("satellitenstreifen").count())) {
      stripe = true;
      await shot(page, out, `${name}-o3-satellit`, `${name} Satellitenüberflug`, false);
    }
  });
  if (!stripe) fail("Offene See: Satellitenstreifen nie gezeigt");
  await shot(page, out, `${name}-o4-nachbesprechung`, `${name} Offene See Nachbesprechung`);
  if (errors.length) fail(`${name} Offene See: Konsolenfehler: ${errors.join(" | ")}`);
  console.log(`${name} Offene See (${theme}): ${await page.getByTestId("ergebnis").textContent()}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await ctx.close();
}

async function geleit(browser, base, out, name, viewport) {
  const { ctx, page, errors } = await context(browser, viewport);
  await fresh(page, base);
  await choose(page, { ship: "fregatte", theater: "fjord", mission: "geleit", seed: "Bake-233" });
  await page.getByTestId("zur-ausruestung").click();
  for (const k of ["flaPlus", "tkPlus", "ram"]) await page.getByTestId(`ausruestung-${k}`).click();
  await page.getByTestId("auslaufen").click();
  await page.getByTestId("zug-ausfuehren").waitFor();
  if (!(await page.getByTestId("versorger").count())) fail("Geleit: Versorger nicht auf der Karte");
  if (!(await page.getByTestId("auftrag-plakette").count()) && !(await page.getByTestId("auftrag").count())) fail("Geleit: Auftrag fehlt");
  await openPanel(page, "auftrag");
  if (!(await page.getByTestId("versorger-stand").count())) fail("Geleit: Rumpf des Versorgers fehlt");
  await closePanel(page);
  await playToEnd(
    page,
    3,
    async () => {
      await radio(page, /Marsch/);
      await radio(page, /Still/);
    },
    false,
  );
  await shot(page, out, `${name}-g1-geleit`, `${name} Geleit`, false);
  await playToEnd(page, 22, async () => {
    await radio(page, /Marsch/);
  });
  if (!(await page.getByTestId("versorger-ende").count())) fail("Geleit: Nachbesprechung ohne Versorger");
  await shot(page, out, `${name}-g2-nachbesprechung`, `${name} Geleit Nachbesprechung`);
  if (errors.length) fail(`${name} Geleit: Konsolenfehler: ${errors.join(" | ")}`);
  console.log(`${name} Geleit: ${await page.getByTestId("ergebnis").textContent()}`);
  await ctx.close();
}

async function tagesfahrt(browser, base, out, name, viewport) {
  const { ctx, page, errors } = await context(browser, viewport);
  await fresh(page, base);
  await shot(page, out, `${name}-t1-start`, `${name} Start mit Tagesfahrt`);
  await page.getByTestId("tagesfahrt-start").click();
  await page.getByTestId("zur-ausruestung").click();
  await page.getByTestId("auslaufen").click();
  await page.getByTestId("zug-ausfuehren").waitFor();
  await playToEnd(page, 24, async () => {
    await radio(page, /Schleich/);
  });
  if (!(await page.getByTestId("fahrt-art").textContent()).includes("Tagesfahrt")) fail("Tagesfahrt nicht als solche erkennbar");
  if ((await page.getByTestId("nochmal").count()) !== 0) fail("Tagesfahrt bietet „nochmal“ an");
  await shot(page, out, `${name}-t2-nachbesprechung`, `${name} Tagesfahrt Nachbesprechung`);
  await page.getByTestId("zum-start").click();
  await page.getByTestId("tagesfahrt-gefahren").waitFor();
  if ((await page.getByTestId("tagesfahrt-start").count()) !== 0) fail("Tagesfahrt ist nach der Fahrt noch startbar");
  const share = await page.getByTestId("tagesfahrt-gefahren").textContent();
  if (!/Signatur \d\d\.\d\d\. · /.test(share)) fail(`Ergebnistext der Tagesfahrt falsch: ${share}`);
  await page.getByTestId("tagesfahrt-gefahren").scrollIntoViewIfNeeded();
  await shot(page, out, `${name}-t3-gefahren`, `${name} Tagesfahrt gefahren`, false);
  await page.getByTestId("auszeichnungen-oeffnen").click();
  await page.getByTestId("statistik").waitFor();
  await shot(page, out, `${name}-a1-auszeichnungen`, `${name} Auszeichnungen`);
  if (errors.length) fail(`${name} Tagesfahrt: Konsolenfehler: ${errors.join(" | ")}`);
  console.log(`${name} Tagesfahrt: ${share.trim().slice(0, 120)}`);
  await ctx.close();
}

async function feldzug(browser, base, out, name, viewport) {
  const { ctx, page, errors } = await context(browser, viewport);
  await fresh(page, base);
  await page.getByTestId("feldzug-schiff-korvette").click();
  await page.getByTestId("feldzug-neu").click();
  for (const k of ["ram", "flaPlus", "tkPlus"]) await page.getByTestId(`ausruestung-${k}`).click();
  await page.getByTestId("auslaufen").click();
  await page.getByTestId("lagebrief-text").waitFor();
  await page.getByTestId("zur-ausruestung").click(); // Feldzug: Ausrüstung steht, direkt in die Fahrt
  await page.getByTestId("zug-ausfuehren").waitFor();
  await playToEnd(page, 24, async () => {
    await radio(page, /Marsch/);
    await radio(page, /Still/);
  });
  await page.getByTestId("zur-werft").click();
  await page.getByTestId("werft").waitFor();
  // Die Simulation kann das Schiff schon in Fahrt 1 versenken: dann kommt statt der Werft die Endwertung.
  if (await page.getByTestId("endwertung").count()) {
    const end = await page.getByTestId("endwertung").textContent();
    if (!/\d+ Punkte/.test(end)) fail(`Feldzug: Endwertung ohne Punkte (${end})`);
    if (!(await page.getByTestId("feldzug-neu-ende").isVisible())) fail("Feldzug: „Neuer Feldzug“ fehlt in der Endwertung");
    await shot(page, out, `${name}-f1-endwertung`, `${name} Endwertung nach Fahrt 1`);
    if (errors.length) fail(`${name} Feldzug: Konsolenfehler: ${errors.join(" | ")}`);
    console.log(`${name} Feldzug: Schiff in Fahrt 1 verloren, Endwertung ${end.trim()}`);
    await ctx.close();
    return;
  }
  if (!(await page.getByTestId("werft-vorschau").textContent()).includes("Empfohlen")) fail("Werft: Vorschau ohne Empfehlung");
  // Waffen der eigenen Aktionen: Einbau zeigt den Vorrat (voll), nachladen erst, wenn etwas fehlt
  await page.getByTestId("werft-seeziel").click();
  const laden = page.getByTestId("werft-seeziel-laden");
  if (!/Vorrat 2\/2/.test((await laden.textContent()) ?? "")) fail("Werft: Seezielflugkörper ohne Vorrat jetzt/voll");
  if (!(await page.getByTestId("werft-seeziel-laden-plus").isDisabled())) fail("Werft: voller Vorrat lässt sich nachladen");
  await page.getByTestId("werft-seeziel").click();
  if (await laden.count()) fail("Werft: Nachladen ohne Seezielflugkörper an Bord");
  const before = await page.getByTestId("werftpunkte").textContent();
  const plus = page.getByTestId("werft-fla-plus");
  await plus.click();
  if (!(await page.getByTestId("werftpunkte").textContent()).includes("Auftrag 1")) fail(`Werft: Kosten nicht berechnet (${before})`);
  await shot(page, out, `${name}-f1-werft`, `${name} Werft`);
  if (!/Fahrt 2\/\d/.test(await page.getByTestId("feldzug-weiter").textContent())) fail("Werft: „Auslaufen · Fahrt 2/n“ fehlt");
  await page.getByTestId("feldzug-weiter").click();
  await page.getByTestId("lagebrief-text").waitFor();
  await page.getByTestId("logo").click();
  const stand = await page.getByTestId("feldzug-stand").textContent();
  if (!stand.includes("Fahrt 2 von")) fail(`Feldzug: Fortschritt falsch (${stand})`);
  await shot(page, out, `${name}-f2-start-feldzug`, `${name} Start mit Feldzug`);
  if (errors.length) fail(`${name} Feldzug: Konsolenfehler: ${errors.join(" | ")}`);
  console.log(`${name} Feldzug: ${stand.trim()}`);
  await ctx.close();
}

async function alterStand(browser, base, name, viewport) {
  const { ctx, page, errors } = await context(browser, viewport);
  await page.goto(base);
  await page.evaluate(() => localStorage.setItem("signatur.stand.v1", JSON.stringify({ version: 2, map: {}, log: [] })));
  await page.reload();
  await page.getByTestId("hinweis-verworfen").waitFor();
  if ((await page.getByTestId("fortsetzen").count()) !== 0) fail("alter Spielstand wird angeboten");
  await noOverflow(page, `${name} alter Stand`);
  if (errors.length) fail(`${name} alter Stand: Konsolenfehler: ${errors.join(" | ")}`);
  await ctx.close();
}

export async function contentRuns(browser, base, out) {
  const handy = { width: 375, height: 812 };
  const desk = { width: 1440, height: 900 };
  await alterStand(browser, base, "handy", handy);
  await uboot(browser, base, out, "handy", handy, "light");
  await uboot(browser, base, out, "handy-dunkel", handy, "dark");
  await offeneSee(browser, base, out, "handy", handy, "light");
  await offeneSee(browser, base, out, "desktop", desk, "dark");
  await geleit(browser, base, out, "handy", handy);
  await geleit(browser, base, out, "desktop", desk);
  await tagesfahrt(browser, base, out, "handy", handy);
  await feldzug(browser, base, out, "handy", handy);
  await feldzug(browser, base, out, "desktop", desk);
  console.log("Inhalte: U-Boot, Offene See, Geleit, Tagesfahrt, Feldzug mit Werft – fertig");
}
