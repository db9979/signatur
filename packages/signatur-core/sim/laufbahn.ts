// Laufbahn-Simulation (REGELN 11.5/17): Spieler folgen dem Vorschlag „Nächste Fahrt“ (mit Ereignissen), jede fünfte
// Fahrt ist eine Tagesfahrt; die Einführung (Korvette, Sund, Durchbruch, Leicht) zählt als erste Fahrt.
// Aufruf: node sim/laufbahn.ts [--karrieren 40] [--fahrten 80]
import type { FahrtErgebnis, GameState, Rules } from "../src/index.ts";
import { RULES, careerFrom, dailyConfig, nextRideSuggestion, summarizeResult } from "../src/index.ts";
import { loadoutFor, play, strategiesFor } from "./simulate3.ts";

export interface CareerRun {
  xpPerRide: number;
  ridesTo: (number | null)[]; // Fahrten bis zu jedem Dienstgrad (Index wie ranks)
}

function ride(r: FahrtErgebnis | null, g: GameState, R: Rules): FahrtErgebnis {
  return r ?? summarizeResult(g, R);
}

export function simulateCareer(strat: string, idx: number, rides: number, R: Rules = RULES): CareerRun {
  const results: FahrtErgebnis[] = [];
  const reached: (number | null)[] = R.laufbahn.ranks.map((_, i) => (i === 0 ? 0 : null));
  const day0 = Date.UTC(2026, 11, 1) / 86400000;
  for (let i = 0; i < rides; i++) {
    const career = careerFrom(results, R);
    let g: GameState;
    if (i === 0) {
      const s = strategiesFor("korvette")[strat];
      if (!s) throw new Error(strat);
      g = play(`lb-${idx}-intro`, "leicht", "korvette", "durchbruch", "sund", s, loadoutFor("korvette", strat, "durchbruch"), R);
    } else if (i % 5 === 4) {
      const c = dailyConfig(new Date((day0 + idx * 97 + i) * 86400000).toISOString().slice(0, 10), R);
      const s = strategiesFor(c.shipClass)[strat];
      if (!s) throw new Error(strat);
      g = play(c.seed, c.difficulty, c.shipClass, c.mission, c.theater, s, loadoutFor(c.shipClass, strat, c.mission), R);
      g.daily = c.date;
    } else {
      const n = nextRideSuggestion(career, results, R);
      const s = strategiesFor(n.shipClass)[strat];
      if (!s) throw new Error(strat);
      if (n.mode === "tagesfahrt") {
        const c = dailyConfig(new Date((day0 + idx * 97 + i) * 86400000).toISOString().slice(0, 10), R);
        const sc = strategiesFor(c.shipClass)[strat] ?? s;
        g = play(c.seed, c.difficulty, c.shipClass, c.mission, c.theater, sc, loadoutFor(c.shipClass, strat, c.mission), R);
        g.daily = c.date;
      } else g = play(`lb-${idx}-${i}`, n.difficulty, n.shipClass, n.mission, n.theater, s, loadoutFor(n.shipClass, strat, n.mission), R, { ereignisse: true });
    }
    results.push(ride(null, g, R));
    const after = careerFrom(results, R);
    for (let k = 1; k <= after.rank.index; k++) if (reached[k] === null) reached[k] = i + 1;
  }
  const c = careerFrom(results, R);
  return { xpPerRide: c.xp / rides, ridesTo: reached };
}

function main(): void {
  const args = process.argv.slice(2);
  const arg = (k: string, d: string) => {
    const i = args.indexOf(`--${k}`);
    return i >= 0 ? Number(args[i + 1] ?? d) : Number(d);
  };
  const n = arg("karrieren", "40");
  const rides = arg("fahrten", "80");
  console.log(`Laufbahn – ${n} Laufbahnen je Spielweise, je ${rides} Fahrten (Median der Fahrten bis zum Dienstgrad)`);
  for (const strat of ["Vorsichtiger", "Kluger"]) {
    const runs = Array.from({ length: n }, (_, i) => simulateCareer(strat, i, rides));
    const xp = runs.reduce((a, r) => a + r.xpPerRide, 0) / n;
    const med = (k: number) => {
      const v = runs.map((r) => r.ridesTo[k] ?? Infinity).sort((a, b) => a - b);
      const m = v[Math.floor(v.length / 2)] as number;
      return m === Infinity ? `> ${rides}` : String(m);
    };
    console.log(`${strat.padEnd(12)} Ø ${Math.round(xp)} Erfahrung je Fahrt · ${RULES.laufbahn.ranks.map((r, k) => `${r.name}: ${med(k)}`).join(" · ")}`);
  }
}

if (process.argv[1]?.endsWith("laufbahn.ts")) main();
