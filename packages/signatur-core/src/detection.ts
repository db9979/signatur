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
import type { Aspect, ContactRecord, Cover, Depth, Emission, Env, GameMap, Orders, ShipState, SigKey, Threat } from "./types.ts";
import type { SigPart } from "./ship.ts";
import type { Channel } from "./rules3.ts";
import { channels, unitKey, usesRadar } from "./units.ts";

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
  const sigs = [...new Set(channels(t, ship.cls === "uboot", R).map((c) => c.sig))];
  for (const sig of sigs) {
    // Gestörte Radarsensoren sehen weder Radar noch Abstrahlung, nur noch mit dem Auge.
    if (jammed && (sig === "radar" || sig === "abstrahlung")) continue;
    const p = parts[sig];
    if (p.value <= 0) continue; // nicht erfassbar (U-Boot getaucht)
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

/** Einmal würfeln (Stufe 1/2, ein Schiff). Liefert null, wenn der Sensor nichts sieht. */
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
  if (ship.cls === "uboot" || t.variant) {
    const parts = signatureParts(ship, o, env, R);
    return rollUnit(rng, m, t, [{ kind: "schiff", parts, heading, hexes }], turn, threshold, R, {
      env, sub: ship.cls === "uboot", depth: ship.depth, layer: false, open: false, cover: null, jammed, emission: o.emission,
    });
  }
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


// ---------------------------------------------------------------------------------------------------------------
// Stufe 3: Sensorkanäle (je Signatur eigene Reichweite), mehrere Ziele (Schiff, Versorger, Frachter), U-Boot-Tiefe,
// Sprungschicht, Aktivsonar, Deckung der offenen See. Ein Wurf je Sensor gegen das Auffälligste (kleinster Bedarf).

export interface DetectCtx {
  env: Env;
  sub: boolean; // Ziel ist das eigene U-Boot
  depth?: Depth;
  layer: boolean;
  open: boolean;
  cover: Cover | null;
  jammed: boolean;
  emission: Emission;
  datumSides?: string[]; // Seiten mit frischer Ortung (Bojen und MAD wirken nur dort)
}

export interface TargetInfo {
  kind: "schiff" | "versorger" | "frachter";
  parts: Record<SigKey, SigPart>;
  heading: number;
  hexes: Hex[];
}

/** Deckung an einem Feld (Offene See): Regenschauer und Schatten eines Frachters. */
export function coverMods(cover: Cover | null, h: Hex, R: Rules): { label: string; sig: SigKey; delta: number }[] {
  if (!cover) return [];
  const out: { label: string; sig: SigKey; delta: number }[] = [];
  if (cover.fronts.some((f) => dist(f.center, h) <= f.radius)) {
    const r = R.open.rain;
    out.push({ label: "Regenschauer", sig: "radar", delta: r.radar }, { label: "Regenschauer", sig: "sicht", delta: r.sicht }, { label: "Regenschauer", sig: "ir", delta: r.ir });
  }
  if (cover.freighters.some((f) => dist(f.pos, h) <= 1)) {
    const sh = R.open.shadow;
    out.push({ label: "Handelsschiff-Schatten", sig: "radar", delta: sh.radar }, { label: "Handelsschiff-Schatten", sig: "sicht", delta: sh.sicht }, { label: "Handelsschiff-Schatten", sig: "akustik", delta: sh.akustik });
  }
  return out;
}

/** Schallbereich an einem Feld: +1 gut tragend, −1 schlecht tragend. */
export function soundMod(cover: Cover | null, h: Hex): number {
  const z = cover?.sound.find((x) => dist(x.center, h) <= x.radius);
  return z ? z.mod : 0;
}

/** Reichweite eines Kanals: Überreichweite für Radarsensoren, weiter Aufklärer auf offener See. */
export function channelRange(t: Threat, c: Channel, ctx: DetectCtx, R: Rules): number {
  let r = c.range;
  if (usesRadar(t, R) && c.sig !== "akustik") r += radarRangeBonus(ctx.env, R);
  if (ctx.open && unitKey(t) === "aufklaerer" && (c.sig === "radar" || c.sig === "sicht")) r += R.open.aircraftRange - R.sensors.aufklaerer.range;
  return r;
}

function chanDist(t: Threat, h: Hex): number {
  // Satellit: Streifen über alle Reihen, nur die Spalte zählt
  return t.variant === "satellit" ? Math.abs(h.c - t.pos.c) : dist(t.pos, h);
}

export function rollUnit(
  rng: Rng,
  m: GameMap,
  t: Threat,
  targets: TargetInfo[],
  turn: number,
  threshold: number,
  R: Rules,
  ctx: DetectCtx,
): ContactRecord | null {
  if (!t.alive || !t.active || t.sensorsOff) return null;
  const chans: Channel[] = [...channels(t, ctx.sub, R)];
  if (t.activeSonar) chans.push({ sig: "akustik", range: R.activeSonar.range, los: true, label: "Aktivsonar" });
  const jam = ctx.jammed && usesRadar(t, R);
  let best: { need: number; c: Omit<ContactRecord, "roll" | "hit" | "prob"> } | null = null;
  for (const tg of targets) {
    for (const ch of chans) {
      if (jam && (ch.sig === "radar" || ch.sig === "abstrahlung")) continue;
      if (ch.datum && !(ctx.datumSides ?? []).includes(t.side)) continue;
      const range = channelRange(t, ch, ctx, R);
      let ex: { hex: Hex; d: number } | null = null;
      for (const h of tg.hexes) {
        const d = chanDist(t, h);
        if (d > range || (ch.los && !hasLos(m, t.pos, h))) continue;
        if (!ex || d < ex.d) ex = { hex: h, d };
      }
      if (!ex) continue;
      const p = tg.parts[ch.sig];
      const active = ch.label === "Aktivsonar";
      if (p.value <= 0 && !active) continue;
      if (ch.minValue && p.value < ch.minValue) continue;
      const causes = [`${ch.label}: ${SIG_NAMES[ch.sig]} ${p.base}`];
      for (const md of [...p.mods, ...p.envMods]) causes.push(`${md.label} ${md.delta > 0 ? "+" : ""}${md.delta}`);
      let value = p.value;
      let aspect: Aspect | null = null;
      if (ch.sig === "radar") {
        aspect = aspectFor(tg.heading, bearing(ex.hex, t.pos), R);
        const ad = aspectDelta(aspect, R);
        if (ad) causes.push(`${ASPECT_NAMES[aspect]} ${ad > 0 ? "+" : ""}${ad}`);
        value = p.base + p.mods.reduce((a, md) => a + md.delta, 0) + p.weather + ad; // wie Stufe 2: erst am Ende begrenzen
      }
      if (ch.sig === "abstrahlung" && tg.kind === "schiff") causes[0] = `${ch.label}: Abstrahlung ${value} (${ctx.emission})`;
      const subTg = ctx.sub && tg.kind === "schiff";
      const below = subTg && ctx.depth === "tief" && ctx.layer;
      if (active) {
        const A = R.activeSonar;
        value = !subTg ? A.aufgetaucht : ctx.depth === "aufgetaucht" ? A.aufgetaucht : ctx.depth === "sehrohr" ? A.sehrohr : below ? A.unterSchicht : A.tief;
        causes.splice(0, causes.length, `Aktivsonar: Wert nach Tiefe ${value}${below ? " (unter der Sprungschicht)" : ""}`);
      } else if (ch.sig === "akustik" && below && ch.surfaceSonar) {
        value += R.sub.layerAkustik;
        causes.push(`Sprungschicht ${R.sub.layerAkustik}`);
      }
      for (const cm of coverMods(ctx.cover, ex.hex, R)) {
        if (cm.sig !== ch.sig || active) continue;
        value += cm.delta;
        causes.push(`${cm.label} ${cm.delta}`);
      }
      if (ch.sig === "akustik" && !active) {
        const sm = soundMod(ctx.cover, ex.hex);
        if (sm) {
          value += sm;
          causes.push(`${sm > 0 ? "gut" : "schlecht"} tragender Schallbereich ${sm > 0 ? "+" : ""}${sm}`);
        }
      }
      if (ch.mod && !active) {
        value += ch.mod;
        causes.push(`${ch.label} ${ch.mod}`);
      }
      value = clampSig(value, R);
      const dd = Math.round(ex.d * (ch.distFactor ?? 1));
      const need = detectionNeed(value, dd, threshold);
      if (best && best.need <= need) continue;
      best = {
        need,
        c: {
          turn,
          threatId: t.id,
          type: t.type,
          side: t.side,
          sig: ch.sig,
          value,
          dist: ex.d,
          need,
          aspect,
          causes: [...causes, `Entfernung ${ex.d}`, ...(jam ? ["Radar gestört"] : []), ...(tg.kind !== "schiff" ? [`Ziel: ${tg.kind === "versorger" ? "Versorger" : "Handelsschiff"}`] : [])],
          target: tg.kind,
          at: ex.hex,
          channel: ch.label,
          ...(t.variant ? { variant: t.variant } : {}),
          ...(jam ? { jammed: true } : {}),
        },
      };
    }
  }
  if (!best) return null;
  const roll = d6(rng) + d6(rng);
  return { ...best.c, prob: p2d6AtLeast(best.need), roll, hit: roll >= best.need };
}
