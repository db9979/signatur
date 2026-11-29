// Töne, Vibration und Klangkulisse. Alle Klänge werden mit WebAudio erzeugt (keine Tondateien). Der AudioContext
// entsteht erst bei der ersten Berührung – vorher bleibt es still (Browser-Regel und Wunsch: „Ton aus bis zur ersten
// Berührung“). Zwei Busse am selben Context: Signale (cue-Töne) und Kulisse (Dauerklänge, eigene Lautstärke).
import { sceneKey, sceneLevels, type AmbienceScene } from "./kulisse.ts";
import { AmbienceEngine } from "./kulisse-motor.ts";

export type { AmbienceScene, SceneLevels } from "./kulisse.ts";
export { sceneLevels } from "./kulisse.ts";
export type Cue = "ping" | "aktivsonar" | "warn" | "alarm" | "abwehr" | "treffer" | "klick";

let ctx: AudioContext | null = null;
let sigBus: GainNode | null = null;
let ambBus: GainNode | null = null;
let soundOn = true;
let vibrateOn = true;
let unlocked = false;
let ambienceOn = true;
let ambienceVol = 0.35;
let signalVol = 0.8;

let scene: AmbienceScene | null = null;
let engine: AmbienceEngine | null = null;
let stopTimer: ReturnType<typeof setTimeout> | null = null;
let suspendTimer: ReturnType<typeof setTimeout> | null = null;
let previewTimer: ReturnType<typeof setTimeout> | null = null;
let previewing = false;
let appliedKey = "";

/** Szene fürs Vorhören in den Einstellungen, wenn gerade keine Fahrt läuft. */
const PREVIEW_SCENE: AmbienceScene = { sea: "seegang", speed: "marsch", submerged: false, quiet: false, danger: 0 };

const clamp01 = (v: number | undefined, d: number): number => (typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
const visible = (): boolean => typeof document === "undefined" || document.visibilityState !== "hidden";

/** Einstellungen übernehmen. sound: false schaltet alles stumm; Lautstärken 0..1. */
export function configureFeedback(o: { sound: boolean; vibration: boolean; ambience?: boolean; ambienceVolume?: number; signalVolume?: number }): void {
  soundOn = o.sound;
  vibrateOn = o.vibration;
  ambienceOn = o.ambience ?? true;
  ambienceVol = clamp01(o.ambienceVolume, 0.35);
  signalVol = clamp01(o.signalVolume, 0.8);
  if (unlocked && soundOn) ensureContext();
  refresh();
}

/** Bei der ersten Berührung aufrufen (pointerdown/keydown), danach dürfen Töne klingen. */
export function unlockAudio(): void {
  unlocked = true;
  if (!soundOn) return;
  ensureContext();
  refresh();
}

function ensureContext(): void {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      sigBus = ctx.createGain();
      sigBus.gain.value = signalVol;
      sigBus.connect(ctx.destination);
      ambBus = ctx.createGain();
      ambBus.gain.value = 0;
      ambBus.connect(ctx.destination);
      ctx.onstatechange = () => refresh();
      if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisibility);
    }
    if (ctx.state === "suspended" && visible()) void ctx.resume().catch(() => {});
  } catch {
    ctx = null;
    sigBus = null;
    ambBus = null;
  }
}

function onVisibility(): void {
  if (!ctx) return;
  if (suspendTimer) clearTimeout(suspendTimer);
  suspendTimer = null;
  if (visible()) {
    if (soundOn && ctx.state === "suspended") void ctx.resume().catch(() => {});
    refresh();
  } else {
    // erst weich ausblenden, dann anhalten (spart Akku, keine Klicks)
    fadeBus(ambBus, 0, 0.15);
    fadeBus(sigBus, 0, 0.15);
    suspendTimer = setTimeout(() => {
      suspendTimer = null;
      if (ctx && !visible() && ctx.state === "running") void ctx.suspend().catch(() => {});
    }, 700);
  }
}

function fadeBus(bus: GainNode | null, v: number, tau: number): void {
  if (!bus || !ctx) return;
  const t = ctx.currentTime;
  bus.gain.cancelScheduledValues(t);
  bus.gain.setTargetAtTime(v, t, tau);
}

/** Bringt Busse und Kulisse auf den aktuellen Stand (Einstellungen, Szene, Vorhören, Sichtbarkeit). */
function refresh(): void {
  if (!ctx || !sigBus || !ambBus) return;
  const live = soundOn && visible() && ctx.state === "running";
  fadeBus(sigBus, live ? signalVol : 0, 0.05);
  const s = previewing ? (scene ?? PREVIEW_SCENE) : scene;
  const want = live && s !== null && (ambienceOn || previewing);
  if (!want) {
    fadeBus(ambBus, 0, 0.4);
    appliedKey = "";
    if (engine && !stopTimer) {
      // nach dem Ausblenden die Quellen anhalten (keine Rechenlast außerhalb der Fahrt)
      stopTimer = setTimeout(() => {
        stopTimer = null;
        engine?.stop();
        engine = null;
      }, 2500);
    }
    return;
  }
  if (stopTimer) {
    clearTimeout(stopTimer);
    stopTimer = null;
  }
  if (!engine) {
    engine = new AmbienceEngine(ctx, ambBus);
    appliedKey = "";
  }
  const key = `${sceneKey(s)}|${ambienceVol}`;
  if (key !== appliedKey) {
    appliedKey = key;
    engine.apply(sceneLevels(s, ambienceVol));
  }
  fadeBus(ambBus, 1, 0.5);
}

/**
 * Szene der laufenden Fahrt setzen; null = Kulisse aus (Fahrt verlassen, wird weich ausgeblendet).
 * Wiederholte Aufrufe mit gleicher Szene tun nichts.
 */
export function setScene(next: AmbienceScene | null): void {
  if (sceneKey(next) === sceneKey(scene)) return;
  scene = next ? { ...next } : null;
  refresh();
}

/** Funkrauschen für eine eingehende Meldung (nichts bei Funkstille, ohne Fahrt oder bei Kulisse aus). */
export function radioChatter(): void {
  if (!ctx || !ambBus || !engine || !scene || !soundOn || !ambienceOn || ctx.state !== "running") return;
  const l = sceneLevels(scene, ambienceVol);
  if (l.radio) engine.radio(ambBus, l.radioGain);
}

/** Kulisse kurz vorhören (Einstellungen): laufende Szene oder Beispielszene etwa 3 s, mit einem Funkrauschen. */
export function previewAmbience(): void {
  unlockAudio();
  if (!ctx || !ambBus || !soundOn) return;
  if (previewTimer) clearTimeout(previewTimer);
  previewing = true;
  refresh();
  if (engine) engine.radio(ambBus, sceneLevels(scene ?? PREVIEW_SCENE, ambienceVol).radioGain);
  previewTimer = setTimeout(() => {
    previewTimer = null;
    previewing = false;
    refresh();
  }, 3000);
}

/** Signal-Lautstärke kurz vorhören (Einstellungen). */
export function previewSignal(): void {
  unlockAudio();
  cue("warn");
}

export function canVibrate(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

function tone(c: AudioContext, out: AudioNode, o: { at: number; freq: number; to?: number; dur: number; type?: OscillatorType; gain?: number }): void {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.freq, o.at);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, o.at + o.dur);
  const peak = o.gain ?? 0.15;
  g.gain.setValueAtTime(0.0001, o.at);
  g.gain.exponentialRampToValueAtTime(peak, o.at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, o.at + o.dur);
  osc.connect(g).connect(out);
  osc.start(o.at);
  osc.stop(o.at + o.dur + 0.05);
}

function noise(c: AudioContext, out: AudioNode, o: { at: number; dur: number; gain?: number; lowpass?: number }): void {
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
  src.connect(f).connect(g).connect(out);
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

/** Ton und Vibration für ein Ereignis (Ton über den Signal-Bus). */
export function cue(c: Cue): void {
  if (vibrateOn && unlocked && canVibrate() && VIBES[c].length) {
    try {
      navigator.vibrate(VIBES[c]);
    } catch {
      /* manche Browser verbieten Vibration ohne Berührung */
    }
  }
  if (!soundOn || !ctx || !sigBus || ctx.state !== "running") return;
  const out = sigBus;
  const t = ctx.currentTime + 0.02;
  switch (c) {
    case "ping": // Sonar: heller Ton mit Nachhall
      tone(ctx, out, { at: t, freq: 1480, to: 1400, dur: 0.9, gain: 0.12 });
      tone(ctx, out, { at: t + 0.35, freq: 1480, to: 1400, dur: 0.6, gain: 0.04 });
      break;
    case "aktivsonar": // gegnerisches Aktivsonar: harter, tieferer Doppelping mit langem Nachhall
      for (let i = 0; i < 2; i++) {
        tone(ctx, out, { at: t + i * 0.55, freq: 3400, to: 3300, dur: 0.08, type: "square", gain: 0.05 });
        tone(ctx, out, { at: t + i * 0.55, freq: 1100, to: 1050, dur: 1.1, gain: 0.13 });
      }
      break;
    case "klick":
      tone(ctx, out, { at: t, freq: 900, dur: 0.05, type: "triangle", gain: 0.05 });
      break;
    case "warn": // zwei Töne: Spur gehalten
      tone(ctx, out, { at: t, freq: 660, dur: 0.18, type: "square", gain: 0.06 });
      tone(ctx, out, { at: t + 0.22, freq: 880, dur: 0.22, type: "square", gain: 0.06 });
      break;
    case "alarm": // An- und abschwellend: Anflug
      for (let i = 0; i < 3; i++) tone(ctx, out, { at: t + i * 0.32, freq: 520, to: 1040, dur: 0.28, type: "sawtooth", gain: 0.07 });
      break;
    case "abwehr": // kurzer Abschuss
      noise(ctx, out, { at: t, dur: 0.18, gain: 0.25, lowpass: 2400 });
      tone(ctx, out, { at: t, freq: 180, to: 60, dur: 0.2, type: "triangle", gain: 0.12 });
      break;
    case "treffer": // dumpfer Schlag
      noise(ctx, out, { at: t, dur: 0.7, gain: 0.6, lowpass: 420 });
      tone(ctx, out, { at: t, freq: 90, to: 35, dur: 0.6, type: "sine", gain: 0.3 });
      break;
  }
}
