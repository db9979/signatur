// Eingebaute Gegner-KI (Abschnitt 15.4) als Implementierung von EnemyController. Sie sieht nur die EnemyView.
// Schnellboot und Kriegsschiffe suchen den gemeldeten bzw. vermuteten Ort ab, Flugzeuge fliegen bei steigender Kette
// gezielt dorthin, U-Boote lauern ohne Kontakt an Engstellen.
import type { Hex } from "./hex.ts";
import { dist, key, neighbors } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance, pick } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { allHexes, bfs, exitDistances, inBounds, isWater, terrain } from "./map.ts";
import type { EnemyController, EnemyOrders, EnemySideView, EnemyUnitView, EnemyView } from "./enemy.ts";
import type { GameMap } from "./types.ts";

/** Vermuteter Ort: letzte Ortung, um die beobachtete Fahrt (aus zwei Ortungen) weitergeschoben. */
export function predictedPos(side: EnemySideView, turn: number, m: GameMap): { pos: Hex; age: number } | null {
  const f = side.fixes;
  const last = f[f.length - 1];
  if (!last) return side.track ? { pos: side.track, age: 1 } : null;
  const age = turn - last.turn;
  const prev = f[f.length - 2];
  let pos = last.pos;
  if (prev && last.turn > prev.turn && age > 0) {
    const k = Math.min(age, 3) / (last.turn - prev.turn);
    pos = { c: Math.round(last.pos.c + (last.pos.c - prev.pos.c) * k), r: Math.round(last.pos.r + (last.pos.r - prev.pos.r) * k) };
  }
  pos = { c: Math.max(0, Math.min(m.cols - 1, pos.c)), r: Math.max(0, Math.min(m.rows - 1, pos.r)) };
  if (!isWater(m, pos)) {
    const w = allHexes(m).filter((h) => isWater(m, h)).sort((a, b) => dist(a, pos) - dist(b, pos))[0];
    if (w) pos = w;
  }
  return { pos, age };
}

/** Engstellen, die ein Lauerer kennt: Engstellen-Felder, sonst die schmalste Reihe auf dem kürzesten Weg. */
export function chokepoints(m: GameMap): Hex[] {
  const eng = allHexes(m).filter((h) => terrain(m, h) === "eng");
  if (eng.length) return eng;
  const ed = exitDistances(m);
  let best: Hex[] = [];
  let width = 99;
  for (let r = 2; r < m.rows - 2; r++) {
    const row = allHexes(m).filter((h) => h.r === r && ed.has(key(h)));
    if (row.length && row.length < width) {
      width = row.length;
      best = row;
    }
  }
  return best;
}

/** Bestes erreichbares Feld in Richtung Ziel (Schiffe über Wasser, U-Boote nur Tiefwasser), mit Mindestabstand.
 *  Gemessen wird der Wasserweg zum Ziel (sonst verirren sich Schiffe in Buchten). */
function stepToward(u: EnemyUnitView, target: Hex, m: GameMap, keepAway: number, subOnly: boolean): Hex {
  if (u.speed <= 0) return u.pos;
  const grid = subOnly ? { ...m, cells: m.cells.map((c) => (c === "tief" ? c : "land")) } : m;
  const reach = bfs(grid, u.pos, u.speed);
  const toTarget = bfs({ ...grid, cells: grid.cells.map((c, i) => (i === target.r * m.cols + target.c && c === "land" ? "tief" : c)) }, target);
  const far = (h: Hex) => toTarget.get(key(h))?.d ?? dist(h, target) + 20;
  let best = u.pos;
  let bestScore = Math.abs(far(u.pos) - keepAway);
  for (const [k, v] of reach) {
    if (v.d > u.speed) continue;
    const [c, r] = k.split(",").map(Number) as [number, number];
    const h = { c, r };
    const sc = Math.abs(far(h) - keepAway) + v.d * 0.01;
    if (sc < bestScore) {
      best = h;
      bestScore = sc;
    }
  }
  return best;
}

function flyToward(u: EnemyUnitView, target: Hex, keepAway: number, m: GameMap): Hex {
  const cands = allHexes(m).filter((h) => dist(h, u.pos) <= u.speed);
  return cands.sort((a, b) => Math.abs(dist(a, target) - keepAway) - Math.abs(dist(b, target) - keepAway) || dist(a, u.pos) - dist(b, u.pos))[0] ?? u.pos;
}

export const enemyAI: EnemyController = (v: EnemyView, rng: Rng, R: Rules): EnemyOrders => {
  const out: EnemyOrders = { moves: {}, activeSonar: [], holdFire: [], sensorsOff: [], notes: {} };
  const m = v.map;
  const sub = v.targetClass === "uboot";
  const chokes = chokepoints(m);
  for (const u of v.units) {
    if (!u.alive || !u.active || u.speed <= 0) continue;
    const side = v.sides.find((x) => x.id === u.side);
    const guess = side ? predictedPos(side, v.turn, m) : null;
    const fresh = guess && guess.age <= 1 ? guess : null;
    const search = guess && guess.age <= 1 + R.ai.searchTurns ? guess : null;
    const k = u.variant ?? u.type;
    if (k === "aufklaerer") {
      if (side && side.chain >= 1 && search) {
        out.moves[u.id] = flyToward(u, search.pos, side.chain >= 2 ? R.ai.circleDist : 0, m);
        continue;
      }
      // Streife wie Stufe 2: quer über die Karte, am Rand zwei Reihen weiter
      let c = u.pos.c + u.dir * u.speed;
      let dir = u.dir;
      let row = u.row;
      if (c >= m.cols || c < 0) {
        c = c >= m.cols ? m.cols - 1 : 0;
        dir = -dir;
        row = row + 2 > m.rows - 3 ? 2 : row + 2;
      }
      out.moves[u.id] = { c, r: row };
      out.notes![u.id] = { dir, row };
    } else if (k === "ujagdheli") {
      const target = search?.pos ?? pick(rng, chokes.length ? chokes : [u.pos]);
      // springt zu einem Tauchpunkt 1 Hex neben dem vermuteten Ort
      out.moves[u.id] = flyToward(u, target, search ? 1 : 0, m);
    } else if (k === "satellit") {
      continue;
    } else if (k === "schnellboot" || k === "ujagdfregatte" || k === "zerstoerer") {
      const keep = k === "schnellboot" ? 2 : k === "zerstoerer" ? (sub ? 1 : 3) : 1;
      if (fresh) out.moves[u.id] = stepToward(u, fresh.pos, m, keep, false);
      else if (search) {
        // Absuchen: zum vermuteten Ort, dann darum kreisen
        const around = dist(u.pos, search.pos) <= 1 ? pick(rng, neighbors(search.pos).filter((h) => isWater(m, h)).concat([search.pos])) : search.pos;
        out.moves[u.id] = stepToward(u, around, m, 0, false);
      } else {
        const lurk = k === "ujagdfregatte" && chokes.length ? pick(rng, chokes) : null;
        const opts = neighbors(u.pos).filter((n) => isWater(m, n) && n.r <= Math.round(m.rows * 0.62));
        out.moves[u.id] = lurk ? stepToward(u, lurk, m, 1, false) : opts.length ? pick(rng, opts) : u.pos;
      }
      if (sub && (k === "ujagdfregatte" || k === "zerstoerer") && search && dist(u.pos, search.pos) <= R.activeSonar.range + 1) out.activeSonar.push(u.id);
    } else if (k === "uboot") {
      if (search) out.moves[u.id] = stepToward(u, search.pos, m, 1, true);
      else if (R.ai.lurk && chokes.length) {
        const deep = allHexes(m).filter((h) => terrain(m, h) === "tief" && chokes.some((c) => dist(c, h) <= 1));
        const spot = deep.sort((a, b) => dist(a, u.pos) - dist(b, u.pos))[0];
        out.moves[u.id] = spot && dist(spot, u.pos) > 0 ? stepToward(u, spot, m, 0, true) : u.pos;
      } else if (chance(rng, 0.4)) {
        const opts = neighbors(u.pos).filter((n) => inBounds(m, n) && terrain(m, n) === "tief");
        if (opts.length) out.moves[u.id] = pick(rng, opts);
      }
    } else if (k === "geleitzug") {
      if (u.goal) out.moves[u.id] = stepToward(u, u.goal, m, 0, false);
    } else if (k === "fischer" || k === "handel") {
      if (chance(rng, R.fisher.drift)) {
        const opts = neighbors(u.pos).filter((n) => isWater(m, n));
        if (opts.length) out.moves[u.id] = pick(rng, opts);
      }
    }
  }
  return out;
};
