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
  dist,
  envOf,
  key,
  movePaths,
  validateOrders,
} from "../src/index.ts";
import { goalDist, missionOverride, turnsLeft } from "./common.ts";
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

/** Kluger: kürzester Weg, so tief wie möglich (Tiefenwechsel kostet höchstens ein Feld), schleicht nur bei viel Zeit,
 *  schnorchelt nur ohne Bedrohung in der Nähe; bei Alarm weg vom gemeldeten Ort, mit Haken und tief. */
export const uKluger: Strategy = (s, R) => {
  const ship = s.ship;
  const alarm = s.messages.some((m) => m.turn === s.turn - 1 && m.level === "gefahr");
  const bat = ship.battery ?? 0;
  const left = turnsLeft(s, R);
  const gd = goalDist(s);
  const remain = gd.get(key(ship.pos)) ?? 99;
  const nearThreat = s.marks.some((m) => m.source !== "lagebrief" && m.source !== "ziel" && m.turn >= s.turn - 1 && dist(m.pos, ship.pos) <= 4);
  const speed = speedOk(s, remain < 99 && remain > 2 * (left - 1) ? "aeusserste" : remain < 99 && remain <= left - 1 ? "schleich" : "marsch", R);
  const ovBase: Orders = { ...defaultOrders(), speed: "schleich", emission: "still", depth: depthAllowedAt(s.map, ship.pos, "tief") ? "tief" : "sehrohr" };
  const ov = missionOverride(s, ovBase, R);
  if (ov) return firstValid(s, [bat <= 3 && !alarm ? { ...ov, depth: "sehrohr", snorkel: true } : ov, { ...ov, depth: "sehrohr", snorkel: true }], R);
  const charge = bat <= 6 && !nearThreat && !alarm;
  const slack = 2 * (left - 1) - remain;
  const mk = (depth: Depth, sp: Speed, snorkel: boolean): Orders => ({ ...defaultOrders(), speed: sp, emission: "still", depth, snorkel, path: bestPath(s, sp, depth, R) });
  const prog = (o: Orders) => gd.get(key(o.path.length ? (o.path[o.path.length - 1] as Hex) : ship.pos)) ?? 99;
  const ok = (o: Orders) => !validateOrders(s, o, R);
  if (charge) {
    const c = mk("sehrohr", speed, true);
    if (ok(c) && prog(c) < remain) return c;
  }
  // Alarm (Aktivsonar, Angriff, Verfolgung): weg vom gemeldeten Ort – mindestens 2 Hex, möglichst mit Haken, tief
  if (alarm && slack >= 1) {
    let best: { o: Orders; sc: number } | null = null;
    for (const sp of allowedSpeeds(ship, R, envOf(s)).filter((x) => x !== "schleich"))
      for (const depth of ["tief", "sehrohr"] as Depth[])
        for (const path of movePaths(s, sp, R, depth).values()) {
          const o: Orders = { ...defaultOrders(), speed: sp, emission: "still", depth, path };
          if (!ok(o)) continue;
          const end = path[path.length - 1] as Hex;
          const turn = courseChange(ship.heading, ship.pos, end, ship.track.length > 1);
          const sc = dist(end, ship.pos) * 2 + (turn >= 120 ? 2 : 0) + (depth === "tief" ? 1.5 : 0) - (prog(o) - remain + 2) * 2.5 - (sp === "aeusserste" && batteryAfter(ship, o, R) < 6 ? 3 : 0);
          if (!best || sc > best.sc) best = { o, sc };
        }
    if (best) return best.o;
  }
  // Tief, wenn es Fortschritt bringt und höchstens ein Feld (Tiefenwechsel) kostet; leise nur bei viel Zeit
  const tSpeed: Speed = slack >= 6 && speed === "marsch" ? "schleich" : speed;
  const deep = mk("tief", tSpeed, false);
  const deepM = mk("tief", speed, false);
  const peri = mk("sehrohr", speed, false);
  const cost = ship.depth === "tief" ? 0 : 1;
  for (const o of [deep, deepM]) if (ok(o) && prog(o) < remain && prog(o) <= prog(peri) + (slack >= 1 ? cost : 0)) return o;
  return firstValid(s, [peri, mk("sehrohr", speed, true), mk("sehrohr", "schleich", true)], R);
};

export const UBOOT_STRATEGIES: Record<string, Strategy> = { Rennfahrer: uRennfahrer, Vorsichtiger: uVorsichtiger, Kluger: uKluger };

/** Standardausrüstung (10 Punkte) je Spielweise. */
export const UBOOT_LOADOUTS: Record<string, EquipKey[]> = {
  Rennfahrer: ["ubTorpedo", "ubGtk", "ubBatterie", "ubSchnorchel"], // 1+2+3+2 = 8 (+2 frei)
  Vorsichtiger: ["ubAnechoic", "ubBatterie", "ubGtk", "ubTorpedo"], // 3+3+2+1 = 9
  Kluger: ["ubAnechoic", "ubBatterie", "ubGtk", "ubSchnorchel"], // 3+3+2+2 = 10
};
