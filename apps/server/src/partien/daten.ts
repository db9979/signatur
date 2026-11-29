// Partien in der Datenbank: Zeilen lesen, Partiestand (wahre Lage) speichern, Teilnehmer, abgegebene Befehle.
import type { Ctx } from "../ctx.ts";
import type { Rolle } from "../core.ts";
import { HttpError } from "../http.ts";
import { stepOf, zugOf, type MatchConfig, type Stand } from "./arten.ts";

export type { MatchConfig, Stand };
export { stepOf };

export interface MatchRow {
  id: number;
  kind: string;
  status: "offen" | "laufend" | "beendet" | "abgelehnt" | "abgelaufen" | "zurueckgezogen";
  rules_version: number;
  seed: string;
  config: string;
  invite_code: string | null;
  invite_expires: number | null;
  deadline_hours: number;
  turn: number;
  turn_due: number | null;
  created_by: number | null;
  created_at: number;
  updated_at: number;
  state: string | null;
  phase: string;
  step: number;
  winner_role: Rolle | null;
  end_reason: string | null;
  finished_at: number | null;
  rematch_of: number | null;
  rematch_id: number | null;
  invited_user: number | null;
  creator_role: Rolle | null;
}

export interface PlayerRow {
  match_id: number;
  user_id: number;
  role: Rolle;
  missed: number;
  reminded_turn: number | null;
  joined_at: number;
  result: string | null;
  score: number | null;
  name: string;
}

export function matchOr404(ctx: Ctx, id: number): MatchRow {
  const m = ctx.db.prepare("SELECT * FROM matches WHERE id = ?").get(id) as MatchRow | undefined;
  if (!m) throw new HttpError(404, "Partie nicht gefunden.");
  return m;
}

export function playersOf(ctx: Ctx, id: number): PlayerRow[] {
  return ctx.db.prepare("SELECT p.*, u.name FROM match_players p JOIN users u ON u.id = p.user_id WHERE p.match_id = ? ORDER BY p.joined_at").all(id) as unknown as PlayerRow[];
}

export function stateOf(m: MatchRow): Stand {
  if (!m.state) throw new HttpError(409, "Die Partie hat noch nicht begonnen.");
  return JSON.parse(m.state) as Stand;
}

export function configOf(m: MatchRow): MatchConfig {
  return JSON.parse(m.config) as MatchConfig;
}

export function saveState(ctx: Ctx, id: number, p: Stand, due: number | null): void {
  ctx.db.prepare("UPDATE matches SET state = ?, phase = ?, step = ?, turn = ?, turn_due = ?, updated_at = ? WHERE id = ?").run(JSON.stringify(p), p.phase, stepOf(p), zugOf(p), due, ctx.now(), id);
}

/** Abgegebene Befehle des laufenden Zugs (geheim bis zur Auswertung). */
export function ordersOf(ctx: Ctx, id: number, turn: number): { user_id: number; orders: string }[] {
  return ctx.db.prepare("SELECT user_id, orders FROM match_orders WHERE match_id = ? AND turn = ?").all(id, turn) as { user_id: number; orders: string }[];
}

/** Laufende Partien (offen oder laufend) eines Spielers. */
export function activeCount(ctx: Ctx, userId: number): number {
  return Number(
    (ctx.db.prepare("SELECT COUNT(*) n FROM matches m JOIN match_players p ON p.match_id = m.id WHERE p.user_id = ? AND m.status IN ('offen','laufend')").get(userId) as { n: number }).n,
  );
}

export const HOECHST_PARTIEN = 10;
export const EINLADUNG_TAGE = 7;
export const HOUR = 3600000;
