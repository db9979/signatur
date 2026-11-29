// Risiko-Vorschau für die geplante Haltung: gegen vermutete Orte (Marken) gerechnet wie der Lehrmodus, aber je
// Bedrohungsart zusammengefasst. Ohne Lehrmodus nur gering/mittel/hoch, mit Lehrmodus in Prozent.
import type { GameState, Orders, ThreatType } from "../core.ts";
import { RULES, THREAT_NAMES, detectionChance, forecast, same, signatures, envOf, threshold } from "../core.ts";

export type RiskLevel = "keins" | "gering" | "mittel" | "hoch";

export interface Risk {
  kind: ThreatType;
  name: string;
  prob: number; // höchste Wahrscheinlichkeit aller Marken dieser Art
  level: RiskLevel;
  shadowed: boolean; // alle Marken dieser Art abgeschattet
  count: number;
}

export const RISK_NAMES: Record<RiskLevel, string> = { keins: "keins", gering: "gering", mittel: "mittel", hoch: "hoch" };

export function riskLevel(p: number): RiskLevel {
  if (p <= 0) return "keins";
  if (p < 0.17) return "gering";
  if (p < 0.42) return "mittel";
  return "hoch";
}

/** Risiko je vermuteter Bedrohungsart am Zielfeld der geplanten Befehle. */
export function riskPreview(s: GameState, planned: Orders): Risk[] {
  const by = new Map<ThreatType, Risk>();
  const add = (kind: ThreatType, prob: number, shadowed: boolean) => {
    const old = by.get(kind);
    if (!old) {
      by.set(kind, { kind, name: THREAT_NAMES[kind], prob, level: riskLevel(prob), shadowed, count: 1 });
      return;
    }
    old.count++;
    old.shadowed = old.shadowed && shadowed;
    if (prob > old.prob) {
      old.prob = prob;
      old.level = riskLevel(prob);
    }
  };
  const marks = new Map(s.marks.map((m) => [m.id, m]));
  for (const f of forecast(s, planned, threshold(s, RULES), RULES)) {
    const m = marks.get(f.markId);
    if (m) add(m.kind, f.prob, f.shadowed);
  }
  // Minen: Treffer bei Einfahrt in ein vermintes Feld (2W6 + max(Magnetik, Akustik) ≥ 9).
  const sig = signatures(s.ship, planned, envOf(s), RULES);
  for (const m of s.marks) {
    if (m.kind !== "minenfeld") continue;
    const enters = planned.path.some((h) => same(h, m.pos));
    const p = enters ? detectionChance(Math.max(sig.magnetik, sig.akustik), 0, RULES.mines.need) : 0;
    add("minenfeld", p, false);
  }
  return [...by.values()].sort((a, b) => b.prob - a.prob);
}

export function worstRisk(list: Risk[]): RiskLevel {
  const order: RiskLevel[] = ["keins", "gering", "mittel", "hoch"];
  return list.reduce<RiskLevel>((w, r) => (order.indexOf(r.level) > order.indexOf(w) ? r.level : w), "keins");
}
