// Simulations-Zielwerte nachschlagen (Tabelle in simziele-daten.ts, Quelle REGELN.md 11.4). Echte Spieler liegen
// zwischen den Spielweisen; Vergleichswert ist deshalb wahlweise der Vorsichtige, der Kluge oder ihr Mittel.
import { SIM_QUELLE, SIM_TABELLE } from "./simziele-daten.ts";

export type SimRef = "mittel" | "vorsichtig" | "klug";
export const SIM_REFS: SimRef[] = ["mittel", "vorsichtig", "klug"];
export { SIM_QUELLE };

/** [Rennfahrer, Vorsichtiger, Kluger] in Prozent je „schiff/stufe/mission/schauplatz“. */
const CELLS = new Map<string, [number, number, number]>();
for (const [shipDiff, rows] of Object.entries(SIM_TABELLE)) {
  for (const [mission, line] of Object.entries(rows)) {
    for (const part of line.split(" ")) {
      const [theater, vals] = part.split(":") as [string, string];
      const [r, v, k] = vals.split("/").map(Number) as [number, number, number];
      CELLS.set(`${shipDiff}/${mission}/${theater}`, [r, v, k]);
    }
  }
}

/** Erwartete Erfolgsquote (0…1) eines Felds oder null, wenn die Simulation es nicht kennt. */
export function simTarget(ship: string, difficulty: string, mission: string, theater: string, ref: SimRef): number | null {
  const c = CELLS.get(`${ship}/${difficulty}/${mission}/${theater}`);
  if (!c) return null;
  const p = ref === "vorsichtig" ? c[1] : ref === "klug" ? c[2] : (c[1] + c[2]) / 2;
  return p / 100;
}

export function simCellCount(): number {
  return CELLS.size;
}
