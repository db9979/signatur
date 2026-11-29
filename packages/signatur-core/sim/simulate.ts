// Simulation der drei Spielweisen (Vorlage Abschnitt 11): je Schwierigkeit 2000 Seeds, Erfolgsquote = Ausgang
// erreicht. Aufruf: node sim/simulate.ts [--seeds 2000] [--class fregatte|korvette|beide] [--vorlage]
// --vorlage rechnet mit den Startwerten der Vorlage statt mit den abgestimmten Zahlen.
import type { Difficulty, GameState, Rules, ShipClass } from "../src/index.ts";
import { RULES, buildDebrief, newGame, resolveTurn } from "../src/index.ts";
import { STRATEGIES, type Strategy } from "./strategies.ts";
import { vorlageRules } from "./vorlage.ts";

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

export function playOne(seed: string, diff: Difficulty, cls: ShipClass, strat: Strategy, R: Rules): GameState {
  let s = newGame({ seed, difficulty: diff, shipClass: cls }, R);
  while (s.status === "laufend") s = resolveTurn(s, strat(s, R), R);
  return s;
}

export function runSim(diff: Difficulty, cls: ShipClass, strat: Strategy, seeds: number, R: Rules = RULES): SimStats {
  const st: SimStats = { n: seeds, success: 0, sunk: 0, timeout: 0, turns: 0, hits: 0, launches: 0, maxChain: 0 };
  for (let i = 0; i < seeds; i++) {
    const s = playOne(`sim-${i}`, diff, cls, strat, R);
    if (s.status === "durchbruch") st.success++;
    else if (s.status === "versenkt") st.sunk++;
    else st.timeout++;
    st.turns += s.log.length;
    st.hits += s.ship.hits;
    st.launches += s.log.reduce((a, t) => a + t.attacks.length, 0);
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
  const R = args.includes("--vorlage") ? vorlageRules() : RULES;
  console.log(`Signatur – Simulation, ${seeds} Seeds je Feld${args.includes("--vorlage") ? " (Startwerte der Vorlage)" : ""}`);
  console.log("Ziele (Normal): Rennfahrer < 20 %, Vorsichtiger 50–65 %, Kluger 75–85 % (Schwer 45–60 %)\n");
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
