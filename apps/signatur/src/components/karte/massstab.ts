// Maßstab der Seekarte (Bildpunkte je SVG-Einheit, aus der Kamera) für Ebenen, die eine Mindestgröße auf dem
// Bildschirm brauchen: Beschriftungen mindestens 12 px, bewegte Objekte und Marken nicht winzig, egal wie weit die
// Karte herausgezoomt ist. Dazu Farben und Breiten der hellen Ränder (Halo) für Nacht und offene See.
import { createContext, useContext } from "react";

/** Bildpunkte je SVG-Einheit; Vorgabe für Karten ohne Kamera (etwa 3 px je Einheit am PC). */
export const MapScale = createContext(3);

/** Kleinste Schriftgröße von Kartenbeschriftungen in Bildpunkten. */
export const LABEL_MIN_PX = 12;

/** Größe in SVG-Einheiten: mindestens `base`, auf dem Bildschirm aber mindestens `minPx` Bildpunkte. */
export function atLeastPx(base: number, minPx: number, k: number): number {
  return k > 0 ? Math.max(base, minPx / k) : base;
}

export function useMapScale(): number {
  return useContext(MapScale);
}

/** Schriftgröße einer Kartenbeschriftung (SVG-Einheiten): Grundgröße, aber nie unter 12 px. */
export function useLabelSize(base: number): number {
  return atLeastPx(base, LABEL_MIN_PX, useMapScale());
}

/** Kontrastrand hinter Kartenschrift (paint-order: stroke): Kartenfarbe, etwa ein Drittel der Schriftgröße. */
export function labelHalo(fontSize: number) {
  return { stroke: "var(--sg-card)", strokeWidth: fontSize * 0.34, strokeLinejoin: "round" as const, paintOrder: "stroke" as const };
}

/** Heller Rand um Marken und bewegte Objekte – hebt sie von dunkler See und Nacht ab (hell und dunkel). */
export const HALO = "var(--sg-foam)";

/** Ungefähre Breite einer Beschriftung (SVG-Einheiten), um sie im Kartenrand zu halten. */
export function labelWidth(text: string, fontSize: number): number {
  return text.length * fontSize * 0.56;
}

/** x-Lage einer mittig gesetzten Beschriftung so verschieben, dass sie ganz in [0, w] liegt. */
export function keepInside(x: number, text: string, fontSize: number, w: number, pad = 1.5): number {
  const half = labelWidth(text, fontSize) / 2;
  if (half * 2 + 2 * pad >= w) return w / 2;
  return Math.min(w - pad - half, Math.max(pad + half, x));
}
