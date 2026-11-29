// Töne, Vibration und Klangkulisse. Alle Klänge werden mit WebAudio erzeugt (keine Tondateien). Der AudioContext
// entsteht erst bei der ersten Berührung – vorher bleibt es still (Browser-Regel und Wunsch: „Ton aus bis zur ersten
// Berührung“). Zwei Busse am selben Context: Signale (cue-Töne, signale.ts) und Kulisse (Dauerklänge, eigene
// Lautstärke); beide laufen über einen Begrenzer (nie übersteuert). Alle Pegeländerungen gleiten (glide) – kein Knacken.
//
// iOS/Safari: der Context startet „suspended“ und kann nach einem Anruf, dem Sperrbildschirm oder einem Wechsel der App
// „interrupted“ oder wieder „suspended“ sein. Er wird bei jeder Berührung fortgesetzt (touchend/pointerdown/keydown;
// resume() wirkt dort nur in einer Benutzergeste), bei verborgener Seite weich ausgeblendet und angehalten, beim
// Zurückkehren fortgesetzt und wieder eingeblendet.
import { sceneKey, sceneLevels, type AmbienceScene } from "./kulisse.ts";
import { AmbienceEngine } from "./kulisse-motor.ts";
import { glide, playCue, type Cue } from "./signale.ts";

export type { AmbienceScene, SceneLevels } from "./kulisse.ts";
export { sceneLevels } from "./kulisse.ts";
export type { Cue } from "./signale.ts";

/** Vorgaben der Lautstärken (wie in den Einstellungen): Kulisse leise, Signale deutlich, aber nicht schrill. */
export const DEFAULT_AMBIENCE_VOLUME = 0.35;
export const DEFAULT_SIGNAL_VOLUME = 0.8;

let ctx: AudioContext | null = null;
let sigBus: GainNode | null = null;
let ambBus: GainNode | null = null;
let soundOn = true;
let vibrateOn = true;
let unlocked = false;
let primed = false;
let ambienceOn = true;
let ambienceVol = DEFAULT_AMBIENCE_VOLUME;
let signalVol = DEFAULT_SIGNAL_VOLUME;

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
/** Läuft der Context nicht (suspended, oder unter iOS „interrupted“)? */
const halted = (c: AudioContext): boolean => (c.state as string) !== "running" && c.state !== "closed";

/** Einstellungen übernehmen. sound: false schaltet alles stumm; Lautstärken 0..1. */
export function configureFeedback(o: { sound: boolean; vibration: boolean; ambience?: boolean; ambienceVolume?: number; signalVolume?: number }): void {
  soundOn = o.sound;
  vibrateOn = o.vibration;
  ambienceOn = o.ambience ?? true;
  ambienceVol = clamp01(o.ambienceVolume, DEFAULT_AMBIENCE_VOLUME);
  signalVol = clamp01(o.signalVolume, DEFAULT_SIGNAL_VOLUME);
  if (unlocked && soundOn) ensureContext();
  refresh();
}

/** Bei jeder Berührung aufrufen (pointerdown/keydown): erlaubt Töne und setzt einen angehaltenen Context fort. */
export function unlockAudio(): void {
  unlocked = true;
  if (!soundOn) return;
  ensureContext();
  refresh();
}

/** In einer Benutzergeste: angehaltenen Context fortsetzen; beim ersten Mal ein stummer Puffer (ältere iOS-Versionen). */
function wake(): void {
  if (!ctx || !soundOn || !visible()) return;
  if (!primed) {
    primed = true;
    try {
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      /* egal: nur eine Hilfe für alte Safari-Versionen */
    }
  }
  if (halted(ctx)) void ctx.resume().catch(() => {});
}

function ensureContext(): void {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC({ latencyHint: "interactive" });
      // Begrenzer als Sicherheit: greift erst knapp unter Vollaussteuerung, sonst unhörbar
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 3;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.2;
      limiter.connect(ctx.destination);
      sigBus = ctx.createGain();
      sigBus.gain.value = 0;
      sigBus.connect(limiter);
      ambBus = ctx.createGain();
      ambBus.gain.value = 0;
      ambBus.connect(limiter);
      ctx.onstatechange = () => refresh();
      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", onVisibility);
        window.addEventListener("pagehide", onVisibility);
        window.addEventListener("pageshow", onVisibility);
        // iOS zählt touchend (nicht pointerdown) als Geste, die Audio freigibt
        for (const ev of ["touchend", "pointerdown", "keydown"]) window.addEventListener(ev, wake, { capture: true, passive: true });
      }
    }
    wake();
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
    if (soundOn && halted(ctx)) void ctx.resume().catch(() => {});
    refresh();
  } else {
    // erst weich ausblenden, dann anhalten (spart Akku, keine Klicks)
    fadeBus(ambBus, 0, 0.05);
    fadeBus(sigBus, 0, 0.05);
    suspendTimer = setTimeout(() => {
      suspendTimer = null;
      if (ctx && !visible() && ctx.state === "running") void ctx.suspend().catch(() => {});
    }, 400);
  }
}

function fadeBus(bus: GainNode | null, v: number, tau: number): void {
  if (!bus || !ctx) return;
  glide(bus.gain, v, ctx.currentTime, tau);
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
  playCue(ctx, sigBus, c, ctx.currentTime + 0.02);
}
