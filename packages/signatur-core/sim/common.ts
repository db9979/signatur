// Gemeinsame Hilfen der Spielweisen (Stufe 3): Zielentfernung je Mission, Restzüge und Sonderfälle der Missionen
// (Lauschen, Warten am Treffpunkt, Geleit abwarten, Torpedo auf den Geleitzug). Nur Spielerwissen.
import type { GameState, Hex, Orders, Rules } from "../src/index.ts";
import { allHexes, dist, hasEquip, isWater, key, neighbors, objectiveHexes, same, subTorpedoTargets, turnsOf } from "../src/index.ts";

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

/** Zielfelder des Klugen: in der Minenlücke zuerst das im Lagebrief genannte Lückenfeld („Lücke?“), solange die
 *  Lückenreihe noch vor ihm liegt (ohne eigene Minenmarke dort). */
export function klugGoals(s: GameState): Hex[] {
  const o = s.objective;
  const hint = o?.mission === "minenluecke" ? o.gapHint : null;
  if (hint && s.ship.pos.r > hint.r) {
    const mined = (h: Hex) => s.marks.some((m) => m.source === "mine" && same(m.pos, h));
    const row = allHexes(s.map)
      .filter((h) => h.r === hint.r && isWater(s.map, h) && !mined(h))
      .filter((h) => neighbors(h).some((n) => n.r < h.r && isWater(s.map, n)) && neighbors(h).some((n) => n.r > h.r && isWater(s.map, n)))
      .sort((a, b) => dist(a, hint) - dist(b, hint));
    const c = row[0];
    if (c) {
      // Mit Minenmeidesonar erst neben das Feld fahren und horchen, dann hinein
      if (hasEquip(s.ship, "minensonar") && dist(s.ship.pos, c) > 1) {
        const adj = neighbors(c).filter((h) => h.r > c.r && isWater(s.map, h));
        if (adj.length) return adj;
      }
      return [c];
    }
  }
  return goalsOf(s);
}

/** Weg des Klugen erlaubt? Nie über ein Feld mit eigener Minenmarke; in der Minenlücke die Lückenreihe nur am
 *  gewählten Lückenfeld queren. */
export function klugPathOk(s: GameState, path: Hex[]): boolean {
  if (path.some((h) => s.marks.some((m) => m.source === "mine" && same(m.pos, h)))) return false;
  const hint = s.objective?.mission === "minenluecke" ? s.objective.gapHint : null;
  if (!hint || s.ship.pos.r < hint.r) return true;
  const g = s.ship.pos.r > hint.r ? klugGoals(s) : [];
  const gap = g.length === 1 && g[0]?.r === hint.r ? g[0] : null;
  return path.every((h) => h.r !== hint.r || (gap ? same(h, gap) : s.ship.pos.r === hint.r && same(h, s.ship.pos)));
}

/** Wasser-Entfernung zum Ziel über die Zwischenziele des Klugen (Lückenfeld, dann Nordrand). */
export function klugDist(s: GameState): Map<string, number> {
  const g = klugGoals(s);
  const d = distField(s, g);
  if (s.objective?.mission !== "minenluecke" || !s.objective.gapHint || s.ship.pos.r <= s.objective.gapHint.r) return d;
  const rest = goalDist(s).get(key(g[0] as Hex)) ?? 0;
  if (!rest) return d;
  for (const [k, v] of d) d.set(k, v + rest);
  return d;
}

/** Restzüge für die aktuelle Etappe: beim Lauschposten gehen Lauschen und Rückweg ab. */
export function turnsLeft(s: GameState, R: Rules): number {
  const left = turnsOf(s, R) - s.turn + 1;
  const o = s.objective;
  if (o?.mission === "lauschposten" && o.phase !== "zurueck" && o.target) {
    const back = distField(s, objectiveHexes({ ...s, objective: { ...o, phase: "zurueck" } })).get(key(o.target)) ?? 0;
    return Math.max(1, left - (o.quietNeed - o.quiet) - Math.ceil(back / 2));
  }
  // Geleitzug abfangen: nach dem Treffer muss noch der Weg zum nächsten Rand (Nord oder Süd) bleiben
  if (o?.mission === "abfangen" && !o.convoyHit && o.target) {
    const away = distField(s, objectiveHexes({ ...s, objective: { ...o, convoyHit: true } })).get(key(o.target)) ?? 0;
    return Math.max(1, left - Math.ceil(away / 2));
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
