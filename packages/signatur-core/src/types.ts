// Spielstand: reine, serialisierbare Daten (JSON). Die wahre Lage (threats, sides, log) darf die Oberfläche erst in
// der Nachbesprechung zeigen; während der Fahrt nur marks, bearings und messages.
import type { Hex } from "./hex.ts";

export type Terrain = "land" | "tief" | "flach" | "eng";
export type Difficulty = "leicht" | "normal" | "schwer";
export type ShipClass = "korvette" | "fregatte";
export type Speed = "schleich" | "marsch" | "aeusserste";
export type Emission = "frei" | "begrenzt" | "still";
export type SigKey = "radar" | "ir" | "akustik" | "magnetik" | "sicht" | "abstrahlung";
export type ThreatType = "kuestenradar" | "peilstation" | "aufklaerer" | "batterie" | "uboot";
export type Status = "laufend" | "durchbruch" | "versenkt" | "zeit";
export type Aspect = "bug" | "schraeg" | "breit";

export interface GameMap {
  cols: number;
  rows: number;
  cells: Terrain[]; // zeilenweise, Index r * cols + c
  start: Hex;
}

export interface Threat {
  id: string;
  type: ThreatType;
  side: string;
  pos: Hex;
  alive: boolean;
  ammo: number; // Salven (Batterie) oder Torpedos (U-Boot)
  active: boolean; // Aufklärer: in der Luft
  dir: number; // Aufklärer: Flugrichtung Ost (+1) / West (−1)
  row: number; // Aufklärer: Streifenreihe
}

export interface Side {
  id: string;
  chain: number;
  maxChain: number;
  report: { pos: Hex; turn: number } | null;
  track: Hex | null;
  assigned: string | null;
}

export interface Orders {
  path: Hex[]; // Hexe, die das Schiff betritt (ohne Startfeld); leer = liegen bleiben
  speed: Speed;
  emission: Emission;
  refBearing: number | null; // Bezugspeilung für die Lage-Vorschau
  irSuppression: boolean;
  darken: boolean;
  degauss: boolean;
  fightFire: boolean;
}

export interface ShipState {
  cls: ShipClass;
  pos: Hex;
  heading: number;
  hull: number;
  hullMax: number;
  fire: boolean;
  flaFk: number;
  decoys: number;
  defenseUsed: number;
  hits: number;
  track: Hex[];
}

export type Sigs = Record<SigKey, number>;

export interface ContactRecord {
  turn: number;
  threatId: string;
  type: ThreatType;
  side: string;
  sig: SigKey;
  value: number;
  dist: number;
  need: number;
  prob: number;
  roll: number;
  hit: boolean;
  aspect: Aspect | null;
  causes: string[];
}

export interface AttackRecord {
  turn: number;
  by: string;
  kind: "flugkoerper" | "torpedo";
  count: number;
  hits: number;
  lines: string[];
}

export interface TurnRecord {
  turn: number;
  from: Hex;
  to: Hex;
  orders: Orders;
  sigs: Sigs;
  contacts: ContactRecord[];
  chains: Record<string, number>;
  events: string[];
  attacks: AttackRecord[];
}

export type MsgLevel = "info" | "vorsicht" | "gefahr";

export interface Message {
  turn: number;
  level: MsgLevel;
  text: string;
}

export interface Mark {
  id: string;
  kind: ThreatType;
  label: string;
  pos: Hex;
  source: "lagebrief" | "radar" | "sicht";
  turn: number;
}

export interface BearingLine {
  turn: number;
  from: Hex;
  bearing: number;
  label: string;
}

export interface GameState {
  version: number;
  seed: string;
  difficulty: Difficulty;
  rng: number;
  turn: number; // als Nächstes zu spielender Zug (1…12)
  map: GameMap;
  night: boolean;
  ship: ShipState;
  threats: Threat[];
  sides: Side[];
  status: Status;
  log: TurnRecord[];
  messages: Message[];
  marks: Mark[];
  bearings: BearingLine[];
  brief: string[];
}
