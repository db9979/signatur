// Spielstand-Abgleich (Vorlage Spielerlebnis, Abschnitt 6): generische, versionierte Schlüssel-Werte-Ablage je Konto.
// Der Server kennt die Bedeutung der Schlüssel nicht (laufende Fahrt, Feldzug, Ergebnisse, Einstellungen, künftig
// Laufbahn); er prüft nur Form, Größe und Revision. Schreiben gelingt nur mit der zuletzt gesehenen Revision
// („baseRev“), sonst kommt der Stand des Servers als Konflikt zurück und die App entscheidet (vereinigen, neuerer
// gewinnt, Rückfrage). Konto löschen entfernt alles (ON DELETE CASCADE).
import type { Ctx } from "./ctx.ts";
import { limit, requireUser } from "./auth.ts";
import { HttpError, obj, type Router } from "./http.ts";
import { tx } from "./db.ts";

const MIN = 60000;

export const SYNC_LIMITS = {
  maxKeys: 40, // Schlüssel je Konto
  maxValue: 512 * 1024, // Byte je Wert (JSON)
  maxTotal: 3 * 1024 * 1024, // Byte je Konto
  maxRequest: 1536 * 1024, // Byte je Anfrage
  maxItems: 20, // Einträge je Anfrage
};

const KEY_RE = /^[a-z][a-z0-9._-]{0,63}$/;
const DEVICE_RE = /^[A-Za-z0-9_-]{8,64}$/;

export interface SyncItem {
  key: string;
  value: unknown;
  rev: number;
  changedAt: number;
  device: string;
  deviceName: string;
  storedAt: number;
}

interface Row {
  key: string;
  value: string;
  size: number;
  rev: number;
  changed_at: number;
  device: string;
  device_name: string;
  stored_at: number;
}

const toItem = (r: Row): SyncItem => ({ key: r.key, value: JSON.parse(r.value), rev: r.rev, changedAt: r.changed_at, device: r.device, deviceName: r.device_name, storedAt: r.stored_at });

/** Gerätenamen säubern: nur sichtbare Zeichen, höchstens 40. */
function cleanName(v: unknown): string {
  if (typeof v !== "string") return "";
  return v.normalize("NFC").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
}

export interface PutInput {
  key: string;
  value: unknown;
  baseRev: number;
  changedAt: number;
}

export type PutResult = { key: string; ok: true; rev: number } | { key: string; ok: false; conflict: SyncItem | null; error?: string };

/** Einen Satz Einträge schreiben (alles in einer Transaktion; Konflikte betreffen nur den einzelnen Schlüssel). */
export function putItems(ctx: Ctx, userId: number, device: string, deviceName: string, items: PutInput[]): PutResult[] {
  return tx(ctx.db, () => {
    const out: PutResult[] = [];
    const get = ctx.db.prepare("SELECT * FROM sync_items WHERE user_id = ? AND key = ?");
    const usage = ctx.db.prepare("SELECT COUNT(*) n, COALESCE(SUM(size), 0) total FROM sync_items WHERE user_id = ?");
    for (const it of items) {
      const cur = get.get(userId, it.key) as Row | undefined;
      const curRev = cur?.rev ?? 0;
      if (it.baseRev !== curRev) {
        out.push({ key: it.key, ok: false, conflict: cur ? toItem(cur) : null });
        continue;
      }
      const json = JSON.stringify(it.value ?? null);
      const size = Buffer.byteLength(json);
      if (size > SYNC_LIMITS.maxValue) {
        out.push({ key: it.key, ok: false, conflict: null, error: "Wert zu groß." });
        continue;
      }
      const u = usage.get(userId) as { n: number; total: number };
      if (!cur && u.n >= SYNC_LIMITS.maxKeys) {
        out.push({ key: it.key, ok: false, conflict: null, error: "Zu viele Schlüssel." });
        continue;
      }
      if (u.total - (cur?.size ?? 0) + size > SYNC_LIMITS.maxTotal) {
        out.push({ key: it.key, ok: false, conflict: null, error: "Speicher des Kontos voll." });
        continue;
      }
      const rev = curRev + 1;
      ctx.db
        .prepare(
          `INSERT INTO sync_items(user_id, key, value, size, rev, changed_at, device, device_name, stored_at) VALUES(?,?,?,?,?,?,?,?,?)
           ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, size = excluded.size, rev = excluded.rev,
             changed_at = excluded.changed_at, device = excluded.device, device_name = excluded.device_name, stored_at = excluded.stored_at`,
        )
        .run(userId, it.key, json, size, rev, it.changedAt, device, deviceName, ctx.now());
      out.push({ key: it.key, ok: true, rev });
    }
    return out;
  });
}

function parsePut(body: unknown, now: number): { device: string; deviceName: string; items: PutInput[] } {
  const b = obj(body);
  if (typeof b.device !== "string" || !DEVICE_RE.test(b.device)) throw new HttpError(400, "Geräte-Kennung fehlt.");
  if (!Array.isArray(b.items) || b.items.length === 0) throw new HttpError(400, "Einträge fehlen.");
  if (b.items.length > SYNC_LIMITS.maxItems) throw new HttpError(400, `Höchstens ${SYNC_LIMITS.maxItems} Einträge je Anfrage.`);
  const seen = new Set<string>();
  const items = b.items.map((x: unknown) => {
    const o = obj(x);
    if (typeof o.key !== "string" || !KEY_RE.test(o.key)) throw new HttpError(400, "Ungültiger Schlüssel.");
    if (seen.has(o.key)) throw new HttpError(400, "Schlüssel doppelt.");
    seen.add(o.key);
    if (!("value" in o)) throw new HttpError(400, "Wert fehlt.");
    const baseRev = o.baseRev;
    if (typeof baseRev !== "number" || !Number.isInteger(baseRev) || baseRev < 0) throw new HttpError(400, "Ungültige Revision.");
    // Änderungszeit des Geräts; nie in der Zukunft (falsch gehende Uhr soll nicht „ewig neuer“ sein)
    const c = typeof o.changedAt === "number" && Number.isFinite(o.changedAt) && o.changedAt > 0 ? Math.round(o.changedAt) : now;
    return { key: o.key, value: o.value, baseRev, changedAt: Math.min(c, now) };
  });
  return { device: b.device, deviceName: cleanName(b.deviceName), items };
}

export function abgleichRoutes(r: Router, ctx: Ctx): void {
  /** Alle Einträge des Kontos (die App gleicht danach selbst ab). `?keys=a,b` schränkt ein, `?meta=1` ohne Werte. */
  r.get("/api/abgleich", (req) => {
    const u = requireUser(ctx, req);
    limit(ctx, `sync:${u.id}`, 240, 15 * MIN);
    const rows = ctx.db.prepare("SELECT * FROM sync_items WHERE user_id = ? ORDER BY key").all(u.id) as unknown as Row[];
    const want = (req.query.get("keys") ?? "").split(",").filter(Boolean);
    const list = want.length ? rows.filter((x) => want.includes(x.key)) : rows;
    const meta = req.query.get("meta") === "1";
    return {
      items: list.map((x) => (meta ? { key: x.key, rev: x.rev, changedAt: x.changed_at, device: x.device, deviceName: x.device_name, storedAt: x.stored_at, size: x.size } : toItem(x))),
      limits: SYNC_LIMITS,
      used: rows.reduce((s, x) => s + x.size, 0),
      now: ctx.now(),
    };
  });

  /** Einträge schreiben: { device, deviceName, items: [{ key, value, baseRev, changedAt }] }. */
  r.post(
    "/api/abgleich",
    (req) => {
      const u = requireUser(ctx, req);
      limit(ctx, `sync:${u.id}`, 240, 15 * MIN);
      const p = parsePut(req.body, ctx.now());
      const results = putItems(ctx, u.id, p.device, p.deviceName, p.items);
      return { results, now: ctx.now() };
    },
    { limit: SYNC_LIMITS.maxRequest },
  );

  /** Abgeglichene Daten des Kontos löschen (lokale Stände bleiben auf den Geräten). */
  r.delete("/api/abgleich", (req) => {
    const u = requireUser(ctx, req);
    const n = ctx.db.prepare("DELETE FROM sync_items WHERE user_id = ?").run(u.id).changes;
    return { ok: true, deleted: Number(n) };
  });
}
