// Abstimmhilfe: wann erreicht die Küste Stand 4, wie oft wird geschossen, wann endet die Fahrt.
// Aufruf: node sim/diag.ts [Spielweise] [normal] [korvette] [seeds]
import type { Difficulty, ShipClass } from "../src/index.ts";
import { RULES } from "../src/index.ts";
import { LOADOUTS, STRATEGIES } from "./strategies.ts";
import { playOne } from "./simulate.ts";

const [name = "Rennfahrer", diff = "normal", cls = "korvette", n = "300"] = process.argv.slice(2);
const first4: Record<string, number> = {};
const end: Record<string, number> = {};
const pattern: Record<string, number> = {};
for (let i = 0; i < Number(n); i++) {
  const s = playOne(`sim-${i}`, diff as Difficulty, cls as ShipClass, STRATEGIES[name]!, RULES, LOADOUTS[name]);
  const f = s.log.find((t) => (t.chains.kueste ?? 0) >= 4)?.turn ?? "-";
  first4[f] = (first4[f] ?? 0) + 1;
  end[`${s.status}@${s.log.length}`] = (end[`${s.status}@${s.log.length}`] ?? 0) + 1;
  const p = s.log.map((t) => t.chains[process.env.SIDE ?? "kueste"] ?? 0).join("");
  pattern[p] = (pattern[p] ?? 0) + 1;
}
console.log("erstmals Stand 4 in Zug:", first4);
console.log("Ende:", end);
console.log(
  "häufigste Verläufe:",
  Object.entries(pattern)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15),
);
