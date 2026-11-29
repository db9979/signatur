// Zahlen der Stufe 3 (Abschnitt 15): Missionen, Schauplätze, Gegner-KI, Feldzug, eigenes U-Boot. Werden in RULES
// eingemischt (rules.ts), damit alle Funktionen weiter nur `R` bekommen. Änderungen durch die Simulation: „Sim:“.

import type { Difficulty, MissionKey, ShipClass, SigKey, TheaterKey, UnitKey } from "./types.ts";

/** Ein Sensorkanal: eine Signatur mit eigener Reichweite. surfaceSonar: Sprungschicht wirkt (Überwasser-Sonar). */
export interface Channel {
  sig: SigKey;
  range: number;
  los: boolean;
  label: string;
  distFactor?: number;
  surfaceSonar?: boolean;
  mod?: number; // Aufschlag auf den Signaturwert (MAD und Sonarbojen sind unschärfer)
  minValue?: number; // wirkt erst ab diesem Signaturwert (Funkpeilung: nur freie Abstrahlung)
  datum?: boolean; // wirkt nur auf einen Verdacht: die Seite hat eine Ortung aus den letzten 2 Zügen (Bojen, MAD)
}

const ch = (list: Channel[]): Channel[] => list;
const units = (list: UnitKey[]): UnitKey[] => list;

export const STUFE3 = {
  // Missionen (15.2): Zuganzahl und Besonderheiten
  missions: {
    durchbruch: { name: "Durchbruch", turns: 12 },
    lauschposten: { name: "Lauschposten", turns: 14, quiet: 3, minDist: 7, maxDist: 9 },
    geleit: { name: "Geleit", turns: 14 },
    minenluecke: { name: "Minenlücke", turns: 12, gapHint: 0.6 },
    abfangen: { name: "Geleitzug abfangen", turns: 12 },
    sperrlinie: { name: "Durch die Sperrlinie", turns: 16 },
    treffpunkt: { name: "Treffpunkt mit Versorger", turns: 16, window: 3, minDist: 9, maxDist: 12 },
    // Sim: zeroNeed 2 → 1; der Fühlungshalter muss nach 3 Zügen abdrehen (Treibstoff), die Ablösung kommt 3 Züge später
    abschuetteln: { name: "Abschütteln", turns: 10, zeroNeed: 1, startChain: 2, shadowTurns: 3, reliefAfter: 3 },
  },
  /** Schwellen-Aufschlag je Mission, Schauplatz und Schiff (Stellschrauben der Simulation; + = schwerer zu finden). */
  thresholdMod: {
    // Sim: Lauschposten +1 (längere Fahrt, Stillliegen), Geleit +2 (zwei Ziele), Minenlücke +1, Abfangen +2, Treffpunkt +1, Abschütteln +3
    mission: { durchbruch: 0, lauschposten: 1, geleit: 2, minenluecke: 1, abfangen: 2, sperrlinie: 0, treffpunkt: 1, abschuetteln: 3 } as Record<MissionKey, number>,
    // Sim: Inselkette −1 (viele Wege machen es sonst zu leicht)
    theater: { sund: 0, fjord: 0, inselkette: -1, kueste: 0, offen: 0 } as Record<TheaterKey, number>,
    uboot: 1, // Sim: +1 (gegen das U-Boot arbeiten mehr Sensoren zusammen)
    // Sim: U-Boot je Schauplatz – Inselkette +1 (viel Flachwasser, kaum „Tief“), Küste −1, Offene See −2 (viel Tiefwasser)
    ubootTheater: { sund: 0, fjord: 0, inselkette: 1, kueste: -1, offen: -2 } as Record<TheaterKey, number>,
    /** Einzelne Felder (Schiffsart × Schauplatz × Mission), wo die allgemeinen Aufschläge nicht passen (Sim, 11.4). */
    special: [
      { cls: "schiff", theater: "inselkette", mission: "lauschposten", mod: 1 }, // Sim: Zielfeld oft zwischen den Riegeln, Rückweg lang
      { cls: "uboot", theater: "offen", mission: "abschuetteln", mod: 1 },
      { cls: "uboot", theater: "sund", mission: "abfangen", mod: -1 }, // Sim: vorher Vorsichtiger 71 %, Kluger 84 % – zu leicht
      { cls: "uboot", theater: "fjord", mission: "abfangen", mod: -1 }, // Sim: vorher 69 / 91 %
      { cls: "uboot", theater: "offen", mission: "treffpunkt", mod: -1 },
      // Sim 11.5 (Spieltest 0.6.0): Leicht mit Schiffen −1 – stures Geradeausfahren gab fast immer „Schatten“
      { cls: "schiff", difficulty: "leicht", mod: -1 }, // Sim: vorher 81 / 87 % // Sim: Frachter halten die Kette am Leben, gerade wenn das Boot tief ist
    ] as { cls?: "schiff" | "uboot"; theater?: TheaterKey; mission?: MissionKey; difficulty?: Difficulty; mod: number }[],
  },
  /** Zuganzahl: kürzester nötiger Weg ≈ pathShare der Marschreichweite (2 Hex je Zug), dazu feste Zusatzzüge
   *  (Lauschen). Sund/Durchbruch bleibt bei 12 Zügen. */
  turnRule: { pathShare: 0.7, min: 10, max: 22 },
  /** Erlaubte Missionen je Schiff (Geleit nicht für das U-Boot, Abfangen nur für das U-Boot). */
  missionsFor: {
    korvette: ["durchbruch", "lauschposten", "geleit", "minenluecke", "sperrlinie", "treffpunkt", "abschuetteln"],
    fregatte: ["durchbruch", "lauschposten", "geleit", "minenluecke", "sperrlinie", "treffpunkt", "abschuetteln"],
    uboot: ["durchbruch", "lauschposten", "minenluecke", "abfangen", "sperrlinie", "treffpunkt", "abschuetteln"],
  } as Record<ShipClass, MissionKey[]>,
  /** Erlaubte Missionen je Schauplatz. */
  missionsAt: {
    sund: ["durchbruch", "lauschposten", "geleit", "minenluecke", "abfangen"],
    fjord: ["durchbruch", "lauschposten", "geleit", "minenluecke", "abfangen"],
    inselkette: ["durchbruch", "lauschposten", "geleit", "minenluecke", "abfangen"],
    kueste: ["durchbruch", "lauschposten", "geleit", "minenluecke", "abfangen"],
    offen: ["sperrlinie", "treffpunkt", "abschuetteln", "geleit"],
  } as Record<TheaterKey, MissionKey[]>,
  // Versorger (3.1, Geleit)
  // Sim: Radar/Sicht 5 → 4, Nahbereich 0.3 → 0.45, Fla-FK des Schiffs schützen auch bei normaler Warnzeit
  escort: { hull: 7, speed: 2, radar: 4, ir: 3, akustik: 4, magnetik: 4, sicht: 4, abstrahlung: 1, ciws: 0.45, flaCover: 2, flaNormal: true },
  // Schauplätze (15.3): kürzester Weg und Sprungschicht-Wahrscheinlichkeit
  // Größe 9 × 13 (Sund) bzw. 11 × 15; U-Boot und Geleit vergrößern (mapSize). minPath/maxPath gelten für 9 × 13 und
  // wachsen mit der Reihenzahl.
  theaters: {
    sund: { name: "Sund", place: "Kalvarsund", cols: 9, rows: 13, minPath: 15, maxPath: 19, layer: 0.55 },
    fjord: { name: "Fjord", place: "Skarvfjord", cols: 11, rows: 15, minPath: 16, maxPath: 22, layer: 0.8 },
    inselkette: { name: "Inselkette", place: "Holmskär", cols: 11, rows: 15, minPath: 14, maxPath: 19, layer: 0.35 },
    kueste: { name: "Küste", place: "Brennvik", cols: 11, rows: 15, minPath: 14, maxPath: 19, layer: 0.55 },
    offen: { name: "Offene See", place: "Grauwasser", cols: 13, rows: 17, minPath: 16, maxPath: 22, layer: 0.6 },
  },
  /** Mindestgrößen: Geleit 11 × 15, U-Boot 13 × 17 (im Sund 11 × 15). */
  sizes: { geleit: { cols: 11, rows: 15 }, uboot: { cols: 13, rows: 17 }, ubootSund: { cols: 11, rows: 15 } },
  // Offene See (15.8): Deckung statt Land
  open: {
    fronts: 3, frontRadius: 1, rain: { radar: -1, sicht: -2, ir: -1, ownSight: -1 },
    freighters: 4, shadow: { radar: -1, sicht: -1, akustik: -1 }, decoyTrack: 0.5,
    soundZones: 3,
    satellite: { passes: 3, halfWidth: 1, radarNeedBonus: 0 },
    aircraftRange: 6, aircraftSpeed: 6,
  },
  // Gegner-KI (15.4)
  ai: { searchTurns: 3, circleDist: 1, lurk: true },
  // Neue Gegner (15.7): Kanäle je Signatur mit eigener Reichweite
  units: {
    ujagdheli: { speed: 4, fromTurn: 2, ammo: 2, weaponRange: 2 }, // Sim: Leichttorpedo 1 → 2 Hex
    ujagdfregatte: { speed: 2, ammo: 4, weaponRange: 3 },
    horchkette: { size: 3 },
    geleitzug: { speed: 2, akustik: 5, radar: 5, sicht: 5 },
    zerstoerer: { speed: 2, ammo: 3, salvo: 4, missileRange: 6, asw: 3 },
    satellit: {},
    funkpeil: { range: 20 },
    handel: { falseReport: 0.4 },
  },
  /** Sensorkanäle gegen das U-Boot (und für neue Gegner gegen Schiffe). surfaceSonar: Sprungschicht wirkt. */
  subSensors: {
    kuestenradar: ch([{ sig: "radar", range: 5, los: true, label: "Radar" }, { sig: "abstrahlung", range: 5, los: true, label: "Peilempfänger" }]),
    peilstation: ch([{ sig: "abstrahlung", range: 9, los: true, label: "Peilempfänger", distFactor: 0.5 }]),
    aufklaerer: ch([
      { sig: "radar", range: 4, los: false, label: "Radar" },
      { sig: "sicht", range: 4, los: false, label: "Sicht" },
      { sig: "akustik", range: 2, los: false, label: "Sonarbojen", mod: -1, datum: true }, // Sim: Bojen unschärfer, nur auf Verdacht
      { sig: "magnetik", range: 1, los: false, label: "MAD", mod: -2, datum: true }, // Sim: MAD nur im Überflug eines Verdachts
    ]),
    schnellboot: ch([{ sig: "sicht", range: 3, los: true, label: "Sicht" }, { sig: "radar", range: 3, los: true, label: "Radar" }]),
    fischer: ch([{ sig: "sicht", range: 2, los: true, label: "Sicht" }]),
    ujagdheli: ch([
      { sig: "akustik", range: 3, los: false, label: "Tauchsonar" },
      { sig: "radar", range: 3, los: false, label: "Radar" },
      { sig: "sicht", range: 3, los: false, label: "Sicht" },
    ]),
    ujagdfregatte: ch([
      { sig: "akustik", range: 4, los: true, label: "Passivsonar", surfaceSonar: true },
      { sig: "radar", range: 4, los: true, label: "Radar" },
      { sig: "sicht", range: 4, los: true, label: "Sicht" },
    ]),
    horchkette: ch([{ sig: "akustik", range: 2, los: true, label: "Horchkette" }]),
    geleitzug: ch([{ sig: "sicht", range: 2, los: true, label: "Sicht" }]),
    uboot: ch([{ sig: "akustik", range: 4, los: true, label: "Sonar" }]),
    satellit: ch([{ sig: "radar", range: 1, los: false, label: "Satellitenradar" }, { sig: "sicht", range: 1, los: false, label: "Satellitenoptik" }]),
    zerstoerer: ch([
      { sig: "akustik", range: 4, los: true, label: "Bugsonar", surfaceSonar: true },
      { sig: "radar", range: 5, los: true, label: "Radar" },
      { sig: "sicht", range: 4, los: true, label: "Sicht" },
    ]),
    funkpeil: ch([{ sig: "abstrahlung", range: 20, los: false, label: "Peilempfänger", distFactor: 0.25, minValue: 5 }]),
    handel: ch([{ sig: "sicht", range: 3, los: true, label: "Sicht" }]),
  },
  /** Gegen Überwasserschiffe: neue Gegner wie verwandte alte (Hubschrauber wie Aufklärer, Fregatte wie Schnellboot). */
  surfaceSensors: {
    ujagdheli: ch([{ sig: "radar", range: 4, los: false, label: "Radar" }, { sig: "sicht", range: 4, los: false, label: "Sicht" }]),
    ujagdfregatte: ch([
      { sig: "radar", range: 4, los: true, label: "Radar" },
      { sig: "sicht", range: 4, los: true, label: "Sicht" },
      { sig: "akustik", range: 4, los: true, label: "Passivsonar" },
    ]),
    horchkette: ch([{ sig: "akustik", range: 2, los: true, label: "Horchkette" }]),
    geleitzug: ch([{ sig: "sicht", range: 2, los: true, label: "Sicht" }]),
    satellit: ch([{ sig: "radar", range: 1, los: false, label: "Satellitenradar" }, { sig: "sicht", range: 1, los: false, label: "Satellitenoptik" }]),
    zerstoerer: ch([{ sig: "radar", range: 6, los: true, label: "Radar" }, { sig: "sicht", range: 4, los: true, label: "Sicht" }]),
    funkpeil: ch([{ sig: "abstrahlung", range: 20, los: false, label: "Peilempfänger", distFactor: 0.25, minValue: 5 }]),
    handel: ch([{ sig: "sicht", range: 3, los: true, label: "Sicht" }]),
  },
  /** Gegner auf offener See je Schwierigkeit und Schiff; Missionen fügen hinzu (Sperrlinie: Horchkette, U-Boote). */
  openDifficulty: {
    // Sim: Leicht – Zerstörer in jeder zweiten Lage (vorher jeder vierten; ohne ihn fehlt ein Schütze: Rennfahrer 82–86 %)
    leicht: { base: units(["satellit", "aufklaerer", "funkpeil", "handel"]), extra: units(["zerstoerer"]) },
    normal: { base: units(["satellit", "aufklaerer", "funkpeil", "handel", "zerstoerer"]), extra: units(["uboot", "aufklaerer", "handel"]) },
    schwer: {
      base: units(["satellit", "satellit", "aufklaerer", "funkpeil", "handel", "zerstoerer", "uboot"]),
      extra: units(["aufklaerer", "zerstoerer", "uboot"]),
    },
  },
  // Sim: Funkpeilung auch gegen das U-Boot (hört nur freie Abstrahlung – also nur das aufgetauchte Boot mit Radar)
  openSubDifficulty: {
    leicht: { base: units(["satellit", "aufklaerer", "zerstoerer", "funkpeil"]), extra: units(["handel", "uboot"]) },
    normal: { base: units(["satellit", "aufklaerer", "zerstoerer", "uboot", "funkpeil"]), extra: units(["aufklaerer", "handel", "horchkette"]) },
    schwer: { base: units(["satellit", "aufklaerer", "aufklaerer", "zerstoerer", "uboot", "uboot", "funkpeil"]), extra: units(["zerstoerer", "horchkette"]) },
  },
  /** Aktivsonar der Fregatte (und des Hubschraubers): Wert nach Tiefe statt Akustik. */
  activeSonar: { range: 4, aufgetaucht: 5, sehrohr: 4, tief: 3, unterSchicht: 1, heardAt: 8 }, // Sim: 6/5/4/2 → 5/4/3/1
  // Eigenes U-Boot (15.7)
  sub: {
    depths: {
      aufgetaucht: { radar: 4, sicht: 3, ir: 3, akustik: 4 },
      // Sim: Akustik getaucht 2 → 3 (E-Motor und Strömung), sonst liegt sie schon bei Marschfahrt am Boden der Skala
      // und Fahrt, Tiefe und Schicht machen keinen Unterschied
      sehrohr: { radar: 1, sicht: 1, ir: 1, akustik: 3 },
      tief: { radar: 0, sicht: 0, ir: 0, akustik: 3 }, // 0 = nicht erfassbar
    },
    depthCost: 1, // Hex Bewegung je Tiefenstufe
    battery: 20,
    batteryPlus: 8,
    drain: { schleich: 1, marsch: 2, aeusserste: 4 },
    charge: 6, // aufgetaucht (Diesel) und Schnorcheln
    snorkel: { kp: 1, akustik: 2, radar: 1, ir: 1 },
    layerAkustik: -2,
    torpedoes: 6,
    torpedoPlus: 3,
    torpedo: { kp: 2, range: 3, hit: 0.7, hitFregatte: 0.55, akustik: 2 },
    noiseDecoys: 0,
    gtkPlus: 3,
    evade: { aeusserste: 0.3, gtk: 0.35, layer: 0.3, max: 0.9 }, // Sim: Täuschkörper 0.4 → 0.35; Ausweichen nur getaucht
    damage: { leicht: 4, schwer: 5, mine: 4, missile: 3 }, // 0.6.0: Mine bleibt 4 (Rumpf 5 übersteht eine; mit 3 stieg Minenlücke Vorsichtiger auf 72–89 %) // Sim: 3/4 → 4/5 (ein Torpedotreffer ist fast immer das Ende)
    sonar: { range: 4, surfaced: 3, antenne: 2 },
    periscope: 2,
    anechoic: -1,
  },
  // Gegner je Schwierigkeit gegen das U-Boot (Variante statt Typ, wo nötig)
  subDifficulty: {
    // Sim: Flugkörperbatterie auch gegen das U-Boot (wirkt nur gegen Aufgetaucht – bestraft den Rennfahrer)
    leicht: { base: units(["kuestenradar", "peilstation", "aufklaerer", "ujagdfregatte"]), extra: units(["fischer", "minenfeld", "horchkette", "batterie"]) },
    normal: {
      base: units(["kuestenradar", "peilstation", "aufklaerer", "ujagdfregatte", "ujagdheli", "batterie"]),
      extra: units(["horchkette", "minenfeld", "schnellboot", "fischer"]),
    },
    schwer: {
      base: units(["kuestenradar", "kuestenradar", "peilstation", "aufklaerer", "ujagdfregatte", "ujagdheli", "horchkette", "batterie"]),
      extra: units(["ujagdfregatte", "minenfeld", "schnellboot"]),
    },
  },
  // Feldzug (15.5)
  campaign: {
    // Sim: 5–8 → 4–6 Fahrten. Ein Feldzug überlebt man nur, wenn man jede Fahrt übersteht (Produkt); bei 5–8 Fahrten
    // überstand der Vorsichtige kaum 1 von 10, der Kluge gut jeder Dritte – mit 4–6 Fahrten liegen beide im Ziel
    minLegs: 4,
    maxLegs: 6,
    points: { base: 3, success: 4, lotse: 1, schatten: 2 },
    costs: { hull: 1, fla: 2, decoy: 1, torpedo: 2, gtk: 1 }, // fla/torpedo: Stück je Werftpunkt
    // 0.7 Waffen (REGELN 15.5, 21): Nachladen höchstens bis zum vollen Vorrat; je angefangene `stueck` kosten `punkte`.
    // Nie teurer als Aus- und Wiedereinbau der Ausrüstung (Seeziel 3 P für 2, Leichttorpedos 2 P für 2, Minen 2 P für 3).
    reload: { seeziel: { stueck: 1, punkte: 1 }, ujagd: { stueck: 1, punkte: 1 }, minen: { stueck: 2, punkte: 1 } },
    bonus: { perSuccess: 200, survived: 300 },
  },
  daily: {
    epoch: "2026-01-01",
    classes: ["korvette", "fregatte", "uboot"] as ShipClass[],
    // Wochentag 0 = Sonntag
    difficulty: ["schwer", "leicht", "normal", "normal", "leicht", "normal", "schwer"] as Difficulty[],
    theaters: ["sund", "fjord", "inselkette", "kueste", "offen"] as TheaterKey[],
  },
};
