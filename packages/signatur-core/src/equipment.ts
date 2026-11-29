// Ausrüstung vor dem Auslaufen (Vorlage Abschnitt 8): 10 Punkte, jede Ausrüstung höchstens einmal.
import type { Rules } from "./rules.ts";
import type { EquipKey, GameState, ShipClass, ShipState } from "./types.ts";
import { minenNebenziel } from "./waffen-nebenziel.ts";

export const EQUIP_KEYS: EquipKey[] = [
  "ram",
  "abgas",
  "entkopplung",
  "entmag",
  "flaPlus",
  "tkPlus",
  "stoer",
  "schleppsonar",
  "schlepptk",
  "heli",
  "minensonar",
  "seeziel", // 0.7
  "ujagd", // 0.7
];

/** Ausrüstung des U-Boots (eigene Liste, Abschnitt 15.7). */
export const UBOOT_EQUIP_KEYS: EquipKey[] = ["ubAnechoic", "ubBatterie", "ubGtk", "ubTorpedo", "ubSchnorchel", "entmag", "ubAntenne", "ubMinen"];

/** Erlaubte Ausrüstung je Schiffsklasse. */
export function equipKeysFor(cls: ShipClass): EquipKey[] {
  return cls === "uboot" ? UBOOT_EQUIP_KEYS : EQUIP_KEYS;
}

export function equipCost(list: EquipKey[], R: Rules): number {
  return list.reduce((s, k) => s + R.equipment.items[k].cost, 0);
}

export function validateEquipment(list: EquipKey[], R: Rules, cls: ShipClass = "korvette"): string | null {
  if (new Set(list).size !== list.length) return "Jede Ausrüstung nur einmal.";
  if (list.some((k) => !equipKeysFor(cls).includes(k))) return "Unbekannte Ausrüstung.";
  if (equipCost(list, R) > R.equipment.points) return `Höchstens ${R.equipment.points} Punkte.`;
  return null;
}

export function hasEquip(ship: ShipState, k: EquipKey): boolean {
  return ship.equipment.includes(k);
}

/** Ausrüstung an Bord nehmen (nur vor dem ersten Zug). Liefert einen neuen Zustand. */
export function applyEquipment(input: GameState, list: EquipKey[], R: Rules): GameState {
  const err = validateEquipment(list, R, input.ship.cls);
  if (err) throw new Error(err);
  if (input.log.length) throw new Error("Ausrüstung nur vor dem Auslaufen.");
  const s = structuredClone(input);
  const c = R.classes[s.ship.cls];
  const sorted = equipKeysFor(s.ship.cls).filter((k) => list.includes(k));
  if (s.ship.cls === "uboot") {
    const has = (k: EquipKey) => sorted.includes(k);
    s.ship.equipment = sorted;
    s.ship.batteryMax = R.sub.battery + (has("ubBatterie") ? R.sub.batteryPlus : 0);
    s.ship.battery = s.ship.batteryMax;
    s.ship.torpedoes = R.sub.torpedoes + (has("ubTorpedo") ? R.sub.torpedoPlus : 0);
    s.ship.noiseDecoys = R.sub.noiseDecoys + (has("ubGtk") ? R.sub.gtkPlus : 0);
    s.ship.minen = has("ubMinen") ? R.waffen.minen.vorrat : 0;
    s.equipped = true;
    minenNebenziel(s, R);
    return s;
  }
  s.ship.equipment = sorted;
  s.ship.flaFk = c.flaFk + (sorted.includes("flaPlus") ? R.equipment.flaPlus : 0);
  s.ship.decoys = c.decoys + (sorted.includes("tkPlus") ? R.equipment.tkPlus : 0);
  s.ship.heliUsed = false;
  s.ship.seeziel = sorted.includes("seeziel") ? R.waffen.seeziel.vorrat : 0;
  s.ship.ujagd = (s.ship.cls === "fregatte" ? R.waffen.ujagd.fregatte : 0) + (sorted.includes("ujagd") ? R.waffen.ujagd.plus : 0);
  s.equipped = true;
  return s;
}
