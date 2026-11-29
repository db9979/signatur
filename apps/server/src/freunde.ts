// Freunde (für 0.5.0 per Kapitänsname): anfragen, annehmen, entfernen. Freundschaft = zwei Zeilen „angenommen“.
// 0.6.0 trägt hier auch ein, wer gemeinsam gespielt oder einen Code geteilt hat (Spalte `via`).
import type { Ctx } from "./ctx.ts";
import { limit, normName, requireUser } from "./auth.ts";
import { HttpError, obj, type Router } from "./http.ts";
import { tx } from "./db.ts";

export function befreunden(ctx: Ctx, a: number, b: number, via: string): void {
  const now = ctx.now();
  const up = ctx.db.prepare(
    "INSERT INTO friends(user_id, friend_id, status, via, created_at) VALUES(?,?, 'angenommen', ?, ?) ON CONFLICT(user_id, friend_id) DO UPDATE SET status = 'angenommen'",
  );
  up.run(a, b, via, now);
  up.run(b, a, via, now);
}

export function freundeRoutes(r: Router, ctx: Ctx): void {
  r.get("/api/freunde", (req) => {
    const u = requireUser(ctx, req);
    const friends = ctx.db.prepare("SELECT u.id, u.name, f.created_at since FROM friends f JOIN users u ON u.id = f.friend_id WHERE f.user_id = ? AND f.status = 'angenommen' ORDER BY u.name").all(u.id);
    const incoming = ctx.db.prepare("SELECT u.id, u.name FROM friends f JOIN users u ON u.id = f.user_id WHERE f.friend_id = ? AND f.status = 'angefragt' ORDER BY f.created_at").all(u.id);
    const outgoing = ctx.db.prepare("SELECT u.id, u.name FROM friends f JOIN users u ON u.id = f.friend_id WHERE f.user_id = ? AND f.status = 'angefragt' ORDER BY f.created_at").all(u.id);
    return { friends, incoming, outgoing };
  });

  r.post("/api/freunde", (req) => {
    const u = requireUser(ctx, req);
    limit(ctx, `freund:${u.id}`, 30, 3600000);
    const name = normName(obj(req.body).name);
    const t = ctx.db.prepare("SELECT id, name FROM users WHERE name = ? AND status = 'aktiv'").get(name) as { id: number; name: string } | undefined;
    if (!t) throw new HttpError(404, "Keinen Kapitän mit diesem Namen gefunden.");
    if (t.id === u.id) throw new HttpError(400, "Mit dir selbst bist du schon befreundet.");
    return tx(ctx.db, () => {
      const back = ctx.db.prepare("SELECT status FROM friends WHERE user_id = ? AND friend_id = ?").get(t.id, u.id) as { status: string } | undefined;
      if (back) {
        befreunden(ctx, u.id, t.id, "name");
        return { ok: true, status: "angenommen", message: `${t.name} ist jetzt in deiner Freundesliste.` };
      }
      ctx.db.prepare("INSERT OR IGNORE INTO friends(user_id, friend_id, status, via, created_at) VALUES(?,?, 'angefragt', 'name', ?)").run(u.id, t.id, ctx.now());
      return { ok: true, status: "angefragt", message: `Anfrage an ${t.name} geschickt.` };
    });
  });

  r.post("/api/freunde/:id/annehmen", (req) => {
    const u = requireUser(ctx, req);
    const id = Number(req.params.id);
    const row = ctx.db.prepare("SELECT 1 FROM friends WHERE user_id = ? AND friend_id = ? AND status = 'angefragt'").get(id, u.id);
    if (!row) throw new HttpError(404, "Keine offene Anfrage.");
    tx(ctx.db, () => befreunden(ctx, u.id, id, "name"));
    return { ok: true };
  });

  r.delete("/api/freunde/:id", (req) => {
    const u = requireUser(ctx, req);
    const id = Number(req.params.id);
    ctx.db.prepare("DELETE FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)").run(u.id, id, id, u.id);
    return { ok: true };
  });
}
