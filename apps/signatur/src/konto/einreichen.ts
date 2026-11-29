// Einreichen einer beendeten Fahrt: Startwert, Einstellung, Ausrüstung und alle Befehle – die Punkte rechnet der Server.
// Dazu das Nachspielen für „Fahrt ansehen“ (gleicher Kern, gleiches Ergebnis).
import type { EquipKey, GameState, Orders } from "../core.ts";
import { RULES, applyEquipment, newGame, resolveTurn } from "../core.ts";

declare const __APP_VERSION__: string;

export interface Submission {
  seed: string;
  shipClass: GameState["ship"]["cls"];
  difficulty: GameState["difficulty"];
  mission: NonNullable<GameState["mission"]>;
  theater: NonNullable<GameState["theater"]>;
  daily: string | null;
  equipment: EquipKey[];
  orders: Orders[];
  rulesVersion: number;
  appVersion: string;
}

export function submissionOf(s: GameState): Submission {
  return {
    seed: s.seed,
    shipClass: s.ship.cls,
    difficulty: s.difficulty,
    mission: s.mission ?? "durchbruch",
    theater: s.theater ?? "sund",
    daily: s.daily ?? null,
    equipment: s.ship.equipment,
    orders: s.log.map((t) => t.orders),
    rulesVersion: s.version,
    appVersion: typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "",
  };
}

/** Kann diese Fahrt eingereicht werden? (beendet, keine Feldzug-Etappe, keine Einführung, normale Regeln) */
export function submittable(s: GameState, campaignLeg: boolean): boolean {
  if (s.status === "laufend" || campaignLeg || !s.log.length || s.version !== RULES.version) return false;
  if (typeof location !== "undefined" && new URLSearchParams(location.search).has("karte")) return false;
  return true;
}

/** Eingereichte Fahrt lokal nachspielen (für die Wiederholung). */
export function replayRun(r: Omit<Submission, "rulesVersion" | "appVersion">): GameState {
  let g = newGame({ seed: r.seed, difficulty: r.difficulty, shipClass: r.shipClass, mission: r.mission, theater: r.theater, ...(r.daily ? { daily: r.daily } : {}) }, RULES);
  g = applyEquipment(g, r.equipment, RULES);
  for (const o of r.orders) {
    if (g.status !== "laufend") break;
    g = resolveTurn(g, o, RULES);
  }
  return g;
}
