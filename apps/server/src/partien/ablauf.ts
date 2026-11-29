// Ablauf der Partien (VORLAGE-MEHRSPIELER 1, 3–7): anlegen, einladen (Link/Code, 7 Tage), annehmen, Aufstellung bzw.
// Schiffswahl, Befehle je Zug (geheim bis zur Auswertung), Auswertung, sobald alle abgegeben haben, Fristen mit
// automatischem Zug, Aufgabe nach 3 verpassten Zügen, Ende mit Wertung, Revanche, Regelversion. Der Server rechnet.
// Was je Art verschieden ist (Jäger gegen Gejagten, U-Boot gegen U-Jäger, Gemeinsam), liegt in arten.ts und zug.ts.
import { randomInt } from "node:crypto";
import type { Ctx } from "../ctx.ts";
import type { User } from "../auth.ts";
import type { Aufstellung, EquipKey, Rolle, ShipClass } from "../core.ts";
import { RULES, partieRegelVersion } from "../core.ts";
import { tx } from "../db.ts";
import { HttpError } from "../http.ts";
import { inviteCode, randomToken } from "../security.ts";
import { EINLADUNG_TAGE, HOECHST_PARTIEN, HOUR, activeCount, configOf, matchOr404, ordersOf, playersOf, saveState, stateOf, type MatchRow, type PlayerRow } from "./daten.ts";
import { auswahlDer, type NeuePartieEingabe } from "./eingabe.ts";
import { sendDran, sendEinladung, sendEnde, sendErinnerung } from "./benachrichtigung.ts";
import { abbrechenStand, andereRolle, artOf, aufgebenStand, ergebnis, nachrechnenStand, neuerStand, rollenDer, type Stand } from "./arten.ts";
import { aufstellen, auswerten, fristVorbereitung, pendingRollen, pruefeBefehl, schiffWahl } from "./zug.ts";

const DAY = 24 * HOUR;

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
  const rollen = rollenDer(e.art);
  const rolle: Rolle = e.rolle === "zufall" ? rollen[randomInt(2)] : e.rolle;
  if (!rollen.includes(rolle)) throw new HttpError(400, "Diese Rolle gibt es in dieser Partie nicht.");
  const orte = auswahlDer(e.art).schauplaetze.filter((t) => e.art !== "ujagd" || e.mission === "durchbruch" || t !== "offen");
  const schauplatz = e.schauplatz === "zufall" ? (orte[randomInt(orte.length)] as string) : e.schauplatz;
  const mission = e.art === "gemeinsam" ? (e.mission ?? "geleit") : e.art === "ujagd" ? (schauplatz === "offen" ? "sperrlinie" : (e.mission ?? "durchbruch")) : "durchbruch";
  const now = ctx.now();
  const code = freeCode(ctx);
  const id = tx(ctx.db, () => {
    const r = ctx.db
      .prepare(
        `INSERT INTO matches(kind, status, rules_version, seed, config, invite_code, invite_expires, deadline_hours, created_by, created_at, updated_at, phase, invited_user, creator_role, rematch_of)
         VALUES(?,'offen',?,?,?,?,?,?,?,?,?,'einladung',?,?,?)`,
      )
      .run(e.art, partieRegelVersion(RULES.version), `partie-${randomToken(9)}`, JSON.stringify({ art: e.art, stufe: e.stufe, schauplatz, mission }), code, now + EINLADUNG_TAGE * DAY, e.frist, u.id, now, now, invited?.id ?? null, rolle, rematchOf);
    const mid = Number(r.lastInsertRowid);
    ctx.db.prepare("INSERT INTO match_players(match_id, user_id, role, joined_at) VALUES(?,?,?,?)").run(mid, u.id, rolle, now);
    if (rematchOf) ctx.db.prepare("UPDATE matches SET rematch_id = ? WHERE id = ?").run(mid, rematchOf);
    return mid;
  });
  if (invited) sendEinladung(ctx, invited.id, u.name, code, !!rematchOf, e.art);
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
  const art = artOf(m.kind);
  const creatorRole = m.creator_role ?? rollenDer(art)[0];
  const p = neuerStand(m.kind, m.seed, configOf(m));
  const due = ctx.now() + m.deadline_hours * HOUR;
  tx(ctx.db, () => {
    ctx.db.prepare("INSERT INTO match_players(match_id, user_id, role, joined_at) VALUES(?,?,?,?)").run(m.id, u.id, andereRolle(art, creatorRole), ctx.now());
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
export function pending(ctx: Ctx, m: MatchRow, p: Stand, players: PlayerRow[]): PlayerRow[] {
  if (m.status !== "laufend") return [];
  const done = new Set<Rolle>();
  if (p.phase === "laufend") {
    const ids = new Set(ordersOf(ctx, m.id, m.turn).map((o) => o.user_id));
    for (const pl of players) if (ids.has(pl.user_id)) done.add(pl.role);
  }
  const todo = pendingRollen(p, done);
  return players.filter((x) => todo.includes(x.role));
}

/** Nach einem Schrittwechsel: „Du bist dran“ an alle, die jetzt handeln müssen. */
function notifyStep(ctx: Ctx, id: number): void {
  const m = matchOr404(ctx, id);
  const p = stateOf(m);
  const players = playersOf(ctx, id);
  for (const me of pending(ctx, m, p, players)) sendDran(ctx, m, p, me, players.find((x) => x.user_id !== me.user_id));
}

/** Ende: Wertung beider Seiten speichern, Status beendet, Benachrichtigung „Partie beendet“ (nicht an `ohne`). */
function finish(ctx: Ctx, m: MatchRow, p: Stand, ohne?: number): void {
  const e = ergebnis(p);
  tx(ctx.db, () => {
    saveState(ctx, m.id, p, null);
    ctx.db.prepare("UPDATE matches SET status = 'beendet', winner_role = ?, end_reason = ?, finished_at = ? WHERE id = ?").run(e.sieger, e.grund, ctx.now(), m.id);
    for (const pl of playersOf(ctx, m.id)) {
      const r = e.je[pl.role] ?? { result: "ohne", score: null };
      ctx.db.prepare("UPDATE match_players SET result = ?, score = ? WHERE match_id = ? AND user_id = ?").run(r.result, r.score, m.id, pl.user_id);
    }
  });
  const fresh = matchOr404(ctx, m.id);
  const players = playersOf(ctx, m.id);
  for (const me of players) if (me.user_id !== ohne) sendEnde(ctx, fresh, p, me, players.find((x) => x.user_id !== me.user_id));
}

/** Neuer Stand nach einem Schritt: speichern, Frist neu setzen, benachrichtigen oder beenden. */
function advance(ctx: Ctx, m: MatchRow, p: Stand): void {
  if (p.phase === "beendet") return finish(ctx, m, p);
  saveState(ctx, m.id, p, ctx.now() + m.deadline_hours * HOUR);
  notifyStep(ctx, m.id);
}

export function running(ctx: Ctx, id: number, u: User): { m: MatchRow; p: Stand; me: PlayerRow } {
  const m = matchOr404(ctx, id);
  const me = playerOf(ctx, m, u);
  if (m.status !== "laufend") throw new HttpError(409, "Die Partie läuft nicht.");
  return { m, p: stateOf(m), me };
}

export function submitAufstellung(ctx: Ctx, u: User, id: number, a: Aufstellung): void {
  const { m, p, me } = running(ctx, id, u);
  advance(ctx, m, aufstellen(p, me.role, a));
}

export function submitSchiff(ctx: Ctx, u: User, id: number, cls: ShipClass, eq: EquipKey[]): void {
  const { m, p, me } = running(ctx, id, u);
  advance(ctx, m, schiffWahl(p, me.role, cls, eq));
}

/** Befehle eines Zugs abgeben (bis zur Auswertung änderbar). Haben alle abgegeben, wird sofort ausgewertet. */
export function submitBefehle(ctx: Ctx, u: User, id: number, zug: number, raw: unknown): { ausgewertet: boolean } {
  const { m, p, me } = running(ctx, id, u);
  if (p.phase !== "laufend") throw new HttpError(409, "Befehle gibt es erst, wenn die Partie läuft.");
  if (zug !== m.turn) throw new HttpError(409, `Es läuft Zug ${m.turn}.`);
  const players0 = playersOf(ctx, m.id);
  if (!pending(ctx, m, p, players0).some((x) => x.user_id === u.id) && !ordersOf(ctx, m.id, zug).some((o) => o.user_id === u.id)) throw new HttpError(409, "Dein Schiff ist nicht mehr in Fahrt – du wartest auf deinen Partner.");
  const befehl = pruefeBefehl(p, me.role, raw);
  ctx.db
    .prepare("INSERT INTO match_orders(match_id, turn, user_id, orders, auto, at) VALUES(?,?,?,?,0,?) ON CONFLICT(match_id, turn, user_id) DO UPDATE SET orders = excluded.orders, at = excluded.at")
    .run(m.id, zug, u.id, JSON.stringify(befehl), ctx.now());
  const players = playersOf(ctx, m.id);
  if (pending(ctx, m, p, players).length) return { ausgewertet: false };
  resolveNow(ctx, m, p, players, new Set());
  return { ausgewertet: true };
}

/** Zug auswerten. `auto`: Spieler, deren Frist abgelaufen ist (Gejagter hält Haltung, Jäger → KI). */
function resolveNow(ctx: Ctx, m: MatchRow, p: Stand, players: PlayerRow[], auto: Set<number>): void {
  const turn = m.turn;
  const byUser = new Map(players.map((pl) => [pl.user_id, pl]));
  const given = new Map<Rolle, unknown>();
  for (const o of ordersOf(ctx, m.id, turn)) {
    const pl = byUser.get(o.user_id);
    if (pl) given.set(pl.role, JSON.parse(o.orders) as unknown);
  }
  const autoRollen = new Set(players.filter((pl) => auto.has(pl.user_id)).map((pl) => pl.role));
  const { next, autoBefehle } = auswerten(p, given, autoRollen);
  for (const [rolle, befehl] of autoBefehle) {
    const pl = players.find((x) => x.role === rolle);
    if (pl) ctx.db.prepare("INSERT OR REPLACE INTO match_orders(match_id, turn, user_id, orders, auto, at) VALUES(?,?,?,?,1,?)").run(m.id, turn, pl.user_id, JSON.stringify(befehl ?? null), ctx.now());
  }
  advance(ctx, m, next);
}

export function giveUp(ctx: Ctx, u: User, id: number): void {
  const { m, p, me } = running(ctx, id, u);
  finish(ctx, m, aufgebenStand(p, me.role));
}

/** Admin: Partie ohne Wertung abbrechen (laufend) bzw. Einladung schließen (offen). */
export function adminAbort(ctx: Ctx, id: number): void {
  const m = matchOr404(ctx, id);
  if (m.status === "offen") {
    ctx.db.prepare("UPDATE matches SET status = 'zurueckgezogen', invite_code = NULL, updated_at = ? WHERE id = ?").run(ctx.now(), id);
    return;
  }
  if (m.status !== "laufend") throw new HttpError(409, "Die Partie läuft nicht.");
  finish(ctx, m, abbrechenStand(stateOf(m)));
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
  const art = artOf(m.kind);
  return createMatch(ctx, u, { art, stufe: cfg.stufe, frist: m.deadline_hours as 1 | 12 | 24 | 72, rolle: andereRolle(art, me.role), schauplatz: cfg.schauplatz as NeuePartieEingabe["schauplatz"], mission: art === "jagd" ? null : (cfg.mission as NeuePartieEingabe["mission"]), gegner: opp.name }, m.id);
}

/** Fristen (VORLAGE 6): abgelaufene Schritte automatisch geben, Aufgabe nach 3 verpassten, Erinnerung 2 h vorher,
 *  abgelaufene Einladungen schließen. Läuft regelmäßig (jobs.ts) und auf Wunsch der Test-Hilfe. Jede Partie für sich:
 *  ein Fehler in einer Partie hält die anderen nicht auf (Protokoll, nächster Lauf versucht es erneut). */
export function tickPartien(ctx: Ctx): { ausgewertet: number; erinnert: number; fehler: number } {
  const now = ctx.now();
  let ausgewertet = 0;
  let erinnert = 0;
  let fehler = 0;
  ctx.db.prepare("UPDATE matches SET status = 'abgelaufen', invite_code = NULL, updated_at = ? WHERE status = 'offen' AND invite_expires < ?").run(now, now);
  const due = ctx.db.prepare("SELECT * FROM matches WHERE status = 'laufend' AND turn_due IS NOT NULL ORDER BY turn_due").all() as unknown as MatchRow[];
  for (const m of due) {
    try {
      const r = tickPartie(ctx, m, now);
      if (r === "ausgewertet") ausgewertet++;
      else if (typeof r === "number") erinnert += r;
    } catch (e) {
      fehler++;
      ctx.log(`Partie ${m.id}: Frist nicht ausgewertet: ${String((e as Error).message ?? e).slice(0, 300)}`);
    }
  }
  return { ausgewertet, erinnert, fehler };
}

function tickPartie(ctx: Ctx, m: MatchRow, now: number): "ausgewertet" | number {
  const players = playersOf(ctx, m.id);
  if (players.length < 2) {
    // Teilnehmer fehlt (etwa nach einer Löschung ohne Abschluss): ohne Wertung beenden
    finish(ctx, m, abbrechenStand(stateOf(m)));
    return "ausgewertet";
  }
  const p = stateOf(m);
  const late = pending(ctx, m, p, players);
  if ((m.turn_due as number) <= now) {
    if (!late.length) return 0;
    // Je Schritt höchstens einmal als verpasst zählen, auch wenn die Auswertung erst im nächsten Lauf gelingt
    for (const pl of late) {
      const c = ctx.db.prepare("UPDATE match_players SET missed = missed + 1, missed_step = ? WHERE match_id = ? AND user_id = ? AND (missed_step IS NULL OR missed_step != ?)").run(m.step, m.id, pl.user_id, m.step);
      if (Number(c.changes)) pl.missed++;
    }
    const out = late.find((pl) => pl.missed >= 3);
    if (out) finish(ctx, m, aufgebenStand(p, out.role));
    else if (p.phase === "aufstellung" || p.phase === "ausruestung") advance(ctx, m, fristVorbereitung(p, late.map((x) => x.role)));
    else resolveNow(ctx, m, p, players, new Set(late.map((x) => x.user_id)));
    return "ausgewertet";
  }
  let n = 0;
  if ((m.turn_due as number) - now <= 2 * HOUR) {
    for (const pl of late) {
      if (pl.reminded_turn === m.step) continue;
      ctx.db.prepare("UPDATE match_players SET reminded_turn = ? WHERE match_id = ? AND user_id = ?").run(m.step, m.id, pl.user_id);
      sendErinnerung(ctx, m, p, pl, players.find((x) => x.user_id !== pl.user_id));
      n++;
    }
  }
  return n;
}

/** Vor dem Löschen eines Kontos: offene Einladungen zurückziehen, laufende Partien beenden. Gegner (Jagd, U-Jagd)
 *  gewinnt durch Aufgabe; „Gemeinsam“ endet ohne Wertung. Der Verbleibende wird benachrichtigt. */
export function kontoPartienBeenden(ctx: Ctx, userId: number): number {
  const rows = ctx.db.prepare("SELECT m.* FROM matches m JOIN match_players p ON p.match_id = m.id WHERE p.user_id = ? AND m.status IN ('offen','laufend')").all(userId) as unknown as MatchRow[];
  let n = 0;
  for (const m of rows) {
    try {
      if (m.status === "offen") {
        ctx.db.prepare("UPDATE matches SET status = 'zurueckgezogen', invite_code = NULL, updated_at = ? WHERE id = ?").run(ctx.now(), m.id);
        continue;
      }
      const me = playersOf(ctx, m.id).find((x) => x.user_id === userId);
      if (!m.state || !me) {
        ctx.db.prepare("UPDATE matches SET status = 'beendet', end_reason = 'abbruch', finished_at = ?, turn_due = NULL WHERE id = ?").run(ctx.now(), m.id);
        continue;
      }
      const p = stateOf(m);
      finish(ctx, m, artOf(m.kind) === "gemeinsam" ? abbrechenStand(p) : aufgebenStand(p, me.role), userId);
      n++;
    } catch (e) {
      ctx.log(`Partie ${m.id}: beim Löschen eines Kontos nicht sauber beendet: ${String((e as Error).message ?? e).slice(0, 300)}`);
      ctx.db.prepare("UPDATE matches SET status = 'beendet', end_reason = 'abbruch', finished_at = ?, turn_due = NULL WHERE id = ?").run(ctx.now(), m.id);
    }
  }
  // Einladungen anderer an diesen Kapitän schließen
  ctx.db.prepare("UPDATE matches SET status = 'zurueckgezogen', invite_code = NULL, updated_at = ? WHERE status = 'offen' AND invited_user = ?").run(ctx.now(), userId);
  return n;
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
    let q: Stand | null = null;
    try {
      const r = nachrechnenStand(p);
      q = r.q;
      same = r.gleich;
    } catch {
      same = false;
    }
    if (same && q) {
      ctx.db.prepare("UPDATE matches SET rules_version = ?, state = ? WHERE id = ?").run(cur, JSON.stringify({ ...q, regel: cur }), m.id);
      weiter++;
    } else {
      finish(ctx, m, abbrechenStand(p, "regeln"));
      beendet++;
    }
  }
  if (rows.length) ctx.log(`Regelversion ${cur}: ${weiter} Partien laufen weiter, ${beendet} ohne Wertung beendet.`);
  return { weiter, beendet };
}
