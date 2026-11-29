// Zurück-Taste des Browsers bzw. Android: jeder Bildschirm ist ein Eintrag in der History. Offene Tafeln, Blätter und
// Dialoge melden sich hier an und werden mit „Zurück“ zuerst geschlossen; erst dann wechselt der Bildschirm.
// Die Fahrt selbst fragt vorher nach („Fahrt bleibt gespeichert – zum Start?“), siehe App.tsx.
import { useEffect, useRef } from "react";

type Closer = () => void;
const overlays: Closer[] = [];

/** Offene Überlagerung anmelden: „Zurück“ schließt sie zuerst. */
export function useBackClose(open: boolean, close: () => void): void {
  const ref = useRef(close);
  ref.current = close;
  useEffect(() => {
    if (!open) return;
    const fn: Closer = () => ref.current();
    overlays.push(fn);
    return () => {
      const i = overlays.lastIndexOf(fn);
      if (i >= 0) overlays.splice(i, 1);
    };
  }, [open]);
}

/** Bildschirm mit der History verbinden. `onBack(prev)` entscheidet, was „Zurück“ auf diesem Bildschirm tut:
 *  true = Wechsel zu `prev` erlaubt, false = bleiben (z. B. Rückfrage zeigen). */
export function useScreenHistory<S extends string>(screen: S, go: (s: S) => void, onBack: (from: S, to: S) => boolean, title: (s: S) => string): void {
  const cur = useRef(screen);
  const fromPop = useRef(false);
  const goRef = useRef(go);
  goRef.current = go;
  const backRef = useRef(onBack);
  backRef.current = onBack;

  // Erster Eintrag ersetzen, danach je Wechsel einen neuen anlegen (außer der Wechsel kam selbst aus „Zurück“)
  useEffect(() => {
    if (typeof history === "undefined") return;
    if (!history.state || typeof history.state.sg !== "string") history.replaceState({ sg: screen, n: 0 }, "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    document.title = `${title(screen)} · Signatur`;
    if (cur.current === screen) return;
    cur.current = screen;
    if (fromPop.current) {
      fromPop.current = false;
      return;
    }
    history.pushState({ sg: screen }, "");
  }, [screen, title]);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const to = (e.state?.sg as S | undefined) ?? ("start" as S);
      const top = overlays[overlays.length - 1];
      if (top) {
        // Überlagerung schließen und den Bildschirm-Eintrag wiederherstellen
        history.pushState({ sg: cur.current }, "");
        top();
        return;
      }
      if (to === cur.current) return;
      if (!backRef.current(cur.current, to)) {
        history.pushState({ sg: cur.current }, "");
        return;
      }
      fromPop.current = true;
      goRef.current(to);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
}
