// Feste Haltungen (Spieltest 0.6.0): Äußerste/Marsch/Schleich je mit Abstrahlung still oder begrenzt, stur auf dem
// kürzesten Weg zum Ziel (nur Spielerwissen). Vergleich mit dem Klugen. Aufruf:
//   node sim/haltung.ts [--seeds 500] [--diff normal] [--class korvette] [--theater sund] [--mission durchbruch]
import type { Difficulty, Emission, GameState, MissionKey, Rules, ShipClass, Speed, TheaterKey } from "../src/index.ts";
import { RULES, allowedSpeeds, buildDebrief, defaultOrders, envOf, key, planPath, reachable } from "../src/index.ts";
import { goalDist, missionOverride } from "./common.ts";
import { loadoutFor, play, strategiesFor } from "./simulate3.ts";
import type { Strategy } from "./strategies.ts";

export function fixed(speed: Speed, emission: Emission): Strategy {
  return (s: GameState, R: Rules) => {
    const ok = allowedSpeeds(s.ship, R, envOf(s));
    const sp = ok.includes(speed) ? speed : (ok[ok.length - 1] as Speed);
    const o = { ...defaultOrders(), speed: sp, emission, fightFire: s.ship.fire };
    const ov = missionOverride(s, o, R);
    if (ov) return { ...ov, emission: ov.emission === "still" ? "still" : emission };
    const ed = goalDist(s);
    const best = reachable(s, sp, R).sort((a, b) => (ed.get(key(a)) ?? 99) - (ed.get(key(b)) ?? 99))[0];
    return best ? { ...o, path: planPath(s, best, sp, R) ?? [] } : o;
  };
}

export const POSTURES: Record<string, Strategy> = {
  "Äußerste+Still": fixed("aeusserste", "still"),
  "Äußerste+Begrenzt": fixed("aeusserste", "begrenzt"),
  "Marsch+Still": fixed("marsch", "still"),
  "Marsch+Begrenzt": fixed("marsch", "begrenzt"),
  "Schleich+Still": fixed("schleich", "still"),
  "Schleich+Begrenzt": fixed("schleich", "begrenzt"),
};

export function rateFixed(diff: Difficulty, cls: ShipClass, mission: MissionKey, theater: TheaterKey, strat: Strategy, seeds: number, R: Rules = RULES, name = "") {
  let ok = 0;
  let sunk = 0;
  let time = 0;
  let shadow = 0;
  const eq = name === "Kluger" || name === "Vorsichtiger" || name === "Rennfahrer" ? loadoutFor(cls, name, mission) : loadoutFor(cls, "Vorsichtiger", mission);
  for (let i = 0; i < seeds; i++) {
    const g = play(`sim-${i}`, diff, cls, mission, theater, strat, eq, R, { ereignisse: true });
    if (g.status === "durchbruch") ok++;
    if (g.status === "versenkt") sunk++;
    if (g.status === "zeit") time++;
    if (buildDebrief(g, R).rank === "Schatten") shadow++;
  }
  const p = (n: number) => Math.round((100 * n) / seeds);
  return { ok: p(ok), sunk: p(sunk), time: p(time), shadow: p(shadow) };
}

function main(): void {
  const args = process.argv.slice(2);
  const arg = (k: string, d: string) => {
    const i = args.indexOf(`--${k}`);
    return i >= 0 ? (args[i + 1] ?? d) : d;
  };
  const seeds = Number(arg("seeds", "500"));
  const diffs = arg("diff", "normal").split(",") as Difficulty[];
  const cls = arg("class", "korvette") as ShipClass;
  const th = arg("theater", "sund") as TheaterKey;
  const m = arg("mission", "durchbruch") as MissionKey;
  for (const diff of diffs) {
    console.log(`\n${cls} ${th} ${m} ${diff} – ${seeds} Seeds: Erfolg / versenkt / Zeit / Schatten in %`);
    const all: Record<string, Strategy> = { ...POSTURES, ...strategiesFor(cls) };
    for (const [n, s] of Object.entries(all)) {
      const r = rateFixed(diff, cls, m, th, s, seeds, RULES, n);
      console.log(`${n.padEnd(18)} ${String(r.ok).padStart(3)} / ${String(r.sunk).padStart(3)} / ${String(r.time).padStart(3)} / ${String(r.shadow).padStart(3)}`);
    }
  }
}

if (process.argv[1]?.endsWith("haltung.ts")) main();
