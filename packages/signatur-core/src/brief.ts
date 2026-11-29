// Lagebrief (Vorlage 8): vermutete Bedrohungen als Marken (Orte nur ungefähr) und Text. Je nach Schwierigkeit
// sind Angaben absichtlich falsch: Leicht alles richtig, Normal eine, Schwer zwei – eine echte Bedrohung fehlt
// oder eine erfundene steht zu viel darin. Welche, zeigt erst die Nachbesprechung.
import type { Hex } from "./hex.ts";
import { dist, same } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance, pick } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { allHexes, isWater } from "./map.ts";
import { MARK_LABELS, placeThreats } from "./threats.ts";
import type { BriefError, Difficulty, GameMap, Mark, Threat, ThreatType } from "./types.ts";

function fuzz(rng: Rng, m: GameMap, h: Hex, radius: number, wantWater: boolean | null): Hex {
  const cands = allHexes(m).filter((x) => dist(x, h) <= radius && (wantWater === null || isWater(m, x) === wantWater));
  return cands.length ? pick(rng, cands) : h;
}

function fuzzRadius(type: ThreatType, R: Rules): number {
  if (type === "batterie") return R.brief.batteryFuzz;
  if (type === "uboot") return R.brief.ubootFuzz;
  if (type === "schnellboot" || type === "fischer") return R.brief.mobileFuzz;
  return R.brief.fixedFuzz;
}

const WATER_TYPES: ThreatType[] = ["uboot", "schnellboot", "fischer", "minenfeld"];

interface Item {
  type: ThreatType;
  pos: Hex | null; // null: nur im Text (Aufklärer)
  threatId: string | null;
}

/** Erfundene Bedrohungen, die der Lagebrief „zu viel“ nennen darf. */
function phantomPool(diff: Difficulty): ThreatType[] {
  const pool: ThreatType[] = ["kuestenradar", "uboot", "schnellboot", "fischer", "minenfeld", "aufklaerer"];
  return diff === "leicht" ? pool : [...pool, "batterie"];
}

export function briefing(
  rng: Rng,
  m: GameMap,
  threats: Threat[],
  diff: Difficulty,
  R: Rules,
): { marks: Mark[]; text: string[]; errors: BriefError[] } {
  const items: Item[] = threats.map((t) => ({
    type: t.type,
    pos: t.type === "aufklaerer" ? null : fuzz(rng, m, t.pos, fuzzRadius(t.type, R), WATER_TYPES.includes(t.type) ? true : null),
    threatId: t.id,
  }));
  const errors: BriefError[] = [];
  for (let i = 0; i < R.brief.errors[diff]; i++) {
    const real = items.filter((x) => x.threatId);
    if (real.length > 1 && chance(rng, 0.5)) {
      const gone = pick(rng, real);
      items.splice(items.indexOf(gone), 1);
      errors.push({ kind: "fehlt", type: gone.type, threatId: gone.threatId, pos: null });
    } else {
      const type = pick(rng, phantomPool(diff));
      const fake = placeThreats(rng, m, [type], R)[0] as Threat;
      const pos = type === "aufklaerer" ? null : fuzz(rng, m, fake.pos, fuzzRadius(type, R), WATER_TYPES.includes(type) ? true : null);
      items.push({ type, pos, threatId: null });
      errors.push({ kind: "zuviel", type, threatId: null, pos });
    }
  }
  const marks: Mark[] = [];
  for (const [i, it] of items.entries()) {
    if (!it.pos || marks.some((x) => same(x.pos, it.pos as Hex))) continue;
    marks.push({ id: `brief-${i}`, kind: it.type, label: MARK_LABELS[it.type], pos: it.pos, source: "lagebrief", turn: 0 });
  }
  return { marks, text: briefText(items.map((x) => x.type), R), errors };
}

function briefText(types: ThreatType[], R: Rules): string[] {
  const count = (t: ThreatType) => types.filter((x) => x === t).length;
  const text: string[] = [];
  const n = (k: number, one: string, many: string) => (k > 1 ? `${k} ${many}` : one);
  if (count("kuestenradar")) text.push(`${n(count("kuestenradar"), "Ein Küstenradar", "Küstenradare")} vermutet; Land dazwischen schirmt ab.`);
  if (count("peilstation")) text.push("Eine Peilstation hört Abstrahlung; sie peilt nur, ohne Ort.");
  if (count("batterie"))
    text.push(`${n(count("batterie"), "Eine Flugkörperbatterie", "Flugkörperbatterien")} an Land, Reichweite ${R.battery.range} Hex – schießt nur auf Meldung.`);
  else text.push("Keine Flugkörperbatterie gemeldet.");
  if (count("uboot")) text.push(`${n(count("uboot"), "Ein U-Boot", "U-Boote")} im Tiefwasser vermutet; Flachwasser meidet es.`);
  if (count("schnellboot"))
    text.push(`Schnellboot auf Streife: sieht und ortet ${R.sensors.schnellboot.range} Hex, Flugkörper ${R.fastBoat.range} Hex. Das Bordgeschütz kann es ausschalten.`);
  if (count("fischer")) text.push(`Küstenfischer im Flachwasser: sehen ${R.sensors.fischer.range} Hex und melden alles – nicht immer richtig.`);
  if (count("minenfeld")) text.push("Minen im Flachwasser vermutet; Entmagnetisierung und Schleichfahrt helfen.");
  if (count("aufklaerer")) text.push(`Seefernaufklärer ab Zug ${R.aircraft.fromTurn} erwartet.`);
  text.push(`Auftrag: Durchbruch nach Norden in ${R.turns} Zügen.`);
  return text;
}
