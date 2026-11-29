// Schauplätze (Abschnitt 15.3/15.8): Sund (map.ts), Fjord, Inselkette, Küste mit Hafeneinfahrt, Offene See.
// Alle erfunden und aus dem Seed erzeugt; Größe je Schauplatz, Mission und Schiff (mapSize). Ungültige Karten werden
// verworfen und neu gezogen (deterministisch).
import type { Hex } from "./hex.ts";
import { key, neighbors } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance, int, pick } from "./rng.ts";
import type { Rules } from "./rules.ts";
import type { MapSize } from "./map.ts";
import { exitDistances, generateMap } from "./map.ts";
import type { GameMap, MissionKey, ShipClass, Terrain, TheaterKey } from "./types.ts";

export const THEATER_KEYS: TheaterKey[] = ["sund", "fjord", "inselkette", "kueste", "offen"];

/** Kartengröße: Schauplatz, mindestens 11 × 15 für Geleit, U-Boot 13 × 17 (im Sund 11 × 15). */
export function mapSize(theater: TheaterKey, mission: MissionKey, cls: ShipClass, R: Rules): MapSize {
  const t = R.theaters[theater];
  let cols: number = t.cols;
  let rows: number = t.rows;
  const grow = (s: MapSize) => {
    cols = Math.max(cols, s.cols);
    rows = Math.max(rows, s.rows);
  };
  if (mission === "geleit") grow(R.sizes.geleit);
  if (cls === "uboot") grow(theater === "sund" ? R.sizes.ubootSund : R.sizes.uboot);
  return { cols, rows };
}

/** Bereich des kürzesten Wegs, mit der Reihenzahl skaliert. */
export function pathRange(theater: TheaterKey, size: MapSize, R: Rules): { min: number; max: number } {
  const t = R.theaters[theater];
  const f = size.rows / t.rows;
  return { min: Math.round(t.minPath * f), max: Math.round(t.maxPath * f) };
}

type LandSet = Set<string>;

function cellsFrom(size: MapSize, land: LandSet, kind: (h: Hex, coastal: boolean) => Terrain): Terrain[] {
  const { cols, rows } = size;
  const isLand = (h: Hex) => h.c < 0 || h.c >= cols || h.r < 0 || h.r >= rows || land.has(key(h));
  const out: Terrain[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const h = { c, r };
      if (land.has(key(h))) out.push("land");
      else {
        const coastal = neighbors(h).some((n) => n.c >= 0 && n.c < cols && n.r >= 0 && n.r < rows && isLand(n));
        out.push(kind(h, coastal));
      }
    }
  return out;
}

function startOn(size: MapSize, cells: Terrain[]): Hex {
  const { cols, rows } = size;
  const mid = Math.floor(cols / 2);
  for (let dc = 0; dc < cols; dc++)
    for (const c of [mid + dc, mid - dc]) if (c >= 0 && c < cols && cells[(rows - 1) * cols + c] !== "land") return { c, r: rows - 1 };
  return { c: mid, r: rows - 1 };
}

/** Fjord: gewundene tiefe Rinne (2–3 Hex) zwischen Felswänden, Seitenarme, flache Schwelle an der Mündung. */
function buildFjord(rng: Rng, size: MapSize): GameMap {
  const { cols, rows } = size;
  const water = new Set<string>();
  const eng = new Set<string>();
  const dig = (c: number, r: number) => {
    if (c >= 1 && c < cols - 1 && r >= 0 && r < rows) water.add(`${c},${r}`);
  };
  // Mäander: Mittellinie schwingt mit Zufallsphase über die Breite, Übergänge waagrecht ausgegraben
  const mid = (cols - 1) / 2;
  const amp = (cols - 5) / 2;
  const period = int(rng, 6, 8);
  const phase = int(rng, 0, 359);
  let cx = Math.round(mid + amp * Math.sin((phase * Math.PI) / 180));
  for (let r = rows - 1; r >= 0; r--) {
    const mouth = r >= rows - 2;
    const target = Math.round(mid + amp * Math.sin((2 * Math.PI * r) / period + (phase * Math.PI) / 180));
    while (cx !== target) {
      dig(cx, r);
      cx += cx < target ? 1 : -1;
    }
    const w = mouth ? 4 : int(rng, 2, 3);
    for (let i = 0; i < w; i++) dig(cx - Math.floor((w - 1) / 2) + i, r);
    if (w === 2 && !mouth && chance(rng, 0.3)) for (let i = 0; i < 2; i++) eng.add(`${cx + i},${r}`);
  }
  // Seitenarme (Verstecke im Schatten der Felsen)
  const arms = int(rng, 1, 2);
  for (let a = 0; a < arms; a++) {
    const r = int(rng, 2, rows - 4);
    const row = [...water].map((k) => k.split(",").map(Number) as [number, number]).filter(([, rr]) => rr === r);
    if (!row.length) continue;
    const west = chance(rng, 0.5);
    let c = west ? Math.min(...row.map(([cc]) => cc)) : Math.max(...row.map(([cc]) => cc));
    for (let i = 0; i < int(rng, 2, 3); i++) {
      c += west ? -1 : 1;
      dig(c, r);
    }
  }
  const land: LandSet = new Set();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (!water.has(`${c},${r}`)) land.add(`${c},${r}`);
  const cells = cellsFrom(size, land, (h, coastal) => (h.r >= rows - 2 ? "flach" : eng.has(key(h)) ? "eng" : coastal && chance(rng, 0.15) ? "flach" : "tief"));
  return { cols, rows, cells, start: startOn(size, cells) };
}

/** Inselkette: drei Inselriegel quer, Durchlässe dazwischen, Flachwasser um die Inseln. */
function buildIslands(rng: Rng, size: MapSize): GameMap {
  const { cols, rows } = size;
  const land: LandSet = new Set();
  const set = (c: number, r: number) => {
    if (c >= 0 && c < cols && r >= 0 && r < rows) land.add(`${c},${r}`);
  };
  for (let r = 0; r < rows; r++) {
    if (chance(rng, 0.6)) set(0, r);
    if (chance(rng, 0.6)) set(cols - 1, r);
  }
  const bands = [Math.round(rows * 0.25), Math.round(rows * 0.5), Math.round(rows * 0.75)];
  for (const br of bands) {
    let c = 0;
    let gaps = 0;
    while (c < cols) {
      const len = int(rng, 2, 4);
      for (let i = 0; i < len; i++) {
        set(c + i, br);
        if (chance(rng, 0.35)) set(c + i, br + (chance(rng, 0.5) ? 1 : -1));
      }
      c += len;
      const gap = int(rng, 1, 2);
      c += gap;
      gaps++;
    }
    if (gaps < 2) set(int(rng, 1, cols - 2), br);
  }
  const cells = cellsFrom(size, land, (h, coastal) => {
    if (!coastal) return "tief";
    const w = { c: h.c - 1, r: h.r };
    const e = { c: h.c + 1, r: h.r };
    return land.has(key(w)) && land.has(key(e)) ? "eng" : "flach";
  });
  return { cols, rows, cells, start: startOn(size, cells) };
}

/** Küste: Land an einer Seite, offene See an der anderen, im Norden eine Mole mit 2 Hex breiter Einfahrt. */
function buildCoast(rng: Rng, size: MapSize): GameMap {
  const { cols, rows } = size;
  const land: LandSet = new Set();
  const set = (c: number, r: number) => {
    if (c >= 0 && c < cols && r >= 0 && r < rows) land.add(`${c},${r}`);
  };
  const west = chance(rng, 0.5);
  let w = int(rng, 2, 3);
  for (let r = 0; r < rows; r++) {
    if (r > 0) w = Math.max(1, Math.min(4, w + int(rng, -1, 1)));
    if (r >= rows - 2) w = Math.min(w, 2);
    for (let i = 0; i < w; i++) set(west ? i : cols - 1 - i, r);
  }
  // Mole mit Einfahrt nahe der Küste
  const moleRow = 2;
  const gapAt = west ? int(rng, 3, 4) : cols - 1 - int(rng, 3, 4) - 1;
  for (let c = 0; c < cols; c++) if (c !== gapAt && c !== gapAt + 1) set(c, moleRow);
  // Schären vor der Küste
  for (let i = 0; i < int(rng, 1, 3); i++) set(west ? int(rng, 4, cols - 3) : int(rng, 2, cols - 5), int(rng, 4, rows - 3));
  const cells = cellsFrom(size, land, (h, coastal) => (h.r === moleRow ? "eng" : h.r < moleRow ? "flach" : coastal ? "flach" : "tief"));
  return { cols, rows, cells, start: startOn(size, cells) };
}

/** Offene See: kaum Land; für die Sperrlinie zwei lange Inseln mit 3 Hex breiter Enge in der Mitte. */
function buildOpen(rng: Rng, size: MapSize, mission: MissionKey): GameMap {
  const { cols, rows } = size;
  const land: LandSet = new Set();
  const set = (c: number, r: number) => {
    if (c >= 0 && c < cols && r >= 0 && r < rows) land.add(`${c},${r}`);
  };
  const eng = new Set<string>();
  if (mission === "sperrlinie") {
    const r = Math.round(rows * 0.45) + int(rng, -1, 1);
    const gap = int(rng, Math.min(3, cols - 5), Math.max(Math.min(3, cols - 5), cols - 6));
    for (let c = 0; c < cols; c++) {
      if (c >= gap && c < gap + 3) {
        eng.add(`${c},${r}`);
        continue;
      }
      set(c, r);
      if (chance(rng, 0.5)) set(c, r - 1);
    }
  } else {
    for (let i = 0; i < int(rng, 0, 2); i++) set(int(rng, 1, cols - 2), int(rng, 2, rows - 4));
  }
  const cells = cellsFrom(size, land, (h, coastal) => (eng.has(key(h)) ? "eng" : coastal ? "flach" : "tief"));
  return { cols, rows, cells, start: startOn(size, cells) };
}

/** Karte eines Schauplatzes; so lange neu gezogen, bis der kürzeste Weg im Bereich liegt. */
export function generateTheater(rng: Rng, theater: TheaterKey, size: MapSize, mission: MissionKey, R: Rules): GameMap {
  const range = pathRange(theater, size, R);
  const t = R.theaters[theater];
  if (theater === "sund") return { ...generateMap(rng, R, size, range), theater, name: t.place };
  let best: GameMap | null = null;
  for (let attempt = 0; attempt < 80; attempt++) {
    const m =
      theater === "fjord" ? buildFjord(rng, size) : theater === "inselkette" ? buildIslands(rng, size) : theater === "kueste" ? buildCoast(rng, size) : buildOpen(rng, size, mission);
    const d = exitDistances(m).get(key(m.start));
    if (d === undefined) continue;
    best = m;
    if (d >= range.min && d <= range.max) break;
  }
  if (!best) throw new Error("Schauplatz ohne Durchfahrt");
  return { ...best, theater, name: t.place };
}

/** Zufälliger Schauplatz (Hilfe für Tagesfahrt und Feldzug). */
export function pickTheater(rng: Rng, allowed: TheaterKey[]): TheaterKey {
  return pick(rng, allowed);
}
