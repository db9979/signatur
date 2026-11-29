// Bildkarten der Einheiten: allgemeines Regelwissen je Einheit (Sensoren, Reichweite, Waffe, Gegenmittel). Keine
// Lagegeheimnisse – nichts über Ort, Zahl oder Zustand in der laufenden Fahrt. Zahlen kommen aus den Regeln.
import type { ThreatType, ThreatVariant, UnitKey } from "../core.ts";
import { RULES, SIG_NAMES, THREAT_NAMES, VARIANT_NAMES } from "../core.ts";

export interface SensorLine {
  label: string;
  sig: string;
  range: number;
  los: boolean;
}

export interface UnitInfo {
  key: UnitKey;
  name: string;
  art: string; // kurze Einordnung
  ship: SensorLine[]; // gegen Überwasserschiffe
  sub: SensorLine[]; // gegen das U-Boot
  weapon: string;
  help: string[]; // „Was hilft?“
}

type Ch = { sig: keyof typeof SIG_NAMES; range: number; los: boolean; label: string };

function lines(list: readonly Ch[] | undefined): SensorLine[] {
  return (list ?? []).map((c) => ({ label: c.label, sig: SIG_NAMES[c.sig], range: c.range, los: c.los }));
}

function shipSensors(k: UnitKey): SensorLine[] {
  const v = (RULES.surfaceSensors as Record<string, readonly Ch[]>)[k];
  if (v) return lines(v);
  const s = (RULES.sensors as Record<string, { sigs: readonly string[]; range: number; los: boolean }>)[k];
  if (!s) return [];
  return s.sigs.map((sig) => ({ label: SIG_NAMES[sig as Ch["sig"]], sig: SIG_NAMES[sig as Ch["sig"]], range: s.range, los: s.los }));
}

const U = RULES.units;
const W = RULES.waffen;
// 0.7 Waffen (REGELN 21): was die eigenen Waffen gegen die Einheit ausrichten – und was sie kosten
const FLA = `Luftabwehr (Fla-FK, Abstrahlung Frei, ${W.fla.range} Hex, ${W.fla.kp} KP): abschießen bricht seine Meldung – verrät dich aber (Kette Küste +${W.fla.kette}); Ersatz nach ${W.fla.ersatz} Zügen. Hört eine Funkpeilstelle dein Feuerleitradar (auf offener See immer), bleibt die Meldung bestehen, die Kette steigt um ${W.fla.funk.kette} und Ersatz kommt nach ${W.fla.funk.ersatz} Zügen.`;
const SSM = `Seezielflugkörper (Ausrüstung, ${W.seeziel.range} Hex, ${W.seeziel.kp} KP) – sehr laut: Abstrahlung, IR und Sicht +2, Kette Küste +${W.seeziel.kette}.`;

const ART: Record<UnitKey, string> = {
  kuestenradar: "Landstation – Radar mit Peilempfänger",
  peilstation: "Landstation – hört Sender, sendet selbst nicht",
  aufklaerer: "Seefernaufklärer – fliegt über Land und See",
  batterie: "Landstation – Flugkörperwerfer",
  uboot: "Unterwasser – hört, bleibt selbst still",
  schnellboot: "Überwasser – schnell, kurze Flugkörper",
  fischer: "Überwasser – ziviler Melder",
  minenfeld: "Sperre im Flachwasser – verdeckt",
  ujagdheli: "Hubschrauber – sucht U-Boote",
  ujagdfregatte: "Überwasser – U-Jagd mit Sonar",
  horchkette: "Unterwasser – Kette aus Horchbojen",
  satellit: "Umlaufbahn – Überflug nach festem Plan",
  zerstoerer: "Überwasser – Kriegsschiff mit weitem Radar",
  funkpeil: "Landstation – peilt Funk auf große Entfernung",
  handel: "Überwasser – ziviler, unzuverlässiger Melder",
  geleitzug: "Überwasser – Handelsschiffe in Formation",
};

const WEAPON: Record<UnitKey, string> = {
  kuestenradar: "Keine – meldet an die Küste (Kette: Erfassen, Verfolgen, Melden).",
  peilstation: `Keine – liefert Peilungen, ab Abstrahlung ${RULES.sensors.peilstation.fixFrom} auch einen Ort.`,
  aufklaerer: `Gegen Schiffe keine. Gegen ein U-Boot Leichttorpedo, ${U.ujagdheli.weaponRange} Hex.`,
  batterie: `Flugkörper, ${RULES.battery.range} Hex, Salve zu ${RULES.battery.salvo}. Nur gegen Ziele an der Oberfläche.`,
  uboot: `Torpedo, ${RULES.uboot.torpedoRange} Hex.`,
  schnellboot: `Flugkörper, ${RULES.fastBoat.range} Hex, Salve zu ${RULES.fastBoat.salvo}.`,
  fischer: `Keine – meldet, was er sieht (ab und zu falsch, rund ${Math.round(RULES.fisher.falseReport * 100)} %).`,
  minenfeld: `Mine: ${RULES.damage.mine} Schaden. Löst bei Magnetik oder Akustik aus.`,
  ujagdheli: `Leichttorpedo gegen U-Boote, ${U.ujagdheli.weaponRange} Hex.`,
  ujagdfregatte: `U-Jagd-Waffen gegen U-Boote, ${U.ujagdfregatte.weaponRange} Hex.`,
  horchkette: "Keine – meldet Geräusche an die Küste.",
  satellit: "Keine – meldet, was im Streifen liegt.",
  zerstoerer: `Flugkörper, ${U.zerstoerer.missileRange} Hex, Salve zu ${U.zerstoerer.salvo}. Gegen getauchte U-Boote ${U.zerstoerer.asw} Hex.`,
  funkpeil: "Keine – peilt nur freie Abstrahlung.",
  handel: `Keine – meldet unzuverlässig (rund ${Math.round(U.handel.falseReport * 100)} % falsch).`,
  geleitzug: "Keine – ein Ziel, kein Jäger. Sieht dich nur aus der Nähe.",
};

const HELP: Record<UnitKey, string[]> = {
  kuestenradar: ["Land zwischen dich und das Radar bringen.", "Bug oder Heck zum Radar zeigen (Marke antippen = Bezugspeilung).", "Radar aus, Abstrahlung still; Beschichtung senkt Radar.", "Nach einer Meldung einen Haken schlagen; Störsender bricht die Spur."],
  peilstation: ["Abstrahlung „Still“ – sie hört nur, was du sendest.", "Land schirmt ab."],
  aufklaerer: ["Land schirmt nicht ab – klein bleiben: still, Bug zum Seefernaufklärer.", "Nachts abdunkeln, Dunst und Regenschauer nutzen.", FLA, "Als U-Boot: tief tauchen."],
  batterie: ["Die Kette vor dem Zuweisen brechen.", "Feuerleitradar geortet: Still und Kurs ändern.", "Abwehr: Fla-FK und Täuschkörper.", "Außerhalb der Reichweite bleiben."],
  uboot: ["Leise: Schleichfahrt, entkoppelte Maschinen.", "Schleppsonar hört es bei Schleichfahrt.", "Mehr als Torpedoreichweite Abstand halten; Schlepptäuschkörper.", `Fregatte (Korvette mit Ausrüstung): Leichttorpedo auf ein geortetes U-Boot, ${W.ujagd.range} Hex, ${Math.round(W.ujagd.hit * 100)} % – leiser als ein Flugkörper (Kette Küste +${W.ujagd.kette}).`],
  schnellboot: ["Bordgeschütz auf nahe Boote – das Mündungsfeuer verrät dich.", SSM, "Als U-Boot: Mine in seinen Weg (Flachwasser, Engstelle).", "Nachts abdunkeln, Radar aus.", "Abstand halten; Abwehr gegen Flugkörper bereit."],
  fischer: ["Abstand halten – er sieht nur nah.", "Bordgeschütz schaltet ihn aus, verrät dich aber.", "Seine Meldungen sind oft ungenau."],
  minenfeld: ["Entmagnetisierung senkt Magnetik.", "Langsam fahren senkt Akustik.", "Minenmeidesonar zeigt Minen nebenan; Lücke im Lagebrief suchen."],
  ujagdheli: ["Tief tauchen und leise bleiben.", "Abstand – das Tauchsonar reicht nicht weit.", "Als Überwasserschiff: Radar aus, klein bleiben.", FLA],
  ujagdfregatte: ["Leise fahren – das Passivsonar hört Akustik.", "Tief unter die Sprungschicht.", "Abstand halten.", `Als Schiff: ${SSM} Sie wehrt ${Math.round((W.seeziel.abwehr.ujagdfregatte ?? 0) * 100)} % ab.`],
  horchkette: ["Leise fahren – sie hört nur Akustik.", "Abstand halten, die Bojen hören nicht weit."],
  satellit: ["Im Überflugzug den Streifen meiden (Plan im Lagebrief).", "Still und klein bleiben, wenn es nicht anders geht."],
  zerstoerer: ["Land zwischen dich und das Radar bringen; Bug zeigen.", "Beschichtung senkt Radar; Abwehr gegen Flugkörper bereit.", `${SSM} Er wehrt ${Math.round((W.seeziel.abwehr.zerstoerer ?? 0) * 100)} % ab.`, "Als U-Boot: tief und leise."],
  funkpeil: [`Abstrahlung unter ${RULES.surfaceSensors.funkpeil[0]?.minValue ?? 5} halten – Still oder Begrenzt.`, "Land schirmt nicht ab, die Reichweite ist sehr groß."],
  handel: ["Abstand halten; er meldet oft falsch."],
  geleitzug: ["Nachts und leise nähern.", "Sicherung des Geleits im Auge behalten.", "Als U-Boot: auch eine Mine auf seinem Weg zählt als Treffer."],
};

export function unitKeyOf(kind: ThreatType, variant?: ThreatVariant): UnitKey {
  return variant ?? kind;
}

export function unitInfo(k: UnitKey): UnitInfo {
  const name = (VARIANT_NAMES as Record<string, string>)[k] ?? (THREAT_NAMES as Record<string, string>)[k] ?? String(k);
  return {
    key: k,
    name,
    art: ART[k] ?? "",
    ship: shipSensors(k),
    sub: lines((RULES.subSensors as Record<string, readonly Ch[]>)[k]),
    weapon: WEAPON[k] ?? "–",
    help: HELP[k] ?? [],
  };
}

/** Alle Einheiten in fester Reihenfolge (Legende der Nachbesprechung, Übersichtstafel). */
export const ALL_UNITS: UnitKey[] = [
  "kuestenradar",
  "peilstation",
  "funkpeil",
  "aufklaerer",
  "ujagdheli",
  "satellit",
  "batterie",
  "schnellboot",
  "ujagdfregatte",
  "zerstoerer",
  "uboot",
  "horchkette",
  "minenfeld",
  "fischer",
  "handel",
  "geleitzug",
];
