// Mehrspieler „Gemeinsam gegen die KI“ (VORLAGE-MEHRSPIELER 5, REGELN 22): zwei Spieler, je ein eigenes Schiff, gegen
// die KI-Küste. Der Kern kennt nur ein Schiff je Spielstand; deshalb koppelt dieser Stand zwei Fahrten (eine je Rolle)
// auf derselben Karte mit denselben Einheiten: Die Gegenseite entscheidet einmal je Zug (gemeinsames Gegnerlagebild),
// jede Fahrt rechnet ihre Entdeckung, Kette und Abwehr selbst (die Küste führt je Schiff eine eigene Kette), danach
// gleichen die Fahrten die Einheiten ab. Reihenfolge je Zug: Partner, dann Geleitschutz. Reine Funktionen,
// deterministisch und nachrechenbar aus Seed, Schiffen und allen Befehlen.
import type { Hex } from "./hex.ts";
import { neighbors } from "./hex.ts";
import { chance, makeRng } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { RULES } from "./rules.ts";
import { inBounds, isWater } from "./map.ts";
import { newShip } from "./ship.ts";
import { applyEquipment } from "./equipment.ts";
import { newScenario } from "./scenario.ts";
import { emptyObjective } from "./mission.ts";
import { resolveTurn, validateOrders } from "./game.ts";
import type { EnemyOrders } from "./enemy.ts";
import type { Difficulty, EquipKey, GameState, MissionKey, Orders, ShipClass, TheaterKey } from "./types.ts";
import { PARTIE, partieRegelVersion } from "./partie-regeln.ts";
import { gemeinsamerGegner, partnerKI, schirmAbstand, wiederholung } from "./partie-gemeinsam-ki.ts";

export type GemeinsamMission = "geleit" | "durchbruch2";
export type GemeinsamRolle = "geleitschutz" | "partner";
export const G_ROLLEN: readonly GemeinsamRolle[] = ["geleitschutz", "partner"];
/** Reihenfolge der Auswertung je Zug: der Partner (ggf. U-Boot mit eigenen Minen) zuerst, der Geleitschutz danach. */
const REIHENFOLGE: readonly GemeinsamRolle[] = ["partner", "geleitschutz"];

export interface GemeinsamOptionen {
  seed: string;
  stufe: Difficulty;
  schauplatz: TheaterKey;
  mission: GemeinsamMission;
}

/** Befehl eines Spielers: Schiffsbefehle (mit `datenlink`) und – nur Geleitschutz – Fla-Schirm für den Partner. */
export interface GemeinsamBefehl {
  orders: Orders;
  schirm?: boolean;
}

export interface GemeinsamZug {
  zug: number;
  befehle: Partial<Record<GemeinsamRolle, Orders>>;
  auto: GemeinsamRolle[]; // Frist abgelaufen: die KI hat das Schiff geführt
  schirm: boolean; // Geleitschutz hielt den Schirm (gewollt)
  schirmWirksam: boolean; // und der Partner lag in Reichweite
  link: boolean; // beide sendeten Datenlink: gemeinsames Lagebild
}

export interface GemeinsamEnde {
  erfuellt: "ganz" | "halb" | "nein" | null; // null = ohne Wertung
  sieg: boolean;
  grund: "ziel" | "versenkt" | "zeit" | "verloren" | "aufgabe" | "abbruch" | "regeln";
  aufgegeben?: GemeinsamRolle;
}

export interface GemeinsamStand {
  v: 1;
  art: "gemeinsam";
  regel: number;
  optionen: GemeinsamOptionen;
  phase: "ausruestung" | "laufend" | "beendet";
  zug: number;
  schiffe: Record<GemeinsamRolle, { cls: ShipClass; ausruestung: EquipKey[] } | null>;
  fahrten: Record<GemeinsamRolle, GameState>; // wahre Lage je Schiff – nie direkt an einen Spieler
  zuege: GemeinsamZug[];
  ende: GemeinsamEnde | null;
}

export function istGemeinsam(p: { art: string }): p is GemeinsamStand {
  return p.art === "gemeinsam";
}

/** Mission je Fahrt: Geleitschutz fährt den Auftrag (Geleit mit Versorger bzw. Durchbruch), der Partner bricht durch. */
function missionen(o: GemeinsamOptionen): { geleitschutz: MissionKey; partner: MissionKey } {
  const durch: MissionKey = o.schauplatz === "offen" ? "sperrlinie" : "durchbruch";
  return { geleitschutz: o.mission === "geleit" ? "geleit" : durch, partner: durch };
}

export function erlaubteSchiffe(o: Pick<GemeinsamOptionen, "mission">, rolle: GemeinsamRolle): ShipClass[] {
  const G = PARTIE.gemeinsam;
  return rolle === "geleitschutz" ? [...G.geleitschutz] : o.mission === "geleit" ? [...G.partnerGeleit] : [...G.partnerDurchbruch];
}

/** Startfeld des Partners: Wasser neben dem Startfeld (südlichstes, dann westlichstes). */
function partnerStart(s: GameState): Hex {
  const m = s.map;
  const opts = neighbors(m.start).filter((h) => inBounds(m, h) && isWater(m, h)).sort((a, b) => b.r - a.r || a.c - b.c);
  return opts[0] ?? m.start;
}

export function neueGemeinsam(o: GemeinsamOptionen, R: Rules = RULES): GemeinsamStand {
  if (!PARTIE.gemeinsam.schauplaetze.includes(o.schauplatz)) throw new Error("Schauplatz ist für Partien nicht vorgesehen.");
  if (o.mission !== "geleit" && o.mission !== "durchbruch2") throw new Error("Mission ist für Partien nicht vorgesehen.");
  const mi = missionen(o);
  const base = newScenario({ seed: o.seed, difficulty: o.stufe, shipClass: "korvette", theater: o.schauplatz, mission: mi.geleitschutz }, R);
  const intro = { turn: 0, level: "info" as const, text: "Gemeinsam: Zwei Schiffe gegen die KI-Küste. Die Küste führt für jedes Schiff eine eigene Kette; mit Datenlink seht ihr ein gemeinsames Lagebild." };
  base.messages = [...base.messages, intro];
  const partner: GameState = structuredClone(base);
  partner.mission = mi.partner;
  partner.objective = emptyObjective(mi.partner, R);
  partner.escort = null;
  partner.ship = newShip("korvette", partnerStart(base), R);
  partner.turns = base.turns;
  partner.marks = partner.marks.filter((m) => m.source !== "ziel");
  return { v: 1, art: "gemeinsam", regel: partieRegelVersion(R.version), optionen: { ...o }, phase: "ausruestung", zug: 1, schiffe: { geleitschutz: null, partner: null }, fahrten: { geleitschutz: base, partner }, zuege: [], ende: null };
}

/** Schiff und Ausrüstung einer Rolle; sobald beide gewählt haben, läuft die Partie. */
export function waehleGemeinsamSchiff(g: GemeinsamStand, rolle: GemeinsamRolle, cls: ShipClass, ausruestung: EquipKey[], R: Rules = RULES): GemeinsamStand {
  if (g.phase !== "ausruestung") throw new Error("Schiffswahl ist gerade nicht möglich.");
  if (g.schiffe[rolle]) throw new Error("Du hast dein Schiff schon gewählt.");
  if (!erlaubteSchiffe(g.optionen, rolle).includes(cls)) throw new Error("Dieses Schiff ist für diese Rolle nicht vorgesehen.");
  const s = structuredClone(g.fahrten[rolle]);
  s.ship = newShip(cls, s.ship.pos, R);
  let next = applyEquipment(s, ausruestung, R);
  if (cls === "uboot" && !next.layer && next.theater !== "offen") {
    next.layer = chance(makeRng(`${g.optionen.seed}#schicht`), R.theaters[next.theater ?? "sund"].layer);
    next.brief = [...next.brief, next.layer ? "Sprungschicht vorhanden: unter ihr hört Überwasser-Sonar schlechter (Akustik −2)." : "Keine Sprungschicht: das Wasser ist gut durchmischt."];
  }
  next = { ...next, messages: [...next.messages, { turn: 0, level: "info", text: rolle === "geleitschutz" ? "Du fährst den Geleitschutz: Mit dem Fla-Schirm schützt du den Partner, wenn er höchstens 2 Hex entfernt ist." : "Du fährst als Partner. Der Geleitschutz kann dich mit seinen Fla-FK schützen, wenn ihr höchstens 2 Hex auseinander liegt." }] };
  const schiffe = { ...g.schiffe, [rolle]: { cls, ausruestung: [...next.ship.equipment] } };
  const fahrten = { ...g.fahrten, [rolle]: next };
  return { ...g, schiffe, fahrten, phase: schiffe.geleitschutz && schiffe.partner ? "laufend" : "ausruestung" };
}

/** Wer muss in diesem Zug noch Befehle geben? (Ein Schiff am Ziel oder versenkt wartet.) */
export function aktiveRollen(g: GemeinsamStand): GemeinsamRolle[] {
  if (g.phase !== "laufend") return [];
  return G_ROLLEN.filter((r) => g.fahrten[r].status === "laufend");
}

/** Befehle eines Spielers prüfen. null = gültig. */
export function checkGemeinsamBefehl(g: GemeinsamStand, rolle: GemeinsamRolle, b: GemeinsamBefehl, R: Rules = RULES): string | null {
  if (g.phase !== "laufend") return "Die Partie läuft nicht.";
  const s = g.fahrten[rolle];
  if (s.status !== "laufend") return "Dein Schiff ist nicht mehr in Fahrt.";
  if (b.schirm !== undefined && rolle !== "geleitschutz") return "Den Fla-Schirm hält nur der Geleitschutz.";
  if (b.orders.datenlink && s.ship.cls === "uboot" && (b.orders.depth ?? s.ship.depth) === "tief") return "Datenlink nur mit Mast: auf Sehrohrtiefe oder aufgetaucht.";
  return validateOrders(s, b.orders, R);
}

/** Einen Zug auswerten. Fehlt ein Befehl (Frist), führt die KI das Schiff. */
export function zugGemeinsam(g: GemeinsamStand, eingabe: Partial<Record<GemeinsamRolle, GemeinsamBefehl | null>>, R: Rules = RULES): GemeinsamStand {
  if (g.phase !== "laufend") throw new Error("Die Partie läuft nicht.");
  const aktiv = REIHENFOLGE.filter((r) => g.fahrten[r].status === "laufend");
  const orders: Partial<Record<GemeinsamRolle, Orders>> = {};
  const auto: GemeinsamRolle[] = [];
  for (const r of aktiv) {
    const e = eingabe[r];
    if (e) {
      const err = checkGemeinsamBefehl(g, r, e, R);
      if (err) throw new Error(err);
      orders[r] = structuredClone(e.orders);
    } else {
      orders[r] = partnerKI(g.fahrten[r], R);
      auto.push(r);
    }
  }
  const beide = aktiv.length === 2;
  const schirm = beide && (eingabe.geleitschutz?.schirm ?? true);
  const schirmWirksam = schirm && schirmAbstand(g.fahrten.geleitschutz, g.fahrten.partner, orders.geleitschutz as Orders, orders.partner as Orders) <= PARTIE.gemeinsam.schirm && orders.partner?.waffe?.art !== "fla";
  const link = beide && aktiv.every((r) => !!orders[r]?.datenlink);
  const fahrten = { ...g.fahrten };
  let eo: EnemyOrders | null = null;
  aktiv.forEach((r, i) => {
    const s = structuredClone(fahrten[r]);
    const first = aktiv[0] as GemeinsamRolle;
    if (i > 0) s.threats = structuredClone(fahrten[first].threats);
    let o = orders[r] as Orders;
    if (i > 0 && validateOrders(s, o, R)) o = { ...o, waffe: null, gunTarget: null }; // Ziel im ersten Teil vergangen
    const ctrl = i === 0 ? gemeinsamerGegner(aktiv.slice(1).map((x) => fahrten[x]), (x) => (eo = x)) : wiederholung(eo);
    // Fla-Schirm: die Fla-FK des Geleitschutzes stehen dem Partner zur Verfügung (erst die eigenen, dann die geliehenen)
    const own = s.ship.flaFk;
    const geleit = fahrten.geleitschutz;
    const reserve = orders.geleitschutz?.waffe?.art === "fla" ? 1 : 0;
    const lent = r === "partner" && schirmWirksam ? Math.max(0, geleit.ship.flaFk - reserve) : 0;
    s.ship.flaFk = own + lent;
    const next = resolveTurn(s, o, R, ctrl);
    if (lent) {
      const used = own + lent - next.ship.flaFk;
      const ownUsed = Math.min(own, used);
      next.ship.flaFk = own - ownUsed;
      fahrten.geleitschutz = { ...geleit, ship: { ...geleit.ship, flaFk: geleit.ship.flaFk - (used - ownUsed) } };
    }
    fahrten[r] = next;
  });
  const last = fahrten[aktiv[aktiv.length - 1] as GemeinsamRolle];
  for (const r of G_ROLLEN) if (fahrten[r] !== last) fahrten[r] = { ...fahrten[r], threats: structuredClone(last.threats) };
  const zug: GemeinsamZug = { zug: g.zug, befehle: orders, auto, schirm, schirmWirksam, link };
  const next: GemeinsamStand = { ...g, fahrten, zuege: [...g.zuege, zug], zug: g.zug + 1 };
  const ende = endeAus(next);
  return ende ? { ...next, zug: g.zug, phase: "beendet", ende } : next;
}

/** Ende, sobald kein Schiff mehr fährt: ganz = beide am Ziel; halb = einer (Durchbruch zu zweit: Sieg mit halber
 *  Wertung; Geleit: gescheitert, beide müssen ankommen). */
function endeAus(g: GemeinsamStand): GemeinsamEnde | null {
  if (G_ROLLEN.some((r) => g.fahrten[r].status === "laufend")) return null;
  const ok = G_ROLLEN.filter((r) => g.fahrten[r].status === "durchbruch").length;
  const erfuellt = ok === 2 ? "ganz" : ok === 1 ? "halb" : "nein";
  const sieg = erfuellt === "ganz" || (erfuellt === "halb" && g.optionen.mission === "durchbruch2");
  const st = G_ROLLEN.map((r) => g.fahrten[r].status);
  const grund = sieg ? "ziel" : st.includes("verloren") ? "verloren" : st.includes("versenkt") ? "versenkt" : "zeit";
  return { erfuellt, sieg, grund };
}

/** Aufgabe (3 verpasste Züge oder freiwillig): die Partie endet für beide ohne Sieg. */
export function aufgebenGemeinsam(g: GemeinsamStand, rolle: GemeinsamRolle): GemeinsamStand {
  if (g.phase === "beendet") return g;
  return { ...g, phase: "beendet", ende: { erfuellt: "nein", sieg: false, grund: "aufgabe", aufgegeben: rolle } };
}

/** Abbruch ohne Wertung (Admin, Regeländerung). */
export function abbrechenGemeinsam(g: GemeinsamStand, grund: "abbruch" | "regeln" = "abbruch"): GemeinsamStand {
  if (g.phase === "beendet") return g;
  return { ...g, phase: "beendet", ende: { erfuellt: null, sieg: false, grund } };
}

/** Partie aus Seed, Schiffen und allen Befehlen neu rechnen. */
export function nachrechnenGemeinsam(g: GemeinsamStand, R: Rules = RULES): GemeinsamStand {
  let q = neueGemeinsam(g.optionen, R);
  for (const r of G_ROLLEN) {
    const sch = g.schiffe[r];
    if (sch) q = waehleGemeinsamSchiff(q, r, sch.cls, sch.ausruestung, R);
  }
  for (const z of g.zuege) {
    if (q.phase !== "laufend") break;
    const e: Partial<Record<GemeinsamRolle, GemeinsamBefehl | null>> = {};
    for (const r of G_ROLLEN) {
      const o = z.befehle[r];
      e[r] = o && !z.auto.includes(r) ? { orders: o, ...(r === "geleitschutz" ? { schirm: z.schirm } : {}) } : null;
    }
    q = zugGemeinsam(q, e, R);
  }
  if (g.ende && (g.ende.grund === "aufgabe" || g.ende.grund === "abbruch" || g.ende.grund === "regeln") && q.phase !== "beendet")
    q = g.ende.grund === "aufgabe" ? aufgebenGemeinsam(q, g.ende.aufgegeben as GemeinsamRolle) : abbrechenGemeinsam(q, g.ende.grund);
  return q;
}

export function gleicherVerlaufGemeinsam(a: GemeinsamStand, b: GemeinsamStand): boolean {
  const strip = (g: GemeinsamStand) => JSON.stringify({ f: G_ROLLEN.map((r) => ({ ...g.fahrten[r], version: 0 })), phase: g.phase, ende: g.ende, zug: g.zug });
  return strip(a) === strip(b);
}
