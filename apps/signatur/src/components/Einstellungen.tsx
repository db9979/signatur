// Einstellungen (im Menü unter „Einstellungen“): Spiel (Lehrmodus, Laufbahn), Klang (Signale und Kulisse mit eigener
// Lautstärke, Vibration), Darstellung (Erscheinungsbild) und Barrierefreiheit (Schriftgröße, hoher Kontrast, Bewegung
// reduzieren, Farbsehschwäche-Modus), Spieldaten.
import type { ReactNode } from "react";
import type { FontSize, Settings, Theme } from "../store.ts";
import { canVibrate, configureFeedback, previewAmbience, previewSignal, unlockAudio } from "../audio/klang.ts";
import { SpieldatenSchalter } from "./Spieldaten.tsx";
import { Chip, Segmented } from "./ui.tsx";

function Gruppe(p: { title: string; children: ReactNode; testId?: string }) {
  return (
    <section className="grid gap-2" data-testid={p.testId} aria-label={p.title}>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-ink2">{p.title}</h3>
      {p.children}
    </section>
  );
}

function Lautstaerke(p: { label: string; value: number; disabled?: boolean; onChange: (v: number) => void; onPreview: () => void; testId: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
      <label className="grid gap-0.5 text-sm">
        <span className="flex justify-between">
          <span className="font-semibold">{p.label}</span>
          <span className="font-mono text-ink2">{Math.round(p.value * 100)} %</span>
        </span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={Math.round(p.value * 100)}
          disabled={p.disabled}
          onChange={(e) => p.onChange(Number(e.target.value) / 100)}
          className="h-11 w-full accent-[var(--sg-accent)] disabled:opacity-40"
          data-testid={p.testId}
        />
      </label>
      <button type="button" disabled={p.disabled} onClick={p.onPreview} className="min-h-11 rounded-lg border border-rule2 bg-card px-3 text-sm font-semibold disabled:opacity-40">
        Hören
      </button>
    </div>
  );
}

export function EinstellungenInhalt(p: { settings: Settings; onSettings: (s: Settings) => void; laufbahn: { alles: boolean; onAlles: (b: boolean) => void } }) {
  const s = p.settings;
  const set = (patch: Partial<Settings>) => {
    const n = { ...s, ...patch };
    p.onSettings(n);
    configureFeedback(n);
    return n;
  };
  return (
    <div className="grid gap-4" data-testid="einstellungen">
      <Gruppe title="Spiel">
        <Chip on={s.teaching} label="Lehrmodus" hint="zeigt die Risiko-Vorschau zusätzlich in Prozent" onClick={() => set({ teaching: !s.teaching })} testId="lehrmodus-schalter" />
        <Chip
          on={p.laufbahn.alles}
          label="Alles freischalten"
          hint="für Erfahrene: alle Schiffe, Schauplätze und Missionen – noch gesperrte Inhalte bringen dann keine Erfahrung"
          onClick={() => p.laufbahn.onAlles(!p.laufbahn.alles)}
          testId="alles-freischalten"
        />
      </Gruppe>
      <Gruppe title="Klang" testId="einstellungen-klang">
        <div className="grid grid-cols-2 gap-2">
          <Chip
            on={s.sound}
            label="Ton"
            hint="Signale und Kulisse"
            onClick={() => {
              const n = set({ sound: !s.sound });
              if (n.sound) {
                unlockAudio();
                previewSignal();
              }
            }}
            testId="ton-schalter"
          />
          <Chip
            on={s.vibration && canVibrate()}
            label="Vibration"
            hint={canVibrate() ? "Warnung, Anflug, Treffer" : "kann dieses Gerät nicht"}
            disabled={!canVibrate()}
            onClick={() => set({ vibration: !s.vibration })}
            testId="vibration-schalter"
          />
        </div>
        <Lautstaerke label="Signale" value={s.signalVolume} disabled={!s.sound} onChange={(v) => set({ signalVolume: v })} onPreview={() => (unlockAudio(), previewSignal())} testId="signal-lautstaerke" />
        <Chip on={s.ambience && s.sound} label="Klangkulisse" hint="Wellen, Maschine, Funk – leise im Hintergrund" disabled={!s.sound} onClick={() => set({ ambience: !s.ambience })} testId="kulisse-schalter" />
        <Lautstaerke
          label="Kulisse"
          value={s.ambienceVolume}
          disabled={!s.sound || !s.ambience}
          onChange={(v) => set({ ambienceVolume: v })}
          onPreview={() => (unlockAudio(), previewAmbience())}
          testId="kulisse-lautstaerke"
        />
      </Gruppe>
      <Gruppe title="Darstellung">
        <Segmented<Theme>
          label="Erscheinungsbild"
          value={s.theme}
          onChange={(theme) => set({ theme })}
          options={[
            { value: "system", label: "System" },
            { value: "light", label: "Hell" },
            { value: "dark", label: "Dunkel" },
          ]}
        />
      </Gruppe>
      <Gruppe title="Barrierefreiheit" testId="barrierefreiheit">
        <Segmented<FontSize>
          label="Schriftgröße"
          value={s.fontSize}
          testId="schriftgroesse"
          onChange={(fontSize) => set({ fontSize })}
          options={[
            { value: "normal", label: "Normal" },
            { value: "gross", label: "Groß" },
            { value: "sehr-gross", label: "Sehr groß" },
          ]}
        />
        <div className="grid gap-2 sm:grid-cols-2">
          <Chip on={s.contrast} label="Hoher Kontrast" hint="kräftigere Schrift und Linien" onClick={() => set({ contrast: !s.contrast })} testId="kontrast-schalter" />
          <Chip on={s.reduceMotion} label="Bewegung reduzieren" hint="keine Wellen, kein Gleiten, Angriffe ohne Animation" onClick={() => set({ reduceMotion: !s.reduceMotion })} testId="bewegung-schalter" />
          <Chip
            on={s.colorSafe}
            label="Farbsehschwäche-Modus"
            hint="Blau/Orange statt Grün/Rot, dazu Muster und Zeichen"
            onClick={() => set({ colorSafe: !s.colorSafe })}
            testId="farbsehen-schalter"
          />
        </div>
        <p className="text-xs text-ink2">Karte und Lage haben Texte für Bildschirmleser; Warnungen werden angesagt.</p>
      </Gruppe>
      <Gruppe title="Daten">
        <SpieldatenSchalter />
      </Gruppe>
    </div>
  );
}
