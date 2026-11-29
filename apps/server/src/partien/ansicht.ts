// Was ein Spieler von einer Partie bekommt: NUR seine Sicht. Jäger: jaegerSicht (gegnerisches Wissen), Gejagter:
// gejagtSicht (Spielstand ohne wahre Lage), Partner in „Gemeinsam“: gemeinsamSicht (eigene Fahrt ohne wahre Lage,
// Partnerstatus, Lagebild des Partners nur mit Datenlink). Eigene abgegebene Befehle ja, die anderer nie – bis zum
// Ende; danach beide Sichten, die wahre Lage, alle Befehle und die Wertung (Nachbesprechung).
import type { Ctx } from "../ctx.ts";
import type { GemeinsamRolle, GemeinsamStand, PartieArt, PartieStand, Rolle } from "../core.ts";
import { PARTIE, RULES, bereinigt, erlaubteSchiffe, gejagtSicht, gemeinsamSicht, gemeinsamWertung, istGemeinsam, jaegerBefehleText, jaegerSicht, partieAuswahl, partieWertung } from "../core.ts";
import { configOf, ordersOf, playersOf, stateOf, type MatchRow, type PlayerRow } from "./daten.ts";
import { pending } from "./ablauf.ts";
import { artOf } from "./arten.ts";
import { nachrichtenFuer } from "./nachrichten.ts";

export interface ListItem {
  id: number;
  art: PartieArt;
  mission: string;
  status: MatchRow["status"];
  phase: string;
  rolle: Rolle;
  gegner: string | null;
  stufe: string;
  schauplatz: string;
  frist: number;
  fristEnde: number | null;
  zug: number;
  amZug: boolean;
  ergebnis: string | null;
  punkte: number | null;
  code: string | null; // eigene offene Einladung
  eingeladen: boolean; // Einladung an mich
  revancheVon: number | null;
  aktualisiert: number;
}

function andere(m: MatchRow): Rolle {
  const map: Record<string, Rolle> = { jaeger: "gejagter", gejagter: "jaeger", geleitschutz: "partner", partner: "geleitschutz" };
  return map[m.creator_role ?? "jaeger"] ?? "jaeger";
}

export function listFor(ctx: Ctx, userId: number): { partien: ListItem[]; laufend: number } {
  const mine = ctx.db
    .prepare(
      `SELECT m.*, p.role my_role, p.result my_result, p.score my_score FROM matches m JOIN match_players p ON p.match_id = m.id
       WHERE p.user_id = ? AND (m.status IN ('offen','laufend') OR m.updated_at > ?) ORDER BY m.updated_at DESC LIMIT 100`,
    )
    .all(userId, ctx.now() - 60 * 86400000) as unknown as (MatchRow & { my_role: Rolle; my_result: string | null; my_score: number | null })[];
  const invites = ctx.db
    .prepare("SELECT m.* FROM matches m WHERE m.status = 'offen' AND m.invited_user = ? AND m.invite_expires > ? ORDER BY m.created_at DESC LIMIT 20")
    .all(userId, ctx.now()) as unknown as MatchRow[];
  const out: ListItem[] = [];
  for (const m of mine) {
    const cfg = configOf(m);
    const players = playersOf(ctx, m.id);
    const opp = players.find((x) => x.user_id !== userId);
    const invitedName = !opp && m.invited_user ? ((ctx.db.prepare("SELECT name FROM users WHERE id = ?").get(m.invited_user) as { name: string } | undefined)?.name ?? null) : null;
    const amZug = m.status === "laufend" && !!m.state && pending(ctx, m, stateOf(m), players).some((x) => x.user_id === userId);
    out.push({ id: m.id, art: artOf(m.kind), mission: cfg.mission, status: m.status, phase: m.phase, rolle: m.my_role, gegner: opp?.name ?? invitedName, stufe: cfg.stufe, schauplatz: cfg.schauplatz, frist: m.deadline_hours, fristEnde: m.turn_due, zug: m.turn, amZug, ergebnis: m.my_result, punkte: m.my_score, code: m.status === "offen" ? m.invite_code : null, eingeladen: false, revancheVon: m.rematch_of, aktualisiert: m.updated_at });
  }
  for (const m of invites) {
    const cfg = configOf(m);
    const from = playersOf(ctx, m.id)[0];
    out.push({ id: m.id, art: artOf(m.kind), mission: cfg.mission, status: m.status, phase: m.phase, rolle: andere(m), gegner: from?.name ?? null, stufe: cfg.stufe, schauplatz: cfg.schauplatz, frist: m.deadline_hours, fristEnde: m.invite_expires, zug: 0, amZug: true, ergebnis: null, punkte: null, code: m.invite_code, eingeladen: true, revancheVon: m.rematch_of, aktualisiert: m.updated_at });
  }
  return { partien: out, laufend: mine.filter((m) => m.status === "offen" || m.status === "laufend").length };
}

/** Ansicht einer Partie für einen Teilnehmer. */
export function viewFor(ctx: Ctx, m: MatchRow, me: PlayerRow) {
  const players = playersOf(ctx, m.id);
  const opp = players.find((x) => x.user_id !== me.user_id);
  const cfg = configOf(m);
  const art = artOf(m.kind);
  const base = {
    id: m.id,
    art,
    mission: cfg.mission,
    status: m.status,
    phase: m.phase,
    rolle: me.role,
    gegner: opp?.name ?? null,
    stufe: cfg.stufe,
    schauplatz: cfg.schauplatz,
    frist: m.deadline_hours,
    fristEnde: m.turn_due,
    verpasst: me.missed,
    revancheVon: m.rematch_of,
    revanche: m.rematch_id ? revancheInfo(ctx, m.rematch_id, me.user_id) : null,
    einladung: m.status === "offen" && m.created_by === me.user_id ? { code: m.invite_code, ablauf: m.invite_expires, link: `${ctx.cfg.publicUrl}/einladung/${m.invite_code}` } : null,
    regel: { punkte: PARTIE.punkte[cfg.stufe], bp: PARTIE.bp, kosten: PARTIE.kosten, feuerAbKette: PARTIE.feuerAbKette, schirm: PARTIE.gemeinsam.schirm, datenlink: PARTIE.gemeinsam.datenlink, nachricht: PARTIE.gemeinsam.nachricht },
  };
  if (!m.state) return { ...base, zug: 0, amZug: false, abgegeben: false };
  const p0 = stateOf(m);
  const amZug = pending(ctx, m, p0, players).some((x) => x.user_id === me.user_id);
  const mine = p0.phase === "laufend" ? ordersOf(ctx, m.id, m.turn).find((o) => o.user_id === me.user_id) : undefined;
  if (istGemeinsam(p0)) return gemeinsamView(ctx, m, me, p0, { ...base, zug: m.turn, amZug, abgegeben: !!mine, eigeneBefehle: mine ? JSON.parse(mine.orders) : null });
  const p = p0 as PartieStand;
  const common = { ...base, zug: p.phase === "laufend" || p.phase === "beendet" ? p.spiel.turn : 0, amZug, abgegeben: !!mine, eigeneBefehle: mine ? JSON.parse(mine.orders) : null, schiff: p.phase === "aufstellung" ? null : (p.schiff?.cls ?? null), schiffe: partieAuswahl(p.art).schiffe };
  if (p.phase === "beendet") return { ...common, ende: nachbesprechung(p, m) };
  if (me.role === "jaeger") {
    if (p.phase === "aufstellung") return { ...common, aufstellung: { art: p.art, map: p.spiel.map, start: p.spiel.map.start, zuege: p.spiel.turns ?? RULES.turns, env: { night: p.spiel.night, weather: p.spiel.weather } } };
    return { ...common, jaeger: jaegerSicht(p, RULES), aufstellungFertig: p.aufstellung };
  }
  if (p.phase === "aufstellung") return common;
  return { ...common, lage: gejagtSicht(p, `partie-${m.id}`) };
}

function revancheInfo(ctx: Ctx, id: number, userId: number) {
  const r = ctx.db.prepare("SELECT id, status, invite_code, created_by, invited_user FROM matches WHERE id = ?").get(id) as { id: number; status: string; invite_code: string | null; created_by: number; invited_user: number | null } | undefined;
  if (!r) return null;
  return { id: r.id, status: r.status, code: r.status === "offen" ? r.invite_code : null, vonMir: r.created_by === userId };
}

/** Gemeinsam: eigene Fahrt, Partnerstatus, Nachrichten; nach dem Ende beide Fahrten und die gemeinsame Wertung. */
function gemeinsamView(ctx: Ctx, m: MatchRow, me: PlayerRow, g: GemeinsamStand, common: Record<string, unknown>) {
  const rolle = me.role as GemeinsamRolle;
  const seed = `partie-${m.id}`;
  const nachrichten = nachrichtenFuer(ctx, m.id, me.user_id);
  const schiff = g.schiffe[rolle]?.cls ?? null;
  if (g.phase === "beendet")
    return {
      ...common,
      schiff,
      nachrichten,
      ende: {
        sieger: null,
        grund: g.ende?.grund ?? null,
        aufgegeben: g.ende?.aufgegeben ?? null,
        gemeinsam: { ende: g.ende, wertung: gemeinsamWertung(g, RULES), fahrten: g.fahrten, schiffe: g.schiffe, zuege: g.zuege.map((z) => ({ zug: z.zug, auto: z.auto, link: z.link, schirm: z.schirmWirksam })) },
        spiel: g.fahrten[rolle],
        beendet: m.finished_at,
      },
    };
  if (g.phase === "ausruestung") return { ...common, schiff, schiffe: erlaubteSchiffe(g.optionen, rolle), lage: bereinigt(g.fahrten[rolle], seed), nachrichten };
  return { ...common, schiff, gemeinsam: gemeinsamSicht(g, rolle, seed), lage: undefined, nachrichten };
}

/** Nach dem Ende: beide Sichten, wahre Lage, alle Befehle, Wertung. */
function nachbesprechung(p: PartieStand, m: MatchRow) {
  return {
    sieger: p.ende?.sieger ?? null,
    grund: p.ende?.grund ?? null,
    aufgegeben: p.ende?.aufgegeben ?? null,
    wertung: partieWertung(p, RULES),
    spiel: p.spiel,
    jaeger: jaegerSicht(p, RULES),
    aufstellung: p.aufstellung,
    schiff: p.schiff,
    schein: p.schein,
    zuege: p.zuege.map((z) => ({ zug: z.zug, jaeger: jaegerBefehleText(z.jaeger, p), autoGejagt: z.autoGejagt, autoJaeger: z.autoJaeger })),
    beendet: m.finished_at,
  };
}

/** Bestenliste je Art und Rolle (Gemeinsam: beide Rollen zusammen, Rolle null): Summe der Punkte aus gewerteten
 *  Partien. */
export function leaderboard(ctx: Ctx, art: PartieArt, rolle: Rolle | null) {
  return ctx.db
    .prepare(
      `SELECT u.name, COUNT(*) partien, SUM(CASE WHEN p.result = 'sieg' THEN 1 ELSE 0 END) siege, SUM(p.score) punkte, MAX(p.score) bester
       FROM match_players p JOIN matches m ON m.id = p.match_id JOIN users u ON u.id = p.user_id
       WHERE m.status = 'beendet' AND m.kind = ? AND (? IS NULL OR p.role = ?) AND p.score IS NOT NULL AND u.status = 'aktiv'
       GROUP BY u.id ORDER BY punkte DESC, siege DESC, u.name LIMIT 50`,
    )
    .all(art, rolle, rolle) as { name: string; partien: number; siege: number; punkte: number; bester: number }[];
}
