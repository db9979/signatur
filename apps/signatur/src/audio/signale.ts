// Signaltöne (Warnung, Anflug, Treffer, Sonar …) als reiner WebAudio-Graph: läuft am AudioContext des Spiels und
// genauso im OfflineAudioContext (Selbstprüfung der Pegel, test/klang.test.ts). Keine Tondateien.
//
// Hüllkurven: jeder Ton beginnt bei 0 und steigt in einigen Millisekunden an, endet bei 0 und wird erst danach
// gestoppt – kein Knacken. Obertonreiche Wellen (Rechteck, Sägezahn) laufen durch einen Tiefpass, damit nichts schrill
// klingt. CUE_TRIM gleicht die Lautheit der Klänge untereinander an (gemessen, siehe test/klang.test.ts).

export type Cue = "ping" | "aktivsonar" | "warn" | "alarm" | "abwehr" | "treffer" | "klick";

export const CUES: Cue[] = ["ping", "aktivsonar", "warn", "alarm", "abwehr", "treffer", "klick"];

/**
 * Pegelausgleich je Klang (linear), gemessen im OfflineAudioContext: bei Signal-Lautstärke 0,8 liegen alle Signale
 * bei etwa −26 LUFS (Spitze ≤ −6 dBFS), der Bedienklick 10 LU leiser. Vorher reichten sie von −42 (Anflug) bis −28 LUFS
 * (Treffer). Neu messen: KLANG_MESSWERTE=1 node --test test/klang.test.ts
 */
export const CUE_TRIM: Record<Cue, number> = {
  ping: 2.79,
  aktivsonar: 1.88,
  warn: 4.42,
  alarm: 6.03,
  abwehr: 2.48,
  treffer: 1.27,
  klick: 4.84,
};

/** Länge eines Klangs samt Ausklingen in Sekunden (zum Rendern in der Selbstprüfung). */
export const CUE_LENGTH: Record<Cue, number> = {
  ping: 1.4,
  aktivsonar: 1.9,
  warn: 0.6,
  alarm: 1.1,
  abwehr: 0.4,
  treffer: 0.9,
  klick: 0.15,
};

/** Anstiegszeit der Hüllkurven in Sekunden (unter 3 ms knackt es hörbar). */
export const ATTACK = 0.006;

/**
 * Parameter weich auf einen neuen Wert führen: erst den augenblicklichen Wert festhalten (sonst springt er beim
 * Abbrechen laufender Rampen = Knacken), dann exponentiell mit Zeitkonstante tau annähern.
 */
export function glide(p: AudioParam, v: number, t: number, tau: number): void {
  const hold = (p as AudioParam & { cancelAndHoldAtTime?: (t: number) => AudioParam }).cancelAndHoldAtTime;
  if (typeof hold === "function") hold.call(p, t);
  else {
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
  }
  p.setTargetAtTime(v, t, tau);
}

interface Tone {
  at: number;
  freq: number;
  to?: number;
  dur: number;
  type?: OscillatorType;
  gain: number;
  /** Tiefpass für obertonreiche Wellen (Hz). */
  lowpass?: number;
}

function tone(c: BaseAudioContext, out: AudioNode, o: Tone): void {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.freq, o.at);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, o.at + o.dur);
  const atk = Math.min(ATTACK, o.dur / 4);
  g.gain.setValueAtTime(0, o.at);
  g.gain.linearRampToValueAtTime(o.gain, o.at + atk);
  g.gain.exponentialRampToValueAtTime(o.gain * 0.001, o.at + o.dur);
  g.gain.linearRampToValueAtTime(0, o.at + o.dur + 0.01);
  let src: AudioNode = osc;
  if (o.lowpass) {
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = o.lowpass;
    f.Q.value = 0.5;
    src = osc.connect(f);
  }
  src.connect(g).connect(out);
  osc.start(o.at);
  osc.stop(o.at + o.dur + 0.03);
}

function noise(c: BaseAudioContext, out: AudioNode, o: { at: number; dur: number; gain: number; lowpass: number }): void {
  const len = Math.max(1, Math.floor(c.sampleRate * o.dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  // abklingendes Rauschen mit festem Startwert (gleich laut bei jedem Abschuss, messbar); endet von selbst bei 0
  let seed = 0x5eed;
  const rnd = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  for (let i = 0; i < len; i++) data[i] = (rnd() * 2 - 1) * (1 - i / len) ** 2;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = o.lowpass;
  const g = c.createGain();
  g.gain.setValueAtTime(0, o.at);
  g.gain.linearRampToValueAtTime(o.gain, o.at + ATTACK);
  src.connect(f).connect(g).connect(out);
  src.start(o.at);
}

/** Einen Signalton ab Zeitpunkt t (Sekunden im Context) auf out spielen. */
export function playCue(c: BaseAudioContext, out: AudioNode, cue: Cue, t: number): void {
  const trim = c.createGain();
  trim.gain.value = CUE_TRIM[cue];
  trim.connect(out);
  const o = trim;
  switch (cue) {
    case "ping": // Sonar: heller Sinuston mit Nachhall
      tone(c, o, { at: t, freq: 1480, to: 1400, dur: 0.9, gain: 0.12 });
      tone(c, o, { at: t + 0.35, freq: 1480, to: 1400, dur: 0.6, gain: 0.04 });
      break;
    case "aktivsonar": // gegnerisches Aktivsonar: harter Anschlag, tiefer Doppelping mit langem Nachhall
      for (let i = 0; i < 2; i++) {
        tone(c, o, { at: t + i * 0.55, freq: 2600, to: 2500, dur: 0.07, type: "triangle", gain: 0.06, lowpass: 3200 });
        tone(c, o, { at: t + i * 0.55, freq: 1100, to: 1050, dur: 1.1, gain: 0.13 });
      }
      break;
    case "klick":
      tone(c, o, { at: t, freq: 900, dur: 0.05, type: "triangle", gain: 0.05 });
      break;
    case "warn": // zwei Töne: Spur gehalten
      tone(c, o, { at: t, freq: 660, dur: 0.18, type: "square", gain: 0.07, lowpass: 1800 });
      tone(c, o, { at: t + 0.22, freq: 880, dur: 0.22, type: "square", gain: 0.07, lowpass: 2200 });
      break;
    case "alarm": // an- und abschwellend: Anflug
      for (let i = 0; i < 3; i++) tone(c, o, { at: t + i * 0.32, freq: 520, to: 1040, dur: 0.28, type: "sawtooth", gain: 0.08, lowpass: 2000 });
      break;
    case "abwehr": // kurzer Abschuss
      noise(c, o, { at: t, dur: 0.18, gain: 0.25, lowpass: 2400 });
      tone(c, o, { at: t, freq: 180, to: 60, dur: 0.2, type: "triangle", gain: 0.12 });
      break;
    case "treffer": // dumpfer Schlag
      noise(c, o, { at: t, dur: 0.7, gain: 0.6, lowpass: 420 });
      tone(c, o, { at: t, freq: 90, to: 35, dur: 0.6, gain: 0.3 });
      break;
  }
}
