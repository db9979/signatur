// Bestenliste und Fahrt-Vergleich (Abschnitt 2): Einreichen (Server spielt nach und wertet), Listen „Tagesfahrt
// heute“ (nur erster Versuch), „Woche“, „ewig“ je Mission/Schiff/Stufe/Schauplatz, Freundeskreis; Fahrt ansehen.
import type { Ctx } from "./ctx.ts";
import { requireUser, limit, type User } from "./auth.ts";
import { HttpError, type Router } from "./http.ts";
import { AWARDS, RULES, awardsFor, berlinDate } from "./core.ts";
import { checkDaily, digest, isoWeek, parseSubmission, replay, summarize } from "./nachspielen.ts";
import { tx } from "./db.ts";
import { checkDailyToken, startRoutes } from "./starttoken.ts";

interface RunRow {
  id: number;
  user_id: number;
  name: string;
  created_at: number;
  rules_version: number;
  seed: string;
  daily: string | null;
  ship: string;
  difficulty: string;
  mission: string;
  theater: string;
  equipment: string;
  orders: string;
  status: string;
  success: number;
  score: number;
  turns: number;
  hits: number;
  max_chain: number;
  rank: string;
  first_daily: number;
  hidden: number;
  mode?: string;
  ereignisse?: number;
  seed_frei?: number;
}

export function friendIds(ctx: Ctx, userId: number): number[] {
  const rows = ctx.db.prepare("SELECT friend_id FROM friends WHERE user_id = ? AND status = 'angenommen'").all(userId) as { friend_id: number }[];
  return [userId, ...rows.map((r) => r.friend_id)];
}

function entry(r: RunRow, place: number, me: number) {
  return {
    place,
    runId: r.id,
    name: r.name,
    me: r.user_id === me,
    score: r.score,
    success: !!r.success,
    status: r.status,
    turns: r.turns,
    hits: r.hits,
    maxChain: r.max_chain,
    rank: r.rank,
    ship: r.ship,
    difficulty: r.difficulty,
    mission: r.mission,
    theater: r.theater,
    daily: r.daily,
    mode: r.mode ?? "normal",
    seedFrei: !!r.seed_frei, // Startwert frei gewählt (freie Fahrt), nicht vom Spiel vorgegeben
    at: r.created_at,
  };
}

const ORDER = "r.score DESC, r.turns ASC, r.created_at ASC";

/** Darf `viewer` die Befehle dieser Fahrt sehen? Fremde Tagesfahrten erst nach Tagesende (Berliner Zeit); solange sie
 *  noch eingereicht werden kann (der Folgetag), zusätzlich nur, wer seine eigene schon eingereicht hat. */
export function mayView(ctx: Ctx, viewer: Pick<User, "id" | "role">, r: Pick<RunRow, "user_id" | "hidden" | "daily">): boolean {
  if (viewer.role === "admin" || viewer.id === r.user_id) return true;
  if (r.hidden) return false;
  if (!r.daily) return true;
  const now = new Date(ctx.now());
  const today = berlinDate(now);
  if (r.daily >= today) return false;
  if (r.daily < berlinDate(new Date(now.getTime() - 86400000))) return true;
  return !!ctx.db.prepare("SELECT 1 FROM runs WHERE user_id = ? AND daily = ?").get(viewer.id, r.daily);
}

export function fahrtenRoutes(r: Router, ctx: Ctx): void {
  startRoutes(r, ctx);
  r.post(
    "/api/fahrten",
    (req) => {
      const u = requireUser(ctx, req);
      limit(ctx, `fahrt:${u.id}`, 60, 3600000);
      const sub = parseSubmission(req.body);
      const now = ctx.now();
      checkDaily(sub, new Date(now));
      const dig = digest(sub);
      const old = ctx.db.prepare("SELECT id, first_daily FROM runs WHERE user_id = ? AND digest = ?").get(u.id, dig) as { id: number; first_daily: number } | undefined;
      if (old) return { ok: true, runId: old.id, duplicate: true, counts: !!old.first_daily };
      // Fingerabdruck global: dieselbe Befehlsfolge eines anderen Kontos wird nicht noch einmal gewertet
      if (ctx.db.prepare("SELECT 1 FROM runs WHERE digest = ? AND user_id != ?").get(dig, u.id)) throw new HttpError(409, "Genau diese Fahrt (gleicher Startwert, gleiche Befehle) hat schon ein anderer Kapitän eingereicht.");
      const tok = sub.daily ? checkDailyToken(ctx, u.id, sub.startToken, sub.daily, sub.seed) : null;
      const g = replay(sub);
      const res = summarize(g);
      const date = sub.daily ?? berlinDate(new Date(now));
      const out = tx(ctx.db, () => {
        // Für die Tagesliste zählt nur eine Fahrt mit dem ersten Start-Token des Tages (und nur eine je Konto und Tag)
        const first = sub.daily && tok?.ok ? !ctx.db.prepare("SELECT 1 FROM runs WHERE user_id = ? AND daily = ? AND first_daily = 1").get(u.id, sub.daily) : false;
        const ins = ctx.db
          .prepare(
            `INSERT INTO runs(user_id, created_at, rules_version, app_version, seed, daily, week, ship, difficulty, mission, theater, equipment, orders, digest,
              status, success, score, turns, hits, max_chain, rank, first_daily, mode, ereignisse, seed_frei) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          )
          .run(u.id, now, sub.rulesVersion, sub.appVersion, sub.seed, sub.daily, isoWeek(date), sub.shipClass, sub.difficulty, sub.mission, sub.theater,
            JSON.stringify(sub.equipment), JSON.stringify(sub.orders), dig, res.status, res.success ? 1 : 0, res.score, res.turns, res.hits, res.maxChain, res.rank, first ? 1 : 0, sub.mode, sub.ereignisse ? 1 : 0, sub.daily ? 0 : 1);
        const runId = Number(ins.lastInsertRowid);
        if (first && tok?.id) ctx.db.prepare("UPDATE start_tokens SET run_id = ? WHERE id = ?").run(runId, tok.id);
        const fresh: string[] = [];
        for (const a of awardsFor(res)) {
          const c = ctx.db.prepare("INSERT OR IGNORE INTO user_awards(user_id, award, run_id, at) VALUES(?,?,?,?)").run(u.id, a.key, runId, now);
          if (Number(c.changes)) fresh.push(a.key);
        }
        return { runId, first, fresh };
      });
      let place: number | null = null;
      if (sub.daily && out.first) {
        const better = ctx.db.prepare("SELECT COUNT(*) n FROM runs r WHERE daily = ? AND first_daily = 1 AND hidden = 0 AND (score > ? OR (score = ? AND turns < ?))").get(sub.daily, res.score, res.score, res.turns) as { n: number };
        place = Number(better.n) + 1;
      }
      const ohneToken = sub.daily && !out.first ? (tok?.grund ?? "ohne") : null; // warum sie nicht für die Tagesliste zählt
      return { ok: true, runId: out.runId, counts: out.first || !sub.daily, daily: sub.daily, place, ...(ohneToken ? { tagesliste: ohneToken } : {}), result: { score: res.score, rank: res.rank, status: res.status, turns: res.turns }, newAwards: out.fresh };
    },
    { limit: 256 * 1024 },
  );

  r.get("/api/fahrten/meine", (req) => {
    const u = requireUser(ctx, req);
    const rows = ctx.db.prepare(`SELECT r.*, u.name FROM runs r JOIN users u ON u.id = r.user_id WHERE r.user_id = ? ORDER BY r.created_at DESC LIMIT 100`).all(u.id) as unknown as RunRow[];
    const awards = ctx.db.prepare("SELECT award, at FROM user_awards WHERE user_id = ? ORDER BY at").all(u.id) as { award: string; at: number }[];
    return { runs: rows.map((x) => ({ ...entry(x, 0, u.id), counts: !!x.first_daily || !x.daily, hidden: !!x.hidden })), awards: awards.map((a) => ({ key: a.award, name: AWARDS.find((x) => x.key === a.award)?.name ?? a.award, at: a.at })) };
  });

  r.get("/api/fahrten/:id", (req) => {
    const u = requireUser(ctx, req);
    const id = Number(req.params.id);
    const row = Number.isInteger(id) ? (ctx.db.prepare("SELECT r.*, u.name FROM runs r JOIN users u ON u.id = r.user_id WHERE r.id = ?").get(id) as unknown as RunRow | undefined) : undefined;
    if (!row || (row.hidden && u.role !== "admin" && u.id !== row.user_id)) throw new HttpError(404, "Fahrt nicht gefunden.");
    if (!mayView(ctx, u, row)) throw new HttpError(403, "Fremde Tagesfahrten lassen sich erst nach Tagesende ansehen – am Folgetag nur, wenn du deine eigene eingereicht hast.");
    return {
      ...entry(row, 0, u.id),
      rulesVersion: row.rules_version,
      currentRules: row.rules_version === RULES.version,
      seed: row.seed,
      equipment: JSON.parse(row.equipment) as string[],
      orders: JSON.parse(row.orders) as unknown[],
      ereignisse: !!row.ereignisse,
    };
  });

  r.get("/api/bestenliste", (req) => {
    const u = requireUser(ctx, req);
    const q = req.query;
    const art = q.get("art") ?? "heute";
    const circle = q.get("kreis") === "freunde" ? friendIds(ctx, u.id) : null;
    const inCircle = circle ? `AND r.user_id IN (${circle.map(() => "?").join(",")})` : "";
    const cArgs = circle ?? [];
    const today = berlinDate(new Date(ctx.now()));
    if (art === "heute") {
      const date = /^\d{4}-\d{2}-\d{2}$/.test(q.get("datum") ?? "") ? (q.get("datum") as string) : today;
      const rows = ctx.db
        .prepare(`SELECT r.*, u.name FROM runs r JOIN users u ON u.id = r.user_id WHERE r.daily = ? AND r.first_daily = 1 AND r.hidden = 0 AND u.status = 'aktiv' ${inCircle} ORDER BY ${ORDER} LIMIT 200`)
        .all(date, ...cArgs) as unknown as RunRow[];
      return { art, datum: date, entries: rows.map((x, i) => entry(x, i + 1, u.id)) };
    }
    if (art === "woche") {
      const week = isoWeek(today);
      const rows = ctx.db
        .prepare(
          `SELECT r.user_id, u.name, SUM(r.score) score, COUNT(*) days, SUM(r.success) wins FROM runs r JOIN users u ON u.id = r.user_id
           WHERE r.week = ? AND r.daily IS NOT NULL AND r.first_daily = 1 AND r.hidden = 0 AND u.status = 'aktiv' ${inCircle}
           GROUP BY r.user_id ORDER BY score DESC, days DESC, MIN(r.created_at) ASC LIMIT 200`,
        )
        .all(week, ...cArgs) as { user_id: number; name: string; score: number; days: number; wins: number }[];
      return { art, woche: week, entries: rows.map((x, i) => ({ place: i + 1, name: x.name, me: x.user_id === u.id, score: Number(x.score), days: Number(x.days), wins: Number(x.wins) })) };
    }
    if (art === "ewig") {
      const filters: string[] = [];
      const args: (string | number)[] = [];
      const add = (param: string, col: string, allowed: string[]) => {
        const v = q.get(param);
        if (v && allowed.includes(v)) {
          filters.push(`AND r.${col} = ?`);
          args.push(v);
        }
      };
      add("mission", "mission", Object.keys(RULES.missions));
      add("schiff", "ship", Object.keys(RULES.classes));
      add("stufe", "difficulty", ["leicht", "normal", "schwer"]);
      add("schauplatz", "theater", Object.keys(RULES.theaters));
      add("spielart", "mode", ["normal", "schnell"]);
      const rows = ctx.db
        .prepare(
          `SELECT * FROM (SELECT r.*, u.name, ROW_NUMBER() OVER (PARTITION BY r.user_id ORDER BY ${ORDER}) AS nr
             FROM runs r JOIN users u ON u.id = r.user_id
             WHERE r.hidden = 0 AND u.status = 'aktiv' AND r.rules_version = ? ${filters.join(" ")} ${inCircle})
           AS r WHERE nr = 1 ORDER BY ${ORDER} LIMIT 200`,
        )
        .all(RULES.version, ...args, ...cArgs) as unknown as RunRow[];
      return { art, entries: rows.map((x, i) => entry(x, i + 1, u.id)) };
    }
    throw new HttpError(400, "Unbekannte Liste.");
  });
}
