// Eigenes U-Boot (Abschnitt 15.7): Tiefe statt Abstrahlung, Batterie, Schnorcheln, Tiefenwechsel, eigener Torpedo
// und Abwehr gegen Torpedos. Reine Funktionen; Signaturen über subSignatureParts (von signatureParts aufgerufen).
import type { Hex } from "./hex.ts";
import { dist } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { terrain } from "./map.ts";
import type { AttackRecord, Depth, Env, GameMap, GameState, Mark, Message, Orders, ShipState, SigKey, Speed, Threat } from "./types.ts";
import type { SigPart } from "./ship.ts";

export const DEPTHS: Depth[] = ["aufgetaucht", "sehrohr", "tief"];
export const DEPTH_NAMES: Record<Depth, string> = { aufgetaucht: "Aufgetaucht", sehrohr: "Sehrohrtiefe", tief: "Tief" };
const SPEEDS: Record<Speed, string> = { schleich: "Schleichfahrt", marsch: "Marschfahrt", aeusserste: "Äußerste Fahrt" };

export function isSub(ship: Pick<ShipState, "cls">): boolean {
  return ship.cls === "uboot";
}

/** Tiefe in diesem Zug (Befehl, sonst die bisherige). */
export function orderDepth(ship: ShipState, o: Orders): Depth {
  return o.depth ?? ship.depth ?? "sehrohr";
}

export function depthSteps(a: Depth, b: Depth): number {
  return Math.abs(DEPTHS.indexOf(a) - DEPTHS.indexOf(b));
}

/** „Tief“ nur über Tiefwasser und Engstelle. */
export function depthAllowedAt(m: GameMap, h: Hex, d: Depth): boolean {
  if (d !== "tief") return true;
  const t = terrain(m, h);
  return t === "tief" || t === "eng";
}

/** Geht der Tiefenwechsel durch die Sprungschicht (über ↔ unter)? */
export function crossesLayer(a: Depth, b: Depth, layer: boolean): boolean {
  return layer && (a === "tief") !== (b === "tief");
}

/** Hex Bewegung nach Abzug des Tiefenwechsels. */
export function subSteps(ship: ShipState, o: Orders, R: Rules): number {
  const from = ship.depth ?? "sehrohr";
  return Math.max(0, R.speeds[o.speed] - R.sub.depthCost * depthSteps(from, orderDepth(ship, o)));
}

/** Batterie nach dem Zug: getaucht Verbrauch nach Fahrstufe (liegen = Schleich), aufgetaucht oder schnorchelnd laden. */
export function batteryAfter(ship: ShipState, o: Orders, R: Rules): number {
  const d = orderDepth(ship, o);
  const max = ship.batteryMax ?? R.sub.battery;
  let b = ship.battery ?? max;
  if (d !== "aufgetaucht") b -= o.path.length ? R.sub.drain[o.speed] : R.sub.drain.schleich;
  if (d === "aufgetaucht" || (o.snorkel && d === "sehrohr")) b += R.sub.charge;
  return Math.min(max, b);
}

export function validateSubOrders(s: GameState, o: Orders, R: Rules): string | null {
  const ship = s.ship;
  const d = orderDepth(ship, o);
  if (o.path.length > subSteps(ship, o, R)) return "Tiefenwechsel kostet Bewegung: Weg zu lang.";
  const start = ship.depth ?? "sehrohr";
  if (!depthAllowedAt(s.map, ship.pos, d) && start !== d) return "Hier ist es zu flach für „Tief“.";
  for (const h of o.path) if (!depthAllowedAt(s.map, h, d)) return "Flachwasser verbietet „Tief“.";
  if (d !== "aufgetaucht" && o.emission !== "still") return "Getaucht ist Abstrahlung immer still.";
  if (o.snorkel && d !== "sehrohr") return "Schnorcheln nur auf Sehrohrtiefe.";
  if (batteryAfter(ship, o, R) < 0) return "Batterie leer: auftauchen oder schnorcheln.";
  if (o.jam || o.heli || o.gunTarget || o.degauss && !ship.equipment.includes("entmag")) return "Diese Maßnahme hat das U-Boot nicht.";
  if (o.torpedoTarget && !subTorpedoTargets(s, R).some((m) => m.id === o.torpedoTarget)) return "Kein Torpedoziel in Reichweite.";
  if (o.torpedoTarget && (ship.torpedoes ?? 0) <= 0) return "Keine Torpedos mehr.";
  return null;
}

/** Signaturen des U-Boots: Grundwerte je Tiefe; 0 = nicht erfassbar (tief: Radar, Sicht, IR, Abstrahlung). */
export function subSignatureParts(ship: ShipState, o: Orders, env: Env, R: Rules): Record<SigKey, SigPart> {
  const d = orderDepth(ship, o);
  const base = R.sub.depths[d];
  const sm = R.speedMods[o.speed];
  const up = d === "aufgetaucht";
  const has = (k: ShipState["equipment"][number]) => ship.equipment.includes(k);
  const snork = !!o.snorkel && d === "sehrohr";
  const quietSnork = snork && has("ubSchnorchel");
  const fire = ship.fire && !o.fightFire && up;
  const torpedo = !!o.torpedoTarget;
  const W = R.weather;
  const sl = SPEEDS[o.speed];
  const parts = {} as Record<SigKey, SigPart>;
  const mk = (k: SigKey, b: number, mods: { label: string; delta: number }[], envs: { label: string; delta: number }[] = []) => {
    const real = mods.filter((m) => m.delta !== 0);
    const envMods = envs.filter((m) => m.delta !== 0);
    const weather = envMods.reduce((a, m) => a + m.delta, 0);
    const value = b <= 0 ? 0 : Math.max(R.sig.min, Math.min(R.sig.max, b + real.reduce((a, m) => a + m.delta, 0) + weather));
    parts[k] = { base: b, mods: b <= 0 ? [] : real, weather: b <= 0 ? 0 : weather, envMods: b <= 0 ? [] : envMods, value };
  };
  mk(
    "radar",
    base.radar,
    [
      { label: sl, delta: up ? sm.radar : 0 },
      { label: "Schnorchel", delta: snork && !quietSnork ? R.sub.snorkel.radar : 0 },
    ],
    [{ label: "Seegang", delta: env.weather === "seegang" ? W.seegang.radar : 0 }],
  );
  mk(
    "ir",
    base.ir,
    [
      { label: sl, delta: up ? sm.ir : 0 },
      { label: "Schnorchel", delta: snork && !quietSnork ? R.sub.snorkel.ir : 0 },
      { label: "Feuer an Bord", delta: fire ? R.fire.ir : 0 },
    ],
    [{ label: "Dunst", delta: env.weather === "dunst" ? W.dunst.ir : 0 }],
  );
  mk(
    "akustik",
    base.akustik,
    [
      { label: sl, delta: sm.akustik },
      { label: "Schallschluckende Beschichtung", delta: has("ubAnechoic") ? R.sub.anechoic : 0 },
      { label: "Schnorchel (Diesel)", delta: snork ? R.sub.snorkel.akustik : 0 },
      { label: "Torpedoabschuss", delta: torpedo ? R.sub.torpedo.akustik : 0 },
    ],
    [{ label: "Seegang", delta: env.weather === "seegang" ? W.seegang.akustik : 0 }],
  );
  mk("magnetik", R.classes.uboot.magnetik, [{ label: "Entmagnetisierung", delta: o.degauss ? R.degauss.magnetik : 0 }]);
  mk(
    "sicht",
    base.sicht,
    [
      { label: sl, delta: up ? sm.sicht : 0 },
      { label: "Abdunkeln", delta: o.darken && env.night && up ? R.darken.sicht : 0 },
      { label: "Feuer an Bord", delta: fire ? R.fire.sicht : 0 },
    ],
    [
      { label: "Nacht", delta: env.night ? R.night.enemySicht : 0 },
      { label: "Dunst", delta: env.weather === "dunst" ? W.dunst.sicht : 0 },
    ],
  );
  const em = up ? R.emission[o.emission].abstrahlung : d === "sehrohr" ? R.emission.still.abstrahlung : 0;
  parts.abstrahlung = { base: em, mods: [], weather: 0, envMods: [], value: em };
  return parts;
}

/** Ziele für den eigenen Torpedo: eigene Ortungen von Überwasserzielen aus dem letzten Zug in Reichweite. */
export function subTorpedoTargets(s: GameState, R: Rules): Mark[] {
  return s.marks.filter(
    (m) =>
      m.threatId &&
      (m.kind === "schnellboot" || m.variant === "ujagdfregatte" || m.variant === "geleitzug" || m.variant === "zerstoerer") &&
      (m.source === "radar" || m.source === "sicht" || m.source === "sonar") &&
      m.turn >= s.turn - 1 &&
      dist(m.pos, s.ship.pos) <= R.sub.torpedo.range,
  );
}

/** Eigener Torpedo: Treffer versenkt das Ziel (Geleitzug: Auftrag), verrät aber den Ort an dessen Seite. */
export function fireOwnTorpedo(rng: Rng, s: GameState, o: Orders, R: Rules): { attack: AttackRecord; messages: Message[]; target: Threat | null } {
  const turn = s.turn;
  const mark = s.marks.find((m) => m.id === o.torpedoTarget);
  const t = mark?.threatId ? s.threats.find((x) => x.id === mark.threatId) : undefined;
  s.ship.torpedoes = Math.max(0, (s.ship.torpedoes ?? 0) - 1);
  const inRange = !!t && t.alive && dist(t.pos, s.ship.pos) <= R.sub.torpedo.range + 1;
  const p = t?.variant === "ujagdfregatte" || t?.variant === "zerstoerer" ? R.sub.torpedo.hitFregatte : R.sub.torpedo.hit;
  const hit = inRange && chance(rng, p);
  if (hit && t) t.alive = false;
  const name = t?.variant === "geleitzug" ? "Geleitzug" : t?.variant === "ujagdfregatte" ? "Fregatte" : t?.variant === "zerstoerer" ? "Zerstörer" : "Schnellboot";
  const line = !inRange ? `Torpedo: ${name} nicht mehr in Reichweite – Fehlschuss.` : hit ? `Torpedo: Treffer auf ${name}!` : `Torpedo: ${name} verfehlt (${Math.round(p * 100)} %).`;
  return {
    attack: { turn, by: "spieler", kind: "torpedo", count: 1, hits: hit ? 1 : 0, lines: [line, "Abschussgeräusch verrät deinen Ort."], target: t?.id },
    messages: [
      { turn, level: hit ? "info" : "vorsicht", text: line },
      { turn, level: "vorsicht", text: `Abschuss gehört: Akustik +${R.sub.torpedo.akustik}, die Küste kennt jetzt deinen Ort.` },
    ],
    target: t ?? null,
  };
}

/** Ausweichchance des U-Boots gegen einen Torpedo (Äußerste Fahrt, Geräuschtäuschkörper, Wechsel durch die Schicht). */
export function subEvadeChance(fullSpeed: boolean, gtk: boolean, layerCross: boolean, R: Rules): number {
  const e = R.sub.evade;
  return Math.min(e.max, (fullSpeed ? e.aeusserste : 0) + (gtk ? e.gtk : 0) + (layerCross ? e.layer : 0));
}

export function subTorpedoDefense(rng: Rng, ship: ShipState, fullSpeed: boolean, layerCross: boolean, R: Rules): { hit: boolean; line: string; p: number } {
  const gtk = (ship.noiseDecoys ?? 0) > 0;
  if (gtk) {
    ship.noiseDecoys = (ship.noiseDecoys ?? 0) - 1;
    ship.defenseUsed++;
  }
  const p = subEvadeChance(fullSpeed, gtk, layerCross, R);
  const how = [fullSpeed ? "Ausweichen" : "", gtk ? "Geräuschtäuschkörper" : "", layerCross ? "Wechsel durch die Sprungschicht" : ""].filter(Boolean).join(", ");
  if (p > 0 && chance(rng, p)) return { hit: false, line: `${how}: Torpedo verliert dich (${Math.round(p * 100)} %).`, p };
  return { hit: true, line: `Torpedotreffer! (Abwehr ${Math.round(p * 100)} %)`, p };
}
