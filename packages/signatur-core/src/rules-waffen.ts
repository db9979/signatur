// Zahlen der Waffen (REGELN 21): Luftabwehr, Seezielflugkörper, U-Jagd vom eigenen Schiff, Minen legen (U-Boot).
// Werden in RULES eingemischt (rules.ts). Änderungen durch die Simulation (REGELN 11.6) sind mit „Sim:“ markiert.

import type { SigKey, UnitKey } from "./types.ts";

type SigUp = Partial<Record<SigKey, number>>;

export const WAFFEN = {
  waffen: {
    /** Luftabwehr gegen Aufklärer: Seefernaufklärer oder U-Jagd-Hubschrauber, nur mit freier Abstrahlung. */
    fla: {
      name: "Luftabwehr",
      kp: 1,
      range: 4,
      missiles: 2, // Fla-FK je Einsatz (fehlen danach bei der Abwehr)
      hit: 0.55, // je Fla-FK
      sig: { ir: 1, sicht: 1 } as SigUp, // Startflamme
      kette: 2, // Kette Küste bei Fehlschuss
      ketteTreffer: 1, // nach Treffer (höchstens bis Verfolgen)
      ersatz: 3, // abgeschossener Aufklärer wird nach so vielen Zügen ersetzt
      // Sim 11.7: Hört eine Funkpeilstelle der Küste das Feuerleitradar (offene See), weiß die Küste ohnehin, wo du bist –
      // ein Treffer bricht die Meldung nicht, die Kette steigt wie beim Fehlschuss, der Ersatz kommt schneller
      funk: { bruch: false, kette: 2, ersatz: 2 },
      ziele: ["aufklaerer", "ujagdheli"] as UnitKey[],
    },
    /** Seezielflugkörper (Korvette, Fregatte mit Ausrüstung): sehr laut, der Gegner kann abwehren. */
    seeziel: {
      name: "Seezielflugkörper",
      kp: 2,
      range: 6,
      vorrat: 2, // mit Ausrüstung „Seezielflugkörper“
      sig: { abstrahlung: 2, ir: 2, sicht: 2 } as SigUp,
      kette: 2,
      abwehr: { schnellboot: 0.25, geleitzug: 0.3, ujagdfregatte: 0.45, zerstoerer: 0.55 } as Partial<Record<UnitKey, number>>,
    },
    /** U-Jagd vom eigenen Schiff: Leichttorpedo (Bordhubschrauber/Werfer) auf ein geortetes U-Boot. */
    ujagd: {
      name: "Leichttorpedo",
      kp: 2,
      range: 3,
      hit: 0.6,
      heliBonus: 0.15, // Ortung durch den Bordhubschrauber
      fregatte: 2, // Fregatte hat sie ohne Ausrüstung
      plus: 2, // Ausrüstung „Leichttorpedos (U-Jagd)“
      sig: { akustik: 1, sicht: 1 } as SigUp,
      kette: 1, // höchstens bis Verfolgen
    },
    /** Minen legen (U-Boot mit Ausrüstung): nur Flachwasser und Engstelle. */
    minen: {
      name: "Mine",
      kp: 1,
      vorrat: 3,
      hit: 0.6, // je Einheit und Zug, die das Feld befährt
      sig: { akustik: 1 } as SigUp,
      kette: 1, // bei Detonation, Ortung am Minenfeld (höchstens bis Verfolgen)
      nebenzielBonus: 150, // „Engpass sperren“
    },
  },
};
