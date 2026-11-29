// Mehrspieler „Jäger gegen Gejagten“: Aufstellung des Jägers (VORLAGE-MEHRSPIELER 3.1) – prüfen, in Einheiten des
// Kerns umsetzen und den Lagebrief des Gejagten aus der echten Aufstellung erzeugen (Fehler je Stufe wie im Solo).
import type { Hex } from "./hex.ts";
import { dist, key, neighbors, same } from "./hex.ts";
import type { Rules } from "./rules.ts";
import { makeRng, pick } from "./rng.ts";
import { allHexes, exitDistances, inBounds, isWater, terrain } from "./map.ts";
import { makeSides } from "./threats.ts";
import { briefing } from "./brief.ts";
import { missionText } from "./mission.ts";
import { splitUnit, startAmmo } from "./units.ts";
import type { GameMap, GameState, Threat } from "./types.ts";
import { PARTIE, katalog, katalogDer, type JagdMittel, type PartieArt, type Platz } from "./partie-regeln.ts";

export interface AufstellungsEintrag {
  art: JagdMittel;
  pos: Hex;
  felder?: Hex[]; // Minenfeld (1–3) und Horchkette (4 in Linie)
}

export type Aufstellung = AufstellungsEintrag[];

export interface AufstellungsFehler {
  index: number | null; // betroffener Eintrag (null = ganze Aufstellung)
  text: string;
}

/** Felder, auf denen ein Mittel stehen darf (ohne Zählregeln und Abstände zu anderen Mitteln). */
export function platzOk(m: GameMap, platz: Platz, h: Hex): boolean {
  if (!inBounds(m, h)) return false;
  const t = terrain(m, h);
  switch (platz) {
    case "kueste":
      return t === "land" && neighbors(h).some((n) => inBounds(m, n) && isWater(m, n));
    case "land":
      return t === "land";
    case "wasser":
      return isWater(m, h);
    case "rand":
      return h.c === 0 || h.c === m.cols - 1 || h.r === 0;
    case "tief":
      return t === "tief";
    case "flach":
      return t === "flach";
    case "meeresboden":
      return t === "tief" || t === "eng";
  }
}

/** Mögliche Felder eines Mittels (für die Aufstellung auf der Karte): Platzregel und Mindestabstand zum Start. */
export function platzFelder(m: GameMap, art: JagdMittel): Hex[] {
  const k = katalog(art);
  return allHexes(m).filter((h) => platzOk(m, k.platz, h) && dist(h, m.start) >= PARTIE.abstandStart);
}

export function aufstellungsPunkte(a: Aufstellung): number {
  return a.reduce((sum, e) => sum + (katalog(e.art)?.punkte ?? 0), 0);
}

/** Die Felder eines Eintrags (Minenfeld/Horchkette: alle, sonst das eine). */
export function eintragFelder(e: AufstellungsEintrag): Hex[] {
  return e.felder?.length ? e.felder : [e.pos];
}

function straightLine(fs: Hex[]): boolean {
  if (fs.length < 2) return true;
  const dir = neighbors(fs[0] as Hex).findIndex((n) => same(n, fs[1] as Hex));
  if (dir < 0) return false;
  for (let i = 1; i < fs.length - 1; i++) if (!same(neighbors(fs[i] as Hex)[dir] as Hex, fs[i + 1] as Hex)) return false;
  return true;
}

function connected(fs: Hex[]): boolean {
  if (!fs.length) return false;
  const seen = new Set([key(fs[0] as Hex)]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const h of fs)
      if (!seen.has(key(h)) && neighbors(h).some((n) => seen.has(key(n)))) {
        seen.add(key(h));
        grew = true;
      }
  }
  return seen.size === new Set(fs.map(key)).size;
}

/** Aufstellung prüfen (3.1): Punkte, höchstens 2 gleiche, Plätze, Mindestabstand 3 zum Start, Minen sperren nie alle
 *  Wege. Leere Liste = gültig. */
export function checkAufstellung(m: GameMap, stufe: keyof typeof PARTIE.punkte, a: Aufstellung, art: PartieArt = "jagd"): AufstellungsFehler[] {
  const KAT = katalogDer(art);
  const out: AufstellungsFehler[] = [];
  if (!a.length) out.push({ index: null, text: "Stell mindestens ein Mittel auf." });
  if (a.length > PARTIE.hoechstMittel) out.push({ index: null, text: `Höchstens ${PARTIE.hoechstMittel} Mittel.` });
  const budget = PARTIE.punkte[stufe];
  const used = aufstellungsPunkte(a);
  if (used > budget) out.push({ index: null, text: `${used} Punkte verplant – erlaubt sind ${budget}.` });
  for (const k of KAT) {
    const n = a.filter((e) => e.art === k.art).length;
    if (n > PARTIE.hoechstGleiche) out.push({ index: null, text: `${k.name}: höchstens ${PARTIE.hoechstGleiche}.` });
  }
  const taken = new Map<string, number>();
  a.forEach((e, i) => {
    const k = KAT.find((x) => x.art === e.art);
    if (!k) {
      out.push({ index: i, text: "Dieses Mittel gibt es in dieser Partie nicht." });
      return;
    }
    const fs = eintragFelder(e);
    if (k.felder) {
      if (fs.length < k.felder.min || fs.length > k.felder.max)
        out.push({ index: i, text: k.felder.min === k.felder.max ? `${k.name}: genau ${k.felder.min} Felder.` : `${k.name}: ${k.felder.min} bis ${k.felder.max} Felder.` });
      if (new Set(fs.map(key)).size !== fs.length) out.push({ index: i, text: `${k.name}: jedes Feld nur einmal.` });
      if (e.art === "minenfeld" && !connected(fs)) out.push({ index: i, text: "Minenfeld: Felder müssen zusammenhängen." });
      if (e.art === "horchkette" && !straightLine(fs)) out.push({ index: i, text: "Horchkette: 4 Felder in gerader Linie." });
      if (!fs.some((h) => same(h, e.pos))) out.push({ index: i, text: `${k.name}: Lage gehört zu den Feldern.` });
    }
    if (fs.some((h) => !platzOk(m, k.platz, h))) out.push({ index: i, text: `${k.name}: nur ${k.platzText}.` });
    if (fs.some((h) => dist(h, m.start) < PARTIE.abstandStart)) out.push({ index: i, text: `${k.name}: mindestens ${PARTIE.abstandStart} Hex vom Startfeld des Gejagten.` });
    if (e.art !== "aufklaerer")
      for (const h of fs) {
        const other = taken.get(key(h));
        if (other !== undefined) out.push({ index: i, text: `Feld ${h.c},${h.r} ist schon belegt.` });
        taken.set(key(h), i);
      }
  });
  const mines = new Set(a.filter((e) => e.art === "minenfeld").flatMap((e) => eintragFelder(e).map(key)));
  if (mines.size) {
    const blocked = { ...m, cells: m.cells.map((c, i) => (mines.has(`${i % m.cols},${Math.floor(i / m.cols)}`) ? "land" : c)) } as GameMap;
    if (exitDistances(blocked).get(key(m.start)) === undefined) out.push({ index: null, text: "Die Minen sperren alle Wege zum Ziel – lass eine Lücke." });
  }
  return out;
}

/** Einheiten des Kerns aus der Aufstellung (gleiche Seiten wie im Solo: Küste, je U-Boot eine eigene, Minen). */
export function aufstellungsEinheiten(a: Aufstellung, R: Rules, sub = false): Threat[] {
  let ub = 0;
  return a.map((e, i) => {
    const { type, variant } = splitUnit(e.art);
    const side = e.art === "uboot" ? `uboot-${++ub}` : e.art === "minenfeld" ? "minen" : "kueste";
    const fs = e.felder?.length ? e.felder.map((h) => ({ c: h.c, r: h.r })) : undefined;
    return {
      id: `${e.art}-${i + 1}`,
      type,
      ...(variant ? { variant } : {}),
      side,
      pos: { c: e.pos.c, r: e.pos.r },
      alive: true,
      ammo: startAmmo(e.art, sub, R),
      active: type !== "aufklaerer",
      dir: e.pos.c === 0 ? 1 : -1,
      row: e.pos.r,
      ...(fs ? { hexes: fs } : {}),
    } satisfies Threat;
  });
}

/** Aufstellung in die Lage einsetzen: Einheiten, Seiten, Lagebrief (mit Fehlern je Stufe) und Marken. Reine Funktion. */
export function setzeAufstellung(base: GameState, a: Aufstellung, R: Rules): GameState {
  const s = structuredClone(base);
  const rng = { state: s.rng };
  s.threats = aufstellungsEinheiten(a, R, s.ship.cls === "uboot");
  s.sides = makeSides(s.threats);
  const place = { cls: s.ship.cls, difficulty: s.difficulty, theater: s.theater ?? "sund", mission: s.mission ?? "durchbruch", turns: s.turns ?? R.turns };
  const brief = briefing(rng, s.map, s.threats, s.difficulty, R, { place, missionLine: missionText(s, R), extra: ["Die Küste führt ein Gegner aus Fleisch und Blut: Er kennt die Karte und stellt seine Mittel selbst auf."] });
  s.brief = brief.text;
  s.briefErrors = brief.errors;
  s.marks = [...s.marks.filter((m) => m.source === "ziel"), ...brief.marks];
  s.rng = rng.state;
  return s;
}

const AUTO_FOLGE: JagdMittel[] = ["kuestenradar", "batterie", "schnellboot", "peilstation", "kuestenradar", "fischer", "uboot", "aufklaerer", "schnellboot", "peilstation", "fischer"];
const AUTO_UJAGD: JagdMittel[] = ["ujagdfregatte", "ujagdheli", "aufklaerer", "kuestenradar", "ujagdfregatte", "aufklaerer", "kuestenradar"];

/** Aufstellung nach Dienstvorschrift (Frist der Aufstellung verstrichen): deterministisch aus dem Seed, Mittel nahe dem
 *  Fahrwasser in der Kartenmitte, bis die Punkte verbraucht sind. */
export function autoAufstellung(m: GameMap, stufe: keyof typeof PARTIE.punkte, seed: string, art: PartieArt = "jagd"): Aufstellung {
  const rng = makeRng(`${seed}#aufstellung`);
  const out: Aufstellung = [];
  const mid = { c: Math.floor(m.cols / 2), r: Math.floor(m.rows / 2) };
  for (const mittel of art === "ujagd" ? AUTO_UJAGD : AUTO_FOLGE) {
    if (aufstellungsPunkte(out) + katalog(mittel).punkte > PARTIE.punkte[stufe]) continue;
    const cands = platzFelder(m, mittel).sort((a, b) => dist(a, mid) - dist(b, mid) || a.r - b.r || a.c - b.c);
    const top = cands.slice(0, 6);
    for (let i = 0; i < 6 && top.length; i++) {
      const h = pick(rng, top);
      top.splice(top.indexOf(h), 1);
      const next = [...out, { art: mittel, pos: h }];
      if (!checkAufstellung(m, stufe, next, art).length) {
        out.push({ art: mittel, pos: h });
        break;
      }
    }
  }
  return out;
}
