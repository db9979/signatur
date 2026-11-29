// Signaturaufschlag eigener Waffen im Zug des Einsatzes (REGELN 21). Ohne Abhängigkeiten zu ship.ts (keine Zyklen).
import type { Rules } from "./rules.ts";
import type { Orders, SigKey, WaffenArt } from "./types.ts";

export const WAFFEN_NAMEN: Record<WaffenArt, string> = {
  fla: "Luftabwehr",
  seeziel: "Seezielflugkörper",
  ujagd: "Leichttorpedo",
  mine: "Mine",
};

/** Regelblock einer Waffe (Minen liegen unter `minen`). */
export function waffenRegel(art: WaffenArt, R: Rules) {
  return art === "mine" ? R.waffen.minen : R.waffen[art];
}

/** Aufschläge dieses Zugs je Signatur. */
export function waffenSig(o: Pick<Orders, "waffe">, R: Rules): { sig: SigKey; delta: number }[] {
  if (!o.waffe) return [];
  const up = waffenRegel(o.waffe.art, R).sig;
  return (Object.entries(up) as [SigKey, number][]).filter(([, d]) => d).map(([sig, delta]) => ({ sig, delta }));
}

interface Part {
  base: number;
  mods: { label: string; delta: number }[];
  value: number;
}

/** Aufschläge in die Signaturteile einrechnen (nicht erfassbare Teile bleiben 0). */
export function applyWaffenSig(parts: Record<SigKey, Part>, o: Pick<Orders, "waffe">, R: Rules): void {
  if (!o.waffe) return;
  const label = o.waffe.art === "mine" ? "Mine legen" : `${WAFFEN_NAMEN[o.waffe.art]} (Abschuss)`;
  for (const { sig, delta } of waffenSig(o, R)) {
    const p = parts[sig];
    if (!p || p.value <= 0) continue;
    p.mods.push({ label, delta });
    p.value = Math.max(R.sig.min, Math.min(R.sig.max, p.value + delta));
  }
}
