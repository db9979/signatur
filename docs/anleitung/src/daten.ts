// Zahlen und Namen für die Kapitel: alles aus dem Spielkern (RULES, Namen, Einheiten) oder aus daten.json
// (skripte/daten.mjs rechnet Kartengrößen und Zugzahlen aus echten Karten). Nichts davon wird abgeschrieben.
import pkg from "../../../package.json";
import daten from "./generiert/daten.json";
import { RULES, SIG_NAMES, SIG_KEYS, SPEED_NAMES, THEATER_KEYS, MISSION_KEYS, THREAT_NAMES, VARIANT_NAMES, AWARDS, decoyChance, equipKeysFor, DEPTH_NAMES } from "../../../apps/signatur/src/core.ts";
import type { Difficulty, EquipKey, MissionKey, ShipClass, SigKey, TheaterKey, UnitKey } from "../../../apps/signatur/src/core.ts";
export { unitInfo, ALL_UNITS } from "../../../apps/signatur/src/lage/einheiten.ts";

declare const __ANLEITUNG_DATUM__: string;

export const R = RULES;
export const VERSION: string = pkg.version;
export const DATUM = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", day: "numeric", month: "long", year: "numeric" }).format(new Date(__ANLEITUNG_DATUM__));
export { SIG_NAMES, SIG_KEYS, SPEED_NAMES, THEATER_KEYS, MISSION_KEYS, THREAT_NAMES, VARIANT_NAMES, AWARDS, decoyChance, equipKeysFor, DEPTH_NAMES };
export type { Difficulty, EquipKey, MissionKey, ShipClass, SigKey, TheaterKey, UnitKey };

/** Prozent ohne Nachkommastellen, mit schmalem Abstand wie im Spiel: „35 %“. */
export const pct = (p: number) => `${Math.round(p * 100)} %`;
/** Vorzeichen wie im Spiel: „+2“, „−1“, „±0“. */
export const sgn = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0");
/** Zahl als Wort bis zwölf (für Fließtext). */
const WORTE = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];
export const wort = (n: number) => WORTE[n] ?? String(n);

export const SCHIFFE: ShipClass[] = ["korvette", "fregatte", "uboot"];
export const STUFEN: Difficulty[] = ["leicht", "normal", "schwer"];
export const STUFE_NAMEN: Record<Difficulty, string> = { leicht: "Leicht", normal: "Normal", schwer: "Schwer" };
export const missionName = (k: MissionKey) => R.missions[k].name;
export const theaterName = (k: TheaterKey) => R.theaters[k].name;
export const unitName = (k: UnitKey) => (VARIANT_NAMES as Record<string, string>)[k] ?? (THREAT_NAMES as Record<string, string>)[k] ?? k;

export interface Feld {
  cls: ShipClass;
  theater: TheaterKey;
  mission: MissionKey;
  cols: number;
  rows: number;
  minTurns: number;
  maxTurns: number;
  schwelle: Record<Difficulty, number>;
}
export const FELDER = daten.felder as Feld[];
export const TAEUSCH = daten.taeusch as { sig: number; p: number }[];

/** Felder einer Mission (alle Schiffe, alle Schauplätze). */
export const felderVon = (m: MissionKey) => FELDER.filter((f) => f.mission === m);
/** „12“ oder „12–14“. */
export const spanne = (a: number, b: number) => (a === b ? String(a) : `${a}–${b}`);

/** Wer darf welche Mission? „Korvette, Fregatte“ */
export function schiffeFuer(m: MissionKey): string {
  return SCHIFFE.filter((c) => R.missionsFor[c].includes(m)).map((c) => R.classes[c].name).join(", ");
}
export function orteFuer(m: MissionKey): string {
  return THEATER_KEYS.filter((t) => R.missionsAt[t].includes(m)).map(theaterName).join(", ");
}

/** Signaturwert, mit dem eine Klasse in einer Haltung startet (ohne Lage, Umwelt, Ausrüstung). */
export function grundwert(cls: ShipClass, k: SigKey): number | null {
  if (k === "abstrahlung") return null;
  return R.classes[cls][k];
}

/** Glossar aus docs/GLOSSAR.md (skripte/daten.mjs liest es beim Bau der Anleitung). */
export const GLOSSAR = daten.glossar as { abschnitt: string; eintraege: { begriff: string; bedeutung: string }[] }[];
/** Zahlen des Servers (Partien, Fehlerberichte, Überwachung), aus apps/server gelesen. */
export const SERVER = daten.server as { hoechstPartien: number; einladungTage: number; fristen: number[]; fehlerTage: number; sicherungMaxH: number };
export { PARTIE, KATALOG, UJAGD_KATALOG, SCHEIN_VORLAGEN, NACHRICHT_VORLAGEN, mittelText } from "../../../apps/signatur/src/core.ts";
export { KURZ, KURZ_KEYS } from "../../../apps/signatur/src/einfuehrungen.ts";
export { NEU } from "../../../apps/signatur/src/neu.ts";
