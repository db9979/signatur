// Sperrhinweise der Laufbahn für die Startseite: ab welchem Dienstgrad ein Schiff, Schauplatz, eine Mission,
// Schwierigkeit oder Spielart offen ist („ab Kapitänleutnant“). Ohne React, damit es auch im Test läuft.
import type { Career, CareerMode, Difficulty, MissionKey, Rules, ShipClass, TheaterKey } from "../../core.ts";
import { RULES, unlockedAt } from "../../core.ts";

export type LockWhat =
  | { ship: ShipClass }
  | { theater: TheaterKey; ship?: ShipClass } // mit ship „uboot“: ab wann das U-Boot dort fährt
  | { mission: MissionKey }
  | { difficulty: Difficulty }
  | { mode: CareerMode };

function openAt(i: number, what: LockWhat, R: Rules): boolean {
  const u = unlockedAt(i, R);
  if ("mode" in what) return what.mode === "tagesfahrt" || u.modes.includes(what.mode);
  if ("theater" in what) return u.theaters.includes(what.theater) && (what.ship !== "uboot" || (u.ships.includes("uboot") && u.ubootTheaters.includes(what.theater)));
  if ("ship" in what) return u.ships.includes(what.ship);
  if ("mission" in what) return u.missions.includes(what.mission);
  return u.difficulties.includes(what.difficulty);
}

/** Niedrigster Dienstgrad (Index), ab dem der Inhalt offen ist; null, wenn nie. */
export function unlockRank(what: LockWhat, R: Rules = RULES): number | null {
  for (let i = 0; i < R.laufbahn.ranks.length; i++) if (openAt(i, what, R)) return i;
  return null;
}

/** „ab Kapitänleutnant“, wenn der Inhalt für diese Laufbahn noch gesperrt ist; sonst null. Mit „Alles freischalten“ nie. */
export function lockHint(career: Pick<Career, "rank">, what: LockWhat, opts: { allesFreischalten?: boolean } = {}, R: Rules = RULES): string | null {
  if (opts.allesFreischalten) return null;
  const i = unlockRank(what, R);
  if (i === null) return "gesperrt";
  if (i <= career.rank.index) return null;
  return `ab ${R.laufbahn.ranks[i]?.name ?? "höherem Dienstgrad"}`;
}
