// Ablauf der Partien (VORLAGE-MEHRSPIELER 1, 3, 6, 7): anlegen, einladen (Link/Code, 7 Tage), annehmen, Aufstellung,
// Schiffswahl, Befehle je Zug (geheim bis zur Auswertung), Auswertung, sobald beide abgegeben haben, Fristen mit
// automatischem Zug, Aufgabe nach 3 verpassten Zügen, Ende mit Wertung, Revanche, Regelversion. Der Server rechnet.
import { randomInt } from "node:crypto";
import type { Ctx } from "../ctx.ts";
import type { User } from "../auth.ts";
import type { Aufstellung, EquipKey, JaegerBefehle, Orders, PartieStand, Rolle, ShipClass } from "../core.ts";
import { PARTIE, RULES, abbrechen, aufgeben, autoAufstellung, checkJaegerBefehle, gleicherVerlauf, nachrechnen, neuePartie, partieRegelVersion, partieWertung, stelleAuf, validateOrders, waehleSchiff, zugAuswerten } from "../core.ts";
import { tx } from "../db.ts";
import { HttpError } from "../http.ts";
import { inviteCode, randomToken } from "../security.ts";
import { EINLADUNG_TAGE, HOECHST_PARTIEN, HOUR, activeCount, configOf, matchOr404, ordersOf, playersOf, saveState, stateOf, type MatchRow, type PlayerRow } from "./daten.ts";
import type { NeuePartieEingabe } from "./eingabe.ts";
import { sendDran, sendEinladung, sendEnde, sendErinnerung } from "./benachrichtigung.ts";

const DAY = 24 * HOUR;
const other = (r: Rolle): Rolle => (r === "jaeger" ? "gejagter" : "jaeger");

function freeCode(ctx: Ctx): string {
  for (let i = 0; i < 20; i++) {
    const c = inviteCode();
    if (!ctx.db.prepare("SELECT 1 FROM matches WHERE invite_code = ?").get(c)) return c;
  }
  throw new HttpError(500, "Kein freier Einladungscode.");
}

function checkLimit(ctx: Ctx, userId: number, who = "Du hast"): void {
  if (activeCount(ctx, userId) >= HOECHST_PARTIEN) throw new HttpError(409, `${who} schon ${HOECHST_PARTIEN} laufende Partien – erst eine beenden.`);
}

/** Neue Partie mit Einladung (Code 6 Zeichen, 7 Tage). Optional direkt an einen Kapitän (Name). */
export function createMatch(ctx: Ctx, u: User, e: NeuePartieEingabe, rematchOf: number | null = null): { id: number; code: string } {
  checkLimit(ctx, u.id);
  let invited: { id: number; name: string } | null = null;
  if (e.gegner) {
    invited = (ctx.db.prepare("SELECT id, name FROM users WHERE name = ? AND status = 'aktiv'").get(e.gegner.normalize("NFC").trim()) as { id: number; name: string } | undefined) ?? null;
    if (!invited) throw new HttpError(404, "Diesen Kapitän gibt es nicht (oder er ist nicht freigeschaltet).");
    if (invited.id === u.id) throw new HttpError(400, "Gegen dich selbst geht es nicht.");
  }
  const rolle: Rolle = e.rolle === "zufall" ? (randomInt(2) ? "jaeger" : "gejagter") : e.rolle;
  const schauplatz = e.schauplatz === "zufall" ? (PARTIE.schauplaetze[randomInt(PARTIE.schauplaetze.length)] as string) : e.schauplatz;
  const now = ctx.now();
  const code = freeCode(ctx);
  const id = tx(ctx.db, () => {
    const r = ctx.db
      .prepare(
        `INSERT INTO matches(kind, status, rules_version, seed, config, invite_code, invite_expires, deadline_hours, created_by, created_at, updated_at, phase, invited_user, creator_role, rematch_of)
         VALUES('jagd','offen',?,?,?,?,?,?,?,?,?,'einladung',?,?,?)`,
      )
      .run(partieRegelVersion(RULES.version), `partie-${randomToken(9)}`, JSON.stringify({ stufe: e.stufe, schauplatz, mission: "durchbruch" }), code, now + EINLADUNG_TAGE * DAY, e.frist, u.id, now, now, invited?.id ?? null, rolle, rematchOf);
    const mid = Number(r.lastInsertRowid);
    ctx.db.prepare("INSERT INTO match_players(match_id, user_id, role, joined_at) VALUES(?,?,?,?)").run(mid, u.id, rolle, now);
    if (rematchOf) ctx.db.prepare("UPDATE matches SET rematch_id = ? WHERE id = ?").run(mid, rematchOf);
    return mid;
  });
  if (invited) sendEinladung(ctx, invited.id, u.name, code, !!rematchOf);
  return { id, code };
}

export function matchByCode(ctx: Ctx, code: string): MatchRow {
  const c = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(c)) throw new HttpError(400, "Ungültiger Code.");
  const m = ctx.db.prepare("SELECT * FROM matches WHERE invite_code = ?").get(c) as MatchRow | undefined;
  if (!m) throw new HttpError(404, "Diese Einladung gibt es nicht.");
  return m;
}

function inviteUsable(ctx: Ctx, m: MatchRow, u: User): void {
  if (m.status !== "offen") throw new HttpError(409, "Diese Einladung ist nicht mehr offen.");
  if ((m.invite_expires ?? 0) < ctx.now()) throw new HttpError(410, "Die Einladung ist abgelaufen.");
  if (m.created_by === u.id) throw new HttpError(400, "Das ist deine eigene Einladung – schick den Link deinem Gegner.");
  if (m.invited_user && m.invited_user !== u.id) throw new HttpError(403, "Diese Einladung gilt einem anderen Kapitän.");
}

/** Einladung annehmen: Rollen stehen, die Aufstellung des Jägers beginnt. */
export function acceptInvite(ctx: Ctx, u: User, code: string): number {
  const m = matchByCode(ctx, code);
  inviteUsable(ctx, m, u);
  checkLimit(ctx, u.id);
  const creatorRole = m.creator_role ?? "jaeger";
  const cfg = configOf(m);
  const p = neuePartie({ seed: m.seed, stufe: cfg.stufe, schauplatz: cfg.schauplatz as PartieStand["optionen"]["schauplatz"] }, RULES);
  const due = ctx.now() + m.deadline_hours * HOUR;
  tx(ctx.db, () => {
    ctx.db.prepare("INSERT INTO match_players(match_id, user_id, role, joined_at) VALUES(?,?,?,?)").run(m.id, u.id, other(creatorRole), ctx.now());
    ctx.db.prepare("UPDATE matches SET status = 'laufend', invite_code = NULL WHERE id = ?").run(m.id);
    saveState(ctx, m.id, p, due);
  });
  notifyStep(ctx, m.id);
  return m.id;
}

export function declineInvite(ctx: Ctx, u: User, code: string): void {
  const m = matchByCode(ctx, code);
  inviteUsable(ctx, m, u);
  ctx.db.prepare("UPDATE matches SET status = 'abgelehnt', invite_code = NULL, updated_at = ? WHERE id = ?").run(ctx.now(), m.id);
}

export function withdraw(ctx: Ctx, u: User, id: number): void {
  const m = matchOr404(ctx, id);
  if (m.created_by !== u.id || m.status !== "offen") throw new HttpError(409, "Nur eigene, offene Einladungen lassen sich zurückziehen.");
  ctx.db.prepare("UPDATE matches SET status = 'zurueckgezogen', invite_code = NULL, updated_at = ? WHERE id = ?").run(ctx.now(), m.id);
}

export function playerOf(ctx: Ctx, m: MatchRow, u: User): PlayerRow {
  const me = playersOf(ctx, m.id).find((p) => p.user_id === u.id);
  if (!me) throw new HttpError(404, "Partie nicht gefunden.");
  return me;
}

/** Wer muss im aktuellen Schritt noch handeln? */
export function pending(ctx: Ctx, m: MatchRow, p: PartieStand, players: PlayerRow[]): PlayerRow[] {
  if (m.status !== "laufend") return [];
  if (p.phase === "aufstellung") return players.filter((x) => x.role === "jaeger");
  if (p.phase === "ausruestung") return players.filter((x) => x.role === "gejagter");
  if (p.phase !== "laufend") return [];
  const done = new Set(ordersOf(ctx, m.id, p.spiel.turn).map((o) => o.user_id));
  return players.filter((x) => !done.has(x.user_id));
}

/** Nach einem Schrittwechsel: „Du bist dran“ an alle, die jetzt handeln müssen. */
function notifyStep(ctx: Ctx, id: number): void {
  const m = matchOr404(ctx, id);
  const p = stateOf(m);
  const players = playersOf(ctx, id);
  for (const me of pending(ctx, m, p, players)) sendDran(ctx, m, p, me, players.find((x) => x.user_id !== me.user_id));
}

/** Ende: Wertung beider Seiten speichern, Status beendet, Benachrichtigung „Partie beendet“. */
function finish(ctx: Ctx, m: MatchRow, p: PartieStand): void {
  const w = partieWertung(p, RULES);
  tx(ctx.db, () => {
    saveState(ctx, m.id, p, null);
    ctx.db.prepare("UPDATE matches SET status = 'beendet', winner_role = ?, end_reason = ?, finished_at = ? WHERE id = ?").run(p.ende?.sieger ?? null, p.ende?.grund ?? null, ctx.now(), m.id);
    for (const pl of playersOf(ctx, m.id)) {
      const result = !w.gewertet ? "ohne" : w.sieger === pl.role ? "sieg" : "niederlage";
      const score = w.gewertet ? (pl.role === "jaeger" ? w.jaeger.summe : w.gejagter.summe) : null;
      ctx.db.prepare("UPDATE match_players SET result = ?, score = ? WHERE match_id = ? AND user_id = ?").run(result, score, m.id, pl.user_id);
    }
  });
  const fresh = matchOr404(ctx, m.id);
  const players = playersOf(ctx, m.id);
  for (const me of players) sendEnde(ctx, fresh, p, me, players.find((x) => x.user_id !== me.user_id));
}

/** Neuer Stand nach einem Schritt: speichern, Frist neu setzen, benachrichtigen oder beenden. */
function advance(ctx: Ctx, m: MatchRow, p: PartieStand): void {
  if (p.phase === "beendet") return finish(ctx, m, p);
  saveState(ctx, m.id, p, ctx.now() + m.deadline_hours * HOUR);
  notifyStep(ctx, m.id);
}

function running(ctx: Ctx, id: number, u: User, rolle: Rolle | null): { m: MatchRow; p: PartieStand; me: PlayerRow } {
  const m = matchOr404(ctx, id);
  const me = playerOf(ctx, m, u);
  if (m.status !== "laufend") throw new HttpError(409, "Die Partie läuft nicht.");
  if (rolle && me.role !== rolle) throw new HttpError(403, rolle === "jaeger" ? "Das darf nur der Jäger." : "Das darf nur der Gejagte.");
  return { m, p: stateOf(m), me };
}

export function submitAufstellung(ctx: Ctx, u: User, id: number, a: Aufstellung): void {
  const { m, p } = running(ctx, id, u, "jaeger");
  if (p.phase !== "aufstellung") throw new HttpError(409, "Die Aufstellung ist schon abgeschlossen.");
  let next: PartieStand;
  try {
    next = stelleAuf(p, a, RULES);
  } catch (e) {
    throw new HttpError(400, (e as Error).message);
  }
  advance(ctx, m, next);
}

export function submitSchiff(ctx: Ctx, u: User, id: number, cls: ShipClass, eq: EquipKey[]): void {
  const { m, p } = running(ctx, id, u, "gejagter");
  if (p.phase !== "ausruestung") throw new HttpError(409, "Schiffswahl ist gerade nicht möglich.");
  let next: PartieStand;
  try {
    next = waehleSchiff(p, cls, eq, RULES);
  } catch (e) {
    throw new HttpError(400, (e as Error).message);
  }
  advance(ctx, m, next);
}

/** Befehle eines Zugs abgeben (bis zur Auswertung änderbar). Haben beide abgegeben, wird sofort ausgewertet. */
export function submitBefehle(ctx: Ctx, u: User, id: number, zug: number, raw: Orders | JaegerBefehle): { ausgewertet: boolean } {
  const { m, p, me } = running(ctx, id, u, null);
  if (p.phase !== "laufend") throw new HttpError(409, "Befehle gibt es erst, wenn die Partie läuft.");
  if (zug !== p.spiel.turn) throw new HttpError(409, `Es läuft Zug ${p.spiel.turn}.`);
  const err = me.role === "gejagter" ? validateOrders(p.spiel, raw as Orders, RULES) : checkJaegerBefehle(p, raw as JaegerBefehle, RULES);
  if (err) throw new HttpError(400, err);
  ctx.db
    .prepare("INSERT INTO match_orders(match_id, turn, user_id, orders, auto, at) VALUES(?,?,?,?,0,?) ON CONFLICT(match_id, turn, user_id) DO UPDATE SET orders = excluded.orders, at = excluded.at")
    .run(m.id, zug, u.id, JSON.stringify(raw), ctx.now());
  const players = playersOf(ctx, m.id);
  if (pending(ctx, m, p, players).length) return { ausgewertet: false };
  resolveNow(ctx, m, p, players, new Set());
  return { ausgewertet: true };
}

/** Zug auswerten. `auto`: Spieler, deren Frist abgelaufen ist (Gejagter hält Haltung, Jäger → KI). */
function resolveNow(ctx: Ctx, m: MatchRow, p: PartieStand, players: PlayerRow[], auto: Set<number>): void {
  const turn = p.spiel.turn;
  const given = new Map(ordersOf(ctx, m.id, turn).map((o) => [o.user_id, JSON.parse(o.orders) as unknown]));
  const hunted = players.find((x) => x.role === "gejagter") as PlayerRow;
  const hunter = players.find((x) => x.role === "jaeger") as PlayerRow;
  const o = auto.has(hunted.user_id) ? null : ((given.get(hunted.user_id) as Orders | undefined) ?? null);
  const b = auto.has(hunter.user_id) ? null : ((given.get(hunter.user_id) as JaegerBefehle | undefined) ?? null);
  const next = zugAuswerten(p, o, b, RULES);
  const z = next.zuege[next.zuege.length - 1];
  for (const [pl, isAuto, orders] of [[hunted, !o, z?.gejagt], [hunter, !b, z?.jaeger]] as const)
    if (isAuto) ctx.db.prepare("INSERT OR REPLACE INTO match_orders(match_id, turn, user_id, orders, auto, at) VALUES(?,?,?,?,1,?)").run(m.id, turn, pl.user_id, JSON.stringify(orders ?? null), ctx.now());
  advance(ctx, m, next);
}

export function giveUp(ctx: Ctx, u: User, id: number): void {
  const { m, p, me } = running(ctx, id, u, null);
  finish(ctx, m, aufgeben(p, me.role));
}

/** Admin: Partie ohne Wertung abbrechen (laufend) bzw. Einladung schließen (offen). */
export function adminAbort(ctx: Ctx, id: number): void {
  const m = matchOr404(ctx, id);
  if (m.status === "offen") {
    ctx.db.prepare("UPDATE matches SET status = 'zurueckgezogen', invite_code = NULL, updated_at = ? WHERE id = ?").run(ctx.now(), id);
    return;
  }
  if (m.status !== "laufend") throw new HttpError(409, "Die Partie läuft nicht.");
  finish(ctx, m, abbrechen(stateOf(m)));
}

/** Revanche mit getauschten Rollen: neue Einladung an den Gegner (gleiche Stufe, Frist und Schauplatz). */
export function rematch(ctx: Ctx, u: User, id: number): { id: number; code: string | null } {
  const m = matchOr404(ctx, id);
  const me = playerOf(ctx, m, u);
  if (m.status !== "beendet") throw new HttpError(409, "Revanche erst nach dem Ende der Partie.");
  if (m.rematch_id) {
    const r = matchOr404(ctx, m.rematch_id);
    return { id: r.id, code: r.created_by === u.id ? r.invite_code : null };
  }
  const opp = playersOf(ctx, id).find((x) => x.user_id !== u.id);
  if (!opp) throw new HttpError(409, "Kein Gegner gefunden.");
  const cfg = configOf(m);
  return createMatch(ctx, u, { stufe: cfg.stufe, frist: m.deadline_hours as 1 | 12 | 24 | 72, rolle: other(me.role), schauplatz: cfg.schauplatz as NeuePartieEingabe["schauplatz"], gegner: opp.name }, m.id);
}

/** Fristen (VORLAGE 6): abgelaufene Schritte automatisch geben, Aufgabe nach 3 verpassten, Erinnerung 2 h vorher,
 *  abgelaufene Einladungen schließen. Läuft regelmäßig (jobs.ts) und auf Wunsch der Test-Hilfe. */
export function tickPartien(ctx: Ctx): { ausgewertet: number; erinnert: number } {
  const now = ctx.now();
  let ausgewertet = 0;
  let erinnert = 0;
  ctx.db.prepare("UPDATE matches SET status = 'abgelaufen', invite_code = NULL, updated_at = ? WHERE status = 'offen' AND invite_expires < ?").run(now, now);
  const due = ctx.db.prepare("SELECT * FROM matches WHERE status = 'laufend' AND turn_due IS NOT NULL ORDER BY turn_due").all() as unknown as MatchRow[];
  for (const m of due) {
    const p = stateOf(m);
    const players = playersOf(ctx, m.id);
    const late = pending(ctx, m, p, players);
    if ((m.turn_due as number) <= now) {
      if (!late.length) continue;
      for (const pl of late) ctx.db.prepare("UPDATE match_players SET missed = missed + 1 WHERE match_id = ? AND user_id = ?").run(m.id, pl.user_id);
      const out = late.find((pl) => pl.missed + 1 >= 3);
      if (out) finish(ctx, m, aufgeben(p, out.role));
      else if (p.phase === "aufstellung") advance(ctx, m, stelleAuf(p, autoAufstellung(p.spiel.map, p.optionen.stufe, p.optionen.seed), RULES));
      else if (p.phase === "ausruestung") advance(ctx, m, waehleSchiff(p, "korvette", [], RULES));
      else resolveNow(ctx, m, p, players, new Set(late.map((x) => x.user_id)));
      ausgewertet++;
    } else if ((m.turn_due as number) - now <= 2 * HOUR) {
      for (const pl of late) {
        if (pl.reminded_turn === m.step) continue;
        ctx.db.prepare("UPDATE match_players SET reminded_turn = ? WHERE match_id = ? AND user_id = ?").run(m.step, m.id, pl.user_id);
        sendErinnerung(ctx, m, p, pl, players.find((x) => x.user_id !== pl.user_id));
        erinnert++;
      }
    }
  }
  return { ausgewertet, erinnert };
}

/** Regelversion (VORLAGE 7): laufende Partien unter neuen Regeln nachrechnen; gleicher Verlauf → weiter, sonst ohne
 *  Wertung beenden (mit Benachrichtigung). */
export function checkRules(ctx: Ctx): { weiter: number; beendet: number } {
  const cur = partieRegelVersion(RULES.version);
  const rows = ctx.db.prepare("SELECT * FROM matches WHERE status = 'laufend' AND rules_version != ?").all(cur) as unknown as MatchRow[];
  let weiter = 0;
  let beendet = 0;
  for (const m of rows) {
    const p = stateOf(m);
    let same = false;
    let q: PartieStand | null = null;
    try {
      q = nachrechnen(p, RULES);
      same = gleicherVerlauf(p, q);
    } catch {
      same = false;
    }
    if (same && q) {
      ctx.db.prepare("UPDATE matches SET rules_version = ?, state = ? WHERE id = ?").run(cur, JSON.stringify({ ...q, regel: cur }), m.id);
      weiter++;
    } else {
      finish(ctx, m, abbrechen(p, "regeln"));
      beendet++;
    }
  }
  if (rows.length) ctx.log(`Regelversion ${cur}: ${weiter} Partien laufen weiter, ${beendet} ohne Wertung beendet.`);
  return { weiter, beendet };
}
