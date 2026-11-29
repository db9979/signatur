// Dauerhafte Ablage im Browser (localStorage): Fahrtergebnisse (Auszeichnungen, Bestwerte, Statistik), Tagesfahrten
// und der laufende Feldzug. Alles reines JSON; alte Feldzüge (Regelversion) werden mit Hinweis verworfen.
import type { CampaignState, FahrtErgebnis, GameState } from "./core.ts";
import { RULES, awardsFor, buildDebrief, dailyShareText, summarizeResult } from "./core.ts";
import { noteDiscarded } from "./store.ts";

const RESULTS_KEY = "signatur.ergebnisse.v1";
const DAILY_KEY = "signatur.tagesfahrt.v1";
const CAMPAIGN_KEY = "signatur.feldzug.v1";
const MAX_RESULTS = 400;

/** Gespeichertes Ergebnis: Kurzfassung des Kerns, dazu Kennung und erstmals errungene Auszeichnungen. */
export interface StoredResult extends FahrtErgebnis {
  id: string;
  at: number;
  firstAwards: string[];
}

export interface DailyRecord {
  date: string;
  success: boolean;
  share: string;
  score: number;
}

function read<T>(k: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(k: string, v: unknown): void {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* Speicher voll oder gesperrt: gilt nur für diese Sitzung */
  }
}

/** Kennung einer Fahrt (gleiche Fahrt = gleicher Seed, gleiche Wahl, gleiche Zugzahl). */
export function resultId(s: GameState): string {
  return [s.seed, s.ship.cls, s.mission ?? "durchbruch", s.theater ?? "sund", s.difficulty, s.daily ?? "", s.log.length].join("|");
}

export function loadResults(): StoredResult[] {
  const list = read<StoredResult[]>(RESULTS_KEY, []);
  return Array.isArray(list) ? list.filter((r) => r && typeof r.mission === "string") : [];
}

/** Beendete Fahrt eintragen (einmal je Fahrt); liefert den Eintrag mit den erstmals errungenen Auszeichnungen. */
export function recordResult(s: GameState): StoredResult {
  const id = resultId(s);
  const all = loadResults();
  const old = all.find((r) => r.id === id);
  if (old) return old;
  const r = summarizeResult(s, RULES);
  const before = new Set(all.flatMap((x) => awardsFor(x).map((a) => a.key)));
  const entry: StoredResult = { ...r, id, at: Date.now(), firstAwards: awardsFor(r).map((a) => a.key).filter((k) => !before.has(k)) };
  write(RESULTS_KEY, [...all, entry].slice(-MAX_RESULTS));
  if (s.daily) {
    const d = buildDebrief(s, RULES);
    const days = loadDaily();
    if (!days[s.daily]) {
      days[s.daily] = { date: s.daily, success: s.status === "durchbruch", share: dailyShareText(s, d, RULES), score: d.total };
      write(DAILY_KEY, days);
    }
  }
  return entry;
}

export function findResult(s: GameState): StoredResult | null {
  return loadResults().find((r) => r.id === resultId(s)) ?? null;
}

export function loadDaily(): Record<string, DailyRecord> {
  const d = read<Record<string, DailyRecord>>(DAILY_KEY, {});
  return d && typeof d === "object" ? d : {};
}

export function loadCampaign(): CampaignState | null {
  const c = read<CampaignState | null>(CAMPAIGN_KEY, null);
  if (!c) return null;
  if (c.version !== RULES.version || !Array.isArray(c.legs) || !c.ship) {
    noteDiscarded("Der gespeicherte Feldzug", c.version);
    write(CAMPAIGN_KEY, null);
    return null;
  }
  return c;
}

export function saveCampaign(c: CampaignState | null): void {
  write(CAMPAIGN_KEY, c);
}

/** Gehört die Fahrt zur laufenden Etappe des Feldzugs (noch nicht eingetragen)? */
export function isCampaignLeg(c: CampaignState | null, g: GameState | null): boolean {
  if (!c || !g || c.status !== "werft") return false;
  const leg = c.legs[c.index];
  return !!leg && leg.seed === g.seed && c.results.length === c.index && (g.mission ?? "durchbruch") === leg.mission && (g.theater ?? "sund") === leg.theater;
}
