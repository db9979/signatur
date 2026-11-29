// Feldzug mit nachladbaren Waffen (REGELN 15.5, 21, 11.7): Werft repariert zuerst, lädt dann die Waffen der eigenen
// Aktionen bis voll (Seezielflugkörper, Leichttorpedos, Minen) und gibt den Rest für Täuschkörper/Fla-FK bzw.
// Geräuschtäuschkörper/Torpedos aus. „alt“ = Werft wie bis 0.7.1 (Waffen nicht nachladbar).
// Aufruf: node sim/feldzug.ts [--n 1000] [--procs 15] [--ereignisse]
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { CampaignState, EquipKey, Rules, ShipClass, YardOrder } from "../src/index.ts";
import { RULES, YARD_WAFFEN, applyYard, campaignGame, finishLeg, fitOrders, newCampaign, reloadCost, resolveTurn, yardStock } from "../src/index.ts";
import { loadoutFor, strategiesFor } from "./simulate3.ts";
import type { Strategy } from "./strategies.ts";
import { kluger } from "./strategies.ts";
import { uKluger } from "./strategies-uboot.ts";
import { waffenDrauf, waffenKlug } from "./waffen-spielweisen.ts";

/** Werftauftrag der Simulation: Reparatur, dann (neu) Waffen bis voll, Rest je zur Hälfte. */
export function werftPlan(c: CampaignState, waffen = true, R: Rules = RULES): YardOrder {
  let p = c.yardPoints;
  const repair = Math.min(p, c.ship.hullMax - c.ship.hull);
  p -= repair;
  const o: YardOrder = { repair };
  if (waffen) {
    const st = yardStock(c, R);
    for (const art of YARD_WAFFEN) {
      let n = st[art].voll - st[art].jetzt;
      while (n > 0 && reloadCost(art, n, R) > p) n--;
      if (n > 0) {
        o[art] = n;
        p -= reloadCost(art, n, R);
      }
    }
  }
  const half = Math.ceil(p / 2);
  return c.shipClass === "uboot" ? { ...o, gtk: half, torpedoes: p - half } : { ...o, decoys: half, fla: p - half };
}

const KW: Record<ShipClass, EquipKey[]> = {
  korvette: ["ram", "entkopplung", "seeziel", "tkPlus"],
  fregatte: ["ram", "entkopplung", "seeziel", "tkPlus"],
  uboot: ["ubAnechoic", "ubBatterie", "ubGtk", "ubMinen"],
};

const D: Record<ShipClass, EquipKey[]> = {
  korvette: ["seeziel", "flaPlus", "ujagd", "schleppsonar", "tkPlus"],
  fregatte: ["seeziel", "flaPlus", "ujagd", "schleppsonar", "tkPlus"],
  uboot: ["ubMinen", "ubTorpedo", "ubAnechoic", "ubBatterie"],
};

/** KW = Kluger mit Waffenausrüstung, D = Draufgänger (schießt auf alles, wie sim/waffen.ts). */
export const WEISEN = ["Rennfahrer", "Vorsichtiger", "Kluger", "KW", "D"] as const;
function weise(cls: ShipClass, w: string): { strat: Strategy; eq: EquipKey[] } {
  const k = cls === "uboot" ? uKluger : kluger;
  if (w === "KW") return { strat: (s, R) => waffenKlug(s, k(s, R), R), eq: KW[cls] };
  if (w === "D") return { strat: (s, R) => waffenDrauf(s, k(s, R), R), eq: D[cls] };
  return { strat: strategiesFor(cls)[w] as Strategy, eq: loadoutFor(cls, w) };
}

interface Job {
  cls: ShipClass;
  w: string;
  waffen: boolean;
  from: number;
  to: number;
  ereignisse: boolean;
}
interface Res {
  job: Job;
  legs: number;
  wins: number;
  survived: number;
  score: number;
  reload: number; // nachgeladene Waffen (Stück)
}

export function runJob(j: Job, R: Rules = RULES): Res {
  const { strat, eq } = weise(j.cls, j.w);
  const r: Res = { job: j, legs: 0, wins: 0, survived: 0, score: 0, reload: 0 };
  for (let i = j.from; i < j.to; i++) {
    let c = newCampaign({ seed: `fz-${i}`, shipClass: j.cls, equipment: eq, ...(j.ereignisse ? { ereignisse: true } : {}) }, R);
    while (c.status === "werft") {
      const o = werftPlan(c, j.waffen, R);
      r.reload += YARD_WAFFEN.reduce((a, k) => a + (o[k] ?? 0), 0);
      c = applyYard(c, o, R);
      let g = campaignGame(c, R);
      while (g.status === "laufend") g = resolveTurn(g, fitOrders(g, strat(g, R)), R); // Spielweisen kennen keine Ausfälle
      c = finishLeg(c, g, R);
    }
    r.legs += c.results.length;
    r.wins += c.results.filter((x) => x.success).length;
    if (c.status === "beendet") r.survived++;
    r.score += c.results.reduce((a, x) => a + x.score, 0);
  }
  return r;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const arg = (k: string, d: string) => {
    const i = args.indexOf(`--${k}`);
    return i >= 0 ? (args[i + 1] ?? d) : d;
  };
  const n = Number(arg("n", "1000"));
  const procs = Number(arg("procs", "15"));
  const ereignisse = args.includes("--ereignisse");
  const chunk = Math.ceil(n / 4);
  const jobs: Job[] = [];
  for (const cls of ["korvette", "fregatte", "uboot"] as ShipClass[])
    for (const w of WEISEN)
      for (const waffen of [false, true]) for (let f = 0; f < n; f += chunk) jobs.push({ cls, w, waffen, from: f, to: Math.min(n, f + chunk), ereignisse });
  const results: Res[] = [];
  let next = 0;
  await new Promise<void>((done) => {
    let running = 0;
    const start = () => {
      while (running < procs && next < jobs.length) {
        const j = jobs[next++] as Job;
        running++;
        const w = fork(fileURLToPath(import.meta.url), ["--worker"], { stdio: ["ignore", "ignore", "inherit", "ipc"] });
        w.on("message", (r: Res) => results.push(r));
        w.on("exit", () => {
          running--;
          if (next >= jobs.length && running === 0) done();
          else start();
        });
        w.send(j);
      }
    };
    start();
  });
  console.log(`Signatur Feldzug – ${n} Feldzüge je Spielweise${ereignisse ? ", mit Ereignissen" : ""} (Werft alt → neu: Waffen nachladbar)`);
  console.log("Spalten: übersteht % · Ø Fahrten · Ø erfüllt · Ø Punkte (Fahrten) · nachgeladene Waffen je Feldzug");
  for (const cls of ["korvette", "fregatte", "uboot"] as ShipClass[]) {
    console.log(`\n${RULES.classes[cls].name}`);
    for (const w of WEISEN) {
      const line = [false, true].map((waffen) => {
        const rs = results.filter((r) => r.job.cls === cls && r.job.w === w && r.job.waffen === waffen);
        const s = (f: (r: Res) => number) => rs.reduce((a, r) => a + f(r), 0) / n;
        return `${String(Math.round(100 * s((r) => r.survived))).padStart(3)} % · ${s((r) => r.legs).toFixed(1)} · ${s((r) => r.wins).toFixed(1)} · ${String(Math.round(s((r) => r.score))).padStart(5)} · ${s((r) => r.reload).toFixed(2)}`;
      });
      console.log(`  ${w.padEnd(12)} alt ${line[0]}   neu ${line[1]}`);
    }
  }
}

if (process.argv.includes("--worker")) {
  process.on("message", (j: Job) => {
    process.send?.(runJob(j), () => process.exit(0));
  });
} else if (process.argv[1]?.endsWith("feldzug.ts")) void main();
