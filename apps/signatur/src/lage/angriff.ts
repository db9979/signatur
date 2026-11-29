// Angriffe des letzten Zugs für die Animation aufbereiten (was der Spieler erlebt hat: Anflug, Abwehr, Treffer).
import type { AttackRecord, GameState } from "../core.ts";

export interface AttackAnim {
  kind: AttackRecord["kind"];
  count: number;
  hits: number;
  bearing: number | null; // Peilung zum Schützen
  flaFired: number;
  flaKilled: number;
  decoys: boolean;
  decoyFooled: number;
  ciwsKilled: number;
  wrongPlace: boolean; // Fehlmeldung: Flugkörper fliegen vorbei
}

export function parseAttack(a: AttackRecord): AttackAnim {
  const all = a.lines.join(" ");
  const fla = /Flugabwehr-FK: (\d+) abgefeuert, (\d+)(?: Flugkörper)? zerstört/.exec(all);
  const tk = /Täuschkörper: (\d+) abgelenkt/.exec(all);
  const ciws = /Nahbereichsabwehr: (\d+) zerstört/.exec(all);
  const b = /Peilung (\d{3})/.exec(all);
  return {
    kind: a.kind,
    count: a.count,
    hits: a.hits,
    bearing: b ? Number(b[1]) : null,
    flaFired: fla ? Number(fla[1]) : 0,
    flaKilled: fla ? Number(fla[2]) : 0,
    decoys: !!tk,
    decoyFooled: tk ? Number(tk[1]) : 0,
    ciwsKilled: ciws ? Number(ciws[1]) : 0,
    wrongPlace: /Fehlmeldung/.test(all),
  };
}

/** Angriffe des zuletzt gespielten Zugs (ohne eigenes Bordgeschütz). */
export function lastAttacks(s: GameState): AttackAnim[] {
  const rec = s.log[s.log.length - 1];
  return rec ? rec.attacks.filter((a) => a.kind !== "geschuetz").map(parseAttack) : [];
}
