// Reihenfolge der Kapitel: Die Nummer jedes Kapitels (und jeder Verweis „Kapitel N“) ergibt sich aus dieser Liste,
// damit ein neues Kapitel nicht alle Nummern von Hand verschiebt.
export const ORDNUNG = ["worum", "schnellstart", "tour", "signaturen", "haltung", "kette", "abwehr", "umwelt", "ausruestung", "waffen", "gegner", "schiffe", "missionen", "nachbesprechung", "modi", "konto", "mehrspieler", "taktik", "fragen", "glossar"] as const;
export type KapitelId = (typeof ORDNUNG)[number];

/** Nummer eines Kapitels (1 …). */
export function kap(id: KapitelId): number {
  return ORDNUNG.indexOf(id) + 1;
}
