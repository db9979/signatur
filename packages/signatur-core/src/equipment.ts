// Ausrüstung vor dem Auslaufen (Vorlage Abschnitt 8): 10 Punkte, jede Ausrüstung höchstens einmal.
import type { Rules } from "./rules.ts";
import type { EquipKey, GameState, ShipState } from "./types.ts";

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
];

export function equipCost(list: EquipKey[], R: Rules): number {
  return list.reduce((s, k) => s + R.equipment.items[k].cost, 0);
}

export function validateEquipment(list: EquipKey[], R: Rules): string | null {
  if (new Set(list).size !== list.length) return "Jede Ausrüstung nur einmal.";
  if (list.some((k) => !EQUIP_KEYS.includes(k))) return "Unbekannte Ausrüstung.";
  if (equipCost(list, R) > R.equipment.points) return `Höchstens ${R.equipment.points} Punkte.`;
  return null;
}

export function hasEquip(ship: ShipState, k: EquipKey): boolean {
  return ship.equipment.includes(k);
}

/** Ausrüstung an Bord nehmen (nur vor dem ersten Zug). Liefert einen neuen Zustand. */
export function applyEquipment(input: GameState, list: EquipKey[], R: Rules): GameState {
  const err = validateEquipment(list, R);
  if (err) throw new Error(err);
  if (input.log.length) throw new Error("Ausrüstung nur vor dem Auslaufen.");
  const s = structuredClone(input);
  const c = R.classes[s.ship.cls];
  const sorted = EQUIP_KEYS.filter((k) => list.includes(k));
  s.ship.equipment = sorted;
  s.ship.flaFk = c.flaFk + (sorted.includes("flaPlus") ? R.equipment.flaPlus : 0);
  s.ship.decoys = c.decoys + (sorted.includes("tkPlus") ? R.equipment.tkPlus : 0);
  s.ship.heliUsed = false;
  s.equipped = true;
  return s;
}
