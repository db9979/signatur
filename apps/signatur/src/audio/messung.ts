// Selbstprüfung der Klänge: rendert Signale und Kulisse im OfflineAudioContext und misst Spitzenpegel, ungefähre
// Lautheit (LUFS nach ITU-R BS.1770, K-Filter mit zwei Biquads genähert) und Knacken an Anfang und Ende.
// Läuft nur im Browser (OfflineAudioContext); test/klang.test.ts lädt es über Playwright. Nicht Teil des Spiels.
import { AmbienceEngine } from "./kulisse-motor.ts";
import { sceneLevels, type AmbienceScene } from "./kulisse.ts";
import { CUES, CUE_LENGTH, playCue, type Cue } from "./signale.ts";

export interface Measure {
  /** Spitzenpegel in dBFS. */
  peakDb: number;
  /** ungefähre integrierte Lautheit in LUFS (Torschwellen −70 LUFS absolut, −10 LU relativ). */
  lufs: number;
  /** größter Betrag in der ersten Millisekunde, relativ zur Spitze (0..1) – hoch heißt: harter Einsatz. */
  onset: number;
  /** größter Betrag in den letzten 5 ms, relativ zur Spitze (0..1) – hoch heißt: abgeschnittenes Ende. */
  tail: number;
  /** größter Sprung zwischen zwei Abtastwerten (Knacken zeigt sich als Sprung). */
  maxStep: number;
}

const db = (v: number): number => (v > 0 ? 20 * Math.log10(v) : -Infinity);

/** Messwerte aus dem rohen Signal (raw) und dem K-gefilterten Signal (k). */
export function analyse(raw: Float32Array, k: Float32Array, rate: number): Measure {
  let peak = 0;
  let maxStep = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = Math.abs(raw[i] as number);
    if (a > peak) peak = a;
    if (i > 0) maxStep = Math.max(maxStep, Math.abs((raw[i] as number) - (raw[i - 1] as number)));
  }
  const maxIn = (from: number, to: number): number => {
    let m = 0;
    for (let i = Math.max(0, from); i < Math.min(raw.length, to); i++) m = Math.max(m, Math.abs(raw[i] as number));
    return m;
  };
  const ms = rate / 1000;
  return {
    peakDb: db(peak),
    lufs: loudness(k, rate),
    onset: peak > 0 ? maxIn(0, Math.ceil(ms)) / peak : 0,
    tail: peak > 0 ? maxIn(raw.length - Math.ceil(5 * ms), raw.length) / peak : 0,
    maxStep,
  };
}

/** Integrierte Lautheit (Blöcke 400 ms, 75 % Überlappung; kurze Klänge: ein Block über die ganze Länge). */
export function loudness(k: Float32Array, rate: number): number {
  const block = Math.min(k.length, Math.round(rate * 0.4));
  const hop = Math.max(1, Math.round(block / 4));
  const ms: number[] = [];
  for (let s = 0; s + block <= k.length; s += hop) {
    let sum = 0;
    for (let i = s; i < s + block; i++) sum += (k[i] as number) ** 2;
    ms.push(sum / block);
  }
  const lk = (m: number): number => -0.691 + 10 * Math.log10(m || 1e-20);
  const abs = ms.filter((m) => lk(m) > -70);
  if (!abs.length) return -Infinity;
  const rel = lk(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
  const gated = abs.filter((m) => lk(m) > rel);
  return lk(gated.reduce((a, b) => a + b, 0) / gated.length);
}

/** K-Filter (genähert): Hochpass 38 Hz und Höhenanhebung +4 dB ab etwa 1,5 kHz. */
function kFilter(c: BaseAudioContext, from: AudioNode): AudioNode {
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 38;
  hp.Q.value = 0.5;
  const shelf = c.createBiquadFilter();
  shelf.type = "highshelf";
  shelf.frequency.value = 1500;
  shelf.gain.value = 4;
  from.connect(hp).connect(shelf);
  return shelf;
}

const RATE = 48000;

/** Rendert einen Graphen zweikanalig: Kanal 0 roh, Kanal 1 K-gefiltert. build hängt Klänge an `out`. */
async function render(seconds: number, build: (c: OfflineAudioContext, out: AudioNode) => void): Promise<Measure> {
  const c = new OfflineAudioContext(2, Math.ceil(RATE * seconds), RATE);
  const out = c.createGain();
  const merge = c.createChannelMerger(2);
  out.connect(merge, 0, 0);
  kFilter(c, out).connect(merge, 0, 1);
  merge.connect(c.destination);
  build(c, out);
  const buf = await c.startRendering();
  return analyse(buf.getChannelData(0), buf.getChannelData(1), RATE);
}

/** Einen Signalton mit Lautstärke vol (wie der Signal-Bus) messen. */
export function measureCue(cue: Cue, vol: number): Promise<Measure> {
  return render(CUE_LENGTH[cue] + 0.1, (c, out) => {
    const bus = c.createGain();
    bus.gain.value = vol;
    bus.connect(out);
    playCue(c, bus, cue, 0);
  });
}

export async function measureAllCues(vol: number): Promise<Record<Cue, Measure>> {
  const r = {} as Record<Cue, Measure>;
  for (const q of CUES) r[q] = await measureCue(q, vol);
  return r;
}

/**
 * Kulisse einer Szene mit Lautstärke vol: 6 s rendern, davon 1 s Einblenden über den Bus (wie klang.ts) und
 * 1 s Ausblenden am Ende; gemessen wird alles (Knacken beim Ein-/Ausblenden zeigt sich in onset/maxStep).
 */
export function measureScene(scene: AmbienceScene, vol: number): Promise<Measure> {
  return render(6, (c, out) => {
    const bus = c.createGain();
    bus.gain.setValueAtTime(0, 0);
    bus.gain.setTargetAtTime(1, 0, 0.5 / 3);
    bus.gain.setTargetAtTime(0, 5, 0.4 / 3);
    bus.connect(out);
    const eng = new AmbienceEngine(c, bus);
    const l = sceneLevels(scene, vol);
    eng.apply(l);
    if (l.radio) eng.radio(bus, l.radioGain);
  });
}
