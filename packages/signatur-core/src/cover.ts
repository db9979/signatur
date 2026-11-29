// Offene See (Abschnitt 15.8): Deckung statt Land. Regenschauer ziehen über die Karte, Frachter fahren auf dem
// Schifffahrtsweg, Schallbereiche tragen gut oder schlecht. Alles ist dem Spieler bekannt (Wetterkarte); die Bewegung
// folgt festen Regeln (kein Zufall nach dem Start), damit der Spieler planen kann.
import type { Rng } from "./rng.ts";
import { chance, int } from "./rng.ts";
import type { Rules } from "./rules.ts";
import type { Cover, GameMap } from "./types.ts";

export function makeCover(rng: Rng, m: GameMap, R: Rules): Cover {
  const O = R.open;
  const laneRow = int(rng, Math.round(m.rows * 0.35), Math.round(m.rows * 0.6));
  const lane = [laneRow, laneRow + 1];
  const fronts = Array.from({ length: O.fronts }, () => ({
    center: { c: int(rng, 0, m.cols - 1), r: int(rng, 1, m.rows - 3) },
    radius: O.frontRadius,
    dc: chance(rng, 0.5) ? 1 : -1,
    dr: chance(rng, 0.4) ? 1 : 0,
  }));
  const freighters = Array.from({ length: O.freighters }, (_, i) => ({
    id: `frachter-${i + 1}`,
    pos: { c: int(rng, 0, m.cols - 1), r: lane[i % 2] as number },
    dc: i % 2 === 0 ? 1 : -1,
  }));
  const sound = Array.from({ length: O.soundZones }, (_, i) => ({
    center: { c: int(rng, 1, m.cols - 2), r: int(rng, 2, m.rows - 3) },
    radius: 2,
    mod: i % 2 === 0 ? -1 : 1,
  }));
  return { fronts, freighters, lane, sound };
}

const wrap = (v: number, n: number) => ((v % n) + n) % n;

/** Ein Zug weiter: Schauer ziehen (am Rand kommen sie auf der anderen Seite wieder), Frachter fahren 1 Hex. */
export function moveCover(c: Cover, m: GameMap): Cover {
  return {
    ...c,
    fronts: c.fronts.map((f) => ({ ...f, center: { c: wrap(f.center.c + f.dc, m.cols), r: f.dr ? wrap(f.center.r + f.dr, m.rows) : f.center.r } })),
    freighters: c.freighters.map((f) => ({ ...f, pos: { c: wrap(f.pos.c + f.dc, m.cols), r: f.pos.r } })),
  };
}
