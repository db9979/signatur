// Entdeckungswurf (Vorlage 6.1): 2W6 + Signatur − Entfernung ≥ Schwelle. Gewürfelt wird für jeden Sensor in
// Reichweite einmal je Zug, am nächsten Punkt des gefahrenen Wegs, von dem aus der Sensor freie Sicht hat.
import type { Hex } from "./hex.ts";
import { bearing, dist } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { d6, p2d6AtLeast } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { hasLos } from "./map.ts";
import { ASPECT_NAMES, SIG_NAMES, aspectDelta, aspectFor, clampSig, signatureParts } from "./ship.ts";
import type { Aspect, ContactRecord, GameMap, Orders, ShipState, SigKey, Threat } from "./types.ts";

export interface Exposure {
  hex: Hex;
  dist: number;
}

/** Nächster Punkt des Wegs, den der Sensor sehen kann (oder null: außer Reichweite / abgeschattet). */
export function exposure(m: GameMap, t: Threat, hexes: Hex[], R: Rules): Exposure | null {
  const s = R.sensors[t.type];
  let best: Exposure | null = null;
  for (const h of hexes) {
    const d = dist(t.pos, h);
    if (d > s.range) continue;
    if (s.los && !hasLos(m, t.pos, h)) continue;
    if (!best || d < best.dist) best = { hex: h, dist: d };
  }
  return best;
}

export interface SigEval {
  sig: SigKey;
  value: number;
  aspect: Aspect | null;
  causes: string[];
}

/** Beste Signatur gegen einen Sensor (Aufklärer nutzt Radar oder Sicht, je nachdem, was mehr verrät). */
export function evalSignature(
  ship: ShipState,
  o: Orders,
  night: boolean,
  heading: number,
  at: Hex,
  t: Threat,
  R: Rules,
): SigEval | null {
  const parts = signatureParts(ship, o, night, R);
  let best: SigEval | null = null;
  for (const sig of R.sensors[t.type].sigs as SigKey[]) {
    const p = parts[sig];
    let value = p.value;
    let aspect: Aspect | null = null;
    const causes = [`${SIG_NAMES[sig]} ${p.base}`];
    for (const m of p.mods) causes.push(`${m.label} ${m.delta > 0 ? "+" : ""}${m.delta}`);
    if (p.weather) causes.push(`Nacht ${p.weather}`);
    if (sig === "radar") {
      aspect = aspectFor(heading, bearing(at, t.pos), R);
      const ad = aspectDelta(aspect, R);
      if (ad) causes.push(`${ASPECT_NAMES[aspect]} ${ad > 0 ? "+" : ""}${ad}`);
      value = clampSig(p.base + p.mods.reduce((s, m) => s + m.delta, 0) + ad, R);
    }
    if (sig === "abstrahlung") causes[0] = `Abstrahlung ${value} (${o.emission})`;
    if (!best || value > best.value) best = { sig, value, aspect, causes };
  }
  return best;
}

export function detectionNeed(value: number, d: number, threshold: number): number {
  return threshold - value + d;
}

/** Einmal würfeln. Liefert null, wenn der Sensor nichts sieht (Reichweite, Land, kein passender Sensor). */
export function rollSensor(
  rng: Rng,
  m: GameMap,
  ship: ShipState,
  o: Orders,
  night: boolean,
  heading: number,
  hexes: Hex[],
  t: Threat,
  turn: number,
  threshold: number,
  R: Rules,
): ContactRecord | null {
  if (!t.alive || !t.active || R.sensors[t.type].sigs.length === 0) return null;
  const ex = exposure(m, t, hexes, R);
  if (!ex) return null;
  const ev = evalSignature(ship, o, night, heading, ex.hex, t, R);
  if (!ev) return null;
  const need = detectionNeed(ev.value, Math.round(ex.dist * (R.sensors[t.type].distFactor ?? 1)), threshold);
  const roll = d6(rng) + d6(rng);
  return {
    turn,
    threatId: t.id,
    type: t.type,
    side: t.side,
    sig: ev.sig,
    value: ev.value,
    dist: ex.dist,
    need,
    prob: p2d6AtLeast(need),
    roll,
    hit: roll >= need,
    aspect: ev.aspect,
    causes: [...ev.causes, `Entfernung ${ex.dist}`],
  };
}

/** Wahrscheinlichkeit ohne Wurf (Lehrmodus, Vorschau gegen vermutete Orte). */
export function detectionChance(value: number, d: number, threshold: number): number {
  return p2d6AtLeast(detectionNeed(value, d, threshold));
}

