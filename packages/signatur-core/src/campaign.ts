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
  seeziel?: number; // 0.7: Seezielflugkörper (Stück, höchstens bis voll)
  ujagd?: number; // 0.7: Leichttorpedos (Stück, höchstens bis voll)
  minen?: number; // 0.7: Minen des U-Boots (Stück, höchstens bis voll; je Werftpunkt 2)
  add?: EquipKey[]; // Ausrüstung einbauen (kostet ihre Punkte)
  remove?: EquipKey[]; // Ausrüstung ausbauen (ohne Erstattung)
}

/** Nachladbare Waffen der eigenen Aktionen (REGELN 21). */
export type YardWaffe = "seeziel" | "ujagd" | "minen";
export const YARD_WAFFEN: YardWaffe[] = ["seeziel", "ujagd", "minen"];
export const YARD_WAFFEN_NAMEN: Record<YardWaffe, string> = { seeziel: "Seezielflugkörper", ujagd: "Leichttorpedos", minen: "Minen" };

/** Voller Vorrat einer Waffe bei dieser Ausrüstung (0: das Schiff hat die Waffe nicht). */
export function yardStockMax(cls: ShipClass, equipment: EquipKey[], art: YardWaffe, R: Rules = RULES): number {
  const W = R.waffen;
  if (art === "seeziel") return cls !== "uboot" && equipment.includes("seeziel") ? W.seeziel.vorrat : 0;
  if (art === "ujagd") return cls === "uboot" ? 0 : (cls === "fregatte" ? W.ujagd.fregatte : 0) + (equipment.includes("ujagd") ? W.ujagd.plus : 0);
  return cls === "uboot" && equipment.includes("ubMinen") ? W.minen.vorrat : 0;
}

/** Vorrat jetzt und voll je Waffe (fehlt das Feld: voller Vorrat aus der Ausrüstung, wie im Spiel). */
export function yardStock(c: CampaignState, R: Rules = RULES): Record<YardWaffe, { jetzt: number; voll: number }> {
  const out = {} as Record<YardWaffe, { jetzt: number; voll: number }>;
  for (const art of YARD_WAFFEN) {
    const voll = yardStockMax(c.shipClass, c.ship.equipment, art, R);
    out[art] = { jetzt: Math.min(voll, c.ship[art] ?? voll), voll };
  }
  return out;
}

/** Werftpunkte für das Nachladen von `n` Stück einer Waffe (je angefangene Packung). */
export function reloadCost(art: YardWaffe, n: number, R: Rules = RULES): number {
  const r = R.campaign.reload[art];
  return Math.ceil(Math.max(0, n) / r.stueck) * r.punkte;
}

/** Vorrat nach dem Umbau des Auftrags, vor dem Nachladen (Ausbau kappt auf den neuen vollen Vorrat, Einbau legt
 *  dessen Zuwachs dazu). Für die Anzeige: nachladbar sind `voll − jetzt`. */
export function yardStockAfter(c: CampaignState, o: YardOrder, R: Rules = RULES): Record<YardWaffe, { jetzt: number; voll: number }> {
  return stockAfterRefit(c, o, R).stock;
}

function stockAfterRefit(c: CampaignState, o: YardOrder, R: Rules): { equipment: EquipKey[]; stock: Record<YardWaffe, { jetzt: number; voll: number }> } {
  const next = c.ship.equipment.filter((k) => !(o.remove ?? []).includes(k)).concat(o.add ?? []);
  const equipment = equipKeysFor(c.shipClass).filter((k) => next.includes(k));
  const before = yardStock(c, R);
  const without = c.ship.equipment.filter((k) => !(o.remove ?? []).includes(k));
  const stock = {} as Record<YardWaffe, { jetzt: number; voll: number }>;
  for (const art of YARD_WAFFEN) {
    const voll = yardStockMax(c.shipClass, equipment, art, R);
    const kept = Math.min(before[art].jetzt, yardStockMax(c.shipClass, without, art, R));
    const gain = voll - yardStockMax(c.shipClass, without, art, R);
    stock[art] = { jetzt: Math.min(voll, kept + Math.max(0, gain)), voll };
  }
  return { equipment, stock };
}

export function yardCost(o: YardOrder, R: Rules = RULES): number {
  const C = R.campaign.costs;
  const reload = YARD_WAFFEN.reduce((a, art) => a + reloadCost(art, o[art] ?? 0, R), 0);
  return (o.repair ?? 0) * C.hull + (o.fla ?? 0) + (o.decoys ?? 0) * C.decoy + (o.torpedoes ?? 0) + (o.gtk ?? 0) * C.gtk + reload + equipCost(o.add ?? [], R);
}

export function validateYard(c: CampaignState, o: YardOrder, R: Rules = RULES): string | null {
  if (c.status !== "werft") return "Die Werft ist geschlossen.";
  for (const v of [o.repair, o.fla, o.decoys, o.torpedoes, o.gtk, o.seeziel, o.ujagd, o.minen]) if (v !== undefined && (!Number.isInteger(v) || v < 0)) return "Nur ganze, positive Mengen.";
  if (yardCost(o, R) > c.yardPoints) return `Nicht genug Werftpunkte (${c.yardPoints}).`;
  if ((o.repair ?? 0) > c.ship.hullMax - c.ship.hull) return "So viel Schaden gibt es nicht.";
  const sub = c.shipClass === "uboot";
  if (sub && ((o.fla ?? 0) > 0 || (o.decoys ?? 0) > 0)) return "Das U-Boot hat keine Fla-FK und Täuschkörper.";
  if (!sub && ((o.torpedoes ?? 0) > 0 || (o.gtk ?? 0) > 0)) return "Torpedos und Geräuschtäuschkörper nur für das U-Boot.";
  const next = c.ship.equipment.filter((k) => !(o.remove ?? []).includes(k));
  if ((o.add ?? []).some((k) => next.includes(k))) return "Diese Ausrüstung ist schon an Bord.";
  const eqErr = validateEquipment([...next, ...(o.add ?? [])], R, c.shipClass);
  if (eqErr) return eqErr;
  const { stock } = stockAfterRefit(c, o, R);
  for (const art of YARD_WAFFEN) {
    const n = o[art] ?? 0;
    if (!n) continue;
    if (!stock[art].voll) return art === "minen" ? "Minen nur für das U-Boot mit Minen an Bord." : art === "seeziel" ? "Seezielflugkörper brauchen die Ausrüstung." : "Leichttorpedos: Fregatte oder Ausrüstung „Leichttorpedos“.";
    if (n > stock[art].voll - stock[art].jetzt) return `${YARD_WAFFEN_NAMEN[art]}: höchstens bis zum vollen Vorrat (${stock[art].jetzt}/${stock[art].voll}).`;
  }
  return null;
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
  const { equipment, stock } = stockAfterRefit(c0, o, R);
  c.ship.equipment = equipment;
  for (const art of YARD_WAFFEN) {
    const v = stock[art].jetzt + (o[art] ?? 0);
    // Felder nur schreiben, wenn sie etwas sagen (fehlt das Feld, gilt der volle Vorrat – alte Stände bleiben gleich)
    if (c.ship[art] !== undefined || v !== stock[art].voll) c.ship[art] = v;
  }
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
