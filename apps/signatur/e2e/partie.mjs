// 0.7.0: Komplette Partie „Jäger gegen Gejagten“ zwischen zwei Browser-Kontexten gegen den Server: Einladung per
// Kapitänsname (Mail „Herausforderung“, Link öffnet das Spiel), Aufstellung des Jägers (PC), Lagebrief, Schiffswahl und
// Ausrüstung des Gejagten (Handy), mehrere Züge (Jäger mit Bewegung und Scheinmeldung, Gejagter in der Fahrtansicht,
// „Warte auf Gegner“), Fristablauf über die Test-Hilfe (Uhr vorstellen: Erinnerung, KI übernimmt), Mails „Du bist
// dran“, Zug um Zug bis zum Ende, Nachbesprechung beider Sichten, Revanche mit getauschten Rollen, Admin sieht die
// Partien. Bilder Handy und PC; Mail-Vorschauen nach <out>/mails. Der Server muss mit TEST_HILFEN=1 laufen.
import { copyFileSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fail, shot, watch } from "./hilfen.mjs";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Neueste Mail einer Art an `to` (Datei im Testbetrieb); kopiert die HTML-Fassung als Vorschau. */
async function mail(data, to, kind, out, name, after = "") {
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
    if (f) {
      if (name) {
        mkdirSync(join(out, "mails"), { recursive: true });
        copyFileSync(join(dir, f.replace(/\.txt$/, ".html")), join(out, "mails", `${name}.html`));
        copyFileSync(join(dir, f), join(out, "mails", `${name}.txt`));
      }
      return { file: f, text: readFileSync(join(dir, f), "utf8") };
    }
    await wait(150);
  }
  fail(`keine Mail „${kind}“ an ${to}`);
  return { file: "", text: "" };
}

async function api(page, method, path, data) {
  const r = await page.request.fetch(path, { method, headers: { "X-Signatur": "1", "Content-Type": "application/json" }, data: data === undefined ? undefined : JSON.stringify(data) });
  return { status: r.status(), data: await r.json().catch(() => ({})) };
}

async function confirmYes(page) {
  await page.getByTestId("rueckfrage-ja").click();
}

/** Seite ohne Seiten-Scrollen (Fahrt, Jäger-Zug)? */
async function noScroll(page, where) {
  const s = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  if (s > 2) fail(`${where}: Seite scrollt um ${s} px`);
}

/** Jäger setzt ein Mittel auf das erste erlaubte Feld (bzw. `i`-te). */
async function setze(page, art, i = 0) {
  await page.getByTestId(`mittel-${art}`).click();
  const feld = page.locator('polygon[data-testid="feld-waehlbar"]').nth(i);
  await feld.dispatchEvent("click");
}

async function gejagterZieht(g, base, id) {
  await g.goto(`${base}/partie/${id}`);
  await g.getByTestId("karte").waitFor();
  const targets = await g.$$eval("polygon[data-reach]", (els) => els.map((e) => [e.getAttribute("data-hex"), Number(e.getAttribute("data-exit"))]));
  const best = targets.sort((a, b) => a[1] - b[1])[0];
  if (best) await g.locator(`polygon[data-hex="${best[0]}"]`).dispatchEvent("click");
  await g.getByTestId("zug-ausfuehren").first().click();
}

async function jaegerOeffnen(j, base, id) {
  await j.goto(`${base}/partie/${id}`);
  await j.locator('[data-testid="jaeger-zug"], [data-testid="partie-nachbesprechung"]').first().waitFor();
  return (await j.getByTestId("partie-nachbesprechung").count()) === 0;
}

export async function partieDurchlauf({ browser, base, data, out, pw, admin, register, ctxOpts, MOBILE, DESKTOP, suffix }) {
  const code = (await api(admin, "POST", `${base}/api/admin/einladungen`, { anzahl: 5, tage: 7, notiz: "Partie-E2E" })).data.code;
  if (!code) return fail("Partie: kein Einladungscode");
  const jName = `Hai ${suffix}`;
  const gName = `Hering ${suffix}`;
  const jMail = `hai${suffix}@example.org`;
  const gMail = `hering${suffix}@example.org`;
  const jc = await browser.newContext(ctxOpts(DESKTOP));
  const gc = await browser.newContext(ctxOpts(MOBILE));
  const j = await jc.newPage();
  const g = await gc.newPage();
  const errs = [watch(j), watch(g)];
  for (const p of [j, g]) await p.addInitScript(() => localStorage.setItem("signatur.einstellungen.v1", JSON.stringify({ introSeen: true })));
  await register(j, jMail, jName, code);
  await register(g, gMail, gName, code);
  const t0 = new Date().toISOString().replace(/[:.]/g, "-");

  // Jäger legt die Partie an (PC)
  await j.goto(`${base}/partien`);
  await j.getByTestId("partien").waitFor();
  await shot(j, out, "pc-partien-leer", "Partien (PC)");
  await j.getByTestId("partie-neu").click();
  await j.getByTestId("gegner-name").fill(gName);
  await j.getByTestId("partie-rolle").getByRole("radio", { name: /Jäger/ }).click();
  await j.getByTestId("partie-ort").getByRole("radio", { name: "Kalvarsund" }).click();
  await shot(j, out, "pc-partie-anlegen", "Partie anlegen (PC)");
  await j.getByTestId("partie-anlegen-senden").click();
  await j.getByTestId("einladung-code-anzeige").waitFor();
  await shot(j, out, "pc-einladung-verschickt", "Einladung verschickt (PC)");

  // Gejagter: Einladungsmail, Link öffnet das Spiel
  const inv = await mail(data, gMail, "invite", out, "mail-einladung", t0);
  const link = /(https?:\/\/[^\s]+\/einladung\/[A-Z0-9]{6})/.exec(inv.text)?.[1];
  if (!link) return fail("Partie: kein Einladungslink in der Mail");
  await g.goto(link.replace(/^https?:\/\/[^/]+/, base));
  await g.getByTestId("einladung-annehmen").waitFor();
  if (!(await g.getByTestId("einladung-rolle").textContent()).includes("Gejagter")) fail("Partie: falsche Rolle in der Einladung");
  await shot(g, out, "handy-einladung", "Einladung (Handy)");
  await g.getByTestId("einladung-annehmen").click();
  await g.getByTestId("partie-warten").waitFor();
  await shot(g, out, "handy-warte-aufstellung", "Warten auf die Aufstellung (Handy)");
  const id = Number((await api(g, "GET", `${base}/api/partien`)).data.partien.find((p) => p.gegner === jName)?.id);
  if (!id) return fail("Partie: keine Partie-ID");

  // Aufstellung (PC)
  await mail(data, jMail, "turn", out, "mail-du-bist-dran-aufstellung", t0);
  await j.goto(`${base}/partie/${id}`);
  await j.getByTestId("aufstellung").waitFor();
  await j.getByTestId("mittel-kuestenradar").click();
  await shot(j, out, "pc-aufstellung-platzregel", "Aufstellung mit Platzregel (PC)");
  await setze(j, "kuestenradar", 3);
  await setze(j, "batterie", 6);
  await setze(j, "schnellboot", 12);
  await setze(j, "peilstation", 9);
  await setze(j, "fischer", 20);
  await setze(j, "minenfeld", 0);
  if (await j.getByTestId("minenfeld-fertig").count()) await j.getByTestId("minenfeld-fertig").click();
  const pts = await j.getByTestId("aufstellung-punkte").textContent();
  if (!/1[0-4] \/ 14/.test(pts ?? "")) fail(`Partie: unerwartete Aufstellungspunkte ${pts}`);
  await shot(j, out, "pc-aufstellung", "Aufstellung (PC)");
  await j.getByTestId("aufstellung-senden").click();
  await confirmYes(j);
  await j.getByTestId("partie-warten").waitFor();

  // Gejagter: Lagebrief, Schiff, Ausrüstung (Handy)
  await mail(data, gMail, "turn", out, "mail-du-bist-dran-gejagter", t0);
  await g.goto(`${base}/partie/${id}`);
  await g.getByTestId("lagebrief-text").waitFor();
  if (!(await g.getByTestId("lagebrief-text").textContent()).includes("Fleisch und Blut")) fail("Partie: Lagebrief ohne Hinweis auf den menschlichen Jäger");
  await shot(g, out, "handy-lagebrief", "Lagebrief (Handy)");
  await g.getByTestId("zur-ausruestung").click();
  await g.getByTestId("schiffswahl").waitFor();
  await g.getByTestId("schiff-fregatte").click();
  await shot(g, out, "handy-schiffswahl", "Schiffswahl (Handy)");
  await g.getByTestId("weiter-ausruestung").click();
  await g.getByTestId("ausruestung").waitFor();
  await g.getByTestId("auslaufen").click();
  await g.getByTestId("karte").waitFor();
  await shot(g, out, "handy-fahrt-zug1", "Fahrt des Gejagten, Zug 1 (Handy)", false);
  await noScroll(g, "Fahrt des Gejagten (Handy)");

  // Züge 1–3: beide geben ab
  for (let zug = 1; zug <= 3; zug++) {
    await gejagterZieht(g, base, id);
    await g.getByTestId("warte-auf-gegner").waitFor();
    if (zug === 1) await shot(g, out, "handy-warte-auf-gegner", "Warte auf Gegner (Handy)", false);
    await jaegerOeffnen(j, base, id);
    if (zug === 1) {
      await shot(j, out, "pc-jaeger-zug1", "Jäger-Zug 1 (PC)", false);
      await noScroll(j, "Jäger-Zug (PC)");
      const sb = j.locator('[data-testid^="einheit-schnellboot"]').first();
      await sb.locator("button").first().click();
      await j.getByTestId("bewegen").click();
      await j.locator('polygon[data-testid="feld-waehlbar"]').first().dispatchEvent("click");
      await j.getByTestId("schein").click();
      await shot(j, out, "pc-jaeger-befehle", "Jäger mit Befehlen (PC)", false);
      if ((await j.getByTestId("bp").textContent()).trim() !== "3 / 3") fail("Partie: Befehlspunkte falsch");
    }
    for (const side of ["kueste", "uboot-1"]) {
      const b = j.getByTestId(`feuer-${side}`);
      if ((await b.count()) && (await b.isEnabled())) {
        await b.click();
        await shot(j, out, "pc-feuer-rueckfrage", "Feuerbefehl mit Rückfrage (PC)", false);
        await confirmYes(j);
      }
    }
    await j.getByTestId("befehle-abgeben").click();
    await j.locator('[data-testid="jaeger-zug"], [data-testid="partie-nachbesprechung"]').first().waitFor();
    const v = (await api(g, "GET", `${base}/api/partien/${id}`)).data;
    if (v.status === "beendet") break;
    if (v.zug !== zug + 1) fail(`Partie: nach Zug ${zug} steht Zug ${v.zug}`);
    if (v.jaeger) fail("Partie: Gejagter bekommt die Jäger-Sicht");
    if (zug === 1 && !v.lage.messages.some((m) => m.turn === 1 && m.text.includes("Funkspruch abgefangen"))) fail("Partie: Scheinmeldung kam nicht an");
  }
  await g.goto(`${base}/partie/${id}`);
  await g.getByTestId("karte").waitFor();
  await shot(g, out, "handy-fahrt-zug4", "Fahrt des Gejagten nach drei Zügen (Handy)", false);
  const jv = (await api(j, "GET", `${base}/api/partien/${id}`)).data;
  if (jv.lage || JSON.stringify(jv).includes('"ship"')) fail("Partie: Jäger sieht den Spielstand des Gejagten");

  // Fristablauf: Gejagter gibt ab, Jäger nicht – Uhr vorstellen (Erinnerung, dann KI)
  const st = (await api(g, "GET", `${base}/api/partien/${id}`)).data;
  if (st.status === "laufend") {
    const t1 = new Date().toISOString().replace(/[:.]/g, "-");
    await gejagterZieht(g, base, id);
    await g.getByTestId("warte-auf-gegner").waitFor();
    let r = await api(j, "POST", `${base}/api/test/uhr`, { minuten: 22 * 60 + 30 });
    if (r.status !== 200) return fail(`Partie: Test-Hilfe Uhr fehlt (${r.status}) – Server mit TEST_HILFEN=1 starten`);
    await mail(data, jMail, "reminder", out, "mail-erinnerung", t1);
    r = await api(j, "POST", `${base}/api/test/uhr`, { minuten: 120 });
    if (r.data.ausgewertet !== 1) fail("Partie: Fristablauf hat den Zug nicht ausgewertet");
    await mail(data, gMail, "turn", out, "mail-du-bist-dran", t1);
    await jaegerOeffnen(j, base, id);
    await j.getByTestId("jaeger-meldungen").waitFor();
    if (!(await j.getByTestId("jaeger-meldungen").textContent()).includes("Dienstvorschrift")) fail("Partie: Jäger sieht nicht, dass die KI übernommen hat");
    await shot(j, out, "pc-jaeger-nach-frist", "Jäger nach Fristablauf (PC)", false);
  }

  // Zu Ende spielen
  for (let i = 0; i < 20; i++) {
    const v = (await api(g, "GET", `${base}/api/partien/${id}`)).data;
    if (v.status === "beendet") break;
    if (!v.abgegeben) await gejagterZieht(g, base, id);
    if (await jaegerOeffnen(j, base, id)) {
      for (const side of ["kueste", "uboot-1"]) {
        const b = j.getByTestId(`feuer-${side}`);
        if ((await b.count()) && (await b.isEnabled())) {
          await b.click();
          await confirmYes(j);
        }
      }
      if (await j.getByTestId("befehle-abgeben").count()) await j.getByTestId("befehle-abgeben").click();
      await wait(300);
    }
  }
  const end = (await api(g, "GET", `${base}/api/partien/${id}`)).data;
  if (end.status !== "beendet") return fail("Partie: nicht zu Ende gespielt");
  await mail(data, gMail, "end", out, "mail-partie-beendet", t0);

  // Nachbesprechung beider Sichten
  await g.goto(`${base}/partie/${id}`);
  await g.getByTestId("partie-nachbesprechung").waitFor();
  await shot(g, out, "handy-nachbesprechung", "Nachbesprechung (Handy)");
  await g.getByTestId("sicht-umschalter").getByRole("radio", { name: /Lagebild des Jägers/ }).click();
  await g.getByTestId("nb-jaeger-karte").waitFor();
  await shot(g, out, "handy-nachbesprechung-jaeger", "Nachbesprechung, Sicht des Jägers (Handy)");
  await j.goto(`${base}/partie/${id}`);
  await j.getByTestId("partie-nachbesprechung").waitFor();
  await shot(j, out, "pc-nachbesprechung", "Nachbesprechung (PC)");
  await j.getByTestId("sicht-umschalter").getByRole("radio", { name: /Fahrt des Gejagten/ }).click();
  await shot(j, out, "pc-nachbesprechung-fahrt", "Nachbesprechung, Fahrt des Gejagten (PC)");

  // Revanche mit getauschten Rollen
  await j.getByTestId("revanche").click();
  await j.getByTestId("revanche-gesendet").waitFor();
  await mail(data, gMail, "invite", out, "mail-revanche", t0);
  await g.goto(`${base}/partie/${id}`);
  await g.getByTestId("revanche-annehmen").click();
  await g.getByTestId("aufstellung").waitFor();
  await shot(g, out, "handy-revanche-aufstellung", "Revanche: jetzt Jäger, Aufstellung (Handy)", false);
  await noScroll(g, "Aufstellung (Handy)");

  // Listen und Admin
  await j.goto(`${base}/partien`);
  await j.getByTestId("gruppe-beendet").waitFor();
  await shot(j, out, "pc-partien", "Partien (PC)");
  await g.goto(`${base}/partien`);
  await g.getByTestId("gruppe-am-zug").waitFor();
  await shot(g, out, "handy-partien", "Partien (Handy)");
  await admin.setViewportSize(DESKTOP);
  await admin.goto(`${base}/konto`);
  await admin.getByTestId("admin-oeffnen").click();
  await admin.getByRole("radio", { name: "Partien" }).click();
  await admin.getByTestId("admin-partien").waitFor();
  await shot(admin, out, "pc-admin-partien", "Admin Partien (PC)");
  const real = errs.flat().filter((e) => !/401|403|404|409|Failed to load resource/.test(e));
  if (real.length) fail(`Partie: Konsolenfehler: ${real.join(" | ")}`);
  await jc.close();
  await gc.close();
  console.log(`Partie: Einladung, Aufstellung, ${end.zug} Züge, Fristablauf, Ende (${end.ende?.grund}), Nachbesprechung, Revanche – fertig`);
}
