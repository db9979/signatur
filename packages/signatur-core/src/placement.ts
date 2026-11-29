// Stufe 3: Auswahl und Platzierung der Gegner für alle Schauplätze, Missionen und Schiffe. Zeilenangaben der Stufe 2
// (für 13 Reihen) wachsen mit der Kartengröße. Einheiten ohne passenden Ort (z. B. Küstenradar auf offener See) fallen weg.
import type { Hex } from "./hex.ts";
import { dist, key, neighbors } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance, int, next, pick } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { allHexes, bfs, exitDistances, hasLos, inBounds, isWater, terrain } from "./map.ts";
import type { Difficulty, GameMap, MissionKey, ShipClass, Threat, TheaterKey, UnitKey } from "./types.ts";
import { splitUnit, startAmmo } from "./units.ts";

export interface PlaceCtx {
  cls: ShipClass;
  difficulty: Difficulty;
  theater: TheaterKey;
  mission: MissionKey;
  turns: number;
}

/** Gegnerliste je Schiff, Schauplatz, Schwierigkeit und Mission. */
export function unitList(rng: Rng, c: PlaceCtx, R: Rules): UnitKey[] {
  const sub = c.cls === "uboot";
  const open = c.theater === "offen";
  const table = open ? (sub ? R.openSubDifficulty : R.openDifficulty) : sub ? R.subDifficulty : R.difficulty;
  const d = table[c.difficulty];
  const list = [...d.base] as UnitKey[];
  if (chance(rng, 0.5)) list.push(pick(rng, d.extra) as UnitKey);
  if (c.mission === "abfangen") list.push("geleitzug");
  if (c.mission === "sperrlinie") {
    if (!list.includes("horchkette")) list.push("horchkette");
    list.push("uboot");
    if (c.difficulty !== "leicht" && list.filter((u) => u === "uboot").length < 2) list.push("uboot");
    // Sim: gegen das U-Boot bewacht ab Normal ein zweiter Verband die Enge (sonst fehlen Schützen gegen das aufgetauchte Boot)
    if (sub && c.difficulty !== "leicht") list.push("zerstoerer");
  }
  if (c.mission === "abschuetteln" && !list.includes("aufklaerer")) list.push("aufklaerer");
  // Sim: im Fjord ein Küstenradar weniger (die Felswände bündeln die Sicht; die Peilstation steht dafür mit Blick in die Rinne)
  if (c.theater === "fjord" && !sub && list.filter((u) => u === "kuestenradar").length >= 2) list.splice(list.indexOf("kuestenradar"), 1, "peilstation");
  if (c.mission === "minenluecke") return list.filter((u) => u !== "minenfeld");
  return list;
}

function coverage(m: GameMap, h: Hex, range: number): number {
  return allHexes(m).filter((x) => isWater(m, x) && dist(x, h) <= range && hasLos(m, h, x)).length;
}

function weighted<T>(rng: Rng, items: { item: T; w: number }[]): T {
  const total = items.reduce((s, x) => s + x.w, 0);
  let roll = next(rng) * total;
  for (const x of items) {
    roll -= x.w;
    if (roll <= 0) return x.item;
  }
  return (items[items.length - 1] as { item: T }).item;
}

/** Hexe einer Horchkette: 3 Felder Tiefwasser/Engstelle quer zum Weg (Sperrlinie: in der Enge). */
function listeningLine(rng: Rng, m: GameMap, R: Rules): Hex[] | null {
  const eng = allHexes(m).filter((h) => terrain(m, h) === "eng" && h.r > 1 && h.r < m.rows - 3);
  if (eng.length >= 2) return eng.slice(0, R.units.horchkette.size);
  const ed = exitDistances(m);
  const startD = ed.get(key(m.start)) ?? 0;
  const mid = allHexes(m).filter((h) => terrain(m, h) === "tief" && Math.abs((ed.get(key(h)) ?? -9) - Math.round(startD / 2)) <= 1);
  if (!mid.length) return null;
  const c = pick(rng, mid);
  const line = [c];
  for (const dc of [-1, 1, -2, 2]) {
    const h = { c: c.c + dc, r: c.r };
    if (line.length < R.units.horchkette.size && inBounds(m, h) && (terrain(m, h) === "tief" || terrain(m, h) === "eng")) line.push(h);
  }
  return line;
}

function mineHexes(rng: Rng, m: GameMap, used: Hex[], R: Rules): Hex[] | null {
  const flach = allHexes(m).filter((h) => terrain(m, h) === "flach" && h.r >= 1 && h.r <= m.rows - 3 && used.every((u) => dist(u, h) >= 2) && dist(h, m.start) >= 3);
  if (!flach.length) return null;
  const center = pick(rng, flach);
  const out = [center];
  for (const n of neighbors(center)) {
    if (out.length >= R.mines.size) break;
    if (inBounds(m, n) && terrain(m, n) === "flach") out.push(n);
  }
  return out;
}

/** Geleitzug: von einem Rand quer zum anderen, auf einer Reihe im nördlichen Teil, die durchgehend befahrbar ist. */
function convoyRoute(rng: Rng, m: GameMap, theater: TheaterKey): { from: Hex; goal: Hex } | null {
  const rows: number[] = [];
  // Sim: in der Inselkette zwischen den ersten beiden Riegeln (freies Tiefwasser) statt dicht an den Inseln entlang
  const [lo, hi] = theater === "inselkette" ? [Math.round(m.rows * 0.25) + 2, Math.round(m.rows * 0.5) - 2] : [Math.round(m.rows * 0.2), Math.round(m.rows * 0.5)];
  for (let r = lo; r <= hi; r++) rows.push(r);
  for (let i = 0; i < 12; i++) {
    const r = pick(rng, rows);
    const west = chance(rng, 0.5);
    const edgeW = allHexes(m).filter((h) => h.r === r && isWater(m, h)).sort((a, b) => a.c - b.c);
    if (edgeW.length < 2) continue;
    const a = edgeW[0] as Hex;
    const b = edgeW[edgeW.length - 1] as Hex;
    const from = west ? a : b;
    const goal = west ? b : a;
    if (dist(from, goal) < m.cols - 4) continue;
    if (bfs(m, from).has(key(goal))) return { from, goal };
  }
  // Schmale Schauplätze (Fjord): der Geleitzug läuft von Nord nach Süd durch die Rinne
  const north = allHexes(m).filter((h) => h.r === 0 && isWater(m, h));
  const south = allHexes(m).filter((h) => h.r === m.rows - 1 && isWater(m, h));
  if (north.length && south.length) {
    const from = pick(rng, north);
    const goal = pick(rng, south);
    if (bfs(m, from).has(key(goal))) return { from, goal };
  }
  return null;
}

export function placeUnits(rng: Rng, m: GameMap, list: UnitKey[], c: PlaceCtx, R: Rules): Threat[] {
  const sub = c.cls === "uboot";
  const f = (r: number) => Math.round((r * m.rows) / 13);
  const coast = allHexes(m).filter((h) => terrain(m, h) === "land" && neighbors(h).some((n) => isWater(m, n)));
  const land = allHexes(m).filter((h) => terrain(m, h) === "land");
  const water = allHexes(m).filter((h) => isWater(m, h));
  const used: Hex[] = [m.start];
  const free = (h: Hex, sep: number) => used.every((u) => dist(u, h) >= sep);
  const out: Threat[] = [];
  let ub = 0;
  const choose = (cands: Hex[], fallback: Hex[]): Hex | null => (cands.length ? pick(rng, cands) : fallback.length ? pick(rng, fallback) : null);
  for (const [i, k] of list.entries()) {
    const { type, variant } = splitUnit(k);
    let pos: Hex | null = null;
    let hexes: Hex[] | undefined;
    let goal: Hex | undefined;
    let passes: { turn: number; col: number }[] | undefined;
    let active = type !== "aufklaerer";
    switch (k) {
      case "kuestenradar": {
        const cands = coast
          .filter((h) => h.r >= 1 && h.r <= f(9) && dist(h, m.start) >= 4 && free(h, 3))
          .map((h) => ({ item: h, w: Math.max(1, coverage(m, h, R.sensors.kuestenradar.range) - 8) ** 2 }));
        pos = cands.length ? weighted(rng, cands) : null;
        break;
      }
      case "peilstation": {
        if (c.theater === "fjord" || c.theater === "kueste") {
          // Sim: im Fjord und an der Küste steht die Peilstation am Ufer mit freiem Blick über das Fahrwasser (sonst hört sie
          // hinter Fels nichts) – bestraft vor allem das freie Radar des Rennfahrers
          const cands = coast.filter((h) => h.r <= f(9) && dist(h, m.start) >= 4 && free(h, 2)).map((h) => ({ item: h, w: Math.max(1, coverage(m, h, 9) - 6) ** 2 }));
          pos = cands.length ? weighted(rng, cands) : null;
        } else pos = choose(land.filter((h) => h.r <= f(7) && free(h, 2)), []);
        break;
      }
      case "batterie":
        pos = choose(land.filter((h) => h.r <= f(6) && free(h, 2)), []);
        break;
      case "funkpeil":
        pos = { c: Math.floor(m.cols / 2), r: 0 };
        break;
      case "uboot":
        pos = choose(
          water.filter((h) => terrain(m, h) === "tief" && h.r >= 2 && h.r <= f(10) && dist(h, m.start) >= 4 && free(h, 3)),
          water.filter((h) => terrain(m, h) === "tief" && dist(h, m.start) >= 3),
        );
        break;
      case "schnellboot":
      case "ujagdfregatte":
      case "zerstoerer":
        pos = choose(
          water.filter((h) => h.r >= 1 && h.r <= f(k === "zerstoerer" ? 6 : 7) && dist(h, m.start) >= (k === "zerstoerer" ? 6 : 5) && free(h, 2)),
          water.filter((h) => h.r <= f(6)),
        );
        break;
      case "fischer":
        pos = choose(
          water.filter((h) => terrain(m, h) === "flach" && h.r >= 2 && h.r <= f(10) && dist(h, m.start) >= 3 && free(h, 2)),
          water.filter((h) => h.r <= f(9) && dist(h, m.start) >= 3),
        );
        break;
      case "handel":
        pos = choose(water.filter((h) => h.r >= 2 && h.r <= f(10) && dist(h, m.start) >= 3 && free(h, 2)), []);
        break;
      case "minenfeld":
        hexes = mineHexes(rng, m, used, R) ?? undefined;
        pos = hexes?.[0] ?? null;
        break;
      case "horchkette":
        hexes = listeningLine(rng, m, R) ?? undefined;
        pos = hexes ? (hexes[Math.floor(hexes.length / 2)] as Hex) : null;
        break;
      case "geleitzug": {
        const route = convoyRoute(rng, m, c.theater);
        pos = route?.from ?? null;
        goal = route?.goal;
        break;
      }
      case "satellit": {
        const turns: number[] = [];
        while (turns.length < R.open.satellite.passes) {
          const t = int(rng, 2, Math.max(3, c.turns - 1));
          if (!turns.includes(t)) turns.push(t);
        }
        passes = turns.sort((a, b) => a - b).map((turn) => ({ turn, col: int(rng, 1, m.cols - 2) }));
        pos = { c: (passes[0] as { col: number }).col, r: 0 };
        active = false;
        break;
      }
      case "ujagdheli":
        pos = { c: chance(rng, 0.5) ? 0 : m.cols - 1, r: int(rng, 2, f(6)) };
        active = false;
        break;
      default: // aufklaerer
        pos = { c: chance(rng, 0.5) ? 0 : m.cols - 1, r: int(rng, 3, f(8)) };
    }
    if (!pos) continue;
    used.push(pos);
    const side = type === "uboot" && !variant ? `uboot-${++ub}` : k === "minenfeld" ? "minen" : "kueste";
    out.push({
      id: `${variant ?? type}-${i + 1}`,
      type,
      side,
      pos,
      alive: true,
      ammo: startAmmo(k, sub, R),
      active,
      dir: pos.c === 0 ? 1 : -1,
      row: pos.r,
      ...(variant ? { variant } : {}),
      ...(hexes ? { hexes } : {}),
      ...(goal ? { goal } : {}),
      ...(passes ? { passes } : {}),
    });
    // Zerstörer bringt seinen Bordhubschrauber mit
    if (k === "zerstoerer") {
      out.push({ id: `ujagdheli-${i + 1}b`, type: "aufklaerer", variant: "ujagdheli", side: "kueste", pos, alive: true, ammo: startAmmo("ujagdheli", sub, R), active: false, dir: 1, row: pos.r, homeId: `zerstoerer-${i + 1}` });
    }
  }
  return out;
}
