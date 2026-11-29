// Fehlerberichte der App (0.8.1): unbehandelte Fehler im Browser kommen ohne Personenbezug an – Version, Bildschirm,
// gekürzter Fehlertext, Stack ohne Adressen und Abfragen, Gerätetyp grob. Kein Konto, keine IP, keine Seeds. Gleiche
// Fehler werden zu einem Fehlertyp zusammengefasst (Anzahl, zuerst/zuletzt). Neuer Fehlertyp → Mail an den Betreiber
// (höchstens eine je Stunde). Aufbewahrung 90 Tage.
import type { Ctx } from "../ctx.ts";
import { limit, requireAdmin } from "../auth.ts";
import { HttpError, int, obj, type Router } from "../http.ts";
import { kvGet, kvSet } from "../db.ts";
import { berlinDate } from "../core.ts";
import { sha256 } from "../security.ts";
import { adminMelden } from "./meldung.ts";

const DAY = 86400000;
export const FEHLER_TAGE = 90;
export const FEHLER_BUDGET = 2000; // Berichte je Tag insgesamt
const QUELLEN = ["fehler", "versprechen", "react"] as const;
const GERAETE = ["handy", "tablet", "pc"] as const;

export interface Bericht {
  quelle: (typeof QUELLEN)[number];
  message: string;
  stack: string;
  version: string;
  screen: string;
  geraet: string;
}

/** Text ohne Personenbezug: Adressen nur als Pfad ohne Abfrage, Mailadressen und lange Kennungen ersetzt. */
export function bereinigeText(s: string, max: number): string {
  return s
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ")
    .replace(/\b(?:https?|blob|chrome-extension|moz-extension|safari-web-extension):\/\/[^/\s)]*/gi, "")
    .replace(/[?#][^\s):]*/g, "")
    .replace(/[^\s@()<>]+@[^\s@()<>]+\.[a-z]{2,}/gi, "[Anschrift]")
    .replace(/\b(?=[A-Za-z0-9_-]{16,}\b)(?=[A-Za-z_-]*\d)[A-Za-z0-9_-]+\b/g, "[Kennung]")
    .slice(0, max);
}

export function cleanBericht(x: unknown): Bericht | null {
  if (!x || typeof x !== "object" || Array.isArray(x)) return null;
  const b = x as Record<string, unknown>;
  const quelle = QUELLEN.find((q) => q === b.quelle);
  if (!quelle || typeof b.message !== "string" || !b.message.trim()) return null;
  const version = typeof b.version === "string" && /^[0-9A-Za-z.+-]{1,20}$/.test(b.version) ? b.version : "?";
  const screen = typeof b.screen === "string" && /^[a-z-]{1,30}$/.test(b.screen) ? b.screen : "";
  const geraet = GERAETE.find((g) => g === b.geraet) ?? "";
  const stack = typeof b.stack === "string" ? bereinigeText(b.stack, 4000).split("\n").slice(0, 15).join("\n") : "";
  return { quelle, message: bereinigeText(b.message.trim(), 300), stack, version, screen, geraet };
}

/** Fehlertyp: Quelle, Fehlertext (Zahlen vereinheitlicht) und die ersten Stack-Zeilen ohne Zeilennummern und Hash. */
export function signatur(b: Bericht): string {
  const frames = b.stack
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((l) => l.replace(/:\d+(:\d+)?/g, "").replace(/-[A-Za-z0-9_]{6,}\.js/g, ".js"));
  return sha256([b.quelle, b.message.replace(/\d+/g, "0"), ...frames].join("|")).slice(0, 32);
}

function budget(ctx: Ctx): boolean {
  const today = berlinDate(new Date(ctx.now()));
  const [day, n] = (kvGet(ctx.db, "fehler_budget") ?? "").split("|");
  const used = day === today ? Number(n) || 0 : 0;
  if (used >= FEHLER_BUDGET) return false;
  kvSet(ctx.db, "fehler_budget", `${today}|${used + 1}`);
  return true;
}

/** Bericht speichern; liefert, ob es ein neuer (oder nach „erledigt“ wieder aufgetretener) Fehlertyp ist. */
export function speichern(ctx: Ctx, b: Bericht): { id: number; neu: boolean } {
  const sig = signatur(b);
  const now = ctx.now();
  const old = ctx.db.prepare("SELECT id, erledigt_at FROM fehler WHERE sig = ?").get(sig) as { id: number; erledigt_at: number | null } | undefined;
  if (old) {
    ctx.db.prepare("UPDATE fehler SET count = count + 1, last_at = ?, version = ?, screen = ?, geraet = ?, erledigt_at = NULL WHERE id = ?").run(now, b.version, b.screen, b.geraet, old.id);
    return { id: old.id, neu: old.erledigt_at !== null };
  }
  const r = ctx.db.prepare("INSERT INTO fehler(sig, message, stack, quelle, version, screen, geraet, first_at, last_at) VALUES(?,?,?,?,?,?,?,?,?)").run(sig, b.message, b.stack, b.quelle, b.version, b.screen, b.geraet, now, now);
  return { id: Number(r.lastInsertRowid), neu: true };
}

export function fehlerAufraeumen(ctx: Ctx): number {
  return Number(ctx.db.prepare("DELETE FROM fehler WHERE last_at < ?").run(ctx.now() - FEHLER_TAGE * DAY).changes);
}

export function offeneFehler(ctx: Ctx): number {
  return Number((ctx.db.prepare("SELECT COUNT(*) n FROM fehler WHERE erledigt_at IS NULL").get() as { n: number }).n);
}

export function fehlerRoutes(r: Router, ctx: Ctx): void {
  /** Annahme ohne Konto. Antwort ohne Inhalt; je Absender gedrosselt, insgesamt mit Tagesbudget. */
  r.post(
    "/api/fehler",
    (req) => {
      limit(ctx, `fehler:${req.ip}`, 20, 10 * 60000);
      const b = cleanBericht(req.body);
      if (!b) throw new HttpError(400, "Ungültiger Fehlerbericht.");
      if (!budget(ctx)) return { ok: true, angenommen: false };
      const s = speichern(ctx, b);
      if (s.neu)
        void adminMelden(ctx, "fehler", "Neuer Fehler in der App", [`${b.message}`, `Version ${b.version}${b.screen ? ` · Bildschirm ${b.screen}` : ""}${b.geraet ? ` · ${b.geraet}` : ""}`, "Weitere neue Fehlertypen der nächsten Stunde stehen nur im Admin-Bereich unter „Fehler“."], 3600000);
      return { ok: true, angenommen: true };
    },
    { limit: 16 * 1024 },
  );

  r.get("/api/admin/fehler", (req) => {
    requireAdmin(ctx, req);
    const alle = req.query.get("alle") === "1";
    const rows = ctx.db.prepare(`SELECT id, message, stack, quelle, version, screen, geraet, count, first_at, last_at, erledigt_at FROM fehler ${alle ? "" : "WHERE erledigt_at IS NULL"} ORDER BY erledigt_at IS NOT NULL, last_at DESC LIMIT 300`).all();
    return { fehler: rows, offen: offeneFehler(ctx), aufbewahrung: FEHLER_TAGE };
  });

  r.post("/api/admin/fehler/:id/erledigt", (req) => {
    requireAdmin(ctx, req);
    const id = int(req.params.id, 1, 1e12, "Fehler");
    const on = obj(req.body).erledigt !== false;
    const c = ctx.db.prepare("UPDATE fehler SET erledigt_at = ? WHERE id = ?").run(on ? ctx.now() : null, id);
    if (!Number(c.changes)) throw new HttpError(404, "Fehler nicht gefunden.");
    return { ok: true, offen: offeneFehler(ctx) };
  });
}
