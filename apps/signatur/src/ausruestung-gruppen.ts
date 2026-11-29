// Gruppen der Ausrüstungsseite. Jeder Posten aus equipKeysFor(Schiff) muss in genau einer Gruppe stehen (Test).
import type { EquipKey } from "./core.ts";

export const SHIP_GROUPS: { title: string; keys: EquipKey[] }[] = [
  { title: "Signatur dauerhaft senken", keys: ["ram", "abgas", "entkopplung"] },
  { title: "Maßnahmen freischalten", keys: ["entmag", "stoer", "heli"] },
  { title: "Abwehr und Sensoren", keys: ["flaPlus", "tkPlus", "schlepptk", "schleppsonar", "minensonar"] },
  { title: "Eigene Waffen", keys: ["seeziel", "ujagd"] },
];

export const SUB_GROUPS: { title: string; keys: EquipKey[] }[] = [
  { title: "Leiser werden", keys: ["ubAnechoic", "ubSchnorchel", "entmag"] },
  { title: "Ausdauer und Gehör", keys: ["ubBatterie", "ubAntenne"] },
  { title: "Waffen und Abwehr", keys: ["ubTorpedo", "ubGtk", "ubMinen"] },
];
