// Nachrichten zwischen Partnern („Gemeinsam gegen die KI“, VORLAGE-MEHRSPIELER 5, 7): Vorlagen oder Freitext
// (200 Zeichen), serverseitig gekürzt und gefiltert, Ratenbegrenzung je Partie und Konto. Angezeigt wird nur Text.
// Jede Nachricht lässt sich melden; gemeldete sieht der Admin und kann sie entfernen oder behalten.
import type { Ctx } from "../ctx.ts";
import type { User } from "../auth.ts";
import { limit, requireAdmin, requireUser } from "../auth.ts";
import { HttpError, int, obj, type Router } from "../http.ts";
import { filtereNachricht, vorlageText } from "../core.ts";
import { matchOr404, playersOf } from "./daten.ts";
import { parseNachricht } from "./eingabe.ts";

export interface NachrichtAnsicht {
  id: number;
  von: string | null;
  eigene: boolean;
  zug: number;
  text: string;
  vorlage: boolean;
  zeit: number;
  gemeldet: boolean;
}

interface Row {
  id: number;
  match_id: number;
  user_id: number | null;
  turn: number;
  vorlage: string | null;
  text: string;
  created_at: number;
  report_status: string | null;
  name: string | null;
}

/** Nachrichten einer Partie für einen Teilnehmer (die letzten 100, entfernte nicht). */
export function nachrichtenFuer(ctx: Ctx, matchId: number, userId: number): NachrichtAnsicht[] {
  const rows = ctx.db
    .prepare("SELECT n.*, u.name FROM match_messages n LEFT JOIN users u ON u.id = n.user_id WHERE n.match_id = ? AND n.hidden = 0 ORDER BY n.id DESC LIMIT 100")
    .all(matchId) as unknown as Row[];
  return rows.reverse().map((r) => ({ id: r.id, von: r.name, eigene: r.user_id === userId, zug: r.turn, text: r.text, vorlage: !!r.vorlage, zeit: r.created_at, gemeldet: !!r.report_status }));
}

function teilnahme(ctx: Ctx, id: number, u: User) {
  const m = matchOr404(ctx, id);
  if (!playersOf(ctx, m.id).some((p) => p.user_id === u.id)) throw new HttpError(404, "Partie nicht gefunden.");
  if (m.kind !== "gemeinsam") throw new HttpError(409, "Nachrichten gibt es nur zwischen Partnern.");
  return m;
}

/** Nachricht senden (nur laufende gemeinsame Partien). */
export function sendeNachricht(ctx: Ctx, u: User, id: number, raw: unknown): NachrichtAnsicht {
  const m = teilnahme(ctx, id, u);
  if (m.status !== "laufend") throw new HttpError(409, "Die Partie läuft nicht.");
  limit(ctx, `nachricht:${u.id}:${m.id}`, 10, 10 * 60000);
  limit(ctx, `nachricht:${u.id}`, 60, 3600000);
  const n = parseNachricht(raw);
  const text = n.vorlage ? vorlageText(n.vorlage, n.peilung) : filtereNachricht(n.text ?? "").text;
  if (!text) throw new HttpError(400, "Leere Nachricht.");
  const r = ctx.db.prepare("INSERT INTO match_messages(match_id, user_id, turn, vorlage, text, created_at) VALUES(?,?,?,?,?,?)").run(m.id, u.id, m.turn, n.vorlage, text, ctx.now());
  return { id: Number(r.lastInsertRowid), von: u.name, eigene: true, zug: m.turn, text, vorlage: !!n.vorlage, zeit: ctx.now(), gemeldet: false };
}

/** Nachricht des Partners melden (für den Admin). */
export function meldeNachricht(ctx: Ctx, u: User, id: number, nid: number): void {
  teilnahme(ctx, id, u);
  limit(ctx, `melden:${u.id}`, 30, 3600000);
  const r = ctx.db.prepare("SELECT user_id FROM match_messages WHERE id = ? AND match_id = ? AND hidden = 0").get(nid, id) as { user_id: number | null } | undefined;
  if (!r) throw new HttpError(404, "Nachricht nicht gefunden.");
  if (r.user_id === u.id) throw new HttpError(400, "Eigene Nachrichten lassen sich nicht melden.");
  ctx.db.prepare("UPDATE match_messages SET report_status = 'offen', reported_at = ?, reported_by = ? WHERE id = ? AND report_status IS NULL").run(ctx.now(), u.id, nid);
}

export function nachrichtenRoutes(r: Router, ctx: Ctx): void {
  const idOf = (v: string | undefined) => int(v, 1, 1e9, "Partie");
  r.get("/api/partien/:id/nachrichten", (req) => {
    const u = requireUser(ctx, req);
    const m = teilnahme(ctx, idOf(req.params.id), u);
    return { nachrichten: nachrichtenFuer(ctx, m.id, u.id) };
  });
  r.post("/api/partien/:id/nachrichten", (req) => ({ nachricht: sendeNachricht(ctx, requireUser(ctx, req), idOf(req.params.id), req.body) }));
  r.post("/api/partien/:id/nachrichten/:nid/melden", (req) => {
    meldeNachricht(ctx, requireUser(ctx, req), idOf(req.params.id), int(req.params.nid, 1, 1e12, "Nachricht"));
    return { ok: true };
  });
  // Admin: gemeldete Nachrichten (offen zuerst) entfernen oder behalten
  r.get("/api/admin/nachrichten", (req) => {
    requireAdmin(ctx, req);
    const rows = ctx.db
      .prepare(
        `SELECT n.id, n.match_id, n.turn, n.text, n.created_at, n.reported_at, n.report_status, n.hidden, a.name von, b.name melder
         FROM match_messages n LEFT JOIN users a ON a.id = n.user_id LEFT JOIN users b ON b.id = n.reported_by
         WHERE n.report_status IS NOT NULL ORDER BY (n.report_status = 'offen') DESC, n.reported_at DESC LIMIT 200`,
      )
      .all();
    return { nachrichten: rows };
  });
  r.post("/api/admin/nachrichten/:nid", (req) => {
    requireAdmin(ctx, req);
    const nid = int(req.params.nid, 1, 1e12, "Nachricht");
    const aktion = obj(req.body).aktion;
    if (aktion !== "entfernen" && aktion !== "behalten") throw new HttpError(400, "Ungültige Aktion.");
    const res = ctx.db.prepare("UPDATE match_messages SET report_status = ?, hidden = ? WHERE id = ? AND report_status IS NOT NULL").run(aktion === "entfernen" ? "entfernt" : "erledigt", aktion === "entfernen" ? 1 : 0, nid);
    if (!Number(res.changes)) throw new HttpError(404, "Nachricht nicht gefunden.");
    return { ok: true };
  });
}
