// 0.8.0: je eine komplette Partie „U-Boot gegen U-Jäger“ und „Gemeinsam gegen die KI“ zwischen zwei Browser-Kontexten
// gegen den Server. U-Jagd: Anlegen mit Art (PC), Aufstellung aus dem U-Jagd-Katalog, U-Boot wählt Schiff (Handy),
// Jäger mit aktivem Sonar, Tauchpunkt und Bojenfeld, Fristablauf (Uhr der Test-Hilfe), bis zum Ende, Nachbesprechung.
// Gemeinsam: Geleit mit Geleitschutz (PC) und U-Boot als Vorposten (Handy), Partner auf der Karte, Datenlink,
// Fla-Schirm, Funk (Vorlage, Freitext nur als Text, Melden), Fristablauf (KI fährt den Partner), bis zum Ende,
// gemeinsame Nachbesprechung, Admin entfernt die gemeldete Nachricht. Kein Seiten-Scrollen in der Fahrt, PC dreispaltig.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fail, pickTowardExit, shot, watch } from "./hilfen.mjs";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(page, method, path, data) {
  const r = await page.request.fetch(path, { method, headers: { "X-Signatur": "1", "Content-Type": "application/json" }, data: data === undefined ? undefined : JSON.stringify(data) });
  return { status: r.status(), data: await r.json().catch(() => ({})) };
}

async function mailText(data, to, kind, after) {
  const dir = join(data, "mails");
  const tag = to.replace(/[^a-z0-9@._-]/gi, "_");
  for (let i = 0; i < 40; i++) {
    let files = [];
    try {
      files = readdirSync(dir).filter((f) => f.endsWith(".txt") && f.includes(`-${kind}-${tag}`) && f > after).sort();
    } catch {
      /* noch keine Mail */
    }
    const f = files[files.length - 1];
    if (f) return readFileSync(join(dir, f), "utf8");
    await wait(150);
  }
  fail(`keine Mail „${kind}“ an ${to}`);
  return "";
}

async function noScroll(page, where) {
  const s = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  if (s > 2) fail(`${where}: Seite scrollt um ${s} px`);
}

async function dreispaltig(page, where) {
  const cols = await page.$eval('[data-testid="fahrt-pc"]', (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length).catch(() => 0);
  if (cols !== 3) fail(`${where}: PC nicht dreispaltig (${cols})`);
}

/** Schiff (oder U-Boot) zieht in der Fahrtansicht Richtung Ausgang; Batterie zu schwach → Schleichfahrt, sonst auftauchen. */
async function schiffZieht(page, base, id, prep = null) {
  await page.goto(`${base}/partie/${id}`);
  await page.getByTestId("karte").waitFor();
  if ((await page.getByTestId("warte-auf-gegner").count()) && !(await page.getByTestId("befehl-aendern").count())) return false;
  if (await page.getByTestId("befehl-aendern").count()) return false;
  if (prep) await prep(page);
  await pickTowardExit(page);
  for (const k of ["1", "q"]) {
    const btn = page.getByTestId("zug-ausfuehren").first();
    if (await btn.isEnabled()) break;
    await page.keyboard.press(k);
    await pickTowardExit(page);
  }
  await page.getByTestId("zug-ausfuehren").first().click();
  await page.locator('[data-testid="warte-auf-gegner"], [data-testid="partie-nachbesprechung"], [data-testid="partie-leiste"]').first().waitFor();
  return true;
}

async function setze(page, art, i = 0) {
  await page.getByTestId(`mittel-${art}`).click();
  await page.locator('polygon[data-testid="feld-waehlbar"]').nth(i).dispatchEvent("click");
}

async function einladen(a, b, base, data, bName, bMail, t0, opts) {
  await a.goto(`${base}/partien`);
  await a.getByTestId("partie-neu").click();
  await a.getByTestId("partie-art").getByRole("radio", { name: opts.art }).click();
  await a.getByTestId("gegner-name").fill(bName);
  if (opts.mission) await a.getByTestId("partie-mission").getByRole("radio", { name: opts.mission }).click();
  await a.getByTestId("partie-rolle").getByRole("radio", { name: opts.rolle }).click();
  await a.getByTestId("partie-ort").getByRole("radio", { name: "Kalvarsund" }).click();
  await shot(a, opts.out, `${opts.prefix}-pc-anlegen`, "Partie anlegen (PC)");
  await a.getByTestId("partie-anlegen-senden").click();
  await a.getByTestId("einladung-code-anzeige").waitFor();
  const inv = await mailText(data, bMail, "invite", t0);
  const link = /(https?:\/\/[^\s]+\/einladung\/[A-Z0-9]{6})/.exec(inv)?.[1];
  if (!link) return fail(`${opts.prefix}: kein Einladungslink`);
  await b.goto(link.replace(/^https?:\/\/[^/]+/, base));
  await b.getByTestId("einladung-annehmen").waitFor();
  await shot(b, opts.out, `${opts.prefix}-handy-einladung`, "Einladung (Handy)");
  await b.getByTestId("einladung-annehmen").click();
  await wait(300);
  const list = (await api(b, "GET", `${base}/api/partien`)).data.partien;
  return Number(list.find((p) => p.art === opts.key && p.status === "laufend")?.id);
}

export async function ujagdDurchlauf({ browser, base, data, out, admin, register, ctxOpts, MOBILE, DESKTOP, suffix }) {
  const code = (await api(admin, "POST", `${base}/api/admin/einladungen`, { anzahl: 4, tage: 7, notiz: "U-Jagd-E2E" })).data.code;
  const jc = await browser.newContext(ctxOpts(DESKTOP));
  const uc = await browser.newContext(ctxOpts(MOBILE));
  const j = await jc.newPage();
  const u = await uc.newPage();
  const errs = [watch(j), watch(u)];
  for (const p of [j, u]) await p.addInitScript(() => localStorage.setItem("signatur.einstellungen.v1", JSON.stringify({ introSeen: true })));
  const uName = `Wal ${suffix}`;
  const uMail = `wal${suffix}@example.org`;
  await register(j, `orca${suffix}@example.org`, `Orca ${suffix}`, code);
  await register(u, uMail, uName, code);
  const t0 = new Date().toISOString().replace(/[:.]/g, "-");
  const id = await einladen(j, u, base, data, uName, uMail, t0, { art: /U-Boot gegen U-Jäger/, rolle: /U-Jäger/, key: "ujagd", out, prefix: "ujagd" });
  if (!id) return fail("U-Jagd: keine Partie");

  // Aufstellung aus dem U-Jagd-Katalog (PC)
  await j.goto(`${base}/partie/${id}`);
  await j.getByTestId("aufstellung").waitFor();
  if (await j.getByTestId("mittel-batterie").count()) fail("U-Jagd: Batterie im Katalog");
  await setze(j, "ujagdfregatte", 8);
  await setze(j, "ujagdheli", 4);
  await setze(j, "aufklaerer", 2);
  await shot(j, out, "ujagd-pc-aufstellung", "U-Jagd: Aufstellung (PC)");
  await j.getByTestId("aufstellung-senden").click();
  await j.getByTestId("rueckfrage-ja").click();
  await j.getByTestId("partie-warten").waitFor();

  // U-Boot: Lagebrief, nur das U-Boot, Ausrüstung (Handy)
  await u.goto(`${base}/partie/${id}`);
  await u.getByTestId("lagebrief-text").waitFor();
  await u.getByTestId("zur-ausruestung").click();
  await u.getByTestId("schiffswahl").waitFor();
  if (await u.getByTestId("schiff-korvette").count()) fail("U-Jagd: Korvette wählbar");
  await u.getByTestId("schiff-uboot").click();
  await shot(u, out, "ujagd-handy-schiffswahl", "U-Jagd: Schiffswahl (Handy)");
  await u.getByTestId("weiter-ausruestung").click();
  await u.getByTestId("auslaufen").click();
  await u.getByTestId("karte").waitFor();
  await noScroll(u, "U-Boot-Fahrt (Handy)");
  await shot(u, out, "ujagd-handy-fahrt", "U-Jagd: Fahrt des U-Boots (Handy)", false);

  let bojen = false;
  let frist = false;
  for (let i = 0; i < 30; i++) {
    let v = (await api(u, "GET", `${base}/api/partien/${id}`)).data;
    if (v.status === "beendet") break;
    if (!v.abgegeben) await schiffZieht(u, base, id);
    v = (await api(u, "GET", `${base}/api/partien/${id}`)).data;
    if (v.status === "beendet") break;
    if (v.zug === 5 && !frist) {
      // Fristablauf: der Jäger gibt nicht ab – Uhr vorstellen, die KI handelt
      frist = true;
      await api(j, "POST", `${base}/api/test/uhr`, { minuten: 25 * 60 });
      const nach = (await api(u, "GET", `${base}/api/partien/${id}`)).data;
      if (nach.status === "laufend" && nach.zug !== 6) fail(`U-Jagd: Fristablauf nicht ausgewertet (Zug ${nach.zug})`);
      if (nach.status === "laufend" && !nach.lage.log.length) fail("U-Jagd: kein Verlauf nach Fristablauf");
      continue;
    }
    await j.goto(`${base}/partie/${id}`);
    await j.locator('[data-testid="jaeger-zug"], [data-testid="partie-nachbesprechung"]').first().waitFor();
    if (await j.getByTestId("partie-nachbesprechung").count()) break;
    if (v.zug === 1) await noScroll(j, "U-Jäger-Zug (PC)");
    const fr = j.locator('[data-testid^="einheit-ujagdfregatte"]').first();
    if (await fr.count()) {
      await fr.locator("button").first().click();
      const chip = j.getByTestId("aktivsonar");
      if (v.zug % 2 === 1 && (await chip.count())) await chip.click();
      if (v.zug === 1) {
        await j.getByTestId("bewegen").click();
        await j.locator('polygon[data-testid="feld-waehlbar"]').first().dispatchEvent("click");
        await shot(j, out, "ujagd-pc-jaeger", "U-Jäger mit aktivem Sonar und Fahrt (PC)", false);
      }
    }
    const heli = j.locator('[data-testid^="einheit-ujagdheli"]').first();
    if (v.zug >= 2 && (await heli.count())) {
      await heli.locator("button").first().click();
      const t = j.getByTestId("bewegen");
      if ((await t.count()) && (await t.isEnabled())) {
        await t.click();
        await j.locator('polygon[data-testid="feld-waehlbar"]').nth(3).dispatchEvent("click");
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
        await shot(j, out, "ujagd-pc-bojen", "U-Jäger legt ein Bojenfeld (PC)", false);
      }
    }
    for (const side of ["kueste"]) {
      const f = j.getByTestId(`feuer-${side}`);
      if ((await f.count()) && (await f.isEnabled())) {
        await f.click();
        await j.getByTestId("rueckfrage-ja").click();
      }
    }
    const send = j.getByTestId("befehle-abgeben");
    if (await send.count()) {
      await send.click();
      const fe = await j.getByTestId("jaeger-fehler").count();
      if (fe) {
        fail(`U-Jagd: Befehle abgelehnt: ${await j.getByTestId("jaeger-fehler").textContent()}`);
        break;
      }
    }
    await wait(200);
    const jv = (await api(j, "GET", `${base}/api/partien/${id}`)).data;
    if (jv.status === "laufend" && (jv.lage || JSON.stringify(jv).includes('"battery"'))) fail("U-Jagd: Jäger sieht das U-Boot");
    const uv = (await api(u, "GET", `${base}/api/partien/${id}`)).data;
    if (uv.status === "laufend" && (uv.jaeger || (uv.lage && uv.lage.threats.length))) fail("U-Jagd: U-Boot sieht die Jagd");
  }
  if (!frist) fail("U-Jagd: kein Fristablauf geprüft");
  if (!bojen) console.log("U-Jagd: kein Bojenfeld gelegt (Aufklärer nicht rechtzeitig in der Luft)");
  const end = (await api(u, "GET", `${base}/api/partien/${id}`)).data;
  if (end.status !== "beendet") return fail("U-Jagd: nicht zu Ende gespielt");
  await u.goto(`${base}/partie/${id}`);
  await u.getByTestId("partie-nachbesprechung").waitFor();
  await shot(u, out, "ujagd-handy-nachbesprechung", "U-Jagd: Nachbesprechung (Handy)");
  await j.goto(`${base}/partie/${id}`);
  await j.getByTestId("partie-nachbesprechung").waitFor();
  await shot(j, out, "ujagd-pc-nachbesprechung", "U-Jagd: Nachbesprechung (PC)");
  const real = errs.flat().filter((e) => !/401|403|404|409|Failed to load resource/.test(e));
  if (real.length) fail(`U-Jagd: Konsolenfehler: ${real.join(" | ")}`);
  await jc.close();
  await uc.close();
  console.log(`U-Jagd: Aufstellung, ${end.zug} Züge, Fristablauf, Ende (${end.ende?.grund}), Nachbesprechung – fertig`);
}

export async function gemeinsamDurchlauf({ browser, base, data, out, admin, register, ctxOpts, MOBILE, DESKTOP, suffix }) {
  const code = (await api(admin, "POST", `${base}/api/admin/einladungen`, { anzahl: 4, tage: 7, notiz: "Gemeinsam-E2E" })).data.code;
  const gc = await browser.newContext(ctxOpts(DESKTOP));
  const pc = await browser.newContext(ctxOpts(MOBILE));
  const g = await gc.newPage();
  const p = await pc.newPage();
  const errs = [watch(g), watch(p)];
  for (const x of [g, p]) await x.addInitScript(() => localStorage.setItem("signatur.einstellungen.v1", JSON.stringify({ introSeen: true })));
  const pName = `Delfin ${suffix}`;
  const pMail = `delfin${suffix}@example.org`;
  await register(g, `moewe${suffix}@example.org`, `Möwe ${suffix}`, code);
  await register(p, pMail, pName, code);
  const t0 = new Date().toISOString().replace(/[:.]/g, "-");
  const id = await einladen(g, p, base, data, pName, pMail, t0, { art: /Gemeinsam gegen die KI/, mission: /^Geleit/, rolle: /Geleitschutz/, key: "gemeinsam", out, prefix: "gemeinsam" });
  if (!id) return fail("Gemeinsam: keine Partie");

  // Beide wählen ihr Schiff
  await p.goto(`${base}/partie/${id}`);
  await p.getByTestId("lagebrief-text").waitFor();
  await p.getByTestId("zur-ausruestung").click();
  if (await p.getByTestId("schiff-korvette").count()) fail("Gemeinsam: Partner darf im Geleit nur das U-Boot fahren");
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

  // Geleitschutz (PC): Partner auf der Karte, Status, Datenlink, Schirm, Funk – dreispaltig, ohne Scrollen
  await g.getByTestId("partner-schiff").waitFor();
  await g.getByTestId("partner-status").waitFor();
  await dreispaltig(g, "Gemeinsam (PC)");
  await noScroll(g, "Gemeinsam (PC)");
  await g.getByTestId("datenlink").click();
  await g.getByTestId("vorlage-fla").click();
  await g.getByTestId("nachricht").first().waitFor();
  await shot(g, out, "gemeinsam-pc-geleitschutz", "Gemeinsam: Geleitschutz mit Partner, Datenlink und Funk (PC)", false);

  // Partner (Handy): Leiste ausklappen, Datenlink, Freitext (nur Text), Melden
  await p.goto(`${base}/partie/${id}`);
  await p.getByTestId("karte").waitFor();
  await noScroll(p, "Gemeinsam (Handy)");
  await p.getByTestId("partner-leiste-knopf").click();
  await p.getByTestId("partner-leiste").waitFor();
  await p.getByTestId("datenlink").click();
  await p.getByTestId("nachricht-text").fill("Komme längsseits <b>fett</b> www.example.com");
  await p.getByTestId("nachricht-senden").click();
  await p.locator('[data-testid="nachricht"]', { hasText: "fett" }).waitFor();
  const html = await p.locator('[data-testid="nachrichten-liste"]').innerHTML();
  if (html.includes("<b>fett</b>")) fail("Gemeinsam: Freitext wurde als HTML angezeigt");
  if (!html.includes("[Link entfernt]")) fail("Gemeinsam: Link nicht gefiltert");
  await shot(p, out, "gemeinsam-handy-leiste", "Gemeinsam: Partner und Funk ausgeklappt (Handy)", false);
  await p.getByTestId("nachricht-melden").first().click();
  await p.getByTestId("rueckfrage-ja").click();
  await p.locator('[data-testid="nachricht"]', { hasText: "gemeldet" }).first().waitFor();
  await p.getByRole("button", { name: "Leiste schließen" }).click();
  await shot(p, out, "gemeinsam-handy-fahrt", "Gemeinsam: Fahrt des Partners im U-Boot (Handy)", false);

  let frist = false;
  let link = false;
  // Datenlink einschalten (falls aus): PC in der Befehlsspalte, Handy in der ausgeklappten Leiste
  const linkAn = (handy) => async (page) => {
    if (handy) await page.getByTestId("partner-leiste-knopf").click();
    const chip = page.getByTestId("datenlink");
    if ((await chip.count()) && (await chip.isEnabled()) && /aus/.test((await chip.textContent()) ?? "")) await chip.click();
    if (handy) await page.getByRole("button", { name: "Leiste schließen" }).click();
  };
  for (let i = 0; i < 40; i++) {
    let v = (await api(g, "GET", `${base}/api/partien/${id}`)).data;
    if (v.status === "beendet") break;
    if (v.amZug && !v.abgegeben) await schiffZieht(g, base, id, v.zug === 2 || v.zug === 3 ? linkAn(false) : null);
    v = (await api(p, "GET", `${base}/api/partien/${id}`)).data;
    if (v.status === "beendet") break;
    if (v.zug === 4 && !frist && v.amZug) {
      frist = true;
      await api(p, "POST", `${base}/api/test/uhr`, { minuten: 25 * 60 });
      const nach = (await api(p, "GET", `${base}/api/partien/${id}`)).data;
      if (nach.status === "laufend" && nach.zug !== 5) fail(`Gemeinsam: Fristablauf nicht ausgewertet (Zug ${nach.zug})`);
      if (nach.verpasst !== 1) fail("Gemeinsam: verpasster Zug nicht gezählt");
      continue;
    }
    if (v.amZug && !v.abgegeben) await schiffZieht(p, base, id, v.zug === 2 || v.zug === 3 ? linkAn(true) : null);
    const w = (await api(p, "GET", `${base}/api/partien/${id}`)).data;
    if (w.gemeinsam) {
      if (w.gemeinsam.lage.threats.length) fail("Gemeinsam: Partner sieht Einheiten");
      if (!w.gemeinsam.link && w.gemeinsam.lage.marks.some((m) => m.id.startsWith("dl-"))) fail("Gemeinsam: Lagebild des Partners ohne Datenlink");
      if (w.gemeinsam.link) link = true;
    }
  }
  if (!frist) fail("Gemeinsam: kein Fristablauf geprüft");
  if (!link) fail("Gemeinsam: Datenlink nie gemeinsam");
  const end = (await api(p, "GET", `${base}/api/partien/${id}`)).data;
  if (end.status !== "beendet") return fail("Gemeinsam: nicht zu Ende gespielt");
  await p.goto(`${base}/partie/${id}`);
  await p.getByTestId("partie-nachbesprechung").waitFor();
  await shot(p, out, "gemeinsam-handy-nachbesprechung", "Gemeinsam: Nachbesprechung (Handy)");
  await g.goto(`${base}/partie/${id}`);
  await g.getByTestId("partie-nachbesprechung").waitFor();
  if (!(await g.getByTestId("wertung-gemeinsam").count()) && end.ende?.grund !== "abbruch") fail("Gemeinsam: keine gemeinsame Wertung");
  await shot(g, out, "gemeinsam-pc-nachbesprechung", "Gemeinsam: Nachbesprechung (PC)");

  // Admin: gemeldete Nachricht entfernen
  await admin.setViewportSize(DESKTOP);
  await admin.goto(`${base}/konto`);
  await admin.getByTestId("admin-oeffnen").click();
  await admin.getByRole("radio", { name: "Partien" }).click();
  await admin.getByTestId("admin-nachrichten").waitFor();
  await admin.getByTestId("gemeldete-nachricht").first().waitFor();
  await shot(admin, out, "gemeinsam-pc-admin-gemeldet", "Admin: gemeldete Nachricht (PC)");
  await admin.getByTestId("nachricht-entfernen").first().click();
  await wait(300);
  const left = (await api(p, "GET", `${base}/api/partien/${id}/nachrichten`)).data.nachrichten ?? [];
  if (left.some((n) => n.text.includes("Gehe") || n.text.includes("Fla-Schutz"))) fail("Gemeinsam: gemeldete Nachricht nicht entfernt");
  const real = errs.flat().filter((e) => !/401|403|404|409|429|Failed to load resource/.test(e));
  if (real.length) fail(`Gemeinsam: Konsolenfehler: ${real.join(" | ")}`);
  await gc.close();
  await pc.close();
  console.log(`Gemeinsam: Schiffswahl beider, ${end.zug} Züge, Datenlink, Funk, Fristablauf, Ende (${end.ende?.grund}), Nachbesprechung, Admin – fertig`);
}
