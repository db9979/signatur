// Menü hinter ☰: Navigation (Start, Laufbahn, Partien, Bestenliste, Auszeichnungen, Konto), Einstellungen (eigene Ansicht),
// Hilfe (Einführung, kurze Einführungen, Kurzanleitung, Was ist neu, Tastenkürzel, Bedienhinweise, Anleitung als PDF) und abgesetzt „Fahrt abbrechen“
// (mit Rückfrage). Unten Version und Speicherort.
import { useState, type ReactNode } from "react";
import type { Settings } from "../store.ts";
import { EinstellungenInhalt } from "./Einstellungen.tsx";
import { Guide } from "./Kurzanleitung.tsx";
import { KURZ, KURZ_KEYS, type KurzKey } from "../einfuehrungen.ts";
import { BackLink, Confirm, Sheet } from "./ui.tsx";

declare const __APP_VERSION__: string;

export type MenuTarget = "start" | "laufbahn" | "partien" | "bestenliste" | "auszeichnungen" | "konto";

function Eintrag(p: { children: ReactNode; onClick: () => void; testId: string; current?: boolean; hint?: string }) {
  return (
    <button
      type="button"
      onClick={p.onClick}
      aria-current={p.current ? "page" : undefined}
      className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left font-semibold ${p.current ? "border-accent bg-inset" : "border-rule2 bg-card"}`}
      data-testid={p.testId}
    >
      <span>
        {p.children}
        {p.hint && <span className="block text-xs font-normal text-ink2">{p.hint}</span>}
      </span>
      <span aria-hidden="true" className="text-ink2">
        ▸
      </span>
    </button>
  );
}

export function Menu(p: {
  open: boolean;
  onClose: () => void;
  screen: string;
  account: string | null;
  settings: Settings;
  onSettings: (s: Settings) => void;
  laufbahn: { alles: boolean; onAlles: (b: boolean) => void };
  onNavigate: (t: MenuTarget) => void;
  onIntro: () => void;
  onKurz: (k: KurzKey) => void; // kurze Einführung erneut zeigen
  onNeu: () => void; // „Was ist neu“
  onKeys: (() => void) | null; // Tastenkürzel (nur mit Tastatur sinnvoll)
  onHints: (() => void) | null; // Bedienhinweise der Fahrt umschalten
  hintsOn: boolean;
  onAbort: (() => void) | null;
}) {
  const [view, setView] = useState<"haupt" | "einstellungen">("haupt");
  const [ask, setAsk] = useState(false);
  const close = () => {
    setView("haupt");
    p.onClose();
  };
  const nav = (t: MenuTarget) => {
    close();
    p.onNavigate(t);
  };
  const settingsView = view === "einstellungen";
  return (
    <>
      <Sheet
        open={p.open}
        title={settingsView ? "Einstellungen" : "Menü"}
        onClose={close}
        testId="menue-blatt"
        head={
          settingsView ? (
            <div className="grid">
              <BackLink label="Menü" onClick={() => setView("haupt")} testId="menue-zurueck" />
              <h2 className="font-serif text-xl font-semibold">Einstellungen</h2>
            </div>
          ) : undefined
        }
      >
        {settingsView ? (
          <EinstellungenInhalt settings={p.settings} onSettings={p.onSettings} laufbahn={p.laufbahn} />
        ) : (
          <div className="grid gap-4">
            <nav aria-label="Seiten" className="grid gap-1.5">
              <Eintrag onClick={() => nav("start")} testId="menue-start" current={p.screen === "start"}>
                Start
              </Eintrag>
              <Eintrag onClick={() => nav("laufbahn")} testId="menue-laufbahn" current={p.screen === "laufbahn"}>
                Laufbahn
              </Eintrag>
              <Eintrag onClick={() => nav("partien")} testId="menue-partien" current={p.screen === "partien"} hint="Jäger gegen Gejagten, mit Konto">
                Partien
              </Eintrag>
              <Eintrag onClick={() => nav("bestenliste")} testId="menue-bestenliste" current={p.screen === "bestenliste"}>
                Bestenliste
              </Eintrag>
              <Eintrag onClick={() => nav("auszeichnungen")} testId="menue-auszeichnungen" current={p.screen === "auszeichnungen"}>
                Auszeichnungen & Statistik
              </Eintrag>
              <Eintrag onClick={() => nav("konto")} testId="menue-konto" current={p.screen === "konto"}>
                {p.account ? `Konto (Kapitän ${p.account})` : "Konto · Anmelden"}
              </Eintrag>
            </nav>
            <Eintrag onClick={() => setView("einstellungen")} testId="menue-einstellungen" hint="Klang, Darstellung, Barrierefreiheit, Laufbahn">
              Einstellungen
            </Eintrag>
            <section className="grid gap-1.5" aria-label="Hilfe">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink2">Hilfe</h3>
              <Eintrag
                onClick={() => {
                  close();
                  p.onIntro();
                }}
                testId="einfuehrung-starten"
                hint="geführte erste Fahrt"
              >
                Einführung
              </Eintrag>
              <details className="rounded-lg border border-rule bg-card p-2 text-sm" data-testid="menue-einfuehrungen">
                <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Kurze Einführungen</summary>
                <div className="mt-1 grid gap-1.5">
                  {KURZ_KEYS.map((k) => (
                    <Eintrag
                      key={k}
                      onClick={() => {
                        close();
                        p.onKurz(k);
                      }}
                      testId={`menue-kurz-${k}`}
                    >
                      {KURZ[k].name}
                    </Eintrag>
                  ))}
                </div>
              </details>
              <Guide />
              <Eintrag
                onClick={() => {
                  close();
                  p.onNeu();
                }}
                testId="menue-neu"
              >
                Was ist neu
              </Eintrag>
              {p.onHints && (
                <Eintrag
                  onClick={() => {
                    p.onHints?.();
                    close();
                  }}
                  testId="menue-hinweise"
                  hint="„Ziel antippen …“ unter der Karte"
                >
                  Bedienhinweise {p.hintsOn ? "ausblenden" : "zeigen"}
                </Eintrag>
              )}
              {p.onKeys && (
                <Eintrag
                  onClick={() => {
                    close();
                    p.onKeys?.();
                  }}
                  testId="menue-kuerzel"
                >
                  Tastenkürzel
                </Eintrag>
              )}
              <a href="/anleitung/signatur-anleitung.pdf" target="_blank" rel="noopener" className="flex min-h-11 items-center rounded-lg border border-rule2 bg-card px-3 py-2 font-semibold text-ink" data-testid="anleitung-pdf">
                Anleitung (PDF)
              </a>
            </section>
            {p.onAbort && (
              <div className="border-t border-rule pt-3">
                <button type="button" onClick={() => setAsk(true)} className="min-h-11 w-full rounded-lg border border-siegel bg-siegel-bg px-4 py-2 font-semibold text-siegel">
                  Fahrt abbrechen
                </button>
              </div>
            )}
            <p className="text-xs text-ink2">Signatur {__APP_VERSION__} · läuft offline · Spielstand in diesem Browser, mit Konto auf allen Geräten</p>
          </div>
        )}
      </Sheet>
      <Confirm
        open={ask}
        title="Fahrt abbrechen?"
        text="Die laufende Fahrt wird verworfen und zählt als abgebrochen. Das lässt sich nicht rückgängig machen."
        yes="Fahrt abbrechen"
        no="Weiterfahren"
        danger
        onNo={() => setAsk(false)}
        onYes={() => {
          setAsk(false);
          close();
          p.onAbort?.();
        }}
      />
    </>
  );
}
