// Geometrie der Seekarte (SVG-Einheiten) und Zeichen der Bedrohungen – gemeinsam für Karte und Gegnersicht.
import type { Hex, ThreatType } from "../core.ts";
import { hexAt as coreHexAt, pixel } from "../core.ts";

export const S = 10;
export const PAD = 3;
export const TOP = 9; // Platz für „Ausgang“
export const SQ3 = Math.sqrt(3);

export const MAP_SYMBOLS: Record<ThreatType, string> = {
  kuestenradar: "R",
  peilstation: "P",
  aufklaerer: "A",
  batterie: "B",
  uboot: "U",
  schnellboot: "S",
  fischer: "F",
  minenfeld: "M",
};

export function center(h: Hex) {
  const p = pixel(h, S);
  return { x: p.x + (S * SQ3) / 2 + PAD, y: p.y + S + PAD + TOP };
}

export function hexPoints(h: Hex, r = S): string {
  const c = center(h);
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = ((60 * i - 30) * Math.PI) / 180;
    pts.push(`${(c.x + r * Math.cos(a)).toFixed(2)},${(c.y + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
}

/** Größe der Karte in SVG-Einheiten – aus den Kartendaten, nie fest angenommen (Schauplätze bis 13 × 17 und mehr). */
export function mapSize(m: { cols: number; rows: number }): { w: number; h: number } {
  return { w: S * SQ3 * (m.cols + 0.5) + 2 * PAD, h: S * (1.5 * (m.rows - 1) + 2) + 2 * PAD + TOP };
}

/** Breite eines Felds in SVG-Einheiten (für die Mindestgröße zum Antippen). */
export const HEX_W = S * SQ3;

/** Feld unter einem Punkt (SVG-Einheiten) über hexAt des Kerns; null außerhalb der Karte. */
export function hexAt(m: { cols: number; rows: number }, x: number, y: number): Hex | null {
  const h = coreHexAt(x - (S * SQ3) / 2 - PAD, y - S - PAD - TOP, S);
  return h.c >= 0 && h.c < m.cols && h.r >= 0 && h.r < m.rows ? h : null;
}

/** Punkt in Peilrichtung `deg` (0 = Nord) im Abstand `len` SVG-Einheiten. */
export function along(from: { x: number; y: number }, deg: number, len: number): { x: number; y: number } {
  return { x: from.x + Math.sin((deg * Math.PI) / 180) * len, y: from.y - Math.cos((deg * Math.PI) / 180) * len };
}

/** Eckpunkte der Kante eines Felds in Richtung eines Nachbarn (spitze Felder, Ecke i bei 60·i − 30°). */
export function edgeToward(h: Hex, n: Hex): [{ x: number; y: number }, { x: number; y: number }] {
  const a = center(h);
  const b = center(n);
  const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  const i = ((Math.round(ang / 60) % 6) + 6) % 6;
  const v = (k: number) => {
    const t = ((60 * k - 30) * Math.PI) / 180;
    return { x: a.x + S * Math.cos(t), y: a.y + S * Math.sin(t) };
  };
  return [v(i), v(i + 1)];
}
