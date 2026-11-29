// Ziel mit der Tastatur wählen: Pfeiltaste springt zum nächsten erreichbaren Feld in dieser Richtung (±60°), Leertaste
// übernimmt es als Ziel. Reine Funktion über den Feldmitten.
import type { Hex } from "../../core.ts";
import { center } from "../mapGeom.ts";

export function nextCursor(from: Hex, reach: Hex[], dx: number, dy: number): Hex | null {
  const a = center(from);
  const want = Math.atan2(dy, dx);
  let best: Hex | null = null;
  let bestScore = Infinity;
  for (const h of reach) {
    if (h.c === from.c && h.r === from.r) continue;
    const b = center(h);
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const d = Math.hypot(vx, vy);
    let diff = Math.abs(Math.atan2(vy, vx) - want);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    if (diff > Math.PI / 3) continue;
    const score = d * (1 + diff);
    if (score < bestScore) {
      best = h;
      bestScore = score;
    }
  }
  return best;
}
