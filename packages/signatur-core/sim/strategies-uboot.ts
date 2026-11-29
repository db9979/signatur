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
  hasEquip,
  movePaths,
  objectiveHexes,
  terrain,
  subTorpedoTargets,
  validateOrders,
} from "../src/index.ts";
import { distField, goalDist, klugDist, klugGoals, klugPathOk, missionOverride, turnsLeft } from "./common.ts";
import type { Strategy } from "./strategies.ts";
import { waffenKlug } from "./waffen-spielweisen.ts";

function fire(s: GameState, o: Orders): Orders {
  return s.ship.fire && s.ship.depth === "aufgetaucht" ? { ...o, fightFire: true } : o;
}

/** Erster gültiger Befehl aus einer Liste von Vorschlägen; zuletzt auftauchen und liegen bleiben. */
function firstValid(s: GameState, cands: Orders[], R: Rules): Orders {
  for (const o of cands) if (!validateOrders(s, o, R)) return o;
  const up: Orders = { ...defaultOrders(), speed: "schleich", emission: "still", depth: "aufgetaucht" };
  return up;
}

/** Minenlücke: die Lückenreihe nur mit dem eigenen, schleichenden Einzelschritt betreten (siehe uKluger). */
function entersGapRow(s: GameState, path: Hex[]): boolean {
  const hint = s.objective?.mission === "minenluecke" ? s.objective.gapHint : null;
  return !!hint && s.ship.pos.r > hint.r && path.some((h) => h.r === hint.r);
}

function bestPath(s: GameState, speed: Speed, depth: Depth, R: Rules, goals?: Map<string, number>): Hex[] {
  const gd = goals ?? goalDist(s);
  let best: Hex[] = [];
  let bd = gd.get(key(s.ship.pos)) ?? 99;
  for (const p of movePaths(s, speed, R, depth).values()) {
    if (goals && (!klugPathOk(s, p) || entersGapRow(s, p))) continue;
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
  const gd = klugDist(s);
  const remain = gd.get(key(ship.pos)) ?? 99;
  const nearThreat = s.marks.some((m) => m.source !== "lagebrief" && m.source !== "ziel" && m.turn >= s.turn - 1 && dist(m.pos, ship.pos) <= 4);
  const speed = speedOk(s, remain < 99 && remain > 2 * (left - 1) ? "aeusserste" : remain < 99 && remain <= left - 1 ? "schleich" : "marsch", R);
  const ovBase: Orders = { ...defaultOrders(), speed: "schleich", emission: "still", depth: depthAllowedAt(s.map, ship.pos, "tief") ? "tief" : "sehrohr" };
  const ab = interceptOrders(s, R) ?? shakeOrders(s, R);
  if (ab) return ab;
  const ov = missionOverride(s, ovBase, R);
  if (ov) return firstValid(s, [bat <= 3 && !alarm ? { ...ov, depth: "sehrohr", snorkel: true } : ov, { ...ov, depth: "sehrohr", snorkel: true }], R);
  // Minenlücke: das Lückenfeld schleichend und entmagnetisiert anlaufen (Akustik und Magnetik am Boden)
  const hint = s.objective?.mission === "minenluecke" ? s.objective.gapHint : null;
  if (hint && ship.pos.r > hint.r) {
    const g = klugGoals(s)[0] as Hex;
    if (dist(ship.pos, g) === 1) {
      const step: Orders = { ...defaultOrders(), speed: "schleich", emission: "still", depth: "sehrohr", path: [g], degauss: hasEquip(ship, "entmag") };
      return firstValid(s, [step, { ...step, path: [] }, { ...step, path: [], degauss: false, snorkel: true }], R);
    }
  }
  const charge = bat <= 6 && !nearThreat && !alarm;
  const slack = 2 * (left - 1) - remain;
  const degauss = (path: Hex[]) => hasEquip(ship, "entmag") && path.some((h) => terrain(s.map, h) === "flach");
  const mk = (depth: Depth, sp: Speed, snorkel: boolean): Orders => {
    const path = bestPath(s, sp, depth, R, gd);
    return { ...defaultOrders(), speed: sp, emission: "still", depth, snorkel, path, degauss: degauss(path) && !snorkel };
  };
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
          if (!ok(o) || !klugPathOk(s, path) || entersGapRow(s, path)) continue;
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

/** Geleitzug abfangen vor dem Treffer: pünktlich zum erwarteten Zug am Treffpunkt (oder an der jüngsten Marke), dort
 *  getaucht liegen und horchen; nie Äußerste in Hörweite (das Sonar wäre taub). */
function interceptOrders(s: GameState, R: Rules): Orders | null {
  const o = s.objective;
  if (o?.mission !== "abfangen" || o.convoyHit || !o.target || o.meetTurn === null) return null;
  const ship = s.ship;
  const gd = goalDist(s);
  const here = gd.get(key(ship.pos)) ?? 99;
  const seen = s.marks.some((m) => m.variant === "geleitzug" && m.source !== "ziel" && m.source !== "lagebrief" && m.turn >= s.turn - 1);
  const toMeet = seen ? 0 : o.meetTurn - s.turn;
  const depth: Depth = depthAllowedAt(s.map, ship.pos, "tief") ? "tief" : "sehrohr";
  const lowBat = (ship.battery ?? 0) <= 4;
  const hold: Orders = { ...defaultOrders(), speed: "schleich", emission: "still", depth: lowBat ? "sehrohr" : depth, snorkel: lowBat, path: [] };
  // Schuss und sofort absetzen: der Torpedo verrät den Abschussort – 2 Hex weg, möglichst tief (durch die Schicht)
  const shot = subTorpedoTargets(s, R).find((m) => m.variant === "geleitzug");
  if (shot && (ship.torpedoes ?? 0) > 0) {
    const fire = { torpedoTarget: shot.id };
    const edge = distField(s, objectiveHexes({ ...s, objective: { ...o, convoyHit: true } }));
    let best: { o: Orders; sc: number } | null = null;
    for (const d of ["tief", "sehrohr"] as Depth[])
      for (const path of movePaths(s, "marsch", R, d).values()) {
        const x: Orders = { ...defaultOrders(), speed: "marsch", emission: "still", depth: d, path, ...fire };
        if (validateOrders(s, x, R)) continue;
        const end = path[path.length - 1] as Hex;
        const sc = dist(end, ship.pos) * 2 + (d === "tief" ? 1.5 : 0) - (edge.get(key(end)) ?? 30) * 0.3;
        if (!best || sc > best.sc) best = { o: x, sc };
      }
    return best?.o ?? firstValid(s, [{ ...hold, ...fire }, { ...hold, depth: "sehrohr", snorkel: true, ...fire }], R);
  }
  if (here <= 1 && (seen || toMeet >= 0)) return firstValid(s, [hold, { ...hold, depth: "sehrohr", snorkel: true }], R);
  const need = Math.ceil(here / 2);
  const sp: Speed = need > toMeet + 1 && here > 4 && (ship.battery ?? 0) > 10 ? "aeusserste" : need >= toMeet || seen ? "marsch" : "schleich";
  const speed = speedOk(s, sp, R);
  const cands: Orders[] = [];
  for (const d of ["tief", "sehrohr"] as Depth[]) cands.push({ ...defaultOrders(), speed, emission: "still", depth: d, snorkel: false, path: bestPath(s, speed, d, R) });
  const prog = (x: Orders) => gd.get(key(x.path.length ? (x.path[x.path.length - 1] as Hex) : ship.pos)) ?? 99;
  const ok = cands.filter((x) => !validateOrders(s, x, R) && prog(x) < here).sort((a, b) => prog(a) - prog(b) || (a.depth === "tief" ? -1 : 1));
  const pick = ok[0];
  if (pick && (pick.depth === "tief" || !ok.some((x) => x.depth === "tief" && prog(x) <= prog(pick)))) return pick;
  return firstValid(s, [...ok, { ...cands[1] as Orders, snorkel: true }, hold], R);
}

/** Abschütteln: tief und schleichend (Akustik am Boden) weg vom Aufklärer und von der Horchkette (Lagebrief); laden
 *  nur ohne frische Marke in der Nähe. */
function shakeOrders(s: GameState, R: Rules): Orders | null {
  if (s.objective?.mission !== "abschuetteln") return null;
  const ship = s.ship;
  const bat = ship.battery ?? 0;
  const deepOk = depthAllowedAt(s.map, ship.pos, "tief");
  const hide: Orders = { ...defaultOrders(), speed: "schleich", emission: "still", depth: deepOk ? "tief" : "sehrohr", path: [] };
  const fresh = s.marks.some((m) => m.source !== "lagebrief" && m.source !== "ziel" && m.turn >= s.turn - 1 && dist(m.pos, ship.pos) <= 4);
  if (bat <= 3 || (bat <= 6 && !fresh)) return firstValid(s, [{ ...hide, depth: "sehrohr", snorkel: true }], R);
  const avoid = s.marks.filter((m) => m.variant === "horchkette" || (m.source !== "lagebrief" && m.source !== "ziel" && m.turn >= s.turn - 1)).map((m) => m.pos);
  const gd = goalDist(s);
  const score = (h: Hex) => (gd.get(key(h)) ?? 30) * 0.5 - avoid.reduce((a, p) => a + Math.min(dist(p, h), 4), 0);
  let best: Orders = hide;
  let bs = score(ship.pos);
  for (const sp of ["schleich", "marsch"] as Speed[])
    for (const path of movePaths(s, sp, R, hide.depth).values()) {
      const sc = score(path[path.length - 1] as Hex) + (sp === "marsch" ? 1.5 : 0);
      if (sc < bs) {
        bs = sc;
        best = { ...hide, speed: sp, path };
      }
    }
  return firstValid(s, [best, hide, { ...hide, depth: "sehrohr" }], R);
}

export const UBOOT_STRATEGIES: Record<string, Strategy> = { Rennfahrer: uRennfahrer, Vorsichtiger: uVorsichtiger, Kluger: (s, R) => waffenKlug(s, uKluger(s, R), R) };

/** Standardausrüstung (10 Punkte) je Spielweise. */
export const UBOOT_LOADOUTS: Record<string, EquipKey[]> = {
  Rennfahrer: ["ubTorpedo", "ubGtk", "ubBatterie", "ubSchnorchel"], // 1+2+3+2 = 8 (+2 frei)
  Vorsichtiger: ["ubAnechoic", "ubBatterie", "ubGtk", "ubTorpedo"], // 3+3+2+1 = 9
  Kluger: ["ubAnechoic", "ubBatterie", "ubGtk", "ubSchnorchel"], // 3+3+2+2 = 10
};

/** Kluger in der Minenlücke: Entmagnetisierung statt Schnorchel (3+3+2+2 = 10). */
export const UBOOT_MINE_LOADOUT: EquipKey[] = ["ubAnechoic", "ubBatterie", "entmag", "ubGtk"];
