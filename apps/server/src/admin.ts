// Admin-Bereich (Abschnitt 6b): Spieler, Einladungscodes, E-Mail (SMTP, Testmail, Protokoll), Bestenliste, Betrieb.
// Jede Route prüft die Rechte selbst (requireAdmin liest die Rolle bei jedem Aufruf frisch aus der Datenbank).
import type { Ctx } from "./ctx.ts";
import { normEmail, normName, requireAdmin } from "./auth.ts";
import { HttpError, int, obj, str, type Router } from "./http.ts";
import { inviteCode } from "./security.ts";
import { kontoLoeschen, sendReset } from "./konto.ts";
import { mailTest } from "./mail/vorlagen.ts";
import type { Security } from "./mail/versand.ts";
import { kvGet, SCHEMA_VERSION } from "./db.ts";
import { backupNow, listBackups, weeklyReview } from "./jobs.ts";
import { RULES } from "./core.ts";
import { dbGroesse, pruefen, waechterGelesen, waechterLog } from "./betrieb/ueberwachung.ts";
import { offeneFehler } from "./betrieb/fehler.ts";

const DAY = 86400000;

function userOr404(ctx: Ctx, id: string) {
  const u = ctx.db.prepare("SELECT id, email, name, role, status FROM users WHERE id = ?").get(Number(id)) as { id: number; email: string; name: string; role: string; status: string } | undefined;
  if (!u) throw new HttpError(404, "Spieler nicht gefunden.");
  return u;
}

export function adminRoutes(r: Router, ctx: Ctx): void {
  // ——— Spieler ———
  r.get("/api/admin/spieler", (req) => {
    requireAdmin(ctx, req);
    const q = (req.query.get("q") ?? "").trim().slice(0, 60);
    const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    const rows = ctx.db
      .prepare(
        `SELECT u.id, u.email, u.name, u.role, u.status, u.created_at, u.last_login, i.code invite,
           (SELECT COUNT(*) FROM runs r WHERE r.user_id = u.id) runs
         FROM users u LEFT JOIN invites i ON i.id = u.invite_id
         WHERE u.name LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\' ORDER BY u.created_at DESC LIMIT 200`,
      )
      .all(like, like);
    return { users: rows };
  });

  r.post("/api/admin/spieler/:id/sperren", (req) => {
    const me = requireAdmin(ctx, req);
    const u = userOr404(ctx, req.params.id as string);
    const on = obj(req.body).gesperrt === true;
    if (u.id === me.id) throw new HttpError(400, "Das eigene Konto lässt sich nicht sperren.");
    // Entsperren stellt den vorigen Stand her: wer nie bestätigt hat, bleibt unbestätigt (Freischalten ist eigens).
    if (on) ctx.db.prepare("UPDATE users SET status = 'gesperrt' WHERE id = ?").run(u.id);
    else ctx.db.prepare("UPDATE users SET status = CASE WHEN confirmed_at IS NULL THEN 'unbestaetigt' ELSE 'aktiv' END WHERE id = ? AND status = 'gesperrt'").run(u.id);
    if (on) ctx.db.prepare("DELETE FROM sessions WHERE user_id = ?").run(u.id);
    const st = (ctx.db.prepare("SELECT status FROM users WHERE id = ?").get(u.id) as { status: string }).status;
    return { ok: true, status: st };
  });

  r.post("/api/admin/spieler/:id/freischalten", (req) => {
    requireAdmin(ctx, req);
    const u = userOr404(ctx, req.params.id as string);
    ctx.db.prepare("UPDATE users SET status = 'aktiv', confirmed_at = COALESCE(confirmed_at, ?) WHERE id = ? AND status = 'unbestaetigt'").run(ctx.now(), u.id);
    return { ok: true };
  });

  r.post("/api/admin/spieler/:id/name", (req) => {
    requireAdmin(ctx, req);
    const u = userOr404(ctx, req.params.id as string);
    const name = normName(obj(req.body).name);
    const clash = ctx.db.prepare("SELECT id FROM users WHERE name = ? AND id != ?").get(name, u.id);
    if (clash) throw new HttpError(409, "Dieser Kapitänsname ist schon vergeben.");
    ctx.db.prepare("UPDATE users SET name = ? WHERE id = ?").run(name, u.id);
    return { ok: true, name };
  });

  r.post("/api/admin/spieler/:id/reset", (req) => {
    requireAdmin(ctx, req);
    const u = userOr404(ctx, req.params.id as string);
    sendReset(ctx, u);
    return { ok: true, message: `Mail zum Zurücksetzen an ${u.email} ausgelöst.` };
  });

  r.delete("/api/admin/spieler/:id", (req) => {
    const me = requireAdmin(ctx, req);
    const u = userOr404(ctx, req.params.id as string);
    if (u.id === me.id) throw new HttpError(400, "Das eigene Konto bitte über die Konto-Einstellungen löschen.");
    kontoLoeschen(ctx, u.id);
    return { ok: true };
  });

  // ——— Einladungscodes ———
  r.get("/api/admin/einladungen", (req) => {
    requireAdmin(ctx, req);
    const codes = ctx.db.prepare("SELECT id, code, max_uses, uses, expires_at, disabled, note, created_at FROM invites ORDER BY created_at DESC LIMIT 300").all() as { id: number }[];
    const users = ctx.db.prepare("SELECT invite_id, name, created_at FROM users WHERE invite_id IS NOT NULL ORDER BY created_at").all() as { invite_id: number; name: string; created_at: number }[];
    return { invites: codes.map((c) => ({ ...c, usedBy: users.filter((u) => u.invite_id === c.id).map((u) => ({ name: u.name, at: u.created_at })) })) };
  });

  r.post("/api/admin/einladungen", (req) => {
    const me = requireAdmin(ctx, req);
    const b = obj(req.body);
    const uses = int(b.anzahl ?? 1, 1, 500, "Anzahl");
    const days = b.tage === null || b.tage === undefined || b.tage === 0 ? null : int(b.tage, 1, 365, "Tage");
    const note = typeof b.notiz === "string" ? b.notiz.trim().slice(0, 80) : "";
    for (let i = 0; i < 5; i++) {
      const code = inviteCode();
      try {
        const ins = ctx.db.prepare("INSERT INTO invites(code, max_uses, expires_at, note, created_by, created_at) VALUES(?,?,?,?,?,?)").run(code, uses, days ? ctx.now() + days * DAY : null, note, me.id, ctx.now());
        return { ok: true, id: Number(ins.lastInsertRowid), code };
      } catch {
        /* Code schon vergeben: neu würfeln */
      }
    }
    throw new HttpError(500, "Kein freier Code gefunden.");
  });

  r.post("/api/admin/einladungen/:id/sperren", (req) => {
    requireAdmin(ctx, req);
    const on = obj(req.body).gesperrt !== false;
    const c = ctx.db.prepare("UPDATE invites SET disabled = ? WHERE id = ?").run(on ? 1 : 0, Number(req.params.id));
    if (!Number(c.changes)) throw new HttpError(404, "Code nicht gefunden.");
    return { ok: true };
  });

  // ——— E-Mail ———
  r.get("/api/admin/mail", (req) => {
    requireAdmin(ctx, req);
    return { settings: ctx.mailer.publicSettings(), mode: ctx.cfg.mailMode, appSecret: !!ctx.cfg.appSecret, blocked: ctx.mailer.blocked() };
  });

  r.put("/api/admin/mail", (req) => {
    requireAdmin(ctx, req);
    const b = obj(req.body);
    const security = (["tls", "starttls", "keine"] as Security[]).includes(b.security as Security) ? (b.security as Security) : "starttls";
    const host = str(b, "host", 200);
    if (host && !/^[a-z0-9.-]+$/i.test(host)) throw new HttpError(400, "Ungültiger SMTP-Server.");
    const from = str(b, "from", 200);
    if (from && !/^[^<>\r\n]*<?[^\s@<>]+@[^\s@<>]+>?$/.test(from)) throw new HttpError(400, "Absender bitte als „Name <adresse@beispiel.de>“ oder nur Anschrift.");
    const password = b.password === undefined || b.password === null ? undefined : typeof b.password === "string" ? b.password.slice(0, 300) : undefined;
    try {
      ctx.mailer.saveSettings({ host, port: int(b.port ?? 587, 1, 65535, "Port"), security, user: typeof b.user === "string" ? b.user.trim().slice(0, 200) : "", from }, password);
    } catch (e) {
      throw new HttpError(400, (e as Error).message);
    }
    return { ok: true, settings: ctx.mailer.publicSettings(), blocked: ctx.mailer.blocked() };
  });

  r.post("/api/admin/mail/test", async (req) => {
    const me = requireAdmin(ctx, req);
    const b = obj(req.body ?? {});
    const to = b.to ? normEmail(b.to) : me.email;
    const res = await ctx.mailer.send({ to, userId: me.id, kind: "test", mail: mailTest({ publicUrl: ctx.cfg.publicUrl, unsubscribe: ctx.mailer.unsubscribeUrl(me.id, "alle") }), unsubscribeUrl: ctx.mailer.unsubscribeUrl(me.id, "alle") });
    if (!res.ok) throw new HttpError(502, `Testmail fehlgeschlagen: ${res.error ?? "unbekannt"}`);
    return { ok: true, message: `Testmail an ${to} verschickt.` };
  });

  r.get("/api/admin/mail/protokoll", (req) => {
    requireAdmin(ctx, req);
    return { log: ctx.db.prepare("SELECT id, at, to_addr, kind, subject, ok, error FROM mail_log ORDER BY id DESC LIMIT 200").all() };
  });

  r.post("/api/admin/wochenrueckblick", async (req) => {
    requireAdmin(ctx, req);
    const n = await weeklyReview(ctx, new Date(ctx.now()), true);
    return { ok: true, message: `Wochenrückblick an ${n} Spieler verschickt.` };
  });

  // ——— Bestenliste ———
  r.get("/api/admin/fahrten", (req) => {
    requireAdmin(ctx, req);
    const rows = ctx.db.prepare("SELECT r.id, u.name, r.created_at, r.daily, r.ship, r.difficulty, r.mission, r.theater, r.score, r.rank, r.status, r.first_daily, r.hidden FROM runs r JOIN users u ON u.id = r.user_id ORDER BY r.created_at DESC LIMIT 200").all();
    return { runs: rows };
  });

  r.post("/api/admin/fahrten/:id/entfernen", (req) => {
    requireAdmin(ctx, req);
    const hide = obj(req.body ?? {}).wiederherstellen !== true;
    const c = ctx.db.prepare("UPDATE runs SET hidden = ? WHERE id = ?").run(hide ? 1 : 0, Number(req.params.id));
    if (!Number(c.changes)) throw new HttpError(404, "Fahrt nicht gefunden.");
    return { ok: true, hidden: hide };
  });

  // ——— Betrieb ———
  const betrieb = () => {
    const count = (t: string) => Number((ctx.db.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as { n: number }).n);
    return {
      version: ctx.cfg.version,
      rulesVersion: RULES.version,
      schema: SCHEMA_VERSION,
      node: process.version,
      dbSize: dbGroesse(ctx),
      lastBackup: Number(kvGet(ctx.db, "last_backup") ?? 0) || null,
      backups: listBackups(ctx).slice(0, 10),
      weeklyLast: kvGet(ctx.db, "weekly_last"),
      users: count("users"),
      runs: count("runs"),
      invites: count("invites"),
      mailMode: ctx.cfg.mailMode,
      appSecret: !!ctx.cfg.appSecret,
      uptime: Math.round(process.uptime()),
      ueberwachung: pruefen(ctx),
      fehlerOffen: offeneFehler(ctx),
      waechter: waechterLog(ctx).letzte,
      proxy: { mode: ctx.cfg.trustProxy.mode, liste: ctx.cfg.trustProxy.text, zuletzt: ctx.proxySeen ?? null },
      warnungen: ctx.cfg.warnings,
    };
  };
  r.get("/api/admin/betrieb", (req) => {
    requireAdmin(ctx, req);
    return betrieb();
  });
  r.post("/api/admin/betrieb/waechter-gelesen", (req) => {
    requireAdmin(ctx, req);
    waechterGelesen(ctx);
    return betrieb();
  });
  r.post("/api/admin/betrieb/sicherung", (req) => {
    requireAdmin(ctx, req);
    const b = backupNow(ctx);
    return { ok: true, message: `Sicherung ${b.file} angelegt.`, ...betrieb() };
  });
}
