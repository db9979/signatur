// Einführung einmal durchklicken und Szenen für Bilder: Nacht mit Flugkörperanflug und Abwehr, Dunkelmodus.
import { fail, noOverflow, pickTowardExit, shot, vorbereiten, waitFeedback, watch } from "./hilfen.mjs";
import { ANFLUG_SEED } from "../src/szenen.ts"; // Normal, Fregatte, Nacht; volle Fahrt mit freiem Radar: Anflug mit Abwehr (test/szenen.test.ts)

export async function intro(page, out, name) {
  await page.getByTestId("einfuehrung-start").click();
  await page.getByTestId("einfuehrung").waitFor();
  let steps = 0;
  for (let i = 0; i < 10 && (await page.getByTestId("einfuehrung").count()); i++) {
    steps++;
    const label = await page.getByTestId("einfuehrung-schritt").textContent();
    if (i === 0) await shot(page, out, `${name}-2-einfuehrung`, `${name} Einführung`, false);
    if (i === 2) await shot(page, out, `${name}-2-einfuehrung-haltung`, `${name} Einführung Haltung`, false);
    if (await page.getByTestId("einfuehrung-todo").count()) {
      // Schritt „Haltung“ ist verbindlich: erst Still und Schleich, dann geht es weiter
      if (await page.getByTestId("blatt").count()) await page.getByTestId("blatt-schliessen").click();
      await page.getByRole("radio", { name: /Still/ }).click();
      await page.getByRole("radio", { name: /Schleich/ }).click();
      if (!(await page.getByTestId("einfuehrung-weiter").count())) fail("Einführung: nach Still und Schleich kein „Weiter“");
    }
    if ((await page.getByTestId("einfuehrung-weiter").count()) === 0) {
      // Schritt „Erster Zug“: Ziel wählen und ausführen
      await pickTowardExit(page);
      await page.getByTestId("zug-ausfuehren").click();
      await waitFeedback(page);
      if ((await page.getByTestId("einfuehrung-schritt").textContent()) === label) fail("Einführung geht nach dem Zug nicht weiter");
      continue;
    }
    await page.getByTestId("einfuehrung-weiter").click();
  }
  if (steps < 5 || steps > 7) fail(`Einführung hat ${steps} Schritte (erwartet 5–7)`);
  if (await page.getByTestId("einfuehrung").count()) fail("Einführung endet nicht");
  if ((await page.getByTestId("rueckmeldung").count()) === 0) fail("Rückmeldung nach dem ersten Zug der Einführung fehlt");
}

async function sceneAnflug(browser, base, out, name, viewport, theme) {
  const mobile = viewport.width < 600;
  const ctx = await vorbereiten(await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, colorScheme: theme }));
  const page = await ctx.newPage();
  const errors = watch(page);
  await page.goto(base);
  await page.getByTestId("einfuehrung-nein").click();
  await page.getByTestId("schiff-fregatte").click();
  await page.fill("#seed", ANFLUG_SEED);
  await page.getByTestId("lagebrief").click();
  await page.getByTestId("zur-ausruestung").click();
  for (const k of ["flaPlus", "tkPlus", "ram", "abgas"]) await page.getByTestId(`ausruestung-${k}`).click();
  await page.getByTestId("auslaufen").click();
  await page.getByTestId("zug-ausfuehren").waitFor();
  let attacked = false;
  for (let turn = 1; turn <= 12 && !attacked; turn++) {
    if ((await page.getByTestId("nachbesprechung").count()) > 0) break;
    const full = page.getByRole("radio", { name: /Äußerste/ });
    if (await full.isEnabled()) await full.click();
    else await page.getByRole("radio", { name: /Marsch/ }).click();
    await page.getByRole("radio", { name: /Frei/ }).click();
    if (theme === "dark" && turn === 3) {
      await pickTowardExit(page);
      await shot(page, out, `${name}-8-dunkel`, `${name} Dunkelmodus`, false);
    } else await pickTowardExit(page);
    await page.getByTestId("zug-ausfuehren").click();
    if (theme !== "dark") {
      try {
        await page.getByTestId("angriff").waitFor({ timeout: 1800 });
        attacked = true;
        await page.waitForTimeout(1200);
        await shot(page, out, `${name}-7-nacht-anflug`, `${name} Anflug`, false);
        await page.getByTestId("angriff").waitFor({ state: "detached", timeout: 6000 });
        if (await page.getByTestId("rueckmeldung").count()) await page.getByTestId("rueckmeldung").scrollIntoViewIfNeeded();
        await shot(page, out, `${name}-7-nacht-anflug-rueckmeldung`, `${name} Anflug Rückmeldung`, false);
      } catch {
        /* kein Angriff in diesem Zug */
      }
    } else if (turn >= 3) attacked = true;
  }
  if (theme !== "dark" && !attacked) fail(`${name}: Szene ohne Anflug`);
  await noOverflow(page, `${name} Szene ${theme}`);
  if (errors.length) fail(`${name} Szene: Konsolenfehler: ${errors.join(" | ")}`);
  await ctx.close();
}

export async function scenes(browser, base, out) {
  for (const [name, viewport] of [
    ["handy", { width: 375, height: 812 }],
    ["desktop", { width: 1440, height: 900 }],
  ]) {
    await sceneAnflug(browser, base, out, name, viewport, "light");
    await sceneAnflug(browser, base, out, name, viewport, "dark");
  }
  console.log("Szenen: Nacht mit Anflug und Abwehr, Dunkelmodus – fertig");
}
