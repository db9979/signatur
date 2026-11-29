// Ereignisse planen (REGELN 16): 0–2 je Fahrt aus einem eigenen Unterseed („seed|ereignisse“), damit Karte, Gegner
// und der Würfelverlauf der Fahrt unverändert bleiben. Jedes Ereignis wird beim Erzeugen auf Machbarkeit geprüft
// (Ziel erreichbar, Weg höchstens 2 Hex länger, Ankunftsfelder vorhanden); ungültige werden verworfen.
import type { Hex } from "./hex.ts";
import { dist, key, neighbors, same } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance, int, makeRng, next, pick } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { allHexes, bfs, isWater, pathTo, terrain } from "./map.ts";
import { envAt, WEATHER_NAMES } from "./env.ts";
import { objectiveHexes, turnsOf } from "./mission.ts";
import { splitUnit, threatName, unitKey } from "./units.ts";
import type { Ereignis, EreignisArt, GameMap, GameState, NebenzielArt, UnitKey } from "./types.ts";

/** Wasserweg-Entfernungen von mehreren Quellen. */
export function waterField(m: GameMap, from: Hex[]): Map<string, number> {
  const out = new Map<string, number>();
  let front = from.filter((h) => isWater(m, h));
  for (const h of front) out.set(key(h), 0);
  for (let d = 1; front.length; d++) {
    const nx: Hex[] = [];
    for (const h of front)
      for (const n of neighbors(h)) {
        if (!isWater(m, n) || out.has(key(n))) continue;
        out.set(key(n), d);
        nx.push(n);
      }
    front = nx;
  }
  return out;
}

const wd = (m: GameMap, a: Hex, b: Hex): number => bfs(m, a).get(key(b))?.d ?? 99;

/** Karte, auf der verminte Felder der Minenlücke als Land gelten (der Weg führt nur durch die Lücke). */
function gapMap(s: GameState): GameMap {
  const mined = new Set(s.threats.filter((t) => t.id === "minenfeld-luecke").flatMap((t) => (t.hexes ?? []).map(key)));
  if (!mined.size) return s.map;
  return { ...s.map, cells: s.map.cells.map((c, i) => (mined.has(`${i % s.map.cols},${Math.floor(i / s.map.cols)}`) ? "land" : c)) };
}

function southDist(m: GameMap, a: Hex): number {
  const f = waterField(m, allHexes(m).filter((h) => h.r === m.rows - 1));
  return f.get(key(a)) ?? 99;
}

function neuerBefehl(rng: Rng, s: GameState, x: number, R: Rules): Partial<Ereignis> | null {
  const E = R.ereignisse.neuerBefehl;
  const o = s.objective;
  const m = s.map;
  const mission = s.mission ?? "durchbruch";
  if ((mission === "lauschposten" || mission === "treffpunkt") && o?.target) {
    if (mission === "treffpunkt" && (o.meetTurn ?? 0) - 1 <= x) return null;
    const t = o.target;
    const tree = bfs(m, m.start);
    const cost = (h: Hex) => (tree.get(key(h))?.d ?? 99) + (mission === "lauschposten" ? southDist(m, h) : 0);
    const base = cost(t);
    const cands = allHexes(m).filter(
      (h) => !same(h, t) && dist(h, t) <= E.maxShift && isWater(m, h) && terrain(m, h) !== "flach" && h.r < m.start.r - 3 && cost(h) <= base + E.maxShift && tree.has(key(h)),
    );
    if (!cands.length) return null;
    return { ziel: pick(rng, cands) };
  }
  if (mission === "durchbruch" || mission === "minenluecke" || mission === "sperrlinie") {
    const gm = mission === "minenluecke" ? gapMap(s) : m;
    const tree = bfs(gm, m.start);
    const exits = allHexes(m).filter((h) => h.r === 0 && tree.has(key(h)));
    if (exits.length < 2) return null;
    const base = Math.min(...exits.map((h) => tree.get(key(h))?.d ?? 99));
    const cands = exits.filter((c0) => {
      const inside = exits.filter((h) => Math.abs(h.c - c0.c) <= E.corridor);
      return inside.length < exits.length && Math.min(...inside.map((h) => tree.get(key(h))?.d ?? 99)) <= base + E.maxShift;
    });
    if (!cands.length) return null;
    const c0 = pick(rng, cands);
    return { spalten: [Math.max(0, c0.c - E.corridor), Math.min(m.cols - 1, c0.c + E.corridor)] };
  }
  return null;
}

const SIGHTABLE = (k: UnitKey, sub: boolean) => ["schnellboot", "fischer", "ujagdfregatte", "zerstoerer", "handel"].includes(k) || (sub && k === "uboot");

function nebenziel(rng: Rng, s: GameState, from: number, R: Rules): Partial<Ereignis> | null {
  const N = R.ereignisse.nebenziel;
  const sub = s.ship.cls === "uboot";
  const missing = new Set(s.briefErrors.filter((e) => e.kind === "fehlt").map((e) => e.threatId));
  const markFor = (id: string): Hex | null => {
    const t = s.threats.find((x) => x.id === id);
    if (!t || missing.has(id)) return null;
    const ms = s.marks.filter((mk) => mk.source === "lagebrief" && mk.kind === t.type && (mk.variant ?? null) === (t.variant ?? null)).sort((a, b) => dist(a.pos, t.pos) - dist(b.pos, t.pos));
    return ms[0] && dist(ms[0].pos, t.pos) <= 2 ? ms[0].pos : null;
  };
  const options: NebenzielArt[] = ["funkstille"];
  const scout = s.threats.filter((t) => SIGHTABLE(unitKey(t), sub) && markFor(t.id));
  const fishers = s.threats.filter((t) => t.type === "fischer" && markFor(t.id));
  if (scout.length) options.push("aufklaeren");
  if (fishers.length && !sub) options.push("fischer");
  const art = pick(rng, options);
  if (art === "funkstille") {
    const bis = Math.min(turnsOf(s, R) - 1, from + N.window - 1);
    if (bis - from + 1 < N.funkstille) return null;
    return { nebenziel: art, bis, titel: `${N.funkstille} Züge Funkstille in Folge (Zug ${from}–${bis})`, bonus: N.bonus };
  }
  const t = pick(rng, art === "aufklaeren" ? scout : fishers);
  const ziel = markFor(t.id) as Hex;
  const name = threatName(t);
  return {
    nebenziel: art,
    threatId: t.id,
    ziel,
    titel: art === "aufklaeren" ? `Marke „${name}“ bei Feld ${ziel.c},${ziel.r} selbst aufklären` : `${name} bei Feld ${ziel.c},${ziel.r} unbemerkt passieren (≤ ${N.fischerDist} Hex)`,
    bonus: N.bonus,
  };
}

/** Ankunftsfelder einer Verstärkung: Wasser am Nordrand (Reihe 0–1), weit weg vom Start. */
export function reinforcementSpawns(s: GameState, R: Rules): Hex[] {
  return allHexes(s.map).filter((h) => h.r <= 1 && isWater(s.map, h) && terrain(s.map, h) !== "flach" && dist(h, s.map.start) >= R.ereignisse.verstaerkung.minStartDist);
}

function verstaerkung(s: GameState, R: Rules): Partial<Ereignis> | null {
  if (!reinforcementSpawns(s, R).length) return null;
  const open = s.theater === "offen";
  const einheit: UnitKey = open ? "zerstoerer" : s.ship.cls === "uboot" ? "ujagdfregatte" : "schnellboot";
  return { einheit, titel: `Verstärkung: ${threatName(splitUnit(einheit))}` };
}

function notruf(rng: Rng, s: GameState, x: number, R: Rules): Partial<Ereignis> | null {
  const m = s.map;
  const goals = objectiveHexes(s);
  const tree = bfs(m, m.start);
  const goal = goals.filter((g) => tree.has(key(g))).sort((a, b) => (tree.get(key(a))?.d ?? 99) - (tree.get(key(b))?.d ?? 99))[0] ?? { c: Math.floor(m.cols / 2), r: Math.floor(m.rows / 2) };
  const path = [m.start, ...(pathTo(tree, goal) ?? [])];
  const at = path[Math.min(path.length - 1, Math.round(R.speeds.marsch * R.turnRule.pathShare * (x - 1)))] as Hex;
  const cands = allHexes(m).filter((h) => isWater(m, h) && terrain(m, h) !== "flach" && tree.has(key(h)) && wd(m, at, h) >= 2 && wd(m, at, h) <= 3 && dist(h, m.start) >= 3);
  if (!cands.length) return null;
  const ziel = pick(rng, cands);
  const bis = Math.min(turnsOf(s, R) - 1, x + R.ereignisse.notruf.window - 1);
  return { ziel, bis, bonus: R.ereignisse.notruf.bonus, titel: `Notruf: Handelsschiff in Not bei Feld ${ziel.c},${ziel.r} (bis Zug ${bis})` };
}

function ausfall(rng: Rng, s: GameState, R: Rules): Partial<Ereignis> {
  const art = chance(rng, 0.5) ? "radar" : "fahrt";
  const n = R.ereignisse.ausfall.turns;
  return { ausfall: art, titel: art === "radar" ? `Technischer Ausfall: Radar ${n} Züge aus` : `Technischer Ausfall: Höchstfahrt Marsch für ${n} Züge` };
}

function wetter(rng: Rng, s: GameState, x: number, R: Rules): Partial<Ereignis> | null {
  const now = envAt(s.envPlan, x);
  const opts = R.ereignisse.wetter.options.filter((w) => w !== now.weather);
  if (!opts.length) return null;
  const w = pick(rng, opts);
  return { wetter: w, titel: `Wetterumschwung ab Zug ${x}: ${WEATHER_NAMES[w]}` };
}

const ALL: EreignisArt[] = ["neuer_befehl", "nebenziel", "verstaerkung", "notruf", "ausfall", "wetter"];

/** Ereignisse für eine neu angelegte Fahrt planen (ändert s: ereignisse, bei Wetterumschwung den Wetterplan). */
export function planEvents(s: GameState, R: Rules): void {
  const E = R.ereignisse;
  const rng = makeRng(`${s.seed}|ereignisse|${s.ship.cls}|${s.theater ?? "sund"}|${s.mission ?? "durchbruch"}|${s.difficulty}|${s.mode ?? ""}`);
  const turns = turnsOf(s, R);
  const few = s.difficulty === "leicht" || s.mode === "schnell";
  const probs = few ? E.countLeicht : E.count;
  let roll = next(rng);
  let count = 0;
  for (const [i, p] of probs.entries()) {
    roll -= p;
    if (roll <= 0) {
      count = i;
      break;
    }
    count = i;
  }
  const out: Ereignis[] = [];
  const left = [...ALL];
  for (let tries = 0; out.length < count && tries < 12 && left.length; tries++) {
    const total = left.reduce((a, k) => a + E.weights[k], 0);
    let r = next(rng) * total;
    const art = left.find((k) => (r -= E.weights[k]) <= 0) ?? (left[left.length - 1] as EreignisArt);
    const hi = turns - E.endGap;
    if (hi < E.from) break;
    const x = int(rng, E.from, hi);
    if (out.some((e) => Math.abs(e.wirksam - x) < 2)) continue;
    const ev = build(rng, s, art, x, R);
    left.splice(left.indexOf(art), 1);
    if (ev) out.push({ ...ev, id: `ereignis-${out.length + 1}` });
  }
  s.ereignisse = out.sort((a, b) => a.zug - b.zug);
  for (const e of s.ereignisse) if (e.art === "wetter" && e.wetter) insertWeather(s, e.wirksam, e.wetter);
}

function build(rng: Rng, s: GameState, art: EreignisArt, x: number, R: Rules): Omit<Ereignis, "id"> | null {
  const base = { art, zug: x - 1, wirksam: x, bekannt: false, stand: "geplant" as const, titel: "" };
  switch (art) {
    case "neuer_befehl": {
      const p = neuerBefehl(rng, s, x, R);
      return p ? { ...base, ...p, titel: "Neuer Befehl" } : null;
    }
    case "nebenziel": {
      const atStart = chance(rng, R.ereignisse.nebenziel.startShare);
      const from = atStart ? 1 : x;
      const p = nebenziel(rng, s, from, R);
      return p ? ({ ...base, zug: from - 1, wirksam: from, ...p } as Omit<Ereignis, "id">) : null;
    }
    case "verstaerkung": {
      const p = verstaerkung(s, R);
      const warn = Math.max(1, x - R.ereignisse.verstaerkung.warn);
      return p ? ({ ...base, zug: warn, ...p } as Omit<Ereignis, "id">) : null;
    }
    case "notruf": {
      const p = notruf(rng, s, x, R);
      return p ? ({ ...base, ...p } as Omit<Ereignis, "id">) : null;
    }
    case "ausfall":
      return { ...base, ...ausfall(rng, s, R) } as Omit<Ereignis, "id">;
    case "wetter": {
      const p = wetter(rng, s, x, R);
      return p ? ({ ...base, zug: Math.max(1, x - R.ereignisse.wetter.warn), ...p } as Omit<Ereignis, "id">) : null;
    }
  }
}

/** Wetterumschwung in den Wetterplan einfügen (Tag/Nacht bleibt wie geplant). */
function insertWeather(s: GameState, from: number, w: GameState["weather"]): void {
  const at = envAt(s.envPlan, from);
  const plan = s.envPlan.filter((p) => p.from !== from);
  plan.push({ from, night: at.night, weather: w });
  s.envPlan = plan.sort((a, b) => a.from - b.from);
}
