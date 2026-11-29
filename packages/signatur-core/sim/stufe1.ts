// Zahlen nach Stufe 1 (vor der Abstimmung von Stufe 2), angewandt auf die Regeln von Stufe 2 (Ausrüstung, Wetter,
// neue Bedrohungen in der ersten Zusammenstellung). Damit lässt sich der Vorher-Stand nachrechnen:
// node sim/simulate.ts --stufe1
import type { Rules } from "../src/index.ts";
import { RULES } from "../src/index.ts";

export function stufe1Rules(): Rules {
  const R: Rules = structuredClone(RULES);
  R.threshold = { leicht: 10, normal: 9, schwer: 9 };
  R.emission.frei.abstrahlung = 5;
  R.battery = { ...R.battery, salvo: 3 };
  R.fastBoat = { ...R.fastBoat, salvo: 2, salvos: 2 };
  R.defense = { ...R.defense, decoyBase: 0.25, decoyPerPoint: 0.15, radarSeekerShare: 0.7 };
  R.difficulty = {
    leicht: { base: ["kuestenradar", "peilstation", "schnellboot"], extra: ["uboot", "fischer", "minenfeld"] },
    normal: { base: ["kuestenradar", "peilstation", "batterie", "uboot", "fischer"], extra: ["kuestenradar", "schnellboot", "minenfeld", "aufklaerer"] },
    schwer: {
      base: ["kuestenradar", "kuestenradar", "peilstation", "batterie", "uboot", "schnellboot", "fischer"],
      extra: ["aufklaerer", "minenfeld", "batterie"],
    },
  };
  return R;
}
