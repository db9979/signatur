// Texte der Laufbahn: was ein Dienstgrad neu freischaltet, Name einer vorgeschlagenen Fahrt.
import type { CareerMode, Difficulty, Rules } from "../../core.ts";
import { RULES, missionName, unlockedAt } from "../../core.ts";
import type { RideSuggestion } from "../../core.ts";

const DIFF: Record<Difficulty, string> = { leicht: "Leicht", normal: "Normal", schwer: "Schwer" };
const MODE: Record<CareerMode, string> = { normal: "", schnell: "Schnellfahrt", feldzug: "Feldzug", tagesfahrt: "Tagesfahrt" };

/** Was dieser Dienstgrad gegenüber dem vorigen neu freischaltet (lesbare Liste). */
export function newAt(i: number, R: Rules = RULES): string[] {
  const now = unlockedAt(i, R);
  const prev = i > 0 ? unlockedAt(i - 1, R) : null;
  const fresh = <T>(a: T[], b: T[] | undefined) => a.filter((x) => !(b ?? []).includes(x));
  const out: string[] = [];
  for (const k of fresh(now.ships, prev?.ships)) out.push(k === "uboot" ? `${R.classes[k].name} (zunächst ${now.ubootTheaters.map((t) => R.theaters[t].name).join(" und ")})` : R.classes[k].name);
  for (const k of fresh(now.theaters, prev?.theaters)) out.push(R.theaters[k].name);
  for (const k of fresh(now.missions, prev?.missions)) out.push(missionName(k, R));
  for (const k of fresh(now.difficulties, prev?.difficulties)) out.push(DIFF[k]);
  for (const k of fresh(now.modes, prev?.modes)) if (MODE[k]) out.push(MODE[k]);
  if (prev?.ships.includes("uboot") && fresh(now.ubootTheaters, prev.ubootTheaters).length && now.ubootTheaters.length === Object.keys(R.theaters).length) out.push("U-Boot überall");
  if (now.badge && !prev?.badge) out.push("Auszeichnung und eigenes Abzeichen");
  return out;
}

/** „Durchbruch · Sund · Korvette · Leicht“ bzw. „Tagesfahrt“. */
export function rideLabel(s: RideSuggestion, R: Rules = RULES): string {
  if (s.mode === "tagesfahrt") return "Tagesfahrt";
  const parts = [missionName(s.mission, R), R.theaters[s.theater].name, R.classes[s.shipClass].name, DIFF[s.difficulty]];
  if (s.mode && MODE[s.mode]) parts.unshift(MODE[s.mode]);
  return parts.join(" · ");
}
