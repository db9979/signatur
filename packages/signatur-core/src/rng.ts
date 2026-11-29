// Deterministischer Zufall: eigener kleiner Generator (Mulberry32). Der Zustand ist eine einzige 32-Bit-Zahl und liegt
// im Spielstand, damit gespeicherte Fahrten exakt gleich weiterlaufen. Gleicher Seed = gleiche Fahrt.

export interface Rng {
  state: number;
}

/** Text oder Zahl → 32-Bit-Startwert (FNV-1a). */
export function seedFrom(seed: string | number): number {
  const s = String(seed);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function makeRng(seed: string | number): Rng {
  return { state: seedFrom(seed) };
}

/** Gleichverteilt in [0, 1). Verändert rng.state. */
export function next(rng: Rng): number {
  rng.state = (rng.state + 0x6d2b79f5) >>> 0;
  let t = rng.state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Ganzzahl in [min, max] (beide eingeschlossen). */
export function int(rng: Rng, min: number, max: number): number {
  return min + Math.floor(next(rng) * (max - min + 1));
}

export function chance(rng: Rng, p: number): boolean {
  return next(rng) < p;
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(next(rng) * items.length)] as T;
}

export function d6(rng: Rng): number {
  return int(rng, 1, 6);
}

/** Wahrscheinlichkeit, mit 2W6 mindestens `need` zu würfeln. */
export function p2d6AtLeast(need: number): number {
  if (need <= 2) return 1;
  if (need > 12) return 0;
  let ways = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b >= need) ways++;
  return ways / 36;
}
