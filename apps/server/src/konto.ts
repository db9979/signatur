// Konto: Registrierung mit Einladungscode und Bestätigungsmail, Anmelden, Passwort vergessen/zurücksetzen/ändern,
// Abmelden, Konto löschen, Einstellungen, Übernahme lokaler Ergebnisse, Abmelden aus Mails per signiertem Link.
import type { Ctx } from "./ctx.ts";
import type { User } from "./auth.ts";
import { checkPassword, clearSession, createSession, currentUser, limit, nameReserviert, normEmail, normName, publicUser, requireUser } from "./auth.ts";
import { HttpError, obj, type Router } from "./http.ts";
import { dummyHash, hashPassword, needsRehash, randomToken, sha256, verifyPassword } from "./security.ts";
import { mailBestaetigung, mailHinweis, mailReset } from "./mail/vorlagen.ts";
import { KIND_NAMES, mergePrefs, NOTIFY_KINDS, parsePrefs, type NotifyKind } from "./prefs.ts";
import { importLocalResults } from "./statistik.ts";
import { tx } from "./db.ts";
import { kontoPartienBeenden } from "./partien/ablauf.ts";
import { unsubPage } from "./mail/abmelden.ts";

const HOUR = 3600000;

export function newToken(ctx: Ctx, userId: number, kind: "bestaetigen" | "reset", hours: number): string {
  const t = randomToken(32);
  ctx.db.prepare("DELETE FROM tokens WHERE user_id = ? AND kind = ?").run(userId, kind);
  ctx.db.prepare("INSERT INTO tokens(hash, user_id, kind, expires_at) VALUES(?,?,?,?)").run(sha256(t), userId, kind, ctx.now() + hours * HOUR);
  return t;
}

function takeToken(ctx: Ctx, token: unknown, kind: "bestaetigen" | "reset"): number {
  if (typeof token !== "string" || token.length < 20 || token.length > 100) throw new HttpError(400, "Der Link ist ungültig.");
  const row = ctx.db.prepare("SELECT user_id, expires_at, used_at FROM tokens WHERE hash = ? AND kind = ?").get(sha256(token), kind) as { user_id: number; expires_at: number; used_at: number | null } | undefined;
  if (!row || row.used_at) throw new HttpError(400, "Der Link ist ungültig oder wurde schon benutzt.");
  if (row.expires_at < ctx.now()) throw new HttpError(400, "Der Link ist abgelaufen. Bitte neu anfordern.");
  ctx.db.prepare("UPDATE tokens SET used_at = ? WHERE hash = ?").run(ctx.now(), sha256(token));
  return row.user_id;
}

export function sendConfirm(ctx: Ctx, u: { id: number; email: string; name: string; role: string }): void {
  const t = newToken(ctx, u.id, "bestaetigen", 48);
  const url = `${ctx.cfg.publicUrl}/bestaetigen?t=${t}`;
  const block = ctx.mailer.blocked();
  // Ohne eingerichteten Versand bekommt der Betreiber für das Admin-Konto im Server-Protokoll nur einen Link zum
  // Passwort-Setzen (nie den Bestätigungslink): er setzt damit sein eigenes Passwort und bestätigt die Anschrift.
  if (block && u.role === "admin") {
    const r = newToken(ctx, u.id, "reset", 48);
    ctx.log(`Admin-Konto angelegt (${block}). Passwort setzen und Konto freischalten: ${ctx.cfg.publicUrl}/passwort-neu?t=${r}`);
  }
  ctx.mailer.queue({ to: u.email, userId: u.id, kind: "bestaetigung", mail: mailBestaetigung(u.name, url, links(ctx, u.id)), unsubscribeUrl: ctx.mailer.unsubscribeUrl(u.id, "alle") });
}

export function sendReset(ctx: Ctx, u: { id: number; email: string; name: string }): void {
  const t = newToken(ctx, u.id, "reset", 1);
  const url = `${ctx.cfg.publicUrl}/passwort-neu?t=${t}`;
  ctx.mailer.queue({ to: u.email, userId: u.id, kind: "reset", mail: mailReset(u.name, url, links(ctx, u.id)), unsubscribeUrl: ctx.mailer.unsubscribeUrl(u.id, "alle") });
}

/** Konto löschen (selbst oder Admin): laufende Partien vorher sauber beenden, dann alles Zugehörige löschen. */
export function kontoLoeschen(ctx: Ctx, userId: number): void {
  kontoPartienBeenden(ctx, userId);
  ctx.db.prepare("DELETE FROM users WHERE id = ?").run(userId);
}

export function links(ctx: Ctx, userId: number, kind: NotifyKind | "alle" = "alle") {
  return { publicUrl: ctx.cfg.publicUrl, unsubscribe: ctx.mailer.unsubscribeUrl(userId, kind) };
}

function userByEmail(ctx: Ctx, email: string): User | undefined {
  return ctx.db.prepare("SELECT * FROM users WHERE email = ?").get(email) as User | undefined;
}

export function kontoRoutes(r: Router, ctx: Ctx): void {
  r.get("/api/konto", (req) => {
    const u = currentUser(ctx, req);
    if (!u) return { user: null, mail: !ctx.mailer.blocked() };
    return { user: publicUser(u), prefs: parsePrefs(u.prefs), push: ctx.push.count(u.id), mail: !ctx.mailer.blocked() };
  });

  r.post("/api/konto/registrieren", async (req) => {
    limit(ctx, `reg:${req.ip}`, 10, HOUR);
    const b = obj(req.body);
    const email = normEmail(b.email);
    const name = normName(b.name);
    const password = checkPassword(b.password, email);
    if (nameReserviert(name)) throw new HttpError(400, "Dieser Kapitänsname ist vorbehalten. Bitte einen anderen wählen.");
    const code = typeof b.code === "string" ? b.code.trim().toUpperCase() : "";
    const hasAdmin = !!ctx.db.prepare("SELECT 1 FROM users WHERE role = 'admin'").get();
    const asAdmin = !!ctx.cfg.adminEmail && email === ctx.cfg.adminEmail && !hasAdmin;
    const now = ctx.now();
    let inviteId: number | null = null;
    if (!asAdmin) {
      if (!/^[A-Z0-9]{4,12}$/.test(code)) throw new HttpError(400, "Bitte den Einladungscode angeben.");
      const inv = ctx.db.prepare("SELECT id, max_uses, uses, expires_at, disabled FROM invites WHERE code = ?").get(code) as { id: number; max_uses: number; uses: number; expires_at: number | null; disabled: number } | undefined;
      if (!inv || inv.disabled || (inv.expires_at !== null && inv.expires_at < now) || inv.uses >= inv.max_uses) throw new HttpError(400, "Der Einladungscode ist ungültig, abgelaufen oder aufgebraucht.");
      inviteId = inv.id;
    }
    const done = { ok: true, message: "Meldung eingegangen. Die Bestätigungsmail ist unterwegs – bitte den Link darin öffnen." };
    // Immer zuerst hashen: bekannte und neue Anschriften brauchen gleich lange (keine Auskunft über die Laufzeit).
    const hash = await hashPassword(password);
    const existing = userByEmail(ctx, email);
    if (existing) {
      // Keine Auskunft, ob eine Anschrift registriert ist; der Inhaber bekommt einen Hinweis.
      limit(ctx, `mail:${email}`, 3, HOUR);
      ctx.mailer.queue({ to: existing.email, userId: existing.id, kind: "hinweis", mail: mailHinweis(existing.name, "Für diese Anschrift gibt es schon ein Konto. Hast du dein Passwort vergessen, kannst du es bei der Anmeldung neu setzen.", links(ctx, existing.id)), unsubscribeUrl: ctx.mailer.unsubscribeUrl(existing.id, "alle") });
      return done;
    }
    if (ctx.db.prepare("SELECT 1 FROM users WHERE name = ?").get(name)) throw new HttpError(409, "Dieser Kapitänsname ist schon vergeben.");
    const id = tx(ctx.db, () => {
      if (inviteId !== null) {
        const upd = ctx.db.prepare("UPDATE invites SET uses = uses + 1 WHERE id = ? AND uses < max_uses").run(inviteId);
        if (Number(upd.changes) !== 1) throw new HttpError(400, "Der Einladungscode ist aufgebraucht.");
      }
      const ins = ctx.db.prepare("INSERT INTO users(email, name, pw_hash, role, status, invite_id, created_at) VALUES(?,?,?,?,?,?,?)").run(email, name, hash, asAdmin ? "admin" : "spieler", "unbestaetigt", inviteId, now);
      return Number(ins.lastInsertRowid);
    });
    sendConfirm(ctx, { id, email, name, role: asAdmin ? "admin" : "spieler" });
    const block = ctx.mailer.blocked();
    return block ? { ...done, message: "Konto angelegt. Der Mailversand ist noch nicht eingerichtet – ein Admin kann dein Konto freischalten." } : done;
  });

  r.post("/api/konto/bestaetigen", (req) => {
    limit(ctx, `tok:${req.ip}`, 30, HOUR);
    const id = takeToken(ctx, obj(req.body).token, "bestaetigen");
    ctx.db.prepare("UPDATE users SET status = 'aktiv', confirmed_at = ? WHERE id = ? AND status = 'unbestaetigt'").run(ctx.now(), id);
    return { ok: true, message: "Anschrift bestätigt. Du kannst dich jetzt anmelden." };
  });

  r.post("/api/konto/bestaetigung-erneut", (req) => {
    limit(ctx, `mailip:${req.ip}`, 5, HOUR);
    const email = normEmail(obj(req.body).email);
    limit(ctx, `mail:${email}`, 3, HOUR);
    const u = userByEmail(ctx, email);
    if (u && u.status === "unbestaetigt") sendConfirm(ctx, u);
    return { ok: true, message: "Falls ein unbestätigtes Konto zu dieser Anschrift gehört, ist eine neue Bestätigungsmail unterwegs." };
  });

  r.post("/api/konto/anmelden", async (req, res) => {
    limit(ctx, `login:${req.ip}`, 20, HOUR / 4);
    const b = obj(req.body);
    const email = normEmail(b.email);
    // Fehlversuche je Anschrift und Absender: ein Fremder kann so das Konto nicht für alle anderen Geräte sperren.
    const key = `${email}|${req.ip}`;
    limit(ctx, `login:${key}`, 8, HOUR / 4);
    limit(ctx, `loginmail:${email}`, 60, HOUR); // weite Obergrenze je Anschrift über alle Absender
    const pw = typeof b.password === "string" ? b.password.slice(0, 200) : "";
    const u = userByEmail(ctx, email);
    const ok = await verifyPassword(pw, u?.pw_hash ?? dummyHash());
    if (!u || !ok) {
      const wait = ctx.fails.delay(key) + ctx.fails.delay(email) / 4;
      ctx.fails.fail(key, HOUR);
      ctx.fails.fail(email, HOUR);
      if (wait) await new Promise((r) => setTimeout(r, wait));
      throw new HttpError(401, "E-Mail oder Passwort stimmt nicht.");
    }
    ctx.fails.clear(key);
    if (needsRehash(u.pw_hash)) {
      const fresh = await hashPassword(pw);
      ctx.db.prepare("UPDATE users SET pw_hash = ? WHERE id = ? AND pw_hash = ?").run(fresh, u.id, u.pw_hash);
    }
    if (u.status === "unbestaetigt") throw new HttpError(403, "Bitte zuerst die Anschrift mit dem Link aus der Bestätigungsmail bestätigen.", { unconfirmed: true });
    if (u.status === "gesperrt") throw new HttpError(403, "Dieses Konto ist gesperrt.");
    createSession(ctx, res, u.id);
    ctx.db.prepare("UPDATE users SET last_login = ? WHERE id = ?").run(ctx.now(), u.id);
    return { user: publicUser(u), prefs: parsePrefs(u.prefs) };
  });

  r.post("/api/konto/abmelden", (req, res) => {
    // Push-Abo dieses Geräts gleich mit entfernen (der Browser meldet es zusätzlich selbst ab)
    const u = currentUser(ctx, req);
    const endpoint = req.body && typeof req.body === "object" ? (req.body as { endpoint?: unknown }).endpoint : undefined;
    if (u && typeof endpoint === "string" && endpoint.length <= 1000) ctx.push.unsubscribe(u.id, endpoint);
    clearSession(ctx, req, res);
    return { ok: true };
  });

  r.post("/api/konto/passwort-vergessen", (req) => {
    limit(ctx, `mailip:${req.ip}`, 5, HOUR);
    const email = normEmail(obj(req.body).email);
    limit(ctx, `mail:${email}`, 3, HOUR);
    const u = userByEmail(ctx, email);
    if (u && u.status !== "gesperrt") sendReset(ctx, u);
    return { ok: true, message: "Falls ein Konto zu dieser Anschrift gehört, ist eine Mail mit einem Link unterwegs." };
  });

  r.post("/api/konto/passwort-neu", async (req) => {
    limit(ctx, `tok:${req.ip}`, 30, HOUR);
    const b = obj(req.body);
    const pw = checkPassword(b.password);
    const id = takeToken(ctx, b.token, "reset");
    const hash = await hashPassword(pw);
    // Wer den Link aus der Mail hat, besitzt die Anschrift: unbestätigte Konten werden dabei bestätigt.
    ctx.db.prepare("UPDATE users SET pw_hash = ?, status = CASE status WHEN 'unbestaetigt' THEN 'aktiv' ELSE status END, confirmed_at = COALESCE(confirmed_at, ?) WHERE id = ?").run(hash, ctx.now(), id);
    ctx.db.prepare("DELETE FROM sessions WHERE user_id = ?").run(id);
    ctx.db.prepare("DELETE FROM tokens WHERE user_id = ? AND kind = 'reset'").run(id);
    return { ok: true, message: "Neues Passwort gesetzt. Bitte neu anmelden." };
  });

  r.post("/api/konto/passwort-aendern", async (req, res) => {
    const u = requireUser(ctx, req);
    limit(ctx, `pw:${u.id}`, 10, HOUR);
    const b = obj(req.body);
    if (!(await verifyPassword(typeof b.old === "string" ? b.old : "", u.pw_hash))) throw new HttpError(403, "Das bisherige Passwort stimmt nicht.");
    const hash = await hashPassword(checkPassword(b.password, u.email));
    ctx.db.prepare("UPDATE users SET pw_hash = ? WHERE id = ?").run(hash, u.id);
    ctx.db.prepare("DELETE FROM sessions WHERE user_id = ?").run(u.id);
    ctx.db.prepare("DELETE FROM tokens WHERE user_id = ? AND kind = 'reset'").run(u.id);
    createSession(ctx, res, u.id);
    return { ok: true, message: "Passwort geändert. Andere Geräte sind abgemeldet." };
  });

  r.post("/api/konto/loeschen", async (req, res) => {
    const u = requireUser(ctx, req);
    limit(ctx, `pw:${u.id}`, 10, HOUR);
    const b = obj(req.body);
    if (!(await verifyPassword(typeof b.password === "string" ? b.password : "", u.pw_hash))) throw new HttpError(403, "Das Passwort stimmt nicht.");
    if (u.role === "admin" && Number((ctx.db.prepare("SELECT COUNT(*) n FROM users WHERE role = 'admin'").get() as { n: number }).n) <= 1)
      throw new HttpError(409, "Der einzige Admin kann sein Konto nicht löschen.");
    kontoLoeschen(ctx, u.id);
    clearSession(ctx, req, res);
    return { ok: true, message: "Konto und alle Fahrten gelöscht." };
  });

  r.put("/api/konto/einstellungen", (req) => {
    const u = requireUser(ctx, req);
    const next = mergePrefs(parsePrefs(u.prefs), req.body);
    ctx.db.prepare("UPDATE users SET prefs = ? WHERE id = ?").run(JSON.stringify(next), u.id);
    return { prefs: next };
  });

  r.post(
    "/api/konto/uebernehmen",
    (req) => {
      const u = requireUser(ctx, req);
      if (u.stats_at !== null) throw new HttpError(409, "Die lokalen Ergebnisse wurden schon übernommen.");
      const stats = importLocalResults(obj(req.body).results);
      ctx.db.prepare("UPDATE users SET stats = ?, stats_at = ? WHERE id = ?").run(JSON.stringify(stats), ctx.now(), u.id);
      return { ok: true, stats };
    },
    { limit: 512 * 1024 },
  );

  // Abmelden aus einer Mail: Link ohne Anmeldung, mit Signatur (GET aus der Mail, POST für „List-Unsubscribe-Post“).
  const unsub = (q: URLSearchParams) => {
    const id = Number(q.get("u"));
    const kind = q.get("a") ?? "";
    const sig = q.get("s") ?? "";
    if (!Number.isInteger(id) || !(kind === "alle" || (NOTIFY_KINDS as readonly string[]).includes(kind)) || !ctx.mailer.checkUnsub(id, kind, sig)) return null;
    const u = ctx.db.prepare("SELECT prefs FROM users WHERE id = ?").get(id) as { prefs: string } | undefined;
    if (!u) return null;
    const p = parsePrefs(u.prefs);
    for (const k of NOTIFY_KINDS) if (kind === "alle" || kind === k) p.mail[k] = false;
    ctx.db.prepare("UPDATE users SET prefs = ? WHERE id = ?").run(JSON.stringify(p), id);
    return kind === "alle" ? "alle E-Mail-Benachrichtigungen" : `E-Mails „${KIND_NAMES[kind as NotifyKind]}“`;
  };
  // GET aus der Mail zeigt nur eine Bestätigungsseite (Mail-Prüfdienste öffnen Links von selbst); abgemeldet wird
  // erst per POST – über den Knopf der Seite oder als One-Click-POST des Mailprogramms (RFC 8058).
  r.get("/api/abmelden", (req, res) => {
    const id = Number(req.query.get("u"));
    const kind = req.query.get("a") ?? "";
    const ok = Number.isInteger(id) && (kind === "alle" || (NOTIFY_KINDS as readonly string[]).includes(kind)) && ctx.mailer.checkUnsub(id, kind, req.query.get("s") ?? "");
    res.status = ok ? 200 : 400;
    res.headers["Content-Type"] = "text/html; charset=utf-8";
    return unsubPage(ok ? "frage" : "ungueltig", ok ? (kind === "alle" ? "alle E-Mail-Benachrichtigungen" : `E-Mails „${KIND_NAMES[kind as NotifyKind]}“`) : null, ctx.cfg.publicUrl, req.query.toString());
  });
  r.post(
    "/api/abmelden",
    (req, res) => {
      const what = unsub(req.query);
      if (!String(req.raw.headers.accept ?? "").includes("text/html")) return { ok: !!what };
      res.status = what ? 200 : 400;
      res.headers["Content-Type"] = "text/html; charset=utf-8";
      return unsubPage(what ? "erledigt" : "ungueltig", what, ctx.cfg.publicUrl, "");
    },
    { csrfFree: true },
  );
}
