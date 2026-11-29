// Klangkulisse: WebAudio-Graph der Dauerklänge (Wellen, Maschine, Gefahrpuls) und der Funkrausch-Burst.
// Alle Änderungen gleiten vom augenblicklichen Wert aus (glide, weich, ohne Klicks); läuft auch im OfflineAudioContext
// (Pegelmessung in test/klang.test.ts). Die Knoten hängen an einem Ausgang
// (dem Kulisse-Bus in klang.ts); Ein- und Ausblenden der ganzen Kulisse macht der Bus.
import { ENGINE_THUMP_DEPTH, type SceneLevels } from "./kulisse.ts";
import { glide } from "./signale.ts";

/** Zeitkonstante der weichen Übergänge in Sekunden (≈ 3 τ bis zum Ziel). */
const TAU = 0.6;

function noiseBuffer(c: BaseAudioContext, seconds: number): AudioBuffer {
  const len = Math.max(1, Math.floor(c.sampleRate * seconds));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  // leicht „rosa“ gefärbtes Rauschen (einfacher Tiefpass erster Ordnung), wirkt meerartiger als weißes
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = 0.85 * last + 0.15 * (Math.random() * 2 - 1);
    d[i] = last * 2.2;
  }
  // Nahtstelle der Schleife weich machen
  const fade = Math.min(len >> 1, Math.floor(c.sampleRate * 0.05));
  for (let i = 0; i < fade; i++) {
    const k = i / fade;
    d[len - fade + i] = d[len - fade + i] * (1 - k) + d[i] * k;
  }
  return buf;
}

export class AmbienceEngine {
  private readonly c: BaseAudioContext;
  private readonly noise: AudioBuffer;
  private readonly nodes: AudioScheduledSourceNode[] = [];
  private readonly waveFilter: BiquadFilterNode;
  private readonly waveGain: GainNode;
  private readonly swellLfo: OscillatorNode;
  private readonly swellAmt: GainNode;
  private readonly engOsc1: OscillatorNode;
  private readonly engOsc2: OscillatorNode;
  private readonly engFilter: BiquadFilterNode;
  private readonly engGain: GainNode;
  private readonly thumpLfo: OscillatorNode;
  private readonly thumpAmt: GainNode;
  private readonly danOsc: OscillatorNode;
  private readonly danGain: GainNode;
  private readonly danLfo: OscillatorNode;
  private readonly danAmt: GainNode;
  private stopped = false;

  constructor(c: BaseAudioContext, out: AudioNode) {
    this.c = c;
    this.noise = noiseBuffer(c, 3);
    const t = c.currentTime;

    // Wellen: Rauschen → Tiefpass → Gain; langsame Schwellung moduliert Pegel und Filter
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    this.waveFilter = c.createBiquadFilter();
    this.waveFilter.type = "lowpass";
    this.waveFilter.frequency.setValueAtTime(400, t);
    this.waveFilter.Q.value = 0.4;
    this.waveGain = c.createGain();
    this.waveGain.gain.setValueAtTime(0, t);
    src.connect(this.waveFilter).connect(this.waveGain).connect(out);
    this.swellLfo = c.createOscillator();
    this.swellLfo.frequency.setValueAtTime(0.08, t);
    this.swellAmt = c.createGain();
    this.swellAmt.gain.setValueAtTime(0, t);
    this.swellLfo.connect(this.swellAmt).connect(this.waveGain.gain);
    const swellFilt = c.createGain();
    swellFilt.gain.value = 180; // Schwellung macht die Welle auch heller
    this.swellLfo.connect(swellFilt).connect(this.waveFilter.frequency);

    // Maschine: Sägezahn + Unteroktave → Tiefpass → Gain; Kolbenschlag als leichte Amplitudenmodulation
    this.engOsc1 = c.createOscillator();
    this.engOsc1.type = "sawtooth";
    this.engOsc1.frequency.setValueAtTime(40, t);
    this.engOsc2 = c.createOscillator();
    this.engOsc2.type = "sine";
    this.engOsc2.frequency.setValueAtTime(20, t);
    this.engFilter = c.createBiquadFilter();
    this.engFilter.type = "lowpass";
    this.engFilter.frequency.setValueAtTime(200, t);
    this.engFilter.Q.value = 0.9;
    this.engGain = c.createGain();
    this.engGain.gain.setValueAtTime(0, t);
    const engMix2 = c.createGain();
    engMix2.gain.value = 0.8;
    this.engOsc1.connect(this.engFilter);
    this.engOsc2.connect(engMix2).connect(this.engFilter);
    this.engFilter.connect(this.engGain).connect(out);
    this.thumpLfo = c.createOscillator();
    this.thumpLfo.frequency.setValueAtTime(2, t);
    this.thumpAmt = c.createGain();
    this.thumpAmt.gain.setValueAtTime(0, t);
    this.thumpLfo.connect(this.thumpAmt).connect(this.engGain.gain);

    // Gefahr: tiefer Sinuston, dessen Pegel pulsiert (Grundpegel = Pulstiefe, also nie negativ)
    this.danOsc = c.createOscillator();
    this.danOsc.frequency.setValueAtTime(70, t);
    this.danGain = c.createGain();
    this.danGain.gain.setValueAtTime(0, t);
    this.danOsc.connect(this.danGain).connect(out);
    this.danLfo = c.createOscillator();
    this.danLfo.frequency.setValueAtTime(0.8, t);
    this.danAmt = c.createGain();
    this.danAmt.gain.setValueAtTime(0, t);
    this.danLfo.connect(this.danAmt).connect(this.danGain.gain);

    this.nodes.push(src, this.swellLfo, this.engOsc1, this.engOsc2, this.thumpLfo, this.danOsc, this.danLfo);
    for (const n of this.nodes) n.start(t);
  }

  /** Neue Zielwerte weich anfahren. */
  apply(l: SceneLevels): void {
    if (this.stopped) return;
    const t = this.c.currentTime;
    const to = (p: AudioParam, v: number, tau = TAU): void => glide(p, v, t, tau);
    to(this.waveGain.gain, l.waveGain, 1.2);
    to(this.swellAmt.gain, l.waveGain * l.swellDepth, 1.2);
    to(this.swellLfo.frequency, l.swellRate, 2);
    to(this.waveFilter.frequency, l.waveCutoff, 1.2);
    to(this.engGain.gain, l.engineGain, 1.5); // Maschine fährt langsam hoch/runter
    to(this.thumpAmt.gain, l.engineGain * ENGINE_THUMP_DEPTH, 1.5);
    to(this.engOsc1.frequency, l.engineFreq, 2);
    to(this.engOsc2.frequency, l.engineFreq / 2, 2);
    to(this.thumpLfo.frequency, l.engineThump, 2);
    to(this.engFilter.frequency, l.engineCutoff, 1.2);
    to(this.danGain.gain, l.dangerGain);
    to(this.danAmt.gain, l.dangerGain);
    to(this.danOsc.frequency, l.dangerFreq);
    to(this.danLfo.frequency, l.dangerRate);
  }

  /** Kurzer Funkrausch-Burst (Bandpass, zerhackt) über denselben Ausgang. */
  radio(out: AudioNode, gain: number): void {
    if (this.stopped || gain <= 0) return;
    radioBurst(this.c, out, this.noise, gain);
  }

  /** Quellen anhalten und lösen (nach dem Ausblenden des Busses aufrufen). */
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    for (const n of this.nodes) {
      try {
        n.stop();
        n.disconnect();
      } catch {
        /* schon gestoppt */
      }
    }
  }
}

/** Funkrauschen: 0,4–0,7 s gefiltertes Rauschen mit kurzen Aussetzern, weich ein- und ausgeblendet. */
export function radioBurst(c: BaseAudioContext, out: AudioNode, noise: AudioBuffer, gain: number): void {
  const t = c.currentTime + 0.02;
  const dur = 0.4 + Math.random() * 0.3;
  const src = c.createBufferSource();
  src.buffer = noise;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(1500 + Math.random() * 700, t);
  bp.Q.value = 2.5;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.setTargetAtTime(gain, t, 0.015);
  // Aussetzer: kurz absenken, wie ein knisternder Funkkanal
  let at = t + 0.08;
  while (at < t + dur - 0.1) {
    g.gain.setTargetAtTime(gain * 0.25, at, 0.008);
    g.gain.setTargetAtTime(gain, at + 0.03 + Math.random() * 0.03, 0.01);
    at += 0.09 + Math.random() * 0.12;
  }
  g.gain.setTargetAtTime(0, t + dur - 0.06, 0.02);
  src.connect(bp).connect(g).connect(out);
  src.start(t, Math.random() * 2);
  src.stop(t + dur + 0.2);
  src.onended = () => {
    try {
      src.disconnect();
      g.disconnect();
    } catch {
      /* egal */
    }
  };
}
