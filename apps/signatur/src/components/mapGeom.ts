// Geometrie der Seekarte (SVG-Einheiten) und Zeichen der Bedrohungen – gemeinsam für Karte und Gegnersicht.
import type { Hex, ThreatType } from "../core.ts";
import { pixel } from "../core.ts";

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
