// Anonyme Spieldaten für die Balance (Vorlage Spielerlebnis, Abschnitt 7): je beendeter oder abgebrochener Fahrt ein
// Datensatz OHNE Personenbezug. Gespeichert werden nur Version, Regelversion, Modus, Schiff, Stufe, Mission,
// Schauplatz, Ergebnis, Züge, abgebrochen, höchste Kette, Punkte und der Tag. Dieser Endpunkt liest weder Sitzung noch
// Konto, speichert keine IP und protokolliert nichts; die Ratenbegrenzung je IP lebt nur im Speicher.
import type { Ctx } from "./ctx.ts";
import { limit, requireAdmin } from "./auth.ts";
import { HttpError, obj, type Router } from "./http.ts";
import { RULES, berlinDate } from "./core.ts";
import { kvGet, kvSet, tx } from "./db.ts";
import { SIM_QUELLE, SIM_REFS, simTarget, type SimRef } from "./simziele.ts";

const DAY = 86400000;
export const MODES = ["frei", "tages", "feldzug", "schnell"] as const;
const SHIPS = Object.keys(RULES.classes);
const DIFFS = ["leicht", "normal", "schwer"];
const MISSIONS = Object.keys(RULES.missions);
const THEATERS = Object.keys(RULES.theaters);
const STATUS = ["durchbruch", "versenkt", "zeit", "verloren", "abgebrochen"];
export const MAX_BATCH = 50;

export interface PlayRecord {
  day: string;
  appVersion: string;
  rulesVersion: number;
  mode: (typeof MODES)[number];
  ship: string;
  difficulty: string;
  mission: string;
  theater: string;
  status: string;
  success: boolean;
  aborted: boolean;
  turns: number;
  maxChain: number;
  score: number;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const pick = (v: unknown, list: readonly string[]) => (typeof v === "string" && list.includes(v) ? v : null);
const intIn = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null);

/** Einen Datensatz streng prüfen; unbekannte Felder (etwa ein Seed) werden nie übernommen. */
export function cleanRecord(x: unknown, today: string): PlayRecord | null {
  if (!x || typeof x !== "object" || Array.isArray(x)) return null;
  const r = x as Record<string, unknown>;
  const day = typeof r.day === "string" && DAY_RE.test(r.day) ? r.day : null;
  if (!day) return null;
  const age = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / DAY;
  if (!(age >= -1 && age <= 366)) return null;
  const appVersion = typeof r.appVersion === "string" && /^[0-9A-Za-z.+-]{1,20}$/.test(r.appVersion) ? r.appVersion : null;
  const rulesVersion = intIn(r.rulesVersion, 1, 10000);
  const mode = pick(r.mode, MODES) as PlayRecord["mode"] | null;
  const ship = pick(r.ship, SHIPS);
  const difficulty = pick(r.difficulty, DIFFS);
  const mission = pick(r.mission, MISSIONS);
  const theater = pick(r.theater, THEATERS);
  const aborted = r.aborted === true;
  const status = aborted ? "abgebrochen" : pick(r.status, STATUS);
  const turns = intIn(r.turns, 0, 99);
  const maxChain = intIn(r.maxChain, 0, 9);
  const score = typeof r.score === "number" && Number.isFinite(r.score) ? Math.max(-100000, Math.min(100000, Math.round(r.score))) : null;
  if (!appVersion || rulesVersion === null || !mode || !ship || !difficulty || !mission || !theater || !status || turns === null || maxChain === null || score === null) return null;
  if (!aborted && status === "abgebrochen") return null;
  return { day, appVersion, rulesVersion, mode, ship, difficulty, mission, theater, status, success: !aborted && status === "durchbruch", aborted, turns, maxChain, score };
}

export function insertRecords(ctx: Ctx, list: PlayRecord[]): void {
  tx(ctx.db, () => {
    const ins = ctx.db.prepare(
      "INSERT INTO play_stats(day, app_version, rules_version, mode, ship, difficulty, mission, theater, status, success, aborted, turns, max_chain, score) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    );
    for (const r of list) ins.run(r.day, r.appVersion, r.rulesVersion, r.mode, r.ship, r.difficulty, r.mission, r.theater, r.status, r.success ? 1 : 0, r.aborted ? 1 : 0, r.turns, r.maxChain, r.score);
  });
}

// ——— Auswertung ———
// Die Datenbank fasst zusammen (je Schiff/Stufe/Mission/Schauplatz/Modus eine Zelle); im Speicher landen nur diese
// Zellen, nie alle Datensätze. Der Zeitraum ist auf ein Jahr begrenzt.

interface Row {
  day: string;
  app_version: string;
  rules_version: number;
  mode: string;
  ship: string;
  difficulty: string;
  mission: string;
  theater: string;
  status: string;
  success: number;
  aborted: number;
  turns: number;
  max_chain: number;
  score: number;
}

interface Cell {
  ship: string;
  difficulty: string;
  mission: string;
  theater: string;
  mode: string;
  runs: number;
  aborted: number;
  success: number;
  turns: number; // Summe über beendete Fahrten
  score: number; // Summe über beendete Fahrten
}

export const DIMS = { mission: "mission", theater: "theater", ship: "ship", difficulty: "difficulty", mode: "mode" } as const;
export type Dim = keyof typeof DIMS;
export const FLAG_PP = 15; // Markierung ab dieser Abweichung in Prozentpunkten …
export const FLAG_MIN = 20; // … und mindestens so vielen beendeten Fahrten
export const MAX_TAGE = 366; // längster auswertbarer Zeitraum
export const AUFBEWAHRUNG_TAGE = 180; // ältere Datensätze löscht der tägliche Lauf
export const CSV_MAX = 100000; // höchstens so viele Rohzeilen je CSV

export interface Group {
  value: string;
  runs: number; // alle Fahrten (auch abgebrochene)
  finished: number; // beendet (nicht abgebrochen)
  success: number;
  aborted: number;
  successRate: number | null; // Erfolg je beendeter Fahrt
  abortRate: number | null;
  simRate: number | null; // erwartete Erfolgsquote laut Simulation, gewichtet nach den gespielten Feldern
  simRuns: number; // beendete Fahrten mit bekanntem Simulationswert
  deviation: number | null; // Prozentpunkte (Ist − Soll), nur über Fahrten mit Simulationswert
  flag: boolean;
  avgTurns: number | null;
  avgScore: number | null;
}

function group(value: string, cells: Cell[], ref: SimRef): Group {
  let runs = 0;
  let aborted = 0;
  let success = 0;
  let turns = 0;
  let score = 0;
  let simSum = 0;
  let simRuns = 0;
  let simHits = 0;
  for (const c of cells) {
    runs += c.runs;
    aborted += c.aborted;
    success += c.success;
    turns += c.turns;
    score += c.score;
    const fin = c.runs - c.aborted;
    const t = simTarget(c.ship, c.difficulty, c.mission, c.theater, ref);
    if (t === null || !fin) continue;
    simSum += t * fin;
    simRuns += fin;
    simHits += c.success;
  }
  const finished = runs - aborted;
  const simRate = simRuns ? simSum / simRuns : null;
  const deviation = simRuns ? Math.round((simHits / simRuns - (simRate as number)) * 1000) / 10 : null;
  return {
    value,
    runs,
    finished,
    success,
    aborted,
    successRate: finished ? success / finished : null,
    abortRate: runs ? aborted / runs : null,
    simRate,
    simRuns,
    deviation,
    flag: deviation !== null && Math.abs(deviation) > FLAG_PP && simRuns >= FLAG_MIN,
    avgTurns: finished ? Math.round((turns / finished) * 10) / 10 : null,
    avgScore: finished ? Math.round(score / finished) : null,
  };
}

function groupBy(cells: Cell[], keyOf: (c: Cell) => string, ref: SimRef): Group[] {
  const m = new Map<string, Cell[]>();
  for (const c of cells) {
    const k = keyOf(c);
    const l = m.get(k);
    if (l) l.push(c);
    else m.set(k, [c]);
  }
  return [...m].map(([k, l]) => group(k, l, ref)).sort((a, b) => b.runs - a.runs || a.value.localeCompare(b.value));
}

const dayShift = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

/** Zeitraum aus der Anfrage: bis höchstens heute, von höchstens ein Jahr davor (Standard: die letzten 90 Tage). */
export function period(q: URLSearchParams, today: string): { von: string; bis: string } {
  const v = q.get("von") ?? "";
  const b = q.get("bis") ?? "";
  const bis = DAY_RE.test(b) && b <= today ? b : today;
  const earliest = dayShift(bis, -(MAX_TAGE - 1));
  const von = DAY_RE.test(v) ? (v < earliest ? earliest : v) : dayShift(bis, -89);
  return { von: von > bis ? bis : von, bis };
}

function loadCells(ctx: Ctx, von: string, bis: string): Cell[] {
  return ctx.db
    .prepare(
      `SELECT ship, difficulty, mission, theater, mode, COUNT(*) runs, SUM(aborted) aborted, SUM(success) success,
         SUM(CASE WHEN aborted = 0 THEN turns ELSE 0 END) turns, SUM(CASE WHEN aborted = 0 THEN score ELSE 0 END) score
       FROM play_stats WHERE day >= ? AND day <= ? GROUP BY ship, difficulty, mission, theater, mode`,
    )
    .all(von, bis)
    .map((r) => {
      const x = r as unknown as Cell;
      return { ...x, runs: Number(x.runs), aborted: Number(x.aborted), success: Number(x.success), turns: Number(x.turns), score: Number(x.score) };
    });
}

export function statistik(ctx: Ctx, von: string, bis: string, ref: SimRef) {
  const cells = loadCells(ctx, von, bis);
  const dims = Object.fromEntries((Object.keys(DIMS) as Dim[]).map((d) => [d, groupBy(cells, (c) => c[DIMS[d]], ref)])) as Record<Dim, Group[]>;
  const felder = groupBy(cells, (c) => `${c.ship}/${c.difficulty}/${c.mission}/${c.theater}`, ref).filter((g) => g.simRuns > 0);
  return { total: group("alle", cells, ref), dims, felder, ref, quelle: SIM_QUELLE, flagPp: FLAG_PP, flagMin: FLAG_MIN, von, bis };
}

/** Aufbewahrung: Datensätze älter als 180 Tage löschen (täglicher Lauf). Liefert die Zahl der gelöschten. */
export function spieldatenAufraeumen(ctx: Ctx): number {
  const grenze = dayShift(berlinDate(new Date(ctx.now())), -AUFBEWAHRUNG_TAGE);
  return Number(ctx.db.prepare("DELETE FROM play_stats WHERE day < ?").run(grenze).changes);
}

/** Gesamt-Tagesbudget aller anonymen Datensätze (überlebt Neustarts). Liefert, wie viele noch angenommen werden. */
function budget(ctx: Ctx, today: string, want: number): number {
  const raw = kvGet(ctx.db, "spieldaten_budget") ?? "";
  const [day, n] = raw.split("|");
  const used = day === today ? Number(n) || 0 : 0;
  const take = Math.max(0, Math.min(want, ctx.cfg.spieldatenBudget - used));
  if (take) kvSet(ctx.db, "spieldaten_budget", `${today}|${used + take}`);
  return take;
}

/** CSV-Zelle: Trennzeichen maskieren; Text, der mit = + - @ oder Steuerzeichen beginnt, als Text kennzeichnen
 *  (Tabellenprogramme würden ihn sonst als Formel ausführen). Reine Zahlen bleiben Zahlen. */
export const csvCell = (v: unknown) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (typeof v !== "number" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (head: string[], lines: unknown[][]) => [head, ...lines].map((l) => l.map(csvCell).join(";")).join("\r\n") + "\r\n";
const pct = (x: number | null) => (x === null ? "" : (Math.round(x * 1000) / 10).toFixed(1));

export function spieldatenRoutes(r: Router, ctx: Ctx): void {
  /** Datensätze annehmen (auch ohne Konto). Antwort ohne Inhalt außer der Zahl der übernommenen Sätze. */
  r.post(
    "/api/spieldaten",
    (req) => {
      limit(ctx, `spieldaten:${req.ip}`, 30, 10 * 60000);
      const b = obj(req.body);
      if (!Array.isArray(b.records) || b.records.length === 0) throw new HttpError(400, "Datensätze fehlen.");
      if (b.records.length > MAX_BATCH) throw new HttpError(400, `Höchstens ${MAX_BATCH} Datensätze je Anfrage.`);
      const today = berlinDate(new Date(ctx.now()));
      const list = b.records.map((x: unknown) => cleanRecord(x, today)).filter((x): x is PlayRecord => x !== null);
      const take = list.length ? budget(ctx, today, list.length) : 0;
      if (take) insertRecords(ctx, list.slice(0, take));
      return { ok: true, accepted: take, rejected: b.records.length - take };
    },
    { limit: 64 * 1024 },
  );

  r.get("/api/admin/statistik", (req) => {
    requireAdmin(ctx, req);
    const today = berlinDate(new Date(ctx.now()));
    const { von, bis } = period(req.query, today);
    const refQ = req.query.get("ref") as SimRef;
    return statistik(ctx, von, bis, SIM_REFS.includes(refQ) ? refQ : "mittel");
  });

  /** CSV: `art=fahrten` (Rohdaten, anonym) oder `art=gruppen` (Quoten je Merkmal mit Simulationsvergleich). */
  r.get("/api/admin/statistik.csv", (req, res) => {
    requireAdmin(ctx, req);
    const today = berlinDate(new Date(ctx.now()));
    const { von, bis } = period(req.query, today);
    const refQ = req.query.get("ref") as SimRef;
    const ref = SIM_REFS.includes(refQ) ? refQ : "mittel";
    const art = req.query.get("art") === "gruppen" ? "gruppen" : "fahrten";
    res.headers["Content-Type"] = "text/csv; charset=utf-8";
    res.headers["Content-Disposition"] = `attachment; filename="signatur-spieldaten-${art}-${today}.csv"`;
    if (art === "fahrten") {
      const rows = ctx.db.prepare("SELECT * FROM play_stats WHERE day >= ? AND day <= ? ORDER BY day, id LIMIT ?").all(von, bis, CSV_MAX) as unknown as Row[];
      return "﻿" + csv(
        ["tag", "version", "regelversion", "modus", "schiff", "stufe", "mission", "schauplatz", "ergebnis", "erfolg", "abgebrochen", "zuege", "hoechste_kette", "punkte"],
        rows.map((x) => [x.day, x.app_version, x.rules_version, x.mode, x.ship, x.difficulty, x.mission, x.theater, x.status, x.success, x.aborted, x.turns, x.max_chain, x.score]),
      );
    }
    const s = statistik(ctx, von, bis, ref);
    const lines: unknown[][] = [];
    for (const [dim, groups] of Object.entries({ ...s.dims, feld: s.felder })) {
      for (const g of groups) lines.push([dim, g.value, g.runs, g.finished, g.success, g.aborted, pct(g.successRate), pct(g.abortRate), pct(g.simRate), g.simRuns, g.deviation ?? "", g.flag ? 1 : 0]);
    }
    return "﻿" + csv(["merkmal", "wert", "fahrten", "beendet", "erfolge", "abgebrochen", "erfolg_prozent", "abbruch_prozent", `sim_${ref}_prozent`, "fahrten_mit_sim", "abweichung_pp", "auffaellig"], lines);
  });
}
