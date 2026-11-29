// Start-Token der Tagesfahrt: Wer angemeldet die Tagesfahrt beginnt, holt beim Server ein signiertes Token. Für die
// Tagesliste zählt nur eine Fahrt mit dem ersten Token des Kontos an diesem Tag. Ohne Konto oder offline bleibt die
// Tagesfahrt spielbar und einreichbar, zählt dann aber nur für die Bestwerte, nicht für die Tagesliste.
import type { Ctx } from "./ctx.ts";
import type { User } from "./auth.ts";
import { limit, requireUser } from "./auth.ts";
import { HttpError, obj, type Router } from "./http.ts";
import { RULES, berlinDate, dailyConfig } from "./core.ts";
import { hmac, safeEqual } from "./security.ts";

interface TokenRow {
  id: number;
  user_id: number;
  day: string;
  seed: string;
  first: number;
  run_id: number | null;
}

const sig = (ctx: Ctx, r: Pick<TokenRow, "id" | "user_id" | "day" | "seed">) => hmac(ctx.signKey, `start|${r.id}|${r.user_id}|tages|${r.day}|${r.seed}`).slice(0, 32);

/** Token für die heutige Tagesfahrt ausgeben. `first`: das erste dieses Kontos heute (nur das zählt). */
export function issueDailyToken(ctx: Ctx, u: User): { token: string; day: string; first: boolean } {
  const day = berlinDate(new Date(ctx.now()));
  const seed = dailyConfig(day, RULES).seed;
  const earlier = ctx.db.prepare("SELECT 1 FROM start_tokens WHERE user_id = ? AND kind = 'tages' AND day = ?").get(u.id, day);
  const counted = ctx.db.prepare("SELECT 1 FROM runs WHERE user_id = ? AND daily = ? AND first_daily = 1").get(u.id, day);
  const first = !earlier && !counted;
  const ins = ctx.db.prepare("INSERT INTO start_tokens(user_id, kind, day, seed, issued_at, first) VALUES(?, 'tages', ?, ?, ?, ?)").run(u.id, day, seed, ctx.now(), first ? 1 : 0);
  const id = Number(ins.lastInsertRowid);
  // Alte Token aufräumen (nur die letzten Tage werden gebraucht)
  ctx.db.prepare("DELETE FROM start_tokens WHERE issued_at < ?").run(ctx.now() - 7 * 86400000);
  return { token: `${id}.${sig(ctx, { id, user_id: u.id, day, seed })}`, day, first };
}

/** Token prüfen: gehört es diesem Konto, dieser Tagesfahrt, ist es das erste des Tages und noch unbenutzt? */
export function checkDailyToken(ctx: Ctx, userId: number, token: unknown, day: string, seed: string): { ok: boolean; id: number | null; grund: string } {
  if (typeof token !== "string" || !token) return { ok: false, id: null, grund: "ohne" };
  const m = /^(\d{1,12})\.([A-Za-z0-9_-]{32})$/.exec(token);
  if (!m) return { ok: false, id: null, grund: "ungueltig" };
  const row = ctx.db.prepare("SELECT id, user_id, day, seed, first, run_id FROM start_tokens WHERE id = ? AND kind = 'tages'").get(Number(m[1])) as TokenRow | undefined;
  if (!row || row.user_id !== userId || !safeEqual(sig(ctx, row), m[2] as string)) return { ok: false, id: null, grund: "ungueltig" };
  if (row.day !== day || row.seed !== seed) return { ok: false, id: null, grund: "ungueltig" };
  if (!row.first) return { ok: false, id: row.id, grund: "wiederholt" };
  if (row.run_id !== null) return { ok: false, id: row.id, grund: "benutzt" };
  return { ok: true, id: row.id, grund: "" };
}

export function startRoutes(r: Router, ctx: Ctx): void {
  r.post("/api/fahrten/start", (req) => {
    const u = requireUser(ctx, req);
    limit(ctx, `start:${u.id}`, 30, 3600000);
    if (obj(req.body).art !== "tages") throw new HttpError(400, "Unbekannte Fahrtart.");
    return issueDailyToken(ctx, u);
  });
}
