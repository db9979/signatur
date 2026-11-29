// Einzelne Fahrten nachverfolgen (Abstimmhilfe). Aufruf: node sim/trace.ts <Spielweise> <seed> [normal] [korvette] ['json']
import type { Difficulty, Rules, ShipClass } from "../src/index.ts";
import { RULES } from "../src/index.ts";
import { LOADOUTS, STRATEGIES } from "./strategies.ts";
import { playOne } from "./simulate.ts";

const [name = "Rennfahrer", seed = "sim-1", diff = "normal", cls = "korvette", over = "{}"] = process.argv.slice(2);
const R: Rules = { ...RULES, ...JSON.parse(over) };
const s = playOne(seed, diff as Difficulty, cls as ShipClass, STRATEGIES[name]!, R, LOADOUTS[name]);
console.log(`${name} ${seed}: ${s.status}, Rumpf ${s.ship.hull}`);
console.log(s.threats.map((t) => `${t.id}@${t.pos.c},${t.pos.r}`).join(" "));
for (const t of s.log) {
  console.log(`Zug ${t.turn}: ${t.from.c},${t.from.r} → ${t.to.c},${t.to.r} ${t.orders.speed}/${t.orders.emission} Kette ${JSON.stringify(t.chains)}`);
  for (const e of t.events) console.log(`   ${e}`);
  for (const a of t.attacks) console.log(`   ${a.lines.join(" | ")}`);
}
