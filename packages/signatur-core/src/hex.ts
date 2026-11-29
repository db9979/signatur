// Hexraster mit Spitze oben, Reihen versetzt („odd-r“): ungerade Reihen sind um eine halbe Breite nach Osten gerückt.
// Reihe 0 ist Norden. Intern wird für Entfernung und Sichtlinie in Würfelkoordinaten gerechnet.

export interface Hex {
  c: number;
  r: number;
}

interface Cube {
  x: number;
  y: number;
  z: number;
}

const SQRT3 = Math.sqrt(3);

export function key(h: Hex): string {
  return `${h.c},${h.r}`;
}

export function same(a: Hex, b: Hex): boolean {
  return a.c === b.c && a.r === b.r;
}

function toCube(h: Hex): Cube {
  const x = h.c - (h.r - (h.r & 1)) / 2;
  const z = h.r;
  return { x, y: -x - z, z };
}

function fromCube(q: Cube): Hex {
  return { c: q.x + (q.z - (q.z & 1)) / 2, r: q.z };
}

export function dist(a: Hex, b: Hex): number {
  const p = toCube(a);
  const q = toCube(b);
  return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y), Math.abs(p.z - q.z));
}

// Osten, Nordosten, Nordwesten, Westen, Südwesten, Südosten
const DIRS: readonly Cube[] = [
  { x: 1, y: -1, z: 0 },
  { x: 1, y: 0, z: -1 },
  { x: 0, y: 1, z: -1 },
  { x: -1, y: 1, z: 0 },
  { x: -1, y: 0, z: 1 },
  { x: 0, y: -1, z: 1 },
];

export function neighbors(h: Hex): Hex[] {
  const q = toCube(h);
  return DIRS.map((d) => fromCube({ x: q.x + d.x, y: q.y + d.y, z: q.z + d.z }));
}

function cubeRound(x: number, y: number, z: number): Cube {
  let rx = Math.round(x);
  let ry = Math.round(y);
  let rz = Math.round(z);
  const dx = Math.abs(rx - x);
  const dy = Math.abs(ry - y);
  const dz = Math.abs(rz - z);
  if (dx > dy && dx > dz) rx = -ry - rz;
  else if (dy > dz) ry = -rx - rz;
  else rz = -rx - ry;
  return { x: rx, y: ry, z: rz };
}

/** Hexe auf der Linie von a nach b, beide Enden eingeschlossen. */
export function line(a: Hex, b: Hex): Hex[] {
  const n = dist(a, b);
  const p = toCube(a);
  const q = toCube(b);
  const out: Hex[] = [];
  for (let i = 0; i <= n; i++) {
    const t = n === 0 ? 0 : i / n;
    out.push(
      fromCube(
        cubeRound(
          p.x + (q.x - p.x) * t + 1e-6,
          p.y + (q.y - p.y) * t + 2e-6,
          p.z + (q.z - p.z) * t - 3e-6,
        ),
      ),
    );
  }
  return out;
}

/** Mittelpunkt in Pixeln bei Hex-Radius `size` (Ursprung: Mitte von Hex 0,0). */
export function pixel(h: Hex, size: number): { x: number; y: number } {
  return { x: size * SQRT3 * (h.c + 0.5 * (h.r & 1)), y: size * 1.5 * h.r };
}

/** Umkehrung von pixel: Feld unter einem Bildpunkt (Ursprung: Mitte von Hex 0,0). */
export function hexAt(x: number, y: number, size: number): Hex {
  const q = ((SQRT3 / 3) * x - y / 3) / size;
  const r = ((2 / 3) * y) / size;
  const h = fromCube(cubeRound(q, -q - r, r));
  return { c: h.c + 0, r: h.r + 0 }; // −0 vermeiden
}

/** Kompasspeilung von a nach b in Grad (0 = Nord, 90 = Ost). */
export function bearing(a: Hex, b: Hex): number {
  const p = pixel(a, 1);
  const q = pixel(b, 1);
  const deg = (Math.atan2(q.x - p.x, -(q.y - p.y)) * 180) / Math.PI;
  return (deg + 360) % 360;
}

/** Kleinster Winkel zwischen zwei Peilungen, 0–180. */
export function angleDiff(a: number, b: number): number {
  return Math.abs((((a - b) % 360) + 540) % 360 - 180);
}

/** Peilung als dreistellige Zahl, wie auf See üblich („014“). */
export function fmtBearing(deg: number): string {
  const d = Math.round(((deg % 360) + 360) % 360) % 360;
  return String(d).padStart(3, "0");
}
