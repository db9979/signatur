// Missionen (Abschnitt 15.2 und 15.8): Zielsetzung, Zuganzahl, Kartenänderung der Minenlücke, Zielfelder für Anzeige
// und Simulation, Erfolgsprüfung. Erfolg ist für jede Mission der Status „durchbruch“ (Auftrag erfüllt).
import type { Hex } from "./hex.ts";
import { bearing, dist, fmtBearing, key, neighbors, same } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance, int, pick } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { allHexes, bfs, exitDistances, isWater, pathTo, terrain } from "./map.ts";
import type { GameMap, GameState, MissionKey, Objective, TheaterKey } from "./types.ts";

export const MISSION_KEYS: MissionKey[] = ["durchbruch", "lauschposten", "geleit", "minenluecke", "abfangen", "sperrlinie", "treffpunkt", "abschuetteln"];

export function missionOf(s: Pick<GameState, "mission">): MissionKey {
  return s.mission ?? "durchbruch";
}

export function missionName(k: MissionKey, R: Rules): string {
  return R.missions[k].name;
}

/** Zuganzahl dieser Fahrt (fehlt im Spielstand: RULES.turns). */
export function turnsOf(s: Pick<GameState, "turns">, R: Rules): number {
  return s.turns ?? R.turns;
}

export function emptyObjective(mission: MissionKey, R: Rules): Objective {
  return {
    mission,
    target: null,
    quiet: 0,
    quietNeed: mission === "lauschposten" ? R.missions.lauschposten.quiet : 0,
    phase: "hin",
    gap: null,
    gapHint: null,
    convoyHit: false,
    shipArrived: false,
    meetTurn: null,
    met: false,
    zeroTurns: 0,
  };
}

/** Minenlücke: eine Reihe im mittleren Drittel wird zur flachen Durchfahrt (2–4 Felder), alle anderen Felder der Reihe
 *  werden Land. Liefert die Felder der Durchfahrt und die unverminte Lücke, oder null, wenn es nicht geht. */
export function carveMineGap(rng: Rng, m: GameMap): { map: GameMap; segment: Hex[]; gap: Hex } | null {
  const tree = bfs(m, m.start);
  const exits = allHexes(m).filter((h) => h.r === 0 && tree.has(key(h)));
  if (!exits.length) return null;
  const path = pathTo(tree, exits.sort((a, b) => (tree.get(key(a))?.d ?? 99) - (tree.get(key(b))?.d ?? 99))[0] as Hex) ?? [];
  const band = path.filter((h) => h.r >= Math.round(m.rows * 0.3) && h.r <= Math.round(m.rows * 0.6));
  for (let attempt = 0; attempt < 8 && band.length; attempt++) {
    const p = pick(rng, band);
    const w = int(rng, 2, 4);
    const cols: number[] = [p.c];
    while (cols.length < w) {
      const l = Math.min(...cols) - 1;
      const r = Math.max(...cols) + 1;
      const cand = chance(rng, 0.5) ? [l, r] : [r, l];
      const c = cand.find((x) => x >= 0 && x < m.cols && isWater(m, { c: x, r: p.r }));
      if (c === undefined) break;
      cols.push(c);
    }
    if (cols.length < 2) continue;
    const cells = [...m.cells];
    for (let c = 0; c < m.cols; c++) cells[p.r * m.cols + c] = cols.includes(c) ? "flach" : "land";
    const map = { ...m, cells };
    if (exitDistances(map).get(key(map.start)) === undefined) continue;
    const segment = cols.sort((a, b) => a - b).map((c) => ({ c, r: p.r }));
    // Sim: die Lücke muss von Süd nach Nord direkt befahrbar sein (sonst führt der einzige Weg über ein vermintes Feld)
    const through = segment.filter((h) => neighbors(h).some((n) => n.r < h.r && isWater(map, n)) && neighbors(h).some((n) => n.r > h.r && isWater(map, n)));
    if (!through.length) continue;
    return { map, segment, gap: pick(rng, through) };
  }
  return null;
}

/** Zielfeld (Lauschposten, Treffpunkt): Wasser außer Flachwasser, Wegstrecke vom Start im Bereich. */
export function pickTarget(rng: Rng, m: GameMap, minD: number, maxD: number): Hex | null {
  const tree = bfs(m, m.start);
  const cands = allHexes(m).filter((h) => {
    const d = tree.get(key(h))?.d;
    return d !== undefined && d >= minD && d <= maxD && terrain(m, h) !== "flach" && h.r < m.start.r - 3;
  });
  return cands.length ? pick(rng, cands) : null;
}

function waterDist(m: GameMap, a: Hex, b: Hex): number {
  return bfs(m, a).get(key(b))?.d ?? 99;
}

function southDist(m: GameMap, a: Hex): number {
  const tree = bfs(m, a);
  return Math.min(99, ...allHexes(m).filter((h) => h.r === m.rows - 1).map((h) => tree.get(key(h))?.d ?? 99));
}

/** Zuganzahl: kürzester nötiger Weg ≈ 70 % der Marschreichweite; Sund-Durchbruch bleibt bei 12. */
export function computeTurns(m: GameMap, theater: TheaterKey, o: Objective, R: Rules): number {
  const T = R.turnRule;
  const t = (travel: number, extra = 0) => Math.max(T.min, Math.min(T.max, Math.ceil(travel / (R.speeds.marsch * T.pathShare)) + extra));
  const exit = exitDistances(m).get(key(m.start)) ?? 20;
  switch (o.mission) {
    case "durchbruch":
      return theater === "sund" && m.rows === R.map.rows ? R.missions.durchbruch.turns : t(exit);
    case "lauschposten": {
      if (!o.target) return t(exit);
      return t(waterDist(m, m.start, o.target) + southDist(m, o.target), o.quietNeed);
    }
    case "treffpunkt": {
      const meet = o.target ? Math.ceil(waterDist(m, m.start, o.target) / (R.speeds.marsch * T.pathShare)) : 8;
      o.meetTurn = meet;
      return meet + R.missions.treffpunkt.window - 1;
    }
    case "abschuetteln":
      return R.missions.abschuetteln.turns;
    default:
      return t(exit);
  }
}

/** Liegt das Feld in der erlaubten Ausfahrt am Nordrand (Reihe 0; neuer Befehl: nur zwischen exitCols)? */
export function inExit(s: Pick<GameState, "objective">, h: Hex): boolean {
  const c = s.objective?.exitCols;
  return h.r === 0 && (!c || (h.c >= c[0] && h.c <= c[1]));
}

/** Wohin der Spieler jetzt soll (Anzeige, Simulation): Zielfelder der aktuellen Phase. */
export function objectiveHexes(s: GameState): Hex[] {
  const o = s.objective;
  const row = (r: number) => allHexes(s.map).filter((h) => h.r === r && isWater(s.map, h) && (r !== 0 || inExit(s, h)));
  if (!o) return row(0);
  switch (o.mission) {
    case "lauschposten":
      return o.phase === "zurueck" ? row(s.map.rows - 1) : o.target ? [o.target] : [];
    case "treffpunkt":
      return o.target ? [o.target] : [];
    case "abschuetteln":
      return [];
    case "abfangen":
      return o.convoyHit ? [...row(0), ...row(s.map.rows - 1)] : o.target ? [o.target] : [];
    case "geleit":
      return o.shipArrived ? [] : row(0);
    default:
      return row(0);
  }
}

/** Ist der Weg an einem Zielfeld zu Ende (Durchbruch, Rückkehr, Absetzen)? Liefert den Index im Weg oder −1. */
export function finishIndex(s: GameState, path: Hex[]): number {
  const o = s.objective;
  const mission = missionOf(s);
  if (mission === "lauschposten") return o?.phase === "zurueck" ? path.findIndex((h) => h.r === s.map.rows - 1) : -1;
  if (mission === "abfangen") return o?.convoyHit ? path.findIndex((h) => h.r === 0 || h.r === s.map.rows - 1) : -1;
  if (mission === "treffpunkt" || mission === "abschuetteln") return -1;
  return path.findIndex((h) => inExit(s, h));
}

/** Lauschposten: stiller Zug im Zielfeld? (kein Weg, Abstrahlung still, U-Boot nicht aufgetaucht) */
export function quietTurn(s: GameState, moved: boolean, emissionStill: boolean, surfaced: boolean): boolean {
  const o = s.objective;
  return !!o && o.mission === "lauschposten" && !!o.target && same(s.ship.pos, o.target) && !moved && emissionStill && !surfaced;
}

/** Kurzer Auftragstext für Lagebrief und Anzeige. */
export function missionText(s: GameState, R: Rules): string {
  const o = s.objective;
  const n = turnsOf(s, R);
  // 0.6.0 (Spieltest): keine Feldkoordinaten – Marke auf der Karte, Peilung und Entfernung vom Schiff
  const rel = (h: Hex | null) => (h && !same(h, s.ship.pos) ? ` (Peilung ${fmtBearing(bearing(s.ship.pos, h))}, ${dist(s.ship.pos, h)} Hex)` : "");
  switch (missionOf(s)) {
    case "lauschposten":
      return `Auftrag Lauschposten: zum markierten Zielfeld${rel(o?.target ?? null)}, dort ${o?.quietNeed ?? 3} Züge still liegen (kein Weg, Abstrahlung still), dann zurück zum Südrand – ${n} Züge.`;
    case "geleit":
      return `Auftrag Geleit: der Versorger folgt deiner Spur (2 Hex je Zug); beide müssen den Nordrand erreichen – ${n} Züge.`;
    case "minenluecke":
      return `Auftrag Minenlücke: Durchbruch durch die verminte Flachwasser-Durchfahrt; die Lücke wird an der Marke „Lücke?“${rel(o?.gapHint ?? null)} vermutet – ${n} Züge.`;
    case "abfangen":
      return `Auftrag Geleitzug abfangen: der Geleitzug wird um Zug ${o?.meetTurn ?? "?"} am markierten Feld${rel(o?.target ?? null)} erwartet. Torpedotreffer, danach Nord- oder Südrand erreichen – ${n} Züge.`;
    case "sperrlinie":
      return `Auftrag Durch die Sperrlinie: die Enge zwischen den Inseln wird belauscht und von U-Booten bestreift – Nordrand in ${n} Zügen.`;
    case "treffpunkt":
      return `Auftrag Treffpunkt: ab Zug ${o?.meetTurn ?? "?"} wartet der Versorger ${R.missions.treffpunkt.window} Züge am markierten Treffpunkt${rel(o?.target ?? null)}; die Übergabe gelingt nur, wenn dich in dem Zug niemand erfasst.`;
    case "abschuetteln":
      return `Auftrag Abschütteln: ein Seefernaufklärer hat dich (Kette ${R.missions.abschuetteln.startChain}); nach ${R.missions.abschuetteln.shadowTurns} Zügen muss er abdrehen, die Ablösung kommt später. Bring die Kette bei allen auf 0, bevor der Angriff kommt – ${n} Züge.`;
    default:
      return `Auftrag: Durchbruch nach Norden in ${n} Zügen.`;
  }
}

/** Missionsziel für die Anzeige: Beschriftung und Felder der aktuellen Phase (z. B. „Ausgang Nord“). */
export function objectiveTargets(s: GameState): { label: string; hexes: Hex[] }[] {
  const o = s.objective;
  const row = (r: number) => allHexes(s.map).filter((h) => h.r === r && isWater(s.map, h) && (r !== 0 || inExit(s, h)));
  const mission = missionOf(s);
  if (!o || mission === "durchbruch" || mission === "minenluecke" || mission === "sperrlinie") return [{ label: "Ausgang Nord", hexes: row(0) }];
  switch (mission) {
    case "lauschposten":
      return o.phase === "zurueck"
        ? [{ label: "Rückkehr Süd", hexes: row(s.map.rows - 1) }]
        : o.target
          ? [{ label: `Lauschposten (${o.quiet}/${o.quietNeed})`, hexes: [o.target] }]
          : [];
    case "geleit":
      return [{ label: o.shipArrived ? "Warten auf den Versorger" : "Ausgang Nord (mit Versorger)", hexes: row(0) }];
    case "treffpunkt":
      return o.target ? [{ label: o.meetTurn ? `Treffpunkt ab Zug ${o.meetTurn}` : "Treffpunkt", hexes: [o.target] }] : [];
    case "abfangen":
      return o.convoyHit ? [{ label: "Absetzen Nord", hexes: row(0) }, { label: "Absetzen Süd", hexes: row(s.map.rows - 1) }] : [{ label: "Geleitzug erwartet", hexes: o.target ? [o.target] : [] }];
    case "abschuetteln":
      return [{ label: "Kette auf 0 bringen", hexes: [] }];
    default:
      return [];
  }
}
