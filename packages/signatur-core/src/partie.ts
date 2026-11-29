// Mehrspieler „Jäger gegen Gejagten“ (VORLAGE-MEHRSPIELER 3, 6) und „U-Boot gegen U-Jäger“ (4): Partiestand, Befehle
// des Jägers (3 Befehlspunkte), gleichzeitige Auswertung über die Gegner-Schnittstelle (EnemyController) und
// Fristablauf. Reine Funktionen, deterministisch: aus Seed, Aufstellung, Schiff, Ausrüstung und allen Befehlen lässt
// sich jede Partie nachrechnen. „Gemeinsam gegen die KI“ (5) hat einen eigenen Stand (partie-gemeinsam.ts).
import type { Hex } from "./hex.ts";
import { dist, neighbors, same } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance, pick } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { RULES } from "./rules.ts";
import { allHexes, inBounds, isWater } from "./map.ts";
import { newShip, defaultOrders } from "./ship.ts";
import { applyEquipment } from "./equipment.ts";
import { newScenario } from "./scenario.ts";
import { resolveTurn, validateOrders } from "./game.ts";
import { fitOrders } from "./events.ts";
import type { EnemyController, EnemyOrders } from "./enemy.ts";
import { canMove } from "./enemy.ts";
import { enemyAI } from "./enemy-ai.ts";
import { unitKey, unitSpeed } from "./units.ts";
import type { Difficulty, EquipKey, GameState, Message, MissionKey, Orders, ShipClass, TheaterKey } from "./types.ts";
import { PARTIE, RICHTUNGEN, SCHEIN_VORLAGEN, partieRegelVersion, scheinText, type PartieArt, type Richtung, type ScheinVorlage } from "./partie-regeln.ts";
import { checkAufstellung, setzeAufstellung, type Aufstellung } from "./partie-aufstellung.ts";
import { bojenPflege, checkUjagdBefehle, haltungHaltenUBoot, type UjagdBefehle } from "./partie-ujagd.ts";

export type { PartieArt };
/** Rollen: Jäger/Gejagter (jagd, ujagd), Geleitschutz/Partner (gemeinsam). */
export type Rolle = "jaeger" | "gejagter" | "geleitschutz" | "partner";
export type PartiePhase = "aufstellung" | "ausruestung" | "laufend" | "beendet";

export interface JaegerBefehle extends UjagdBefehle {
  bewegen: Record<string, Hex>; // Schnellboot/U-Boot bzw. U-Jagd-Fregatte/Hubschrauber (Tauchpunkt): Zielfeld (1 BP je Einheit)
  kurs: Record<string, Hex>; // Seefernaufklärer: Kurs auf ein Feld, gilt bis zum nächsten Kurs (1 BP)
  schweigen: string[]; // Einheiten mit abgeschalteten Sensoren in diesem Zug (0 BP)
  feuer: string[]; // Seiten mit Feuerbefehl (nur bei Kette ≥ 4, 1 BP je Seite)
  schein?: { vorlage: ScheinVorlage; richtung?: Richtung } | null; // Scheinmeldung (2 BP)
}

export interface PartieZug {
  zug: number;
  gejagt: Orders;
  jaeger: JaegerBefehle | null; // null = KI (Frist abgelaufen)
  autoGejagt: boolean; // Frist abgelaufen: Haltung gehalten, keine Bewegung
  autoJaeger: boolean;
}

export interface PartieEnde {
  sieger: Rolle | null; // null = ohne Wertung (abgebrochen, Regeländerung)
  grund: "ziel" | "versenkt" | "zeit" | "aufgabe" | "abbruch" | "regeln";
  aufgegeben?: Rolle;
}

export interface PartieOptionen {
  seed: string;
  stufe: Difficulty;
  schauplatz: TheaterKey;
  mission?: MissionKey;
  art?: "jagd" | "ujagd"; // fehlt: jagd (0.7)
}

export interface PartieStand {
  v: 1;
  art: "jagd" | "ujagd";
  regel: number; // Regelversion (RULES.version · 1000 + PARTIE.version)
  optionen: PartieOptionen;
  phase: PartiePhase;
  aufstellung: Aufstellung | null;
  schiff: { cls: ShipClass; ausruestung: EquipKey[] } | null;
  spiel: GameState; // wahre Lage – nie an einen Spieler, nur über jaegerSicht/gejagtSicht oder nach dem Ende
  kurse: Record<string, Hex>;
  zuege: PartieZug[];
  schein: { zug: number; text: string }[];
  ende: PartieEnde | null;
}

/** Erlaubte Schauplätze, Missionen und Schiffe je Partie-Art. */
export function partieAuswahl(art: "jagd" | "ujagd", schauplatz?: TheaterKey): { schauplaetze: TheaterKey[]; missionen: MissionKey[]; schiffe: ShipClass[] } {
  if (art === "ujagd") {
    const U = PARTIE.ujagd;
    return { schauplaetze: [...U.schauplaetze], missionen: [...(schauplatz === "offen" ? U.missionenOffen : U.missionen)], schiffe: [...U.schiffe] };
  }
  return { schauplaetze: [...PARTIE.schauplaetze], missionen: [...PARTIE.missionen], schiffe: [...PARTIE.schiffe] };
}

/** Neue Partie: Karte, Wetter und Ziel aus dem Seed; die Mittel stellt der Jäger auf. */
export function neuePartie(o: PartieOptionen, R: Rules = RULES): PartieStand {
  const art = o.art ?? "jagd";
  const wahl = partieAuswahl(art, o.schauplatz);
  if (!wahl.schauplaetze.includes(o.schauplatz)) throw new Error("Schauplatz ist für Partien nicht vorgesehen.");
  const mission = o.mission ?? (wahl.missionen[0] as MissionKey);
  if (!wahl.missionen.includes(mission)) throw new Error("Mission ist für Partien nicht vorgesehen.");
  const s = newScenario({ seed: o.seed, difficulty: o.stufe, shipClass: art === "ujagd" ? "uboot" : "korvette", theater: o.schauplatz, mission }, R);
  s.threats = [];
  s.sides = [];
  s.brief = [];
  s.briefErrors = [];
  s.marks = s.marks.filter((m) => m.source === "ziel");
  return { v: 1, art, regel: partieRegelVersion(R.version), optionen: { ...o, mission }, phase: "aufstellung", aufstellung: null, schiff: null, spiel: s, kurse: {}, zuege: [], schein: [], ende: null };
}

/** Aufstellung übernehmen (Jäger). Wirft bei Fehlern. */
export function stelleAuf(p: PartieStand, a: Aufstellung, R: Rules = RULES): PartieStand {
  if (p.phase !== "aufstellung") throw new Error("Die Aufstellung ist schon abgeschlossen.");
  const err = checkAufstellung(p.spiel.map, p.optionen.stufe, a, p.art);
  if (err.length) throw new Error((err[0] as { text: string }).text);
  return { ...structuredClone(p), phase: "ausruestung", aufstellung: structuredClone(a), spiel: setzeAufstellung(p.spiel, a, R) };
}

/** Schiff und Ausrüstung wählen (Gejagter, nach dem Lagebrief). Danach läuft die Partie. */
export function waehleSchiff(p: PartieStand, cls: ShipClass, ausruestung: EquipKey[], R: Rules = RULES): PartieStand {
  if (p.phase !== "ausruestung") throw new Error("Schiffswahl ist gerade nicht möglich.");
  if (!partieAuswahl(p.art).schiffe.includes(cls)) throw new Error("Dieses Schiff ist für diese Partie nicht vorgesehen.");
  const s = structuredClone(p.spiel);
  s.ship = newShip(cls, s.map.start, R);
  const spiel = applyEquipment(s, ausruestung, R);
  spiel.messages = [...spiel.messages, { turn: 0, level: "info", text: p.art === "ujagd" ? "Partie: Die U-Jagd führt ein menschlicher Jäger. Seine Befehle und deine werden gleichzeitig ausgewertet." : "Partie: Die Küste führt ein menschlicher Jäger. Seine Befehle und deine werden gleichzeitig ausgewertet." }];
  return { ...structuredClone(p), phase: "laufend", schiff: { cls, ausruestung: [...spiel.ship.equipment] }, spiel };
}

export function leereBefehle(): JaegerBefehle {
  return { bewegen: {}, kurs: {}, schweigen: [], feuer: [], schein: null };
}

/** Bewegliche Mittel je Partie-Art (1 BP je Befehl). */
function bewegbar(art: "jagd" | "ujagd"): string[] {
  return art === "ujagd" ? [...PARTIE.ujagd.bewegbar] : ["schnellboot", "uboot"];
}

/** Befehlspunkte einer Befehlsliste. */
export function befehlsPunkte(b: JaegerBefehle): number {
  const K = PARTIE.kosten;
  return Object.keys(b.bewegen).length * K.bewegen + Object.keys(b.kurs).length * K.kurs + b.feuer.length * K.feuer + (b.schein ? K.schein : 0) + b.schweigen.length * K.sensor + Object.keys(b.bojen ?? {}).length * K.bojen;
}

/** Befehle des Jägers prüfen (Server prüft jeden Befehl). null = gültig. */
export function checkJaegerBefehle(p: PartieStand, b: JaegerBefehle, R: Rules = RULES): string | null {
  if (p.phase !== "laufend") return "Die Partie läuft nicht.";
  const s = p.spiel;
  if (befehlsPunkte(b) > PARTIE.bp) return `Höchstens ${PARTIE.bp} Befehlspunkte je Zug.`;
  const open = s.theater === "offen";
  for (const [id, to] of Object.entries(b.bewegen)) {
    const t = s.threats.find((x) => x.id === id);
    if (!t || !t.alive) return "Diese Einheit gibt es nicht (mehr).";
    const k = unitKey(t);
    if (!bewegbar(p.art).includes(k)) return p.art === "ujagd" ? "Bewegen lassen sich nur U-Jagd-Fregatte und Hubschrauber." : "Bewegen lassen sich nur Schnellboote und U-Boote.";
    if (k === "ujagdheli" && !t.active && s.turn < R.units.ujagdheli.fromTurn) return `Der Hubschrauber startet erst ab Zug ${R.units.ujagdheli.fromTurn}.`;
    if (same(t.pos, to)) return "Die Einheit steht schon dort.";
    if (!canMove(t, to, s.map, unitSpeed(t, open, R))) return `${k === "uboot" ? "Das U-Boot" : k === "ujagdheli" ? "Der Hubschrauber" : k === "ujagdfregatte" ? "Die Fregatte" : "Das Schnellboot"} kommt nicht bis ${to.c},${to.r}.`;
  }
  if (p.art !== "ujagd" && ((b.aktiv ?? []).length || Object.keys(b.bojen ?? {}).length)) return "Aktives Sonar und Bojen gibt es nur gegen das U-Boot.";
  const ue = checkUjagdBefehle(s, b);
  if (ue) return ue;
  for (const id of Object.keys(b.bojen ?? {})) if (b.kurs[id]) return "Ein Seefernaufklärer wirft Bojen oder fliegt Kurs – nicht beides.";
  for (const [id, to] of Object.entries(b.kurs)) {
    const t = s.threats.find((x) => x.id === id);
    if (!t || !t.alive || unitKey(t) !== "aufklaerer") return "Einen Kurs bekommen nur Seefernaufklärer.";
    if (!inBounds(s.map, to)) return "Kursziel liegt außerhalb der Karte.";
  }
  for (const id of b.schweigen) {
    const t = s.threats.find((x) => x.id === id);
    if (!t || !t.alive || t.type === "minenfeld") return "Schweigen können nur Einheiten mit Sensoren.";
  }
  if (new Set(b.schweigen).size !== b.schweigen.length || new Set(b.feuer).size !== b.feuer.length) return "Doppelte Befehle.";
  for (const id of b.feuer) {
    const side = s.sides.find((x) => x.id === id);
    if (!side) return "Diese Seite gibt es nicht.";
    if (side.chain < PARTIE.feuerAbKette) return `Feuerbefehl erst ab Kette ${PARTIE.feuerAbKette} (Zuweisen).`;
  }
  if (b.schein) {
    if (!(b.schein.vorlage in SCHEIN_VORLAGEN)) return "Unbekannte Scheinmeldung.";
    if (SCHEIN_VORLAGEN[b.schein.vorlage].richtung && !RICHTUNGEN.includes(b.schein.richtung as Richtung)) return "Richtung der Scheinmeldung fehlt.";
  }
  return null;
}

/** Streife eines Aufklärers ohne Kurs: quer über die Karte, am Rand zwei Reihen weiter (wie die eingebaute KI). */
function streife(u: { pos: Hex; dir: number; row: number; speed: number }, cols: number, rows: number): { to: Hex; dir: number; row: number } {
  let c = u.pos.c + u.dir * u.speed;
  let dir = u.dir;
  let row = u.row;
  if (c >= cols || c < 0) {
    c = c >= cols ? cols - 1 : 0;
    dir = -dir;
    row = row + 2 > rows - 3 ? 2 : row + 2;
  }
  return { to: { c, r: row }, dir, row };
}

/** Gegner-Schnittstelle aus den Befehlen des Jägers. Feste Abläufe bleiben Regel: Fischer treiben, Aufklärer ohne
 *  Kurs fliegen Streife. Der Kern prüft alles noch einmal (applyEnemyOrders). */
export function jaegerSteuerung(b: JaegerBefehle, kurse: Record<string, Hex>): EnemyController {
  return (v, rng: Rng, R: Rules): EnemyOrders => {
    const out: EnemyOrders = { moves: {}, activeSonar: [...(b.aktiv ?? [])], holdFire: [], sensorsOff: [...b.schweigen], notes: {} };
    for (const u of v.units) {
      if (!u.alive || !u.active || u.speed <= 0) continue;
      const k = u.variant ?? u.type;
      if ((k === "schnellboot" || k === "uboot" || k === "ujagdfregatte" || k === "ujagdheli") && b.bewegen[u.id]) out.moves[u.id] = b.bewegen[u.id] as Hex;
      else if (k === "aufklaerer" && b.bojen?.[u.id]) out.moves[u.id] = b.bojen[u.id] as Hex;
      else if (k === "aufklaerer") {
        const goal = kurse[u.id];
        if (goal) {
          const cands = allHexes(v.map).filter((h) => dist(h, u.pos) <= u.speed);
          out.moves[u.id] = cands.sort((a, c) => dist(a, goal) - dist(c, goal) || dist(a, u.pos) - dist(c, u.pos))[0] ?? u.pos;
        } else {
          const st = streife(u, v.map.cols, v.map.rows);
          out.moves[u.id] = st.to;
          (out.notes as NonNullable<EnemyOrders["notes"]>)[u.id] = { dir: st.dir, row: st.row };
        }
      } else if (k === "fischer" && chance(rng, R.fisher.drift)) {
        const opts = neighbors(u.pos).filter((n) => inBounds(v.map, n) && isWater(v.map, n));
        if (opts.length) out.moves[u.id] = pick(rng, opts);
      }
    }
    return out;
  };
}

/** Frist abgelaufen (Gejagter): gleiche Haltung, keine Bewegung, keine einmaligen Maßnahmen. */
export function haltungHalten(s: GameState, R: Rules = RULES): Orders {
  if (s.ship.cls === "uboot") return haltungHaltenUBoot(s, R);
  const last = s.log[s.log.length - 1]?.orders;
  const base: Orders = last
    ? { ...last, path: [], fightFire: false, gunTarget: null, heli: false, torpedoTarget: null, snorkel: false, repair: false, waffe: null }
    : { ...defaultOrders(), path: [] };
  const o = fitOrders(s, base);
  if (!validateOrders(s, o, R)) return o;
  const plain = fitOrders(s, { ...defaultOrders(), path: [], speed: "schleich", emission: base.emission === "frei" ? "begrenzt" : base.emission });
  return validateOrders(s, plain, R) ? fitOrders(s, { ...defaultOrders(), path: [], speed: "schleich" }) : plain;
}

/** Scheinmeldung in die Meldungen des Gejagten einfügen – an der Stelle, an der echte abgefangene Meldungen stehen.
 *  „Ruhige Lage“ fällt dann weg (sonst wäre die Täuschung erkennbar). */
function setzeSchein(s: GameState, zug: number, text: string): void {
  const msg: Message = { turn: zug, level: text.startsWith("VORSICHT") ? "vorsicht" : "info", text, event: { art: "funkspruch", zug } };
  s.messages = s.messages.filter((m) => !(m.turn === zug && m.text === "Ruhige Lage. Keine Meldungen."));
  const idx = s.messages.findIndex((m) => m.turn === zug && (m.event?.art === "wetter" || m.event?.art === "auftrag"));
  const after = s.messages.findIndex((m) => m.turn > zug);
  const at = idx >= 0 ? idx : after >= 0 ? after : s.messages.length;
  s.messages.splice(at, 0, msg);
}

const GRUND: Record<string, PartieEnde["grund"]> = { durchbruch: "ziel", versenkt: "versenkt", zeit: "zeit", verloren: "versenkt" };

/** Einen Zug gleichzeitig auswerten. `gejagt`/`jaeger` null = Frist abgelaufen (Haltung halten bzw. KI). */
export function zugAuswerten(p: PartieStand, gejagt: Orders | null, jaeger: JaegerBefehle | null, R: Rules = RULES): PartieStand {
  if (p.phase !== "laufend") throw new Error("Die Partie läuft nicht.");
  const s0 = p.spiel;
  const orders = gejagt ?? haltungHalten(s0, R);
  const err = validateOrders(s0, orders, R);
  if (err) throw new Error(err);
  if (jaeger) {
    const je = checkJaegerBefehle(p, jaeger, R);
    if (je) throw new Error(je);
  }
  const kurse = { ...p.kurse, ...(jaeger?.kurs ?? {}) };
  const input = structuredClone(s0);
  if (p.art === "ujagd") bojenPflege(input, jaeger, s0.turn);
  if (jaeger) for (const side of input.sides) if (!jaeger.feuer.includes(side.id)) side.noLaunch = true;
  const next = resolveTurn(input, orders, R, jaeger ? jaegerSteuerung(jaeger, kurse) : enemyAI);
  for (const side of next.sides) delete side.noLaunch;
  const zug = s0.turn;
  const schein = [...p.schein];
  if (jaeger?.schein && next.status === "laufend") {
    const text = scheinText(jaeger.schein.vorlage, jaeger.schein.richtung);
    setzeSchein(next, zug, text);
    schein.push({ zug, text });
  }
  const ende: PartieEnde | null = next.status === "laufend" ? null : { sieger: next.status === "durchbruch" ? "gejagter" : "jaeger", grund: GRUND[next.status] ?? "zeit" };
  return {
    ...p,
    spiel: next,
    kurse,
    schein,
    zuege: [...p.zuege, { zug, gejagt: structuredClone(orders), jaeger: jaeger ? structuredClone(jaeger) : null, autoGejagt: !gejagt, autoJaeger: !jaeger }],
    phase: ende ? "beendet" : "laufend",
    ende,
  };
}

/** Aufgabe (3 verpasste Züge oder freiwillig): der andere gewinnt. */
export function aufgeben(p: PartieStand, rolle: Rolle): PartieStand {
  if (rolle !== "jaeger" && rolle !== "gejagter") throw new Error("Rolle gehört nicht zu dieser Partie.");
  if (p.phase === "beendet") return p;
  return { ...p, phase: "beendet", ende: { sieger: rolle === "jaeger" ? "gejagter" : "jaeger", grund: "aufgabe", aufgegeben: rolle } };
}

/** Abbruch ohne Wertung (Admin, Regeländerung). */
export function abbrechen(p: PartieStand, grund: "abbruch" | "regeln" = "abbruch"): PartieStand {
  if (p.phase === "beendet") return p;
  return { ...p, phase: "beendet", ende: { sieger: null, grund } };
}

/** Partie aus Seed, Aufstellung, Schiff und allen Befehlen neu rechnen (Server: Prüfung, Regelversion). */
export function nachrechnen(p: PartieStand, R: Rules = RULES): PartieStand {
  let q = neuePartie(p.optionen, R);
  if (!p.aufstellung) return q;
  q = stelleAuf(q, p.aufstellung, R);
  if (!p.schiff) return q;
  q = waehleSchiff(q, p.schiff.cls, p.schiff.ausruestung, R);
  for (const z of p.zuege) {
    if (q.phase !== "laufend") break;
    q = zugAuswerten(q, z.autoGejagt ? null : z.gejagt, z.autoJaeger ? null : z.jaeger, R);
  }
  if (p.ende && (p.ende.grund === "aufgabe" || p.ende.grund === "abbruch" || p.ende.grund === "regeln") && q.phase !== "beendet")
    q = p.ende.grund === "aufgabe" ? aufgeben(q, p.ende.aufgegeben as Rolle) : abbrechen(q, p.ende.grund);
  return q;
}

/** Gleiche Simulation? (Regelversion: läuft weiter, wenn die neue Fassung dasselbe ergibt.) */
export function gleicherVerlauf(a: PartieStand, b: PartieStand): boolean {
  const strip = (p: PartieStand) => JSON.stringify({ spiel: { ...p.spiel, version: 0 }, phase: p.phase, ende: p.ende, schein: p.schein });
  return strip(a) === strip(b);
}
