// Spielablauf: neue Fahrt anlegen und einen Zug auflösen. Reine Funktionen: Eingabe-Zustand bleibt unverändert,
// heraus kommt ein neuer Zustand. Reihenfolge je Zug: Brand löschen → fahren → Haken/Zuweisen brechen →
// Gegner bewegt sich → Entdeckungswürfe → Kette → Waffen und Abwehr → Lagemeldungen.
import type { Hex } from "./hex.ts";
import { bearing, dist, fmtBearing, key, neighbors, same } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance, makeRng } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { RULES } from "./rules.ts";
import { generateMap, isWater, terrain } from "./map.ts";
import { allowedSpeeds, kpCost, newShip, signatures } from "./ship.ts";
import { briefing, makeSides, moveThreats, placeThreats, threatList, THREAT_NAMES } from "./threats.ts";
import { evalSignature, rollSensor } from "./detection.ts";
import type { ChainResult } from "./chain.ts";
import { advanceChain, afterLaunch, courseChange, playerBreaks } from "./chain.ts";
import { applyDamage, defendSalvo, torpedoAttack, warningTime } from "./defense.ts";
import { gatherIntel } from "./view.ts";
import type { AttackRecord, ContactRecord, Difficulty, GameState, Message, Orders, ShipClass, Threat } from "./types.ts";

export interface NewGameOptions {
  seed: string;
  difficulty: Difficulty;
  shipClass: ShipClass;
}

export function newGame(opts: NewGameOptions, R: Rules = RULES): GameState {
  const rng = makeRng(`${opts.seed}`);
  const map = generateMap(rng, R);
  const night = chance(rng, R.night.chance);
  const threats = placeThreats(rng, map, threatList(rng, opts.difficulty, R), R);
  const brief = briefing(rng, map, threats, night, R);
  return {
    version: R.version,
    seed: opts.seed,
    difficulty: opts.difficulty,
    rng: rng.state,
    turn: 1,
    map,
    night,
    ship: newShip(opts.shipClass, map.start, R),
    threats,
    sides: makeSides(threats),
    status: "laufend",
    log: [],
    messages: [{ turn: 0, level: "info", text: "Leinen los. Lagebrief beachten: Marken zeigen nur vermutete Orte." }],
    marks: brief.marks,
    bearings: [],
    brief: brief.text,
  };
}

export function threshold(s: GameState, R: Rules = RULES): number {
  return R.threshold[s.difficulty];
}

/** Höchstzahl Hex für einen Weg: Äußerste Fahrt nur im Tiefwasser (sonst höchstens Marschfahrt). */
export function pathLimit(s: GameState, path: Hex[], speed: Orders["speed"], R: Rules = RULES): number {
  const steps = R.speeds[speed];
  if (!R.shallowLimit || steps <= R.speeds.marsch) return steps;
  return path.every((h) => terrain(s.map, h) === "tief") ? steps : R.speeds.marsch;
}

/** Alle erreichbaren Felder mit je einem kürzesten gültigen Weg (ohne Startfeld). */
export function movePaths(s: GameState, speed: Orders["speed"], R: Rules = RULES): Map<string, Hex[]> {
  const out = new Map<string, Hex[]>();
  const max = R.speeds[speed];
  const walk = (path: Hex[]) => {
    const at = path.length ? (path[path.length - 1] as Hex) : s.ship.pos;
    if (path.length) {
      const k = key(at);
      const old = out.get(k);
      if (path.length <= pathLimit(s, path, speed, R) && (!old || old.length > path.length)) out.set(k, path);
    }
    if (path.length >= max) return;
    for (const n of neighbors(at)) {
      if (!isWater(s.map, n) || same(n, s.ship.pos) || path.some((p) => same(p, n))) continue;
      walk([...path, n]);
    }
  };
  walk([]);
  return out;
}

/** Erreichbare Felder für eine Fahrstufe (ohne Startfeld). */
export function reachable(s: GameState, speed: Orders["speed"], R: Rules = RULES): Hex[] {
  return [...movePaths(s, speed, R).values()].map((p) => p[p.length - 1] as Hex);
}

/** Kürzester gültiger Weg zu einem erreichbaren Feld (ohne Startfeld). */
export function planPath(s: GameState, goal: Hex, speed: Orders["speed"], R: Rules = RULES): Hex[] | null {
  return movePaths(s, speed, R).get(key(goal)) ?? null;
}

export function validateOrders(s: GameState, o: Orders, R: Rules = RULES): string | null {
  if (s.status !== "laufend") return "Die Fahrt ist beendet.";
  if (!allowedSpeeds(s.ship, R).includes(o.speed)) return "Schwer beschädigt: nur Schleichfahrt möglich.";
  if (o.path.length > R.speeds[o.speed]) return "Weg zu lang für diese Fahrstufe.";
  if (o.path.length > pathLimit(s, o.path, o.speed, R)) return "Äußerste Fahrt nur im Tiefwasser.";
  let prev = s.ship.pos;
  for (const h of o.path) {
    if (!isWater(s.map, h)) return "Der Weg führt über Land.";
    if (!neighbors(prev).some((n) => same(n, h))) return "Der Weg ist nicht zusammenhängend.";
    prev = h;
  }
  if (kpCost(o, R) > R.classes[s.ship.cls].kp) return "Nicht genug Kommandopunkte.";
  if (o.fightFire && !s.ship.fire) return "Kein Feuer an Bord.";
  if (o.degauss) return "Entmagnetisierung braucht die Ausrüstung (kommt in Stufe 2).";
  return null;
}

function contactEvent(c: ContactRecord): string {
  return `${THREAT_NAMES[c.type]}: ${c.causes.join(", ")} → braucht ${c.need}, gewürfelt ${c.roll}${c.hit ? " – KONTAKT" : ""}`;
}

export function resolveTurn(input: GameState, orders: Orders, R: Rules = RULES): GameState {
  const err = validateOrders(input, orders, R);
  if (err) throw new Error(err);
  const s: GameState = structuredClone(input);
  const o: Orders = structuredClone(orders);
  const rng: Rng = { state: s.rng };
  const ship = s.ship;
  const turn = s.turn;
  const events: string[] = [];
  const messages: Message[] = [];
  const from = ship.pos;
  const sigs = signatures(ship, o, s.night, R);
  if (o.fightFire) {
    ship.fire = false;
    events.push("Brand gelöscht.");
    messages.push({ turn, level: "info", text: "Brand gelöscht." });
  }

  // Fahren; am ersten Feld der Reihe 0 ist der Durchbruch geschafft.
  let path = o.path;
  const exitAt = path.findIndex((h) => h.r === 0);
  if (exitAt >= 0) path = path.slice(0, exitAt + 1);
  const to = path.length ? (path[path.length - 1] as Hex) : from;
  const hadHeading = ship.track.length > 1;
  const change = courseChange(ship.heading, from, to, hadHeading);
  if (!same(from, to)) ship.heading = bearing(from, to);
  ship.pos = to;
  ship.track.push(...path);
  const record = { turn, from, to, orders: o, sigs, contacts: [] as ContactRecord[], chains: {} as Record<string, number>, events, attacks: [] as AttackRecord[] };

  if (to.r === 0) {
    s.status = "durchbruch";
    events.push("Ausgang erreicht – Durchbruch geschafft.");
    messages.push({ turn, level: "info", text: "Durchbruch! Der Sund liegt hinter dir." });
    for (const side of s.sides) record.chains[side.id] = side.chain;
    s.log.push(record);
    s.messages.push(...messages);
    s.rng = rng.state;
    return s;
  }

  // Eingriffe des Spielers gegen bestehende Ketten
  for (const side of s.sides) {
    for (const e of playerBreaks(side, path.length, change, o.emission === "still", R)) {
      events.push(e);
      if (side.id === "kueste") messages.push({ turn, level: "info", text: e });
    }
  }

  moveThreats(rng, s.threats, s.sides, turn, s.map, R);

  // Entdeckungswürfe
  const hexes = path.length ? path : [from];
  const contacts: ContactRecord[] = [];
  for (const t of s.threats) {
    const c = rollSensor(rng, s.map, ship, o, s.night, ship.heading, hexes, t, turn, threshold(s, R), R);
    if (c) {
      contacts.push(c);
      events.push(contactEvent(c));
    }
  }
  record.contacts = contacts;

  // Kette und Waffen
  const results: Record<string, ChainResult> = {};
  for (const side of s.sides) {
    const res = advanceChain(side, contacts, s.threats, ship.pos, turn, R);
    results[side.id] = res;
    events.push(...res.events.map((e) => `${side.id === "kueste" ? "Küste" : "U-Boot"}: ${e}`));
    if (res.launch) {
      const att = fire(rng, s, res.launch, o, R);
      record.attacks.push(att);
      messages.push({ turn, level: "gefahr", text: att.lines[0] as string });
      for (const l of att.lines.slice(1)) messages.push({ turn, level: att.hits ? "gefahr" : "info", text: l });
      afterLaunch(side, R);
    }
  }
  for (const side of s.sides) record.chains[side.id] = side.chain;

  if (ship.hull <= 0) {
    s.status = "versenkt";
    events.push("Schiff gesunken.");
    messages.push({ turn, level: "gefahr", text: "Das Schiff sinkt. Fahrt beendet." });
  }
  const intel = gatherIntel(rng, { ...s, log: [...s.log, record] }, contacts, results, R);
  s.bearings = [...s.bearings.filter((b) => b.turn >= turn - 2), ...intel.bearings];
  s.marks = [...s.marks.filter((m) => m.source === "lagebrief"), ...intel.marks];
  messages.push(...intel.messages);
  if (!messages.length) messages.push({ turn, level: "info", text: "Ruhige Lage. Keine Meldungen." });
  s.log.push(record);
  s.messages.push(...messages);
  if (s.status === "laufend" && turn >= R.turns) {
    s.status = "zeit";
    s.messages.push({ turn, level: "gefahr", text: "Zeit abgelaufen – der Durchbruch ist gescheitert." });
  }
  if (s.status === "laufend") s.turn = turn + 1;
  s.rng = rng.state;
  return s;
}

/** Abschuss eines Schützen auf das Schiff samt Abwehr. Verändert Schiff und Munition. */
function fire(rng: Rng, s: GameState, shooter: Threat, o: Orders, R: Rules): AttackRecord {
  const ship = s.ship;
  shooter.ammo--;
  const b = fmtBearing(bearing(ship.pos, shooter.pos));
  if (shooter.type === "uboot") {
    const res = torpedoAttack(rng, o.speed === "aeusserste", R);
    applyDamage(ship, R.damage.torpedo, res.hit ? 1 : 0);
    return { turn: s.turn, by: shooter.id, kind: "torpedo", count: 1, hits: res.hit ? 1 : 0, lines: [`TORPEDO! Peilung ${b}.`, res.line] };
  }
  const count = R.battery.salvo;
  const d = dist(ship.pos, shooter.pos);
  const radar = evalSignature(ship, o, s.night, ship.heading, ship.pos, { ...shooter, type: "kuestenradar" }, R);
  const sigs = signatures(ship, o, s.night, R);
  const res = defendSalvo(rng, ship, count, warningTime(o.emission, d, R), radar ? radar.value : sigs.radar, sigs.ir, R);
  applyDamage(ship, R.damage.missile, res.hits);
  return { turn: s.turn, by: shooter.id, kind: "flugkoerper", count, hits: res.hits, lines: [`ANFLUG! ${count} Flugkörper, Peilung ${b}.`, ...res.lines] };
}

