// Entdeckungswurf (Vorlage 6.1): 2W6 + Signatur − Entfernung ≥ Schwelle. Gewürfelt wird für jeden Sensor in
// Reichweite einmal je Zug, am nächsten Punkt des gefahrenen Wegs, von dem aus der Sensor freie Sicht hat.
import type { Hex } from "./hex.ts";
import { bearing, dist } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { d6, p2d6AtLeast } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { hasLos } from "./map.ts";
import { ASPECT_NAMES, SIG_NAMES, aspectDelta, aspectFor, clampSig, signatureParts } from "./ship.ts";
import { radarRangeBonus } from "./env.ts";
import type { Aspect, ContactRecord, Env, GameMap, Orders, ShipState, SigKey, Threat } from "./types.ts";

export interface Exposure {
  hex: Hex;
  dist: number;
}

/** Reichweite eines Sensors in dieser Umwelt (Überreichweite verlängert Radarsensoren). */
export function sensorRange(t: Threat["type"], env: Env, R: Rules): number {
  const isRadar = (R.radarSensors as string[]).includes(t);
  return R.sensors[t].range + (isRadar ? radarRangeBonus(env, R) : 0);
}

/** Nächster Punkt des Wegs, den der Sensor sehen kann (oder null: außer Reichweite / abgeschattet). */
export function exposure(m: GameMap, t: Threat, hexes: Hex[], env: Env, R: Rules): Exposure | null {
  const s = R.sensors[t.type];
  const range = sensorRange(t.type, env, R);
  let best: Exposure | null = null;
  for (const h of hexes) {
    const d = dist(t.pos, h);
    if (d > range) continue;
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
  env: Env,
  heading: number,
  at: Hex,
  t: Threat,
  R: Rules,
  jammed = false,
): SigEval | null {
  const parts = signatureParts(ship, o, env, R);
  let best: SigEval | null = null;
  for (const sig of R.sensors[t.type].sigs as SigKey[]) {
    // Gestörte Radarsensoren sehen weder Radar noch Abstrahlung, nur noch mit dem Auge.
    if (jammed && (sig === "radar" || sig === "abstrahlung")) continue;
    const p = parts[sig];
    let value = p.value;
    let aspect: Aspect | null = null;
    const causes = [`${SIG_NAMES[sig]} ${p.base}`];
    for (const m of p.mods) causes.push(`${m.label} ${m.delta > 0 ? "+" : ""}${m.delta}`);
    for (const m of p.envMods) causes.push(`${m.label} ${m.delta > 0 ? "+" : ""}${m.delta}`);
    if (sig === "radar") {
      aspect = aspectFor(heading, bearing(at, t.pos), R);
      const ad = aspectDelta(aspect, R);
      if (ad) causes.push(`${ASPECT_NAMES[aspect]} ${ad > 0 ? "+" : ""}${ad}`);
      value = clampSig(p.base + p.mods.reduce((s, m) => s + m.delta, 0) + p.weather + ad, R);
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
  env: Env,
  heading: number,
  hexes: Hex[],
  t: Threat,
  turn: number,
  threshold: number,
  R: Rules,
  jammed = false,
): ContactRecord | null {
  if (!t.alive || !t.active || R.sensors[t.type].sigs.length === 0) return null;
  const ex = exposure(m, t, hexes, env, R);
  if (!ex) return null;
  const ev = evalSignature(ship, o, env, heading, ex.hex, t, R, jammed);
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
    causes: [...ev.causes, `Entfernung ${ex.dist}`, ...(jammed ? ["Radar gestört"] : [])],
    ...(jammed ? { jammed: true } : {}),
  };
}

/** Wahrscheinlichkeit ohne Wurf (Lehrmodus, Vorschau gegen vermutete Orte). */
export function detectionChance(value: number, d: number, threshold: number): number {
  return p2d6AtLeast(detectionNeed(value, d, threshold));
}

