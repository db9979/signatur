// Spielweisen der Durchspieltests als reine Funktionen (wie e2e/hilfen.mjs: Feld mit kürzestem Wasserweg zum Ausgang,
// bei Gleichstand das erste in der Reihenfolge der Karte). Für Szenen-Tests und die Suche nach Startwerten.
import type { GameState, Orders } from "../src/core.ts";
import { RULES, allowedSpeeds, envOf, exitDistances, movePaths, resolveTurn } from "../src/core.ts";

export function towardExit(s: GameState, o: Orders): Orders {
  const ex = exitDistances(s.map);
  const paths = movePaths(s, o.speed, RULES, o.depth);
  let best: string | null = null;
  for (const k of paths.keys()) if (best === null || (ex.get(k) ?? 99) < (ex.get(best) ?? 99)) best = k;
  return { ...o, path: best ? (paths.get(best) ?? []) : [] };
}

/** Ein Zug: Fahrstufe, falls verboten die schnellste erlaubte; Ziel Richtung Ausgang. */
export function step(s: GameState, o: Orders): GameState {
  const speeds = allowedSpeeds(s.ship, RULES, envOf(s));
  const speed = speeds.includes(o.speed) ? o.speed : (speeds[speeds.length - 1] ?? "schleich");
  return resolveTurn(s, towardExit(s, { ...o, speed }), RULES);
}
