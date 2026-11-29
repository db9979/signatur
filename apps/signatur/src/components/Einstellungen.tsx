// Einstellungen (Blatt aus dem Menü): Lehrmodus, Ton, Vibration, Erscheinungsbild, Einführung, Fahrt abbrechen.
import type { Settings, Theme } from "../store.ts";
import { canVibrate, configureFeedback, cue, unlockAudio } from "../audio/klang.ts";
import { Guide } from "./Kurzanleitung.tsx";
import { SpieldatenSchalter } from "./Spieldaten.tsx";
import { Button, Chip, Segmented, Sheet } from "./ui.tsx";

declare const __APP_VERSION__: string;

export function SettingsSheet(p: { open: boolean; settings: Settings; onSettings: (s: Settings) => void; onClose: () => void; onIntro: () => void; onAbort: (() => void) | null }) {
  const settings = p.settings;
  return (
    <Sheet open={p.open} title="Einstellungen" onClose={p.onClose}>
      <div className="grid gap-3">
        <Chip on={settings.teaching} label="Lehrmodus" hint="zeigt die Risiko-Vorschau zusätzlich in Prozent" onClick={() => p.onSettings({ ...settings, teaching: !settings.teaching })} testId="lehrmodus-schalter" />
        <div className="grid grid-cols-2 gap-2">
          <Chip
            on={settings.sound}
            label="Ton"
            hint="Sonar, Warnung, Anflug, Treffer"
            onClick={() => {
              const sound = !settings.sound;
              p.onSettings({ ...settings, sound });
              configureFeedback({ ...settings, sound });
              if (sound) {
                unlockAudio();
                cue("ping");
              }
            }}
            testId="ton-schalter"
          />
          <Chip
            on={settings.vibration && canVibrate()}
            label="Vibration"
            hint={canVibrate() ? "Warnung, Anflug, Treffer" : "kann dieses Gerät nicht"}
            disabled={!canVibrate()}
            onClick={() => p.onSettings({ ...settings, vibration: !settings.vibration })}
            testId="vibration-schalter"
          />
        </div>
        <Segmented<Theme>
          label="Erscheinungsbild"
          value={settings.theme}
          onChange={(theme) => p.onSettings({ ...settings, theme })}
          options={[
            { value: "system", label: "System" },
            { value: "light", label: "Hell" },
            { value: "dark", label: "Dunkel" },
          ]}
        />
        <SpieldatenSchalter />
        <Button kind="ghost" onClick={p.onIntro} testId="einfuehrung-starten">
          Einführung starten (geführte erste Fahrt)
        </Button>
        <Guide />
        <a href="/anleitung/signatur-anleitung.pdf" target="_blank" rel="noopener" className="flex min-h-11 items-center justify-center rounded-lg border border-rule2 bg-card px-4 py-2 font-semibold text-ink" data-testid="anleitung-pdf">
          Anleitung (PDF)
        </a>
        {p.onAbort && (
          <Button kind="danger" onClick={p.onAbort}>
            Fahrt abbrechen
          </Button>
        )}
        <p className="text-xs text-ink2">Signatur {__APP_VERSION__} · läuft offline · Spielstand in diesem Browser, mit Konto auf allen Geräten</p>
      </div>
    </Sheet>
  );
}
