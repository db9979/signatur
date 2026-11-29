// Kluger auf offener See (Abschnitt 15.8): Deckung statt Land. Sieht nur Spielerwissen – Wetterkarte (state.cover,
// zieht nach festen Regeln), Satelliten-Überflugplan aus dem Lagebrief, Marken und Meldungen. Bewertet jeden möglichen
// Zug nach der erwarteten Zahl von Ortungen am Zielfeld (nach dem Ziehen der Deckung) und dem Fortschritt.
import type { Cover, GameState, Hex, Orders, Rules, Sigs, Speed, Threat } from "../src/index.ts";
import {
  allowedSpeeds,
  aspectFor,
  bearing,
  channels,
  courseChange,
  coverMods,
  detectionChance,
  dist,
  envOf,
  key,
  moveCover,
  movePaths,
  same,
  signatures,
  soundMod,
  threshold,
} from "../src/index.ts";
import { distField, goalDist, turnsLeft as turnsLeftOf } from "./common.ts";

/** Satellitenüberflüge aus dem Lagebrief: „Zug 5 über Spalte 7 (±1)“. */
export function satellitePasses(s: GameState): { turn: number; col: number; half: number }[] {
  const out: { turn: number; col: number; half: number }[] = [];
  for (const line of s.brief) for (const m of line.matchAll(/Zug (\d+) über Spalte (\d+) \(±(\d+)\)/g)) out.push({ turn: Number(m[1]), col: Number(m[2]), half: Number(m[3]) });
  return out;
}

interface Watcher {
  t: Threat;
  pos: Hex;
  slack: number; // so weit kann er sich bis zum Wurf genähert haben
}

/** Vermutete Beobachter: jüngste eigene Sichtungen (≤ 2 Züge) und Lagebrief-Marken; Flugzeuge überall in der Nähe. */
function watchers(s: GameState): { list: Watcher[]; air: Threat[] } {
  const list: Watcher[] = [];
  const air: Threat[] = [];
  const seen = new Set<string>();
  const marks = [...s.marks].sort((a, b) => b.turn - a.turn);
  for (const m of marks) {
    if (m.source === "ziel" || m.source === "mine" || m.kind === "minenfeld" || m.kind === "batterie") continue;
    if (m.variant === "satellit" || m.variant === "funkpeil") continue;
    const fresh = m.source !== "lagebrief" && m.turn >= s.turn - 2;
    if (m.source !== "lagebrief" && !fresh) continue;
    const id = m.threatId ?? m.id;
    if (seen.has(id)) continue;
    seen.add(id);
    const t: Threat = { id, type: m.kind, side: "", pos: m.pos, alive: true, ammo: 0, active: true, dir: 1, row: m.pos.r, ...(m.variant ? { variant: m.variant } : {}) };
    if (m.kind === "aufklaerer") {
      if (!air.some((a) => (a.variant ?? "") === (m.variant ?? ""))) air.push(t);
      continue;
    }
    const age = m.source === "lagebrief" ? 3 : s.turn - m.turn;
    const speed = m.variant === "zerstoerer" ? 2 : m.variant === "horchkette" ? 0 : 1;
    list.push({ t, pos: m.pos, slack: Math.min(4, speed * age) });
  }
  return { list, air };
}

function sigValue(sigs: Sigs, sig: keyof Sigs, end: Hex, cover: Cover | null, R: Rules): number {
  let v = sigs[sig];
  for (const cm of coverMods(cover, end, R)) if (cm.sig === sig) v += cm.delta;
  if (sig === "akustik") v += soundMod(cover, end);
  return Math.max(R.sig.min, Math.min(R.sig.max, v));
}

/** Erwartete Zahl von Ortungen am Zielfeld des Befehls (nach dem Ziehen der Deckung). */
export function openRisk(s: GameState, o: Orders, R: Rules): number {
  const end = o.path.length ? (o.path[o.path.length - 1] as Hex) : s.ship.pos;
  const heading = o.path.length ? bearing(s.ship.pos, end) : s.ship.heading;
  const cover = s.cover ? moveCover(s.cover, s.map) : null;
  const sigs = signatures(s.ship, o, envOf(s), R);
  const th = threshold(s, R);
  const { list, air } = watchers(s);
  const chanP = (t: Threat, d: number, from: Hex): number => {
    let miss = 1;
    for (const ch of channels(t, false, R)) {
      const range = ch.range + (t.type === "aufklaerer" && !t.variant ? R.open.aircraftRange - R.sensors.aufklaerer.range : 0);
      if (d > range) continue;
      let v = sigValue(sigs, ch.sig, end, cover, R);
      if (ch.sig === "radar") {
        const a = aspectFor(heading, bearing(end, from), R);
        v = Math.max(R.sig.min, v + (a === "bug" ? R.aspect.bug : a === "breit" ? R.aspect.breit : 0));
      }
      if (ch.minValue && v < ch.minValue) continue;
      miss *= 1 - detectionChance(v + (ch.mod ?? 0), Math.round(d * (ch.distFactor ?? 1)), th);
    }
    return 1 - miss;
  };
  let risk = 0;
  for (const w of list) {
    const d = Math.max(0, dist(w.pos, end) - w.slack);
    risk += chanP(w.t, d, w.pos) * (w.slack > 2 ? 0.5 : 1);
  }
  // Flugzeuge suchen die Fläche ab: nur die eigene Signatur zählt (angenommene Entfernung 3, Hubschrauber 2)
  for (const a of air) risk += chanP(a, a.variant ? 2 : 3, { c: end.c + 2, r: end.r }) * 0.6;
  for (const p of satellitePasses(s)) {
    if (p.turn !== s.turn) continue;
    const d = Math.abs(end.c - p.col);
    if (d <= p.half) risk += 1 - (1 - detectionChance(sigValue(sigs, "radar", end, cover, R), d, th)) * (1 - detectionChance(sigValue(sigs, "sicht", end, cover, R), d, th));
  }
  return risk;
}

export const PROGRESS = 1.5;
const MEETW = 0.4;
function alarmed(s: GameState): boolean {
  return s.messages.some((m) => m.turn === s.turn - 1 && m.level === "gefahr");
}

/** Befehle des Klugen auf offener See; null = keine Wahl möglich. */
export function klugOffen(s: GameState, base: Orders, R: Rules): Orders | null {
  const ob = s.objective;
  const left = turnsLeftOf(s, R);
  const alarm = alarmed(s);
  const hadHeading = s.ship.track.length > 1;
  const meet = ob?.mission === "treffpunkt" && ob.target && ob.meetTurn !== null ? { target: ob.target, turn: ob.meetTurn } : null;
  const gd = meet ? distField(s, [meet.target]) : goalDist(s);
  const here = gd.get(key(s.ship.pos)) ?? 99;
  let best: { o: Orders; score: number } | null = null;
  for (const speed of allowedSpeeds(s.ship, R, envOf(s)) as Speed[]) {
    const options = [[], ...movePaths(s, speed, R).values()] as Hex[][];
    for (const path of options) {
      if (!path.length && speed !== "schleich") continue;
      const end = path.length ? (path[path.length - 1] as Hex) : s.ship.pos;
      const d = gd.get(key(end)) ?? 99;
      // Abstrahlung „begrenzt“: auf offener See hört nur die Funkpeilung (ab 5) – und die Warnzeit bleibt „normal“.
      // Bei Alarm still, damit Kurswechsel eine Feuerlösung bricht.
      const o: Orders = { ...base, speed, path, emission: alarm ? "still" : "begrenzt", irSuppression: false };
      let score = openRisk(s, o, R) * 5;
      if (meet) {
        const toMeet = meet.turn - s.turn;
        if (toMeet <= 0) score += same(end, meet.target) ? -6 : 2 + d;
        else score += Math.max(0, d - 2 * (toMeet - 1)) * 3 + MEETW * Math.max(0, d - 1);
      } else if (ob?.mission === "abschuetteln") {
        score += speed === "aeusserste" ? 0.5 : 0;
      } else {
        if (d < 99 && d > 2 * (left - 1) + 1 && d >= here) continue;
        const slack = 2 * (left - 1) - d;
        score += d * PROGRESS + (slack < 2 ? (2 - slack) * 2 : 0);
      }
      if (alarm && path.length >= R.haken.minHex && courseChange(s.ship.heading, s.ship.pos, end, hadHeading) >= R.haken.minTurnDeg) score -= 2.5;
      if (!best || score < best.score) best = { o, score };
    }
  }
  return best?.o ?? null;
}
