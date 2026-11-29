// Übernahme lokaler Solo-Ergebnisse beim ersten Anmelden: nur als Statistik am Konto (nicht nachgeprüft, deshalb nie
// in der Bestenliste). Eingaben werden streng auf die bekannten Felder zurechtgestutzt.
import type { FahrtErgebnis } from "./core.ts";
import { RULES, awardsFor, bestValues, statistics } from "./core.ts";
import { HttpError } from "./http.ts";

const SHIPS = Object.keys(RULES.classes);
const DIFFS = ["leicht", "normal", "schwer"];
const MISSIONS = Object.keys(RULES.missions);
const THEATERS = Object.keys(RULES.theaters);
const STATUS = ["durchbruch", "versenkt", "zeit", "verloren"];

const n = (v: unknown, max = 100000) => (typeof v === "number" && Number.isFinite(v) ? Math.max(-max, Math.min(max, Math.round(v))) : 0);
const pick = (v: unknown, list: string[]) => (typeof v === "string" && list.includes(v) ? v : null);

export function cleanResult(x: unknown): FahrtErgebnis | null {
  if (!x || typeof x !== "object") return null;
  const r = x as Record<string, unknown>;
  const ship = pick(r.shipClass, SHIPS);
  const diff = pick(r.difficulty, DIFFS);
  const mission = pick(r.mission, MISSIONS);
  const theater = pick(r.theater, THEATERS);
  const status = pick(r.status, STATUS);
  if (!ship || !diff || !mission || !theater || !status) return null;
  return {
    seed: typeof r.seed === "string" ? r.seed.slice(0, 60) : "",
    mission: mission as FahrtErgebnis["mission"],
    theater: theater as FahrtErgebnis["theater"],
    shipClass: ship as FahrtErgebnis["shipClass"],
    difficulty: diff as FahrtErgebnis["difficulty"],
    status: status as FahrtErgebnis["status"],
    success: status === "durchbruch",
    turns: n(r.turns, 99),
    turnsMax: n(r.turnsMax, 99),
    hull: n(r.hull, 99),
    hullMax: n(r.hullMax, 99),
    hits: n(r.hits, 99),
    maxChain: n(r.maxChain, 9),
    score: n(r.score),
    rank: typeof r.rank === "string" ? r.rank.slice(0, 40) : "",
    shotsFired: n(r.shotsFired, 99),
    defenseUsed: n(r.defenseUsed, 99),
    allNight: r.allNight === true,
    mineHits: n(r.mineHits, 99),
    escortHits: typeof r.escortHits === "number" ? n(r.escortHits, 99) : null,
    neverSurfaced: typeof r.neverSurfaced === "boolean" ? r.neverSurfaced : null,
    briefMissing: n(r.briefMissing, 99),
    briefMissingFound: n(r.briefMissingFound, 99),
  };
}

export interface LocalStats {
  count: number;
  statistics: ReturnType<typeof statistics>;
  bests: ReturnType<typeof bestValues>;
  awards: string[];
}

export function importLocalResults(input: unknown): LocalStats {
  if (!Array.isArray(input)) throw new HttpError(400, "Ergebnisliste fehlt.");
  if (input.length > 400) throw new HttpError(400, "Höchstens 400 Ergebnisse.");
  const list = input.map(cleanResult).filter((r): r is FahrtErgebnis => r !== null);
  return { count: list.length, statistics: statistics(list), bests: bestValues(list), awards: [...new Set(list.flatMap((r) => awardsFor(r).map((a) => a.key)))] };
}
