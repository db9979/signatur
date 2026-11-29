// Nachspielen einer eingereichten Fahrt (Abschnitt 2): eingereicht werden Startwert, Einstellung, Ausrüstung und alle
// Befehle – nie die Punktzahl. Der Server erzeugt die Fahrt mit dem Kern neu, spielt jeden Befehl nach und wertet selbst.
// Ungültige Befehle, unvollständige Fahrten oder falsche Tagesfahrt-Einstellungen werden abgewiesen.
import type { Depth, EquipKey, GameState, Hex, Orders } from "./core.ts";
import { RULES, applyEquipment, berlinDate, dailyConfig, equipKeysFor, newGame, resolveTurn, summarizeResult } from "./core.ts";
import { HttpError } from "./http.ts";
import { sha256 } from "./security.ts";

export interface Submission {
  seed: string;
  shipClass: GameState["ship"]["cls"];
  difficulty: GameState["difficulty"];
  mission: NonNullable<GameState["mission"]>;
  theater: NonNullable<GameState["theater"]>;
  daily: string | null;
  mode: "normal" | "schnell"; // 0.6.0: Schnellfahrt
  ereignisse: boolean; // 0.6.0: mit Ereignissen gespielt
  equipment: EquipKey[];
  orders: Orders[];
  rulesVersion: number;
  appVersion: string;
  startToken: string | null; // 0.8.1: Start-Token der Tagesfahrt (nur damit zählt sie für die Tagesliste)
}

const SPEEDS = ["schleich", "marsch", "aeusserste"];
const EMISSIONS = ["frei", "begrenzt", "still"];
const DEPTHS = ["aufgetaucht", "sehrohr", "tief"];
const MAX_TURNS = 40;

const bad = (msg: string) => new HttpError(422, msg);

function hex(v: unknown): Hex {
  const h = v as { c?: unknown; r?: unknown };
  if (!h || !Number.isInteger(h.c) || !Number.isInteger(h.r) || Math.abs(h.c as number) > 99 || Math.abs(h.r as number) > 99) throw bad("Ungültiges Feld im Weg.");
  return { c: h.c as number, r: h.r as number };
}

function idOrNull(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v !== "string" || v.length > 40) throw bad("Ungültiges Ziel.");
  return v;
}

/** Befehle auf die bekannten Felder zurechtstutzen (nichts Fremdes speichern). */
export function cleanOrders(v: unknown): Orders {
  const o = v as Record<string, unknown>;
  if (!o || typeof o !== "object") throw bad("Ungültiger Befehl.");
  if (!Array.isArray(o.path) || o.path.length > 8) throw bad("Ungültiger Weg.");
  if (!SPEEDS.includes(o.speed as string) || !EMISSIONS.includes(o.emission as string)) throw bad("Ungültige Fahrstufe oder Abstrahlung.");
  const out: Orders = {
    path: o.path.map(hex),
    speed: o.speed as Orders["speed"],
    emission: o.emission as Orders["emission"],
    refBearing: typeof o.refBearing === "number" && Number.isFinite(o.refBearing) ? o.refBearing : null,
    irSuppression: o.irSuppression === true,
    darken: o.darken === true,
    degauss: o.degauss === true,
    fightFire: o.fightFire === true,
    jam: o.jam === true,
    heli: o.heli === true,
    gunTarget: idOrNull(o.gunTarget),
  };
  if (o.depth !== undefined) {
    if (!DEPTHS.includes(o.depth as string)) throw bad("Ungültige Tiefe.");
    out.depth = o.depth as Depth;
  }
  if (o.snorkel !== undefined) out.snorkel = o.snorkel === true;
  if (o.torpedoTarget !== undefined) out.torpedoTarget = idOrNull(o.torpedoTarget);
  return out;
}

export function parseSubmission(body: unknown): Submission {
  const b = body as Record<string, unknown>;
  if (!b || typeof b !== "object") throw new HttpError(400, "Ungültige Anfrage.");
  if (b.rulesVersion !== RULES.version) throw bad(`Die Fahrt wurde mit Regelversion ${String(b.rulesVersion)} gespielt; der Server wertet Version ${RULES.version}. Bitte das Spiel neu laden.`);
  if (typeof b.seed !== "string" || !b.seed || b.seed.length > 60) throw bad("Ungültiger Startwert.");
  const ship = b.shipClass as string;
  if (!(ship in RULES.classes)) throw bad("Unbekanntes Schiff.");
  if (!["leicht", "normal", "schwer"].includes(b.difficulty as string)) throw bad("Unbekannte Schwierigkeit.");
  const mission = (b.mission ?? "durchbruch") as string;
  const theater = (b.theater ?? "sund") as string;
  if (!(mission in RULES.missions) || !(theater in RULES.theaters)) throw bad("Unbekannte Mission oder unbekannter Schauplatz.");
  if (!RULES.missionsFor[ship as Submission["shipClass"]].includes(mission as Submission["mission"]) || !RULES.missionsAt[theater as Submission["theater"]].includes(mission as Submission["mission"]))
    throw bad("Diese Mission gibt es für Schiff und Schauplatz nicht.");
  const daily = b.daily === null || b.daily === undefined ? null : String(b.daily);
  if (daily !== null && !/^\d{4}-\d{2}-\d{2}$/.test(daily)) throw bad("Ungültiges Datum der Tagesfahrt.");
  if (!Array.isArray(b.equipment) || b.equipment.length > 12 || b.equipment.some((k) => typeof k !== "string" || !equipKeysFor(ship as Submission["shipClass"]).includes(k as EquipKey))) throw bad("Ungültige Ausrüstung.");
  if (!Array.isArray(b.orders) || b.orders.length === 0 || b.orders.length > MAX_TURNS) throw bad("Ungültige Befehlsliste.");
  return {
    seed: b.seed,
    shipClass: ship as Submission["shipClass"],
    difficulty: b.difficulty as Submission["difficulty"],
    mission: mission as Submission["mission"],
    theater: theater as Submission["theater"],
    daily,
    mode: b.mode === "schnell" ? "schnell" : "normal",
    ereignisse: b.ereignisse === true && !daily,
    equipment: b.equipment as EquipKey[],
    orders: b.orders.map(cleanOrders),
    rulesVersion: RULES.version,
    appVersion: typeof b.appVersion === "string" ? b.appVersion.slice(0, 20) : "",
    startToken: typeof b.startToken === "string" && b.startToken.length <= 100 ? b.startToken : null,
  };
}

/** Tagesfahrt: Einstellung muss zum Datum passen; einreichen nur am selben oder am folgenden Tag (Berliner Zeit). */
export function checkDaily(s: Submission, now: Date): void {
  if (!s.daily) return;
  const c = dailyConfig(s.daily, RULES);
  if (c.seed !== s.seed || c.shipClass !== s.shipClass || c.difficulty !== s.difficulty || c.mission !== s.mission || c.theater !== s.theater) throw bad("Die Einstellung passt nicht zur Tagesfahrt dieses Tages.");
  const today = berlinDate(now);
  const yesterday = berlinDate(new Date(now.getTime() - 86400000));
  if (s.daily !== today && s.daily !== yesterday) throw bad("Tagesfahrten lassen sich nur am selben Tag (oder kurz nach Mitternacht) einreichen.");
}

/** Fahrt mit dem Kern nachspielen. Wirft 422, wenn ein Befehl ungültig ist oder die Fahrt nicht beendet ist. */
export function replay(s: Pick<Submission, "seed" | "shipClass" | "difficulty" | "mission" | "theater" | "daily" | "equipment" | "orders"> & Partial<Pick<Submission, "mode" | "ereignisse">>): GameState {
  let g: GameState;
  try {
    g = newGame(
      {
        seed: s.seed,
        difficulty: s.difficulty,
        shipClass: s.shipClass,
        mission: s.mission,
        theater: s.theater,
        ...(s.daily ? { daily: s.daily } : {}),
        ...(s.mode === "schnell" ? { mode: "schnell" as const } : {}),
        ...(s.ereignisse ? { ereignisse: true } : {}),
      },
      RULES,
    );
    g = applyEquipment(g, s.equipment, RULES);
  } catch (e) {
    throw bad(`Fahrt lässt sich nicht anlegen: ${(e as Error).message}`);
  }
  for (let i = 0; i < s.orders.length; i++) {
    if (g.status !== "laufend") throw bad(`Nach Zug ${i} ist die Fahrt schon beendet – überzählige Befehle.`);
    try {
      g = resolveTurn(g, s.orders[i] as Orders, RULES);
    } catch (e) {
      throw bad(`Zug ${i + 1} lässt sich nicht nachspielen: ${(e as Error).message}`);
    }
  }
  if (g.status === "laufend") throw bad("Die Fahrt ist noch nicht beendet.");
  return g;
}

export function digest(s: Submission): string {
  const base = [s.rulesVersion, s.seed, s.shipClass, s.difficulty, s.mission, s.theater, s.daily, s.equipment, s.orders];
  // Spielart und Ereignisse nur, wenn gesetzt (ältere Einreichungen behalten ihren Fingerabdruck)
  return sha256(JSON.stringify(s.mode === "schnell" || s.ereignisse ? [...base, s.mode, s.ereignisse] : base));
}

export function summarize(g: GameState) {
  return summarizeResult(g, RULES);
}

/** ISO-Kalenderwoche eines Datums JJJJ-MM-TT, z. B. „2026-W48“. */
export function isoWeek(date: string): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1, d));
  const day = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - day + 3);
  const year = t.getUTCFullYear();
  const first = new Date(Date.UTC(year, 0, 4));
  const week = 1 + Math.round(((t.getTime() - first.getTime()) / 86400000 - 3 + ((first.getUTCDay() + 6) % 7)) / 7);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

/** Montag bis Sonntag einer ISO-Woche als Datumsliste. */
export function weekDays(date: string): string[] {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1, d));
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => new Date(t.getTime() + i * 86400000).toISOString().slice(0, 10));
}
