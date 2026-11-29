// Probe: Ereignisse über viele Seeds erzeugen und durchspielen (Fehlersuche, Häufigkeiten).
import type { Difficulty, MissionKey, ShipClass, TheaterKey } from "../src/index.ts";
import { RULES, THEATER_KEYS } from "../src/index.ts";
import { loadoutFor, play, strategiesFor } from "./simulate3.ts";

const n = Number(process.argv[2] ?? 40);
const counts: Record<string, number> = {};
const stands: Record<string, number> = {};
let games = 0;
let withEv = 0;
for (const cls of ["korvette", "fregatte", "uboot"] as ShipClass[])
  for (const th of THEATER_KEYS as TheaterKey[])
    for (const m of RULES.missionsFor[cls].filter((x) => RULES.missionsAt[th].includes(x)) as MissionKey[])
      for (const d of ["leicht", "normal", "schwer"] as Difficulty[])
        for (let i = 0; i < n; i++) {
          const g = play(`sim-${i}`, d, cls, m, th, strategiesFor(cls)["Kluger"]!, loadoutFor(cls, "Kluger", m), RULES, { ereignisse: true });
          games++;
          if (g.ereignisse?.length) withEv++;
          for (const e of g.ereignisse ?? []) {
            counts[e.art] = (counts[e.art] ?? 0) + 1;
            stands[`${e.art}:${e.stand}`] = (stands[`${e.art}:${e.stand}`] ?? 0) + 1;
          }
        }
console.log({ games, withEv: (withEv / games).toFixed(2), counts, stands });
