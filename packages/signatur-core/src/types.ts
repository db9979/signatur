// Spielstand: reine, serialisierbare Daten (JSON). Die wahre Lage (threats, sides, log) darf die Oberfläche erst in
// der Nachbesprechung zeigen; während der Fahrt nur marks, bearings und messages.
import type { Hex } from "./hex.ts";

export type Terrain = "land" | "tief" | "flach" | "eng";
export type Difficulty = "leicht" | "normal" | "schwer";
export type ShipClass = "korvette" | "fregatte" | "uboot";
/** Missionen (Abschnitt 15.2). Fehlt das Feld im Spielstand, gilt „durchbruch“. */
export type MissionKey =
  | "durchbruch"
  | "lauschposten"
  | "geleit"
  | "minenluecke"
  | "abfangen"
  | "sperrlinie" // Offene See
  | "treffpunkt" // Offene See
  | "abschuetteln"; // Offene See
/** Schauplätze (Abschnitt 15.3). Fehlt das Feld, gilt „sund“. */
export type TheaterKey = "sund" | "fjord" | "inselkette" | "kueste" | "offen";
/** Tiefe des eigenen U-Boots (Abschnitt 15.7). */
export type Depth = "aufgetaucht" | "sehrohr" | "tief";
/** Neue Gegner ohne eigenen ThreatType (Anzeige über `type`, Regeln über `variant`): U-Jagd-Hubschrauber (type
 *  „aufklaerer“), U-Jagd-Fregatte (type „schnellboot“), Horchkette (type „peilstation“), Geleitzug (type „schnellboot“). */
export type ThreatVariant =
  | "ujagdheli"
  | "ujagdfregatte"
  | "horchkette"
  | "geleitzug"
  | "satellit" // type „aufklaerer“, fester Überflugplan
  | "zerstoerer" // type „schnellboot“, gegnerischer Verband
  | "funkpeil" // type „peilstation“, Funkpeilung auf große Entfernung
  | "handel"; // type „fischer“, Handelsschiff als unzuverlässiger Melder
/** Einheit nach Regeln: Variante, sonst Typ. */
export type UnitKey = ThreatType | ThreatVariant;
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
  | "heli"
  | "minensonar" // Stufe 3: Minenmeidesonar (Schiffe)
  // Stufe 3: Ausrüstung des U-Boots (eigene Liste, UBOOT_EQUIP_KEYS)
  | "ubAnechoic"
  | "ubBatterie"
  | "ubGtk"
  | "ubTorpedo"
  | "ubSchnorchel"
  | "ubAntenne"
  // 0.7 Waffen (REGELN 21)
  | "seeziel" // Seezielflugkörper (Korvette, Fregatte)
  | "ujagd" // Leichttorpedos zur U-Jagd (Korvette: ermöglicht sie, Fregatte: mehr Vorrat)
  | "ubMinen"; // Minen zum Legen (U-Boot)
/** „durchbruch“ = Auftrag erfüllt (jede Mission); „verloren“ = Versorger gesunken (Geleit). */
export type Status = "laufend" | "durchbruch" | "versenkt" | "zeit" | "verloren";
export type Aspect = "bug" | "schraeg" | "breit";

export interface GameMap {
  cols: number;
  rows: number;
  cells: Terrain[]; // zeilenweise, Index r * cols + c
  start: Hex;
  theater?: TheaterKey; // Stufe 3
  name?: string; // erfundener Ortsname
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
  variant?: ThreatVariant; // Stufe 3: neue Gegner
  activeSonar?: boolean; // Fregatte/Hubschrauber: sendet in diesem Zug (verrät sich)
  goal?: Hex; // Geleitzug: Ziel am anderen Rand
  sensorsOff?: boolean; // Gegner-Befehl: Sensoren (und eigene Abstrahlung) aus
  passes?: { turn: number; col: number }[]; // Satellit: Überflüge (Zug, mittlere Spalte) – dem Spieler bekannt
  homeId?: string; // Bordhubschrauber: gehört zu diesem Schiff
  holdFire?: boolean; // Gegner-Befehl: Feuer verboten
  justArrived?: boolean; // intern: Flugzeug erscheint in diesem Zug (bewegt sich noch nicht)
}

/** Offene See (15.8): ziehende Regenschauer, Handelsschiffe, Schallbereiche. Dem Spieler bekannt (Wetterkarte). */
export interface Cover {
  fronts: { center: Hex; radius: number; dc: number; dr: number }[]; // Regenschauer, ziehen je Zug um (dc, dr)
  freighters: { id: string; pos: Hex; dc: number }[]; // Handelsverkehr auf dem Schifffahrtsweg, zieht ost/west
  lane: number[]; // Reihen des Schifffahrtswegs
  sound: { center: Hex; radius: number; mod: number }[]; // Schallbereiche: +1 gut tragend, −1 schlecht tragend
}


export interface Side {
  id: string;
  chain: number;
  maxChain: number;
  report: { pos: Hex; turn: number } | null;
  track: Hex | null;
  assigned: string | null;
  fixes?: { pos: Hex; turn: number }[]; // Stufe 3: letzte Ortungen dieser Seite (gegnerisches Wissen, höchstens 4)
  noLaunch?: boolean; // 0.7.0, nur während eines Mehrspieler-Zugs: kein Feuerbefehl des Jägers (Kette hält auf 4)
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
  // Stufe 3, nur U-Boot (optional, Schiffe lassen sie weg):
  depth?: Depth; // Zieltiefe dieses Zugs (fehlt: bleibt)
  snorkel?: boolean; // Schnorcheln (Sehrohrtiefe, 1 KP)
  torpedoTarget?: string | null; // eigener Torpedo auf eine eigene Ortung (Mark-ID)
  repair?: boolean; // 0.6.0: technischen Ausfall beheben (2 KP, wirkt ab dem nächsten Zug)
  waffe?: WaffenBefehl | null; // 0.7: eine Waffe je Zug (REGELN 21)
  datenlink?: boolean; // 0.8.0 Gemeinsam: Datenlink senden (Abstrahlung +1, REGELN 22)
}

/** 0.7 Waffen (REGELN 21): Luftabwehr, Seezielflugkörper, U-Jagd (Leichttorpedo), Minen legen (U-Boot). */
export type WaffenArt = "fla" | "seeziel" | "ujagd" | "mine";

/** Waffenbefehl: `ziel` ist die Mark-ID einer eigenen Ortung (Minen: kein Ziel, gelegt wird auf dem eigenen Feld). */
export interface WaffenBefehl {
  art: WaffenArt;
  ziel?: string | null;
}

/** Ein Waffeneinsatz im Fahrtprotokoll (wahre Lage; Nachbesprechung). `detonation`: eigene Mine zündete unter einem Gegner. */
export interface WaffenRecord {
  art: WaffenArt;
  zug: number;
  at: Hex; // eigener Ort beim Einsatz bzw. Ort der Mine
  ziel?: string; // Bedrohungs-ID
  zielName?: string;
  treffer: boolean;
  chance: number; // Trefferchance (0–1); Minen legen: 1
  sig: { sig: SigKey; delta: number }[]; // Aufschlag in diesem Zug
  kette: { side: string; vorher: number; nachher: number }; // Verrat (vor den Entdeckungswürfen)
  bruch?: "melden" | "zuweisen" | "uboot"; // gebrochenes Kettenglied
  detonation?: boolean;
}

/** Eigene Mine (U-Boot): dem Spieler bekannt. */
export interface EigeneMine {
  id: string;
  pos: Hex;
  zug: number;
  scharf: boolean;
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
  // Stufe 3, nur U-Boot:
  depth?: Depth;
  battery?: number;
  batteryMax?: number;
  torpedoes?: number;
  noiseDecoys?: number; // Geräuschtäuschkörper
  // 0.7 Waffen (fehlt: Vorrat aus Klasse und Ausrüstung, siehe waffenVorrat)
  seeziel?: number;
  ujagd?: number;
  minen?: number;
  ausfall?: Ausfall; // 0.6.0: technischer Ausfall (Ereignis)
}

/** Technischer Ausfall (0.6.0): Radar aus (Abstrahlung höchstens begrenzt, kein eigenes Radar) oder Höchstfahrt Marsch;
 *  `rest` = noch betroffene Züge einschließlich des nächsten. */
export interface Ausfall {
  art: "radar" | "fahrt";
  rest: number;
}

/** Stufe 3, Mission Geleit: der Versorger. */
export interface EscortState {
  pos: Hex;
  heading: number;
  hull: number;
  hullMax: number;
  fire: boolean;
  hits: number;
  trail: number; // Index in ship.track, bis zu dem der Versorger gefolgt ist
  arrived: boolean;
}

/** Stufe 3: Missionsfortschritt. */
export interface Objective {
  mission: MissionKey;
  target: Hex | null; // Lauschposten: Zielfeld
  quiet: number; // Lauschposten: gezählte stille Züge
  quietNeed: number;
  phase: "hin" | "lauschen" | "zurueck" | "fertig";
  gap: Hex | null; // Minenlücke: unverminte Durchfahrt (wahr, erst in der Nachbesprechung zeigen)
  gapHint: Hex | null; // Minenlücke: was der Lagebrief nennt
  convoyHit: boolean; // Geleitzug abfangen
  meetTurn: number | null; // Treffpunkt: ab diesem Zug wartet der Versorger (Fenster meetWindow Züge)
  met: boolean; // Treffpunkt: Versorgung ohne Entdeckung gelungen
  zeroTurns: number; // Abschütteln: Züge in Folge mit Kette 0 überall
  shipArrived: boolean; // Geleit: Schiff schon am Ziel
  exitCols?: [number, number]; // 0.6.0, neuer Befehl: Ausfahrt am Nordrand nur zwischen diesen Spalten (einschließlich)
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
  target?: "schiff" | "versorger" | "frachter"; // Stufe 3: was gesehen wurde (Geleit; Frachter = Fehlkontakt)
  variant?: ThreatVariant;
  at?: Hex; // Stufe 3: wahrer Ort des Gesehenen
  channel?: string; // Stufe 3: Sensorkanal („Tauchsonar“, „Aktivsonar“, „MAD“ …)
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
  kind: "flugkoerper" | "torpedo" | "mine" | "geschuetz" | "fla" | "seeziel" | "ujagd" | "minenlegen" | "eigene_mine"; // 0.7: eigene Waffen (by „spieler“)
  target?: "schiff" | "versorger" | string; // Stufe 3: Ziel (Versorger oder beim eigenen Torpedo die Bedrohungs-ID)
  detail?: AttackDetail; // Stufe 3: strukturiert zusätzlich zu lines
  count: number;
  hits: number;
  lines: string[];
}

/** Angriff strukturiert: je Flugkörper, was die Abwehr erreicht hat (null = Stufe nicht eingesetzt). */
export interface AttackDetail {
  anzahl: number;
  warnzeit?: "lang" | "normal" | "kurz";
  flugkoerper?: { fla: boolean | null; tk: boolean | null; ciws: boolean | null; treffer: boolean }[];
  abwehrChance?: number; // Torpedo: Ausweich-/Täuschchance
  fehlziel?: boolean; // Angriff auf einen falschen Ort
  treffer: number;
  schaden: number; // Rumpfpunkte
  ziel: "schiff" | "versorger";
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
  // Stufe 3 (optional):
  sightings?: string[]; // eigene Aufklärung: Bedrohungs-IDs
  depth?: Depth; // U-Boot: Tiefe in diesem Zug
  battery?: number; // U-Boot: Batterie nach dem Zug
  escort?: { pos: Hex; hull: number } | null; // Geleit
  enemy?: EnemyOrdersRecord; // was die Gegenseite befohlen hat
  waffen?: WaffenRecord[]; // 0.7: eigene Waffeneinsätze und Detonationen eigener Minen
}

/** Kurzfassung der Gegnerbefehle für die Nachbesprechung. */
export interface EnemyOrdersRecord {
  activeSonar: string[];
  holdFire: string[];
  sensorsOff: string[];
}

export type MsgLevel = "info" | "vorsicht" | "gefahr";

export interface Message {
  turn: number;
  level: MsgLevel;
  text: string;
  event?: PlayerEvent; // Stufe 3: dasselbe strukturiert (nur Spielerwissen)
}

/** Strukturiertes Ereignis für die Spielersicht – genau das, was der Spieler wissen darf. */
export type PlayerEventKind =
  | "peilung" // ESM: Sender tastet
  | "verfolgung" // Radar schaltet auf Verfolgung
  | "feuerleitung" // Feuerleitradar: Feuerlösung
  | "funkspruch" // abgefangene Meldung
  | "anflug" // Flugkörperanflug
  | "torpedo" // Torpedo auf dich
  | "mine" // Minentreffer oder Minenmeidesonar
  | "wetter" // Wetter- oder Tag/Nacht-Wechsel
  | "sichtung" // eigenes Radar, Ausguck, Sehrohr, Hubschrauber
  | "sonar" // eigenes Sonar / Schleppsonar
  | "aktivsonar" // gegnerisches Aktivsonar gehört
  | "eigener_schuss" // Bordgeschütz oder eigener Torpedo
  | "auftrag" // Missionsfortschritt
  | "kette" // eigene Eingriffe gegen die Kette (Haken, Störsender)
  | "befehl" // 0.6.0: Einsatzbefehl (Zug 0) und neuer Befehl
  | "ereignis" // 0.6.0: Verstärkung (Warnpeilung), Notruf, technischer Ausfall, Reparatur, Wetterwarnung
  | "kettensprung" // 0.6.0: eine Kette sprang um 2 oder mehr (kette = neuer Stand, quelle = Sensoren); kein Deckel wie „kette“
  | "tastet" // 0.6.0: ESM hört einen Sender, der dich in diesem Zug nicht erfasst hat (Hinweis, keine Gefahr)
  | "verrat" // 0.7: eigener Waffeneinsatz verrät den Ort (kette = neuer Stand der Küste, quelle = Waffe)
  | "mine_gelegt" // 0.7: eigene Mine gelegt (hex)
  | "mine_detoniert" // 0.7: eigene Mine zündete unter einem Gegner (hex = Ort der Mine)
  | "nebenziel"; // 0.6.0: Nebenziel angekündigt, erfüllt (ok true) oder verfehlt (ok false); auch Notruf-Bergung

export interface PlayerEvent {
  art: PlayerEventKind;
  zug: number;
  quelle?: string; // z. B. „Küstenradar“, „Schnellboot“ (nur wenn der Spieler es wissen kann)
  peilung?: number; // Grad (mit Peilfehler, wie gemeldet)
  hex?: Hex; // Ort, wenn bekannt (eigene Sichtung)
  entfernung?: number;
  kette?: number; // gemeldeter Kettenstand (Störsender, Haken)
  ok?: boolean; // Ausgang (Abwehr gelungen, Treffer …)
  ereignis?: EreignisArt; // 0.6.0: zu welchem Ereignis die Meldung gehört
  ereignisId?: string; // 0.6.0: Ereignis-ID (GameState.ereignisse)
  waffe?: WaffenArt; // 0.7: zu welcher eigenen Waffe die Meldung gehört
}

/** 0.6.0: Ereignisse einer Fahrt (REGELN 16). */
export type EreignisArt = "neuer_befehl" | "nebenziel" | "verstaerkung" | "notruf" | "ausfall" | "wetter";
export type NebenzielArt = "aufklaeren" | "fischer" | "funkstille" | "sperren"; // 0.7: „sperren“ = Engpass mit Mine sperren

/** Ein Ereignis. Bis zur Ankündigung (`bekannt`) ist es wahre Lage und darf nicht gezeigt werden (knownEvents). */
export interface Ereignis {
  id: string;
  art: EreignisArt;
  zug: number; // Ankündigung am Ende dieses Zugs (0 = mit dem Einsatzbefehl)
  wirksam: number; // erster Zug, in dem es wirkt
  bekannt: boolean; // angekündigt
  stand: "geplant" | "laeuft" | "erfuellt" | "verfehlt" | "entfallen" | "vorbei";
  titel: string; // Kurztext für die Anzeige (erst ab Ankündigung zeigen)
  ziel?: Hex; // neuer Befehl: neues Zielfeld; Nebenziel: Ort der Marke; Notruf: Ort; Verstärkung: Ankunftsfeld
  spalten?: [number, number]; // neuer Befehl bei Randzielen: Ausfahrtkorridor
  nebenziel?: NebenzielArt;
  threatId?: string; // Nebenziel aufklären/Fischer: betroffene Einheit; Verstärkung: neue Einheit
  einheit?: UnitKey; // Verstärkung
  bis?: number; // spätester Zug (Funkstille, Notruf)
  bonus?: number; // Punkte bei Erfolg (Nebenziel 150, Notruf 200)
  ausfall?: Ausfall["art"];
  wetter?: Weather;
}

/** 0.6.0: Spielart; fehlt = normale Fahrt. */
export type GameMode = "schnell";

export interface Mark {
  id: string;
  kind: ThreatType;
  label: string;
  pos: Hex;
  source: "lagebrief" | "radar" | "sicht" | "sonar" | "heli" | "mine" | "ziel"; // „ziel“: Missionsziel
  turn: number;
  threatId?: string; // nur bei eigenen Sichtungen (Ziel für das Bordgeschütz)
  variant?: ThreatVariant; // Stufe 3: neue Gegner (Beschriftung über markLabel)
  verdacht?: boolean; // 0.6.0: „Minen?“ – vermutet nach einem Minentreffer (Nachbarfelder im Flachwasser), nicht geortet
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
  // Stufe 3 (optional; fehlen bei alten Spielständen):
  mission?: MissionKey;
  theater?: TheaterKey;
  turns?: number; // Zuganzahl dieser Fahrt (fehlt: RULES.turns)
  objective?: Objective;
  escort?: EscortState | null;
  layer?: boolean; // Sprungschicht vorhanden (U-Boot)
  daily?: string; // Tagesfahrt: Datum JJJJ-MM-TT
  cover?: Cover | null; // Offene See
  // 0.6.0 (optional):
  mode?: GameMode; // „schnell“ = Schnellfahrt (7 × 11, 8–10 Züge)
  feldzug?: string; // Etappe eines Feldzugs (dessen Seed)
  intro?: boolean; // Einführung: zählt als erste Fahrt der Laufbahn, nicht für Auszeichnungen und Statistik
  ereignisse?: Ereignis[]; // Ereignisse der Fahrt (nur mit Option „ereignisse“); Spielersicht: knownEvents()
  // 0.7 Waffen (optional):
  eigeneMinen?: EigeneMine[]; // eigene Minen (Spielerwissen)
  ersatz?: { id: string; unit: UnitKey; zug: number; side: string; home?: string; row: number }[]; // wahre Lage: Ersatz für abgeschossene Aufklärer
  verluste?: { id: string; unit: UnitKey; zug: number; pos: Hex; durch: WaffenArt }[]; // durch eigene Waffen verlorene Einheiten (Gegnerwissen)
}
