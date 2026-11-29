// Mehrspieler: Was jeder Spieler sehen darf. Der Jäger bekommt nur gegnerisches Wissen (eigene Einheiten, eigene
// Kontakte mit Unsicherheit, Kettenstände, vermuteter Ort – nie den wahren Ort des Schiffs), der Gejagte einen
// bereinigten Spielstand ohne wahre Lage (keine Einheiten, keine Würfe, kein Wetterplan, kein Seed).
import type { Hex } from "./hex.ts";
import { bearing } from "./hex.ts";
import type { Rules } from "./rules.ts";
import { RULES } from "./rules.ts";
import { CHAIN_NAMES, isPositional } from "./chain.ts";
import { sideLabel } from "./debrief.ts";
import { envOf } from "./env.ts";
import { enemyView } from "./enemy.ts";
import { predictedPos } from "./enemy-ai.ts";
import { turnsOf } from "./mission.ts";
import { threatName, unitKey } from "./units.ts";
import type { Difficulty, Env, GameMap, GameState, MissionKey, ShipClass, TheaterKey, TurnRecord, UnitKey } from "./types.ts";
import { PARTIE } from "./partie-regeln.ts";
import type { JaegerBefehle, PartieEnde, PartiePhase, PartieStand } from "./partie.ts";
import { bojenBis, bojenRest, istBojenfeld } from "./partie-ujagd.ts";
import type { Threat } from "./types.ts";

/** Name einer Einheit der Küste (Bojenfelder heißen so, auch wenn der Kern sie als Horchkette rechnet). */
export function einheitName(t: { id: string; type: Threat["type"]; variant?: Threat["variant"] }): string {
  return istBojenfeld(t) ? "Bojenfeld" : threatName(t);
}

export interface JaegerEinheit {
  id: string;
  art: UnitKey;
  name: string;
  seite: string;
  pos: Hex;
  felder?: Hex[];
  alive: boolean;
  active: boolean; // Aufklärer: in der Luft
  ammo: number;
  speed: number;
  schweigt: boolean; // Sensoren im letzten Zug aus
  kurs?: Hex; // Aufklärer
  abZug?: number; // Aufklärer bzw. U-Jagd-Hubschrauber: startet ab diesem Zug
  aktiv?: boolean; // 0.8.0 U-Jagd-Fregatte: sendete im letzten Zug aktiv
  bojen?: number; // 0.8.0 Seefernaufklärer (U-Jagd): verbleibende Bojenfelder
  bisZug?: number; // 0.8.0 Bojenfeld: hört bis einschließlich dieses Zugs
}

export interface JaegerSeite {
  id: string;
  name: string;
  kette: number;
  ketteName: string;
  vermutet: { pos: Hex; alter: number } | null; // vermuteter Ort (letzte Ortung, weitergeschoben)
  meldung: { pos: Hex; zug: number } | null;
  feuerErlaubt: boolean; // Kette ≥ 4
  einheiten: string[];
}

export interface JaegerKontakt {
  zug: number;
  einheit: string;
  name: string;
  art: "ortung" | "meldung" | "peilung";
  pos?: Hex; // Ortung oder Meldung (Meldung kann falsch sein)
  peilung?: number; // Peilung von der Einheit aus, mit Messfehler
  von: Hex; // Ort der Einheit
  unsicher: boolean;
}

export interface JaegerMeldung {
  zug: number;
  stufe: "info" | "vorsicht" | "gefahr";
  text: string;
}

export interface JaegerSicht {
  art: "jagd" | "ujagd";
  phase: PartiePhase;
  zug: number;
  zuege: number;
  map: GameMap;
  start: Hex;
  stufe: Difficulty;
  schauplatz: TheaterKey;
  mission: MissionKey;
  env: Env;
  zielKlasse: ShipClass | null; // Art des Gegners ist bekannt (sobald gewählt)
  einheiten: JaegerEinheit[];
  seiten: JaegerSeite[];
  kontakte: JaegerKontakt[];
  meldungen: JaegerMeldung[];
  bp: number;
  ende: PartieEnde | null;
}

/** Deterministischer Messfehler einer Peilung (kein Würfel aus dem Spiel, damit die Partie gleich bleibt). */
function peilFehler(seed: string, zug: number, id: string): number {
  let h = 2166136261;
  for (const ch of `${seed}|${zug}|${id}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const f = PARTIE.fehlerPeilung;
  return Math.round((((h >>> 0) % (2 * f + 1)) - f) / 5) * 5;
}

function kontakteAus(s: GameState, rec: TurnRecord, R: Rules): JaegerKontakt[] {
  const out: JaegerKontakt[] = [];
  for (const c of rec.contacts) {
    if (!c.hit) continue;
    const von = rec.threatPos[c.threatId] ?? s.threats.find((t) => t.id === c.threatId)?.pos ?? { c: 0, r: 0 };
    const name = c.threatId.startsWith("bojen-") ? "Bojenfeld" : threatName(c);
    if (c.reported) out.push({ zug: rec.turn, einheit: c.threatId, name, art: "meldung", pos: c.reported, von, unsicher: true });
    else if (isPositional(c, R) && c.at) out.push({ zug: rec.turn, einheit: c.threatId, name, art: "ortung", pos: c.at, von, unsicher: false });
    else if (c.at) {
      const b = (Math.round(bearing(von, c.at) / 5) * 5 + peilFehler(s.seed, rec.turn, c.threatId) + 360) % 360;
      out.push({ zug: rec.turn, einheit: c.threatId, name, art: "peilung", peilung: b, von, unsicher: true });
    }
  }
  return out;
}

function fmtHex(h: Hex): string {
  return `${h.c},${h.r}`;
}

/** Lagemeldungen des Jägers aus der Partie: eigene Kontakte, Kettenstände, eigene Schüsse, eigene Verluste. */
function meldungenAus(p: PartieStand, R: Rules): JaegerMeldung[] {
  const s = p.spiel;
  const out: JaegerMeldung[] = [];
  let prev: Record<string, number> = {};
  for (const rec of s.log) {
    const z = rec.turn;
    for (const k of kontakteAus(s, rec, R)) {
      if (k.art === "peilung") out.push({ zug: z, stufe: "info", text: `${k.name} peilt Abstrahlung in ${String(k.peilung).padStart(3, "0")}°.` });
      else if (k.art === "meldung") out.push({ zug: z, stufe: "info", text: `${k.name} meldet ein Schiff bei ${fmtHex(k.pos as Hex)} (unbestätigt).` });
      else out.push({ zug: z, stufe: "vorsicht", text: `${k.name}: Kontakt bei ${fmtHex(k.pos as Hex)}.` });
    }
    for (const [side, chain] of Object.entries(rec.chains)) {
      const before = prev[side] ?? 0;
      if (chain !== before) out.push({ zug: z, stufe: chain >= 4 ? "gefahr" : "info", text: `Kette ${sideLabel(side)}: ${CHAIN_NAMES[before]} → ${CHAIN_NAMES[chain] ?? chain}.` });
    }
    prev = rec.chains;
    const zug = p.zuege.find((x) => x.zug === z);
    for (const id of zug?.jaeger?.feuer ?? []) if (!rec.attacks.some((a) => s.threats.find((t) => t.id === a.by)?.side === id)) out.push({ zug: z, stufe: "info", text: `Feuerbefehl ${sideLabel(id)}: kein Schuss – die Feuerlösung stand nicht mehr.` });
    for (const a of rec.attacks) {
      if (a.by === "spieler") {
        const t = s.threats.find((x) => x.id === a.target);
        if (t && a.hits) out.push({ zug: z, stufe: "gefahr", text: `${threatName(t)} unter Beschuss – ${rec.alive[t.id] === false ? "verloren" : "beschädigt"}.` });
        continue;
      }
      const t = s.threats.find((x) => x.id === a.by);
      if (!t || a.kind === "mine") continue;
      if (a.kind === "torpedo" && p.art === "ujagd") {
        const res = a.detail?.fehlziel ? "falscher Ort, vorbei" : a.hits ? "Treffer beobachtet" : "kein Treffer beobachtet";
        out.push({ zug: z, stufe: "gefahr", text: `${threatName(t)} greift an: Torpedo – ${res}.` });
        continue;
      }
      const what = a.kind === "torpedo" ? "Torpedo" : `${a.count} Flugkörper`;
      const res = a.detail?.fehlziel ? "kein Ziel gefunden" : a.hits ? `Treffer beobachtet (${a.hits})` : "kein Treffer beobachtet";
      out.push({ zug: z, stufe: "gefahr", text: `${threatName(t)} feuert: ${what} – ${res}.` });
    }
    if (zug?.jaeger?.schein) out.push({ zug: z, stufe: "info", text: "Scheinmeldung abgesetzt." });
    for (const id of zug?.jaeger?.aktiv ?? []) out.push({ zug: z, stufe: "info", text: `${threatName(s.threats.find((t) => t.id === id) ?? { type: "schnellboot", variant: "ujagdfregatte" })} sendet aktiv – das U-Boot hört sie.` });
    for (const [id, h] of Object.entries(zug?.jaeger?.bojen ?? {})) out.push({ zug: z, stufe: "info", text: `Bojenfeld bei ${fmtHex(h)} abgeworfen (${id.startsWith("aufklaerer") ? "Seefernaufklärer" : id}).` });
    if (zug?.autoJaeger) out.push({ zug: z, stufe: "vorsicht", text: "Frist verstrichen – die Küste hat nach Dienstvorschrift (KI) gehandelt." });
  }
  return out;
}

/** Sicht des Jägers: nur gegnerisches Wissen (VORLAGE-MEHRSPIELER 3.2, REGELN 15.4). */
export function jaegerSicht(p: PartieStand, R: Rules = RULES): JaegerSicht {
  const s = p.spiel;
  const v = enemyView(s, R);
  const last = p.zuege[p.zuege.length - 1]?.jaeger;
  const lastRec = s.log[s.log.length - 1];
  const einheiten: JaegerEinheit[] = s.threats.filter((t) => !istBojenfeld(t) || t.active).map((t) => {
    const u = v.units.find((x) => x.id === t.id);
    const k = unitKey(t);
    const boje = istBojenfeld(t);
    return {
      id: t.id,
      art: k,
      name: einheitName(t),
      seite: t.side,
      pos: t.pos,
      ...(t.hexes ? { felder: t.hexes } : {}),
      alive: t.alive,
      active: t.active,
      ammo: t.ammo,
      speed: u?.speed ?? 0,
      schweigt: !!last?.schweigen.includes(t.id),
      ...(k === "aufklaerer" && p.kurse[t.id] ? { kurs: p.kurse[t.id] } : {}),
      ...(k === "aufklaerer" ? { abZug: R.aircraft.fromTurn } : {}),
      ...(k === "ujagdheli" ? { abZug: R.units.ujagdheli.fromTurn } : {}),
      ...(k === "ujagdfregatte" ? { aktiv: !!lastRec?.enemy?.activeSonar.includes(t.id) } : {}),
      ...(k === "aufklaerer" && p.art === "ujagd" ? { bojen: bojenRest(s, t.id) } : {}),
      ...(boje ? { bisZug: bojenBis(t) } : {}),
    };
  });
  const seiten: JaegerSeite[] = v.sides.map((x) => ({
    id: x.id,
    name: sideLabel(x.id),
    kette: x.chain,
    ketteName: CHAIN_NAMES[x.chain] ?? String(x.chain),
    vermutet: x.chain > 0 || x.fixes.length ? (() => {
      const g = predictedPos(x, v.turn, v.map);
      return g ? { pos: g.pos, alter: g.age } : null;
    })() : null,
    meldung: x.report ? { pos: x.report.pos, zug: x.report.turn } : null,
    feuerErlaubt: x.chain >= PARTIE.feuerAbKette,
    einheiten: s.threats.filter((t) => t.side === x.id).map((t) => t.id),
  }));
  return {
    art: p.art,
    phase: p.phase,
    zug: s.turn,
    zuege: turnsOf(s, R),
    map: s.map,
    start: s.map.start,
    stufe: s.difficulty,
    schauplatz: s.theater ?? "sund",
    mission: s.mission ?? "durchbruch",
    env: envOf(s),
    zielKlasse: p.schiff?.cls ?? null,
    einheiten,
    seiten,
    kontakte: s.log.flatMap((rec) => kontakteAus(s, rec, R)),
    meldungen: meldungenAus(p, R),
    bp: PARTIE.bp,
    ende: p.ende,
  };
}

/** Sicht des Gejagten: Spielstand ohne wahre Lage. Die Fahrtansicht arbeitet ohnehin nur mit Spielerwissen (Marken,
 *  Peilungen, Meldungen); hier wird zusätzlich alles entfernt, was sich aus den Entwicklertools lesen ließe. */
export function gejagtSicht(p: PartieStand, oeffentlicherSeed: string): GameState {
  return bereinigt(p.spiel, oeffentlicherSeed);
}

/** Spielstand ohne wahre Lage (für jeden Spieler, der ein Schiff fährt: Gejagter, Partner in „Gemeinsam“).
 *  Positivliste: nur ausdrücklich genannte Felder gehen hinaus. Ein neues Feld im Spielstand bleibt so verborgen, bis
 *  es hier bewusst aufgenommen wird (z. B. „ersatz“: wann abgeschossene Aufklärer ersetzt werden). */
export function bereinigt(s: GameState, oeffentlicherSeed: string): GameState {
  const out: GameState = {
    version: s.version,
    seed: oeffentlicherSeed,
    difficulty: s.difficulty,
    rng: 0,
    turn: s.turn,
    map: s.map,
    night: s.night,
    weather: s.weather,
    envPlan: s.envPlan.filter((e) => e.from <= s.turn),
    forecast: s.forecast,
    ship: s.ship,
    threats: s.threats.filter((t) => t.variant === "satellit"), // Überflugplan steht im Lagebrief
    sides: [],
    status: s.status,
    messages: s.messages,
    marks: s.marks,
    bearings: s.bearings,
    brief: s.brief,
    briefErrors: [],
    equipped: s.equipped,
    log: [],
  };
  const opt = <K extends keyof GameState>(k: K, v: GameState[K] | undefined) => {
    if (v !== undefined) out[k] = v;
  };
  opt("mission", s.mission);
  opt("theater", s.theater);
  opt("turns", s.turns);
  opt("objective", s.objective ? { ...s.objective, gap: null } : undefined);
  opt("escort", s.escort);
  opt("layer", s.layer);
  opt("daily", s.daily);
  opt("cover", s.cover);
  opt("mode", s.mode);
  opt("feldzug", s.feldzug);
  opt("intro", s.intro);
  opt("eigeneMinen", s.eigeneMinen); // eigene Minen: Spielerwissen
  out.log = bereinigtesLog(s);
  return out;
}

function bereinigtesLog(s: GameState): GameState["log"] {
  return s.log.map((t) => ({
      turn: t.turn,
      from: t.from,
      to: t.to,
      orders: t.orders,
      sigs: t.sigs,
      contacts: [],
      chains: {},
      events: [],
      attacks: t.attacks.map((a) => (a.by === "spieler" ? a : { ...a, by: "gegner" })),
      env: t.env,
      mines: t.mines.filter((m) => m.hit),
      views: {},
      threatPos: {},
      alive: {},
      ...(t.sightings ? { sightings: t.sightings } : {}),
      ...(t.depth ? { depth: t.depth } : {}),
      ...(t.battery !== undefined ? { battery: t.battery } : {}),
      ...(t.escort !== undefined ? { escort: t.escort } : {}),
    }));
}

/** Befehle des Jägers für die Anzeige der Nachbesprechung (was er je Zug befohlen hat). */
export function jaegerBefehleText(b: JaegerBefehle | null, p: PartieStand): string[] {
  if (!b) return ["KI (Frist verstrichen)"];
  const name = (id: string) => {
    const t = p.spiel.threats.find((x) => x.id === id);
    return t ? threatName(t) : id;
  };
  const out: string[] = [];
  for (const [id, h] of Object.entries(b.bewegen)) out.push(`${name(id)} nach ${fmtHex(h)}`);
  for (const [id, h] of Object.entries(b.kurs)) out.push(`${name(id)}: Kurs ${fmtHex(h)}`);
  for (const id of b.schweigen) out.push(`${name(id)} schweigt`);
  for (const id of b.feuer) out.push(`Feuerbefehl ${sideLabel(id)}`);
  if (b.schein) out.push("Scheinmeldung");
  for (const id of b.aktiv ?? []) out.push(`${name(id)}: aktives Sonar`);
  for (const [id, h] of Object.entries(b.bojen ?? {})) out.push(`${name(id)}: Bojenfeld ${fmtHex(h)}`);
  return out.length ? out : ["keine Befehle"];
}
