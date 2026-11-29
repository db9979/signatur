// Seitengerüst für alle Bildschirmgrößen: Bildschirmklasse (Handy, Tablet, PC), Höhe der Kopfzeile als CSS-Variable
// (--sg-head-h), volle Resthöhe für Seiten ohne Seiten-Scrollen und ein fester Fuß für Seiten mit Handlungsknopf.
import { useLayoutEffect, type ReactNode } from "react";
import { useMedia } from "../../util/bewegung.ts";

export type Groesse = "handy" | "tablet" | "pc";

/** Handy unter 768 px, Tablet 768–1023 px, PC ab 1024 px Breite. */
export function useGroesse(): Groesse {
  const pc = useMedia("(min-width: 1024px)");
  const tablet = useMedia("(min-width: 768px)");
  return pc ? "pc" : tablet ? "tablet" : "handy";
}

/** Bedienung mit dem Finger (grober Zeiger): dann vergrößert der erste Tipp auf kleine Felder. */
export function useFinger(): boolean {
  return useMedia("(pointer: coarse)");
}

/** Höhe der Kopfzeile messen und als --sg-head-h bereitstellen (die Kopfzeile wächst, wenn sie umbricht). */
export function useKopfHoehe(): void {
  useLayoutEffect(() => {
    const head = document.querySelector("header");
    if (!head) return;
    const set = () => document.documentElement.style.setProperty("--sg-head-h", `${Math.ceil(head.getBoundingClientRect().height)}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(head);
    return () => ro.disconnect();
  }, []);
}

/** Sichtbare Höhe unter der Kopfzeile (ohne sichere Ränder): so hoch darf eine Seite ohne Seiten-Scrollen sein. */
export const RESTHOEHE = "calc(100dvh - var(--sg-head-h, 56px) - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))";

/** Fester Fuß am unteren Rand der Seite (sticky) oder einer Spalte fester Höhe (`column`): Handlungsknöpfe bleiben
 *  sichtbar, der Inhalt scrollt darüber. */
export function Fuss({ children, column }: { children: ReactNode; column?: boolean }) {
  if (column) return <div className="border-t border-rule pt-2">{children}</div>;
  return (
    <div className="sticky bottom-0 z-20 -mx-3 border-t border-rule bg-paper/95 px-3 py-2 backdrop-blur" style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom, 0px))" }}>
      {children}
    </div>
  );
}
