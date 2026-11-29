// Abschuss eines gegnerischen Schützen samt Abwehr (Stufe 2 und 3): Flugkörper auf Schiff oder Versorger, Torpedo
// auf das Schiff, Leicht- und Schwergewichtstorpedos/Wasserbomben auf das eigene U-Boot.
import type { Hex } from "./hex.ts";
import { bearing, dist, fmtBearing } from "./hex.ts";
import type { Rng } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { envOf } from "./env.ts";
import { hasEquip } from "./equipment.ts";
import { evalSignature } from "./detection.ts";
import { signatures } from "./ship.ts";
import { applyDamage, defendSalvo, torpedoAttack, torpedoChance, warningTime } from "./defense.ts";
import { damageEscort, defendEscort } from "./escort.ts";
import { subTorpedoDefense } from "./sub.ts";
import { threatName, weaponOf } from "./units.ts";
import type { AttackRecord, Depth, GameState, Orders, Threat } from "./types.ts";

export interface FireCtx {
  sub: boolean;
  depth?: Depth;
  layerCross: boolean;
}

export function fire(rng: Rng, s: GameState, shooter: Threat, where: Hex | null, o: Orders, R: Rules, ctx: FireCtx = { sub: false, layerCross: false }): AttackRecord {
  const ship = s.ship;
  shooter.ammo--;
  const b = fmtBearing(bearing(ship.pos, shooter.pos));
  const w = weaponOf(shooter, ctx.sub, ctx.depth, R);
  const who = threatName(shooter);
  // Gemeldeter Ort liegt daneben (Fehlmeldung, Frachter): die Waffe findet nichts.
  const e = s.escort;
  const atEscort = !!e && e.hull > 0 && !!where && dist(where, e.pos) < dist(where, ship.pos);
  const missed = !!where && dist(where, ship.pos) >= 2 && !atEscort;
  if (w?.kind === "leicht" || w?.kind === "schwer") {
    const name = w.kind === "leicht" ? "Leichttorpedo" : dist(shooter.pos, ship.pos) <= 1 ? "Wasserbomben" : "Schwergewichtstorpedo";
    if (missed) return { turn: s.turn, by: shooter.id, kind: "torpedo", count: 1, hits: 0, lines: [`${name.toUpperCase()}! (${who}, Peilung ${b})`, "Der Angriff gilt einem falschen Ort – vorbei."], detail: { anzahl: 1, fehlziel: true, treffer: 0, schaden: 0, ziel: "schiff" } };
    const res = subTorpedoDefense(rng, ship, o.speed === "aeusserste" && ctx.depth !== "aufgetaucht", ctx.layerCross, R);
    const dmg = w.kind === "leicht" ? R.sub.damage.leicht : R.sub.damage.schwer;
    applyDamage(ship, dmg, res.hit ? 1 : 0);
    return { turn: s.turn, by: shooter.id, kind: "torpedo", count: 1, hits: res.hit ? 1 : 0, lines: [`${name.toUpperCase()}! (${who}, Peilung ${b})`, res.line], detail: { anzahl: 1, abwehrChance: res.p, treffer: res.hit ? 1 : 0, schaden: res.hit ? dmg : 0, ziel: "schiff" } };
  }
  if (w?.kind === "torpedo") {
    if (atEscort && e) {
      damageEscort(e, R.damage.torpedo, 1);
      return { turn: s.turn, by: shooter.id, kind: "torpedo", count: 1, hits: 1, target: "versorger", lines: [`TORPEDO auf den Versorger! Peilung ${b}.`, "Torpedotreffer auf den Versorger!"], detail: { anzahl: 1, abwehrChance: 0, treffer: 1, schaden: R.damage.torpedo, ziel: "versorger" } };
    }
    const res = torpedoAttack(rng, o.speed === "aeusserste", R, hasEquip(ship, "schlepptk"));
    applyDamage(ship, R.damage.torpedo, res.hit ? 1 : 0);
    const p = torpedoChance(o.speed === "aeusserste", hasEquip(ship, "schlepptk"), R);
    return { turn: s.turn, by: shooter.id, kind: "torpedo", count: 1, hits: res.hit ? 1 : 0, lines: [`TORPEDO! Peilung ${b}.`, res.line], detail: { anzahl: 1, abwehrChance: p, treffer: res.hit ? 1 : 0, schaden: res.hit ? R.damage.torpedo : 0, ziel: "schiff" } };
  }
  const count = shooter.variant === "zerstoerer" ? R.units.zerstoerer.salvo : shooter.type === "schnellboot" ? R.fastBoat.salvo : R.battery.salvo;
  const head = `ANFLUG! ${count} Flugkörper (${who}), Peilung ${b}.`;
  if (missed) return { turn: s.turn, by: shooter.id, kind: "flugkoerper", count, hits: 0, lines: [head, "Die Flugkörper suchen an einem falschen Ort – Fehlmeldung, sie fliegen vorbei."], detail: { anzahl: count, fehlziel: true, treffer: 0, schaden: 0, ziel: "schiff" } };
  if (atEscort && e) {
    const warn = warningTime(o.emission, dist(e.pos, shooter.pos), R);
    const res = defendEscort(rng, ship, e, count, warn, R);
    damageEscort(e, R.damage.missile, res.hits);
    return { turn: s.turn, by: shooter.id, kind: "flugkoerper", count, hits: res.hits, target: "versorger", lines: [`ANFLUG auf den Versorger! ${count} Flugkörper (${who}), Peilung ${b}.`, ...res.lines], detail: { anzahl: count, warnzeit: warn, treffer: res.hits, schaden: res.hits * R.damage.missile, ziel: "versorger" } };
  }
  const d = dist(ship.pos, shooter.pos);
  const env = envOf(s);
  const radar = evalSignature(ship, o, env, ship.heading, ship.pos, { ...shooter, type: "kuestenradar", variant: undefined } as Threat, R);
  const sigs = signatures(ship, o, env, R);
  const res = defendSalvo(rng, ship, count, warningTime(o.emission, d, R), radar ? radar.value : sigs.radar, sigs.ir, R);
  const dmg = ctx.sub ? R.sub.damage.missile : R.damage.missile;
  applyDamage(ship, dmg, res.hits);
  return { turn: s.turn, by: shooter.id, kind: "flugkoerper", count, hits: res.hits, lines: [head, ...res.lines], detail: { anzahl: count, warnzeit: res.warning, flugkoerper: res.missiles, treffer: res.hits, schaden: res.hits * dmg, ziel: "schiff" } };
}
