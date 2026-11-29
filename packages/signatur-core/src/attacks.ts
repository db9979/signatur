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
import { applyDamage, defendSalvo, torpedoAttack, warningTime } from "./defense.ts";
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
    if (missed) return { turn: s.turn, by: shooter.id, kind: "torpedo", count: 1, hits: 0, lines: [`${name.toUpperCase()}! (${who}, Peilung ${b})`, "Der Angriff gilt einem falschen Ort – vorbei."] };
    const res = subTorpedoDefense(rng, ship, o.speed === "aeusserste", ctx.layerCross, R);
    applyDamage(ship, w.kind === "leicht" ? R.sub.damage.leicht : R.sub.damage.schwer, res.hit ? 1 : 0);
    return { turn: s.turn, by: shooter.id, kind: "torpedo", count: 1, hits: res.hit ? 1 : 0, lines: [`${name.toUpperCase()}! (${who}, Peilung ${b})`, res.line] };
  }
  if (w?.kind === "torpedo") {
    if (atEscort && e) {
      damageEscort(e, R.damage.torpedo, 1);
      return { turn: s.turn, by: shooter.id, kind: "torpedo", count: 1, hits: 1, target: "versorger", lines: [`TORPEDO auf den Versorger! Peilung ${b}.`, "Torpedotreffer auf den Versorger!"] };
    }
    const res = torpedoAttack(rng, o.speed === "aeusserste", R, hasEquip(ship, "schlepptk"));
    applyDamage(ship, R.damage.torpedo, res.hit ? 1 : 0);
    return { turn: s.turn, by: shooter.id, kind: "torpedo", count: 1, hits: res.hit ? 1 : 0, lines: [`TORPEDO! Peilung ${b}.`, res.line] };
  }
  const count = shooter.variant === "zerstoerer" ? R.units.zerstoerer.salvo : shooter.type === "schnellboot" ? R.fastBoat.salvo : R.battery.salvo;
  const head = `ANFLUG! ${count} Flugkörper (${who}), Peilung ${b}.`;
  if (missed) return { turn: s.turn, by: shooter.id, kind: "flugkoerper", count, hits: 0, lines: [head, "Die Flugkörper suchen an einem falschen Ort – Fehlmeldung, sie fliegen vorbei."] };
  if (atEscort && e) {
    const res = defendEscort(rng, ship, e, count, warningTime(o.emission, dist(e.pos, shooter.pos), R), R);
    damageEscort(e, R.damage.missile, res.hits);
    return { turn: s.turn, by: shooter.id, kind: "flugkoerper", count, hits: res.hits, target: "versorger", lines: [`ANFLUG auf den Versorger! ${count} Flugkörper (${who}), Peilung ${b}.`, ...res.lines] };
  }
  const d = dist(ship.pos, shooter.pos);
  const env = envOf(s);
  const radar = evalSignature(ship, o, env, ship.heading, ship.pos, { ...shooter, type: "kuestenradar", variant: undefined } as Threat, R);
  const sigs = signatures(ship, o, env, R);
  const res = defendSalvo(rng, ship, count, warningTime(o.emission, d, R), radar ? radar.value : sigs.radar, sigs.ir, R);
  applyDamage(ship, ctx.sub ? R.sub.damage.missile : R.damage.missile, res.hits);
  return { turn: s.turn, by: shooter.id, kind: "flugkoerper", count, hits: res.hits, lines: [head, ...res.lines] };
}
