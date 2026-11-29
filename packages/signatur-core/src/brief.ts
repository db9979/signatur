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
import type { BriefError, Difficulty, GameMap, Mark, ShipClass, Threat, ThreatType, ThreatVariant } from "./types.ts";
import { markLabel, splitUnit, VARIANT_NAMES } from "./units.ts";
import { placeUnits, type PlaceCtx } from "./placement.ts";

/** Stufe 3: Zusatz für den Lagebrief (Schiff, Mission, Auftragstext). */
export interface BriefCtx {
  place: PlaceCtx;
  missionLine: string;
  extra: string[]; // z. B. Sprungschicht, Satellitenüberflüge
}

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
  variant?: ThreatVariant;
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
  ctx?: BriefCtx,
): { marks: Mark[]; text: string[]; errors: BriefError[] } {
  const items: Item[] = threats
    .filter((t) => !t.homeId && t.variant !== "satellit")
    .map((t) => ({
      type: t.type,
      ...(t.variant ? { variant: t.variant } : {}),
      pos: t.type === "aufklaerer" || t.variant === "funkpeil" ? null : fuzz(rng, m, t.pos, fuzzRadius(t.type, R), WATER_TYPES.includes(t.type) ? true : null),
      threatId: t.id,
    }));
  const errors: BriefError[] = [];
  for (let i = 0; i < R.brief.errors[diff]; i++) {
    const real = items.filter((x) => x.threatId);
    if (real.length > 1 && chance(rng, 0.5)) {
      // 0.6.0 (Spieltest): Minen verschweigt der Lagebrief nie – trifft die Wahl ein Minenfeld, fehlt die nächste
      // andere Einheit (kein zusätzlicher Wurf, damit alle anderen Lagen gleich bleiben)
      let gone = pick(rng, real);
      if (gone.type === "minenfeld") gone = real.find((x) => x.type !== "minenfeld") ?? gone;
      items.splice(items.indexOf(gone), 1);
      errors.push({ kind: "fehlt", type: gone.type, threatId: gone.threatId, pos: null });
    } else if (ctx) {
      const pool = ctx.place.cls === "uboot" ? (["kuestenradar", "aufklaerer", "ujagdfregatte", "minenfeld", "horchkette"] as const) : (["kuestenradar", "schnellboot", "fischer", "minenfeld", "aufklaerer"] as const);
      const k0 = pick(rng, pool);
      const k = k0 === "minenfeld" ? (ctx.place.cls === "uboot" ? "aufklaerer" : "fischer") : k0; // 0.6.0: keine erfundenen Minen
      const fake = placeUnits(rng, m, [k], ctx.place, R)[0];
      const { type, variant } = splitUnit(k);
      const pos = !fake || type === "aufklaerer" ? null : fuzz(rng, m, fake.pos, fuzzRadius(type, R), WATER_TYPES.includes(type) ? true : null);
      items.push({ type, ...(variant ? { variant } : {}), pos, threatId: null });
      errors.push({ kind: "zuviel", type, threatId: null, pos });
    } else {
      const t0 = pick(rng, phantomPool(diff));
      const type: ThreatType = t0 === "minenfeld" ? "fischer" : t0; // 0.6.0: keine erfundenen Minen
      const fake = placeThreats(rng, m, [type], R)[0] as Threat;
      const pos = type === "aufklaerer" ? null : fuzz(rng, m, fake.pos, fuzzRadius(type, R), WATER_TYPES.includes(type) ? true : null);
      items.push({ type, pos, threatId: null });
      errors.push({ kind: "zuviel", type, threatId: null, pos });
    }
  }
  const marks: Mark[] = [];
  for (const [i, it] of items.entries()) {
    if (!it.pos || marks.some((x) => same(x.pos, it.pos as Hex))) continue;
    marks.push({
      id: `brief-${i}`,
      kind: it.type,
      label: it.variant ? markLabel({ kind: it.type, variant: it.variant }) : MARK_LABELS[it.type],
      pos: it.pos,
      source: "lagebrief",
      turn: 0,
      ...(it.variant ? { variant: it.variant } : {}),
    });
  }
  if (!ctx) return { marks, text: briefText(items.map((x) => x.type), R), errors };
  const text = briefText(items.filter((x) => !x.variant).map((x) => x.type), R, ctx.place.cls).slice(0, -1);
  const variants = [...new Set(items.filter((x) => x.variant).map((x) => x.variant as ThreatVariant))];
  for (const v of variants) text.push(VARIANT_TEXT[v]);
  return { marks, text: [...text, ...ctx.extra, ctx.missionLine], errors };
}

const VARIANT_TEXT: Record<ThreatVariant, string> = {
  ujagdheli: `${VARIANT_NAMES.ujagdheli}: Tauchsonar 3 Hex, springt bis 4 Hex je Zug, Leichttorpedo.`,
  ujagdfregatte: `${VARIANT_NAMES.ujagdfregatte}: Passivsonar 4 Hex, kann aktiv senden (verrät sich), Torpedos und Wasserbomben 3 Hex.`,
  horchkette: `${VARIANT_NAMES.horchkette} am Meeresboden: hört Akustik 2 Hex um jedes ihrer Felder.`,
  geleitzug: `${VARIANT_NAMES.geleitzug} gemeldet: quert das Gebiet, laut (Akustik 5).`,
  satellit: `${VARIANT_NAMES.satellit}: Überflüge siehe unten.`,
  zerstoerer: `Gegnerischer Verband: ${VARIANT_NAMES.zerstoerer} mit Bordhubschrauber, Flugkörper 6 Hex.`,
  funkpeil: `${VARIANT_NAMES.funkpeil}: hört freie Abstrahlung auf große Entfernung.`,
  handel: `Handelsschiffe: sehen 3 Hex und melden – oft falsch.`,
};

function briefText(types: ThreatType[], R: Rules, cls?: ShipClass): string[] {
  const count = (t: ThreatType) => types.filter((x) => x === t).length;
  const text: string[] = [];
  const n = (k: number, one: string, many: string) => (k > 1 ? `${k} ${many}` : one);
  if (count("kuestenradar")) text.push(`${n(count("kuestenradar"), "Ein Küstenradar", "Küstenradare")} vermutet; Land dazwischen schirmt ab.`);
  if (count("peilstation")) text.push("Eine Peilstation hört Abstrahlung; sie peilt nur, ohne Ort.");
  if (count("batterie"))
    text.push(`${n(count("batterie"), "Eine Flugkörperbatterie", "Flugkörperbatterien")} an Land, Reichweite ${R.battery.range} Hex – schießt nur auf Meldung.`);
  else if (cls !== "uboot") text.push("Keine Flugkörperbatterie gemeldet.");
  if (count("uboot")) text.push(`${n(count("uboot"), "Ein U-Boot", "U-Boote")} im Tiefwasser vermutet; Flachwasser meidet es.`);
  if (count("schnellboot"))
    text.push(`Schnellboot auf Streife: sieht und ortet ${R.sensors.schnellboot.range} Hex, Flugkörper ${R.fastBoat.range} Hex.${cls === "uboot" ? "" : " Das Bordgeschütz kann es ausschalten."}`);
  if (count("fischer")) text.push(`Küstenfischer im Flachwasser: sehen ${R.sensors.fischer.range} Hex und melden alles – nicht immer richtig.`);
  if (count("minenfeld")) text.push("Minen im Flachwasser vermutet; Entmagnetisierung und Schleichfahrt helfen.");
  if (count("aufklaerer")) text.push(`Seefernaufklärer ab Zug ${R.aircraft.fromTurn} erwartet.`);
  text.push(`Auftrag: Durchbruch nach Norden in ${R.turns} Zügen.`);
  return text;
}
