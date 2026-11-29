// Abstimmhilfe: Zufallssuche über die Stellschrauben (Schwelle, Reichweiten, Täuschkörperformel, Kettenregeln),
// bewertet gegen die Zielquoten aus Vorlage Abschnitt 11. Aufruf: node sim/tune.ts [versuche] [seeds] [startwert]
import type { Difficulty, Rules } from "../src/index.ts";
import { RULES, makeRng, next, pick } from "../src/index.ts";
import { STRATEGIES } from "./strategies.ts";
import { runSim } from "./simulate.ts";

export function merge<T>(base: T, over: unknown): T {
  if (over === null || typeof over !== "object" || Array.isArray(over)) return over as T;
  const out = structuredClone(base) as Record<string, unknown>;
  for (const [k, v] of Object.entries(over as Record<string, unknown>)) out[k] = merge(out[k], v);
  return out as T;
}

const tries = Number(process.argv[2] ?? 40);
const seeds = Number(process.argv[3] ?? 200);
const rng = makeRng(process.argv[4] ?? "tune");
const range = (a: number, b: number, step = 1) => {
  const n = Math.round((b - a) / step);
  return a + Math.floor(next(rng) * (n + 1)) * step;
};

function candidate(): unknown {
  const th = range(6, 10);
  return {
    threshold: { leicht: th + 1, normal: th, schwer: th - 1 },
    shallowLimit: true,
    speedMods: { aeusserste: { radar: pick(rng, [0, 1]) } },
    sensors: {
      kuestenradar: { range: range(4, 6), sigs: pick(rng, [["radar"], ["radar", "abstrahlung"]]) },
      peilstation: { range: range(5, 8) },
      uboot: { range: range(3, 5) },
      aufklaerer: { range: range(3, 5) },
    },
    uboot: { torpedoRange: range(2, 3) },
    battery: { salvo: pick(rng, [2, 3]), salvos: 4 },
    chain: { multiStage: pick(rng, [true, false]), reportCarries: pick(rng, [true, false]), afterLaunch: pick(rng, [3, 4]), peilCap: pick(rng, [1, 2]) },
    defense: {
      decoyBase: range(0.15, 0.45, 0.05),
      decoyPerPoint: range(0.06, 0.18, 0.03),
      decoyRef: range(3, 5),
      longMinDist: range(5, 8),
    },
  };
}

const quote = (R: Rules, d: Difficulty, name: string) => {
  const strat = STRATEGIES[name]!;
  const a = runSim(d, "korvette", strat, seeds, R);
  const b = runSim(d, "fregatte", strat, seeds, R);
  return (100 * (a.success + b.success)) / (a.n + b.n);
};
const off = (x: number, lo: number, hi: number) => (x < lo ? lo - x : x > hi ? x - hi : 0);

export function evaluate(R: Rules): { score: number; q: Record<string, number> } {
  const q = {
    rN: quote(R, "normal", "Rennfahrer"),
    vN: quote(R, "normal", "Vorsichtiger"),
    kN: quote(R, "normal", "Kluger"),
    kS: quote(R, "schwer", "Kluger"),
  };
  const score = off(q.rN, 0, 20) ** 2 + off(q.vN, 50, 65) ** 2 + off(q.kN, 75, 85) ** 2 + off(q.kS, 45, 60) ** 2;
  return { score, q };
}

if (process.argv[1]?.endsWith("tune.ts")) {
  const results: { score: number; q: Record<string, number>; over: unknown }[] = [];
  for (let i = 0; i < tries; i++) {
    const over = candidate();
    const res = evaluate(merge(RULES, over));
    results.push({ ...res, over });
    const f = (x: number) => x.toFixed(0).padStart(3);
    console.log(`#${i} score ${res.score.toFixed(0).padStart(5)}  R ${f(res.q.rN!)} V ${f(res.q.vN!)} K ${f(res.q.kN!)} KS ${f(res.q.kS!)}  ${JSON.stringify(over)}`);
  }
  results.sort((a, b) => a.score - b.score);
  console.log("\nBESTE:");
  for (const r of results.slice(0, 5)) console.log(r.score.toFixed(0), JSON.stringify(r.q), JSON.stringify(r.over));
}
