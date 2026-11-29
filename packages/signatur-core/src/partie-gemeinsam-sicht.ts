// Gemeinsam gegen die KI: Was jeder Spieler sieht und wie gewertet wird (VORLAGE-MEHRSPIELER 5, REGELN 22).
// Jeder bekommt seine eigene Fahrt ohne wahre Lage. Den Partner kennt er immer (Ort, Kurs, Rumpf, Tiefe, Fla-FK) –
// dessen Lagebild (Marken, Peilungen, Kontaktmeldungen) nur, wenn im letzten Zug beide den Datenlink gesendet haben.
// Gewertet wird gemeinsam: Summe beider Fahrtwertungen, halb, wenn nicht beide ankommen.
import type { Hex } from "./hex.ts";
import { dist } from "./hex.ts";
import type { Rules } from "./rules.ts";
import { RULES } from "./rules.ts";
import { buildDebrief } from "./debrief.ts";
import type { Depth, GameState, Message, ShipClass, Status } from "./types.ts";
import { PARTIE } from "./partie-regeln.ts";
import { bereinigt } from "./partie-sicht.ts";
import { G_ROLLEN, type GemeinsamEnde, type GemeinsamMission, type GemeinsamRolle, type GemeinsamStand } from "./partie-gemeinsam.ts";

export interface PartnerStatus {
  rolle: GemeinsamRolle;
  cls: ShipClass | null;
  pos: Hex;
  heading: number;
  hull: number;
  hullMax: number;
  depth?: Depth;
  flaFk: number;
  status: Status;
  datenlink: boolean; // sendete im letzten Zug Datenlink
  versorger?: { pos: Hex; hull: number; hullMax: number } | null; // Geleit: der Versorger des Geleitschutzes
}

export interface GemeinsamSicht {
  rolle: GemeinsamRolle;
  mission: GemeinsamMission;
  phase: GemeinsamStand["phase"];
  zug: number;
  lage: GameState; // eigene Fahrt ohne wahre Lage, mit Datenlink-Lagebild des Partners
  partner: PartnerStatus;
  link: boolean; // gemeinsames Lagebild im letzten Zug
  eigenerLink: boolean; // eigener Datenlink im letzten Zug
  schirm: { abstand: number; reichweite: number; aktiv: boolean; gehalten: boolean };
  aktiv: boolean; // eigenes Schiff fährt noch
  ende: GemeinsamEnde | null;
}

/** Meldungsarten, die der Datenlink überträgt (Lagebild: Kontakte, Peilungen, Ketten). */
const GETEILT = new Set(["peilung", "verfolgung", "feuerleitung", "sichtung", "sonar", "aktivsonar", "kette", "kettensprung", "tastet"]);

const andere = (r: GemeinsamRolle): GemeinsamRolle => (r === "geleitschutz" ? "partner" : "geleitschutz");

function partnerStatus(g: GemeinsamStand, r: GemeinsamRolle): PartnerStatus {
  const s = g.fahrten[r];
  const last = g.zuege[g.zuege.length - 1];
  return {
    rolle: r,
    cls: g.schiffe[r]?.cls ?? null,
    pos: s.ship.pos,
    heading: s.ship.heading,
    hull: s.ship.hull,
    hullMax: s.ship.hullMax,
    ...(s.ship.depth ? { depth: s.ship.depth } : {}),
    flaFk: s.ship.flaFk,
    status: s.status,
    datenlink: !!last?.befehle[r]?.datenlink,
    versorger: s.escort ? { pos: s.escort.pos, hull: s.escort.hull, hullMax: s.escort.hullMax } : null,
  };
}

/** Lagebild des Partners in die eigene Lage übernehmen (nur mit Datenlink). Marken ohne Einheitenbezug: Waffen brauchen
 *  eine eigene Ortung. */
function mitDatenlink(own: GameState, partner: GameState, zug: number): GameState {
  const marks = partner.marks
    .filter((m) => m.source !== "lagebrief" && m.source !== "ziel" && m.turn >= zug - 1)
    .map((m) => {
      const { threatId: _t, ...rest } = m;
      return { ...rest, id: `dl-${m.id}`, label: `${m.label} (DL)` };
    });
  const bearings = partner.bearings.filter((b) => b.turn >= zug).map((b) => ({ ...b, label: `${b.label} (Partner)` }));
  const msgs: Message[] = partner.messages
    .filter((m) => m.turn === zug && m.event && GETEILT.has(m.event.art))
    .map((m) => ({ turn: m.turn, level: m.level, text: `Datenlink – Partner: ${m.text}`, event: { art: "funkspruch" as const, zug: m.turn } }));
  return { ...own, marks: [...own.marks, ...marks], bearings: [...own.bearings, ...bearings], messages: [...own.messages, ...msgs] };
}

export function gemeinsamSicht(g: GemeinsamStand, rolle: GemeinsamRolle, oeffentlicherSeed: string): GemeinsamSicht {
  const own = g.fahrten[rolle];
  const p = andere(rolle);
  const last = g.zuege[g.zuege.length - 1];
  const link = !!last?.link;
  let lage = bereinigt(own, oeffentlicherSeed);
  if (link && last) lage = mitDatenlink(lage, bereinigt(g.fahrten[p], oeffentlicherSeed), last.zug);
  const abstand = dist(g.fahrten.geleitschutz.ship.pos, g.fahrten.partner.ship.pos);
  const beide = G_ROLLEN.every((r) => g.fahrten[r].status === "laufend");
  return {
    rolle,
    mission: g.optionen.mission,
    phase: g.phase,
    zug: g.zug,
    lage,
    partner: partnerStatus(g, p),
    link,
    eigenerLink: !!last?.befehle[rolle]?.datenlink,
    schirm: { abstand, reichweite: PARTIE.gemeinsam.schirm, aktiv: beide && abstand <= PARTIE.gemeinsam.schirm, gehalten: last ? last.schirm : true },
    aktiv: g.phase === "laufend" && own.status === "laufend",
    ende: g.ende,
  };
}

export interface GemeinsamWertung {
  gewertet: boolean;
  sieg: boolean;
  erfuellt: GemeinsamEnde["erfuellt"];
  faktor: number;
  fahrten: Record<GemeinsamRolle, { zeilen: { label: string; points: number }[]; summe: number }>;
  summe: number; // gemeinsame Wertung (beide erhalten sie)
}

/** Gemeinsame Wertung: Summe der Fahrtwertungen; halb, wenn nicht beide ankommen. Aufgabe: nur die halbe Fahrtwertung
 *  dessen, der nicht aufgegeben hat. */
export function gemeinsamWertung(g: GemeinsamStand, R: Rules = RULES): GemeinsamWertung {
  const leer = { zeilen: [], summe: 0 };
  if (!g.ende || g.ende.erfuellt === null) return { gewertet: false, sieg: false, erfuellt: null, faktor: 0, fahrten: { geleitschutz: leer, partner: leer }, summe: 0 };
  const fahrten = {} as GemeinsamWertung["fahrten"];
  for (const r of G_ROLLEN) {
    const s = g.fahrten[r];
    const zeilen = g.ende.aufgegeben === r ? [{ label: "Aufgegeben", points: 0 }] : s.log.length ? buildDebrief(s, R).score : [];
    fahrten[r] = { zeilen, summe: Math.max(0, zeilen.reduce((a, z) => a + z.points, 0)) };
  }
  const faktor = g.ende.erfuellt === "ganz" ? 1 : PARTIE.gemeinsam.halbe;
  const summe = Math.round((fahrten.geleitschutz.summe + fahrten.partner.summe) * faktor);
  return { gewertet: true, sieg: g.ende.sieg, erfuellt: g.ende.erfuellt, faktor, fahrten, summe };
}
