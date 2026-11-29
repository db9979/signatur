// Laufbahn im Browser (REGELN 17): Dienstgrad und Erfahrung werden immer aus den gespeicherten Fahrtergebnissen
// nachberechnet (careerFrom); gespeichert wird hier nur der Schalter „Alles freischalten“ und der zuletzt gesehene
// Dienstgrad (für einen Beförderungshinweis). Der Schlüssel wird beim Laden des Moduls für den Kontenabgleich
// angemeldet (der neuere Stand gewinnt).
import type { Career, FahrtErgebnis, RankInfo, Rules, Unlocked } from "./core.ts";
import { RULES, careerFrom, unlocked } from "./core.ts";
import { loadResults } from "./ablage.ts";
import { registerSyncKey } from "./konto/abgleich.ts";

export const LAUFBAHN_KEY = "signatur.laufbahn.v1";

export interface LaufbahnStand {
  allesFreischalten: boolean;
  gesehenRang?: number; // Index des zuletzt angezeigten Dienstgrads
}

registerSyncKey({ key: "laufbahn", storage: LAUFBAHN_KEY, merge: "neuer", label: "Laufbahn" });

/** Gespeicherten Stand prüfen (fremde oder alte Daten werden zu Standardwerten). */
export function parseLaufbahn(raw: unknown): LaufbahnStand {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const out: LaufbahnStand = { allesFreischalten: o.allesFreischalten === true };
  if (typeof o.gesehenRang === "number" && Number.isInteger(o.gesehenRang) && o.gesehenRang >= 0) out.gesehenRang = o.gesehenRang;
  return out;
}

export function loadLaufbahn(): LaufbahnStand {
  try {
    const raw = localStorage.getItem(LAUFBAHN_KEY);
    return parseLaufbahn(raw ? JSON.parse(raw) : null);
  } catch {
    return parseLaufbahn(null);
  }
}

export function saveLaufbahn(l: LaufbahnStand): void {
  try {
    localStorage.setItem(LAUFBAHN_KEY, JSON.stringify(parseLaufbahn(l)));
  } catch {
    /* Speicher voll oder gesperrt: gilt nur für diese Sitzung */
  }
}

/** Laufbahn aus allen gespeicherten Ergebnissen. */
export function careerNow(results: FahrtErgebnis[] = loadResults(), R: Rules = RULES): Career {
  return careerFrom(results, R);
}

/** Was ist jetzt freigeschaltet (mit dem gespeicherten Schalter)? */
export function unlockedNow(R: Rules = RULES): Unlocked {
  return unlocked(careerNow(loadResults(), R), { allesFreischalten: loadLaufbahn().allesFreischalten }, R);
}

export interface Gewinn {
  xp: number; // Erfahrung dieser Fahrt
  locked: boolean; // mit „Alles freischalten“ gespielt, noch gesperrt
  parts: { label: string; xp: number }[];
  before: Career;
  after: Career;
  promoted: RankInfo | null; // neuer Dienstgrad, wenn diese Fahrt befördert hat
}

/** Erfahrung einer Fahrt (Position in der Ergebnisliste): Laufbahn vor und nach dieser Fahrt. */
export function careerGain(results: FahrtErgebnis[], index: number, R: Rules = RULES): Gewinn | null {
  if (index < 0 || index >= results.length) return null;
  const before = careerFrom(results.slice(0, index), R);
  const after = careerFrom(results.slice(0, index + 1), R);
  const e = after.log[index];
  if (!e) return null;
  return { xp: e.xp, locked: e.locked, parts: e.parts, before, after, promoted: after.rank.index > before.rank.index ? after.rank : null };
}

/** Zahl mit schmalem Tausenderabstand („2 300“). */
export function fmtXp(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}
