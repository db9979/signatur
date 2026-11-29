// Hintergrundläufe: tägliche Sicherung der Datenbank im Volume (7 Tage aufbewahrt) und Wochenrückblick am
// Sonntagabend (ab 19 Uhr Berliner Zeit, einmal je Kalenderwoche).
import { mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import type { Ctx } from "./ctx.ts";
import { kvGet, kvSet } from "./db.ts";
import { AWARDS, berlinDate } from "./core.ts";
import { isoWeek, weekDays } from "./nachspielen.ts";
import { mailWochenrueckblick, type WeeklyData } from "./mail/vorlagen.ts";
import { notify } from "./notify.ts";
import { parsePrefs } from "./prefs.ts";
import { tickPartien } from "./partien/ablauf.ts";
import { spieldatenAufraeumen } from "./spieldaten.ts";
import { fehlerAufraeumen } from "./betrieb/fehler.ts";
import { ueberwachen } from "./betrieb/ueberwachung.ts";

const DAY = 86400000;

export function backupDir(ctx: Ctx): string {
  return join(ctx.cfg.dataDir, "sicherung");
}

export function listBackups(ctx: Ctx): { file: string; size: number; at: number }[] {
  try {
    return readdirSync(backupDir(ctx))
      .filter((f) => /^signatur-.*\.db$/.test(f))
      .map((f) => {
        const st = statSync(join(backupDir(ctx), f));
        return { file: f, size: st.size, at: st.mtimeMs };
      })
      .sort((a, b) => b.at - a.at);
  } catch {
    return [];
  }
}

export function backupNow(ctx: Ctx): { file: string; size: number } {
  const dir = backupDir(ctx);
  mkdirSync(dir, { recursive: true });
  const d = new Date(ctx.now());
  const stamp = `${berlinDate(d)}-${String(d.getTime()).slice(-6)}`;
  const file = join(dir, `signatur-${stamp}.db`);
  ctx.db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  kvSet(ctx.db, "last_backup", String(ctx.now()));
  // Aufbewahren: 7 Tage, aber immer die neueste und höchstens 20 Dateien
  const all = listBackups(ctx);
  all.forEach((b, i) => {
    if (i > 0 && (ctx.now() - b.at > 7 * DAY || i >= 20)) unlinkSync(join(dir, b.file));
  });
  return { file: `signatur-${stamp}.db`, size: statSync(file).size };
}

function berlinHour(d: Date): { hour: number; weekday: number } {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", hourCycle: "h23", weekday: "short" }).formatToParts(d);
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.find((x) => x.type === "weekday")?.value ?? "");
  return { hour: Number(p.find((x) => x.type === "hour")?.value ?? 0), weekday: wd };
}

/** Wochenrückblick eines Spielers; null, wenn er in dieser Woche nichts eingereicht und nichts errungen hat. */
export function weeklyData(ctx: Ctx, userId: number, now: Date): WeeklyData | null {
  const today = berlinDate(now);
  const week = isoWeek(today);
  const days = weekDays(today);
  const runs = Number((ctx.db.prepare("SELECT COUNT(*) n FROM runs WHERE user_id = ? AND week = ?").get(userId, week) as { n: number }).n);
  const dailyRows = ctx.db.prepare("SELECT daily, score, turns, success FROM runs WHERE user_id = ? AND week = ? AND daily IS NOT NULL AND first_daily = 1 AND hidden = 0 ORDER BY daily").all(userId, week) as { daily: string; score: number; turns: number; success: number }[];
  const dailies = dailyRows.map((d) => {
    const of = Number((ctx.db.prepare("SELECT COUNT(*) n FROM runs WHERE daily = ? AND first_daily = 1 AND hidden = 0").get(d.daily) as { n: number }).n);
    const better = Number((ctx.db.prepare("SELECT COUNT(*) n FROM runs WHERE daily = ? AND first_daily = 1 AND hidden = 0 AND (score > ? OR (score = ? AND turns < ?))").get(d.daily, d.score, d.score, d.turns) as { n: number }).n);
    return { date: d.daily, place: better + 1, of, score: d.score, success: !!d.success };
  });
  const since = now.getTime() - 7 * DAY;
  const awards = (ctx.db.prepare("SELECT award FROM user_awards WHERE user_id = ? AND at >= ? ORDER BY at").all(userId, since) as { award: string }[]).map((a) => {
    const x = AWARDS.find((y) => y.key === a.award);
    return { name: x?.name ?? a.award, text: x?.text ?? "" };
  });
  if (!runs && !awards.length) return null;
  const ranking = ctx.db.prepare("SELECT user_id, SUM(score) s FROM runs WHERE week = ? AND daily IS NOT NULL AND first_daily = 1 AND hidden = 0 GROUP BY user_id ORDER BY s DESC").all(week) as { user_id: number; s: number }[];
  const idx = ranking.findIndex((x) => x.user_id === userId);
  const [, m1, d1] = (days[0] as string).split("-");
  const [, m7, d7] = (days[6] as string).split("-");
  return { week: `KW ${Number(week.slice(6))} · ${d1}.${m1}.–${d7}.${m7}.`, dailies, awards, runs, weekPlace: idx >= 0 ? idx + 1 : null, weekOf: ranking.length };
}

export async function weeklyReview(ctx: Ctx, now: Date, force = false): Promise<number> {
  const week = isoWeek(berlinDate(now));
  if (!force && kvGet(ctx.db, "weekly_last") === week) return 0;
  kvSet(ctx.db, "weekly_last", week);
  const users = ctx.db.prepare("SELECT id, prefs FROM users WHERE status = 'aktiv'").all() as { id: number; prefs: string }[];
  let sent = 0;
  for (const u of users) {
    const p = parsePrefs(u.prefs);
    if (!p.mail.weekly && !p.push.weekly) continue;
    const data = weeklyData(ctx, u.id, now);
    if (!data) continue;
    const r = await notify(ctx, u.id, "weekly", {
      mail: (name, l) => mailWochenrueckblick(name, data, l, now),
      push: { title: "Wochenrückblick", body: data.weekPlace ? `Wochenwertung: Platz ${data.weekPlace} von ${data.weekOf}.` : "Deine Woche auf See.", url: "/bestenliste", tag: "woche" },
    });
    if (r.mail || r.push) sent++;
  }
  ctx.log(`Wochenrückblick ${week}: ${sent} Empfänger.`);
  return sent;
}

/** Aufbewahrung (täglich mit der Sicherung): anonyme Spieldaten 180 Tage, Fehlerberichte 90 Tage. */
export function aufraeumen(ctx: Ctx): void {
  try {
    const a = spieldatenAufraeumen(ctx);
    const b = fehlerAufraeumen(ctx);
    if (a || b) ctx.log(`Aufbewahrung: ${a} Spieldaten, ${b} Fehlerberichte gelöscht.`);
  } catch (e) {
    ctx.log(`Aufräumen fehlgeschlagen: ${(e as Error).message}`);
  }
}

/** Ein Durchlauf des Zeitplans (alle 10 Minuten). */
export async function tick(ctx: Ctx): Promise<void> {
  const now = new Date(ctx.now());
  const last = Number(kvGet(ctx.db, "last_backup") ?? 0);
  const { hour, weekday } = berlinHour(now);
  try {
    if (now.getTime() - last > DAY - 3600000 && (hour >= 3 || now.getTime() - last > 2 * DAY)) {
      const b = backupNow(ctx);
      ctx.log(`Sicherung angelegt: ${b.file}`);
      aufraeumen(ctx);
    }
  } catch (e) {
    ctx.log(`Sicherung fehlgeschlagen: ${(e as Error).message}`);
  }
  await ueberwachen(ctx).catch((e) => ctx.log(`Überwachung fehlgeschlagen: ${(e as Error).message}`));
  if (weekday === 0 && hour >= 19) await weeklyReview(ctx, now).catch((e) => ctx.log(`Wochenrückblick fehlgeschlagen: ${(e as Error).message}`));
}

/** Fristen der Partien (jede Minute): automatischer Zug, Aufgabe, Erinnerung 2 h vorher. */
export function tickFristen(ctx: Ctx): void {
  // Lebenszeichen nach der echten Uhr (nicht der Test-Uhr der Partien): die Überwachung prüft, ob der Lauf lebt
  ctx.lauf.fristenStart = Date.now();
  try {
    const r = tickPartien(ctx);
    if (r.ausgewertet || r.erinnert || r.fehler) ctx.log(`Partien: ${r.ausgewertet} Fristen abgelaufen, ${r.erinnert} Erinnerungen${r.fehler ? `, ${r.fehler} mit Fehler` : ""}.`);
    if (r.fehler) ctx.lauf.fristenFehler = { at: Date.now(), text: `${r.fehler} Partie(n) ließen sich nicht auswerten (siehe Protokoll).` };
    else ctx.lauf.fristenOk = Date.now();
  } catch (e) {
    ctx.lauf.fristenFehler = { at: Date.now(), text: String((e as Error).message ?? e).slice(0, 300) };
    ctx.log(`Fristen der Partien fehlgeschlagen: ${(e as Error).message}`);
  } finally {
    ctx.lauf.fristenStart = null;
  }
}

export function startJobs(ctx: Ctx): () => void {
  const first = setTimeout(() => void tick(ctx), 60000);
  const every = setInterval(() => void tick(ctx), 10 * 60000);
  const fristen = setInterval(() => tickFristen(ctx), 60000);
  first.unref();
  every.unref();
  fristen.unref();
  return () => {
    clearTimeout(first);
    clearInterval(every);
    clearInterval(fristen);
  };
}
