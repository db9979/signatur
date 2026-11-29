// 0.8.0 Gemeinsam (REGELN 22): Wer den Datenlink schaltet, strahlt ab – Abstrahlung +1. Ohne Abhängigkeiten zu ship.ts
// (keine Zyklen). Nicht erfassbare Abstrahlung (U-Boot auf Tiefe) bleibt 0; dort gibt es keinen Datenlink.
import type { Rules } from "./rules.ts";
import type { Orders, SigKey } from "./types.ts";

export const DATENLINK_ABSTRAHLUNG = 1;

interface Part {
  base: number;
  mods: { label: string; delta: number }[];
  value: number;
}

export function applyDatenlinkSig(parts: Record<SigKey, Part>, o: Pick<Orders, "datenlink">, R: Rules): void {
  if (!o.datenlink) return;
  const p = parts.abstrahlung;
  if (!p || p.value <= 0) return;
  p.mods.push({ label: "Datenlink", delta: DATENLINK_ABSTRAHLUNG });
  p.value = Math.max(R.sig.min, Math.min(R.sig.max, p.value + DATENLINK_ABSTRAHLUNG));
}
