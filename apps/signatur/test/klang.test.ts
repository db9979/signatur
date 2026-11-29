// Selbstprüfung der Klänge im OfflineAudioContext (Chromium über Playwright, src/audio/messung.ts): Spitzenpegel und
// ungefähre Lautheit je Signal und je Kulissenszene bei den Vorgabe-Lautstärken, Pegel der Signale untereinander
// angeglichen, kein Knacken an Anfang und Ende. Messwerte stehen im Testprotokoll (KLANG_MESSWERTE=1 druckt eine Tabelle).
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Measure } from "../src/audio/messung.ts";
import type { AmbienceScene } from "../src/audio/kulisse.ts";
import { CUES, type Cue } from "../src/audio/signale.ts";
import { openLab, type Lab } from "./klang-browser.ts";

// Vorgaben wie in store.ts/klang.ts (Einstellungen): Signale 0,8, Kulisse 0,35
const SIGNAL_VOL = 0.8;
const AMBIENCE_VOL = 0.35;

let lab: Lab | null = null;
let cues: Record<Cue, Measure> | null = null;

before(async () => {
  lab = await openLab();
  if (!lab) return;
  cues = await lab.page.evaluate(async (vol) => {
    const m = (await import("/messung.ts" as string)) as typeof import("../src/audio/messung.ts");
    return m.measureAllCues(vol);
  }, SIGNAL_VOL);
  if (process.env.KLANG_MESSWERTE) {
    console.log("Signal      Spitze dBFS  Lautheit LUFS  Einsatz  Ende");
    for (const q of CUES) {
      const v = cues[q];
      console.log(`${q.padEnd(11)} ${v.peakDb.toFixed(1).padStart(10)}  ${v.lufs.toFixed(1).padStart(13)}  ${v.onset.toFixed(3).padStart(7)}  ${v.tail.toFixed(4)}`);
    }
  }
});

after(async () => {
  await lab?.close();
});

const need = (t: { skip: (m: string) => void }): boolean => {
  if (!lab || !cues) t.skip("kein Chromium (npx playwright install chromium)");
  return !!lab && !!cues;
};

test("Signale: Spitzenpegel bei Vorgabe-Lautstärke höchstens −6 dBFS, nie übersteuert", (t) => {
  if (!need(t)) return;
  for (const q of CUES) assert.ok((cues as Record<Cue, Measure>)[q].peakDb <= -6, `${q}: Spitze ${(cues as Record<Cue, Measure>)[q].peakDb.toFixed(1)} dBFS`);
});

test("Signale: Lautheit angeglichen (Warnung, Anflug, Treffer, Sonar … innerhalb ±2 LU), Klick deutlich leiser", (t) => {
  if (!need(t)) return;
  const c = cues as Record<Cue, Measure>;
  const main = CUES.filter((q) => q !== "klick");
  const mean = main.reduce((a, q) => a + c[q].lufs, 0) / main.length;
  for (const q of main) assert.ok(Math.abs(c[q].lufs - mean) <= 2, `${q}: ${c[q].lufs.toFixed(1)} LUFS, Mittel ${mean.toFixed(1)}`);
  assert.ok(mean >= -30 && mean <= -22, `Signale im Mittel ${mean.toFixed(1)} LUFS (erwartet −30 … −22)`);
  assert.ok(c.klick.lufs < mean - 6, `Klick ${c.klick.lufs.toFixed(1)} LUFS nicht leiser als die Signale`);
});

test("Signale: kein Knacken – weicher Einsatz und Ende bei 0", (t) => {
  if (!need(t)) return;
  for (const q of CUES) {
    const v = (cues as Record<Cue, Measure>)[q];
    assert.ok(v.onset < 0.25, `${q}: harter Einsatz (${v.onset.toFixed(3)} der Spitze in der ersten ms)`);
    assert.ok(v.tail < 0.001, `${q}: Ende nicht bei 0 (${v.tail.toFixed(4)})`);
  }
});

test("Kulisse: leise unter den Signalen, ohne Knacken beim Ein- und Ausblenden", async (t) => {
  if (!need(t)) return;
  const scenes: AmbienceScene[] = [
    { sea: "ruhig", speed: "schleich", submerged: false, quiet: true, danger: 0 },
    { sea: "seegang", speed: "marsch", submerged: false, quiet: false, danger: 0 },
    { sea: "seegang", speed: "aeusserste", submerged: false, quiet: false, danger: 2 },
    { sea: "ruhig", speed: "schleich", submerged: true, quiet: false, danger: 1 },
  ];
  const res = await (lab as Lab).page.evaluate(
    async ({ scenes, vol }) => {
      const m = (await import("/messung.ts" as string)) as typeof import("../src/audio/messung.ts");
      const out: Measure[] = [];
      for (const s of scenes) out.push(await m.measureScene(s, vol));
      return out;
    },
    { scenes, vol: AMBIENCE_VOL },
  );
  const c = cues as Record<Cue, Measure>;
  const sig = Math.min(...CUES.filter((q) => q !== "klick").map((q) => c[q].lufs));
  res.forEach((v, i) => {
    const name = JSON.stringify(scenes[i]);
    if (process.env.KLANG_MESSWERTE) console.log(`Kulisse ${name}: Spitze ${v.peakDb.toFixed(1)} dBFS, ${v.lufs.toFixed(1)} LUFS`);
    assert.ok(v.peakDb <= -20, `${name}: Spitze ${v.peakDb.toFixed(1)} dBFS`);
    assert.ok(v.lufs <= sig - 12, `${name}: ${v.lufs.toFixed(1)} LUFS – nicht deutlich leiser als die Signale (${sig.toFixed(1)})`);
    assert.ok(v.onset < 0.01 && v.tail < 0.01, `${name}: Knacken beim Ein-/Ausblenden (Anfang ${v.onset.toFixed(3)}, Ende ${v.tail.toFixed(3)})`);
    assert.ok(v.maxStep < 0.02, `${name}: Sprung ${v.maxStep.toFixed(4)} zwischen zwei Abtastwerten`);
  });
});
