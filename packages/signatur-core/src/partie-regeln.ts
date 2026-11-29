// Mehrspieler (VORLAGE-MEHRSPIELER 3–5): Aufstellungskataloge (Jäger gegen Gejagten, U-Boot gegen U-Jäger),
// Befehlspunkte, Wertung, Zahlen für „Gemeinsam gegen die KI“.
// Startwerte aus der freigegebenen Vorlage (Abschnitt 9). Jede Änderung hier erhöht PARTIE.version – laufende Partien
// werden dann nachgerechnet (Abschnitt 7).
import type { Rules } from "./rules.ts";
import type { Difficulty, MissionKey, ShipClass, TheaterKey } from "./types.ts";

/** Mittel des Jägers (Katalog 3.1). Gleiche Schlüssel wie die Einheiten des Kerns. */
export type JagdMittel = "kuestenradar" | "peilstation" | "fischer" | "aufklaerer" | "schnellboot" | "batterie" | "uboot" | "minenfeld" | "horchkette" | "ujagdfregatte" | "ujagdheli";

/** Partie-Arten: Jäger gegen Gejagten (3), U-Boot gegen U-Jäger (4), Gemeinsam gegen die KI (5). */
export type PartieArt = "jagd" | "ujagd" | "gemeinsam";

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
/** Katalog „U-Boot gegen U-Jäger“ (Abschnitt 4). Gleiche Plätze und Punkte wie in 3.1, wo das Mittel dort vorkommt. */
export const UJAGD_KATALOG: readonly KatalogEintrag[] = [
  { art: "ujagdfregatte", name: "U-Jagd-Fregatte", punkte: 5, platz: "wasser", platzText: "Wasser" },
  { art: "ujagdheli", name: "U-Jagd-Hubschrauber", punkte: 4, platz: "land", platzText: "Land (Landeplatz), ab Zug 2 in der Luft" },
  { art: "aufklaerer", name: "Seefernaufklärer (Sonarbojen, Magnetsensor)", punkte: 3, platz: "rand", platzText: "Kartenrand, startet ab Zug 3" },
  { art: "horchkette", name: "Horchkette", punkte: 2, platz: "meeresboden", platzText: "Meeresboden (Tiefwasser), 4 Felder in Linie", felder: { min: 4, max: 4 } },
  { art: "minenfeld", name: "Minenfeld", punkte: 2, platz: "flach", platzText: "Flachwasser, bis 3 zusammenhängende Felder", felder: { min: 1, max: 3 } },
  { art: "kuestenradar", name: "Küstenradar", punkte: 2, platz: "kueste", platzText: "Land mit Sicht aufs Wasser (nur gegen Aufgetaucht/Mast)" },
];

/** Katalog einer Partie-Art (Gemeinsam: keiner, die Küste führt die KI). */
export function katalogDer(art: PartieArt): readonly KatalogEintrag[] {
  return art === "ujagd" ? UJAGD_KATALOG : art === "jagd" ? KATALOG : [];
}

export function mittelText(art: JagdMittel, R: Rules): string {
  const S = R.sensors;
  const U = R.units;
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
    case "ujagdfregatte":
      return `Fährt ${U.ujagdfregatte.speed} Hex, Passivsonar 4 Hex (Sprungschicht wirkt), Aktivsonar ${R.activeSonar.range} Hex – verrät sie aber. Torpedo/Wasserbomben ${U.ujagdfregatte.weaponRange} Hex (${U.ujagdfregatte.ammo}).`;
    case "ujagdheli":
      return `Ab Zug ${U.ujagdheli.fromTurn} in der Luft: springt bis ${U.ujagdheli.speed} Hex zu deinem Tauchpunkt, Tauchsonar 3 Hex, Leichttorpedo ${U.ujagdheli.weaponRange} Hex (${U.ujagdheli.ammo}).`;
  }
}

export function katalog(art: JagdMittel): KatalogEintrag {
  return (KATALOG.find((k) => k.art === art) ?? UJAGD_KATALOG.find((k) => k.art === art)) as KatalogEintrag;
}

/** Alle Mittel beider Kataloge (Eingabeprüfung; welches erlaubt ist, entscheidet der Katalog der Partie-Art). */
export const JAGD_MITTEL: readonly JagdMittel[] = [...new Set([...KATALOG, ...UJAGD_KATALOG].map((k) => k.art))];

/** Befehle des Jägers je Zug (3.2). */
export type JaegerBefehlArt = "sensor" | "bewegen" | "kurs" | "feuer" | "schein" | "bojen";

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
  version: 2, // Mehrspieler-Regeln; zusammen mit RULES.version als Regelversion je Partie gespeichert (2: 0.8.0)
  punkte: { leicht: 10, normal: 14, schwer: 18 } as Record<Difficulty, number>,
  hoechstGleiche: 2, // höchstens 2 gleiche Mittel
  abstandStart: 3, // Mindestabstand zum Startfeld des Gejagten
  hoechstMittel: 12,
  bp: 3, // Befehlspunkte je Zug
  kosten: { sensor: 0, bewegen: 1, kurs: 1, feuer: 1, schein: 2, bojen: 1 } as Record<JaegerBefehlArt, number>,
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
  // 0.8.0 U-Boot gegen U-Jäger (Abschnitt 4): das U-Boot gegen den eigenen Katalog
  ujagd: {
    schiffe: ["uboot"] as ShipClass[],
    schauplaetze: ["sund", "fjord", "inselkette", "kueste", "offen"] as TheaterKey[],
    missionen: ["durchbruch", "lauschposten"] as MissionKey[], // Küstengewässer: Durchbruch getaucht, Lauschposten
    missionenOffen: ["sperrlinie"] as MissionKey[], // Offene See: Durchbruch durch die Sperrlinie
    bewegbar: ["ujagdfregatte", "ujagdheli"] as JagdMittel[], // Fregatte fährt, Hubschrauber springt zum Tauchpunkt
    bojenVorrat: 2, // Bojenfelder je Seefernaufklärer und Partie
    bojenZuege: 3, // so viele Züge hört ein Bojenfeld (Zug des Abwurfs mitgezählt)
    bojenWeite: 2, // Abwurf höchstens so weit vom Aufklärer (er fliegt dorthin)
  },
  // 0.8.0 Gemeinsam gegen die KI (Abschnitt 5)
  gemeinsam: {
    schauplaetze: ["sund", "fjord", "inselkette", "kueste", "offen"] as TheaterKey[],
    geleitschutz: ["korvette", "fregatte"] as ShipClass[],
    partnerGeleit: ["uboot"] as ShipClass[], // Vorpostenjäger
    partnerDurchbruch: ["korvette", "fregatte", "uboot"] as ShipClass[],
    schirm: 2, // Fla-Schirm: höchstens so viele Hex zwischen den Schiffen (am Ende ihrer Wege)
    datenlink: 1, // Abstrahlung +1 für jedes Schiff, das den Datenlink schaltet
    halbe: 0.5, // nur einer am Ziel (Durchbruch zu zweit) oder Geleit nicht vollständig
    nachricht: 200, // Freitext höchstens so viele Zeichen
  },
} as const;

export function partieRegelVersion(rulesVersion: number): number {
  return rulesVersion * 1000 + PARTIE.version;
}
