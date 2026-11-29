// Stufe 3: neue Fahrt für jeden Schauplatz, jede Mission und jedes Schiff, mit Gültigkeitsprüfung. Gleicher Seed und
// gleiche Wahl = gleiche Fahrt. Ungültige Lagen werden mit neuem Unterseed neu erzeugt (deterministisch).
import type { Hex } from "./hex.ts";
import { dist, key, same } from "./hex.ts";
import { makeRng } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { bfs, exitDistances, isWater, pathTo, terrain } from "./map.ts";
import { newShip } from "./ship.ts";
import { makeSides } from "./threats.ts";
import { briefing } from "./brief.ts";
import { envAt, makeEnvPlan, makeForecast } from "./env.ts";
import { generateTheater, mapSize } from "./theaters.ts";
import { carveMineGap, computeTurns, emptyObjective, missionText, pickTarget } from "./mission.ts";
import { placeUnits, unitList, type PlaceCtx } from "./placement.ts";
import { makeCover } from "./cover.ts";
import { newEscort } from "./escort.ts";
import { chance } from "./rng.ts";
import { quickAllowed, quickSize, quickTurns, trimUnits } from "./quick.ts";
import type { Difficulty, EquipKey, GameMode, GameState, MissionKey, ShipClass, TheaterKey, Threat } from "./types.ts";

/** Was aus einem Feldzug in die nächste Fahrt mitgenommen wird. */
export interface Carry {
  hull?: number;
  flaFk?: number;
  decoys?: number;
  equipment?: EquipKey[];
  torpedoes?: number;
  noiseDecoys?: number;
  seeziel?: number; // 0.7 Waffen
  ujagd?: number;
  minen?: number;
}

export interface ScenarioOptions {
  seed: string;
  difficulty: Difficulty;
  shipClass: ShipClass;
  mission?: MissionKey;
  theater?: TheaterKey;
  carry?: Carry;
  daily?: string;
  mode?: GameMode; // 0.6.0: Schnellfahrt
}

/** Ist die Mission für dieses Schiff und diesen Schauplatz erlaubt? */
export function missionAllowed(cls: ShipClass, theater: TheaterKey, mission: MissionKey, R: Rules, mode?: GameMode): boolean {
  return R.missionsFor[cls].includes(mission) && R.missionsAt[theater].includes(mission) && (mode !== "schnell" || quickAllowed(cls, theater, mission, R));
}

export function newScenario(opts: ScenarioOptions, R: Rules): GameState {
  const theater = opts.theater ?? "sund";
  const mission = opts.mission ?? "durchbruch";
  if (!missionAllowed(opts.shipClass, theater, mission, R, opts.mode)) throw new Error(`Mission ${mission} ist hier nicht möglich.`);
  let last: GameState | null = null;
  for (let attempt = 0; attempt < 12; attempt++) {
    const s = build({ ...opts, theater, mission }, attempt ? `${opts.seed}#${attempt}` : opts.seed, R);
    last = s;
    if (!validateScenario(s, R).length) return s;
  }
  return last as GameState;
}

function build(opts: ScenarioOptions & { theater: TheaterKey; mission: MissionKey }, seed: string, R: Rules): GameState {
  const rng = makeRng(seed);
  const { theater, mission } = opts;
  const quick = opts.mode === "schnell";
  const size = quick ? quickSize(R) : mapSize(theater, mission, opts.shipClass, R);
  let map = generateTheater(rng, theater, size, mission, R);
  const objective = emptyObjective(mission, R);
  let gapSegment: Hex[] | null = null;
  if (mission === "minenluecke") {
    const g = carveMineGap(rng, map);
    if (g) {
      map = g.map;
      gapSegment = g.segment;
      objective.gap = g.gap;
      const near = g.segment.filter((h) => !same(h, g.gap));
      objective.gapHint = chance(rng, R.missions.minenluecke.gapHint) || !near.length ? g.gap : (near[0] as Hex);
    }
  }
  const scale = map.rows / 13;
  if (mission === "lauschposten") {
    const L = R.missions.lauschposten;
    const [lo, hi] = quick ? R.schnell.lauschDist : [Math.round(L.minDist * scale), Math.round(L.maxDist * scale)];
    objective.target = pickTarget(rng, map, lo, hi);
  }
  if (mission === "treffpunkt") {
    const T = R.missions.treffpunkt;
    objective.target = pickTarget(rng, map, Math.round(T.minDist * scale), Math.round(T.maxDist * scale));
  }
  const QR = quick ? { ...R, turnRule: { ...R.turnRule, min: R.schnell.turnsMin, max: R.schnell.turnsMax } } : R;
  let turns = computeTurns(map, theater, objective, QR);
  if (quick) {
    turns = quickTurns(turns, R);
    if (objective.meetTurn !== null && mission === "treffpunkt") objective.meetTurn = Math.min(objective.meetTurn, turns - R.missions.treffpunkt.window + 1);
  }
  const envPlan = makeEnvPlan(rng, R);
  const env = envAt(envPlan, 1);
  const place: PlaceCtx = { cls: opts.shipClass, difficulty: opts.difficulty, theater, mission, turns };
  const units = unitList(rng, place, R);
  const threats = placeUnits(rng, map, quick ? trimUnits(rng, units, mission, theater, R, opts.difficulty) : units, place, R);
  if (gapSegment && objective.gap) {
    const gap = objective.gap;
    threats.push({ id: "minenfeld-luecke", type: "minenfeld", side: "minen", pos: gapSegment[0] as Hex, alive: true, ammo: 0, active: true, dir: 1, row: 0, hexes: gapSegment.filter((h) => !same(h, gap)) });
    const pos = (gapSegment.find((h) => !same(h, gap)) ?? gap) as Hex;
    (threats[threats.length - 1] as Threat).pos = pos;
  }
  if (mission === "abfangen") {
    const convoy = threats.find((t) => t.variant === "geleitzug");
    if (convoy?.goal) {
      const route = pathTo(bfs(map, convoy.pos), convoy.goal) ?? [];
      const mid = Math.floor(route.length / 2);
      objective.target = route[mid] ?? convoy.pos;
      objective.meetTurn = 1 + Math.ceil((mid + 1) / R.units.geleitzug.speed);
    }
  }
  const layer = opts.shipClass === "uboot" || theater === "offen" ? chance(rng, R.theaters[theater].layer) : false;
  const cover = theater === "offen" ? makeCover(rng, map, R) : null;
  const sat = threats.filter((t) => t.passes).flatMap((t) => (t.passes ?? []).map((p) => `Zug ${p.turn} über Spalte ${p.col} (±${R.open.satellite.halfWidth})`));
  const extra: string[] = [];
  if (opts.shipClass === "uboot" || theater === "offen")
    extra.push(layer ? "Sprungschicht vorhanden: unter ihr hört Überwasser-Sonar schlechter (Akustik −2)." : "Keine Sprungschicht: das Wasser ist gut durchmischt.");
  if (sat.length) extra.push(`Satellitenüberflüge (bekannt): ${sat.join("; ")}.`);
  if (cover) extra.push("Offene See: ein Zug sind einige Stunden. Regenschauer und Handelsschiffe geben Deckung; Schallbereiche tragen gut oder schlecht.");
  const s0: GameState = {
    version: R.version,
    seed: opts.seed,
    difficulty: opts.difficulty,
    rng: 0,
    turn: 1,
    map,
    night: env.night,
    weather: env.weather,
    envPlan,
    forecast: [],
    ship: newShip(opts.shipClass, map.start, R),
    threats,
    sides: makeSides(threats),
    status: "laufend",
    log: [],
    messages: [],
    marks: [],
    bearings: [],
    brief: [],
    briefErrors: [],
    equipped: false,
    mission,
    theater,
    turns,
    objective,
    escort: mission === "geleit" ? newEscort(map.start, R) : null,
    layer,
    cover,
    ...(opts.daily ? { daily: opts.daily } : {}),
    ...(quick ? { mode: "schnell" as const } : {}),
  };
  const brief = briefing(rng, map, threats, opts.difficulty, R, { place, missionLine: missionText(s0, R), extra });
  s0.forecast = makeForecast(rng, envPlan, R);
  s0.brief = brief.text;
  s0.briefErrors = brief.errors;
  s0.marks = brief.marks;
  if (objective.target)
    s0.marks.push({ id: "ziel", kind: mission === "abfangen" ? "schnellboot" : "peilstation", label: mission === "treffpunkt" ? "Treffpunkt" : mission === "abfangen" ? "Geleitzug erwartet" : "Lauschposten", pos: objective.target, source: "ziel", turn: 0, ...(mission === "abfangen" ? { variant: "geleitzug" as const } : {}) });
  if (objective.gapHint) s0.marks.push({ id: "luecke", kind: "minenfeld", label: "Lücke?", pos: objective.gapHint, source: "ziel", turn: 0 });
  s0.messages = [{ turn: 0, level: "info", text: "Leinen los. Lagebrief beachten: Marken zeigen nur vermutete Orte, und nicht jede Angabe stimmt." }];
  if (mission === "abschuetteln") startShadowed(s0, R);
  applyCarry(s0, opts.carry, R);
  s0.rng = rng.state;
  return s0;
}

/** Abschütteln: ein Aufklärer steht über dem Schiff, die Küste hat Kette 2. */
function startShadowed(s: GameState, R: Rules): void {
  const air = s.threats.find((t) => t.type === "aufklaerer" && !t.variant);
  if (air) {
    air.active = true;
    air.pos = { c: Math.min(s.map.cols - 1, s.map.start.c + 1), r: s.map.start.r - 1 };
  }
  const side = s.sides.find((x) => x.id === air?.side) ?? s.sides.find((x) => x.id === "kueste");
  if (side) {
    side.chain = R.missions.abschuetteln.startChain;
    side.maxChain = side.chain;
    side.track = s.map.start;
    side.fixes = [{ pos: s.map.start, turn: 0 }];
  }
  s.messages.push({ turn: 0, level: "gefahr", text: "GEFAHR: Ein Seefernaufklärer kreist über dir – du wirst verfolgt (Kette 2)." });
}

/** Feldzug: Schaden, Vorräte und Ausrüstung übernehmen. */
export function applyCarry(s: GameState, c: Carry | undefined, R: Rules): void {
  if (!c) return;
  const ship = s.ship;
  if (c.equipment) {
    ship.equipment = [...c.equipment];
    s.equipped = true;
    if (ship.cls === "uboot" && c.equipment.includes("ubBatterie")) {
      ship.batteryMax = R.sub.battery + R.sub.batteryPlus;
      ship.battery = ship.batteryMax;
    }
  }
  if (c.hull !== undefined) ship.hull = Math.max(1, Math.min(ship.hullMax, c.hull));
  if (c.flaFk !== undefined) ship.flaFk = c.flaFk;
  if (c.decoys !== undefined) ship.decoys = c.decoys;
  if (c.torpedoes !== undefined) ship.torpedoes = c.torpedoes;
  if (c.noiseDecoys !== undefined) ship.noiseDecoys = c.noiseDecoys;
  if (c.seeziel !== undefined) ship.seeziel = c.seeziel;
  if (c.ujagd !== undefined) ship.ujagd = c.ujagd;
  if (c.minen !== undefined) ship.minen = c.minen;
}

/** Gültigkeitsprüfung (15.3): liefert Mängel; leer = gültig. */
export function validateScenario(s: GameState, R: Rules): string[] {
  const m = s.map;
  const out: string[] = [];
  if (!isWater(m, m.start)) out.push("Startfeld ist Land.");
  const ed = exitDistances(m);
  if (ed.get(key(m.start)) === undefined) out.push("Kein Weg zum Ziel.");
  const tree = bfs(m, m.start);
  const o = s.objective;
  if (o?.target && !tree.has(key(o.target))) out.push("Zielfeld nicht erreichbar.");
  if ((s.mission === "lauschposten" || s.mission === "treffpunkt") && !o?.target) out.push("Kein Zielfeld gefunden.");
  if (s.mission === "minenluecke" && !o?.gap) out.push("Keine Minenlücke angelegt.");
  if (s.mission === "abfangen" && !s.threats.some((t) => t.variant === "geleitzug")) out.push("Kein Geleitzug.");
  for (const t of s.threats) {
    const ter = terrain(m, t.pos);
    if ((t.type === "kuestenradar" || t.type === "batterie" || (t.type === "peilstation" && !t.variant)) && ter !== "land") out.push(`${t.id} nicht an Land.`);
    if (t.type === "uboot" && ter !== "tief") out.push(`${t.id} nicht im Tiefwasser.`);
    if (t.variant === "horchkette" && (t.hexes ?? []).some((h) => terrain(m, h) === "land" || terrain(m, h) === "flach")) out.push("Horchkette nicht im Tiefwasser.");
    if (t.type === "minenfeld" && (t.hexes ?? []).some((h) => terrain(m, h) !== "flach")) out.push("Minen außerhalb des Flachwassers.");
    if (t.type !== "aufklaerer" && t.variant !== "funkpeil" && t.type !== "minenfeld" && dist(t.pos, m.start) < 3) out.push(`${t.id} zu nah am Start.`);
  }
  // Minen dürfen außer in der Minenlücke nicht alle Wege sperren.
  const mines = new Set(s.threats.filter((t) => t.type === "minenfeld" && t.id !== "minenfeld-luecke").flatMap((t) => (t.hexes ?? []).map(key)));
  if (mines.size) {
    const blocked = { ...m, cells: m.cells.map((c, i) => (mines.has(`${i % m.cols},${Math.floor(i / m.cols)}`) ? "land" : c)) } as typeof m;
    if (exitDistances(blocked).get(key(m.start)) === undefined) out.push("Minen sperren alle Wege.");
  }
  return out;
}
