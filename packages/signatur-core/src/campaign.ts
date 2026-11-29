// Feldzug (Abschnitt 15.5): 4–6 Fahrten hintereinander. Schaden, Vorräte und Ausrüstung bleiben; zwischen den
// Fahrten gibt es Werftpunkte für Reparatur, Nachladen und Ausrüstung. Zustand ist reines JSON.
import type { Rules } from "./rules.ts";
import { RULES } from "./rules.ts";
import { int, makeRng, pick } from "./rng.ts";
import { newGame } from "./game.ts";
import { equipCost, equipKeysFor, validateEquipment } from "./equipment.ts";
import { summarizeResult, type FahrtErgebnis } from "./awards.ts";
import type { Difficulty, EquipKey, GameState, MissionKey, ShipClass, TheaterKey } from "./types.ts";

export interface CampaignLeg {
  seed: string;
  mission: MissionKey;
  theater: TheaterKey;
  difficulty: Difficulty;
}

/** Was das Schiff zwischen den Fahrten mitnimmt. */
export interface CampaignShip {
  hull: number;
  hullMax: number;
  flaFk: number;
  decoys: number;
  torpedoes: number;
  noiseDecoys: number;
  equipment: EquipKey[];
  seeziel?: number; // 0.7 Waffen (fehlt: voller Vorrat aus der Ausrüstung)
  ujagd?: number;
  minen?: number;
}

export interface CampaignState {
  version: number;
  seed: string;
  shipClass: ShipClass;
  legs: CampaignLeg[];
  index: number; // nächste (oder laufende) Fahrt
  status: "werft" | "beendet" | "versenkt";
  ship: CampaignShip;
  yardPoints: number;
  results: FahrtErgebnis[];
  ereignisse?: boolean; // 0.6.0: Fahrten mit Ereignissen
}

export interface CampaignOptions {
  seed: string;
  shipClass: ShipClass;
  legs?: number; // 4–6 (R.campaign); fehlt: aus dem Seed
  equipment?: EquipKey[]; // Erstausstattung (10 Punkte, frei)
  ereignisse?: boolean; // 0.6.0: Fahrten mit Ereignissen (Standard aus)
}

/** Schwierigkeit je Fahrt: erstes Drittel leicht, dann normal, die letzte(n) schwer. */
export function legDifficulty(i: number, n: number): Difficulty {
  if (i < Math.ceil(n / 3)) return "leicht";
  if (i >= n - Math.max(1, Math.floor(n / 4))) return "schwer";
  return "normal";
}

export function newCampaign(o: CampaignOptions, R: Rules = RULES): CampaignState {
  const C = R.campaign;
  const rng = makeRng(`feldzug-${o.seed}`);
  const n = Math.max(C.minLegs, Math.min(C.maxLegs, o.legs ?? int(rng, C.minLegs, C.maxLegs)));
  const theaters = R.daily.theaters;
  const legs: CampaignLeg[] = [];
  const first = int(rng, 0, theaters.length - 1);
  for (let i = 0; i < n; i++) {
    const theater = theaters[(first + i) % theaters.length] as TheaterKey;
    const allowed = R.missionsFor[o.shipClass].filter((m) => R.missionsAt[theater].includes(m));
    const fresh = allowed.filter((m) => !legs.some((l) => l.mission === m));
    legs.push({ seed: `${o.seed}-${i + 1}`, theater, mission: pick(rng, fresh.length ? fresh : allowed), difficulty: legDifficulty(i, n) });
  }
  const equipment = o.equipment ?? [];
  const err = validateEquipment(equipment, R, o.shipClass);
  if (err) throw new Error(err);
  const c = R.classes[o.shipClass];
  const has = (k: EquipKey) => equipment.includes(k);
  return {
    version: R.version,
    seed: o.seed,
    shipClass: o.shipClass,
    legs,
    index: 0,
    status: "werft",
    ship: {
      hull: c.hull,
      hullMax: c.hull,
      flaFk: c.flaFk + (has("flaPlus") ? R.equipment.flaPlus : 0),
      decoys: c.decoys + (has("tkPlus") ? R.equipment.tkPlus : 0),
      torpedoes: o.shipClass === "uboot" ? R.sub.torpedoes + (has("ubTorpedo") ? R.sub.torpedoPlus : 0) : 0,
      noiseDecoys: o.shipClass === "uboot" ? R.sub.noiseDecoys + (has("ubGtk") ? R.sub.gtkPlus : 0) : 0,
      equipment: equipKeysFor(o.shipClass).filter(has),
    },
    yardPoints: 0,
    results: [],
    ...(o.ereignisse ? { ereignisse: true } : {}),
  };
}

/** Fahrt zur aktuellen Etappe (Schiff übernimmt Schaden, Vorräte, Ausrüstung). */
export function campaignGame(c: CampaignState, R: Rules = RULES): GameState {
  if (c.status !== "werft") throw new Error("Der Feldzug ist beendet.");
  const leg = c.legs[c.index] as CampaignLeg;
  const sh = c.ship;
  const g = newGame(
    {
      seed: leg.seed,
      difficulty: leg.difficulty,
      shipClass: c.shipClass,
      mission: leg.mission,
      theater: leg.theater,
      carry: { hull: sh.hull, flaFk: sh.flaFk, decoys: sh.decoys, equipment: sh.equipment, torpedoes: sh.torpedoes, noiseDecoys: sh.noiseDecoys, seeziel: sh.seeziel, ujagd: sh.ujagd, minen: sh.minen },
      ...(c.ereignisse ? { ereignisse: true } : {}),
    },
    R,
  );
  g.feldzug = c.seed;
  return g;
}

/** Werftpunkte für eine Fahrt. */
export function yardPointsFor(r: FahrtErgebnis, R: Rules = RULES): number {
  const P = R.campaign.points;
  return P.base + (r.success ? P.success : 0) + (r.success && r.rank === "Lotse" ? P.lotse : 0) + (r.success && r.rank === "Schatten" ? P.schatten : 0);
}

/** Beendete Fahrt eintragen: Schiff übernehmen, Werftpunkte gutschreiben, nächste Etappe oder Ende. */
export function finishLeg(c0: CampaignState, g: GameState, R: Rules = RULES): CampaignState {
  if (g.status === "laufend") throw new Error("Die Fahrt läuft noch.");
  const c = structuredClone(c0);
  const r = summarizeResult(g, R);
  c.results.push(r);
  const sh = g.ship;
  c.ship = { ...c.ship, hull: sh.hull, flaFk: sh.flaFk, decoys: sh.decoys, torpedoes: sh.torpedoes ?? 0, noiseDecoys: sh.noiseDecoys ?? 0, ...(sh.seeziel !== undefined ? { seeziel: sh.seeziel } : {}), ...(sh.ujagd !== undefined ? { ujagd: sh.ujagd } : {}), ...(sh.minen !== undefined ? { minen: sh.minen } : {}) };
  if (g.status === "versenkt") {
    c.status = "versenkt";
    return c;
  }
  c.yardPoints += yardPointsFor(r, R);
  c.index++;
  if (c.index >= c.legs.length) c.status = "beendet";
  return c;
}

export interface YardOrder {
  repair?: number; // Rumpfpunkte
  fla?: number; // Werftpunkte für Fla-FK (je Punkt 2)
  decoys?: number; // Täuschkörpersalven
  torpedoes?: number; // Werftpunkte für Torpedos (je Punkt 2)
  gtk?: number; // Geräuschtäuschkörper
  add?: EquipKey[]; // Ausrüstung einbauen (kostet ihre Punkte)
  remove?: EquipKey[]; // Ausrüstung ausbauen (ohne Erstattung)
}

export function yardCost(o: YardOrder, R: Rules = RULES): number {
  const C = R.campaign.costs;
  return (o.repair ?? 0) * C.hull + (o.fla ?? 0) + (o.decoys ?? 0) * C.decoy + (o.torpedoes ?? 0) + (o.gtk ?? 0) * C.gtk + equipCost(o.add ?? [], R);
}

export function validateYard(c: CampaignState, o: YardOrder, R: Rules = RULES): string | null {
  if (c.status !== "werft") return "Die Werft ist geschlossen.";
  for (const v of [o.repair, o.fla, o.decoys, o.torpedoes, o.gtk]) if (v !== undefined && (!Number.isInteger(v) || v < 0)) return "Nur ganze, positive Mengen.";
  if (yardCost(o, R) > c.yardPoints) return `Nicht genug Werftpunkte (${c.yardPoints}).`;
  if ((o.repair ?? 0) > c.ship.hullMax - c.ship.hull) return "So viel Schaden gibt es nicht.";
  const sub = c.shipClass === "uboot";
  if (sub && ((o.fla ?? 0) > 0 || (o.decoys ?? 0) > 0)) return "Das U-Boot hat keine Fla-FK und Täuschkörper.";
  if (!sub && ((o.torpedoes ?? 0) > 0 || (o.gtk ?? 0) > 0)) return "Torpedos und Geräuschtäuschkörper nur für das U-Boot.";
  const next = c.ship.equipment.filter((k) => !(o.remove ?? []).includes(k));
  if ((o.add ?? []).some((k) => next.includes(k))) return "Diese Ausrüstung ist schon an Bord.";
  return validateEquipment([...next, ...(o.add ?? [])], R, c.shipClass);
}

/** Werftauftrag ausführen. */
export function applyYard(c0: CampaignState, o: YardOrder, R: Rules = RULES): CampaignState {
  const err = validateYard(c0, o, R);
  if (err) throw new Error(err);
  const c = structuredClone(c0);
  const C = R.campaign.costs;
  c.yardPoints -= yardCost(o, R);
  c.ship.hull += o.repair ?? 0;
  c.ship.flaFk += (o.fla ?? 0) * C.fla;
  c.ship.decoys += o.decoys ?? 0;
  c.ship.torpedoes += (o.torpedoes ?? 0) * C.torpedo;
  c.ship.noiseDecoys += o.gtk ?? 0;
  const next = c.ship.equipment.filter((k) => !(o.remove ?? []).includes(k)).concat(o.add ?? []);
  c.ship.equipment = equipKeysFor(c.shipClass).filter((k) => next.includes(k));
  return c;
}

export interface CampaignScore {
  legs: { mission: MissionKey; success: boolean; score: number }[];
  legScore: number;
  bonus: number;
  total: number;
  successes: number;
  survived: boolean;
}

/** Endwertung: Summe der Fahrten + 200 je erfüllter Mission + 300, wenn das Schiff überlebt. */
export function campaignScore(c: CampaignState, R: Rules = RULES): CampaignScore {
  const B = R.campaign.bonus;
  const successes = c.results.filter((r) => r.success).length;
  const survived = c.status === "beendet";
  const legScore = c.results.reduce((a, r) => a + r.score, 0);
  const bonus = successes * B.perSuccess + (survived ? B.survived : 0);
  return { legs: c.results.map((r) => ({ mission: r.mission, success: r.success, score: r.score })), legScore, bonus, total: legScore + bonus, successes, survived };
}
