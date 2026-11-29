// Zahlen für 0.6.0 (Vorlage Spielerlebnis): Ereignisse, Schnellfahrt, Laufbahn. Werden in RULES eingemischt (rules.ts).
// Änderungen durch die Simulation sind mit „Sim:“ markiert (REGELN 11.5).

import type { Difficulty, EreignisArt, MissionKey, ShipClass, TheaterKey, Weather } from "./types.ts";

export const STUFE6 = {
  // Ereignisse (REGELN 16): 0–2 je Fahrt aus dem Startwert, Leicht und Schnellfahrt höchstens 1
  ereignisse: {
    count: [0.3, 0.45, 0.25], // Wahrscheinlichkeit für 0, 1, 2 Ereignisse
    countLeicht: [0.4, 0.6], // Leicht und Schnellfahrt: 0 oder 1
    weights: { neuer_befehl: 1, nebenziel: 1.2, verstaerkung: 1, notruf: 0.8, ausfall: 1, wetter: 1 } as Record<EreignisArt, number>,
    from: 3, // frühester wirksamer Zug
    endGap: 3, // spätestens Zuganzahl − endGap
    neuerBefehl: { maxShift: 2, extraTurns: 1, corridor: 1 }, // Ziel ≤ 2 Hex verlegt (Weg ≤ 2 Hex länger), +1 Zug; Randziel: Ausfahrt ±1 Spalte
    nebenziel: { bonus: 150, funkstille: 3, window: 6, fischerDist: 2, startShare: 0.5 },
    verstaerkung: { warn: 2, minStartDist: 6, minShipDist: 4 }, // Warnung (Peilung) 2 Züge vorher; Ankunft am Nordrand
    notruf: { bonus: 200, window: 4, near: 1, sicht: 2 }, // Bergung: Zug endet ≤ 1 Hex am Ort, höchstens 1 Hex Fahrt; Sicht +2
    ausfall: { turns: 2, repairKp: 2 },
    wetter: { warn: 2, options: ["seegang", "dunst", "ducting", "klar"] as Weather[] },
  },
  // Schnellfahrt (REGELN 18): kleine Karte, 8–10 Züge, 3–4 Bedrohungen
  schnell: {
    cols: 7,
    rows: 11,
    turnsMin: 8,
    turnsMax: 10,
    threatsMin: 3,
    threatsMax: 4,
    /** Sim 11.5: je Schwierigkeit Anzahl Bedrohungen und Mindestzahl Schützen (sonst war Schwer leichter als Normal). */
    byDifficulty: { leicht: { min: 3, max: 3, shooters: 1 }, normal: { min: 3, max: 4, shooters: 1 }, schwer: { min: 4, max: 4, shooters: 2 } } as Record<Difficulty, { min: number; max: number; shooters: number }>,
    minPath: 9, // kürzester Weg auf 7 × 11
    maxPath: 13,
    thresholdMod: -2, // Sim: Aufschlag auf die Schwelle (weniger Gegner → schärfere Sensoren)
    missionMod: { durchbruch: 0, lauschposten: 1, geleit: 1, minenluecke: 0, abfangen: -2, sperrlinie: 0, treffpunkt: 0, abschuetteln: 2 } as Record<MissionKey, number>,
    difficultyMod: { leicht: 1, normal: 0, schwer: 0 } as Record<Difficulty, number>, // Sim: hebt Leicht −1 (Schiffe) in der Schnellfahrt auf
    theaterMod: { sund: 0, fjord: -1, inselkette: 0, kueste: 0, offen: 0 } as Record<TheaterKey, number>,
    lauschDist: [4, 5] as [number, number], // Lauschposten: Zielfeld 4–5 Hex Weg vom Start
    /** Missionen, die auf der kleinen Karte nicht sinnvoll sind (je Schiff). */
    // Sim 11.5: Sperrlinie auf 7 Spalten ist zu kurz (Rennfahrer 60–92 %) – in der Schnellfahrt nicht angeboten
    excluded: { korvette: ["sperrlinie"], fregatte: ["sperrlinie"], uboot: ["sperrlinie"] } as Record<ShipClass, MissionKey[]>,
  },
  // Laufbahn (REGELN 17)
  laufbahn: {
    // Sim: Schwellen aus der Laufbahn-Simulation (Vorlage: 0/1500/4000/8000/14000/22000/35000)
    ranks: [
      { key: "faehnrich", name: "Fähnrich zur See", xp: 0 },
      { key: "leutnant", name: "Leutnant zur See", xp: 2500 },
      { key: "kapitaenleutnant", name: "Kapitänleutnant", xp: 8000 },
      { key: "korvettenkapitaen", name: "Korvettenkapitän", xp: 15000 },
      { key: "fregattenkapitaen", name: "Fregattenkapitän", xp: 25000 },
      { key: "kapitaenzursee", name: "Kapitän zur See", xp: 38000 },
      { key: "flottillenadmiral", name: "Flottillenadmiral", xp: 55000 },
    ],
    firstBonus: 200, // erstmals bestandene Mission, Schauplatz, Schiff (je)
    dailyBonus: 100, // Tagesfahrt
    quickShare: 0.5, // Schnellfahrt: Punkte zur Hälfte, keine Erstbestanden-Boni
    /** Freischaltungen je Dienstgrad (Index wie ranks). U-Boot ab Fregattenkapitän nur in Sund und Fjord, ab Kapitän
     *  zur See überall. */
    unlocks: [
      { ships: ["korvette"], theaters: ["sund"], missions: ["durchbruch"], difficulties: ["leicht", "normal"], modes: ["normal", "schnell", "tagesfahrt"] },
      { ships: [], theaters: ["fjord"], missions: ["lauschposten"], difficulties: ["schwer"], modes: [] },
      { ships: ["fregatte"], theaters: ["kueste"], missions: ["minenluecke"], difficulties: [], modes: [] },
      { ships: [], theaters: ["inselkette"], missions: ["geleit"], difficulties: [], modes: ["feldzug"] },
      { ships: ["uboot"], theaters: [], missions: ["abfangen"], difficulties: [], modes: [] },
      { ships: [], theaters: ["offen"], missions: ["sperrlinie", "treffpunkt", "abschuetteln"], difficulties: [], modes: [] },
      { ships: [], theaters: [], missions: [], difficulties: [], modes: [] },
    ] as { ships: ShipClass[]; theaters: TheaterKey[]; missions: MissionKey[]; difficulties: Difficulty[]; modes: string[] }[],
    ubootTheatersFrom: { sund: 4, fjord: 4, kueste: 5, inselkette: 5, offen: 5 } as Record<TheaterKey, number>,
  },
};
