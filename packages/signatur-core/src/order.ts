// Einsatzbefehl (REGELN 16.1): kurzer Befehl im Funkspruch-Stil – Lage, Auftrag, Durchführung, Besonderes,
// Zeitgruppe und erfundene Namen aus dem Startwert. Nur Spielerwissen: Lagebrief-Marken (mit dessen Fehlern),
// Vorhersage, angekündigte Ereignisse; Andeutungen geplanter Ereignisse bleiben vage. Nie die wahre Lage.
import type { Rng } from "./rng.ts";
import { int, makeRng, pick } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { RULES } from "./rules.ts";
import { missionText } from "./mission.ts";
import { THREAT_NAMES } from "./threats.ts";
import { VARIANT_NAMES } from "./units.ts";
import { announceText, knownEvents } from "./events.ts";
import type { GameState, Message, ThreatType, ThreatVariant } from "./types.ts";

export interface OrderNames {
  schiff: string; // eigenes Schiff, z. B. „Korvette »Möwe«“
  rufname: string; // Rufzeichen
  stab: string; // absendende Stelle
  ort: string; // Seegebiet (Schauplatz)
  ziel: string; // erfundener Zielort (Hafen, Reede)
  deckname: string; // Deckname der Operation
}

export interface OrderText {
  zeitgruppe: string; // Datum-Zeit-Gruppe, z. B. „291430Z NOV“
  namen: OrderNames;
  lage: string;
  auftrag: string;
  durchfuehrung: string;
  besonderes: string[];
}

const SHIP_NAMES = ["Möwe", "Kormoran", "Seeadler", "Albatros", "Falke", "Sperber", "Habicht", "Kranich", "Reiher", "Taucher", "Alk", "Lumme", "Sturmvogel", "Eider"];
const SUB_NAMES = ["U 31", "U 33", "U 34", "U 35", "U 36", "U 41", "U 44", "U 47"];
const PRE = ["Hal", "Skar", "Brenn", "Kalv", "Grau", "Holm", "Vik", "Tor", "Ny", "Sol", "Ask", "Ul", "Frey", "Lyng"];
const POST = ["øy", "nes", "vik", "havn", "sund", "holm", "ström", "fjell", "stad", "ö"];
const OPS = ["Nordlicht", "Grauwal", "Kimm", "Stiller Grund", "Ebbstrom", "Dünung", "Lotleine", "Seenebel", "Brandung", "Schären"];
const STAB = ["Flottillenstab Nord", "Marineabschnitt West", "Seebefehlsstelle Ost", "Führungsstab See"];
const MONTHS = ["JAN", "FEB", "MÄR", "APR", "MAI", "JUN", "JUL", "AUG", "SEP", "OKT", "NOV", "DEZ"];

const place = (rng: Rng) => `${pick(rng, PRE)}${pick(rng, POST)}`;

/** Erfundene Namen und Zeitgruppe aus dem Startwert (gleiche Fahrt = gleiche Namen). */
export function orderNames(s: GameState, R: Rules = RULES): { namen: OrderNames; zeitgruppe: string } {
  const rng = makeRng(`${s.seed}|befehl`);
  const cls = R.classes[s.ship.cls].name;
  const schiff = s.ship.cls === "uboot" ? pick(rng, SUB_NAMES) : `${cls} »${pick(rng, SHIP_NAMES)}«`;
  const rufname = `${pick(rng, ["Adler", "Bussard", "Delphin", "Hering", "Otter", "Robbe", "Wal"])} ${int(rng, 1, 9)}`;
  const stab = pick(rng, STAB);
  const ziel = place(rng);
  const deckname = pick(rng, OPS);
  let day = int(rng, 1, 28);
  let month = int(rng, 0, 11);
  if (s.daily) {
    const [, m, d] = s.daily.split("-").map(Number) as [number, number, number];
    day = d;
    month = m - 1;
  }
  const hh = String(int(rng, 0, 23)).padStart(2, "0");
  const mm = pick(rng, ["00", "15", "30", "45"]);
  const zeitgruppe = `${String(day).padStart(2, "0")}${hh}${mm}Z ${MONTHS[month]}`;
  const ort = s.map.name ?? R.theaters[s.theater ?? "sund"].place;
  return { namen: { schiff, rufname, stab, ort, ziel, deckname }, zeitgruppe };
}

/** Lage aus dem Lagebrief: vermutete Gegner (Marken und Textzeilen, mit dessen Fehlern), Wetter beim Auslaufen. */
function lageText(s: GameState): string {
  const counts = new Map<string, number>();
  for (const m of s.marks.filter((x) => x.source === "lagebrief")) {
    const name = m.variant ? VARIANT_NAMES[m.variant as ThreatVariant] : THREAT_NAMES[m.kind as ThreatType];
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  if (s.brief.some((l) => l.startsWith("Seefernaufklärer"))) counts.set(THREAT_NAMES.aufklaerer, (counts.get(THREAT_NAMES.aufklaerer) ?? 0) + 1);
  if (s.brief.some((l) => l.includes("Funkpeil"))) counts.set(VARIANT_NAMES.funkpeil, 1);
  if (s.brief.some((l) => l.includes("Aufklärungssatellit"))) counts.set(VARIANT_NAMES.satellit, 1);
  const feind = [...counts.entries()].map(([n, k]) => (k > 1 ? `${k}× ${n}` : n)).join(", ");
  const wetter = (s.forecast[0] ?? "").replace(/^Beim Auslaufen: /, "").replace(/\.$/, "");
  return `Gegner vermutet: ${feind || "keine Angaben"}. Wetter: ${wetter || "keine Angaben"}.`;
}

/** Ein Hinweis zur Durchführung – aus Schiff, Mission und Lagebrief abgeleitet. */
function hint(s: GameState): string {
  const kinds = new Set(s.marks.filter((m) => m.source === "lagebrief").map((m) => m.kind));
  const mission = s.mission ?? "durchbruch";
  if (s.ship.cls === "uboot") return s.layer ? "Unter der Sprungschicht bleiben, Batterie fern vom Gegner laden." : "Tief und schleichend durch die Hörweite, nie in Hörweite schnorcheln.";
  if (mission === "minenluecke") return "Die Lücke schleichend und entmagnetisiert anlaufen; vermintes Flachwasser meiden.";
  if (mission === "geleit") return "Den Versorger nicht abhängen – höchstens 2 Hex je Zug, Bug zum Gegner.";
  if (mission === "lauschposten") return "Am Posten still liegen: kein Weg, Abstrahlung still.";
  if (kinds.has("peilstation")) return "Abstrahlung begrenzt halten – eine Peilstation hört mit.";
  if (kinds.has("batterie")) return "Nach einer Meldung sofort Haken schlagen: die Batterie schießt nur auf Meldung.";
  if (kinds.has("kuestenradar")) return "Bug zum Küstenradar zeigen, Land als Deckung nutzen.";
  return "Signatur niedrig halten, zügig durch die Sensorreichweiten.";
}

const HINTS: Record<string, string> = {
  verstaerkung: "Mit Verstärkung des Gegners ist zu rechnen.",
  wetter: "Wetterlage unsicher – auf Warnungen achten.",
  neuer_befehl: "Befehlsänderung während der Fahrt möglich.",
  ausfall: "Wartung der Anlagen überfällig – mit Ausfällen rechnen.",
  notruf: "Handelsverkehr im Gebiet; Notrufe möglich.",
  nebenziel: "Zusatzaufträge möglich.",
};

/** Einsatzbefehl einer Fahrt (reine Funktion, jederzeit aufrufbar; Auftrag spiegelt einen neuen Befehl wider). */
export function orderText(s: GameState, R: Rules = RULES): OrderText {
  const { namen, zeitgruppe } = orderNames(s, R);
  const besonderes: string[] = [];
  for (const e of knownEvents(s)) if (e.zug === 0) besonderes.push(announceText(s, e, R));
  for (const e of s.ereignisse ?? []) if (!e.bekannt && e.zug > 0 && HINTS[e.art] && !besonderes.includes(HINTS[e.art] as string)) besonderes.push(HINTS[e.art] as string);
  if (!besonderes.length) besonderes.push("Keine.");
  return {
    zeitgruppe,
    namen,
    lage: lageText(s),
    auftrag: `${namen.schiff} (${namen.rufname}), Operation ${namen.deckname} im Seegebiet ${namen.ort}, danach Kurs ${namen.ziel}. ${missionText(s, R)}`,
    durchfuehrung: hint(s),
    besonderes,
  };
}

/** Einsatzbefehl als erste Meldung (Zug 0). */
export function orderMessage(s: GameState, R: Rules = RULES): Message {
  const o = orderText(s, R);
  return { turn: 0, level: "info", text: `EINSATZBEFEHL ${o.zeitgruppe} von ${o.namen.stab} an ${o.namen.schiff}: ${o.auftrag}`, event: { art: "befehl", zug: 0, quelle: o.namen.stab } };
}
