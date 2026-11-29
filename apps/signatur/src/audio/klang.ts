// Töne und Vibration. Alle Töne werden mit WebAudio erzeugt (keine Tondateien). Der AudioContext entsteht erst bei
// der ersten Berührung – vorher bleibt es still (Browser-Regel und Wunsch: „Ton aus bis zur ersten Berührung“).
export type Cue = "ping" | "aktivsonar" | "warn" | "alarm" | "abwehr" | "treffer" | "klick";

let ctx: AudioContext | null = null;
let soundOn = true;
let vibrateOn = true;
let unlocked = false;

export function configureFeedback(o: { sound: boolean; vibration: boolean }): void {
  soundOn = o.sound;
  vibrateOn = o.vibration;
}

/** Bei der ersten Berührung aufrufen (pointerdown/keydown), danach dürfen Töne klingen. */
export function unlockAudio(): void {
  unlocked = true;
  if (!soundOn) return;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    ctx = null;
  }
}

export function canVibrate(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

function tone(c: AudioContext, o: { at: number; freq: number; to?: number; dur: number; type?: OscillatorType; gain?: number }): void {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.freq, o.at);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, o.at + o.dur);
  const peak = o.gain ?? 0.15;
  g.gain.setValueAtTime(0.0001, o.at);
  g.gain.exponentialRampToValueAtTime(peak, o.at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, o.at + o.dur);
  osc.connect(g).connect(c.destination);
  osc.start(o.at);
  osc.stop(o.at + o.dur + 0.05);
}

function noise(c: AudioContext, o: { at: number; dur: number; gain?: number; lowpass?: number }): void {
  const len = Math.max(1, Math.floor(c.sampleRate * o.dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = o.lowpass ?? 900;
  const g = c.createGain();
  g.gain.value = o.gain ?? 0.4;
  src.connect(f).connect(g).connect(c.destination);
  src.start(o.at);
}

const VIBES: Record<Cue, number[]> = {
  ping: [],
  aktivsonar: [40, 60, 40],
  klick: [],
  warn: [60, 80, 60],
  alarm: [200, 100, 200, 100, 200],
  abwehr: [30],
  treffer: [350],
};

/** Ton und Vibration für ein Ereignis. */
export function cue(c: Cue): void {
  if (vibrateOn && unlocked && canVibrate() && VIBES[c].length) {
    try {
      navigator.vibrate(VIBES[c]);
    } catch {
      /* manche Browser verbieten Vibration ohne Berührung */
    }
  }
  if (!soundOn || !ctx || ctx.state !== "running") return;
  const t = ctx.currentTime + 0.02;
  switch (c) {
    case "ping": // Sonar: heller Ton mit Nachhall
      tone(ctx, { at: t, freq: 1480, to: 1400, dur: 0.9, gain: 0.12 });
      tone(ctx, { at: t + 0.35, freq: 1480, to: 1400, dur: 0.6, gain: 0.04 });
      break;
    case "aktivsonar": // gegnerisches Aktivsonar: harter, tieferer Doppelping mit langem Nachhall
      for (let i = 0; i < 2; i++) {
        tone(ctx, { at: t + i * 0.55, freq: 3400, to: 3300, dur: 0.08, type: "square", gain: 0.05 });
        tone(ctx, { at: t + i * 0.55, freq: 1100, to: 1050, dur: 1.1, gain: 0.13 });
      }
      break;
    case "klick":
      tone(ctx, { at: t, freq: 900, dur: 0.05, type: "triangle", gain: 0.05 });
      break;
    case "warn": // zwei Töne: Spur gehalten
      tone(ctx, { at: t, freq: 660, dur: 0.18, type: "square", gain: 0.06 });
      tone(ctx, { at: t + 0.22, freq: 880, dur: 0.22, type: "square", gain: 0.06 });
      break;
    case "alarm": // An- und abschwellend: Anflug
      for (let i = 0; i < 3; i++) tone(ctx, { at: t + i * 0.32, freq: 520, to: 1040, dur: 0.28, type: "sawtooth", gain: 0.07 });
      break;
    case "abwehr": // kurzer Abschuss
      noise(ctx, { at: t, dur: 0.18, gain: 0.25, lowpass: 2400 });
      tone(ctx, { at: t, freq: 180, to: 60, dur: 0.2, type: "triangle", gain: 0.12 });
      break;
    case "treffer": // dumpfer Schlag
      noise(ctx, { at: t, dur: 0.7, gain: 0.6, lowpass: 420 });
      tone(ctx, { at: t, freq: 90, to: 35, dur: 0.6, type: "sine", gain: 0.3 });
      break;
  }
}
