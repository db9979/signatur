// Einreichen einer beendeten Fahrt: Startwert, Einstellung, Ausrüstung und alle Befehle – die Punkte rechnet der Server.
// Dazu das Nachspielen für „Fahrt ansehen“ (gleicher Kern, gleiches Ergebnis).
import type { EquipKey, GameState, Orders } from "../core.ts";
import { RULES, applyEquipment, newGame, resolveTurn } from "../core.ts";
import { tagesToken } from "./tagesToken.ts";

declare const __APP_VERSION__: string;

export interface Submission {
  seed: string;
  shipClass: GameState["ship"]["cls"];
  difficulty: GameState["difficulty"];
  mission: NonNullable<GameState["mission"]>;
  theater: NonNullable<GameState["theater"]>;
  daily: string | null;
  mode?: "normal" | "schnell"; // 0.6.0
  ereignisse?: boolean; // 0.6.0: mit Ereignissen gespielt
  equipment: EquipKey[];
  orders: Orders[];
  rulesVersion: number;
  appVersion: string;
  startToken?: string; // 0.8.1: Start-Token der Tagesfahrt (nur damit zählt sie für die Tagesliste)
}

export function submissionOf(s: GameState): Submission {
  return {
    seed: s.seed,
    shipClass: s.ship.cls,
    difficulty: s.difficulty,
    mission: s.mission ?? "durchbruch",
    theater: s.theater ?? "sund",
    daily: s.daily ?? null,
    mode: s.mode === "schnell" ? "schnell" : "normal",
    ereignisse: !!s.ereignisse,
    equipment: s.ship.equipment,
    orders: s.log.map((t) => t.orders),
    rulesVersion: s.version,
    appVersion: typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "",
    ...(s.daily && typeof localStorage !== "undefined" && tagesToken(s.daily) ? { startToken: tagesToken(s.daily) as string } : {}),
  };
}

/** Kann diese Fahrt eingereicht werden? (beendet, keine Feldzug-Etappe, keine Einführung, normale Regeln) */
export function submittable(s: GameState, campaignLeg: boolean): boolean {
  if (s.status === "laufend" || campaignLeg || s.intro || !s.log.length || s.version !== RULES.version) return false;
  if (typeof location !== "undefined" && new URLSearchParams(location.search).has("karte")) return false;
  return true;
}

/** Eingereichte Fahrt lokal nachspielen (für die Wiederholung). */
export function replayRun(r: Omit<Submission, "rulesVersion" | "appVersion">): GameState {
  let g = newGame(
    {
      seed: r.seed,
      difficulty: r.difficulty,
      shipClass: r.shipClass,
      mission: r.mission,
      theater: r.theater,
      ...(r.daily ? { daily: r.daily } : {}),
      ...(r.mode === "schnell" ? { mode: "schnell" as const } : {}),
      ...(r.ereignisse ? { ereignisse: true } : {}),
    },
    RULES,
  );
  g = applyEquipment(g, r.equipment, RULES);
  for (const o of r.orders) {
    if (g.status !== "laufend") break;
    g = resolveTurn(g, o, RULES);
  }
  return g;
}
