// Ereignisse während der Fahrt (REGELN 16): Ankündigung als Funkspruch, Wirkung, Fortschritt der Nebenziele, Bonus.
// Reine Bausteine für resolveTurn; die Planung steht in events-plan.ts. Spielersicht: knownEvents().
import type { Hex } from "./hex.ts";
import { bearing, dist, fmtBearing, same } from "./hex.ts";
import type { Rules } from "./rules.ts";
import { RULES } from "./rules.ts";
import { clampSig, type SigPart } from "./ship.ts";
import { emptyObjective, missionText, turnsOf } from "./mission.ts";
import { reinforcementSpawns } from "./events-plan.ts";
import { splitUnit, startAmmo, threatName } from "./units.ts";
import { WEATHER_EFFECTS } from "./env.ts";
import type { Ereignis, GameState, Message, Orders, PlayerEvent, SigKey, Sigs, TurnRecord } from "./types.ts";

/** Angekündigte Ereignisse (Spielerwissen). */
export function knownEvents(s: GameState): Ereignis[] {
  return (s.ereignisse ?? []).filter((e) => e.bekannt);
}

export interface SideGoalResult {
  id: string;
  art: "nebenziel" | "notruf";
  titel: string;
  zug: number; // Zug des Erfolgs, sonst wirksam
  ok: boolean;
  offen: boolean; // noch zu schaffen
  bonus: number;
}

const quietOrders = (s: GameState, t: TurnRecord) => t.orders.emission === "still" || (s.ship.cls === "uboot" && t.depth !== undefined && t.depth !== "aufgetaucht");

/** Stand der angekündigten Nebenziele und Notrufe – nur aus dem Fahrtprotokoll. */
export function sideGoalResults(s: GameState, R: Rules = RULES): SideGoalResult[] {
  const out: SideGoalResult[] = [];
  const over = s.status !== "laufend";
  for (const e of knownEvents(s)) {
    if (e.art !== "nebenziel" && e.art !== "notruf") continue;
    const log = s.log.filter((t) => t.turn >= e.wirksam && (e.bis === undefined || t.turn <= e.bis));
    let okTurn: number | null = null;
    let failed = false;
    if (e.art === "notruf" && e.ziel) {
      okTurn = log.find((t) => dist(t.to, e.ziel as Hex) <= R.ereignisse.notruf.near && t.orders.path.length <= 1)?.turn ?? null;
    } else if (e.nebenziel === "funkstille") {
      let run = 0;
      for (const t of log) {
        run = quietOrders(s, t) ? run + 1 : 0;
        if (run >= R.ereignisse.nebenziel.funkstille) {
          okTurn = t.turn;
          break;
        }
      }
    } else if (e.nebenziel === "sperren" && e.ziel) {
      okTurn = log.find((t) => (t.waffen ?? []).some((w) => w.art === "mine" && !w.detonation && dist(w.at, e.ziel as Hex) <= 1))?.turn ?? null;
    } else if (e.nebenziel === "aufklaeren" && e.threatId) {
      okTurn = log.find((t) => (t.sightings ?? []).includes(e.threatId as string))?.turn ?? null;
    } else if (e.nebenziel === "fischer" && e.threatId) {
      const id = e.threatId;
      failed = log.some((t) => t.contacts.some((c) => c.threatId === id && c.hit));
      okTurn = failed ? null : (log.find((t) => t.alive[id] !== false && t.threatPos[id] && dist(t.to, t.threatPos[id] as Hex) <= R.ereignisse.nebenziel.fischerDist)?.turn ?? null);
    }
    const ended = over || (e.bis !== undefined && s.turn > e.bis);
    const ok = okTurn !== null && !failed;
    out.push({ id: e.id, art: e.art, titel: e.titel, zug: okTurn ?? e.wirksam, ok, offen: !ok && !failed && !ended, bonus: e.bonus ?? 0 });
  }
  return out;
}

/** Bonuspunkte aus Nebenzielen und Notruf (nicht, wenn das Schiff gesunken ist). */
export function eventBonus(s: GameState, R: Rules = RULES): number {
  if (s.status === "versenkt") return 0;
  return sideGoalResults(s, R).reduce((a, x) => a + (x.ok ? x.bonus : 0), 0);
}

/** Notruf-Bergung in diesem Zug? (Zug endet am Ort, höchstens 1 Hex Fahrt) */
function rescueNow(s: GameState, to: Hex, moved: number, R: Rules): boolean {
  return knownEvents(s).some((e) => e.art === "notruf" && e.stand === "laeuft" && e.ziel && s.turn >= e.wirksam && s.turn <= (e.bis ?? 99) && dist(to, e.ziel) <= R.ereignisse.notruf.near && moved <= 1);
}

/** Nach dem Fahren: Bergung bei einem Notruf macht sichtbar (Sicht +2 in diesem Zug). */
export function eventsAfterMove(s: GameState, to: Hex, moved: number, parts: Record<SigKey, SigPart>, sigs: Sigs, R: Rules): void {
  if (!rescueNow(s, to, moved, R)) return;
  const d = R.ereignisse.notruf.sicht;
  const p = parts.sicht;
  p.mods.push({ label: "Bergung (Notruf)", delta: d });
  p.value = clampSig(p.value + d, R);
  sigs.sicht = p.value;
}

function say(s: GameState, e: Ereignis, level: Message["level"], text: string, extra: Partial<PlayerEvent> = {}): void {
  const art = e.art === "neuer_befehl" ? "befehl" : e.art === "nebenziel" ? "nebenziel" : "ereignis";
  s.messages.push({ turn: s.turn, level, text, event: { art, zug: s.turn, ereignis: e.art, ereignisId: e.id, ...extra } });
}

/** Ankündigungstext eines Ereignisses (für Zug 0 und während der Fahrt). */
export function announceText(s: GameState, e: Ereignis, R: Rules): string {
  switch (e.art) {
    case "nebenziel":
      return `NEBENZIEL (freiwillig, +${e.bonus ?? 0} Punkte): ${e.titel}.`;
    case "notruf":
      return `NOTRUF: Ein Handelsschiff ist in Not – markiert${e.ziel ? `, Peilung ${fmtBearing(bearing(s.ship.pos, e.ziel))}, ${dist(s.ship.pos, e.ziel)} Hex` : ""}. Bergung bis Zug ${e.bis}: Zug dort beenden (≤ 1 Hex, höchstens 1 Hex Fahrt) – Seemannschaft +${e.bonus ?? 0} Punkte, aber Licht an Deck (Sicht +${R.ereignisse.notruf.sicht}).`;
    case "ausfall":
      return e.ausfall === "radar"
        ? `TECHNISCHER AUSFALL: Das Radar fällt ab Zug ${e.wirksam} für ${R.ereignisse.ausfall.turns} Züge aus (Abstrahlung höchstens begrenzt, kein eigenes Radarbild). Reparatur ${R.ereignisse.ausfall.repairKp} KP.`
        : `TECHNISCHER AUSFALL: Maschinenschaden – ab Zug ${e.wirksam} für ${R.ereignisse.ausfall.turns} Züge höchstens Marschfahrt. Reparatur ${R.ereignisse.ausfall.repairKp} KP.`;
    case "wetter":
      return `WETTERWARNUNG: Ab Zug ${e.wirksam} ${e.titel.split(": ")[1] ?? ""} (${e.wetter ? WEATHER_EFFECTS[e.wetter] : ""}).`;
    case "verstaerkung":
      return `FUNKPEILUNG: Ein gegnerischer Verband nähert sich aus Peilung ${e.ziel ? fmtBearing(bearing(s.ship.pos, e.ziel)) : "Nord"} – Verstärkung (${threatName(splitUnit(e.einheit ?? "schnellboot"))}) ab Zug ${e.wirksam} erwartet.`;
    case "neuer_befehl":
      return `NEUER BEFEHL: ${e.spalten ? "Ausfahrt nur noch im markierten Abschnitt des Nordrands" : `Zielfeld verlegt – neue Marke${e.ziel ? `, Peilung ${fmtBearing(bearing(s.ship.pos, e.ziel))}, ${dist(s.ship.pos, e.ziel)} Hex` : ""}`}; dafür ${R.ereignisse.neuerBefehl.extraTurns} Zug mehr. ${missionText(s, R)}`;
  }
}

/** Zu Beginn (Zug 0) angekündigte Ereignisse (Nebenziel ab Zug 1) als Meldung. */
export function announceAtStart(s: GameState, R: Rules): void {
  for (const e of s.ereignisse ?? []) {
    if (e.zug !== 0) continue;
    e.bekannt = true;
    e.stand = "laeuft";
    s.messages.push({ turn: 0, level: "info", text: announceText(s, e, R), event: { art: "nebenziel", zug: 0, ereignis: e.art, ereignisId: e.id, ...(e.ziel ? { hex: e.ziel } : {}) } });
  }
}

/** Neuer Befehl wirkt: Ziel bzw. Ausfahrt verlegen, +1 Zug. Liefert false, wenn er nicht mehr passt (entfällt). */
function applyOrder(s: GameState, e: Ereignis, R: Rules): boolean {
  const o = (s.objective ??= emptyObjective(s.mission ?? "durchbruch", R));
  if (e.spalten) o.exitCols = e.spalten;
  else if (e.ziel) {
    if (o.mission === "lauschposten" && (o.phase !== "hin" || (o.target && same(s.ship.pos, o.target)))) return false;
    if (o.mission === "treffpunkt") {
      if (o.meetTurn === null || s.turn + 1 >= o.meetTurn) return false;
      o.meetTurn += R.ereignisse.neuerBefehl.extraTurns;
    }
    o.target = e.ziel;
    const mk = s.marks.find((m) => m.id === "ziel");
    if (mk) mk.pos = e.ziel;
  } else return false;
  s.turns = turnsOf(s, R) + R.ereignisse.neuerBefehl.extraTurns;
  return true;
}

function spawn(s: GameState, e: Ereignis, R: Rules): void {
  const k = e.einheit ?? "schnellboot";
  const sub = s.ship.cls === "uboot";
  const cands = reinforcementSpawns(s, R).sort((a, b) => dist(b, s.ship.pos) - dist(a, s.ship.pos));
  let at = e.ziel && dist(e.ziel, s.ship.pos) >= R.ereignisse.verstaerkung.minShipDist ? e.ziel : cands[0];
  if (!at) return;
  if (k === "zerstoerer" && s.map.cells) at = cands.find((h) => s.map.cells[h.r * s.map.cols + h.c] === "tief") ?? at;
  const { type, variant } = splitUnit(k);
  const id = `verstaerkung-${e.id.split("-")[1] ?? "1"}`;
  s.threats.push({ id, type, side: "kueste", pos: at, alive: true, ammo: startAmmo(k, sub, R), active: true, dir: at.c < s.map.cols / 2 ? 1 : -1, row: at.r, ...(variant ? { variant } : {}) });
  if (!s.sides.some((x) => x.id === "kueste")) s.sides.push({ id: "kueste", chain: 0, maxChain: 0, report: null, track: null, assigned: null });
  e.threatId = id;
  e.ziel = at;
}

/** Am Ende eines Zugs (nach dem Fahrtprotokoll): Ausfall herunterzählen, Nebenziele melden, Ereignisse ankündigen
 *  und wirksam machen. `o` sind die Befehle des eben gespielten Zugs. */
export function eventsEndOfTurn(s: GameState, o: Orders, R: Rules): void {
  const ship = s.ship;
  if (ship.ausfall) {
    const what = ship.ausfall.art === "radar" ? "Radar" : "Maschine";
    if (o.repair) {
      delete ship.ausfall;
      s.messages.push({ turn: s.turn, level: "info", text: `Reparatur abgeschlossen: ${what} wieder klar.`, event: { art: "ereignis", zug: s.turn, ereignis: "ausfall", ok: true } });
    } else if (--ship.ausfall.rest <= 0) {
      delete ship.ausfall;
      s.messages.push({ turn: s.turn, level: "info", text: `${what} wieder klar.`, event: { art: "ereignis", zug: s.turn, ereignis: "ausfall", ok: true } });
    }
  }
  if (!s.ereignisse?.length) return;
  for (const r of sideGoalResults(s, R)) {
    const e = s.ereignisse.find((x) => x.id === r.id) as Ereignis;
    if (e.stand !== "laeuft") continue;
    if (r.ok) {
      e.stand = "erfuellt";
      say(s, e, "info", `${e.art === "notruf" ? "Bergung gelungen – Seemannschaft" : "Nebenziel erfüllt"}: ${e.titel} (+${r.bonus} Punkte).`, { ok: true });
      if (e.art === "notruf") (s.messages[s.messages.length - 1] as Message).event = { art: "nebenziel", zug: s.turn, ereignis: "notruf", ereignisId: e.id, ok: true };
    } else if (!r.offen) {
      e.stand = "verfehlt";
      say(s, e, "vorsicht", `${e.art === "notruf" ? "Notruf" : "Nebenziel"} verfehlt: ${e.titel}.`, { ok: false });
      (s.messages[s.messages.length - 1] as Message).event = { art: "nebenziel", zug: s.turn, ereignis: e.art, ereignisId: e.id, ok: false };
    }
  }
  if (s.status !== "laufend") return;
  for (const e of s.ereignisse) {
    if (e.zug === s.turn && !e.bekannt && e.stand === "geplant") {
      if (e.art === "neuer_befehl" && !applyOrder(s, e, R)) {
        e.stand = "entfallen";
        continue;
      }
      if (e.art === "verstaerkung") {
        const cands = reinforcementSpawns(s, R).sort((a, b) => dist(b, s.ship.pos) - dist(a, s.ship.pos));
        if (cands[0]) e.ziel = cands[0];
        if (e.ziel) s.bearings.push({ turn: s.turn, from: ship.pos, bearing: bearing(ship.pos, e.ziel), label: "Verband" });
      }
      if (e.art === "ausfall" && e.ausfall) ship.ausfall = { art: e.ausfall, rest: R.ereignisse.ausfall.turns };
      e.bekannt = true;
      e.stand = e.art === "nebenziel" || e.art === "notruf" || e.art === "verstaerkung" || e.art === "ausfall" ? "laeuft" : "vorbei";
      const level = e.art === "verstaerkung" || e.art === "ausfall" ? "vorsicht" : "info";
      const peil = e.art === "verstaerkung" && e.ziel ? { peilung: bearing(ship.pos, e.ziel), quelle: "Funkpeilung" } : {};
      say(s, e, level, announceText(s, e, R), { ...(e.ziel && e.art !== "verstaerkung" ? { hex: e.ziel } : {}), ...peil });
    }
    if (e.art === "verstaerkung" && e.bekannt && e.wirksam === s.turn + 1 && !e.threatId) {
      spawn(s, e, R);
      e.stand = "vorbei";
    }
    if (e.art === "ausfall" && e.stand === "laeuft" && !ship.ausfall && s.turn >= e.wirksam) e.stand = "vorbei";
  }
}

/** Befehle an einen Ausfall anpassen (Hilfe für Simulation und Oberfläche): Äußerste → Marsch, frei → begrenzt. */
export function fitOrders(s: GameState, o: Orders): Orders {
  const a = s.ship.ausfall;
  if (!a) return o;
  if (a.art === "fahrt" && o.speed === "aeusserste") {
    const path = o.path.slice(0, RULES.speeds.marsch);
    return { ...o, speed: "marsch", path };
  }
  if (a.art === "radar" && o.emission === "frei") return { ...o, emission: "begrenzt" };
  return o;
}
