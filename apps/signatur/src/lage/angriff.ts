// Angriffe des letzten Zugs für die Animation aufbereiten (was der Spieler erlebt hat: Anflug, Abwehr, Treffer).
// Gelesen werden AttackRecord.detail (je Flugkörper) und die Peilung aus dem Ereignis der Anflugmeldung.
import type { AttackRecord, GameState, Hex, Message, WaffenArt } from "../core.ts";

export interface AttackAnim {
  kind: AttackRecord["kind"];
  count: number;
  hits: number;
  bearing: number | null; // Peilung zum Schützen (wie gemeldet)
  flaFired: number;
  flaKilled: number;
  decoys: boolean;
  decoyFooled: number;
  ciwsKilled: number;
  wrongPlace: boolean; // Fehlmeldung: Flugkörper fliegen vorbei
  target: "schiff" | "versorger";
  damage: number; // Rumpfpunkte
  evade: number | null; // Torpedo: Ausweich-/Täuschchance
  warning: "lang" | "normal" | "kurz" | null;
}

/** Angriff aus dem strukturierten Detail; Peilung aus dem zugehörigen Ereignis (oder null). */
export function parseAttack(a: AttackRecord, bearing: number | null = null): AttackAnim {
  const d = a.detail;
  const fk = d?.flugkoerper ?? [];
  const tkUsed = fk.some((m) => m.tk !== null);
  return {
    kind: a.kind,
    count: d?.anzahl ?? a.count,
    hits: d?.treffer ?? a.hits,
    bearing,
    flaFired: fk.filter((m) => m.fla !== null).length,
    flaKilled: fk.filter((m) => m.fla === true).length,
    decoys: tkUsed,
    decoyFooled: fk.filter((m) => m.tk === true).length,
    ciwsKilled: fk.filter((m) => m.ciws === true).length,
    wrongPlace: !!d?.fehlziel,
    target: d?.ziel === "versorger" || a.target === "versorger" ? "versorger" : "schiff",
    damage: d?.schaden ?? 0,
    evade: d?.abwehrChance ?? null,
    warning: d?.warnzeit ?? null,
  };
}

/** Gegnerische Angriffe eines Zugs mit Peilung aus den Anflug-/Torpedo-Meldungen (gleiche Reihenfolge). */
export function attacksOf(s: GameState, turn: number): AttackAnim[] {
  const rec = s.log[turn - 1];
  if (!rec) return [];
  const heads: Message[] = s.messages.filter((m) => m.turn === turn && (m.event?.art === "anflug" || m.event?.art === "torpedo"));
  let i = 0;
  return rec.attacks
    .filter((a) => a.by !== "spieler" && a.kind !== "geschuetz")
    .map((a) => {
      if (a.kind === "mine") return parseAttack(a, null);
      const b = heads[i++]?.event?.peilung ?? null;
      return parseAttack(a, b);
    });
}

/** Angriffe des zuletzt gespielten Zugs (ohne eigene Schüsse). */
export function lastAttacks(s: GameState): AttackAnim[] {
  return attacksOf(s, s.log.length);
}

/** 0.7: eigener Schuss oder gelegte Mine des letzten Zugs (Ausgangsfeld und Ziel, wie gemeldet) für die Animation. */
export interface Schuss {
  art: WaffenArt;
  from: Hex;
  to: Hex;
  ok: boolean;
}

export function eigeneSchuesse(s: GameState): Schuss[] {
  const rec = s.log[s.log.length - 1];
  if (!rec) return [];
  return s.messages
    .filter((m) => m.turn === rec.turn && m.event?.waffe && (m.event.art === "eigener_schuss" || m.event.art === "mine_gelegt") && m.event.hex)
    .map((m) => ({ art: m.event?.waffe as WaffenArt, from: rec.from, to: m.event?.hex as Hex, ok: !!m.event?.ok }));
}
