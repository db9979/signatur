// Überwachung im Server (0.8.1): Mailversand, Lauf der Partie-Fristen, Datenbankgröße, Alter der Sicherung und
// Meldungen des Wächters auf dem Pi (scripts/waechter.sh schreibt nach <data>/waechter.log, auch wenn der Server aus
// war). Ergebnis im Admin-Bereich „Betrieb“; neue Probleme per Mail an ADMIN_EMAIL (gedrosselt).
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Ctx } from "../ctx.ts";
import { kvGet, kvSet } from "../db.ts";
import { adminMelden } from "./meldung.ts";

const MIN = 60000;
const HOUR = 60 * MIN;
export const SICHERUNG_MAX_H = 36;

export interface Befund {
  key: "mail" | "fristen" | "datenbank" | "sicherung" | "waechter";
  stufe: "ok" | "warnung" | "fehler";
  titel: string;
  text: string;
}

const size = (f: string) => {
  try {
    return statSync(f).size;
  } catch {
    return 0;
  }
};

export function dbGroesse(ctx: Ctx): number {
  const f = join(ctx.cfg.dataDir, "signatur.db");
  return size(f) + size(`${f}-wal`);
}

/** Neue Zeilen im Protokoll des Wächters seit dem letzten Lesen (und alle für die Anzeige, die letzten 10). */
export function waechterLog(ctx: Ctx): { neu: string[]; letzte: string[]; ende: number } {
  const f = join(ctx.cfg.dataDir, "waechter.log");
  let text = "";
  try {
    text = readFileSync(f, "utf8");
  } catch {
    return { neu: [], letzte: [], ende: 0 };
  }
  const gelesen = Number(kvGet(ctx.db, "waechter_gelesen") ?? 0);
  const start = gelesen > text.length ? 0 : gelesen; // Datei neu angelegt
  const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);
  return { neu: lines(text.slice(start)).slice(-20), letzte: lines(text).slice(-10), ende: text.length };
}

export function pruefen(ctx: Ctx): Befund[] {
  const now = ctx.now();
  const out: Befund[] = [];
  // Mailversand
  const block = ctx.mailer.blocked();
  if (block) out.push({ key: "mail", stufe: "warnung", titel: "Mailversand", text: block });
  else {
    const f = ctx.db.prepare("SELECT COUNT(*) n, MAX(error) e FROM mail_log WHERE ok = 0 AND at >= ? AND kind != 'betrieb'").get(now - HOUR) as { n: number; e: string | null };
    const n = Number(f.n);
    out.push(n ? { key: "mail", stufe: "fehler", titel: "Mailversand", text: `${n} fehlgeschlagene Mail${n === 1 ? "" : "s"} in der letzten Stunde: ${String(f.e ?? "").slice(0, 200)}` } : { key: "mail", stufe: "ok", titel: "Mailversand", text: "Keine Fehler in der letzten Stunde." });
  }
  // Fristen der Partien (läuft jede Minute; Lebenszeichen nach der echten Uhr)
  const l = ctx.lauf;
  const real = Date.now();
  if (!ctx.cfg.jobs) out.push({ key: "fristen", stufe: "ok", titel: "Fristen der Partien", text: "Hintergrundläufe abgeschaltet (JOBS=0)." });
  else if (l.fristenStart && real - l.fristenStart > 5 * MIN) out.push({ key: "fristen", stufe: "fehler", titel: "Fristen der Partien", text: `Der Lauf hängt seit ${Math.round((real - l.fristenStart) / MIN)} Minuten.` });
  else if (l.fristenFehler && (!l.fristenOk || l.fristenFehler.at > l.fristenOk)) out.push({ key: "fristen", stufe: "fehler", titel: "Fristen der Partien", text: l.fristenFehler.text });
  else if (real - (l.fristenOk ?? ctx.startedAt) > 10 * MIN) out.push({ key: "fristen", stufe: "fehler", titel: "Fristen der Partien", text: "Seit über 10 Minuten kein erfolgreicher Lauf." });
  else out.push({ key: "fristen", stufe: "ok", titel: "Fristen der Partien", text: l.fristenOk ? "Letzter Lauf ohne Fehler." : "Erster Lauf steht noch aus." });
  // Datenbankgröße
  const mb = dbGroesse(ctx) / 1048576;
  out.push(mb > ctx.cfg.dbWarnMb ? { key: "datenbank", stufe: "warnung", titel: "Datenbank", text: `${mb.toFixed(0)} MB – über der Warnschwelle von ${ctx.cfg.dbWarnMb} MB (DB_WARN_MB).` } : { key: "datenbank", stufe: "ok", titel: "Datenbank", text: `${mb.toFixed(1)} MB.` });
  // Sicherung
  const last = Number(kvGet(ctx.db, "last_backup") ?? 0);
  const alter = last ? (now - last) / HOUR : null;
  if (alter === null) out.push({ key: "sicherung", stufe: real - ctx.startedAt > 2 * HOUR && ctx.cfg.jobs ? "fehler" : "warnung", titel: "Sicherung", text: "Noch keine Sicherung angelegt." });
  else if (alter > SICHERUNG_MAX_H) out.push({ key: "sicherung", stufe: "fehler", titel: "Sicherung", text: `Letzte Sicherung vor ${Math.round(alter)} Stunden (Grenze ${SICHERUNG_MAX_H} h).` });
  else out.push({ key: "sicherung", stufe: "ok", titel: "Sicherung", text: `Letzte Sicherung vor ${Math.max(0, Math.round(alter))} Stunden.` });
  // Wächter auf dem Pi
  const w = waechterLog(ctx);
  out.push(w.neu.length ? { key: "waechter", stufe: "warnung", titel: "Wächter", text: w.neu.slice(-3).join(" · ") } : { key: "waechter", stufe: "ok", titel: "Wächter", text: w.letzte.length ? `Letzter Eintrag: ${w.letzte[w.letzte.length - 1]}` : "Keine Einträge." });
  return out;
}

/** Ein Lauf der Überwachung (alle 10 Minuten und kurz nach dem Start): neue Probleme melden, Zustand merken.
 *  Jedes Problem wird beim Auftreten gemeldet und, solange es besteht, höchstens alle 12 Stunden erneut. */
export async function ueberwachen(ctx: Ctx): Promise<Befund[]> {
  const befunde = pruefen(ctx);
  const now = ctx.now();
  let alt: Record<string, number> = {};
  try {
    alt = JSON.parse(kvGet(ctx.db, "ueberwachung") ?? "{}") as Record<string, number>;
  } catch {
    alt = {};
  }
  const neu: Record<string, number> = {};
  const melden: Befund[] = [];
  for (const b of befunde) {
    if (b.stufe === "ok") continue;
    const seit = alt[b.key];
    neu[b.key] = seit && now - seit < 12 * HOUR ? seit : now;
    if (!seit || now - seit >= 12 * HOUR) melden.push(b);
  }
  kvSet(ctx.db, "ueberwachung", JSON.stringify(neu));
  const w = waechterLog(ctx);
  if (melden.length) {
    const gesendet = await adminMelden(ctx, "ueberwachung", melden.length === 1 ? `Betrieb: ${melden[0]?.titel}` : `Betrieb: ${melden.length} Probleme`, [...melden.map((b) => `${b.titel}: ${b.text}`), ...(w.neu.length > 3 ? ["Wächter (alle neuen Einträge):", ...w.neu] : [])], 30 * MIN);
    if (!gesendet) for (const b of melden) delete neu[b.key]; // gedrosselt: beim nächsten Lauf erneut versuchen
    kvSet(ctx.db, "ueberwachung", JSON.stringify(neu));
  }
  if (w.neu.length && melden.some((b) => b.key === "waechter")) kvSet(ctx.db, "waechter_gelesen", String(w.ende));
  return befunde;
}

/** Admin: Wächter-Einträge als gelesen markieren. */
export function waechterGelesen(ctx: Ctx): void {
  kvSet(ctx.db, "waechter_gelesen", String(waechterLog(ctx).ende));
}
