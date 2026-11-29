// Gegner-Schnittstelle (Abschnitt 15.4): Alle Entscheidungen der Gegenseite laufen über EnemyController. Er bekommt nur
// die EnemyView (gegnerisches Wissen: eigene Einheiten, eigene Kontakte und Meldungen, Kettenstände, Karte, Umwelt),
// nie die wahre Lage des Spielers. Die eingebaute KI (enemyAI) ist eine Implementierung; ein menschlicher Gegner wäre
// eine andere. Der Kern prüft jeden Befehl (applyEnemyOrders) und verwirft Unerlaubtes.
import type { Hex } from "./hex.ts";
import { dist, key, neighbors } from "./hex.ts";
import type { Rng } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { bfs, inBounds, isWater, terrain } from "./map.ts";
import { isPositional } from "./chain.ts";
import { envOf } from "./env.ts";
import { turnsOf } from "./mission.ts";
import { isAir, unitKey, unitSpeed } from "./units.ts";
import type { UnitKey } from "./types.ts";
import type { Cover, Difficulty, Env, GameMap, GameState, MissionKey, ShipClass, Side, TheaterKey, Threat, ThreatType, ThreatVariant } from "./types.ts";

export interface EnemyUnitView {
  id: string;
  type: ThreatType;
  variant?: ThreatVariant;
  side: string;
  pos: Hex;
  alive: boolean;
  active: boolean;
  ammo: number;
  speed: number;
  hexes?: Hex[];
  goal?: Hex;
  dir: number;
  row: number;
  homeId?: string;
}

export interface EnemySideView {
  id: string;
  chain: number;
  track: Hex | null;
  report: { pos: Hex; turn: number } | null;
  fixes: { pos: Hex; turn: number }[];
  assigned: string | null;
}

/** Was die Gegenseite weiß – Gegenstück zur Spielersicht. */
export interface EnemyView {
  turn: number;
  turns: number;
  map: GameMap;
  difficulty: Difficulty;
  mission: MissionKey;
  theater: TheaterKey;
  env: Env;
  layer: boolean;
  cover: Cover | null;
  targetClass: ShipClass; // Art des Gegners (Schiff oder U-Boot) ist bekannt
  units: EnemyUnitView[];
  sides: EnemySideView[];
  /** Eigene Sensorergebnisse der letzten 3 Züge; pos nur bei Ortung (auch Fehlmeldungen und Frachter). */
  contacts: { turn: number; threatId: string; hit: boolean; pos: Hex | null }[];
  /** 0.6.0: eigene Verstärkung, die noch nicht da ist (erscheint ab `turn` am Nordrand als neue Einheit in `units`). */
  reinforcements?: { turn: number; unit: UnitKey }[];
  /** 0.7: durch Waffen des Spielers verlorene eigene Einheiten (Zug, Ort des Verlusts). */
  losses?: { id: string; unit: UnitKey; turn: number; pos: Hex }[];
}

export interface EnemyOrders {
  moves: Record<string, Hex>; // Zielfeld je Einheit (innerhalb ihrer Fahrt)
  activeSonar: string[]; // Einheiten, die aktiv senden (Fregatte, Zerstörer)
  holdFire: string[]; // Einheiten mit Feuerverbot
  sensorsOff: string[]; // Einheiten mit abgeschalteten Sensoren
  notes?: Record<string, { dir?: number; row?: number }>; // Merkzettel der KI (Streifenrichtung)
}

export type EnemyController = (view: EnemyView, rng: Rng, R: Rules) => EnemyOrders;

export function enemyView(s: GameState, R: Rules): EnemyView {
  const open = s.theater === "offen";
  const coming = (s.ereignisse ?? []).filter((e) => e.art === "verstaerkung" && !e.threatId && e.stand !== "entfallen").map((e) => ({ turn: e.wirksam, unit: e.einheit ?? ("schnellboot" as UnitKey) }));
  return {
    ...(coming.length ? { reinforcements: coming } : {}),
    ...(s.verluste?.length ? { losses: s.verluste.map((l) => ({ id: l.id, unit: l.unit, turn: l.zug, pos: l.pos })) } : {}),
    turn: s.turn,
    turns: turnsOf(s, R),
    map: s.map,
    difficulty: s.difficulty,
    mission: s.mission ?? "durchbruch",
    theater: s.theater ?? "sund",
    env: envOf(s),
    layer: !!s.layer,
    cover: s.cover ?? null,
    targetClass: s.ship.cls,
    units: s.threats.map((t) => ({
      id: t.id,
      type: t.type,
      ...(t.variant ? { variant: t.variant } : {}),
      side: t.side,
      pos: t.pos,
      alive: t.alive,
      active: t.active,
      ammo: t.ammo,
      speed: unitSpeed(t, open, R),
      ...(t.hexes ? { hexes: t.hexes } : {}),
      ...(t.goal ? { goal: t.goal } : {}),
      dir: t.dir,
      row: t.row,
      ...(t.homeId ? { homeId: t.homeId } : {}),
    })),
    sides: s.sides.map((x) => ({ id: x.id, chain: x.chain, track: x.track, report: x.report, fixes: x.fixes ?? [], assigned: x.assigned })),
    contacts: s.log.slice(-3).flatMap((t) =>
      t.contacts.map((c) => ({ turn: c.turn, threatId: c.threatId, hit: c.hit, pos: c.hit ? (c.reported ?? (isPositional(c, R) ? (c.at ?? null) : null)) : null })),
    ),
  };
}

/** Darf die Einheit in einem Zug von a nach b? Flugzeuge frei, U-Boote nur Tiefwasser, Schiffe über Wasser. */
export function canMove(t: Threat, b: Hex, m: GameMap, speed: number): boolean {
  if (!inBounds(m, b)) return false;
  if (isAir(t)) return dist(t.pos, b) <= speed;
  const k = unitKey(t);
  if (speed <= 0) return false;
  if (k === "uboot") return terrain(m, b) === "tief" && (subTree(m, t.pos, speed).get(key(b)) ?? 99) <= speed;
  return isWater(m, b) && (bfs(m, t.pos, speed).get(key(b))?.d ?? 99) <= speed;
}

function subTree(m: GameMap, from: Hex, max: number): Map<string, number> {
  const out = new Map<string, number>([[key(from), 0]]);
  let front = [from];
  for (let d = 1; d <= max; d++) {
    const nx: Hex[] = [];
    for (const h of front)
      for (const n of neighbors(h)) {
        if (!inBounds(m, n) || terrain(m, n) !== "tief" || out.has(key(n))) continue;
        out.set(key(n), d);
        nx.push(n);
      }
    front = nx;
  }
  return out;
}

/** Verfügbarkeit nach festen Regeln (keine Entscheidung): Flugzeuge ab ihrem Zug, Satelliten nur beim Überflug. */
export function prepareEnemies(s: GameState, R: Rules): void {
  for (const t of s.threats) {
    if (!t.alive) continue;
    t.activeSonar = false;
    if (t.variant === "satellit") {
      const p = (t.passes ?? []).find((x) => x.turn === s.turn);
      t.active = !!p;
      if (p) t.pos = { c: p.col, r: Math.floor(s.map.rows / 2) };
    } else if (t.variant === "ujagdheli") {
      if (!t.active && s.turn >= R.units.ujagdheli.fromTurn) t.active = true;
    } else if (s.mission === "abschuetteln" && t.type === "aufklaerer" && t.id === s.threats.find((x) => x.type === "aufklaerer" && !x.variant)?.id) {
      // Fühlungshalter: dreht nach shadowTurns ab, die Ablösung erscheint reliefAfter Züge später am Rand
      const A = R.missions.abschuetteln;
      if (s.turn === A.shadowTurns + 1) t.active = false;
      if (s.turn === A.shadowTurns + 1 + A.reliefAfter) {
        t.active = true;
        t.pos = { c: t.pos.c < s.map.cols / 2 ? s.map.cols - 1 : 0, r: Math.floor(s.map.rows / 2) };
        t.dir = t.pos.c === 0 ? 1 : -1;
        t.row = t.pos.r;
        t.justArrived = true;
      }
    } else if (t.type === "aufklaerer" && !t.active && s.turn >= R.aircraft.fromTurn) {
      t.active = true;
      t.justArrived = true;
    }
  }
}

/** Befehle prüfen und ausführen; Unerlaubtes wird verworfen. */
export function applyEnemyOrders(s: GameState, o: EnemyOrders, R: Rules): void {
  const open = s.theater === "offen";
  for (const t of s.threats) {
    if (!t.alive) continue;
    const dest = o.moves[t.id];
    if (dest && t.active && t.variant !== "satellit" && !t.justArrived && canMove(t, dest, s.map, unitSpeed(t, open, R))) t.pos = dest;
    delete t.justArrived;
    const note = o.notes?.[t.id];
    if (note?.dir !== undefined) t.dir = note.dir;
    if (note?.row !== undefined) t.row = note.row;
    const k = unitKey(t);
    t.activeSonar = o.activeSonar.includes(t.id) && (k === "ujagdfregatte" || k === "zerstoerer") && s.ship.cls === "uboot";
    t.holdFire = o.holdFire.includes(t.id) || undefined;
    t.sensorsOff = o.sensorsOff.includes(t.id) || undefined;
    if (!t.holdFire) delete t.holdFire;
    if (!t.sensorsOff) delete t.sensorsOff;
  }
}

/** Unterdrückt Befehle: alle bleiben stehen (Hilfe für Tests). */
export const passiveEnemy: EnemyController = () => ({ moves: {}, activeSonar: [], holdFire: [], sensorsOff: [] });

export type { Side };
