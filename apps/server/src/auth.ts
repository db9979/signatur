// Sitzungen und Rechte: Sitzungs-Cookie (HttpOnly, SameSite=Lax, Secure hinter HTTPS), in der Datenbank nur als Hash.
// Rechte werden bei jedem Aufruf frisch aus der Datenbank gelesen (gesperrt oder herabgestuft wirkt sofort).
import type { Ctx } from "./ctx.ts";
import { HttpError, type Req, type Res } from "./http.ts";
import { randomToken, sha256 } from "./security.ts";

/** Hinter HTTPS heißt das Sitzungs-Cookie „__Host-sg_sitzung“ (nur Secure, Path=/, ohne Domain); ohne HTTPS
 *  (Entwicklung, Tests) weiter „sg_sitzung“. Alte Cookies stellt app.ts beim nächsten Aufruf um. */
export const COOKIE = "__Host-sg_sitzung";
export const LEGACY_COOKIE = "sg_sitzung";
export const SESSION_DAYS = 30; // gleitend: verlängert sich bei Nutzung …
export const SESSION_MAX_DAYS = 60; // … aber nie über diese Gesamtdauer ab der Anmeldung

export function cookieName(ctx: Ctx): string {
  return ctx.cfg.cookieSecure ? COOKIE : LEGACY_COOKIE;
}
const DAY = 86400000;

export interface User {
  id: number;
  email: string;
  name: string;
  role: "spieler" | "admin";
  status: "unbestaetigt" | "aktiv" | "gesperrt";
  pw_hash: string;
  prefs: string;
  stats: string | null;
  stats_at: number | null;
  created_at: number;
  last_login: number | null;
}

export function createSession(ctx: Ctx, res: Res, userId: number): void {
  const token = randomToken(32);
  const now = ctx.now();
  ctx.db.prepare("INSERT INTO sessions(id, user_id, created_at, expires_at, last_seen) VALUES(?,?,?,?,?)").run(sha256(token), userId, now, now + SESSION_DAYS * DAY, now);
  ctx.db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now);
  res.cookie(cookieName(ctx), token, { maxAge: SESSION_DAYS * 86400, secure: ctx.cfg.cookieSecure });
}

export function clearSession(ctx: Ctx, req: Req, res: Res): void {
  const t = req.cookies[cookieName(ctx)];
  if (t) ctx.db.prepare("DELETE FROM sessions WHERE id = ?").run(sha256(t));
  res.cookie(cookieName(ctx), "", { maxAge: 0, secure: ctx.cfg.cookieSecure });
}

export function currentUser(ctx: Ctx, req: Req): User | null {
  const t = req.cookies[cookieName(ctx)];
  if (!t || t.length > 100) return null;
  const id = sha256(t);
  const now = ctx.now();
  const row = ctx.db
    .prepare(
      `SELECT u.*, s.last_seen AS s_seen, s.created_at AS s_created FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id = ? AND s.expires_at > ? AND s.created_at > ? AND u.status = 'aktiv'`,
    )
    .get(id, now, now - SESSION_MAX_DAYS * DAY) as (User & { s_seen: number; s_created: number }) | undefined;
  if (!row) return null;
  if (now - row.s_seen > DAY / 4) ctx.db.prepare("UPDATE sessions SET last_seen = ?, expires_at = ? WHERE id = ?").run(now, Math.min(now + SESSION_DAYS * DAY, row.s_created + SESSION_MAX_DAYS * DAY), id);
  const { s_seen: _s, s_created: _c, ...u } = row;
  void _s;
  void _c;
  return u;
}

export function requireUser(ctx: Ctx, req: Req): User {
  const u = currentUser(ctx, req);
  if (!u) throw new HttpError(401, "Bitte anmelden.");
  return u;
}

export function requireAdmin(ctx: Ctx, req: Req): User {
  const u = requireUser(ctx, req);
  if (u.role !== "admin") throw new HttpError(403, "Nur für Admins.");
  return u;
}

/** Ratenbegrenzung: wirft 429 mit Wartezeit. */
export function limit(ctx: Ctx, key: string, max: number, windowMs: number): void {
  const wait = ctx.limiter.take(key, max, windowMs);
  if (wait > 0) throw new HttpError(429, `Zu viele Versuche. Bitte in ${Math.ceil(wait / 60)} Minuten erneut versuchen.`, { retryAfter: wait });
}

// Eingaben
export function normEmail(v: unknown): string {
  if (typeof v !== "string") throw new HttpError(400, "E-Mail-Anschrift fehlt.");
  const e = v.trim().toLowerCase();
  if (e.length > 254 || !/^[^\s@<>"',;]{1,64}@[^\s@<>"',;]{1,190}\.[a-z]{2,}$/i.test(e)) throw new HttpError(400, "Bitte eine gültige E-Mail-Anschrift angeben.");
  return e;
}

const SCHRIFTEN = ["Latin", "Greek", "Cyrillic", "Armenian", "Hebrew", "Arabic", "Devanagari", "Thai", "Georgian", "Hangul", "Hiragana", "Katakana", "Han"] as const;
const SCHRIFT_RE = SCHRIFTEN.map((s) => [s, new RegExp(`\\p{Script=${s}}`, "u")] as const);

/** Schriften der Buchstaben eines Namens (Japanisch: Kana und Han gelten zusammen als eine Schrift). */
export function schriftenIn(n: string): Set<string> {
  const out = new Set<string>();
  for (const ch of n) {
    if (!/\p{L}/u.test(ch)) continue;
    const hit = SCHRIFT_RE.find(([, re]) => re.test(ch));
    const s = hit ? hit[0] : "andere";
    out.add(s === "Hiragana" || s === "Katakana" || s === "Han" ? "Japanisch/Chinesisch" : s);
  }
  return out;
}

/** Vorbehaltene Namen (nur bei der Registrierung): niemand soll sich als Admin oder als das Spiel ausgeben. */
const RESERVIERT = ["admin", "administrator", "signatur", "system", "moderator", "mod", "support", "server", "root", "betreiber", "hafenmeister", "spielleitung", "kapitaen", "niemand", "anonym"];

export function nameReserviert(n: string): boolean {
  const k = n
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/[^a-z0-9]/g, "")
    .replace(/0/g, "o")
    .replace(/1/g, "i");
  return RESERVIERT.some((r) => k === r || (k.startsWith(r) && /^(admin|signatur|system|moderator|support)$/.test(r)));
}

export function normName(v: unknown): string {
  if (typeof v !== "string") throw new HttpError(400, "Kapitänsname fehlt.");
  const n = v.normalize("NFC").replace(/\s+/g, " ").trim();
  if (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]{1,18}[\p{L}\p{N}]$/u.test(n)) throw new HttpError(400, "Kapitänsname: 3–20 Zeichen, Buchstaben, Ziffern, Leerzeichen, Punkt, Binde- oder Unterstrich.");
  if (schriftenIn(n).size > 1) throw new HttpError(400, "Kapitänsname: bitte nur eine Schrift verwenden (nicht lateinische und z. B. kyrillische Buchstaben gemischt).");
  return n;
}

export function checkPassword(v: unknown, email?: string): string {
  if (typeof v !== "string") throw new HttpError(400, "Passwort fehlt.");
  if (v.length < 10) throw new HttpError(400, "Das Passwort braucht mindestens 10 Zeichen.");
  if (v.length > 200) throw new HttpError(400, "Das Passwort ist zu lang (höchstens 200 Zeichen).");
  if (email && v.trim().toLowerCase() === email) throw new HttpError(400, "Das Passwort darf nicht die E-Mail-Anschrift sein.");
  return v;
}

export function publicUser(u: User) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, createdAt: u.created_at, statsImported: u.stats_at !== null };
}
