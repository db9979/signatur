// Anonyme Spieldaten für die Balance (Vorlage Spielerlebnis, Abschnitt 7). Je beendeter oder abgebrochener Fahrt ein
// Datensatz OHNE Personenbezug: Version, Regelversion, Modus, Schiff, Stufe, Mission, Schauplatz, Ergebnis, Züge,
// abgebrochen, höchste Kette, Punkte, Tag. Kein Konto, kein Seed, keine Befehle. Standardmäßig an, in den Einstellungen
// abschaltbar; beim ersten Start ein einmaliger Hinweis. Ohne Netz wird gepuffert und später geschickt.
import type { GameState } from "./core.ts";
import { RULES, berlinDate, buildDebrief } from "./core.ts";

declare const __APP_VERSION__: string;

const PREF_KEY = "signatur.spieldaten.v1";
const BUFFER_KEY = "signatur.spieldaten.puffer.v1";
const SENT_KEY = "signatur.spieldaten.gesendet.v1";
const MAX_BUFFER = 200;
const BATCH = 50;

export type Modus = "frei" | "tages" | "feldzug" | "schnell";

export interface SpielDatensatz {
  day: string;
  appVersion: string;
  rulesVersion: number;
  mode: Modus;
  ship: string;
  difficulty: string;
  mission: string;
  theater: string;
  status: string;
  aborted: boolean;
  turns: number;
  maxChain: number;
  score: number;
}

export interface SpieldatenPref {
  on: boolean; // senden erlaubt (Standard: an)
  noticeSeen: boolean; // Hinweis beim ersten Start gesehen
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
    /* Speicher voll oder gesperrt */
  }
}

export function loadPref(): SpieldatenPref {
  const p = read<Partial<SpieldatenPref>>(PREF_KEY, {});
  return { on: p.on !== false, noticeSeen: p.noticeSeen === true };
}

/** Schalter setzen; beim Abschalten wird auch der Puffer verworfen (nichts wird nachträglich geschickt). */
export function savePref(p: SpieldatenPref): void {
  write(PREF_KEY, p);
  if (!p.on) write(BUFFER_KEY, null);
  else void flush();
  if (typeof window !== "undefined") window.dispatchEvent(new Event("signatur:spieldaten"));
}

export function modusOf(s: GameState, campaignLeg: boolean): Modus {
  if ((s as { mode?: string }).mode === "schnell") return "schnell";
  if (campaignLeg) return "feldzug";
  if (s.daily) return "tages";
  return "frei";
}

/** Datensatz aus einem Spielstand (nur die erlaubten Felder). */
export function datensatz(s: GameState, mode: Modus, aborted: boolean, day = berlinDate()): SpielDatensatz {
  let maxChain = 0;
  let score = 0;
  try {
    const d = buildDebrief(s, RULES);
    maxChain = d.maxChain;
    score = aborted ? 0 : d.total;
  } catch {
    /* Nachbesprechung bei abgebrochenen Fahrten nicht immer möglich */
  }
  return {
    day,
    appVersion: typeof __APP_VERSION__ === "string" && __APP_VERSION__ ? __APP_VERSION__ : "0.0.0",
    rulesVersion: s.version,
    mode,
    ship: s.ship.cls,
    difficulty: s.difficulty,
    mission: s.mission ?? "durchbruch",
    theater: s.theater ?? "sund",
    status: aborted ? "abgebrochen" : s.status,
    aborted,
    turns: s.log.length,
    maxChain: Math.max(0, Math.min(9, maxChain)),
    score,
  };
}

/** Kennung, damit dieselbe Fahrt nicht zweimal gezählt wird (bleibt nur lokal). */
const runKey = (s: GameState) => [s.seed, s.ship.cls, s.mission ?? "", s.theater ?? "", s.difficulty, s.daily ?? ""].join("|");

function remember(key: string): boolean {
  const sent = read<string[]>(SENT_KEY, []);
  const list = Array.isArray(sent) ? sent : [];
  if (list.includes(key)) return false;
  write(SENT_KEY, [...list, key].slice(-300));
  return true;
}

/** Beendete Fahrt erfassen (einmal je Fahrt). */
export function erfasseFahrt(s: GameState, campaignLeg: boolean): void {
  if (s.status === "laufend" || !loadPref().on) return;
  if (!remember(`${runKey(s)}|${s.log.length}|ende`)) return;
  push(datensatz(s, modusOf(s, campaignLeg), false));
}

/** Abgebrochene Fahrt erfassen (nur wenn schon gezogen wurde). */
export function erfasseAbbruch(s: GameState | null, campaignLeg: boolean): void {
  if (!s || s.status !== "laufend" || !s.log.length || !loadPref().on) return;
  if (!remember(`${runKey(s)}|abbruch`)) return;
  push(datensatz(s, modusOf(s, campaignLeg), true));
}

function push(r: SpielDatensatz): void {
  const buf = read<SpielDatensatz[]>(BUFFER_KEY, []);
  write(BUFFER_KEY, [...(Array.isArray(buf) ? buf : []), r].slice(-MAX_BUFFER));
  void flush();
}

export function pending(): number {
  const b = read<SpielDatensatz[]>(BUFFER_KEY, []);
  return Array.isArray(b) ? b.length : 0;
}

let server: boolean | null = null; // läuft hinter der App ein Signatur-Server? (in der reinen Vorschau nicht)
let flushing = false;

async function hasServer(): Promise<boolean> {
  if (server !== null) return server;
  try {
    const r = await fetch("/healthz", { cache: "no-store", credentials: "omit" });
    server = r.ok && (await r.text()).trim() === "ok";
  } catch {
    return false; // offline: später erneut prüfen
  }
  return server;
}

/** Gepufferte Datensätze schicken – ohne Cookies, damit der Server nicht einmal die Sitzung sieht. */
export async function flush(): Promise<void> {
  if (flushing || !loadPref().on || !pending()) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  flushing = true;
  try {
    if (!(await hasServer())) return;
    for (let i = 0; i < 10; i++) {
      const buf = read<SpielDatensatz[]>(BUFFER_KEY, []);
      if (!buf.length || !loadPref().on) break;
      const part = buf.slice(0, BATCH);
      const res = await fetch("/api/spieldaten", {
        method: "POST",
        credentials: "omit",
        cache: "no-store",
        headers: { "X-Signatur": "1", "Content-Type": "application/json" },
        body: JSON.stringify({ records: part }),
      });
      if (res.status === 429 || res.status >= 500) break; // später erneut
      // angenommen oder als ungültig abgewiesen: aus dem Puffer nehmen (sonst hinge er fest)
      write(BUFFER_KEY, read<SpielDatensatz[]>(BUFFER_KEY, []).slice(part.length));
    }
  } catch {
    /* offline: bleibt im Puffer */
  } finally {
    flushing = false;
  }
}
