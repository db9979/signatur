// Spielweisen für das eigene U-Boot (Abschnitt 15.7). Sie sehen nur Spielerwissen: Marken, Meldungen, Karte.
// Rennfahrer: aufgetaucht mit Höchstfahrt und freiem Radar. Vorsichtiger: Sehrohrtiefe, Marschfahrt, schnorchelt bei
// knapper Batterie. Kluger: so tief wie möglich, Fahrt nach Batterie und Restweg, Schnorcheln nur ohne Bedrohung in der
// Nähe, bei Alarm Wechsel durch die Sprungschicht und Haken.
import type { Depth, EquipKey, GameState, Hex, Orders, Rules, Speed } from "../src/index.ts";
import {
  allowedSpeeds,
  batteryAfter,
  courseChange,
  defaultOrders,
  depthAllowedAt,
  detectionChance,
  dist,
  envOf,
  key,
  kpCost,
  movePaths,
  signatureParts,
  threshold,
  validateOrders,
} from "../src/index.ts";
import { goalDist, goalsOf, missionOverride, turnsLeft } from "./common.ts";
import type { Strategy } from "./strategies.ts";

function fire(s: GameState, o: Orders): Orders {
  return s.ship.fire && s.ship.depth === "aufgetaucht" ? { ...o, fightFire: true } : o;
}

/** Erster gültiger Befehl aus einer Liste von Vorschlägen; zuletzt auftauchen und liegen bleiben. */
function firstValid(s: GameState, cands: Orders[], R: Rules): Orders {
  for (const o of cands) if (!validateOrders(s, o, R)) return o;
  const up: Orders = { ...defaultOrders(), speed: "schleich", emission: "still", depth: "aufgetaucht" };
  return up;
}

function bestPath(s: GameState, speed: Speed, depth: Depth, R: Rules): Hex[] {
  const gd = goalDist(s);
  let best: Hex[] = [];
  let bd = gd.get(key(s.ship.pos)) ?? 99;
  for (const p of movePaths(s, speed, R, depth).values()) {
    const d = gd.get(key(p[p.length - 1] as Hex)) ?? 99;
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

function speedOk(s: GameState, want: Speed, R: Rules): Speed {
  const ok = allowedSpeeds(s.ship, R, envOf(s));
  return ok.includes(want) ? want : (ok[ok.length - 1] as Speed);
}

export const uRennfahrer: Strategy = (s, R) => {
  const speed = speedOk(s, "aeusserste", R);
  const base = fire(s, { ...defaultOrders(), speed, emission: "frei", depth: "aufgetaucht" });
  const ov = missionOverride(s, base, R);
  if (ov) return firstValid(s, [ov], R);
  return firstValid(s, [{ ...base, path: bestPath(s, speed, "aufgetaucht", R) }, { ...base, speed: "marsch", path: bestPath(s, "marsch", "aufgetaucht", R) }], R);
};

export const uVorsichtiger: Strategy = (s, R) => {
  const speed = speedOk(s, "marsch", R);
  const low = (s.ship.battery ?? 0) <= 8;
  const base: Orders = { ...defaultOrders(), speed, emission: "still", depth: "sehrohr", snorkel: low };
  const ov = missionOverride(s, base, R);
  if (ov) return firstValid(s, [ov, { ...ov, snorkel: true }], R);
  const o = { ...base, path: bestPath(s, speed, "sehrohr", R) };
  return firstValid(s, [o, { ...o, snorkel: true }, { ...o, speed: "schleich", path: bestPath(s, "schleich", "sehrohr", R), snorkel: true }, fire(s, { ...o, depth: "aufgetaucht", snorkel: false, path: bestPath(s, speed, "aufgetaucht", R) })], R);
};

/** Gefährdung eines Endfelds aus den Marken (vermutete Gegner), bei gegebener Haltung und Tiefe. */
function subRisk(s: GameState, o: Orders, at: Hex, R: Rules): number {
  const parts = signatureParts(s.ship, o, envOf(s), R);
  const th = threshold(s, R);
  const d0 = o.depth ?? s.ship.depth;
  const below = d0 === "tief" && !!s.layer;
  let risk = 0;
  for (const m of s.marks) {
    if (m.source === "ziel" || m.kind === "minenfeld") continue;
    if (m.source !== "lagebrief" && m.turn < s.turn - 2) continue;
    const d = dist(m.pos, at);
    const k = m.variant ?? m.kind;
    const ak = parts.akustik.value;
    const add = (value: number, range: number) => {
      if (value > 0 && d <= range) risk += detectionChance(value, d, th);
    };
    if (k === "ujagdfregatte" || k === "zerstoerer") {
      add(below ? ak - 2 : ak, 4);
      add(parts.radar.value, 4);
      if (m.source === "sonar" && d <= 4) risk += below ? 0.15 : 0.4; // sendet aktiv
    } else if (k === "ujagdheli") add(ak, 3);
    else if (k === "horchkette") add(ak, 2);
    else if (k === "aufklaerer") {
      add(ak, 2);
      add(parts.magnetik.value, 1);
      add(Math.max(parts.radar.value, parts.sicht.value), 4);
    } else if (k === "uboot") add(ak, 4);
    else if (k === "kuestenradar") add(parts.radar.value, 5);
    else if (k === "schnellboot" || k === "fischer" || k === "handel") add(Math.max(parts.radar.value, parts.sicht.value), 3);
  }
  return risk;
}

export const uKluger: Strategy = (s, R) => {
  const ship = s.ship;
  const left = turnsLeft(s, R);
  const gd = goalDist(s);
  const goals = new Set(goalsOf(s).map(key));
  const alarm = s.messages.some((m) => m.turn === s.turn - 1 && m.level === "gefahr");
  const bat = ship.battery ?? 0;
  const here = ship.depth ?? "sehrohr";
  const ovBase: Orders = { ...defaultOrders(), speed: "schleich", emission: "still", depth: depthAllowedAt(s.map, ship.pos, "tief") ? "tief" : "sehrohr" };
  const ov = missionOverride(s, ovBase, R);
  if (ov) {
    const needCharge = bat <= 3 && !alarm;
    return firstValid(s, [needCharge ? { ...ov, depth: "sehrohr", snorkel: true } : ov, { ...ov, depth: "sehrohr", snorkel: true }], R);
  }
  let best: { o: Orders; score: number } | null = null;
  const nearThreat = s.marks.some((m) => m.source !== "lagebrief" && m.source !== "ziel" && m.turn >= s.turn - 1 && dist(m.pos, ship.pos) <= 4);
  for (const speed of allowedSpeeds(ship, R, envOf(s))) {
    for (const depth of ["tief", "sehrohr"] as Depth[]) {
      for (const snorkel of depth === "sehrohr" ? [false, true] : [false]) {
        const paths = [[], ...movePaths(s, speed, R, depth).values()] as Hex[][];
        for (const path of paths) {
          const o: Orders = { ...defaultOrders(), speed, emission: "still", depth, snorkel, path };
          if (ship.equipment.includes("entmag") && path.length && kpCost({ ...o, degauss: true }, R) <= R.classes.uboot.kp) o.degauss = true;
          const end = path.length ? (path[path.length - 1] as Hex) : ship.pos;
          const remain = gd.get(key(end)) ?? 99;
          if (!goals.has(key(end)) && remain < 99 && remain > 2 * (left - 1) + 1) continue;
          const after = batteryAfter(ship, o, R);
          if (after < 0 || validateOrders(s, o, R)) continue;
          const risk = goals.has(key(end)) && s.objective?.mission !== "lauschposten" && s.objective?.mission !== "treffpunkt" ? 0 : subRisk(s, o, end, R);
          // Batterie: genug für den Restweg in Schleich-/Marschfahrt behalten
          const needBat = Math.min(remain, 2 * left) * 0.9;
          const batPen = after < needBat ? (needBat - after) * 0.3 : 0;
          const slack = 2 * (left - 1) - remain;
          let score = risk * 5 + remain * 0.7 + batPen + (slack < 2 ? (2 - slack) * 1.5 : 0) + (snorkel && nearThreat ? 2 : 0);
          if (alarm) {
            if (s.layer && (here === "tief") !== (depth === "tief")) score -= 1.5; // durch die Schicht
            const turn = courseChange(ship.heading, ship.pos, end, ship.track.length > 1);
            if (path.length >= 2 && turn >= 120) score -= 1;
          }
          if (!best || score < best.score) best = { o, score };
        }
      }
    }
  }
  if (best) return best.o;
  return firstValid(s, [{ ...defaultOrders(), speed: "schleich", emission: "still", depth: "sehrohr", snorkel: true }], R);
};

export const UBOOT_STRATEGIES: Record<string, Strategy> = { Rennfahrer: uRennfahrer, Vorsichtiger: uVorsichtiger, Kluger: uKluger };

/** Standardausrüstung (10 Punkte) je Spielweise. */
export const UBOOT_LOADOUTS: Record<string, EquipKey[]> = {
  Rennfahrer: ["ubTorpedo", "ubGtk", "ubBatterie", "ubSchnorchel"], // 1+2+3+2 = 8 (+2 frei)
  Vorsichtiger: ["ubAnechoic", "ubBatterie", "ubGtk", "ubTorpedo"], // 3+3+2+1 = 9
  Kluger: ["ubAnechoic", "ubBatterie", "ubGtk", "ubSchnorchel"], // 3+3+2+2 = 10
};
