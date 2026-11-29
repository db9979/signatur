// Gemeinsame Hilfen der Spielweisen (Stufe 3): Zielentfernung je Mission, Restzüge und Sonderfälle der Missionen
// (Lauschen, Warten am Treffpunkt, Geleit abwarten, Torpedo auf den Geleitzug). Nur Spielerwissen.
import type { GameState, Hex, Orders, Rules } from "../src/index.ts";
import { dist, isWater, key, neighbors, objectiveHexes, same, subTorpedoTargets, turnsOf } from "../src/index.ts";

/** Wasser-Entfernung jedes Felds zum nächsten Zielfeld (mehrere Quellen). */
export function distField(s: GameState, goals: Hex[]): Map<string, number> {
  const out = new Map<string, number>();
  let front = goals.filter((g) => isWater(s.map, g));
  for (const g of front) out.set(key(g), 0);
  let d = 0;
  while (front.length) {
    d++;
    const nx: Hex[] = [];
    for (const h of front)
      for (const n of neighbors(h)) {
        if (!isWater(s.map, n) || out.has(key(n))) continue;
        out.set(key(n), d);
        nx.push(n);
      }
    front = nx;
  }
  return out;
}

/** Zielfelder aus Spielersicht; Geleitzug abfangen vor dem Treffer: jüngste Marke des Geleitzugs. */
export function goalsOf(s: GameState): Hex[] {
  const o = s.objective;
  if (o?.mission === "abfangen" && !o.convoyHit) {
    const m = s.marks.filter((x) => x.variant === "geleitzug" && x.source !== "ziel" && x.source !== "lagebrief" && x.turn >= s.turn - 2).sort((a, b) => b.turn - a.turn)[0];
    return m ? [m.pos] : o.target ? [o.target] : [];
  }
  if (o?.mission === "abschuetteln") {
    // weg vom Aufklärer: die Ecke, die am weitesten von der jüngsten Fliegermarke liegt
    const air = s.marks.filter((x) => x.kind === "aufklaerer").sort((a, b) => b.turn - a.turn)[0];
    const from = air?.pos ?? s.map.start;
    const corners = [
      { c: 0, r: 0 },
      { c: s.map.cols - 1, r: 0 },
      { c: 0, r: s.map.rows - 1 },
      { c: s.map.cols - 1, r: s.map.rows - 1 },
    ].filter((h) => isWater(s.map, h));
    return [corners.sort((a, b) => dist(b, from) - dist(a, from))[0] ?? s.map.start];
  }
  return objectiveHexes(s);
}

export function goalDist(s: GameState): Map<string, number> {
  return distField(s, goalsOf(s));
}

/** Restzüge für die aktuelle Etappe: beim Lauschposten gehen Lauschen und Rückweg ab. */
export function turnsLeft(s: GameState, R: Rules): number {
  const left = turnsOf(s, R) - s.turn + 1;
  const o = s.objective;
  if (o?.mission === "lauschposten" && o.phase !== "zurueck" && o.target) {
    const back = distField(s, objectiveHexes({ ...s, objective: { ...o, phase: "zurueck" } })).get(key(o.target)) ?? 0;
    return Math.max(1, left - (o.quietNeed - o.quiet) - Math.ceil(back / 2));
  }
  return left;
}

/** Sonderfälle der Mission: liefert fertige Befehle oder null (dann normal fahren). */
export function missionOverride(s: GameState, base: Orders, R: Rules): Orders | null {
  const o = s.objective;
  if (!o) return null;
  const still: Orders = { ...base, path: [], emission: "still", speed: "schleich" };
  if (o.mission === "lauschposten" && o.phase !== "zurueck" && o.target && same(s.ship.pos, o.target)) return still;
  if (o.mission === "treffpunkt" && o.target && o.meetTurn !== null) {
    if (same(s.ship.pos, o.target)) return still;
    if (s.turn < o.meetTurn - 1 && dist(s.ship.pos, o.target) <= 2) return still;
  }
  if (o.mission === "geleit" && s.escort) {
    if (o.shipArrived) return { ...still, emission: base.emission };
    if (dist(s.ship.pos, s.escort.pos) >= 3) return { ...base, path: [] };
  }
  if (o.mission === "abfangen" && !o.convoyHit) {
    const t = subTorpedoTargets(s, R).find((m) => m.variant === "geleitzug");
    if (t && (s.ship.torpedoes ?? 0) > 0) return { ...base, torpedoTarget: t.id, irSuppression: false, degauss: false, snorkel: false, fightFire: false };
  }
  return null;
}
