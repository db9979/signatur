// Bedrohungen: Auswahl je Schwierigkeit, Platzierung auf der Karte, Bewegung (Aufklärer, U-Boot) und Lagebrief.
import type { Hex } from "./hex.ts";
import { dist, neighbors, same } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance, int, next, pick } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { allHexes, hasLos, inBounds, isWater, terrain } from "./map.ts";
import type { Difficulty, GameMap, Mark, Side, Threat, ThreatType } from "./types.ts";

export const THREAT_NAMES: Record<ThreatType, string> = {
  kuestenradar: "Küstenradar",
  peilstation: "Peilstation",
  aufklaerer: "Seefernaufklärer",
  batterie: "Flugkörperbatterie",
  uboot: "U-Boot",
};

export const MARK_LABELS: Record<ThreatType, string> = {
  kuestenradar: "Radar?",
  peilstation: "Peilung?",
  aufklaerer: "Flieger",
  batterie: "FK?",
  uboot: "U-Boot?",
};

export function threatList(rng: Rng, diff: Difficulty, R: Rules): ThreatType[] {
  const d = R.difficulty[diff];
  const list = [...d.base] as ThreatType[];
  if (chance(rng, 0.5)) list.push(pick(rng, d.extra) as ThreatType);
  return list;
}

function coastalLand(m: GameMap): Hex[] {
  return allHexes(m).filter((h) => terrain(m, h) === "land" && neighbors(h).some((n) => isWater(m, n)));
}

/** Wie viele Wasserhexe ein Landsensor sieht – Radare stehen dort, wo sie viel vom Sund überblicken. */
function coverage(m: GameMap, h: Hex, range: number): number {
  return allHexes(m).filter((x) => isWater(m, x) && dist(x, h) <= range && hasLos(m, h, x)).length;
}

function weighted<T>(rng: Rng, items: { item: T; w: number }[]): T {
  const total = items.reduce((s, x) => s + x.w, 0);
  let roll = next(rng) * total;
  for (const x of items) {
    roll -= x.w;
    if (roll <= 0) return x.item;
  }
  return (items[items.length - 1] as { item: T }).item;
}

export function placeThreats(rng: Rng, m: GameMap, types: ThreatType[], R: Rules): Threat[] {
  const coast = coastalLand(m);
  const used: Hex[] = [];
  const free = (h: Hex, minSep: number) => used.every((u) => dist(u, h) >= minSep);
  const out: Threat[] = [];
  let ub = 0;
  for (const [i, type] of types.entries()) {
    let pos: Hex;
    if (type === "kuestenradar") {
      const cands = coast
        .filter((h) => h.r >= 1 && h.r <= 9 && dist(h, m.start) >= 4 && free(h, 3))
        .map((h) => ({ item: h, w: Math.max(1, coverage(m, h, R.sensors.kuestenradar.range) - 8) ** 2 }));
      pos = cands.length ? weighted(rng, cands) : pick(rng, coast);
    } else if (type === "peilstation") {
      const cands = allHexes(m).filter((h) => terrain(m, h) === "land" && h.r <= 7 && free(h, 2));
      pos = pick(rng, cands.length ? cands : coast);
    } else if (type === "batterie") {
      const cands = allHexes(m).filter((h) => terrain(m, h) === "land" && h.r <= 6 && free(h, 2));
      pos = pick(rng, cands.length ? cands : coast);
    } else if (type === "uboot") {
      const cands = allHexes(m).filter(
        (h) => terrain(m, h) === "tief" && h.r >= 2 && h.r <= 10 && dist(h, m.start) >= 4 && free(h, 3),
      );
      pos = pick(rng, cands.length ? cands : allHexes(m).filter((h) => terrain(m, h) === "tief"));
    } else {
      pos = { c: chance(rng, 0.5) ? 0 : m.cols - 1, r: int(rng, 3, 8) };
    }
    used.push(pos);
    const side = type === "uboot" ? `uboot-${++ub}` : "kueste";
    out.push({
      id: `${type}-${i + 1}`,
      type,
      side,
      pos,
      alive: true,
      ammo: type === "batterie" ? R.battery.salvos : type === "uboot" ? R.uboot.torpedoes : 0,
      active: type !== "aufklaerer",
      dir: pos.c === 0 ? 1 : -1,
      row: pos.r,
    });
  }
  return out;
}

export function makeSides(threats: Threat[]): Side[] {
  const ids = [...new Set(threats.map((t) => t.side))];
  return ids.map((id) => ({ id, chain: 0, maxChain: 0, report: null, track: null, assigned: null }));
}

/** Aufklärer fliegt ab Zug 3 Streifen quer über den Sund; an jedem Rand zwei Reihen weiter. */
function moveAircraft(t: Threat, turn: number, m: GameMap, R: Rules): void {
  if (turn < R.aircraft.fromTurn) return;
  if (!t.active) {
    t.active = true;
    return;
  }
  let c = t.pos.c + t.dir * R.aircraft.speed;
  if (c >= m.cols || c < 0) {
    c = c >= m.cols ? m.cols - 1 : 0;
    t.dir = -t.dir;
    t.row = t.row + 2 > m.rows - 3 ? 2 : t.row + 2;
  }
  t.pos = { c, r: t.row };
}

/** U-Boot: mit Spur auf das Schiff zu (nur Tiefwasser), sonst kleine Streife. */
function moveSub(rng: Rng, t: Threat, side: Side | undefined, m: GameMap, R: Rules): void {
  const opts = neighbors(t.pos).filter((n) => inBounds(m, n) && terrain(m, n) === "tief");
  if (!opts.length) return;
  for (let s = 0; s < R.uboot.speed; s++) {
    if (side && side.chain >= 1 && side.track) {
      const target = side.track;
      const best = [t.pos, ...opts].sort((a, b) => dist(a, target) - dist(b, target))[0] as Hex;
      if (dist(best, target) < dist(t.pos, target)) t.pos = best;
    } else if (chance(rng, 0.4)) {
      t.pos = pick(rng, opts);
    }
  }
}

export function moveThreats(rng: Rng, threats: Threat[], sides: Side[], turn: number, m: GameMap, R: Rules): void {
  for (const t of threats) {
    if (!t.alive) continue;
    if (t.type === "aufklaerer") moveAircraft(t, turn, m, R);
    else if (t.type === "uboot")
      moveSub(
        rng,
        t,
        sides.find((s) => s.id === t.side),
        m,
        R,
      );
  }
}

function fuzz(rng: Rng, m: GameMap, h: Hex, radius: number, wantWater: boolean | null): Hex {
  const cands = allHexes(m).filter(
    (x) => dist(x, h) <= radius && (wantWater === null || isWater(m, x) === wantWater),
  );
  return cands.length ? pick(rng, cands) : h;
}

/** Lagebrief (Stufe 1: alle Angaben richtig, Orte nur ungefähr). */
export function briefing(rng: Rng, m: GameMap, threats: Threat[], night: boolean, R: Rules): { marks: Mark[]; text: string[] } {
  const marks: Mark[] = [];
  const text: string[] = [];
  const count = (t: ThreatType) => threats.filter((x) => x.type === t).length;
  for (const t of threats) {
    if (t.type === "aufklaerer") continue;
    const radius = t.type === "batterie" ? R.brief.batteryFuzz : t.type === "uboot" ? R.brief.ubootFuzz : R.brief.fixedFuzz;
    const pos = fuzz(rng, m, t.pos, radius, t.type === "uboot" ? true : null);
    if (marks.some((x) => same(x.pos, pos))) continue;
    marks.push({ id: `brief-${t.id}`, kind: t.type, label: MARK_LABELS[t.type], pos, source: "lagebrief", turn: 0 });
  }
  text.push(night ? "Auslaufen bei Nacht. Abdunkeln senkt die Sicht-Signatur." : "Auslaufen bei Tag.");
  if (count("kuestenradar")) text.push(`${count("kuestenradar")} Küstenradar vermutet; Land dazwischen schirmt ab.`);
  if (count("peilstation")) text.push("Eine Peilstation hört Abstrahlung; sie peilt nur, ohne Ort.");
  if (count("batterie")) text.push(`${count("batterie") > 1 ? "Flugkörperbatterien" : "Eine Flugkörperbatterie"} an Land, Reichweite ${R.battery.range} Hex – schießt nur auf Meldung.`);
  else text.push("Keine Flugkörperbatterie gemeldet.");
  if (count("uboot")) text.push(`${count("uboot") > 1 ? "U-Boote" : "Ein U-Boot"} im Tiefwasser vermutet; Flachwasser meidet es.`);
  if (count("aufklaerer")) text.push(`Seefernaufklärer ab Zug ${R.aircraft.fromTurn} erwartet.`);
  text.push(`Auftrag: Durchbruch nach Norden in ${R.turns} Zügen.`);
  return { marks, text };
}
