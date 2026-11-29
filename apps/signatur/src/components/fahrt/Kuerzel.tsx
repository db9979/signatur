// Tastenkürzel der Fahrt (PC): 1–3 Fahrt, Q/W/E Abstrahlung (U-Boot: Tiefe), Enter Zug ausführen, Esc Auswahl
// aufheben, ? Kürzelhilfe. Nicht in Eingabefeldern, nicht bei offenem Dialog, nicht mit Strg/Alt/Cmd.
import { useEffect, useRef } from "react";
import type { Depth, Emission, Speed } from "../../core.ts";
import { Sheet } from "../ui.tsx";

export const SPEED_KEYS: Speed[] = ["schleich", "marsch", "aeusserste"];
export const EMISSION_KEYS: Emission[] = ["frei", "begrenzt", "still"];
export const DEPTH_KEYS: Depth[] = ["aufgetaucht", "sehrohr", "tief"];

export interface Shortcuts {
  speed: (i: number) => void;
  second: (i: number) => void; // Abstrahlung bzw. Tiefe
  go: () => void;
  escape: () => void;
  help: () => void;
  arrow?: (dx: number, dy: number) => void; // Ziel-Cursor bewegen
  space?: () => void; // Feld unter dem Cursor als Ziel
  measures?: () => void; // M
  bearing?: () => void; // B: nächste Marke als Bezugspeilung
  lage?: () => void; // L
}

const ARROWS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

export function useShortcuts(h: Shortcuts, enabled: boolean): void {
  const ref = useRef(h);
  ref.current = h;
  useEffect(() => {
    if (!enabled) return;
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.closest("input, textarea, select, [contenteditable=true]") || t.closest('[role="dialog"][aria-modal="true"]'))) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return; // Bildkarte, Menü oder Kürzelhilfe offen
      const k = e.key;
      const idx = "123".indexOf(k);
      const sec = "qwe".indexOf(k.toLowerCase());
      const onButton = !!t && t !== document.body && t.tagName !== "svg" && (t.tagName === "BUTTON" || t.tagName === "A" || t.tagName === "SUMMARY");
      if (ARROWS[k] && ref.current.arrow) {
        if (t && (t.getAttribute("role") === "radio" || t.getAttribute("role") === "tab" || t.tagName === "INPUT")) return; // Pfeile in Gruppen
        const [dx, dy] = ARROWS[k] as [number, number];
        ref.current.arrow(dx, dy);
      } else if (k === " " && ref.current.space) {
        if (onButton) return; // Leertaste auf Knöpfen löst den Knopf aus
        ref.current.space();
      } else if (k.length === 1 && k.toLowerCase() === "m" && ref.current.measures) ref.current.measures();
      else if (k.length === 1 && k.toLowerCase() === "b" && ref.current.bearing) ref.current.bearing();
      else if (k.length === 1 && k.toLowerCase() === "l" && ref.current.lage) ref.current.lage();
      else if (k.length === 1 && idx >= 0) ref.current.speed(idx);
      else if (k.length === 1 && sec >= 0) ref.current.second(sec);
      else if (k === "?") ref.current.help();
      else if (k === "Escape") ref.current.escape();
      else if (k === "Enter") {
        // Auf einem gewöhnlichen Knopf löst Enter den Knopf aus; auf Umschaltern und der Seite führt es den Zug aus
        const role = t?.getAttribute("role");
        const interactive = !!t && (["BUTTON", "A", "SUMMARY", "INPUT", "SELECT", "TEXTAREA"].includes(t.tagName) || role === "tab" || role === "button");
        if (interactive && role !== "radio" && role !== "switch") return;
        ref.current.go();
      } else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [enabled]);
}

const OPEN = "sg-kuerzel";

/** Kürzelhilfe der Fahrt öffnen (aus dem Menü). */
export function openShortcutHelp(): void {
  window.dispatchEvent(new Event(OPEN));
}

/** Auf „Kürzelhilfe öffnen“ hören. */
export function useShortcutHelpOpen(open: () => void): void {
  const ref = useRef(open);
  ref.current = open;
  useEffect(() => {
    const on = () => ref.current();
    window.addEventListener(OPEN, on);
    return () => window.removeEventListener(OPEN, on);
  }, []);
}

const ROWS: [string, string][] = [
  ["1 · 2 · 3", "Fahrt: Schleich · Marsch · Äußerste"],
  ["Q · W · E", "Abstrahlung: Frei · Begrenzt · Still (U-Boot: Tiefe Auf · Sehrohr · Tief)"],
  ["← ↑ → ↓", "Ziel wählen (springt zum nächsten erreichbaren Feld)"],
  ["Leertaste", "Feld unter dem Zielrahmen als Ziel übernehmen"],
  ["M", "Maßnahmen"],
  ["B", "nächste Marke als Bezugspeilung"],
  ["L", "Lage (Warnungen und Kette)"],
  ["Enter", "Zug ausführen"],
  ["Esc", "Ziel und Marke abwählen, Blatt schließen"],
  ["Tab", "Befehle vor Lage und Legende; „Zu den Befehlen springen“ ganz oben"],
  ["?", "diese Hilfe"],
  ["Mausrad", "Karte zoomen (Ziehen verschiebt, „Ganze Karte“ zurück)"],
  ["Klick", "Feld = Ziel, Marke = Bezugspeilung; Zeiger über einer Marke zeigt ihre Kurzinfo"],
];

export function ShortcutHelp(p: { open: boolean; onClose: () => void; hints?: string }) {
  return (
    <Sheet open={p.open} title="Tastenkürzel" onClose={p.onClose}>
      <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5 text-sm" data-testid="kuerzelhilfe">
        {ROWS.map(([k, t]) => (
          <div key={k} className="contents">
            <dt>
              <kbd className="rounded border border-rule2 bg-card px-1.5 font-mono text-xs">{k}</kbd>
            </dt>
            <dd>{t}</dd>
          </div>
        ))}
      </dl>
      {p.hints && <p className="mt-3 text-sm text-ink2">{p.hints}</p>}
    </Sheet>
  );
}
