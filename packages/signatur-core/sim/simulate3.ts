// Simulation Stufe 3 (Abschnitt 11.3): Missionen × Schauplätze × Schiffe (Korvette, Fregatte, U-Boot) × Spielweisen,
// dazu der Feldzug. Aufruf: node sim/simulate3.ts [--seeds 300] [--diff normal|alle] [--class korvette|fregatte|uboot|alle]
// [--theater …] [--mission …] [--feldzug 200]
import type { Difficulty, EquipKey, GameState, MissionKey, Rules, ShipClass, TheaterKey } from "../src/index.ts";
import { RULES, applyEquipment, applyYard, campaignGame, finishLeg, fitOrders, newCampaign, newGame, resolveTurn, THEATER_KEYS } from "../src/index.ts";
import { LOADOUTS, MINE_LOADOUT, STRATEGIES, type Strategy } from "./strategies.ts";
import { UBOOT_LOADOUTS, UBOOT_MINE_LOADOUT, UBOOT_STRATEGIES } from "./strategies-uboot.ts";

export function strategiesFor(cls: ShipClass): Record<string, Strategy> {
  return cls === "uboot" ? UBOOT_STRATEGIES : STRATEGIES;
}
/** Ausrüstung je Spielweise; der Kluge wählt in der Minenlücke passend zur Mission (Lagebrief kennt sie) – die
 *  Fregatte (Rumpf 8) übersteht einen Minentreffer und behält ihre Täuschkörper. */
export function loadoutFor(cls: ShipClass, name: string, mission?: MissionKey): EquipKey[] {
  if (name === "Kluger" && mission === "minenluecke" && cls !== "fregatte") return cls === "uboot" ? UBOOT_MINE_LOADOUT : MINE_LOADOUT;
  return (cls === "uboot" ? UBOOT_LOADOUTS : LOADOUTS)[name] ?? [];
}

/** 0.6.0: Spielart der Simulation – Ereignisse an/aus, Schnellfahrt. */
export interface PlayOpts {
  ereignisse?: boolean;
  mode?: "schnell";
}

export function play(seed: string, diff: Difficulty, cls: ShipClass, mission: MissionKey, theater: TheaterKey, strat: Strategy, equip: EquipKey[], R: Rules = RULES, po: PlayOpts = {}): GameState {
  let s = applyEquipment(newGame({ seed, difficulty: diff, shipClass: cls, mission, theater, ...po }, R), equip, R);
  // Spielweisen kennen keine Ausfälle: Befehle werden angepasst (Äußerste → Marsch, frei → begrenzt)
  while (s.status === "laufend") s = resolveTurn(s, fitOrders(s, strat(s, R)), R);
  return s;
}

export function rate(diff: Difficulty, cls: ShipClass, mission: MissionKey, theater: TheaterKey, name: string, seeds: number, R: Rules = RULES, po: PlayOpts = {}): number {
  const strat = strategiesFor(cls)[name] as Strategy;
  const eq = loadoutFor(cls, name, mission);
  let ok = 0;
  for (let i = 0; i < seeds; i++) if (play(`sim-${i}`, diff, cls, mission, theater, strat, eq, R, po).status === "durchbruch") ok++;
  return ok / seeds;
}

/** Feldzug: Werft repariert zuerst, lädt dann nach. Liefert Ø Fahrten, Ø Erfolge, Anteil überstanden. */
export function campaignSim(cls: ShipClass, name: string, n: number, R: Rules = RULES): { legs: number; wins: number; survived: number; score: number } {
  const strat = strategiesFor(cls)[name] as Strategy;
  let legs = 0;
  let wins = 0;
  let survived = 0;
  let score = 0;
  for (let i = 0; i < n; i++) {
    let c = newCampaign({ seed: `fz-${i}`, shipClass: cls, equipment: loadoutFor(cls, name) }, R);
    while (c.status === "werft") {
      const repair = Math.min(c.yardPoints, c.ship.hullMax - c.ship.hull);
      const rest = c.yardPoints - repair;
      // Rest ganz ausgeben (Sim: früher höchstens 2 + 2, der Rest verfiel ungenutzt): Täuschkörper und Fla-FK bzw.
      // Geräuschtäuschkörper und Torpedos, je zur Hälfte
      const half = Math.ceil(rest / 2);
      c = applyYard(c, cls === "uboot" ? { repair, gtk: half, torpedoes: rest - half } : { repair, decoys: half, fla: rest - half }, R);
      let g = campaignGame(c, R);
      while (g.status === "laufend") g = resolveTurn(g, strat(g, R), R);
      c = finishLeg(c, g, R);
    }
    legs += c.results.length;
    wins += c.results.filter((r) => r.success).length;
    if (c.status === "beendet") survived++;
    score += c.results.reduce((a, r) => a + r.score, 0);
  }
  return { legs: legs / n, wins: wins / n, survived: survived / n, score: score / n };
}

function main(): void {
  const args = process.argv.slice(2);
  const arg = (k: string, d: string) => {
    const i = args.indexOf(`--${k}`);
    return i >= 0 ? (args[i + 1] ?? d) : d;
  };
  const seeds = Number(arg("seeds", "300"));
  const diffs: Difficulty[] = arg("diff", "normal") === "alle" ? ["leicht", "normal", "schwer"] : [arg("diff", "normal") as Difficulty];
  const clsA = arg("class", "alle");
  const classes: ShipClass[] = clsA === "alle" ? ["korvette", "fregatte", "uboot"] : [clsA as ShipClass];
  const thA = arg("theater", "alle");
  const miA = arg("mission", "alle");
  const fz = Number(arg("feldzug", "0"));
  console.log(`Signatur Stufe 3 – ${seeds} Seeds je Feld (Erfolg in %: Rennfahrer / Vorsichtiger / Kluger)`);
  for (const cls of classes) {
    for (const d of diffs) {
      console.log(`\n== ${RULES.classes[cls].name}, ${d} ==`);
      const ths = THEATER_KEYS.filter((t) => thA === "alle" || t === thA);
      const missions = RULES.missionsFor[cls].filter((m) => miA === "alle" || m === miA);
      console.log(`Mission          ${ths.map((t) => RULES.theaters[t].name.padEnd(14)).join(" ")}`);
      for (const m of missions) {
        const cells = ths.map((t) => {
          if (!RULES.missionsAt[t].includes(m)) return "–".padEnd(14);
          return Object.keys(strategiesFor(cls))
            .map((n) => String(Math.round(100 * rate(d, cls, m, t, n, seeds))).padStart(3))
            .join("/")
            .padEnd(14);
        });
        console.log(`${m.padEnd(16)} ${cells.join(" ")}`);
      }
    }
    if (fz) {
      for (const n of Object.keys(strategiesFor(cls))) {
        const r = campaignSim(cls, n, fz);
        console.log(`Feldzug ${RULES.classes[cls].name} ${n.padEnd(12)}: Ø ${r.legs.toFixed(1)} Fahrten, Ø ${r.wins.toFixed(1)} erfüllt, ${Math.round(100 * r.survived)} % überstanden, Ø ${Math.round(r.score)} Punkte`);
      }
    }
  }
}

if (process.argv[1]?.endsWith("simulate3.ts")) main();
