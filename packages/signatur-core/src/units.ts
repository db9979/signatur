// Einheiten der Gegenseite (Stufe 3): Name, Marke, Sensorkanäle, Waffen. Neue Gegner tragen einen alten ThreatType
// (für die Anzeige) und eine Variante (für die Regeln). Alle Regelabfragen gehen über unitKey().
import type { Rules } from "./rules.ts";
import type { Channel } from "./rules3.ts";
import type { Depth, Threat, ThreatType, ThreatVariant, UnitKey } from "./types.ts";
import { MARK_LABELS, THREAT_NAMES } from "./threats.ts";

export const VARIANT_TYPES: Record<ThreatVariant, ThreatType> = {
  ujagdheli: "aufklaerer",
  ujagdfregatte: "schnellboot",
  horchkette: "peilstation",
  geleitzug: "schnellboot",
  satellit: "aufklaerer",
  zerstoerer: "schnellboot",
  funkpeil: "peilstation",
  handel: "fischer",
};

export const VARIANT_NAMES: Record<ThreatVariant, string> = {
  ujagdheli: "U-Jagd-Hubschrauber",
  ujagdfregatte: "U-Jagd-Fregatte",
  horchkette: "Horchkette",
  geleitzug: "Geleitzug",
  satellit: "Aufklärungssatellit",
  zerstoerer: "Zerstörer",
  funkpeil: "Funkpeilstelle",
  handel: "Handelsschiff",
};

export const VARIANT_LABELS: Record<ThreatVariant, string> = {
  ujagdheli: "Hubschrauber?",
  ujagdfregatte: "Fregatte?",
  horchkette: "Horchkette?",
  geleitzug: "Geleitzug",
  satellit: "Satellit",
  zerstoerer: "Zerstörer?",
  funkpeil: "Funkpeilstelle?",
  handel: "Handelsschiff?",
};

const VARIANTS = Object.keys(VARIANT_TYPES) as ThreatVariant[];

export function isVariant(k: string): k is ThreatVariant {
  return (VARIANTS as string[]).includes(k);
}

export function unitKey(t: { type: ThreatType; variant?: ThreatVariant }): UnitKey {
  return t.variant ?? t.type;
}

/** Typ und Variante zu einem Einheitenschlüssel. */
export function splitUnit(k: UnitKey): { type: ThreatType; variant?: ThreatVariant } {
  return isVariant(k) ? { type: VARIANT_TYPES[k], variant: k } : { type: k };
}

/** Name einer Bedrohung (auch neue Gegner). */
export function threatName(t: { type: ThreatType; variant?: ThreatVariant }): string {
  return t.variant ? VARIANT_NAMES[t.variant] : THREAT_NAMES[t.type];
}

/** Beschriftung einer Verdachtsmarke. */
export function markLabel(m: { kind?: ThreatType; type?: ThreatType; variant?: ThreatVariant }): string {
  return m.variant ? VARIANT_LABELS[m.variant] : MARK_LABELS[(m.kind ?? m.type) as ThreatType];
}

/** Ist die Einheit ein Flugzeug (fliegt über Land, kein Sonar des U-Boots hört es)? */
export function isAir(t: { type: ThreatType; variant?: ThreatVariant }): boolean {
  return t.type === "aufklaerer";
}

/** Fährt die Einheit auf dem Wasser (Sonar hört sie, Bordgeschütz/Torpedo trifft sie)? */
export function isSurfaceShip(t: { type: ThreatType; variant?: ThreatVariant }): boolean {
  return t.type === "schnellboot" || t.type === "fischer";
}

/** Sensorkanäle einer Einheit gegen ein Schiff (sub=false) oder das U-Boot (sub=true). */
export function channels(t: Threat, sub: boolean, R: Rules): Channel[] {
  const k = unitKey(t);
  if (sub) {
    const list = (R.subSensors as Record<string, Channel[]>)[k];
    if (list) return list;
  } else {
    const list = (R.surfaceSensors as Record<string, Channel[]>)[k];
    if (list) return list;
  }
  if (isVariant(k)) return [];
  const s = R.sensors[k];
  return (s.sigs as Channel["sig"][]).map((sig) => ({ sig, range: s.range, los: s.los, label: sig, distFactor: s.distFactor }));
}

/** Liefert ein Kontakt dieser Einheit einen Ort? Peilstationen nur ab fixFrom, Funkpeilung nie. */
export function unitPositional(k: UnitKey, value: number, R: Rules): boolean {
  if (k === "funkpeil") return value >= R.sensors.peilstation.fixFrom;
  if (isVariant(k)) return true;
  const s = R.sensors[k];
  return s.positional || value >= s.fixFrom;
}

export type WeaponKind = "flugkoerper" | "torpedo" | "leicht" | "schwer";

/** Waffe einer Einheit gegen das Ziel (U-Boot oder Schiff, U-Boot-Tiefe); null = kann nicht wirken. */
export function weaponOf(t: Threat, sub: boolean, depth: Depth | undefined, R: Rules): { kind: WeaponKind; range: number } | null {
  const k = unitKey(t);
  const surfaced = !sub || depth === "aufgetaucht";
  switch (k) {
    case "batterie":
      return surfaced ? { kind: "flugkoerper", range: R.battery.range } : null;
    case "schnellboot":
      return surfaced ? { kind: "flugkoerper", range: R.fastBoat.range } : null;
    case "zerstoerer":
      // Sim: gegen ein aufgetauchtes U-Boot schießt der Zerstörer Flugkörper
      return sub && !surfaced ? { kind: "schwer", range: R.units.zerstoerer.asw } : { kind: "flugkoerper", range: R.units.zerstoerer.missileRange };
    case "uboot":
      return sub ? { kind: "schwer", range: R.uboot.torpedoRange } : { kind: "torpedo", range: R.uboot.torpedoRange };
    case "ujagdfregatte":
      return sub ? { kind: "schwer", range: R.units.ujagdfregatte.weaponRange } : null;
    case "ujagdheli":
      return sub ? { kind: "leicht", range: R.units.ujagdheli.weaponRange } : null;
    case "aufklaerer":
      return sub ? { kind: "leicht", range: R.units.ujagdheli.weaponRange } : null;
    default:
      return null;
  }
}

/** Anfangsvorrat an Salven/Torpedos. */
export function startAmmo(k: UnitKey, sub: boolean, R: Rules): number {
  switch (k) {
    case "batterie":
      return R.battery.salvos;
    case "uboot":
      return R.uboot.torpedoes;
    case "schnellboot":
      return R.fastBoat.salvos;
    case "zerstoerer":
      return R.units.zerstoerer.ammo;
    case "ujagdfregatte":
      return R.units.ujagdfregatte.ammo;
    case "ujagdheli":
      return R.units.ujagdheli.ammo;
    case "aufklaerer":
      return sub ? 2 : 0;
    default:
      return 0;
  }
}

/** Bewegung je Zug. */
export function unitSpeed(t: Threat, open: boolean, R: Rules): number {
  switch (unitKey(t)) {
    case "aufklaerer":
      return open ? R.open.aircraftSpeed : R.aircraft.speed;
    case "ujagdheli":
      return R.units.ujagdheli.speed;
    case "schnellboot":
      return R.fastBoat.speed;
    case "ujagdfregatte":
      return R.units.ujagdfregatte.speed;
    case "zerstoerer":
      return R.units.zerstoerer.speed;
    case "geleitzug":
      return R.units.geleitzug.speed;
    case "uboot":
      return R.uboot.speed;
    case "fischer":
    case "handel":
      return 1;
    default:
      return 0;
  }
}

/** Sensoren, die das Schiffsradar nutzen (Überreichweite, Störsender). */
export function usesRadar(t: Threat, R: Rules): boolean {
  const k = unitKey(t);
  return (R.radarSensors as string[]).includes(k) || k === "ujagdheli" || k === "ujagdfregatte" || k === "zerstoerer";
}
