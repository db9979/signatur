// prefers-reduced-motion als React-Hook: Animationen nur, wenn das System Bewegung erlaubt.
import { useEffect, useState } from "react";

const Q = "(prefers-reduced-motion: reduce)";

// Eigener Schalter „Bewegung reduzieren“ (Einstellungen) zusätzlich zur Systemeinstellung.
let override = false;
const listeners = new Set<() => void>();

export function setMotionOverride(on: boolean): void {
  if (typeof document !== "undefined") document.documentElement.setAttribute("data-bewegung", on ? "aus" : "an");
  if (override === on) return;
  override = on;
  for (const l of listeners) l();
}

export function prefersReducedMotion(): boolean {
  return override || (typeof window !== "undefined" && !!window.matchMedia?.(Q).matches);
}

export function useReducedMotion(): boolean {
  const [r, setR] = useState(prefersReducedMotion);
  useEffect(() => {
    const on = () => setR(prefersReducedMotion());
    const m = window.matchMedia?.(Q);
    m?.addEventListener("change", on);
    listeners.add(on);
    on();
    return () => {
      m?.removeEventListener("change", on);
      listeners.delete(on);
    };
  }, []);
  return r;
}

export function useMedia(query: string): boolean {
  const [r, setR] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(query).matches);
  useEffect(() => {
    const m = window.matchMedia?.(query);
    if (!m) return;
    const on = () => setR(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [query]);
  return r;
}
