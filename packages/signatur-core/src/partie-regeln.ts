// Mehrspieler „Jäger gegen Gejagten“ (VORLAGE-MEHRSPIELER 3): Aufstellungskatalog, Befehlspunkte, Wertung.
// Startwerte aus der freigegebenen Vorlage (Abschnitt 9). Jede Änderung hier erhöht PARTIE.version – laufende Partien
// werden dann nachgerechnet (Abschnitt 7).
import type { Rules } from "./rules.ts";
import type { Difficulty, MissionKey, ShipClass, TheaterKey } from "./types.ts";

/** Mittel des Jägers (Katalog 3.1). Gleiche Schlüssel wie die Einheiten des Kerns. */
export type JagdMittel = "kuestenradar" | "peilstation" | "fischer" | "aufklaerer" | "schnellboot" | "batterie" | "uboot" | "minenfeld" | "horchkette";

/** Wo ein Mittel stehen darf. */
export type Platz = "kueste" | "land" | "wasser" | "rand" | "tief" | "flach" | "meeresboden";

export interface KatalogEintrag {
  art: JagdMittel;
  name: string;
  punkte: number;
  platz: Platz;
  platzText: string;
  felder?: { min: number; max: number }; // Minenfeld 1–3 Felder, Horchkette genau 4 in Linie
}

export const KATALOG: readonly KatalogEintrag[] = [
  { art: "kuestenradar", name: "Küstenradar", punkte: 2, platz: "kueste", platzText: "Land mit Sicht aufs Wasser" },
  { art: "peilstation", name: "Peilstation", punkte: 1, platz: "land", platzText: "Land" },
  { art: "fischer", name: "Küstenfischer", punkte: 1, platz: "wasser", platzText: "Wasser, treibt" },
  { art: "aufklaerer", name: "Seefernaufklärer", punkte: 3, platz: "rand", platzText: "Kartenrand, startet ab Zug 3" },
  { art: "schnellboot", name: "Schnellboot", punkte: 3, platz: "wasser", platzText: "Wasser" },
  { art: "batterie", name: "Flugkörperbatterie", punkte: 4, platz: "land", platzText: "Land, verdeckt" },
  { art: "uboot", name: "U-Boot", punkte: 4, platz: "tief", platzText: "Tiefwasser" },
  { art: "minenfeld", name: "Minenfeld", punkte: 2, platz: "flach", platzText: "Flachwasser, bis 3 zusammenhängende Felder", felder: { min: 1, max: 3 } },
  { art: "horchkette", name: "Horchkette", punkte: 2, platz: "meeresboden", platzText: "Meeresboden (Tiefwasser), 4 Felder in Linie", felder: { min: 4, max: 4 } },
];

/** Kurze Wirkung für die Aufstellung, aus den Regeln. */
export function mittelText(art: JagdMittel, R: Rules): string {
  const S = R.sensors;
  switch (art) {
    case "kuestenradar":
      return `Sieht Radar und Abstrahlung ${S.kuestenradar.range} Hex weit; Land dazwischen schirmt ab. Sendet – kann gepeilt werden.`;
    case "peilstation":
      return `Hört Abstrahlung ${S.peilstation.range} Hex weit und peilt die Richtung; einen Ort nur bei starker Abstrahlung.`;
    case "fischer":
      return `Sieht ${S.fischer.range} Hex und meldet – nicht immer richtig. Treibt.`;
    case "aufklaerer":
      return `Ab Zug ${R.aircraft.fromTurn} in der Luft, fliegt ${R.aircraft.speed} Hex je Zug; Radar und Sicht ${S.aufklaerer.range} Hex. Den Kurs legst du fest.`;
    case "schnellboot":
      return `Fährt ${R.fastBoat.speed} Hex, sieht und ortet ${S.schnellboot.range} Hex, Flugkörper ${R.fastBoat.range} Hex (${R.fastBoat.salvos} Salven).`;
    case "batterie":
      return `Flugkörper bis ${R.battery.range} Hex (${R.battery.salvos} Salven) – nur auf Meldung und Feuerbefehl.`;
    case "uboot":
      return `Hört Akustik ${S.uboot.range} Hex, eigene Kette; Torpedo ${R.uboot.torpedoRange} Hex (${R.uboot.torpedoes}). Fährt ${R.uboot.speed} Hex im Tiefwasser.`;
    case "minenfeld":
      return "Zündet bei Magnetik oder Akustik. Darf nicht alle Wege sperren.";
    case "horchkette":
      return "Hört Akustik 2 Hex um ihre Mitte, ohne sich zu verraten.";
  }
}

export function katalog(art: JagdMittel): KatalogEintrag {
  return KATALOG.find((k) => k.art === art) as KatalogEintrag;
}

export const JAGD_MITTEL: readonly JagdMittel[] = KATALOG.map((k) => k.art);

/** Befehle des Jägers je Zug (3.2). */
export type JaegerBefehlArt = "sensor" | "bewegen" | "kurs" | "feuer" | "schein";

/** Vorlagen der Scheinmeldung: kommen beim Gejagten als abgefangene Meldung an. */
export type ScheinVorlage = "gemeldet" | "suche" | "entwarnung";
export type Richtung = "Norden" | "Osten" | "Süden" | "Westen";
export const RICHTUNGEN: readonly Richtung[] = ["Norden", "Osten", "Süden", "Westen"];

export const SCHEIN_VORLAGEN: Record<ScheinVorlage, { name: string; richtung: boolean }> = {
  gemeldet: { name: "Falscher Alarm: „Schiff gemeldet“", richtung: false },
  suche: { name: "Suchgruppe wird verlegt", richtung: true },
  entwarnung: { name: "Entwarnung: Suche eingestellt", richtung: false },
};

/** Text der Scheinmeldung beim Gejagten. „gemeldet“ gleicht wortgleich einer echten abgefangenen Meldung. */
export function scheinText(v: ScheinVorlage, r?: Richtung): string {
  if (v === "gemeldet") return "VORSICHT: Funkspruch abgefangen – jemand meldet ein Schiff in deinem Seegebiet.";
  if (v === "suche") return `VORSICHT: Funkspruch abgefangen – eine Suchgruppe wird nach ${r ?? "Norden"} verlegt.`;
  return "Funkspruch abgefangen – die Suche wird eingestellt, die Einheiten kehren zurück.";
}

export const PARTIE = {
  version: 1, // Mehrspieler-Regeln; zusammen mit RULES.version als Regelversion je Partie gespeichert
  punkte: { leicht: 10, normal: 14, schwer: 18 } as Record<Difficulty, number>,
  hoechstGleiche: 2, // höchstens 2 gleiche Mittel
  abstandStart: 3, // Mindestabstand zum Startfeld des Gejagten
  hoechstMittel: 12,
  bp: 3, // Befehlspunkte je Zug
  kosten: { sensor: 0, bewegen: 1, kurs: 1, feuer: 1, schein: 2 } as Record<JaegerBefehlArt, number>,
  feuerAbKette: 4,
  // Partien dieser Stufe (0.7.0): Schiffe gegen die Küste, Durchbruch in Küstengewässern
  schiffe: ["korvette", "fregatte"] as ShipClass[],
  schauplaetze: ["sund", "fjord", "inselkette", "kueste"] as TheaterKey[],
  missionen: ["durchbruch"] as MissionKey[],
  wertung: {
    sieg: 400, // Jäger: Versenkung oder Zeitablauf
    treffer: 120, // je Treffer auf das Schiff
    fruehProZug: 15, // frühe Kette: je Zug, den die erste Meldung (Kette 3) vor dem Ende lag
    gespart: 25, // je nicht verbrauchtem Aufstellungspunkt
    insLeere: 60, // Abzug je Salve auf einen falschen Ort
  },
  fehlerPeilung: 15, // Peilung der Peilstation beim Jäger: ± so viele Grad (deterministisch), auf 5° gerundet
} as const;

export function partieRegelVersion(rulesVersion: number): number {
  return rulesVersion * 1000 + PARTIE.version;
}
