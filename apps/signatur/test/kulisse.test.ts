// Klangkulisse: reine Pegelrechnung (ohne AudioContext).
import { test } from "node:test";
import assert from "node:assert/strict";
import { sceneKey, sceneLevels, type AmbienceScene } from "../src/audio/kulisse.ts";

const base: AmbienceScene = { sea: "ruhig", speed: "marsch", submerged: false, quiet: false, danger: 0 };
const s = (o: Partial<AmbienceScene>): AmbienceScene => ({ ...base, ...o });

test("Seegang lauter und heller als ruhige See", () => {
  const ruhig = sceneLevels(s({ sea: "ruhig" }), 1);
  const see = sceneLevels(s({ sea: "seegang" }), 1);
  assert.ok(see.waveGain > ruhig.waveGain);
  assert.ok(see.waveCutoff > ruhig.waveCutoff);
});

test("Äußerste Kraft lauter und höher als Schleichfahrt, Liegen am leisesten", () => {
  const schleich = sceneLevels(s({ speed: "schleich" }), 1);
  const aeusserste = sceneLevels(s({ speed: "aeusserste" }), 1);
  const liegen = sceneLevels(s({ speed: "liegen" }), 1);
  assert.ok(aeusserste.engineGain > schleich.engineGain);
  assert.ok(aeusserste.engineFreq > schleich.engineFreq);
  assert.ok(liegen.engineGain < schleich.engineGain);
});

test("Getaucht dumpfer und leiser", () => {
  const oben = sceneLevels(s({}), 1);
  const unten = sceneLevels(s({ submerged: true }), 1);
  assert.ok(unten.engineCutoff < oben.engineCutoff);
  assert.ok(unten.waveCutoff < oben.waveCutoff);
  assert.ok(unten.engineGain < oben.engineGain);
  assert.ok(unten.waveGain < oben.waveGain);
});

test("Funkstille: kein Funk, Kulisse etwas zurück", () => {
  const laut = sceneLevels(s({}), 1);
  const still = sceneLevels(s({ quiet: true }), 1);
  assert.equal(laut.radio, true);
  assert.equal(still.radio, false);
  assert.equal(still.radioGain, 0);
  assert.ok(still.waveGain < laut.waveGain && still.engineGain < laut.engineGain);
});

test("Gefahr: aus bei 0, Anflug lauter und schneller als Gefahr", () => {
  const ruhe = sceneLevels(s({ danger: 0 }), 1);
  const gef = sceneLevels(s({ danger: 1 }), 1);
  const anflug = sceneLevels(s({ danger: 2 }), 1);
  assert.equal(ruhe.dangerGain, 0);
  assert.ok(gef.dangerGain > 0);
  assert.ok(anflug.dangerGain > gef.dangerGain && anflug.dangerRate > gef.dangerRate);
});

test("Leise: Spitzenpegel jeder Szene ≤ 0.08 bei voller Kulisse-Lautstärke, Lautstärke skaliert", () => {
  for (const sea of ["ruhig", "seegang"] as const)
    for (const speed of ["liegen", "schleich", "marsch", "aeusserste"] as const)
      for (const submerged of [false, true])
        for (const quiet of [false, true])
          for (const danger of [0, 1, 2] as const) {
            const l = sceneLevels({ sea, speed, submerged, quiet, danger }, 1);
            assert.ok(l.peak <= 0.08, `${sea}/${speed}/${submerged}/${quiet}/${danger}: ${l.peak}`);
          }
  const voll = sceneLevels(s({ sea: "seegang" }), 1);
  const halb = sceneLevels(s({ sea: "seegang" }), 0.5);
  assert.ok(Math.abs(halb.waveGain - voll.waveGain / 2) < 1e-12);
  assert.equal(halb.waveCutoff, voll.waveCutoff);
  assert.equal(sceneLevels(s({}), 0).peak, 0);
  assert.equal(sceneLevels(s({}), Number.NaN).engineGain, 0);
});

test("Szenenschlüssel: gleich bei gleicher Szene, verschieden sonst", () => {
  assert.equal(sceneKey(s({})), sceneKey({ ...base }));
  assert.notEqual(sceneKey(s({})), sceneKey(s({ danger: 1 })));
  assert.equal(sceneKey(null), "-");
});
