// Abgeleitete Zahlen für die Anleitung, die nicht direkt in RULES stehen: Kartengröße, Zugzahl (aus echten Karten
// mit festen Startwerten gerechnet), Entdeckungsschwelle je Feld, Täuschkörper-Tabelle. Läuft vor dem Bau der
// Anleitung (npm run anleitung) und schreibt src/generiert/daten.json.
import { mkdirSync, writeFileSync } from "node:fs";
import { RULES, THEATER_KEYS, MISSION_KEYS, decoyChance, mapSize, missionAllowed, newGame, threshold, turnsOf } from "../../../packages/signatur-core/src/index.ts";

const R = RULES;
const SEEDS = Number(process.env.ANLEITUNG_SEEDS ?? 12);
const out = new URL("../src/generiert/", import.meta.url);
mkdirSync(out, { recursive: true });

const felder = [];
for (const cls of ["korvette", "fregatte", "uboot"]) {
  for (const theater of THEATER_KEYS) {
    for (const mission of MISSION_KEYS) {
      if (!missionAllowed(cls, theater, mission, R)) continue;
      const size = mapSize(theater, mission, cls, R);
      const turns = [];
      const schwelle = {};
      for (let i = 0; i < SEEDS; i++) {
        const g = newGame({ seed: `anleitung-${i}`, difficulty: "normal", shipClass: cls, mission, theater }, R);
        turns.push(turnsOf(g, R));
        if (i === 0) for (const d of ["leicht", "normal", "schwer"]) schwelle[d] = threshold({ ...g, difficulty: d }, R);
      }
      felder.push({ cls, theater, mission, cols: size.cols, rows: size.rows, minTurns: Math.min(...turns), maxTurns: Math.max(...turns), schwelle });
    }
  }
}

const taeusch = [];
for (let s = R.sig.min; s <= R.sig.max; s++) taeusch.push({ sig: s, p: decoyChance(s, R) });

const daten = { erzeugt: new Date().toISOString(), seeds: SEEDS, felder, taeusch };
writeFileSync(new URL("daten.json", out), JSON.stringify(daten, null, 1));
console.log(`Anleitung: ${felder.length} Felder (Schiff × Schauplatz × Mission) aus je ${SEEDS} Karten gerechnet.`);
