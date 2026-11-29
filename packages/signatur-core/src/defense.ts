// Abwehr (Vorlage 7): Warnzeit bestimmt die Abwehrschritte; Täuschkörper wirken umso besser, je kleiner die
// passende Signatur ist. Dazu Torpedo, Schaden und Feuer.
import type { Rng } from "./rng.ts";
import { chance } from "./rng.ts";
import type { Rules } from "./rules.ts";
import type { Emission, ShipState } from "./types.ts";

export type Warning = "lang" | "normal" | "kurz";

export const WARNING_NAMES: Record<Warning, string> = {
  lang: "lang (Fla-FK, Täuschkörper, Nahbereich)",
  normal: "normal (Täuschkörper, Nahbereich)",
  kurz: "kurz (nur Nahbereich)",
};

export function warningTime(emission: Emission, shooterDist: number, R: Rules): Warning {
  if (emission === "still" || shooterDist <= R.defense.shortMaxDist) return "kurz";
  if (emission === "frei" && shooterDist >= R.defense.longMinDist) return "lang";
  return "normal";
}

/** Täuschkörper-Chance je Flugkörper bei gegebener Signatur des Suchkopfs (Radar oder IR). */
export function decoyChance(sig: number, R: Rules): number {
  const d = R.defense;
  const p = d.decoyBase + d.decoyPerPoint * (d.decoyRef - sig);
  return Math.max(d.decoyMin, Math.min(d.decoyMax, p));
}

export interface MissileResult {
  fla: boolean | null; // null: Stufe nicht eingesetzt
  tk: boolean | null;
  ciws: boolean | null;
  treffer: boolean;
}

export interface SalvoResult {
  hits: number;
  lines: string[];
  warning: Warning;
  missiles: MissileResult[]; // Stufe 3: je Flugkörper
}

/** Einen Anflug von `count` Flugkörpern abwehren. radarSig/irSig: Signaturen in Richtung des Schützen. */
export function defendSalvo(
  rng: Rng,
  ship: ShipState,
  count: number,
  warning: Warning,
  radarSig: number,
  irSig: number,
  R: Rules,
): SalvoResult {
  const d = R.defense;
  const lines: string[] = [`Warnzeit ${WARNING_NAMES[warning]}.`];
  const ms: MissileResult[] = Array.from({ length: count }, () => ({ fla: null, tk: null, ciws: null, treffer: false }));
  const flying = () => ms.filter((m) => m.fla !== true && m.tk !== true && m.ciws !== true);
  if (warning === "lang" && ship.flaFk > 0) {
    let killed = 0;
    let fired = 0;
    for (const m of flying()) {
      let down = false;
      let tried = false;
      for (let s = 0; s < d.flaPerMissile && ship.flaFk > 0 && !down; s++) {
        ship.flaFk--;
        fired++;
        tried = true;
        down = chance(rng, d.fla);
      }
      if (tried) m.fla = down;
      if (down) killed++;
    }
    ship.defenseUsed += fired;
    lines.push(`Flugabwehr-FK: ${fired} abgefeuert, ${killed} Flugkörper zerstört.`);
  }
  if (flying().length > 0 && warning !== "kurz" && ship.decoys > 0) {
    ship.decoys--;
    ship.defenseUsed++;
    let fooled = 0;
    for (const m of flying()) {
      const radarSeeker = chance(rng, d.radarSeekerShare);
      const p = decoyChance(radarSeeker ? radarSig : irSig, R);
      m.tk = chance(rng, p);
      if (m.tk) fooled++;
    }
    lines.push(
      `Täuschkörper: ${fooled} abgelenkt (Radar ${radarSig} → ${Math.round(decoyChance(radarSig, R) * 100)} %, IR ${irSig} → ${Math.round(decoyChance(irSig, R) * 100)} %).`,
    );
  }
  if (flying().length > 0) {
    let killed = 0;
    for (const m of flying()) {
      m.ciws = chance(rng, d.ciws);
      if (m.ciws) killed++;
    }
    lines.push(`Nahbereichsabwehr: ${killed} zerstört.`);
  }
  const rest = flying();
  for (const m of rest) m.treffer = true;
  const alive = rest.length;
  if (alive > 0) lines.push(`${alive} Treffer!`);
  else lines.push("Alle Flugkörper abgewehrt.");
  return { hits: alive, lines, warning, missiles: ms };
}

/** Torpedo: Ausweichen bei Äußerster Fahrt, Schlepptäuschkörper (Ausrüstung) zusätzlich. */
export function torpedoChance(fullSpeed: boolean, towedDecoy: boolean, R: Rules): number {
  return Math.min(0.95, (fullSpeed ? R.defense.torpedoEvade : 0) + (towedDecoy ? R.equipment.towedDecoy : 0));
}

export function torpedoAttack(rng: Rng, fullSpeed: boolean, R: Rules, towedDecoy = false): { hit: boolean; line: string } {
  const p = torpedoChance(fullSpeed, towedDecoy, R);
  if (p > 0 && chance(rng, p)) {
    const how = towedDecoy && fullSpeed ? "Ausweichmanöver und Schlepptäuschkörper" : towedDecoy ? "Schlepptäuschkörper" : "Ausweichmanöver bei Äußerster Fahrt";
    return { hit: false, line: `${how}: Torpedo läuft vorbei (${Math.round(p * 100)} %).` };
  }
  return { hit: true, line: `Torpedotreffer! (Ausweichen ${Math.round(p * 100)} %)` };
}

export function applyDamage(ship: ShipState, dmg: number, hits: number): void {
  if (hits <= 0) return;
  ship.hull = Math.max(0, ship.hull - dmg * hits);
  ship.hits += hits;
  ship.fire = true;
}
