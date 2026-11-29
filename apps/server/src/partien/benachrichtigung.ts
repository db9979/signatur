// Benachrichtigungen der Partien über notify.ts (nach den Einstellungen des Spielers, Mail und Push getrennt):
// „Du bist dran“, Erinnerung 2 h vor Fristende, Einladung, Partie beendet. Lagetext immer nur aus eigener Sicht.
import type { Ctx } from "../ctx.ts";
import type { GameState, GemeinsamRolle, GemeinsamStand, PartieArt, PartieStand, Rolle } from "../core.ts";
import { RULES, istGemeinsam, jaegerSicht } from "../core.ts";
import { notify } from "../notify.ts";
import { mailDran, mailEinladung, mailEnde, mailErinnerung, type TurnInfo } from "../mail/vorlagen.ts";
import type { MatchRow, PlayerRow } from "./daten.ts";
import { ART_NAME, ROLLEN_NAME, ergebnis, type Stand } from "./arten.ts";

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

/** Lage eines Schiffs aus eigener Sicht (Rumpf, Warnungen des letzten Zugs). */
function schiffLage(s: GameState, zug: number): string {
  const last = s.messages.filter((m) => m.turn === zug - 1 && m.level !== "info").map((m) => m.text);
  const head = zug === 1 ? "Leinen los – der erste Befehl wird erwartet." : `Lage nach Zug ${zug - 1}: Rumpf ${s.ship.hull} von ${s.ship.hullMax}.`;
  return [head, ...(last.length ? [last.slice(0, 2).join(" ")] : ["Keine Warnungen aus dem letzten Zug."])].join(" ");
}

function gemeinsamLage(g: GemeinsamStand, rolle: GemeinsamRolle): string {
  if (g.phase === "ausruestung") return g.schiffe[rolle] ? "Dein Partner wählt noch Schiff und Ausrüstung." : "Der Lagebrief liegt vor. Wähle Schiff und Ausrüstung – dein Partner tut dasselbe.";
  const other = g.fahrten[rolle === "geleitschutz" ? "partner" : "geleitschutz"];
  const partner = other.status === "laufend" ? `Dein Partner: Rumpf ${other.ship.hull} von ${other.ship.hullMax}.` : other.status === "durchbruch" ? "Dein Partner ist am Ziel." : "Dein Partner ist nicht mehr in Fahrt.";
  return `${schiffLage(g.fahrten[rolle], g.zug)} ${partner}`;
}

/** Kurzer Lagetext aus eigener Sicht – nie Gegnerwissen. */
export function lageText(p0: Stand, rolle: Rolle): string {
  if (istGemeinsam(p0)) return gemeinsamLage(p0, rolle as GemeinsamRolle);
  const p = p0 as PartieStand;
  const s = p.spiel;
  if (p.phase === "aufstellung") return rolle === "jaeger" ? "Die Küste wartet auf deine Aufstellung: Mittel wählen, Punkte verteilen, Plätze bestimmen." : "Der Jäger stellt seine Mittel auf.";
  if (p.phase === "ausruestung") return rolle === "gejagter" ? "Der Lagebrief liegt vor. Wähle Schiff und Ausrüstung – die Aufstellung der Küste kennst du nicht." : "Der Gegner wählt Schiff und Ausrüstung.";
  if (rolle === "gejagter") return schiffLage(s, s.turn);
  const js = jaegerSicht(p, RULES);
  const k = js.kontakte.filter((x) => x.zug === s.turn - 1).length;
  const kette = js.seiten.map((x) => `${x.name}: ${x.ketteName}`).join(", ");
  return `Lage der Küste nach Zug ${s.turn - 1}: ${k ? `${k} ${k === 1 ? "Kontakt" : "Kontakte"}` : "keine Kontakte"}. Kette ${kette || "–"}.`;
}

function eigenesSchiff(p: Stand, rolle: Rolle): string {
  if (istGemeinsam(p)) {
    const sch = p.schiffe[rolle as GemeinsamRolle];
    return sch ? RULES.classes[sch.cls].name : "Schiff";
  }
  return rolle === "jaeger" ? "Küste" : p.schiff ? RULES.classes[p.schiff.cls].name : "Schiff";
}

function turnInfo(m: MatchRow, p: Stand, me: PlayerRow, other: PlayerRow | undefined): TurnInfo {
  const step = p.phase === "laufend" ? (istGemeinsam(p) ? p.zug : p.spiel.turn) : 0;
  const s = istGemeinsam(p) ? p.fahrten.geleitschutz : p.spiel;
  const mit = istGemeinsam(p);
  return {
    matchId: m.id,
    turn: step,
    ship: eigenesSchiff(p, me.role),
    theater: s.map.name ?? RULES.theaters[s.theater ?? "sund"].place,
    lage: lageText(p, me.role),
    due: fristText(m.turn_due),
    opponent: other ? `Kapitän ${other.name}` : mit ? "deinem Partner" : "deinen Gegner",
    ...(mit ? { mit } : {}),
  };
}

export function sendDran(ctx: Ctx, m: MatchRow, p: Stand, me: PlayerRow, other: PlayerRow | undefined): void {
  const t = turnInfo(m, p, me, other);
  const what = p.phase === "aufstellung" ? "Aufstellung" : p.phase === "ausruestung" ? "Schiffswahl" : `Zug ${t.turn}`;
  later(
    notify(ctx, me.user_id, "turn", {
      mail: (name, l) => mailDran(name, t, l),
      push: { title: "Du bist dran", body: `${what} ${t.mit ? "mit" : "gegen"} ${t.opponent} · Frist ${t.due}`, url: `/partie/${m.id}`, tag: `partie-${m.id}` },
    }),
  );
}

export function sendErinnerung(ctx: Ctx, m: MatchRow, p: Stand, me: PlayerRow, other: PlayerRow | undefined): void {
  const t = turnInfo(m, p, me, other);
  later(
    notify(ctx, me.user_id, "reminder", {
      mail: (name, l) => mailErinnerung(name, t, l),
      push: { title: "Frist läuft ab", body: `Noch 2 Stunden für deinen Befehl ${t.mit ? "mit" : "gegen"} ${t.opponent}.`, url: `/partie/${m.id}`, tag: `partie-${m.id}` },
    }),
  );
}

export function sendEinladung(ctx: Ctx, userId: number, from: string, code: string, revanche: boolean, art: PartieArt = "jagd"): void {
  const gemeinsam = art === "gemeinsam";
  const mode = revanche ? `Revanche – ${ART_NAME[art]} mit getauschten Rollen` : ART_NAME[art];
  later(
    notify(ctx, userId, "invite", {
      mail: (name, l) => mailEinladung(name, { from, mode, code, days: 7, gemeinsam }, l),
      push: { title: revanche ? "Revanche!" : gemeinsam ? "Einladung" : "Herausforderung", body: gemeinsam ? `${from} sucht einen Partner: ${mode}.` : `${from} fordert dich heraus: ${mode}.`, url: `/einladung/${code}`, tag: `einladung-${code}` },
    }),
  );
}

export function ergebnisText(p: Stand, rolle: Rolle): { result: string; summary: string } {
  const er = ergebnis(p);
  if (!er.gewertet) return { result: "Ohne Wertung", summary: er.grund === "regeln" ? "Die Partie wurde wegen einer Regeländerung ohne Wertung beendet." : "Die Partie wurde abgebrochen und nicht gewertet." };
  const pts = er.je[rolle]?.score ?? 0;
  if (istGemeinsam(p)) {
    const e = p.ende;
    const won = er.je[rolle]?.result === "sieg";
    const text = e?.grund === "aufgabe" ? (e.aufgegeben === rolle ? "Du hast die Partie aufgegeben." : "Dein Partner hat aufgegeben.") : e?.erfuellt === "ganz" ? "Beide Schiffe haben das Ziel erreicht." : e?.erfuellt === "halb" ? "Nur ein Schiff hat das Ziel erreicht – halbe Wertung." : "Der Auftrag ist gescheitert.";
    return { result: won ? "Gemeinsamer Erfolg" : "Auftrag gescheitert", summary: `${text} Gemeinsame Wertung: ${pts} Punkte.` };
  }
  const e = (p as PartieStand).ende;
  if (!e) return { result: "Ohne Wertung", summary: "" };
  const won = e.sieger === rolle;
  const why: Record<string, string> = {
    ziel: "Das Schiff hat sein Ziel erreicht.",
    versenkt: "Das Schiff wurde versenkt.",
    zeit: "Die Zeit ist abgelaufen – der Durchbruch ist gescheitert.",
    aufgabe: e.aufgegeben === rolle ? "Du hast die Partie aufgegeben (drei verpasste Züge oder freiwillig)." : "Dein Gegner hat aufgegeben.",
  };
  return { result: won ? `Sieg als ${ROLLEN_NAME[rolle]}` : `Niederlage als ${ROLLEN_NAME[rolle]}`, summary: `${why[e.grund] ?? ""} Deine Wertung: ${pts} Punkte.` };
}

export function sendEnde(ctx: Ctx, m: MatchRow, p: Stand, me: PlayerRow, other: PlayerRow | undefined): void {
  const r = ergebnisText(p, me.role);
  const mit = istGemeinsam(p);
  const opponent = other ? `Kapitän ${other.name}` : mit ? "deinem Partner" : "deinen Gegner";
  later(
    notify(ctx, me.user_id, "end", {
      mail: (name, l) => mailEnde(name, { matchId: m.id, result: r.result, opponent, summary: r.summary, ...(mit ? { mit } : {}) }, l),
      push: { title: "Partie beendet", body: `${r.result} ${mit ? "mit" : "gegen"} ${opponent}.`, url: `/partie/${m.id}`, tag: `partie-${m.id}` },
    }),
  );
}
