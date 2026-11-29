// Erkundung beim Abstimmen: Regelvarianten (JSON-Überschreibungen) gegen die drei Spielweisen.
// Aufruf: node sim/explore.ts '<json-override>' [seeds] [diffs]
import type { Difficulty, Rules, ShipClass } from "../src/index.ts";
import { RULES } from "../src/index.ts";
import { STRATEGIES } from "./strategies.ts";
import { runSim } from "./simulate.ts";

function merge<T>(base: T, over: unknown): T {
  if (over === null || typeof over !== "object" || Array.isArray(over)) return over as T;
  const out = structuredClone(base) as Record<string, unknown>;
  for (const [k, v] of Object.entries(over as Record<string, unknown>)) out[k] = merge(out[k], v);
  return out as T;
}

const over = JSON.parse(process.argv[2] ?? "{}");
const seeds = Number(process.argv[3] ?? 400);
const diffs = (process.argv[4] ?? "normal").split(",") as Difficulty[];
const R: Rules = merge(RULES, over);
const classes: ShipClass[] = ["korvette", "fregatte"];
const rows: string[] = [];
for (const d of diffs) {
  for (const [name, strat] of Object.entries(STRATEGIES)) {
    const cells = classes.map((c) => {
      const r = runSim(d, c, strat, seeds, R);
      return `${c.slice(0, 4)} ${((100 * r.success) / r.n).toFixed(0).padStart(3)}% (s${((100 * r.sunk) / r.n).toFixed(0)} t${((100 * r.timeout) / r.n).toFixed(0)} k${(r.maxChain / r.n).toFixed(1)} a${(r.launches / r.n).toFixed(2)} h${(r.hits / r.n).toFixed(2)})`;
    });
    rows.push(`${d.padEnd(7)} ${name.padEnd(13)} ${cells.join("   ")}`);
  }
}
console.log(rows.join("\n"));
