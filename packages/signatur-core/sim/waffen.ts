// Simulation der Waffen (REGELN 11.6): Ist „alles abschießen“ eine Dominanzstrategie? Je Schiff, Schauplatz und
// Mission (mit Ereignissen) vier Spielweisen mit der Bewegung des Klugen:
//   K0 = Kluger ohne Waffen (Stand 0.6), K = Kluger mit Waffen nach Lage (Standardausrüstung),
//   KW = Kluger mit Waffenausrüstung, D = Draufgänger (Waffenausrüstung, schießt auf alles), dazu RW = Rennfahrer,
//   der mit seiner Ausrüstung auf alles schießt.
// Aufruf: node sim/waffen.ts [--seeds 300] [--diff normal|schwer|leicht] [--procs 15] [--class korvette]
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { Difficulty, EquipKey, GameState, MissionKey, Rules, ShipClass, TheaterKey } from "../src/index.ts";
import { RULES, THEATER_KEYS, buildDebrief, missionAllowed } from "../src/index.ts";
import { loadoutFor, play } from "./simulate3.ts";
import { kluger, rennfahrer, type Strategy } from "./strategies.ts";
import { uKluger, uRennfahrer } from "./strategies-uboot.ts";
import { waffenDrauf, waffenKlug } from "./waffen-spielweisen.ts";

export const WEISEN = ["K0", "K", "KW", "D", "RW"] as const;
type Weise = (typeof WEISEN)[number];

const KW_SCHIFF: EquipKey[] = ["ram", "entkopplung", "seeziel", "tkPlus"]; // 3+3+3+1
const D_SCHIFF: EquipKey[] = ["seeziel", "flaPlus", "ujagd", "schleppsonar", "tkPlus"]; // 3+2+2+2+1
const KW_UBOOT: EquipKey[] = ["ubAnechoic", "ubBatterie", "ubGtk", "ubMinen"]; // 3+3+2+2 (Minen statt Schnorchel)
const D_UBOOT: EquipKey[] = ["ubMinen", "ubTorpedo", "ubAnechoic", "ubBatterie"]; // 2+1+3+3

export function weise(cls: ShipClass, w: Weise, mission: MissionKey): { strat: Strategy; eq: EquipKey[] } {
  const sub = cls === "uboot";
  const k = sub ? uKluger : kluger;
  const r = sub ? uRennfahrer : rennfahrer;
  switch (w) {
    case "K0":
      return { strat: k, eq: loadoutFor(cls, "Kluger", mission) };
    case "K":
      return { strat: (s, R) => waffenKlug(s, k(s, R), R), eq: loadoutFor(cls, "Kluger", mission) };
    case "KW":
      return { strat: (s, R) => waffenKlug(s, k(s, R), R), eq: sub ? KW_UBOOT : KW_SCHIFF };
    case "D":
      return { strat: (s, R) => waffenDrauf(s, k(s, R), R), eq: sub ? D_UBOOT : D_SCHIFF };
    case "RW":
      return { strat: (s, R) => waffenDrauf(s, r(s, R), R), eq: loadoutFor(cls, "Rennfahrer", mission) };
  }
}

interface Job {
  cls: ShipClass;
  diff: Difficulty;
  theater: TheaterKey;
  mission: MissionKey;
  w: Weise;
  seeds: number;
}
interface Res {
  job: Job;
  ok: number;
  sunk: number;
  points: number;
  uses: number;
  hits: number;
  ships: number; // ausgeschaltete Gegner
}

export function runJob(j: Job, R: Rules = RULES): Res {
  const { strat, eq } = weise(j.cls, j.w, j.mission);
  const r: Res = { job: j, ok: 0, sunk: 0, points: 0, uses: 0, hits: 0, ships: 0 };
  for (let i = 0; i < j.seeds; i++) {
    const g: GameState = play(`sim-${i}`, j.diff, j.cls, j.mission, j.theater, strat, eq, R, { ereignisse: true });
    if (g.status === "durchbruch") r.ok++;
    if (g.status === "versenkt") r.sunk++;
    r.points += buildDebrief(g, R).total;
    const own = g.log.flatMap((t) => t.attacks.filter((a) => a.by === "spieler" && a.kind !== "minenlegen"));
    r.uses += own.length + g.log.reduce((a, t) => a + (t.waffen ?? []).filter((w) => w.art === "mine" && !w.detonation).length, 0);
    r.hits += own.filter((a) => a.hits > 0).length;
    r.ships += (g.verluste ?? []).length;
  }
  return r;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const arg = (k: string, d: string) => {
    const i = args.indexOf(`--${k}`);
    return i >= 0 ? (args[i + 1] ?? d) : d;
  };
  const seeds = Number(arg("seeds", "300"));
  const diff = arg("diff", "normal") as Difficulty;
  const procs = Number(arg("procs", "15"));
  const only = arg("class", "");
  const all: Job[] = [];
  for (const cls of (["korvette", "fregatte", "uboot"] as ShipClass[]).filter((c) => !only || c === only))
    for (const theater of THEATER_KEYS)
      for (const mission of RULES.missionsFor[cls])
        if (missionAllowed(cls, theater, mission, RULES)) for (const w of WEISEN) all.push({ cls, diff, theater, mission, w, seeds });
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
  console.log(`Signatur 0.7 Waffen – ${diff}, mit Ereignissen, ${seeds} Seeds je Feld`);
  console.log(`Erfolg in %: ${WEISEN.join(" / ")}  (K0 Kluger ohne Waffen, K Kluger mit Waffen, KW mit Waffenausrüstung, D Draufgänger, RW Rennfahrer schießt)`);
  console.log("Spalten: Sund, Fjord, Inselkette, Küste, Offene See");
  for (const cls of (["korvette", "fregatte", "uboot"] as ShipClass[]).filter((c) => results.some((r) => r.job.cls === c))) {
    console.log(`\n${cls} ${diff}`);
    for (const mission of RULES.missionsFor[cls]) {
      const cells = THEATER_KEYS.map((t) => {
        const rs = WEISEN.map((w) => results.find((r) => r.job.cls === cls && r.job.theater === t && r.job.mission === mission && r.job.w === w));
        if (!rs[0]) return "–".padEnd(19);
        return rs.map((r) => String(Math.round((100 * (r?.ok ?? 0)) / seeds))).join("/").padEnd(19);
      });
      if (cells.every((c) => c.startsWith("–"))) continue;
      console.log(`${mission.padEnd(14)} ${cells.join(" ")}`);
    }
    console.log("Mittel je Spielweise: Erfolg % · versenkt % · Ø Punkte · Waffeneinsätze je Fahrt · Trefferquote · Gegner ausgeschaltet je Fahrt");
    for (const w of WEISEN) {
      const rs = results.filter((r) => r.job.cls === cls && r.job.w === w);
      const n = rs.reduce((a, r) => a + r.job.seeds, 0);
      const sum = (f: (r: Res) => number) => rs.reduce((a, r) => a + f(r), 0);
      const uses = sum((r) => r.uses);
      console.log(`  ${w.padEnd(3)} ${String(Math.round((100 * sum((r) => r.ok)) / n)).padStart(3)} % · ${String(Math.round((100 * sum((r) => r.sunk)) / n)).padStart(3)} % · ${String(Math.round(sum((r) => r.points) / n)).padStart(4)} · ${(uses / n).toFixed(2)} · ${uses ? Math.round((100 * sum((r) => r.hits)) / uses) : 0} % · ${(sum((r) => r.ships) / n).toFixed(2)}`);
    }
  }
}

if (process.argv.includes("--worker")) {
  process.on("message", (j: Job) => {
    process.send?.(runJob(j), () => process.exit(0));
  });
} else if (process.argv[1]?.endsWith("waffen.ts")) void main();
