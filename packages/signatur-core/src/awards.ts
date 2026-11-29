// Auszeichnungen und Statistik (Abschnitt 15.6): reine Prüffunktionen über einem Fahrtergebnis und Bestwerte über
// einer Liste von Ergebnissen. Nur Messbares (erfundene Lagebrief-Angaben sind nicht messbar).
import type { Rules } from "./rules.ts";
import { RULES } from "./rules.ts";
import { buildDebrief, type SunkBy } from "./debrief.ts";
import { missionOf, turnsOf } from "./mission.ts";
import type { Difficulty, EreignisArt, GameMode, GameState, MissionKey, ShipClass, Status, TheaterKey } from "./types.ts";

/** Kurzfassung einer beendeten Fahrt (JSON, für Bestenliste und Feldzug). */
export interface FahrtErgebnis {
  seed: string;
  date?: string;
  mission: MissionKey;
  theater: TheaterKey;
  shipClass: ShipClass;
  difficulty: Difficulty;
  status: Status;
  success: boolean;
  turns: number;
  turnsMax: number;
  hull: number;
  hullMax: number;
  hits: number;
  maxChain: number;
  score: number;
  rank: string;
  shotsFired: number; // Bordgeschütz und eigene Torpedos
  defenseUsed: number; // Abwehrmittel (Fla-FK, Täuschkörper, Geräuschtäuschkörper)
  allNight: boolean;
  mineHits: number;
  escortHits: number | null; // Geleit: Treffer auf den Versorger
  neverSurfaced: boolean | null; // U-Boot: nie aufgetaucht
  briefMissing: number; // im Lagebrief fehlende Bedrohungen
  briefMissingFound: number; // davon selbst aufgeklärt
  // 0.6.0 (optional; fehlen bei alten Ergebnissen):
  mode?: GameMode; // „schnell“ = Schnellfahrt
  feldzug?: string; // Etappe eines Feldzugs (dessen Seed)
  intro?: boolean; // Einführung: keine Auszeichnungen, nicht in Statistik/Bestwerten; Laufbahn zählt sie
  versenktDurch?: SunkBy; // nur bei Status „versenkt“
  ereignisse?: boolean; // mit Ereignissen gespielt (zum Nachspielen: newGame-Option „ereignisse“)
  events?: EreignisArt[]; // Arten der Ereignisse dieser Fahrt
  sideGoals?: { art: "nebenziel" | "notruf"; titel: string; ok: boolean; bonus: number }[]; // Nebenziele und Notrufe
  bonus?: number; // Bonuspunkte darin (in score enthalten)
}

export function summarizeResult(s: GameState, R: Rules = RULES): FahrtErgebnis {
  const d = buildDebrief(s, R);
  const missing = s.briefErrors.filter((e) => e.kind === "fehlt" && e.threatId).map((e) => e.threatId as string);
  const seen = new Set(s.log.flatMap((t) => t.sightings ?? []));
  return {
    seed: s.seed,
    ...(s.daily ? { date: s.daily } : {}),
    mission: missionOf(s),
    theater: s.theater ?? "sund",
    shipClass: s.ship.cls,
    difficulty: s.difficulty,
    status: s.status,
    success: s.status === "durchbruch",
    turns: s.log.length,
    turnsMax: turnsOf(s, R),
    hull: s.ship.hull,
    hullMax: s.ship.hullMax,
    hits: s.ship.hits,
    maxChain: d.maxChain,
    score: d.total,
    rank: d.rank,
    shotsFired: s.log.reduce((a, t) => a + t.attacks.filter((x) => x.by === "spieler").length, 0),
    defenseUsed: s.ship.defenseUsed,
    allNight: s.log.length > 0 && s.log.every((t) => t.env.night),
    mineHits: s.log.reduce((a, t) => a + t.attacks.filter((x) => x.kind === "mine").length, 0),
    escortHits: s.escort ? s.escort.hits : null,
    neverSurfaced: s.ship.cls === "uboot" ? s.log.every((t) => t.depth !== "aufgetaucht") : null,
    briefMissing: missing.length,
    briefMissingFound: missing.filter((id) => seen.has(id)).length,
    ...(s.mode ? { mode: s.mode } : {}),
    ...(s.feldzug ? { feldzug: s.feldzug } : {}),
    ...(s.intro ? { intro: true } : {}),
    ...(d.versenktDurch ? { versenktDurch: d.versenktDurch } : {}),
    ...(s.ereignisse
      ? {
          ereignisse: true,
          events: s.ereignisse.map((e) => e.art),
          sideGoals: (d.sideGoals ?? []).map((g) => ({ art: g.art, titel: g.titel, ok: g.ok, bonus: g.bonus })),
          bonus: s.status === "versenkt" ? 0 : (d.sideGoals ?? []).reduce((a, g) => a + (g.ok ? g.bonus : 0), 0),
        }
      : {}),
  };
}

export interface Award {
  key: string;
  name: string;
  text: string;
  missions?: MissionKey[];
  classes?: ShipClass[];
  check: (r: FahrtErgebnis) => boolean;
}

export const AWARDS: Award[] = [
  { key: "schatten", name: "Schatten", text: "Auftrag erfüllt, nie über Kette 1", check: (r) => r.success && r.maxChain <= 1 },
  { key: "ohne-schuss", name: "Ohne einen Schuss", text: "erfüllt ohne Geschütz, Torpedo oder Abwehrmittel", check: (r) => r.success && r.shotsFired === 0 && r.defenseUsed === 0 },
  { key: "nachtfahrt", name: "Nachtfahrt", text: "erfüllt, jeder Zug bei Nacht", check: (r) => r.success && r.allNight },
  { key: "unversehrt", name: "Unversehrt", text: "erfüllt ohne einen Treffer", check: (r) => r.success && r.hits === 0 },
  { key: "eilig", name: "Eilig", text: "erfüllt mit mindestens 4 Zügen Rest", check: (r) => r.success && r.turnsMax - r.turns >= 4 },
  { key: "spuernase", name: "Spürnase", text: "jede im Lagebrief fehlende Bedrohung selbst aufgeklärt", check: (r) => r.briefMissing > 0 && r.briefMissingFound === r.briefMissing },
  { key: "lauscher", name: "Stiller Lauscher", text: "Lauschposten erfüllt, nie über Kette 2", missions: ["lauschposten"], check: (r) => r.success && r.mission === "lauschposten" && r.maxChain <= 2 },
  { key: "hirte", name: "Guter Hirte", text: "Geleit erfüllt, Versorger ohne Treffer", missions: ["geleit"], check: (r) => r.success && r.mission === "geleit" && r.escortHits === 0 },
  { key: "minenlotse", name: "Minenlotse", text: "Minenlücke erfüllt ohne Minentreffer", missions: ["minenluecke"], check: (r) => r.success && r.mission === "minenluecke" && r.mineHits === 0 },
  { key: "tiefgang", name: "Tiefgang", text: "U-Boot: erfüllt, nie aufgetaucht", classes: ["uboot"], check: (r) => r.success && r.neverSurfaced === true },
  { key: "wolf", name: "Wolf", text: "Geleitzug abgefangen, nie über Kette 2", missions: ["abfangen"], check: (r) => r.success && r.mission === "abfangen" && r.maxChain <= 2 },
  { key: "geist", name: "Geist", text: "Abschütteln erfüllt ohne einen Angriff auf dich", missions: ["abschuetteln"], check: (r) => r.success && r.mission === "abschuetteln" && r.hits === 0 && r.defenseUsed === 0 },
];

/** 0.6.0 (Spieltest): gestuft – aus jeder Gruppe zählt nur die höchste (Schatten vor Ohne einen Schuss vor
 *  Unversehrt; Eilig und Nachtfahrt einzeln), höchstens MAX_AWARDS je Fahrt (Missions-Auszeichnungen zuerst). */
export const AWARD_GROUPS: string[][] = [["schatten", "ohne-schuss", "unversehrt"]];
export const MAX_AWARDS = 3;
const PRIORITY = ["lauscher", "hirte", "minenlotse", "wolf", "geist", "tiefgang", "schatten", "ohne-schuss", "unversehrt", "spuernase", "nachtfahrt", "eilig"];

/** Auszeichnungen einer Fahrt (Einführung: keine). */
export function awardsFor(r: FahrtErgebnis): Award[] {
  if (r.intro) return [];
  const got = AWARDS.filter((a) => a.check(r));
  const keep = got.filter((a) => {
    const g = AWARD_GROUPS.find((x) => x.includes(a.key));
    return !g || g.find((k) => got.some((x) => x.key === k)) === a.key;
  });
  return keep.sort((a, b) => PRIORITY.indexOf(a.key) - PRIORITY.indexOf(b.key)).slice(0, MAX_AWARDS);
}

export interface BestValues {
  runs: number;
  wins: number;
  bestScore: number | null;
  fewestTurns: number | null; // nur erfüllte Fahrten
  lowestMaxChain: number | null; // nur erfüllte Fahrten
}

/** Schlüssel für Bestwerte: Schiff | Schwierigkeit | Mission. */
export function bestKey(r: Pick<FahrtErgebnis, "shipClass" | "difficulty" | "mission">): string {
  return `${r.shipClass}|${r.difficulty}|${r.mission}`;
}

/** Bestwerte je Schiff/Schwierigkeit/Mission über eine Liste von Ergebnissen. */
export function bestValues(results: FahrtErgebnis[]): Record<string, BestValues> {
  const out: Record<string, BestValues> = {};
  for (const r of results) {
    if (r.intro) continue;
    const b = (out[bestKey(r)] ??= { runs: 0, wins: 0, bestScore: null, fewestTurns: null, lowestMaxChain: null });
    b.runs++;
    b.bestScore = b.bestScore === null ? r.score : Math.max(b.bestScore, r.score);
    if (!r.success) continue;
    b.wins++;
    b.fewestTurns = b.fewestTurns === null ? r.turns : Math.min(b.fewestTurns, r.turns);
    b.lowestMaxChain = b.lowestMaxChain === null ? r.maxChain : Math.min(b.lowestMaxChain, r.maxChain);
  }
  return out;
}

export interface Statistics {
  runs: number;
  wins: number;
  sunk: number;
  byMission: Partial<Record<MissionKey, { runs: number; wins: number }>>;
  byShip: Partial<Record<ShipClass, { runs: number; wins: number }>>;
  awards: Record<string, number>; // wie oft jede Auszeichnung errungen wurde
}

export function statistics(results: FahrtErgebnis[]): Statistics {
  const st: Statistics = { runs: 0, wins: 0, sunk: 0, byMission: {}, byShip: {}, awards: {} };
  for (const r of results) {
    if (r.intro) continue;
    st.runs++;
    if (r.success) st.wins++;
    if (r.status === "versenkt") st.sunk++;
    const m = (st.byMission[r.mission] ??= { runs: 0, wins: 0 });
    m.runs++;
    if (r.success) m.wins++;
    const sh = (st.byShip[r.shipClass] ??= { runs: 0, wins: 0 });
    sh.runs++;
    if (r.success) sh.wins++;
    for (const a of awardsFor(r)) st.awards[a.key] = (st.awards[a.key] ?? 0) + 1;
  }
  return st;
}
