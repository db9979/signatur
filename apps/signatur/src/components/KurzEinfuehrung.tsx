// Kurze Einführungen beim ersten Kontakt (Texte und Auswahl in einfuehrungen.ts): eine Karte im Stil der Einführung,
// nicht modal (die Seite bleibt bedienbar), Schritt für Schritt, „Überspringen“ jederzeit. Auslöser rufen
// zeigeEinfuehrung(key) auf; sie werden nacheinander gezeigt und beim Zeigen als gesehen gemerkt. Aus dem Menü
// (Hilfe) mit force erneut abrufbar. Während der geführten ersten Fahrt bleibt alles stumm (gesperrt).
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { KURZ, loadStand, markiere, saveStand, type KurzKey } from "../einfuehrungen.ts";
import { requestSync } from "../konto/abgleichDienst.ts";

let warte: KurzKey[] = [];
const hoerer = new Set<() => void>();
const melde = () => hoerer.forEach((f) => f());

/** Einführung anfordern; ohne force nur, wenn sie noch nie gezeigt wurde. */
export function zeigeEinfuehrung(k: KurzKey, force = false): void {
  if (!force && loadStand().gesehen[k] !== undefined) return;
  if (warte.includes(k)) return;
  warte = force ? [k, ...warte] : [...warte, k];
  melde();
}

const abo = (f: () => void) => {
  hoerer.add(f);
  return () => hoerer.delete(f);
};
const stand = () => warte;

/** Auslöser: zeigt die genannten Einführungen beim ersten Kontakt (leere Liste: nichts). */
export function useErsterKontakt(keys: KurzKey[]): void {
  const sig = keys.join(",");
  useEffect(() => {
    if (sig) for (const k of sig.split(",") as KurzKey[]) zeigeEinfuehrung(k);
  }, [sig]);
}

export function KurzEinfuehrungHost(p: { gesperrt: boolean; desktop: boolean }) {
  const liste = useSyncExternalStore(abo, stand, stand);
  const [aktiv, setAktiv] = useState<KurzKey | null>(null);
  const [schritt, setSchritt] = useState(0);
  const box = useRef<HTMLDivElement | null>(null);
  // Nächste aus der Warteschlange holen und als gesehen merken
  useEffect(() => {
    if (p.gesperrt || aktiv || !liste.length) return;
    const [k, ...rest] = liste as [KurzKey, ...KurzKey[]];
    warte = rest;
    saveStand(markiere(loadStand(), k, Date.now()));
    requestSync();
    setSchritt(0);
    setAktiv(k);
    melde();
  }, [p.gesperrt, aktiv, liste]);
  const kurz = aktiv ? KURZ[aktiv] : null;
  const st = kurz?.schritte[schritt];
  // Erklärtes Element hervorheben, wenn es zu sehen ist
  useEffect(() => {
    if (!st?.target) return;
    const id = requestAnimationFrame(() => document.querySelector(`[data-testid="${st.target}"]`)?.classList.add("sg-coach"));
    return () => {
      cancelAnimationFrame(id);
      document.querySelectorAll(".sg-coach").forEach((e) => e.classList.remove("sg-coach"));
    };
  }, [st?.target]);
  useEffect(() => {
    if (aktiv) box.current?.focus({ preventScroll: true });
  }, [aktiv]);
  const ende = () => setAktiv(null);
  useEffect(() => {
    if (!aktiv) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && box.current?.contains(document.activeElement)) setAktiv(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aktiv]);
  if (!kurz || !st || p.gesperrt) return null;
  const n = kurz.schritte.length;
  const last = schritt === n - 1;
  const pos = p.desktop ? { left: 16, bottom: 16, width: 400 } : { left: 8, right: 8, bottom: "calc(var(--sg-bar-h, 0px) + 8px)" };
  return (
    <div
      ref={box}
      tabIndex={-1}
      className="fixed z-[45] rounded-xl border-2 border-messing bg-card p-3 shadow-xl outline-none"
      style={pos}
      role="dialog"
      aria-label={`Einführung ${kurz.name}: ${st.title}`}
      data-testid="kurz-einfuehrung"
      data-key={aktiv}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-serif text-lg font-semibold">{st.title}</h2>
        <span className="font-mono text-xs text-ink2" data-testid="kurz-schritt">
          {schritt + 1}/{n}
        </span>
      </div>
      <p className="mt-1 text-sm leading-snug">{st.text}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <button type="button" onClick={ende} className="min-h-11 rounded-lg px-2 text-sm text-ink2 underline" data-testid="kurz-ende">
          {last ? "Schließen" : "Überspringen"}
        </button>
        <div className="flex gap-2">
          {schritt > 0 && (
            <button type="button" onClick={() => setSchritt(schritt - 1)} className="min-h-11 rounded-lg border border-rule2 px-3 font-semibold" data-testid="kurz-zurueck">
              Zurück
            </button>
          )}
          <button type="button" onClick={() => (last ? ende() : setSchritt(schritt + 1))} className="min-h-11 rounded-lg border border-accent bg-accent px-4 font-semibold text-on-accent" data-testid="kurz-weiter">
            {last ? "Verstanden" : "Weiter"}
          </button>
        </div>
      </div>
    </div>
  );
}
