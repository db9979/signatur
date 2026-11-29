// Alle Zahlen des Spiels an einer Stelle (Vorlage Abschnitte 3–10). Die Simulation (sim/simulate.ts) prüft sie;
// Änderungen gegenüber der Vorlage sind hier mit „Sim:“ markiert und in Abschnitt 11 der Vorlage nachgetragen.
// Alle Funktionen bekommen die Regeln als Argument, damit die Simulation Varianten durchprobieren kann.

export const RULES = {
  version: 1,
  turns: 12,
  map: {
    cols: 9, // Spalten West–Ost
    rows: 13, // Reihen Nord–Süd (Hochformat, Handy zuerst)
    minPath: 15, // kürzester Weg Start → Ausgang in Hex (Sund mit zwei Landzungen)
    maxPath: 19,
  },
  /** Entdeckungsschwelle: 2W6 + Signatur − Entfernung ≥ Schwelle. Sim: 11/10/9 → 10/9/9 (Schwer wird über mehr Bedrohungen schwer) */
  threshold: { leicht: 10, normal: 9, schwer: 9 },
  speeds: { schleich: 1, marsch: 2, aeusserste: 3 },
  shallowLimit: true, // Sim: Äußerste Fahrt nur, wenn der ganze Weg im Tiefwasser liegt (Squat/Grundberührung)
  classes: {
    korvette: { name: "Korvette", hull: 6, kp: 3, radar: 3, ir: 3, akustik: 3, magnetik: 3, sicht: 2, flaFk: 4, decoys: 4 },
    fregatte: { name: "Fregatte", hull: 8, kp: 3, radar: 4, ir: 3, akustik: 2, magnetik: 3, sicht: 3, flaFk: 8, decoys: 6 },
  },
  speedMods: {
    schleich: { akustik: -1, ir: -1, radar: -1, sicht: 0 }, // Sim: kaum Kielwasser → Radar −1
    marsch: { akustik: 0, ir: 0, radar: 0, sicht: 0 },
    aeusserste: { akustik: 2, ir: 1, radar: 2, sicht: 1 }, // Sim: Bugwelle und Kielwasser auf dem Radar +2
  },
  emission: {
    frei: { abstrahlung: 5, ownRadar: 4 },
    begrenzt: { abstrahlung: 3, ownRadar: 1 },
    still: { abstrahlung: 1, ownRadar: 0 },
  },
  /** Lage: Winkel zwischen eigenem Kurs und Peilung zum Sensor */
  aspect: { bugMaxDeg: 30, breitMinDeg: 60, breitMaxDeg: 120, bug: -2, breit: 1 },
  irSuppression: { ir: -1, kp: 1 },
  degauss: { magnetik: -2, kp: 1 }, // nur vorbereitet: braucht Ausrüstung (Stufe 2)
  darken: { sicht: -1 }, // nur nachts
  night: { chance: 0.35, enemySicht: -2, ownSight: -1 },
  sig: { min: 1, max: 6 },
  ownSight: 2,
  // fixFrom: ab diesem Signaturwert liefert ein Peilsensor auch einen Ort; distFactor: Gewicht der Entfernung im Wurf.
  sensors: {
    // Sim: Küstenradar mit eigenem Empfänger – nutzt Radar oder Abstrahlung, je nachdem, was mehr verrät
    kuestenradar: { fixFrom: 99, distFactor: 1, sigs: ["radar", "abstrahlung"], range: 5, los: true, positional: true, emits: true },
    // Sim: Abstrahlung wird weit gehört (Reichweite 9, Entfernung zählt halb); freies Radar (5) lässt sich orten
    peilstation: { fixFrom: 5, distFactor: 0.5, sigs: ["abstrahlung"], range: 9, los: true, positional: false, emits: false },
    aufklaerer: { fixFrom: 99, distFactor: 1, sigs: ["radar", "sicht"], range: 4, los: false, positional: true, emits: true },
    uboot: { fixFrom: 99, distFactor: 1, sigs: ["akustik"], range: 4, los: true, positional: true, emits: false }, // Sim: 3 → 4
    batterie: { fixFrom: 99, distFactor: 1, sigs: [], range: 0, los: false, positional: true, emits: false },
  },
  aircraft: { fromTurn: 3, speed: 4 },
  uboot: { speed: 1, torpedoRange: 3, torpedoes: 2 }, // Sim: Torpedo 2 → 3 Hex
  battery: { range: 8, salvo: 3, salvos: 4 }, // Sim: Salve 2 → 3 Flugkörper
  chain: {
    sensorCap: 2, // höchster Stand allein durch Sensoren
    peilCap: 2, // Peilungen ohne Ort bringen höchstens bis hierher (Sim: 1 → 2)
    maxSensorSteps: 2, // mehrere Sensoren im selben Zug: bis zu 2 Schritte
    multiStage: true, // Sim: mehrere Sensoren treiben die Kette auch über „Verfolgen“ hinaus mehrere Schritte
    reportSameTurn: true, // Sim: Melden (2 → 3) geschieht automatisch im selben Zug
    reportCarries: true, // Sim: ab „Melden“ trägt eine frische Meldung (≤ reportMaxAge) die Kette einen Zug ohne Kontakt
    afterLaunch: 4, // Sim: nach dem Abschuss bleibt die Feuerlösung stehen (Stand 4)
    reportMaxAge: 1,
    interceptChance: 0.5, // Meldung wird abgefangen
  },
  haken: { minHex: 2, minTurnDeg: 120 },
  assignBreak: { minTurnDeg: 60 }, // Zuweisen brechen: Abstrahlung still + Kurswechsel
  esm: { rangeBonus: 2, noiseDeg: 4 },
  defense: {
    longMinDist: 8, // Warnzeit lang: eigenes Radar frei und Schütze ≥ 8 Hex (Sim: 6 → 8)
    shortMaxDist: 2, // Warnzeit kurz: Abstrahlung still oder Schütze < 3 Hex
    fla: 0.55,
    flaPerMissile: 2,
    // Sim: Täuschkörper 25 % + 15 % je Punkt unter 4 (statt 35 % + 8 % unter 5), höchstens 90 %, mindestens 0 %
    decoyBase: 0.25,
    decoyPerPoint: 0.15,
    decoyRef: 4,
    decoyMin: 0,
    decoyMax: 0.9,
    ciws: 0.45,
    radarSeekerShare: 0.7,
    torpedoEvade: 0.3,
  },
  damage: { missile: 3, torpedo: 5, mine: 4 },
  fire: { ir: 2, sicht: 1, fightKp: 2 },
  crippled: 1 / 3,
  score: { goal: 500, perTurnLeft: 30, perHull: 40, perQuietTurn: 20, perDefense: 5 },
  difficulty: {
    leicht: { base: ["kuestenradar", "peilstation", "uboot"], extra: ["kuestenradar", "aufklaerer"] },
    normal: { base: ["kuestenradar", "kuestenradar", "peilstation", "batterie", "uboot"], extra: ["aufklaerer"] },
    schwer: {
      base: ["kuestenradar", "kuestenradar", "kuestenradar", "peilstation", "batterie", "uboot", "aufklaerer"],
      extra: ["batterie", "uboot"],
    },
  },
  brief: { fixedFuzz: 1, batteryFuzz: 2, ubootFuzz: 2 },
};

export type Rules = typeof RULES;
