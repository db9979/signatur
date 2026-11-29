// Spielstand: reine, serialisierbare Daten (JSON). Die wahre Lage (threats, sides, log) darf die Oberfläche erst in
// der Nachbesprechung zeigen; während der Fahrt nur marks, bearings und messages.
import type { Hex } from "./hex.ts";

export type Terrain = "land" | "tief" | "flach" | "eng";
export type Difficulty = "leicht" | "normal" | "schwer";
export type ShipClass = "korvette" | "fregatte";
export type Speed = "schleich" | "marsch" | "aeusserste";
export type Emission = "frei" | "begrenzt" | "still";
export type SigKey = "radar" | "ir" | "akustik" | "magnetik" | "sicht" | "abstrahlung";
export type ThreatType =
  | "kuestenradar"
  | "peilstation"
  | "aufklaerer"
  | "batterie"
  | "uboot"
  | "schnellboot"
  | "fischer"
  | "minenfeld";
export type Weather = "klar" | "dunst" | "seegang" | "ducting";
export type EquipKey =
  | "ram"
  | "abgas"
  | "entkopplung"
  | "entmag"
  | "flaPlus"
  | "tkPlus"
  | "stoer"
  | "schleppsonar"
  | "schlepptk"
  | "heli";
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
  ammo: number; // Salven (Batterie, Schnellboot) oder Torpedos (U-Boot)
  active: boolean; // Aufklärer: in der Luft
  hexes?: Hex[]; // Minenfeld: alle verminten Felder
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
  jam: boolean; // Störsender (Ausrüstung)
  heli: boolean; // Bordhubschrauber starten (Ausrüstung, 1× je Fahrt)
  gunTarget: string | null; // Bordgeschütz auf eine eigene Sichtung (Mark-ID)
}

/** Umwelt eines Zugs (Vorlage Abschnitt 4). */
export interface Env {
  night: boolean;
  weather: Weather;
}

/** Abschnitt des Wetterplans: gilt ab Zug `from` bis zum nächsten Abschnitt. */
export interface EnvPhase extends Env {
  from: number;
}

/** Absichtlicher Fehler im Lagebrief: eine echte Bedrohung fehlt oder eine erfundene steht zu viel darin. */
export interface BriefError {
  kind: "fehlt" | "zuviel";
  type: ThreatType;
  threatId: string | null;
  pos: Hex | null;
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
  equipment: EquipKey[];
  heliUsed: boolean;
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
  reported?: Hex; // Ort, den der Sensor meldet (Fischer: 30 % Fehlmeldung)
  falseReport?: boolean;
  jammed?: boolean; // durch Störsender unterdrückt
}

export interface MineRecord {
  turn: number;
  threatId: string;
  at: Hex;
  sig: SigKey;
  value: number;
  need: number;
  prob: number;
  roll: number;
  hit: boolean;
}

/** Was eine gegnerische Seite nach dem Zug zu wissen glaubt (für die Nachbesprechung aus Gegnersicht). */
export interface SideView {
  chain: number;
  track: Hex | null;
  report: { pos: Hex; turn: number } | null;
}

export interface AttackRecord {
  turn: number;
  by: string;
  kind: "flugkoerper" | "torpedo" | "mine" | "geschuetz";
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
  env: Env;
  mines: MineRecord[];
  views: Record<string, SideView>;
  threatPos: Record<string, Hex>; // Orte aller Bedrohungen nach der gegnerischen Bewegung
  alive: Record<string, boolean>;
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
  source: "lagebrief" | "radar" | "sicht" | "sonar" | "heli" | "mine";
  turn: number;
  threatId?: string; // nur bei eigenen Sichtungen (Ziel für das Bordgeschütz)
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
  night: boolean; // Umwelt des als Nächstes zu spielenden Zugs
  weather: Weather;
  envPlan: EnvPhase[]; // wahrer Wetterplan (erst in der Nachbesprechung zeigen)
  forecast: string[]; // Vorhersage mit Unsicherheit für den Lagebrief
  ship: ShipState;
  threats: Threat[];
  sides: Side[];
  status: Status;
  log: TurnRecord[];
  messages: Message[];
  marks: Mark[];
  bearings: BearingLine[];
  brief: string[];
  briefErrors: BriefError[]; // erst in der Nachbesprechung zeigen
  equipped: boolean; // Ausrüstung gewählt (vor dem Auslaufen)
}
