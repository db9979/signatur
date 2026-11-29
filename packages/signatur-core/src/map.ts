// Der erfundene Sund „Kalvarsund“: Küsten im Westen und Osten, zwei Landzungen, die den Weg zum Zickzack zwingen,
// dazu Inseln. Jede Fahrt variiert Küstenverlauf, Seite der Landzungen und Inseln aus dem Seed.
import type { Hex } from "./hex.ts";
import { dist, key, line, neighbors } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance, int } from "./rng.ts";
import type { Rules } from "./rules.ts";
import type { GameMap, Terrain } from "./types.ts";

export function inBounds(m: { cols: number; rows: number }, h: Hex): boolean {
  return h.c >= 0 && h.r >= 0 && h.c < m.cols && h.r < m.rows;
}

export function terrain(m: GameMap, h: Hex): Terrain {
  return inBounds(m, h) ? (m.cells[h.r * m.cols + h.c] as Terrain) : "land";
}

export function isWater(m: GameMap, h: Hex): boolean {
  return inBounds(m, h) && terrain(m, h) !== "land";
}

export function allHexes(m: { cols: number; rows: number }): Hex[] {
  const out: Hex[] = [];
  for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) out.push({ c, r });
  return out;
}

/** Sichtlinie: kein Land zwischen a und b (die Enden selbst zählen nicht). */
export function hasLos(m: GameMap, a: Hex, b: Hex): boolean {
  const l = line(a, b);
  for (let i = 1; i < l.length - 1; i++) if (terrain(m, l[i] as Hex) === "land") return false;
  return true;
}

/** Breitensuche über Wasser; liefert Entfernung und Vorgänger je Hex. */
export function bfs(m: GameMap, start: Hex, maxSteps = Infinity): Map<string, { d: number; prev: Hex | null }> {
  const seen = new Map<string, { d: number; prev: Hex | null }>();
  seen.set(key(start), { d: 0, prev: null });
  let frontier: Hex[] = [start];
  let d = 0;
  while (frontier.length && d < maxSteps) {
    d++;
    const nextF: Hex[] = [];
    for (const h of frontier) {
      for (const n of neighbors(h)) {
        if (!isWater(m, n) || seen.has(key(n))) continue;
        seen.set(key(n), { d, prev: h });
        nextF.push(n);
      }
    }
    frontier = nextF;
  }
  return seen;
}

/** Weg (ohne Start) zu einem Ziel aus einem bfs-Ergebnis. */
export function pathTo(tree: Map<string, { d: number; prev: Hex | null }>, goal: Hex): Hex[] | null {
  if (!tree.has(key(goal))) return null;
  const out: Hex[] = [];
  let cur: Hex | null = goal;
  while (cur) {
    const e = tree.get(key(cur));
    if (!e || e.prev === null) break;
    out.unshift(cur);
    cur = e.prev;
  }
  return out;
}

/** Kürzeste Wasser-Entfernung jedes Hex zum Ausgang (Reihe 0). */
export function exitDistances(m: GameMap): Map<string, number> {
  const out = new Map<string, number>();
  let frontier: Hex[] = [];
  for (let c = 0; c < m.cols; c++) {
    const h = { c, r: 0 };
    if (isWater(m, h)) {
      out.set(key(h), 0);
      frontier.push(h);
    }
  }
  let d = 0;
  while (frontier.length) {
    d++;
    const nextF: Hex[] = [];
    for (const h of frontier)
      for (const n of neighbors(h)) {
        if (!isWater(m, n) || out.has(key(n))) continue;
        out.set(key(n), d);
        nextF.push(n);
      }
    frontier = nextF;
  }
  return out;
}

/** Kartengröße (Spalten × Reihen). */
export interface MapSize {
  cols: number;
  rows: number;
}

function build(rng: Rng, size: MapSize): GameMap {
  const { cols, rows } = size;
  const f = rows / 13; // Sund: Lage der Landzungen wächst mit der Reihenzahl
  const sc = (r: number) => Math.round(r * f);
  const land = new Set<string>();
  const setLand = (c: number, r: number) => {
    if (c >= 0 && c < cols && r >= 0 && r < rows) land.add(`${c},${r}`);
  };
  // Küsten: Breite im Westen und Osten wandert langsam.
  let w = int(rng, 0, 1);
  let e = int(rng, 0, 1);
  for (let r = 0; r < rows; r++) {
    if (r > 0) {
      w = Math.max(0, Math.min(2, w + int(rng, -1, 1)));
      e = Math.max(0, Math.min(2, e + int(rng, -1, 1)));
    }
    if (r >= rows - 1) {
      w = Math.min(w, 1);
      e = Math.min(e, 1);
    }
    for (let c = 0; c < w; c++) setLand(c, r);
    for (let c = 0; c < e; c++) setLand(cols - 1 - c, r);
  }
  // Zwei Landzungen: die südliche von einer Seite, die nördliche von der anderen.
  const westFirst = chance(rng, 0.5);
  const southRow = int(rng, sc(7), sc(8));
  const northRow = int(rng, sc(3), sc(4));
  const gapS = int(rng, 2, 3);
  const gapN = int(rng, 2, 3);
  const thickS = int(rng, 1, 2);
  const thickN = int(rng, 1, 2);
  const zunge = (row: number, thick: number, fromWest: boolean, gap: number) => {
    for (let r = row; r < row + thick; r++) {
      if (fromWest) for (let c = 0; c < cols - gap; c++) setLand(c, r);
      else for (let c = gap; c < cols; c++) setLand(c, r);
    }
  };
  zunge(southRow, thickS, westFirst, gapS);
  zunge(northRow, thickN, !westFirst, gapN);
  // Inseln: 1–2 einzelne Landhexe im offenen Wasser (Deckung gegen Radar).
  const islands = int(rng, 1, 2);
  for (let i = 0; i < islands; i++) {
    const r = i === 0 ? int(rng, sc(9), sc(11)) : int(rng, 1, 2);
    const c = int(rng, 2, cols - 3);
    setLand(c, r);
  }
  const cells: Terrain[] = [];
  const isLand = (h: Hex) => h.c < 0 || h.c >= cols || h.r < 0 || h.r >= rows || land.has(key(h));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const h = { c, r };
      if (land.has(key(h))) {
        cells.push("land");
        continue;
      }
      const inGap =
        (r >= southRow && r < southRow + thickS) || (r >= northRow && r < northRow + thickN);
      const coastal = neighbors(h).some((n) => n.c >= 0 && n.c < cols && n.r >= 0 && n.r < rows && isLand(n));
      cells.push(inGap ? "eng" : coastal ? "flach" : "tief");
    }
  // Startfeld: Südrand, möglichst mittig
  let start: Hex = { c: Math.floor(cols / 2), r: rows - 1 };
  for (let dc = 0; dc < cols; dc++) {
    const cands = [Math.floor(cols / 2) + dc, Math.floor(cols / 2) - dc];
    const hit = cands.find((c) => c >= 0 && c < cols && cells[(rows - 1) * cols + c] !== "land");
    if (hit !== undefined) {
      start = { c: hit, r: rows - 1 };
      break;
    }
  }
  return { cols, rows, cells, start };
}

/** Karte erzeugen; so lange variieren, bis der kürzeste Weg im gewünschten Bereich liegt (Sund). */
export function generateMap(rng: Rng, R: Rules, size: MapSize = R.map, range = { min: R.map.minPath, max: R.map.maxPath }): GameMap {
  let best: GameMap | null = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const m = build(rng, size);
    const d = exitDistances(m).get(key(m.start));
    if (d === undefined) continue;
    best = m;
    if (d >= range.min && d <= range.max) return m;
  }
  if (!best) throw new Error("Karte ohne Durchfahrt");
  return best;
}

/** Wasserhexe in Reichweite (für Bedrohungsplatzierung und Prüfungen). */
export function waterWithin(m: GameMap, h: Hex, range: number): Hex[] {
  return allHexes(m).filter((x) => isWater(m, x) && dist(x, h) <= range);
}
