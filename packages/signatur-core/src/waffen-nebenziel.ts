// Nebenziel „Engpass sperren“ (REGELN 21): Nimmt das U-Boot Minen an Bord (mit Ereignissen, noch ohne Nebenziel),
// kommt eine Ergänzung zum Einsatzbefehl: eine Engstelle bzw. ein flaches Feld nahe dem erwarteten Weg ist markiert,
// erfüllt, wenn dort (≤ 1 Hex) eine eigene Mine liegt. Eigener Unterseed – Karte, Gegner und Würfel bleiben gleich.
import type { Hex } from "./hex.ts";
import { dist, key } from "./hex.ts";
import { makeRng, pick } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { allHexes, bfs, terrain } from "./map.ts";
import { objectiveHexes } from "./mission.ts";
import type { Ereignis, GameState } from "./types.ts";

/** Felder für die Sperre: Engstelle oder Flachwasser auf (fast) kürzestem Weg, nicht am Start. */
export function sperrFelder(s: GameState): Hex[] {
  const m = s.map;
  const from = bfs(m, m.start);
  const goals = objectiveHexes(s);
  const toGoal = new Map<string, number>();
  for (const g of goals)
    for (const [k, v] of bfs(m, g)) toGoal.set(k, Math.min(toGoal.get(k) ?? 99, v.d));
  const shortest = Math.min(...goals.map((g) => from.get(key(g))?.d ?? 99));
  const ok = allHexes(m).filter((h) => {
    const t = terrain(m, h);
    if (t !== "eng" && t !== "flach") return false;
    if (dist(h, m.start) < 4 || goals.some((g) => dist(g, h) < 2)) return false;
    const a = from.get(key(h))?.d;
    const b = toGoal.get(key(h));
    return a !== undefined && b !== undefined && a + b <= shortest + 2;
  });
  const eng = ok.filter((h) => terrain(m, h) === "eng");
  return eng.length ? eng : ok;
}

/** Ergänzung zum Einsatzbefehl für das U-Boot mit Minen (in applyEquipment aufgerufen). */
export function minenNebenziel(s: GameState, R: Rules): void {
  if (s.ship.cls !== "uboot" || !s.ereignisse) return;
  if (!s.ship.equipment.includes("ubMinen")) {
    // Ausrüstung neu gewählt ohne Minen: Ergänzung zurücknehmen
    const gone = new Set(s.ereignisse.filter((e) => e.nebenziel === "sperren").map((e) => e.id));
    if (!gone.size) return;
    s.ereignisse = s.ereignisse.filter((e) => !gone.has(e.id));
    s.messages = s.messages.filter((m) => !(m.event?.ereignisId && gone.has(m.event.ereignisId)));
    return;
  }
  if (s.ereignisse.some((e) => e.art === "nebenziel")) return;
  const cands = sperrFelder(s);
  if (!cands.length) return;
  const rng = makeRng(`${s.seed}|sperren|${s.mission ?? "durchbruch"}|${s.theater ?? "sund"}|${s.difficulty}`);
  const ziel = pick(rng, cands);
  const bonus = R.waffen.minen.nebenzielBonus;
  const e: Ereignis = {
    id: `ereignis-${s.ereignisse.length + 1}`,
    art: "nebenziel",
    zug: 0,
    wirksam: 1,
    bekannt: true,
    stand: "laeuft",
    titel: "Engpass sperren: an der markierten Stelle (≤ 1 Hex) eine Mine legen",
    nebenziel: "sperren",
    ziel,
    bonus,
  };
  s.ereignisse.push(e);
  s.messages.push({
    turn: 0,
    level: "info",
    text: `ERGÄNZUNG ZUM BEFEHL: Minen an Bord – sperre den markierten Engpass (Nebenziel, freiwillig, +${bonus} Punkte). Eine Mine dort (≤ 1 Hex) genügt.`,
    event: { art: "nebenziel", zug: 0, ereignis: "nebenziel", ereignisId: e.id, hex: ziel, waffe: "mine" },
  });
}
