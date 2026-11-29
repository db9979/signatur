// „Was ist neu“ (Texte in neu.ts): nach einem Update einmalig beim Start, sonst aus dem Menü (Hilfe). Die zuletzt
// gesehene Version steht im Einführungs-Stand (Kontenabgleich); bei der Erstinstallation wird sie nur gemerkt.
import { useEffect, useState } from "react";
import { loadStand, saveStand } from "../einfuehrungen.ts";
import { requestSync } from "../konto/abgleichDienst.ts";
import { neuBis, neuSeit, startVersion, type NeuEintrag } from "../neu.ts";
import { Sheet } from "./ui.tsx";

declare const __APP_VERSION__: string;
const VERSION = typeof __APP_VERSION__ === "string" && __APP_VERSION__ ? __APP_VERSION__ : "0.0.0";

/** Gab es vor dieser Version schon Spieldaten in diesem Browser? */
function alteDaten(): boolean {
  try {
    return ["signatur.einstellungen.v1", "signatur.ergebnisse.v1", "signatur.stand.v1"].some((k) => localStorage.getItem(k) !== null);
  } catch {
    return false;
  }
}

function merke(): void {
  const s = loadStand();
  if (s.neu === VERSION) return;
  saveStand({ ...s, neu: VERSION });
  requestSync();
}

export function WasIstNeu(p: { manuell: boolean; onManuellZu: () => void }) {
  const [auto, setAuto] = useState<NeuEintrag[]>([]);
  useEffect(() => {
    const s = loadStand();
    const liste = neuSeit(s.neu ?? startVersion(alteDaten(), VERSION), VERSION);
    if (liste.length) setAuto(liste);
    else merke();
  }, []);
  const offen = p.manuell || auto.length > 0;
  const eintraege = p.manuell ? neuBis(VERSION) : auto;
  const zu = () => {
    merke();
    setAuto([]);
    if (p.manuell) p.onManuellZu();
  };
  return (
    <Sheet open={offen} title="Was ist neu" onClose={zu} testId="was-ist-neu">
      <div className="grid gap-3">
        {eintraege.map((e) => (
          <section key={e.version} data-testid="neu-eintrag" data-version={e.version}>
            <h3 className="font-serif text-lg font-semibold">
              {e.titel} <span className="font-mono text-xs font-normal text-ink2">· {e.version}</span>
            </h3>
            <ul className="mt-1 grid list-disc gap-1 pl-5 text-sm">
              {e.punkte.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
        ))}
        <button type="button" onClick={zu} className="min-h-11 rounded-lg border border-accent bg-accent px-4 font-semibold text-on-accent" data-testid="neu-ok">
          Gut zu wissen
        </button>
      </div>
    </Sheet>
  );
}
