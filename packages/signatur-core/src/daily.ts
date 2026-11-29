// Tagesfahrt (Abschnitt 15.1): Datum nach Europe/Berlin, Seed „tag-JJJJ-MM-TT“, feste Rotation von Schiff,
// Schwierigkeit, Schauplatz und Mission; Ergebnistext zum Teilen.
import type { Rules } from "./rules.ts";
import { RULES } from "./rules.ts";
import { seedFrom } from "./rng.ts";
import { newGame } from "./game.ts";
import type { Debrief } from "./debrief.ts";
import { missionName, missionOf } from "./mission.ts";
import type { Difficulty, GameState, MissionKey, ShipClass, TheaterKey } from "./types.ts";

export interface DailyConfig {
  date: string; // JJJJ-MM-TT (Europe/Berlin)
  seed: string;
  shipClass: ShipClass;
  difficulty: Difficulty;
  theater: TheaterKey;
  mission: MissionKey;
}

/** Kalenderdatum in Europe/Berlin (Tageswechsel um Mitternacht deutscher Zeit). */
export function berlinDate(d: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function dayNumber(date: string): number {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

/** Feste Einstellung der Tagesfahrt für ein Datum (Date oder „JJJJ-MM-TT“). */
export function dailyConfig(date: Date | string = new Date(), R: Rules = RULES): DailyConfig {
  const day = typeof date === "string" ? date : berlinDate(date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Datum als JJJJ-MM-TT angeben.");
  const D = R.daily;
  const n = dayNumber(day) - dayNumber(D.epoch);
  const idx = (k: number, len: number) => ((k % len) + len) % len;
  const shipClass = D.classes[idx(n, D.classes.length)] as ShipClass;
  const theater = D.theaters[idx(n, D.theaters.length)] as TheaterKey;
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  const difficulty = D.difficulty[weekday] as Difficulty;
  const allowed = R.missionsFor[shipClass].filter((m) => R.missionsAt[theater].includes(m));
  const seed = `tag-${day}`;
  const mission = allowed[seedFrom(seed) % allowed.length] as MissionKey;
  return { date: day, seed, shipClass, difficulty, theater, mission };
}

export function newDailyGame(date: Date | string = new Date(), R: Rules = RULES): GameState {
  const c = dailyConfig(date, R);
  return newGame({ seed: c.seed, difficulty: c.difficulty, shipClass: c.shipClass, mission: c.mission, theater: c.theater, daily: c.date }, R);
}

const BARS = ["▁", "▂", "▃", "▄", "▅", "▆"];

/** Kettenverlauf als Balkenzeile (höchster Stand je Zug). */
export function chainBars(s: GameState): string {
  return s.log.map((t) => BARS[Math.max(0, ...Object.values(t.chains))] ?? "▆").join("");
}

/** Ergebnistext der Tagesfahrt zum Teilen. */
export function dailyShareText(s: GameState, d: Debrief, R: Rules = RULES): string {
  const day = s.daily ?? "";
  const [, m, dd] = day.split("-");
  const when = day ? `${dd}.${m}.` : "";
  const ok = s.status === "durchbruch";
  const theater = R.theaters[s.theater ?? "sund"].name;
  const res = ok ? `Erfüllt in ${d.turnsUsed} Zügen` : d.title;
  return `Signatur ${when} · ${theater} · ${missionName(missionOf(s), R)} · ${R.classes[s.ship.cls].name} · ${s.difficulty} · ${res} · ${s.ship.hits} Treffer · Kette ${chainBars(s)} max. ${d.maxChain} · ${d.total} Punkte (${d.rank})`;
}
