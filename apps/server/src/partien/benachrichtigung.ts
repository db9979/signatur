// Benachrichtigungen der Partien über notify.ts (nach den Einstellungen des Spielers, Mail und Push getrennt):
// „Du bist dran“, Erinnerung 2 h vor Fristende, Einladung, Partie beendet. Lagetext immer nur aus eigener Sicht.
import type { Ctx } from "../ctx.ts";
import type { PartieStand, Rolle } from "../core.ts";
import { RULES, jaegerSicht, partieWertung } from "../core.ts";
import { notify } from "../notify.ts";
import { mailDran, mailEinladung, mailEnde, mailErinnerung, type TurnInfo } from "../mail/vorlagen.ts";
import type { MatchRow, PlayerRow } from "./daten.ts";

const inflight = new Set<Promise<unknown>>();

/** Im Hintergrund benachrichtigen (die Antwort an den Spieler wartet nicht auf SMTP). */
function later(p: Promise<unknown>): void {
  const q = p.catch(() => undefined).finally(() => inflight.delete(q));
  inflight.add(q);
}

/** Für Tests und das Beenden: warten, bis alle Benachrichtigungen raus sind. */
export async function partienIdle(): Promise<void> {
  while (inflight.size) await Promise.allSettled([...inflight]);
}

export function fristText(due: number | null): string {
  if (!due) return "–";
  return new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(due));
}

const ROLLEN: Record<Rolle, string> = { jaeger: "Jäger", gejagter: "Gejagter" };

/** Kurzer Lagetext aus eigener Sicht – nie Gegnerwissen. */
export function lageText(p: PartieStand, rolle: Rolle): string {
  const s = p.spiel;
  if (p.phase === "aufstellung") return rolle === "jaeger" ? "Die Küste wartet auf deine Aufstellung: Mittel wählen, Punkte verteilen, Plätze bestimmen." : "Der Jäger stellt seine Mittel auf.";
  if (p.phase === "ausruestung") return rolle === "gejagter" ? "Der Lagebrief liegt vor. Wähle Schiff und Ausrüstung – die Aufstellung der Küste kennst du nicht." : "Der Gegner wählt Schiff und Ausrüstung.";
  if (rolle === "gejagter") {
    const last = s.messages.filter((m) => m.turn === s.turn - 1 && m.level !== "info").map((m) => m.text);
    const head = s.turn === 1 ? "Leinen los – der erste Befehl wird erwartet." : `Lage nach Zug ${s.turn - 1}: Rumpf ${s.ship.hull} von ${s.ship.hullMax}.`;
    return [head, ...(last.length ? [last.slice(0, 2).join(" ")] : ["Keine Warnungen aus dem letzten Zug."])].join(" ");
  }
  const js = jaegerSicht(p, RULES);
  const k = js.kontakte.filter((x) => x.zug === s.turn - 1).length;
  const kette = js.seiten.map((x) => `${x.name}: ${x.ketteName}`).join(", ");
  return `Lage der Küste nach Zug ${s.turn - 1}: ${k ? `${k} ${k === 1 ? "Kontakt" : "Kontakte"}` : "keine Kontakte"}. Kette ${kette || "–"}.`;
}

function turnInfo(m: MatchRow, p: PartieStand, me: PlayerRow, other: PlayerRow | undefined): TurnInfo {
  const step = p.phase === "laufend" ? p.spiel.turn : 0;
  return {
    matchId: m.id,
    turn: step,
    ship: me.role === "jaeger" ? "Küste" : p.schiff ? RULES.classes[p.schiff.cls].name : "Schiff",
    theater: p.spiel.map.name ?? RULES.theaters[p.spiel.theater ?? "sund"].place,
    lage: lageText(p, me.role),
    due: fristText(m.turn_due),
    opponent: other ? `Kapitän ${other.name}` : "deinen Gegner",
  };
}

export function sendDran(ctx: Ctx, m: MatchRow, p: PartieStand, me: PlayerRow, other: PlayerRow | undefined): void {
  const t = turnInfo(m, p, me, other);
  const what = p.phase === "aufstellung" ? "Aufstellung" : p.phase === "ausruestung" ? "Schiffswahl" : `Zug ${t.turn}`;
  later(
    notify(ctx, me.user_id, "turn", {
      mail: (name, l) => mailDran(name, t, l),
      push: { title: "Du bist dran", body: `${what} gegen ${t.opponent} · Frist ${t.due}`, url: `/partie/${m.id}`, tag: `partie-${m.id}` },
    }),
  );
}

export function sendErinnerung(ctx: Ctx, m: MatchRow, p: PartieStand, me: PlayerRow, other: PlayerRow | undefined): void {
  const t = turnInfo(m, p, me, other);
  later(
    notify(ctx, me.user_id, "reminder", {
      mail: (name, l) => mailErinnerung(name, t, l),
      push: { title: "Frist läuft ab", body: `Noch 2 Stunden für deinen Befehl gegen ${t.opponent}.`, url: `/partie/${m.id}`, tag: `partie-${m.id}` },
    }),
  );
}

export function sendEinladung(ctx: Ctx, userId: number, from: string, code: string, revanche: boolean): void {
  const mode = revanche ? "Revanche – Jäger gegen Gejagten mit getauschten Rollen" : "Jäger gegen Gejagten";
  later(
    notify(ctx, userId, "invite", {
      mail: (name, l) => mailEinladung(name, { from, mode, code, days: 7 }, l),
      push: { title: revanche ? "Revanche!" : "Herausforderung", body: `${from} fordert dich heraus: ${mode}.`, url: `/einladung/${code}`, tag: `einladung-${code}` },
    }),
  );
}

export function ergebnisText(p: PartieStand, rolle: Rolle): { result: string; summary: string } {
  const e = p.ende;
  if (!e || e.sieger === null) return { result: "Ohne Wertung", summary: e?.grund === "regeln" ? "Die Partie wurde wegen einer Regeländerung ohne Wertung beendet." : "Die Partie wurde abgebrochen und nicht gewertet." };
  const won = e.sieger === rolle;
  const w = partieWertung(p, RULES);
  const pts = rolle === "jaeger" ? w.jaeger.summe : w.gejagter.summe;
  const why: Record<string, string> = {
    ziel: "Das Schiff hat sein Ziel erreicht.",
    versenkt: "Das Schiff wurde versenkt.",
    zeit: "Die Zeit ist abgelaufen – der Durchbruch ist gescheitert.",
    aufgabe: e.aufgegeben === rolle ? "Du hast die Partie aufgegeben (drei verpasste Züge oder freiwillig)." : "Dein Gegner hat aufgegeben.",
  };
  return { result: won ? `Sieg als ${ROLLEN[rolle]}` : `Niederlage als ${ROLLEN[rolle]}`, summary: `${why[e.grund] ?? ""} Deine Wertung: ${pts} Punkte.` };
}

export function sendEnde(ctx: Ctx, m: MatchRow, p: PartieStand, me: PlayerRow, other: PlayerRow | undefined): void {
  const r = ergebnisText(p, me.role);
  const opponent = other ? `Kapitän ${other.name}` : "deinen Gegner";
  later(
    notify(ctx, me.user_id, "end", {
      mail: (name, l) => mailEnde(name, { matchId: m.id, result: r.result, opponent, summary: r.summary }, l),
      push: { title: "Partie beendet", body: `${r.result} gegen ${opponent}.`, url: `/partie/${m.id}`, tag: `partie-${m.id}` },
    }),
  );
}
