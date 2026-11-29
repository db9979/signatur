// Feste Startwerte für Einführung und Testszenen. Sie hängen an der Gegner-KI: ändert sich der Kern, prüft
// test/szenen.test.ts, ob sie noch zeigen, was sie zeigen sollen (sonst neue Startwerte suchen).

/** Einführung (Korvette, Leicht, Sund): nach dem ersten Zug Richtung Norden tastet ein Sensor – die Warnung erscheint. */
export const INTRO_SEED = "Einfahrt-393";

/** Anflug-Szene (Fregatte, Normal, Sund): mit Äußerster Fahrt und freiem Radar kommt nachts ein Flugkörperanflug mit Abwehr. */
export const ANFLUG_SEED = "Brandung-108";

/** Haupt-Durchspieltest (Korvette, Normal, Sund): Dunst, später Überreichweite, Lagebrief mit einem Fehler. */
export const FAHRT_SEED = "Kimm-146";

/** Feste Ausrüstung der Einführung. */
export const INTRO_EQUIP: ("ram" | "entkopplung" | "abgas" | "tkPlus")[] = ["ram", "entkopplung", "abgas", "tkPlus"];
