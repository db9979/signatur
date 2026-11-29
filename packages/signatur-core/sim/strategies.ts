// Drei Spielweisen für die Simulation (Vorlage Abschnitt 11). Sie sehen nur, was auch der Spieler sieht:
// Karte, Lagebrief-Marken, Meldungen und Peilungen – nie die wahre Lage.
import type { EquipKey, GameState, Hex, Orders, Rules, Speed } from "../src/index.ts";
import {
  allHexes,
  allowedSpeeds,
  detectionChance,
  hasLos,
  isWater,
  movePaths,
  neighbors,
  signatures,
  aspectFor,
  bearing,
  courseChange,
  defaultOrders,
  dist,
  forecast,
  key,
  planPath,
  reachable,
  threshold,
  envOf,
  gunTargets,
  hasEquip,
  terrain,
} from "../src/index.ts";
import { goalDist, goalsOf, klugDist, klugGoals, klugPathOk, missionOverride, turnsLeft as turnsLeftOf } from "./common.ts";
import { klugOffen, openRisk } from "./strategies-offen.ts";
import { waffenKlug } from "./waffen-spielweisen.ts";

export type Strategy = (s: GameState, R: Rules) => Orders;

function exitDist(s: GameState): Map<string, number> {
  return goalDist(s);
}

function bestSpeed(s: GameState, want: Speed, R: Rules): Speed {
  const ok = allowedSpeeds(s.ship, R, envOf(s));
  return ok.includes(want) ? want : (ok[ok.length - 1] as Speed);
}

function goTo(s: GameState, goal: Hex | null, base: Orders, R: Rules): Orders {
  if (!goal) return base;
  return { ...base, path: planPath(s, goal, base.speed, R) ?? [] };
}

function fireOrders(s: GameState, o: Orders): Orders {
  return s.ship.fire ? { ...o, fightFire: true } : o;
}

/** Rennfahrer: immer Äußerste, Radar frei, kürzester Weg. */
export const rennfahrer: Strategy = (s, R) => {
  const ed = exitDist(s);
  const o = fireOrders(s, { ...defaultOrders(), speed: bestSpeed(s, "aeusserste", R), emission: "frei" });
  const ov = missionOverride(s, o, R);
  if (ov) return { ...ov, emission: "frei" };
  const cands = reachable(s, o.speed, R).sort((a, b) => (ed.get(key(a)) ?? 99) - (ed.get(key(b)) ?? 99));
  return goTo(s, cands[0] ?? null, o, R);
};

/** Bezugspunkt: nächste vermutete Radar-Marke, sonst die jüngste Peilung. */
function knownThreatBearing(s: GameState, from: Hex): number | null {
  const radars = s.marks.filter((m) => m.kind === "kuestenradar").sort((a, b) => dist(a.pos, from) - dist(b.pos, from));
  if (radars[0]) return bearing(from, radars[0].pos);
  const last = s.bearings[s.bearings.length - 1];
  return last ? last.bearing : null;
}

/** Vorsichtiger: Marsch, Abstrahlung begrenzt, Bug zur bekannten Bedrohung, wo es den Weg nicht verlängert. */
export const vorsichtiger: Strategy = (s, R) => {
  const ed = exitDist(s);
  const o = fireOrders(s, { ...defaultOrders(), speed: bestSpeed(s, "marsch", R), emission: "begrenzt" });
  const ov = missionOverride(s, o, R);
  if (ov) return ov.speed === "schleich" && !ov.path.length && ov.emission === "still" ? ov : { ...ov, emission: "begrenzt" };
  const cands = reachable(s, o.speed, R);
  const bestD = Math.min(...cands.map((h) => ed.get(key(h)) ?? 99));
  const ties = cands.filter((h) => (ed.get(key(h)) ?? 99) <= bestD);
  const ref = knownThreatBearing(s, s.ship.pos);
  const pick =
    ref === null
      ? ties[0]
      : (ties.find((h) => aspectFor(bearing(s.ship.pos, h), ref, R) === "bug") ?? ties[0]);
  return goTo(s, pick ?? null, { ...o, refBearing: ref }, R);
};

function alarmed(s: GameState): boolean {
  return s.messages.some(
    (m) => m.turn === s.turn - 1 && (m.level === "gefahr" || m.text.includes("Funkspruch abgefangen")),
  );
}

/** Gefährdung eines Feldes durch die vermuteten Sensoren (nur Lagebrief-Marken), bei leiser Haltung. */
function riskMap(s: GameState, o: Orders, R: Rules): Map<string, number> {
  const th = threshold(s, R);
  const sig = signatures(s.ship, o, envOf(s), R);
  const out = new Map<string, number>();
  for (const h of allHexes(s.map)) {
    if (!isWater(s.map, h)) continue;
    let risk = 0;
    for (const m of s.marks) {
      if (m.kind === "minenfeld" && m.source === "lagebrief" && dist(m.pos, h) <= 1 && terrain(s.map, h) === "flach") {
        risk += 0.5; // vermutete Minen meiden
        continue;
      }
      if (m.source === "mine") {
        if (dist(m.pos, h) === 0) risk += 2; // geortete Mine: genau dieses Feld
        continue;
      }
      if (m.source !== "lagebrief" || m.kind === "batterie") continue;
      const sensor = R.sensors[m.kind];
      const d = dist(m.pos, h);
      if (d > sensor.range || (sensor.los && !hasLos(s.map, m.pos, h))) continue;
      if (m.kind === "minenfeld") continue;
      const v =
        m.kind === "kuestenradar"
          ? sig.radar
          : m.kind === "uboot"
            ? sig.akustik
            : m.kind === "schnellboot"
              ? Math.max(sig.radar, sig.sicht)
              : m.kind === "fischer"
                ? sig.sicht
                : sig.abstrahlung;
      risk += detectionChance(v, Math.round(d * (sensor.distFactor ?? 1)), th);
    }
    out.set(key(h), risk);
  }
  return out;
}

/** Restkosten bis zum Ausgang je Feld: jedes Feld kostet 1 + Gefährdung × Gewicht (Dijkstra rückwärts). */
function costToGo(s: GameState, risk: Map<string, number>, weight: number): Map<string, number> {
  const best = new Map<string, number>();
  const open: { h: Hex; c: number }[] = [];
  for (const h of klugGoals(s)) {
    if (isWater(s.map, h)) {
      best.set(key(h), 0);
      open.push({ h, c: 0 });
    }
  }
  while (open.length) {
    open.sort((a, b) => a.c - b.c);
    const cur = open.shift() as { h: Hex; c: number };
    if (cur.c > (best.get(key(cur.h)) ?? Infinity)) continue;
    const step = 1 + weight * (risk.get(key(cur.h)) ?? 0);
    for (const n of neighbors(cur.h)) {
      if (!isWater(s.map, n)) continue;
      const c = cur.c + step;
      if (c < (best.get(key(n)) ?? Infinity)) {
        best.set(key(n), c);
        open.push({ h: n, c });
      }
    }
  }
  return best;
}

/** Kluger: still, IR unterdrückt; wählt Fahrstufe und Ziel nach vermuteter Gefährdung (Schatten, Lage, Tempo)
 *  und schlägt Haken, sobald eine Meldung oder Feuerleitung zu vermuten ist. */
export const kluger: Strategy = (s, R) => {
  const turnsLeft = turnsLeftOf(s, R);
  // Immer still: „Begrenzt“ wurde geprüft und ist schlechter, weil die Peilstation die Kette dann bis „Verfolgen“ treibt.
  const base: Orders = fireOrders(s, { ...defaultOrders(), speed: bestSpeed(s, "marsch", R), emission: "still", darken: s.night, irSuppression: true });
  if (base.fightFire) base.irSuppression = false;
  // Offene See: eigene Bewertung nach Deckung, Überflugplan und Sichtungen (Geleit wartet weiter auf den Versorger)
  // Offene See: „begrenzt“ (nur die Funkpeilung hört ab 5, die Warnzeit bleibt „normal“), IR-Unterdrückung nutzlos.
  // Treffpunkt und Abschütteln: eigene Bewertung nach Deckung, Überflugplan und Sichtungen (strategies-offen.ts).
  if (s.cover) {
    base.emission = "begrenzt";
    base.irSuppression = false;
    if (s.objective?.mission === "treffpunkt" || s.objective?.mission === "abschuetteln") {
      const k = klugOffen(s, base, R);
      if (k) return k;
    }
  }
  const ov = missionOverride(s, base, R);
  if (ov) return ov;
  const ed = klugDist(s);
  const goalSet = new Set(goalsOf(s).map(key));
  const th = threshold(s, R);
  const ctg = costToGo(s, riskMap(s, { ...base, speed: "marsch" }, R), 3);
  const alarm = alarmed(s);
  const hadHeading = s.ship.track.length > 1;
  const shortest = ed.get(key(s.ship.pos)) ?? 99;
  let best: { o: Orders; score: number } | null = null;
  let late: { o: Orders; score: number } | null = null; // falls die Zeit für keinen Weg mehr reicht
  for (const speed of allowedSpeeds(s.ship, R, envOf(s))) {
    const options = [[], ...movePaths(s, speed, R).values()] as Hex[][];
    for (const path of options) {
      if (!klugPathOk(s, path)) continue;
      const end = path.length ? (path[path.length - 1] as Hex) : s.ship.pos;
      const left = ed.get(key(end)) ?? 99;
      const tooLate = !goalSet.has(key(end)) && left > 2 * (turnsLeft - 1) + 1 && left < 99; // sonst reicht die Zeit nicht
      const o: Orders = { ...base, speed, path };
      if (hasEquip(s.ship, "entmag") && path.some((h) => terrain(s.map, h) === "flach")) o.degauss = true;
      if (o.degauss && o.irSuppression && o.fightFire) o.irSuppression = false;
      const done = goalSet.has(key(end)) && s.objective?.mission !== "geleit" && s.objective?.mission !== "lauschposten" && s.objective?.mission !== "treffpunkt";
      let risk = done ? 0 : forecast(s, o, th, R).reduce((sum, f) => sum + f.prob, 0);
      // Offene See: erwartete Ortungen nach Deckung (nach dem Ziehen), Satellitenplan und Sichtungen
      if (s.cover && !done) risk += openRisk(s, o, R) * 0.4;
      const slack = 2 * (turnsLeft - 1) - left;
      let score = risk * 4 + (ctg.get(key(end)) ?? 99) * 0.6 + (slack < 2 ? (2 - slack) * 2 : 0);
      if (alarm && shortest + 3 <= 2 * (turnsLeft - 1)) {
        const turn = courseChange(s.ship.heading, s.ship.pos, end, hadHeading);
        if (path.length >= R.haken.minHex && turn >= R.haken.minTurnDeg) score -= 4;
      }
      if (tooLate) {
        if (!late || left < (ed.get(key(late.o.path[late.o.path.length - 1] ?? s.ship.pos)) ?? 99)) late = { o, score };
      } else if (!best || score < best.score) best = { o, score };
    }
  }
  best ??= late;
  if (best) {
    // Schnellboot in Geschützreichweite gesichtet: ausschalten (kostet 2 KP, verrät den Ort).
    const target = gunTargets(s, R).find((m) => m.kind === "schnellboot");
    if (target && !best.o.fightFire) return { ...best.o, gunTarget: target.id, irSuppression: false, degauss: false };
    return best.o;
  }
  return rennfahrer(s, R);
};

/** 0.7: Der Kluge setzt Waffen nach Lage ein (waffen-spielweisen.ts); ohne Waffen ist er unverändert `kluger`. */
export const STRATEGIES: Record<string, Strategy> = { Rennfahrer: rennfahrer, Vorsichtiger: vorsichtiger, Kluger: (s, R) => waffenKlug(s, kluger(s, R), R) };

/** Standardausrüstung je Spielweise (10 Punkte): Rennfahrer setzt auf Abwehr, der Kluge auf kleine Signaturen. */
export const LOADOUTS: Record<string, EquipKey[]> = {
  Rennfahrer: ["ram", "abgas", "flaPlus", "tkPlus", "schlepptk"], // 3+3+2+1+1 = 10
  Vorsichtiger: ["ram", "entkopplung", "abgas", "tkPlus"], // 3+3+3+1 = 10
  Kluger: ["ram", "entkopplung", "entmag", "tkPlus", "schlepptk"], // 3+3+2+1+1 = 10
};

/** Kluger in der Minenlücke: Minenmeidesonar statt Täuschkörper (3+3+2+2 = 10). */
export const MINE_LOADOUT: EquipKey[] = ["ram", "entkopplung", "entmag", "minensonar"];
