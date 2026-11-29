// Startwerte der Vorlage (vor der Abstimmung), als Überschreibung der heutigen Regeln. Damit lässt sich der
// Vorher-Stand jederzeit nachrechnen: node sim/simulate.ts --vorlage
import type { Rules } from "../src/index.ts";
import { RULES } from "../src/index.ts";

export function vorlageRules(): Rules {
  const R: Rules = structuredClone(RULES);
  R.threshold = { leicht: 11, normal: 10, schwer: 9 };
  R.shallowLimit = false;
  R.speedMods.schleich.radar = 0;
  R.speedMods.aeusserste.radar = 0;
  R.sensors.kuestenradar.sigs = ["radar"];
  R.sensors.peilstation = { ...R.sensors.peilstation, fixFrom: 99, distFactor: 1, range: 7 };
  R.sensors.uboot.range = 3;
  R.uboot.torpedoRange = 2;
  R.battery = { range: 8, salvo: 2, salvos: 3 };
  R.emission.frei.abstrahlung = 5;
  R.fastBoat = { ...R.fastBoat, salvo: 2, salvos: 2 };
  R.chain = { ...R.chain, peilCap: 1, multiStage: false, reportSameTurn: false, reportCarries: false, afterLaunch: 3 };
  R.defense = { ...R.defense, longMinDist: 6, decoyBase: 0.35, decoyPerPoint: 0.08, decoyRef: 5, decoyMin: 0.05, radarSeekerShare: 0.7 };
  return R;
}
