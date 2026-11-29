// Schiff: Signaturen aus Klasse, Haltung, Feuer und Umwelt; Lage zu einem Sensor; erlaubte Fahrstufen.
import type { Hex } from "./hex.ts";
import { angleDiff, bearing } from "./hex.ts";
import type { Rules } from "./rules.ts";
import type { Aspect, Orders, ShipClass, ShipState, SigKey, Sigs, Speed } from "./types.ts";

export const SIG_KEYS: SigKey[] = ["radar", "ir", "akustik", "magnetik", "sicht", "abstrahlung"];

export const SIG_NAMES: Record<SigKey, string> = {
  radar: "Radar",
  ir: "Infrarot",
  akustik: "Akustik",
  magnetik: "Magnetik",
  sicht: "Sicht",
  abstrahlung: "Abstrahlung",
};

export const SPEED_NAMES: Record<Speed, string> = { schleich: "Schleichfahrt", marsch: "Marschfahrt", aeusserste: "Äußerste Fahrt" };

export interface SigPart {
  base: number;
  mods: { label: string; delta: number }[];
  weather: number; // Umweltaufschlag (Nacht)
  value: number;
}

export function newShip(cls: ShipClass, start: Hex, R: Rules): ShipState {
  const c = R.classes[cls];
  return {
    cls,
    pos: start,
    heading: 0,
    hull: c.hull,
    hullMax: c.hull,
    fire: false,
    flaFk: c.flaFk,
    decoys: c.decoys,
    defenseUsed: 0,
    hits: 0,
    track: [start],
  };
}

export function clampSig(v: number, R: Rules): number {
  return Math.max(R.sig.min, Math.min(R.sig.max, v));
}

/** Signaturen ohne Lage (die hängt vom Sensor ab). `fireOverride` für die Vorschau nach Brandbekämpfung. */
export function signatureParts(ship: ShipState, o: Orders, night: boolean, R: Rules): Record<SigKey, SigPart> {
  const c = R.classes[ship.cls];
  const sm = R.speedMods[o.speed];
  const fire = ship.fire && !o.fightFire;
  const parts = {} as Record<SigKey, SigPart>;
  const mk = (k: SigKey, base: number, mods: { label: string; delta: number }[], weather = 0) => {
    const real = mods.filter((m) => m.delta !== 0);
    const value = clampSig(base + real.reduce((s, m) => s + m.delta, 0) + weather, R);
    parts[k] = { base, mods: real, weather, value };
  };
  const speedLabel = SPEED_NAMES[o.speed];
  mk("radar", c.radar, [{ label: speedLabel, delta: sm.radar }]);
  mk("ir", c.ir, [
    { label: speedLabel, delta: sm.ir },
    { label: "IR-Unterdrückung", delta: o.irSuppression ? R.irSuppression.ir : 0 },
    { label: "Feuer an Bord", delta: fire ? R.fire.ir : 0 },
  ]);
  mk("akustik", c.akustik, [{ label: speedLabel, delta: sm.akustik }]);
  mk("magnetik", c.magnetik, [{ label: "Entmagnetisierung", delta: o.degauss ? R.degauss.magnetik : 0 }]);
  mk(
    "sicht",
    c.sicht,
    [
      { label: speedLabel, delta: sm.sicht },
      { label: "Abdunkeln", delta: o.darken && night ? R.darken.sicht : 0 },
      { label: "Feuer an Bord", delta: fire ? R.fire.sicht : 0 },
    ],
    night ? R.night.enemySicht : 0,
  );
  const em = R.emission[o.emission].abstrahlung;
  parts.abstrahlung = { base: em, mods: [], weather: 0, value: clampSig(em, R) };
  return parts;
}

export function signatures(ship: ShipState, o: Orders, night: boolean, R: Rules): Sigs {
  const p = signatureParts(ship, o, night, R);
  return Object.fromEntries(SIG_KEYS.map((k) => [k, p[k].value])) as Sigs;
}

/** Lage gegenüber einer Peilung: Bug/Heck zeigt hin (klein), Breitseite (groß), dazwischen schräg. */
export function aspectFor(heading: number, bearingToSensor: number, R: Rules): Aspect {
  const d = angleDiff(heading, bearingToSensor);
  if (d <= R.aspect.bugMaxDeg || d >= 180 - R.aspect.bugMaxDeg) return "bug";
  if (d >= R.aspect.breitMinDeg && d <= R.aspect.breitMaxDeg) return "breit";
  return "schraeg";
}

export function aspectDelta(a: Aspect, R: Rules): number {
  return a === "bug" ? R.aspect.bug : a === "breit" ? R.aspect.breit : 0;
}

export function aspectToward(heading: number, from: Hex, to: Hex, R: Rules): Aspect {
  return aspectFor(heading, bearing(from, to), R);
}

export const ASPECT_NAMES: Record<Aspect, string> = { bug: "Bug/Heck", schraeg: "schräg", breit: "Breitseite" };

export function crippled(ship: ShipState, R: Rules): boolean {
  return ship.hull <= ship.hullMax * R.crippled;
}

export function allowedSpeeds(ship: ShipState, R: Rules): Speed[] {
  return crippled(ship, R) ? ["schleich"] : ["schleich", "marsch", "aeusserste"];
}

export function kpCost(o: Orders, R: Rules): number {
  return (o.irSuppression ? R.irSuppression.kp : 0) + (o.degauss ? R.degauss.kp : 0) + (o.fightFire ? R.fire.fightKp : 0);
}

export function defaultOrders(): Orders {
  return {
    path: [],
    speed: "marsch",
    emission: "begrenzt",
    refBearing: null,
    irSuppression: false,
    darken: false,
    degauss: false,
    fightFire: false,
  };
}
