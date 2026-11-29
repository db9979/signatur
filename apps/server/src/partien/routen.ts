// Schnittstelle der Partien. Jede Route prüft Anmeldung und Teilnahme selbst; Änderungen laufen über den CSRF-Schutz
// des Rahmens (eigene Kopfzeile, Origin) und die Ratenbegrenzung. Antworten enthalten nur die Sicht des Fragenden.
import type { Ctx } from "../ctx.ts";
import { limit, requireAdmin, requireUser } from "../auth.ts";
import { HttpError, int, obj, type Router } from "../http.ts";
import { configOf, matchOr404, playersOf } from "./daten.ts";
import { acceptInvite, adminAbort, createMatch, declineInvite, giveUp, matchByCode, playerOf, rematch, submitAufstellung, submitBefehle, submitSchiff, tickPartien, withdraw } from "./ablauf.ts";
import { leaderboard, listFor, viewFor } from "./ansicht.ts";
import { parseAufstellung, parseNeuePartie, parseSchiff } from "./eingabe.ts";
import { partienIdle } from "./benachrichtigung.ts";
import { artOf } from "./arten.ts";
import { nachrichtenRoutes } from "./nachrichten.ts";
import type { PartieArt, Rolle } from "../core.ts";

const idOf = (v: string | undefined) => int(v, 1, 1e9, "Partie");

export function partienRoutes(r: Router, ctx: Ctx): void {
  r.get("/api/partien", (req) => listFor(ctx, requireUser(ctx, req).id));

  r.post("/api/partien", (req) => {
    const u = requireUser(ctx, req);
    limit(ctx, `partie-neu:${u.id}`, 20, 3600000);
    const res = createMatch(ctx, u, parseNeuePartie(req.body));
    return { ...res, link: `${ctx.cfg.publicUrl}/einladung/${res.code}` };
  });

  // Bestenlisten je Art: Jäger/Gejagter (jagd), Jäger/U-Boot (ujagd), gemeinsam (beide Rollen zusammen)
  r.get("/api/partien/bestenliste", (req) => {
    const art: PartieArt = artOf(req.query.get("art") ?? "jagd");
    const rolle: Rolle | null = art === "gemeinsam" ? null : req.query.get("rolle") === "gejagter" ? "gejagter" : "jaeger";
    return { art, rolle, eintraege: leaderboard(ctx, art, rolle) };
  });

  r.get("/api/partien/:id", (req) => {
    const u = requireUser(ctx, req);
    const m = matchOr404(ctx, idOf(req.params.id));
    return viewFor(ctx, m, playerOf(ctx, m, u));
  });

  r.post("/api/partien/:id/aufstellung", (req) => {
    const u = requireUser(ctx, req);
    limit(ctx, `partie-zug:${u.id}`, 300, 3600000);
    submitAufstellung(ctx, u, idOf(req.params.id), parseAufstellung(obj(req.body).aufstellung));
    return { ok: true };
  });

  r.post("/api/partien/:id/schiff", (req) => {
    const u = requireUser(ctx, req);
    limit(ctx, `partie-zug:${u.id}`, 300, 3600000);
    const s = parseSchiff(req.body);
    submitSchiff(ctx, u, idOf(req.params.id), s.cls, s.ausruestung);
    return { ok: true };
  });

  r.post("/api/partien/:id/befehle", (req) => {
    const u = requireUser(ctx, req);
    limit(ctx, `partie-zug:${u.id}`, 300, 3600000);
    const b = obj(req.body);
    return submitBefehle(ctx, u, idOf(req.params.id), int(b.zug, 1, 99, "Zug"), b.befehle);
  });

  r.post("/api/partien/:id/aufgeben", (req) => {
    giveUp(ctx, requireUser(ctx, req), idOf(req.params.id));
    return { ok: true };
  });

  r.post("/api/partien/:id/zurueckziehen", (req) => {
    withdraw(ctx, requireUser(ctx, req), idOf(req.params.id));
    return { ok: true };
  });

  r.post("/api/partien/:id/revanche", (req) => {
    const u = requireUser(ctx, req);
    limit(ctx, `partie-neu:${u.id}`, 20, 3600000);
    return rematch(ctx, u, idOf(req.params.id));
  });

  // Einladung per Link oder Code
  r.get("/api/einladung/:code", (req) => {
    const u = requireUser(ctx, req);
    limit(ctx, `einladung:${u.id}`, 60, 3600000);
    const m = matchByCode(ctx, req.params.code as string);
    const from = playersOf(ctx, m.id)[0];
    const cfg = configOf(m);
    return {
      id: m.id,
      art: artOf(m.kind),
      mission: cfg.mission,
      von: from?.name ?? null,
      eigene: m.created_by === u.id,
      fuerMich: !m.invited_user || m.invited_user === u.id,
      offen: m.status === "offen" && (m.invite_expires ?? 0) > ctx.now(),
      rolle: ({ jaeger: "gejagter", gejagter: "jaeger", geleitschutz: "partner", partner: "geleitschutz" } as Record<string, Rolle>)[m.creator_role ?? "jaeger"],
      stufe: cfg.stufe,
      schauplatz: cfg.schauplatz,
      frist: m.deadline_hours,
      ablauf: m.invite_expires,
      revanche: !!m.rematch_of,
    };
  });

  r.post("/api/einladung/:code/annehmen", (req) => {
    const u = requireUser(ctx, req);
    limit(ctx, `einladung:${u.id}`, 60, 3600000);
    return { id: acceptInvite(ctx, u, req.params.code as string) };
  });

  r.post("/api/einladung/:code/ablehnen", (req) => {
    declineInvite(ctx, requireUser(ctx, req), req.params.code as string);
    return { ok: true };
  });

  // Admin: laufende Partien sehen und abbrechen
  r.get("/api/admin/partien", (req) => {
    requireAdmin(ctx, req);
    const rows = ctx.db
      .prepare(
        `SELECT m.id, m.kind art, m.status, m.phase, m.turn, m.turn_due, m.deadline_hours, m.created_at, m.updated_at, m.config,
           (SELECT COUNT(*) FROM match_messages n WHERE n.match_id = m.id) nachrichten,
           (SELECT COUNT(*) FROM match_messages n WHERE n.match_id = m.id AND n.report_status = 'offen') gemeldet,
           (SELECT GROUP_CONCAT(u.name || ':' || p.role, ',') FROM match_players p JOIN users u ON u.id = p.user_id WHERE p.match_id = m.id) spieler
         FROM matches m WHERE m.status IN ('offen','laufend') ORDER BY m.updated_at DESC LIMIT 200`,
      )
      .all() as { config: string; spieler: string | null }[];
    return { partien: rows.map(({ config, spieler, ...x }) => ({ ...x, ...JSON.parse(config), spieler: (spieler ?? "").split(",").filter(Boolean).map((s) => ({ name: s.split(":")[0], rolle: s.split(":")[1] })) })) };
  });

  r.post("/api/admin/partien/:id/abbrechen", (req) => {
    requireAdmin(ctx, req);
    adminAbort(ctx, idOf(req.params.id));
    return { ok: true };
  });

  nachrichtenRoutes(r, ctx);

  // Test-Hilfe (nur mit TEST_HILFEN=1): Uhr vorstellen und Fristen sofort prüfen
  r.post("/api/test/uhr", async (req) => {
    if (!ctx.cfg.testHilfen || !ctx.testUhr) throw new HttpError(404, "Unbekannte Schnittstelle.");
    const min = int(obj(req.body).minuten, 0, 60 * 24 * 30, "Minuten");
    ctx.testUhr.vor(min * 60000);
    const r2 = tickPartien(ctx);
    await partienIdle();
    await ctx.mailer.idle();
    return { ok: true, ...r2, jetzt: ctx.now() };
  });
}
