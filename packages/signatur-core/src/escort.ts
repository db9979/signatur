// Mission Geleit (Abschnitt 15.2): Der Versorger folgt der Spur des Schiffs (2 Hex je Zug), hat eigene Signaturen
// (3.1) und eine schwache eigene Abwehr. Die Fla-FK des Schiffs schützen ihn bei langer Warnzeit aus der Nähe.
import type { Hex } from "./hex.ts";
import { bearing, dist, same } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance } from "./rng.ts";
import type { Rules } from "./rules.ts";
import type { Env, EscortState, GameState, ShipState, SigKey } from "./types.ts";
import type { SigPart } from "./ship.ts";
import type { Warning } from "./defense.ts";

export function newEscort(start: Hex, R: Rules): EscortState {
  return { pos: start, heading: 0, hull: R.escort.hull, hullMax: R.escort.hull, fire: false, hits: 0, trail: 0, arrived: false };
}

/** Signaturen des Versorgers: fest nach 3.1, dazu Feuer, Nacht, Dunst, Seegang. */
export function escortSignatureParts(e: EscortState, env: Env, R: Rules): Record<SigKey, SigPart> {
  const E = R.escort;
  const W = R.weather;
  const mk = (base: number, envMods: { label: string; delta: number }[], mods: { label: string; delta: number }[] = []): SigPart => {
    const em = envMods.filter((m) => m.delta);
    const md = mods.filter((m) => m.delta);
    const weather = em.reduce((a, m) => a + m.delta, 0);
    return { base, mods: md, weather, envMods: em, value: Math.max(R.sig.min, Math.min(R.sig.max, base + weather + md.reduce((a, m) => a + m.delta, 0))) };
  };
  const fire = e.fire ? [{ label: "Feuer an Bord", delta: R.fire.ir }] : [];
  return {
    radar: mk(E.radar, [{ label: "Seegang", delta: env.weather === "seegang" ? W.seegang.radar : 0 }]),
    ir: mk(E.ir, [{ label: "Dunst", delta: env.weather === "dunst" ? W.dunst.ir : 0 }], fire),
    akustik: mk(E.akustik, [{ label: "Seegang", delta: env.weather === "seegang" ? W.seegang.akustik : 0 }]),
    magnetik: mk(E.magnetik, []),
    sicht: mk(E.sicht, [
      { label: "Nacht", delta: env.night ? R.night.enemySicht : 0 },
      { label: "Dunst", delta: env.weather === "dunst" ? W.dunst.sicht : 0 },
    ], e.fire ? [{ label: "Feuer an Bord", delta: R.fire.sicht }] : []),
    abstrahlung: mk(E.abstrahlung, []),
  };
}

/** Versorger fährt bis 2 Hex auf der Spur des Schiffs, höchstens bis ein Feld hinter das Schiff (am Ziel bis ans Ziel). */
export function moveEscort(s: GameState, R: Rules): Hex[] {
  const e = s.escort;
  if (!e || e.hull <= 0 || e.arrived) return [];
  const track = s.ship.track;
  const path: Hex[] = [];
  const shipDone = s.ship.pos.r === 0;
  for (let step = 0; step < R.escort.speed; step++) {
    let i = e.trail + 1;
    while (i < track.length && same(track[i] as Hex, e.pos)) i++;
    if (i >= track.length) break;
    const nextHex = track[i] as Hex;
    const last = i === track.length - 1;
    if (last && !shipDone) break; // nicht auf das Schiff fahren
    e.heading = bearing(e.pos, nextHex);
    e.pos = nextHex;
    e.trail = i;
    path.push(nextHex);
    if (e.pos.r === 0) {
      e.arrived = true;
      break;
    }
  }
  return path;
}

/** Flugkörperanflug auf den Versorger: Fla-FK des Schiffs (lang, nah), eigene Nahbereichsabwehr. */
export function defendEscort(rng: Rng, ship: ShipState, e: EscortState, count: number, warning: Warning, R: Rules): { hits: number; lines: string[] } {
  let alive = count;
  const lines: string[] = [];
  if ((warning === "lang" || (R.escort.flaNormal && warning === "normal")) && ship.flaFk > 0 && dist(ship.pos, e.pos) <= R.escort.flaCover) {
    let fired = 0;
    let killed = 0;
    for (let i = 0; i < alive; i++) {
      let down = false;
      for (let k = 0; k < R.defense.flaPerMissile && ship.flaFk > 0 && !down; k++) {
        ship.flaFk--;
        fired++;
        down = chance(rng, R.defense.fla);
      }
      if (down) killed++;
    }
    ship.defenseUsed += fired;
    alive -= killed;
    lines.push(`Flugabwehr-FK schützen den Versorger: ${fired} abgefeuert, ${killed} zerstört.`);
  }
  let k = 0;
  for (let i = 0; i < alive; i++) if (chance(rng, R.escort.ciws)) k++;
  alive -= k;
  lines.push(`Nahbereichsabwehr des Versorgers: ${k} zerstört.`);
  lines.push(alive ? `${alive} Treffer auf den Versorger!` : "Versorger: alle Flugkörper abgewehrt.");
  return { hits: alive, lines };
}

export function damageEscort(e: EscortState, dmg: number, hits: number): void {
  if (hits <= 0) return;
  e.hull = Math.max(0, e.hull - dmg * hits);
  e.hits += hits;
  e.fire = true;
}
