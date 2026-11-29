// Probe Schnellfahrt: Gültigkeit, Züge, Bedrohungen je Schiff/Schauplatz/Mission (Fehlersuche).
import type { MissionKey, ShipClass, TheaterKey } from "../src/index.ts";
import { RULES, THEATER_KEYS, newGame, validateScenario } from "../src/index.ts";

const n = Number(process.argv[2] ?? 50);
for (const cls of ["korvette", "fregatte", "uboot"] as ShipClass[])
  for (const th of THEATER_KEYS as TheaterKey[])
    for (const m of RULES.missionsFor[cls].filter((x) => RULES.missionsAt[th].includes(x)) as MissionKey[]) {
      let bad = 0;
      const turns: number[] = [];
      const thr: number[] = [];
      for (let i = 0; i < n; i++) {
        const s = newGame({ seed: `q-${i}`, difficulty: "normal", shipClass: cls, mission: m, theater: th, mode: "schnell" }, RULES);
        if (validateScenario(s, RULES).length) bad++;
        turns.push(s.turns ?? 0);
        thr.push(s.threats.filter((t) => t.id !== "minenfeld-luecke").length);
      }
      const r = (a: number[]) => `${Math.min(...a)}–${Math.max(...a)}`;
      console.log(`${cls.padEnd(9)} ${th.padEnd(10)} ${m.padEnd(13)} ungültig ${bad}/${n}  Züge ${r(turns)}  Bedrohungen ${r(thr)}`);
    }
