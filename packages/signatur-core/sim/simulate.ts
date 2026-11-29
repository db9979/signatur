// Simulation der drei Spielweisen (Vorlage Abschnitt 11): je Schwierigkeit 2000 Seeds, Erfolgsquote = Ausgang
// erreicht. Aufruf: node sim/simulate.ts [--seeds 2000] [--class fregatte|korvette|beide] [--vorlage] [--stufe1]
// [--ohne-ausruestung]. --vorlage rechnet mit den Startwerten der Vorlage, --stufe1 mit den Zahlen nach Stufe 1
// (vor der Abstimmung von Stufe 2). Jede Spielweise fährt mit ihrer Standardausrüstung (LOADOUTS).
import type { Difficulty, EquipKey, GameState, Rules, ShipClass } from "../src/index.ts";
import { RULES, applyEquipment, buildDebrief, newGame, resolveTurn } from "../src/index.ts";
import { LOADOUTS, STRATEGIES, type Strategy } from "./strategies.ts";
import { vorlageRules } from "./vorlage.ts";
import { stufe1Rules } from "./stufe1.ts";

export interface SimStats {
  n: number;
  success: number;
  sunk: number;
  timeout: number;
  turns: number;
  hits: number;
  launches: number;
  maxChain: number;
}

export function playOne(seed: string, diff: Difficulty, cls: ShipClass, strat: Strategy, R: Rules, equip: EquipKey[] = []): GameState {
  let s = applyEquipment(newGame({ seed, difficulty: diff, shipClass: cls }, R), equip, R);
  while (s.status === "laufend") s = resolveTurn(s, strat(s, R), R);
  return s;
}

/** Ausrüstung je Spielweise (Standard: LOADOUTS; mit --ohne-ausruestung leer). */
export function loadout(strat: Strategy): EquipKey[] {
  if (process.argv.includes("--ohne-ausruestung")) return [];
  const name = Object.entries(STRATEGIES).find(([, f]) => f === strat)?.[0];
  return name ? (LOADOUTS[name] ?? []) : [];
}

export function runSim(diff: Difficulty, cls: ShipClass, strat: Strategy, seeds: number, R: Rules = RULES): SimStats {
  const equip = loadout(strat);
  const st: SimStats = { n: seeds, success: 0, sunk: 0, timeout: 0, turns: 0, hits: 0, launches: 0, maxChain: 0 };
  for (let i = 0; i < seeds; i++) {
    const s = playOne(`sim-${i}`, diff, cls, strat, R, equip);
    if (s.status === "durchbruch") st.success++;
    else if (s.status === "versenkt") st.sunk++;
    else st.timeout++;
    st.turns += s.log.length;
    st.hits += s.ship.hits;
    st.launches += s.log.reduce((a, t) => a + t.attacks.filter((x) => x.kind === "flugkoerper" || x.kind === "torpedo").length, 0);
    st.maxChain += buildDebrief(s, R).maxChain;
  }
  return st;
}

const pct = (a: number, n: number) => `${((100 * a) / n).toFixed(1).padStart(5)} %`;

function main(): void {
  const args = process.argv.slice(2);
  const arg = (name: string, def: string) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? (args[i + 1] ?? def) : def;
  };
  const seeds = Number(arg("seeds", "2000"));
  const clsArg = arg("class", "beide");
  const classes: ShipClass[] = clsArg === "beide" ? ["korvette", "fregatte"] : [clsArg as ShipClass];
  const diffs: Difficulty[] = ["leicht", "normal", "schwer"];
  const R = args.includes("--vorlage") ? vorlageRules() : args.includes("--stufe1") ? stufe1Rules() : RULES;
  const note = args.includes("--vorlage") ? " (Startwerte der Vorlage)" : args.includes("--stufe1") ? " (Zahlen nach Stufe 1)" : "";
  const eq = args.includes("--ohne-ausruestung") ? ", ohne Ausrüstung" : ", Standardausrüstung je Spielweise";
  console.log(`Signatur – Simulation, ${seeds} Seeds je Feld${note}${eq}`);
  console.log("Ziele (Normal): Rennfahrer < 20 %, Vorsichtiger 50–65 %, Kluger 75–85 % (Schwer 45–60 %)");
  console.log("Zusatz (Leicht): Rennfahrer ≤ 70 %, Kluger ≥ 90 %\n");
  for (const cls of classes) {
    console.log(`== ${R_NAME(cls)} ==`);
    console.log("Spielweise     Schwierigkeit  Erfolg   versenkt  Zeit    Ø Züge  Ø Treffer  Ø Anflüge  Ø Kette max");
    for (const [name, strat] of Object.entries(STRATEGIES)) {
      for (const d of diffs) {
        const r = runSim(d, cls, strat, seeds, R);
        console.log(
          `${name.padEnd(14)} ${d.padEnd(13)} ${pct(r.success, r.n)}  ${pct(r.sunk, r.n)}  ${pct(r.timeout, r.n)}  ${(r.turns / r.n).toFixed(1).padStart(5)}  ${(r.hits / r.n).toFixed(2).padStart(8)}  ${(r.launches / r.n).toFixed(2).padStart(9)}  ${(r.maxChain / r.n).toFixed(2).padStart(10)}`,
        );
      }
    }
    console.log("");
  }
}

function R_NAME(cls: ShipClass): string {
  return RULES.classes[cls].name;
}

if (process.argv[1]?.endsWith("simulate.ts")) main();
