// Simulation 0.6.0 (REGELN 11.5): Missionen × Schauplätze × Schiffe × Spielweisen mit Ereignissen und als
// Schnellfahrt, parallel auf mehreren Prozessen. Aufruf:
//   node sim/simulate060.ts [--seeds 1000] [--diff normal|alle] [--art ereignisse|schnell|ohne] [--procs 15]
// Ausgabe wie ergebnis-stufe3.txt (Erfolg in %: Rennfahrer / Vorsichtiger / Kluger), dazu Anteil der Fahrten mit
// Ereignissen. Gleiche Seeds `sim-0 …` wie simulate3.ts.
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { Difficulty, MissionKey, ShipClass, TheaterKey } from "../src/index.ts";
import { RULES, THEATER_KEYS, missionAllowed } from "../src/index.ts";
import { loadoutFor, play, strategiesFor, type PlayOpts } from "./simulate3.ts";

interface Job {
  cls: ShipClass;
  diff: Difficulty;
  theater: TheaterKey;
  mission: MissionKey;
  strat: string;
  seeds: number;
  po: PlayOpts;
}
interface Res {
  job: Job;
  ok: number;
  withEvents: number;
  events: number;
}

// Abstimmhilfe: SCHNELL_MOD=−2 setzt den Schwellenaufschlag der Schnellfahrt für diesen Lauf
if (process.env.SCHNELL_MOD) RULES.schnell.thresholdMod = Number(process.env.SCHNELL_MOD);

function runJob(j: Job): Res {
  const strat = strategiesFor(j.cls)[j.strat];
  if (!strat) throw new Error(j.strat);
  const eq = loadoutFor(j.cls, j.strat, j.mission);
  let ok = 0;
  let withEvents = 0;
  let events = 0;
  for (let i = 0; i < j.seeds; i++) {
    const g = play(`sim-${i}`, j.diff, j.cls, j.mission, j.theater, strat, eq, RULES, j.po);
    if (g.status === "durchbruch") ok++;
    const n = (g.ereignisse ?? []).length;
    if (n) withEvents++;
    events += n;
  }
  return { job: j, ok, withEvents, events };
}

function jobs(seeds: number, diffs: Difficulty[], po: PlayOpts): Job[] {
  const out: Job[] = [];
  const only = process.argv.includes("--class") ? process.argv[process.argv.indexOf("--class") + 1] : null;
  for (const cls of (["korvette", "fregatte", "uboot"] as ShipClass[]).filter((c) => !only || c === only))
    for (const diff of diffs)
      for (const theater of THEATER_KEYS)
        for (const mission of RULES.missionsFor[cls])
          if (missionAllowed(cls, theater, mission, RULES, po.mode))
            for (const strat of Object.keys(strategiesFor(cls))) out.push({ cls, diff, theater, mission, strat, seeds, po });
  return out;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const arg = (k: string, d: string) => {
    const i = args.indexOf(`--${k}`);
    return i >= 0 ? (args[i + 1] ?? d) : d;
  };
  const seeds = Number(arg("seeds", "1000"));
  const diffs: Difficulty[] = arg("diff", "normal") === "alle" ? ["normal", "leicht", "schwer"] : [arg("diff", "normal") as Difficulty];
  const art = arg("art", "ereignisse");
  const po: PlayOpts = art === "schnell" ? { mode: "schnell", ereignisse: true } : art === "ereignisse" ? { ereignisse: true } : {};
  const procs = Number(arg("procs", "15"));
  const all = jobs(seeds, diffs, po);
  const results: Res[] = [];
  let next = 0;
  await new Promise<void>((done) => {
    let running = 0;
    const start = () => {
      while (running < procs && next < all.length) {
        const j = all[next++] as Job;
        running++;
        const w = fork(fileURLToPath(import.meta.url), ["--worker"], { stdio: ["ignore", "ignore", "inherit", "ipc"] });
        w.on("message", (r: Res) => results.push(r));
        w.on("exit", () => {
          running--;
          if (next >= all.length && running === 0) done();
          else start();
        });
        w.send(j);
      }
    };
    start();
  });
  const label = art === "schnell" ? "Schnellfahrt (mit Ereignissen)" : art === "ereignisse" ? "mit Ereignissen" : "ohne Ereignisse";
  console.log(`Signatur 0.6.0, ${label} – ${seeds} Seeds je Feld (Erfolg in %: Rennfahrer / Vorsichtiger / Kluger)`);
  console.log("Spalten: Sund, Fjord, Inselkette, Küste, Offene See");
  let fahrten = 0;
  let mitEv = 0;
  let evs = 0;
  for (const r of results) {
    fahrten += r.job.seeds;
    mitEv += r.withEvents;
    evs += r.events;
  }
  for (const cls of (["korvette", "fregatte", "uboot"] as ShipClass[]).filter((c) => results.some((r) => r.job.cls === c)))
    for (const diff of diffs) {
      console.log(`\n${cls} ${diff}`);
      for (const mission of RULES.missionsFor[cls]) {
        const cells = THEATER_KEYS.map((t) => {
          const rs = Object.keys(strategiesFor(cls)).map((s) => results.find((r) => r.job.cls === cls && r.job.diff === diff && r.job.theater === t && r.job.mission === mission && r.job.strat === s));
          if (!rs[0]) return "–".padEnd(12);
          return rs.map((r) => String(Math.round((100 * (r?.ok ?? 0)) / seeds))).join("/").padEnd(12);
        });
        if (cells.every((c) => c.startsWith("–"))) continue;
        console.log(`${mission.padEnd(14)} ${cells.join(" ")}`);
      }
    }
  console.log(`\nFahrten mit Ereignissen: ${Math.round((100 * mitEv) / fahrten)} %, Ø ${(evs / fahrten).toFixed(2)} Ereignisse je Fahrt`);
}

if (process.argv.includes("--worker")) {
  process.on("message", (j: Job) => {
    process.send?.(runJob(j), () => process.exit(0));
  });
} else if (process.argv[1]?.endsWith("simulate060.ts")) void main();
