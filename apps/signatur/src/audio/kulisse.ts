// Klangkulisse: reine Pegelrechnung (ohne AudioContext, testbar). Aus der Fahrtszene werden Ziel-Lautstärken und
// Filterfrequenzen der Dauerklänge berechnet; kulisse-motor.ts setzt sie dann weich im WebAudio-Graphen um.

/** Was die Kulisse über die laufende Fahrt wissen muss. null (bei setScene) heißt: Kulisse aus. */
export interface AmbienceScene {
  sea: "ruhig" | "seegang";
  speed: "schleich" | "marsch" | "aeusserste" | "liegen";
  submerged: boolean;
  /** Funkstille (Abstrahlung „still“): kein Funkrauschen, Kulisse etwas zurück. */
  quiet: boolean;
  /** 0 ruhig, 1 Gefahr (leiser Puls), 2 Anflug (schnellerer, lauterer Puls). */
  danger: 0 | 1 | 2;
}

/** Ziel-Gains (schon mit der Kulisse-Lautstärke vol multipliziert) und Frequenzen in Hz. */
export interface SceneLevels {
  /** Wellen: Grundpegel des gefilterten Rauschens. */
  waveGain: number;
  /** Wellen: Tiefpass-Grenzfrequenz (heller bei Seegang, dumpf getaucht). */
  waveCutoff: number;
  /** Wellen: Schwelltiefe (Anteil vom Grundpegel) und Schwellrate in Hz. */
  swellDepth: number;
  swellRate: number;
  /** Maschine: Pegel, Grundton, Tiefpass, Takt (Kolbenschlag) in Hz. */
  engineGain: number;
  engineFreq: number;
  engineCutoff: number;
  engineThump: number;
  /** Gefahr: Pegel, Tonhöhe und Pulsrate des tiefen Spannungstons (0 = aus). */
  dangerGain: number;
  dangerFreq: number;
  dangerRate: number;
  /** Funkrauschen erlaubt (nicht bei Funkstille) und sein Pegel. */
  radio: boolean;
  radioGain: number;
  /** Höchster Momentanpegel einer Schicht (für die Leise-Regel: ≤ 0.08 bei vol = 1). */
  peak: number;
}

const SEA = {
  ruhig: { gain: 0.022, cutoff: 520, depth: 0.5, rate: 0.07 },
  seegang: { gain: 0.045, cutoff: 1150, depth: 0.7, rate: 0.11 },
} as const;

const ENGINE = {
  liegen: { gain: 0.005, freq: 31, cutoff: 130, thump: 1.1 },
  schleich: { gain: 0.013, freq: 37, cutoff: 170, thump: 1.8 },
  marsch: { gain: 0.022, freq: 45, cutoff: 250, thump: 2.8 },
  aeusserste: { gain: 0.036, freq: 58, cutoff: 380, thump: 4.4 },
} as const;

const DANGER = [
  { gain: 0, freq: 70, rate: 0.5 },
  { gain: 0.012, freq: 70, rate: 0.8 },
  { gain: 0.022, freq: 95, rate: 2.2 },
] as const;

/** Anteil des Kolbenschlags am Maschinenpegel (Amplitudenmodulation). */
export const ENGINE_THUMP_DEPTH = 0.25;

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

/** Ziel-Pegel der Kulisse für eine Szene; vol ist die Kulisse-Lautstärke 0..1. */
export function sceneLevels(scene: AmbienceScene, vol: number): SceneLevels {
  const v = clamp01(vol);
  const sea = SEA[scene.sea];
  const eng = ENGINE[scene.speed];
  const dan = DANGER[scene.danger];
  // Funkstille: alles etwas zurück. Getaucht: Oberfläche kaum hörbar, alles dumpf.
  const quietF = scene.quiet ? 0.6 : 1;
  const waveF = scene.submerged ? 0.3 : 1;
  const engF = scene.submerged ? 0.6 : 1;

  const waveGain = sea.gain * waveF * quietF;
  const engineGain = eng.gain * engF * quietF;
  const dangerGain = dan.gain;
  const radioGain = 0.05;
  const peak = Math.max(waveGain * (1 + sea.depth), engineGain * (1 + ENGINE_THUMP_DEPTH), dangerGain * 2, scene.quiet ? 0 : radioGain);

  return {
    waveGain: waveGain * v,
    waveCutoff: sea.cutoff * (scene.submerged ? 0.35 : 1),
    swellDepth: sea.depth,
    swellRate: sea.rate,
    engineGain: engineGain * v,
    engineFreq: eng.freq,
    engineCutoff: eng.cutoff * (scene.submerged ? 0.45 : 1),
    engineThump: eng.thump,
    dangerGain: dangerGain * v,
    dangerFreq: dan.freq,
    dangerRate: dan.rate,
    radio: !scene.quiet,
    radioGain: scene.quiet ? 0 : radioGain * v,
    peak: peak * v,
  };
}

/** Schlüssel für „gleiche Szene“ – wiederholte setScene-Aufrufe ohne Änderung tun nichts. */
export function sceneKey(scene: AmbienceScene | null): string {
  if (!scene) return "-";
  return `${scene.sea}|${scene.speed}|${scene.submerged ? 1 : 0}|${scene.quiet ? 1 : 0}|${scene.danger}`;
}
