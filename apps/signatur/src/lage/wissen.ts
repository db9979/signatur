// Was der Spieler über die gegnerischen Ketten wissen kann – nur aus seinen eigenen Meldungen (ESM-Peilungen,
// abgefangene Funksprüche, Feuerleitradar, Anflüge, Aktivsonar). Gelesen werden die strukturierten Ereignisse
// (Message.event); die wahre Kette (state.sides, log.chains) wird nie gelesen.
import type { GameState, Message, MissionKey } from "../core.ts";
import { RULES } from "../core.ts";

/** hinweis = nur getastet (ESM hört einen Sender, kein Kontakt): grau, kein Gelb. */
export type WarnLevel = "hinweis" | "vorsicht" | "gefahr" | "anflug";
export type SideKey = "kueste" | "uboot";

export const LINKS = ["Erfassen", "Verfolgen", "Melden", "Zuweisen", "Wirkung"] as const;
export const LINK_SHORT = ["Erf.", "Verf.", "Meld.", "Zuw.", "Wirk."] as const;

export interface Evidence {
  stage: number; // 1…5, oder Obergrenze nach einem Eingriff (cap)
  cap?: boolean; // Eingriff des Spielers: Kette höchstens bis hierher
  soft?: boolean; // nur getastet: kein Kontakt, bloßer Hinweis
  bearing: number | null;
  text: string;
}

export interface SideKnowledge {
  side: SideKey;
  name: string;
  stage: number; // 0…5, vermuteter Stand
  sure: boolean; // durch eine Meldung in diesem Zug belegt
  lastSeen: number; // letzter Zug mit einem Hinweis (0 = nie)
  bearing: number | null; // jüngste bekannte Peilung dieser Seite
  evidence: Evidence[]; // Hinweise aus dem letzten Zug
  level: WarnLevel | null;
  soft: boolean; // Stand beruht nur auf „tastet“ (kein Kontakt)
  jump: string | null; // Erklärung eines Kettensprungs im letzten Zug
}

/** Hinweise einer einzelnen Meldung auf eine gegnerische Kette (nur über das strukturierte Ereignis). */
export function evidenceOf(m: Message): { side: SideKey; ev: Evidence } | null {
  const e = m.event;
  if (!e) return null;
  const b = e.peilung ?? null;
  const q = e.quelle;
  switch (e.art) {
    case "torpedo":
      // Gegnerische U-Boote haben eine eigene Kette; U-Jagd, Zerstörer und Flugzeuge melden an die Küste.
      return { side: q === "U-Boot" ? "uboot" : "kueste", ev: { stage: 5, bearing: b, text: q ? `Torpedo (${q})` : "Torpedo im Wasser" } };
    case "anflug":
      return { side: "kueste", ev: { stage: 5, bearing: b, text: q ? `Flugkörper (${q})` : "Flugkörper im Anflug" } };
    case "feuerleitung":
      return { side: "kueste", ev: { stage: 4, bearing: b, text: "Feuerleitradar hat dich" } };
    case "funkspruch":
      return { side: "kueste", ev: { stage: 3, bearing: null, text: "Meldung an einen Schützen abgefangen" } };
    case "verfolgung":
      return { side: "kueste", ev: { stage: 2, bearing: b, text: "Radar verfolgt dich" } };
    case "peilung":
      return { side: "kueste", ev: { stage: 1, bearing: b, text: q ? `${q} tastet in deiner Nähe` : "Sensor tastet in deiner Nähe" } };
    case "tastet":
      return { side: "kueste", ev: { stage: 1, soft: true, bearing: b, text: q ? `${q} tastet – kein Kontakt` : "Sensor tastet – kein Kontakt" } };
    case "kettensprung":
      if (e.kette === undefined) return null;
      return { side: q === "U-Boot" ? "uboot" : "kueste", ev: { stage: e.kette, bearing: b, text: m.text.replace(/^KETTE:\s*/, "") } };
    case "aktivsonar":
      return { side: "kueste", ev: { stage: 1, bearing: b, text: q ? `Aktivsonar (${q}) sucht dich` : "Aktivsonar sucht dich" } };
    case "verrat":
      // 0.7: eigener Waffeneinsatz – die Küste kennt deinen Ort (Stand aus der Meldung)
      if (e.kette === undefined) return null;
      return { side: "kueste", ev: { stage: e.kette, bearing: null, text: e.waffe === "mine" ? "Minenverdacht an deiner Mine" : "Dein Abschuss verriet dich" } };
    case "eigener_schuss":
      return e.waffe === "ujagd" && e.ok ? { side: "uboot", ev: { stage: 0, cap: true, bearing: null, text: "U-Boot versenkt" } } : null;
    case "kette":
      if (e.kette === undefined) return null;
      return { side: "kueste", ev: { stage: e.kette, cap: true, bearing: null, text: e.quelle === "Störsender" ? "Radarspur gestört" : m.text.replace(/[.:].*$/, "") } };
    default:
      return null;
  }
}

export function levelOf(stage: number, soft = false): WarnLevel | null {
  if (stage >= 5) return "anflug";
  if (stage === 1 && soft) return "hinweis";
  if (stage >= 2) return "gefahr";
  if (stage >= 1) return "vorsicht";
  return null;
}

type KnowState = Pick<GameState, "messages" | "marks" | "turn"> & { mission?: MissionKey };

/** Vermuteter Kettenstand je Seite nach Zug `upTo` (Standard: letzter gespielter Zug). */
export function knownChains(s: KnowState, upTo?: number): SideKnowledge[] {
  const last = upTo ?? s.turn - 1;
  const res: Record<SideKey, SideKnowledge> = {
    kueste: { side: "kueste", name: "Küste", stage: 0, sure: false, lastSeen: 0, bearing: null, evidence: [], level: null, soft: false, jump: null },
    uboot: { side: "uboot", name: "U-Boot", stage: 0, sure: false, lastSeen: 0, bearing: null, evidence: [], level: null, soft: false, jump: null },
  };
  // Abschütteln: Start mit bekannter Kette (der Fühlungshalter kreist über dir – steht im Auftrag)
  if (s.mission === "abschuetteln") {
    const k = res.kueste;
    k.stage = RULES.missions.abschuetteln.startChain;
    k.sure = true;
    k.evidence = [{ stage: k.stage, bearing: null, text: "Fühlungshalter kreist über dir" }];
  }
  for (let t = 1; t <= last; t++) {
    const byside: Record<SideKey, Evidence[]> = { kueste: [], uboot: [] };
    for (const m of s.messages) {
      if (m.turn !== t) continue;
      const e = evidenceOf(m);
      if (e) byside[e.side].push(e.ev);
    }
    for (const side of ["kueste", "uboot"] as SideKey[]) {
      const k = res[side];
      const evs = byside[side];
      // Ohne neuen Kontakt fällt eine Kette höchstens um eins je Zug; nach einem Abschuss bleibt die Feuerlösung stehen.
      let est = k.stage >= 5 ? 4 : Math.max(0, k.stage - 1);
      const caps = evs.filter((e) => e.cap);
      if (caps.length) est = Math.min(...caps.map((e) => e.stage));
      const hard = evs.filter((e) => !e.cap);
      const top = hard.length ? Math.max(...hard.map((e) => e.stage)) : 0;
      const firm = hard.filter((e) => !e.soft);
      k.sure = top > 0 && top >= est;
      k.soft = !firm.length && hard.length > 0 && (est <= 0 || k.soft);
      k.jump = evs.find((e) => !e.cap && !e.soft && e.text && evidenceIsJump(s, t, e))?.text ?? null;
      k.stage = Math.max(est, top);
      k.evidence = evs;
      if (evs.length) k.lastSeen = t;
      const b = evs.find((e) => e.bearing !== null)?.bearing;
      if (b !== undefined && b !== null) k.bearing = b;
    }
  }
  for (const k of Object.values(res)) k.level = levelOf(k.stage, k.soft);
  return [res.kueste, res.uboot];
}

/** Stammt ein Hinweis aus einer Kettensprung-Meldung dieses Zugs? */
function evidenceIsJump(s: KnowState, t: number, e: Evidence): boolean {
  return s.messages.some((m) => m.turn === t && m.event?.art === "kettensprung" && m.event.kette === e.stage);
}

/** Soll die Zeile einer Seite angezeigt werden? Küste immer, U-Boot nur bei Verdacht oder Hinweis. */
export function sideRelevant(k: SideKnowledge, s: Pick<GameState, "marks">): boolean {
  if (k.side === "kueste") return true;
  return k.lastSeen > 0 || s.marks.some((m) => m.kind === "uboot" && !m.variant);
}

/** Meldungen einer Ereignisart in einem Zug (Spielersicht). */
export function eventsOf(s: Pick<GameState, "messages">, turn: number, art: NonNullable<Message["event"]>["art"]): Message[] {
  return s.messages.filter((m) => m.turn === turn && m.event?.art === art);
}
