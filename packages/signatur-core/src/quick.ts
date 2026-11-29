// Schnellfahrt (REGELN 18): kleine Karte 7 × 11 (je Schauplatz ein Ausschnitt), 8–10 Züge, 3–4 Bedrohungen.
// Bausteine für newScenario; die Fahrt selbst läuft nach denselben Regeln.
import type { Rng } from "./rng.ts";
import { int, pick } from "./rng.ts";
import type { Rules } from "./rules.ts";
import type { MapSize } from "./map.ts";
import type { Difficulty, GameMode, MissionKey, ShipClass, TheaterKey, UnitKey } from "./types.ts";

export function isQuick(s: { mode?: GameMode }): boolean {
  return s.mode === "schnell";
}

export function quickSize(R: Rules): MapSize {
  return { cols: R.schnell.cols, rows: R.schnell.rows };
}

/** Zuganzahl der Schnellfahrt: aus der normalen Regel, begrenzt auf 8–10. */
export function quickTurns(turns: number, R: Rules): number {
  return Math.max(R.schnell.turnsMin, Math.min(R.schnell.turnsMax, turns));
}

/** Ist die Mission in der Schnellfahrt sinnvoll? */
export function quickAllowed(cls: ShipClass, _theater: TheaterKey, mission: MissionKey, R: Rules): boolean {
  return !R.schnell.excluded[cls].includes(mission);
}

const SHOOTERS: UnitKey[] = ["batterie", "schnellboot", "zerstoerer", "ujagdfregatte", "uboot", "ujagdheli"];

/** Gegnerliste auf 3–4 Einheiten kürzen: Einheiten der Mission (Geleitzug, Horchkette, Fühlungshalter) bleiben,
 *  auf offener See der erste Zerstörer, die erste Peilstation/Funkpeilung, mindestens ein Schütze bleibt; gestrichen wird zufällig. */
export function trimUnits(rng: Rng, list: UnitKey[], mission: MissionKey, theater: TheaterKey, R: Rules, difficulty: Difficulty = "normal"): UnitKey[] {
  const D = R.schnell.byDifficulty[difficulty];
  const want = int(rng, D.min, D.max);
  const out = [...list];
  const first = (k: UnitKey, i: number) => out.indexOf(k) === i;
  const keep = (k: UnitKey, i: number): boolean => {
    if (k === "geleitzug") return true;
    if (theater === "offen" && k === "zerstoerer") return first(k, i);
    if ((k === "peilstation" || k === "funkpeil") && mission !== "sperrlinie") return first(k, i); // Sim: die Peilstation bleibt (sonst lohnt freies Radar)
    if (mission === "sperrlinie" && (k === "horchkette" || k === "uboot")) return first(k, i);
    if (mission === "abschuetteln" && k === "aufklaerer") return first(k, i);
    return false;
  };
  const size = () => out.length + out.filter((k) => k === "zerstoerer").length; // Zerstörer bringt seinen Hubschrauber mit
  while (size() > want) {
    const shooters = out.filter((k) => SHOOTERS.includes(k)).length;
    const cands = out.map((k, i) => ({ k, i })).filter(({ k, i }) => !keep(k, i) && !(SHOOTERS.includes(k) && shooters <= D.shooters));
    if (!cands.length) break;
    out.splice(pick(rng, cands).i, 1);
  }
  return out;
}
