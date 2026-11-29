// Schiff: Signaturen aus Klasse, Haltung, Feuer und Umwelt; Lage zu einem Sensor; erlaubte Fahrstufen.
import type { Hex } from "./hex.ts";
import { angleDiff, bearing } from "./hex.ts";
import type { Rules } from "./rules.ts";
import type { Aspect, Env, Orders, ShipClass, ShipState, SigKey, Sigs, Speed } from "./types.ts";
import { subSignatureParts } from "./sub.ts";
import { applyWaffenSig, waffenRegel } from "./waffen-sig.ts";
import { applyDatenlinkSig } from "./datenlink-sig.ts";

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
  weather: number; // Umweltaufschlag (Nacht, Dunst, Seegang)
  envMods: { label: string; delta: number }[];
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
    equipment: [],
    heliUsed: false,
    ...(cls === "uboot"
      ? { depth: "sehrohr" as const, battery: R.sub.battery, batteryMax: R.sub.battery, torpedoes: R.sub.torpedoes, noiseDecoys: R.sub.noiseDecoys }
      : {}),
  };
}

export function clampSig(v: number, R: Rules): number {
  return Math.max(R.sig.min, Math.min(R.sig.max, v));
}

/** Signaturen ohne Lage (die hängt vom Sensor ab): Klasse, Ausrüstung, Haltung, Feuer, Umwelt. */
export function signatureParts(ship: ShipState, o: Orders, env: Env, R: Rules): Record<SigKey, SigPart> {
  const parts = shipParts(ship, o, env, R);
  applyWaffenSig(parts, o, R); // 0.7: Abschuss verrät (REGELN 21)
  applyDatenlinkSig(parts, o, R); // 0.8.0: Datenlink strahlt ab (REGELN 22)
  return parts;
}

function shipParts(ship: ShipState, o: Orders, env: Env, R: Rules): Record<SigKey, SigPart> {
  if (ship.cls === "uboot") return subSignatureParts(ship, o, env, R);
  const c = R.classes[ship.cls];
  const sm = R.speedMods[o.speed];
  const eq = R.equipment;
  const has = (k: ShipState["equipment"][number]) => ship.equipment.includes(k);
  const fire = ship.fire && !o.fightFire;
  const heli = o.heli && has("heli") && !ship.heliUsed;
  const gun = !!o.gunTarget;
  const W = R.weather;
  const parts = {} as Record<SigKey, SigPart>;
  const mk = (k: SigKey, base: number, mods: { label: string; delta: number }[], env: { label: string; delta: number }[] = []) => {
    const real = mods.filter((m) => m.delta !== 0);
    const envMods = env.filter((m) => m.delta !== 0);
    const weather = envMods.reduce((s, m) => s + m.delta, 0);
    const value = clampSig(base + real.reduce((s, m) => s + m.delta, 0) + weather, R);
    parts[k] = { base, mods: real, weather, envMods, value };
  };
  const speedLabel = SPEED_NAMES[o.speed];
  mk(
    "radar",
    c.radar,
    [
      { label: speedLabel, delta: sm.radar },
      { label: "Beschichtung", delta: has("ram") ? eq.ram.radar : 0 },
      { label: "Hubschrauberstart", delta: heli ? eq.heli.radar : 0 },
    ],
    [{ label: "Seegang", delta: env.weather === "seegang" ? W.seegang.radar : 0 }],
  );
  mk(
    "ir",
    c.ir,
    [
      { label: speedLabel, delta: sm.ir },
      { label: "Abgaskühlung", delta: has("abgas") ? eq.abgas.ir : 0 },
      { label: "IR-Unterdrückung", delta: o.irSuppression ? R.irSuppression.ir : 0 },
      { label: "Feuer an Bord", delta: fire ? R.fire.ir : 0 },
    ],
    [{ label: "Dunst", delta: env.weather === "dunst" ? W.dunst.ir : 0 }],
  );
  mk(
    "akustik",
    c.akustik,
    [
      { label: speedLabel, delta: sm.akustik },
      { label: "Entkoppelte Maschinen", delta: has("entkopplung") ? eq.entkopplung.akustik : 0 },
    ],
    [{ label: "Seegang", delta: env.weather === "seegang" ? W.seegang.akustik : 0 }],
  );
  mk("magnetik", c.magnetik, [{ label: "Entmagnetisierung", delta: o.degauss ? R.degauss.magnetik : 0 }]);
  mk(
    "sicht",
    c.sicht,
    [
      { label: speedLabel, delta: sm.sicht },
      { label: "Abdunkeln", delta: o.darken && env.night ? R.darken.sicht : 0 },
      { label: "Feuer an Bord", delta: fire ? R.fire.sicht : 0 },
      { label: "Hubschrauberstart", delta: heli ? eq.heli.sicht : 0 },
      { label: "Bordgeschütz", delta: gun ? R.gun.sicht : 0 },
    ],
    [
      { label: "Nacht", delta: env.night ? R.night.enemySicht : 0 },
      { label: "Dunst", delta: env.weather === "dunst" ? W.dunst.sicht : 0 },
    ],
  );
  const jam = o.jam && has("stoer");
  const em = jam ? eq.jam.abstrahlung : R.emission[o.emission].abstrahlung;
  parts.abstrahlung = {
    base: R.emission[o.emission].abstrahlung,
    mods: jam ? [{ label: "Störsender", delta: em - R.emission[o.emission].abstrahlung }] : [],
    weather: 0,
    envMods: [],
    value: clampSig(em, R),
  };
  return parts;
}

export function signatures(ship: ShipState, o: Orders, env: Env, R: Rules): Sigs {
  const p = signatureParts(ship, o, env, R);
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

/** Erlaubte Fahrstufen: schwer beschädigt nur Schleich, bei hohem Seegang höchstens Marsch. */
export function allowedSpeeds(ship: ShipState, R: Rules, env?: Env): Speed[] {
  if (crippled(ship, R)) return ["schleich"];
  const all: Speed[] = ship.ausfall?.art === "fahrt" ? ["schleich", "marsch"] : ["schleich", "marsch", "aeusserste"];
  if (env?.weather === "seegang") return all.filter((x) => R.speeds[x] <= R.speeds[R.weather.seegang.maxSpeed as Speed]);
  return all;
}

export function kpCost(o: Orders, R: Rules): number {
  return (
    (o.irSuppression ? R.irSuppression.kp : 0) +
    (o.degauss ? R.degauss.kp : 0) +
    (o.fightFire ? R.fire.fightKp : 0) +
    (o.jam ? R.equipment.jam.kp : 0) +
    (o.heli ? R.equipment.heli.kp : 0) +
    (o.gunTarget ? R.gun.kp : 0) +
    (o.snorkel ? R.sub.snorkel.kp : 0) +
    (o.torpedoTarget ? R.sub.torpedo.kp : 0) +
    (o.repair ? R.ereignisse.ausfall.repairKp : 0) +
    (o.waffe ? waffenRegel(o.waffe.art, R).kp : 0)
  );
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
    jam: false,
    heli: false,
    gunTarget: null,
  };
}
