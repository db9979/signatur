// Alle Zahlen des Spiels an einer Stelle (Vorlage Abschnitte 3–10). Die Simulation (sim/simulate.ts) prüft sie;
// Änderungen gegenüber der Vorlage sind hier mit „Sim:“ markiert und in Abschnitt 11 der Vorlage nachgetragen.
// Alle Funktionen bekommen die Regeln als Argument, damit die Simulation Varianten durchprobieren kann.

import { STUFE3 } from "./rules3.ts";
import { STUFE6 } from "./rules6.ts";
import { WAFFEN } from "./rules-waffen.ts";

export const RULES = {
  version: 3, // Stufe 3: Missionen, Schauplätze, U-Boot (alte Spielstände werden verworfen)
  turns: 12,
  map: {
    cols: 9, // Spalten West–Ost
    rows: 13, // Reihen Nord–Süd (Hochformat, Handy zuerst)
    minPath: 15, // kürzester Weg Start → Ausgang in Hex (Sund mit zwei Landzungen)
    maxPath: 19,
  },
  /** Entdeckungsschwelle: 2W6 + Signatur − Entfernung ≥ Schwelle. Sim: 11/10/9 → 10/9/9 (Stufe 1) → 9/8/7 (Stufe 2:
   *  Ausrüstung senkt die Signaturen dauerhaft, also müssen die Sensoren schärfer werden) */
  threshold: { leicht: 9, normal: 8, schwer: 7 },
  speeds: { schleich: 1, marsch: 2, aeusserste: 3 },
  shallowLimit: true, // Sim: Äußerste Fahrt nur, wenn der ganze Weg im Tiefwasser liegt (Squat/Grundberührung)
  classes: {
    korvette: { name: "Korvette", hull: 6, kp: 3, radar: 3, ir: 3, akustik: 3, magnetik: 3, sicht: 2, flaFk: 4, decoys: 4 },
    fregatte: { name: "Fregatte", hull: 8, kp: 3, radar: 4, ir: 3, akustik: 2, magnetik: 3, sicht: 3, flaFk: 8, decoys: 6 },
    // Stufe 3: Werte aufgetaucht; getaucht gilt R.sub.depths (Abschnitt 15.7)
    uboot: { name: "U-Boot", hull: 5, kp: 3, radar: 4, ir: 3, akustik: 4, magnetik: 3, sicht: 3, flaFk: 0, decoys: 0 },
  },
  speedMods: {
    schleich: { akustik: -1, ir: -1, radar: -1, sicht: 0 }, // Sim: kaum Kielwasser → Radar −1
    marsch: { akustik: 0, ir: 0, radar: 0, sicht: 0 },
    aeusserste: { akustik: 2, ir: 1, radar: 2, sicht: 1 }, // Sim: Bugwelle und Kielwasser auf dem Radar +2
  },
  emission: {
    frei: { abstrahlung: 6, ownRadar: 4 }, // Sim: 5 → 6 (Stufe 2: freies Radar „leuchtet“, bestraft den Rennfahrer)
    begrenzt: { abstrahlung: 3, ownRadar: 1 },
    still: { abstrahlung: 1, ownRadar: 0 },
  },
  /** Lage: Winkel zwischen eigenem Kurs und Peilung zum Sensor */
  aspect: { bugMaxDeg: 30, breitMinDeg: 60, breitMaxDeg: 120, bug: -2, breit: 1 },
  irSuppression: { ir: -1, kp: 1 },
  degauss: { magnetik: -2, kp: 1 }, // braucht die Entmagnetisierungsanlage (Ausrüstung)
  darken: { sicht: -1 }, // nur nachts
  night: { chance: 0.35, enemySicht: -2, ownSight: -1 },
  // Umwelt (Vorlage 4): Wetter am Start, höchstens zwei Wechsel je Fahrt (Wetter oder Tag/Nacht)
  weather: {
    start: { klar: 0.5, dunst: 0.2, seegang: 0.15, ducting: 0.15 },
    changes: [0.3, 0.45, 0.25], // Wahrscheinlichkeit für 0, 1, 2 Wechsel
    changeFrom: 3, // frühester Wechsel ab Zug
    changeTo: 10,
    dayNightShare: 0.35, // Anteil der Wechsel, die Tag/Nacht umschalten (Dämmerung)
    dunst: { sicht: -1, ir: -1 },
    seegang: { radar: -1, akustik: -1, maxSpeed: "marsch" },
    ducting: { radarRange: 2 }, // für beide Seiten: Küstenradar, Aufklärer, Schnellboot, eigenes Radar
    forecastFuzz: 2, // Vorhersage: Zeitpunkt ±2 Züge
    forecastMiss: 0.2, // Vorhersage nennt mit 20 % das falsche Wetter („oder …“)
  },
  // Ausrüstung (Vorlage 8): 10 Punkte, jede höchstens einmal
  equipment: {
    points: 10,
    items: {
      ram: { name: "Radarabsorbierende Beschichtung", cost: 3, text: "Radar −1 dauerhaft" },
      abgas: { name: "Abgaskühlung", cost: 3, text: "IR −1 dauerhaft" },
      entkopplung: { name: "Schwingungsentkoppelte Maschinen", cost: 3, text: "Akustik −1 dauerhaft" },
      entmag: { name: "Entmagnetisierungsanlage", cost: 2, text: "ermöglicht Entmagnetisierung (Magnetik −2, 1 KP)" },
      flaPlus: { name: "Zusätzliche Flugabwehr-FK", cost: 2, text: "+4 Flugabwehr-FK" },
      tkPlus: { name: "Zusätzliche Täuschkörper", cost: 1, text: "+3 Salven Täuschkörper" },
      stoer: { name: "Störsender", cost: 2, text: "Stören: Kette −1 gegen Radarsensoren, Abstrahlung 6 (1 KP)" },
      schleppsonar: { name: "Schleppsonar", cost: 2, text: "ortet U-Boote bis 3 Hex bei Schleichfahrt" },
      schlepptk: { name: "Schlepptäuschkörper", cost: 1, text: "Torpedo-Ausweichen +35 %" },
      heli: { name: "Bordhubschrauber", cost: 3, text: "1× Aufklärung 4 Hex; im Startzug Radar +1, Sicht +1" },
      minensonar: { name: "Minenmeidesonar", cost: 2, text: "zeigt bei Schleich- oder Marschfahrt Minen in Nachbarfeldern" },
      ubAnechoic: { name: "Schallschluckende Beschichtung", cost: 3, text: "Akustik −1 dauerhaft" },
      ubBatterie: { name: "Zusatzbatterie", cost: 3, text: "Batterie +8" },
      ubGtk: { name: "Geräuschtäuschkörper", cost: 2, text: "+3 Täuschkörper gegen Torpedos (+40 % je Angriff)" },
      ubTorpedo: { name: "Zusätzliche Torpedos", cost: 1, text: "+3 Torpedos" },
      ubSchnorchel: { name: "Radararmer Schnorchel", cost: 2, text: "Schnorcheln ohne Radar- und IR-Aufschlag" },
      ubAntenne: { name: "Schleppantenne", cost: 2, text: "eigenes Sonar +2 Hex" },
      // 0.7 Waffen (REGELN 21)
      seeziel: { name: "Seezielflugkörper", cost: 3, text: "2 Seezielflugkörper gegen Schiffe bis 6 Hex (2 KP, sehr laut)" },
      ujagd: { name: "Leichttorpedos (U-Jagd)", cost: 2, text: "+2 Leichttorpedos gegen geortete U-Boote bis 3 Hex (Korvette: erst damit)" },
      ubMinen: { name: "Minen", cost: 2, text: "3 Minen zum Legen in Flachwasser und Engstellen (1 KP)" },
    },
    ram: { radar: -1 },
    abgas: { ir: -1 },
    entkopplung: { akustik: -1 },
    flaPlus: 4,
    tkPlus: 3,
    jam: { kp: 1, abstrahlung: 6, chain: -1 },
    towedSonar: { range: 3 },
    towedDecoy: 0.35,
    heli: { range: 4, radar: 1, sicht: 1, kp: 0 },
  },
  sig: { min: 1, max: 6 },
  ...STUFE3,
  ...STUFE6,
  ...WAFFEN,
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
    // Stufe 2 (Vorlage 5): Schnellboot sieht und ortet per Radar 3 Hex, Fischer sieht 2 Hex
    schnellboot: { fixFrom: 99, distFactor: 1, sigs: ["sicht", "radar"], range: 3, los: true, positional: true, emits: true },
    fischer: { fixFrom: 99, distFactor: 1, sigs: ["sicht"], range: 2, los: true, positional: true, emits: false },
    minenfeld: { fixFrom: 99, distFactor: 1, sigs: [], range: 0, los: false, positional: false, emits: false },
  },
  /** Sensoren, die das Radar des Schiffs nutzen (Überreichweite, Störsender). */
  radarSensors: ["kuestenradar", "aufklaerer", "schnellboot"],
  aircraft: { fromTurn: 3, speed: 4 },
  uboot: { speed: 1, torpedoRange: 3, torpedoes: 2 }, // Sim: Torpedo 2 → 3 Hex
  battery: { range: 8, salvo: 4, salvos: 4 }, // Sim: Salve 2 → 3 (Stufe 1) → 4 Flugkörper (Stufe 2)
  // Schnellboot: patrouilliert 2 Hex je Zug, mit Spur auf das Schiff zu; Flugkörper kurz 4 Hex
  fastBoat: { speed: 2, range: 4, salvo: 3, salvos: 3 }, // Sim: Salve 2 → 3, Vorrat 2 → 3 (Startwerte Stufe 2)
  fisher: { falseReport: 0.3, falseRadius: 2, drift: 0.3 },
  // Minen (Vorlage 7): Treffer bei Einfahrt, wenn 2W6 + max(Magnetik, Akustik) ≥ 9; je Feld höchstens ein Wurf je Zug
  mines: { need: 9, size: 3 },
  // Bordgeschütz (Vorlage 6.3): Schnellboot/Fischer ausschalten, verrät den Ort (Sicht +3)
  gun: { kp: 2, range: 3, hit: 0.75, sicht: 3 },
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
    // Sim: Täuschkörper 35 % + 25 % je Punkt unter 4 (Stufe 1: 25 % + 15 %; Vorlage 35 % + 8 % unter 5), 0–90 %
    decoyBase: 0.35,
    decoyPerPoint: 0.25,
    decoyRef: 4,
    decoyMin: 0,
    decoyMax: 0.9,
    ciws: 0.45,
    radarSeekerShare: 0.85, // Sim: 0.7 → 0.85 (Stufe 2: Radarsuchköpfe überwiegen)
    torpedoEvade: 0.3,
  },
  damage: { missile: 3, torpedo: 5, mine: 3 }, // 0.6.0 (Spieltest): Mine 4 → 3 – Korvette 6 → 3 statt 6 → 2 (sonst sofort nur Schleichfahrt)
  fire: { ir: 2, sicht: 1, fightKp: 2 },
  crippled: 1 / 3,
  score: { goal: 500, perTurnLeft: 30, perHull: 40, perQuietTurn: 20, perDefense: 5 },
  // Stufe 2: neu zusammengestellt (Vorlage 9: Leicht 3–4 ohne Batterie, Normal 5–6, Schwer 7–8); Sim: Schnellboot
  // fest in jeder Schwierigkeit (macht Leicht verlierbar), Normal mit zwei Küstenradaren
  difficulty: {
    leicht: { base: ["kuestenradar", "peilstation", "schnellboot"], extra: ["uboot", "fischer", "minenfeld"] },
    normal: {
      base: ["kuestenradar", "kuestenradar", "peilstation", "batterie", "schnellboot"],
      extra: ["uboot", "fischer", "minenfeld", "aufklaerer"],
    },
    schwer: {
      base: ["kuestenradar", "kuestenradar", "kuestenradar", "peilstation", "batterie", "uboot", "schnellboot"],
      extra: ["fischer", "minenfeld", "aufklaerer", "batterie"],
    },
  },
  // Lagebrief: Orte nur ungefähr; absichtliche Fehler je Schwierigkeit (fehlt oder zu viel)
  brief: { fixedFuzz: 1, batteryFuzz: 2, ubootFuzz: 2, mobileFuzz: 2, errors: { leicht: 0, normal: 1, schwer: 2 } },
};

export type Rules = typeof RULES;
