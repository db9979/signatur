// Was der Spieler über die gegnerischen Ketten wissen kann – nur aus seinen eigenen Meldungen (ESM-Peilungen,
// abgefangene Funksprüche, Feuerleitradar, Anflüge). Die wahre Kette (state.sides, log.chains) wird nie gelesen.
import type { GameState, Message } from "../core.ts";

export type WarnLevel = "vorsicht" | "gefahr" | "anflug";
export type SideKey = "kueste" | "uboot";

export const LINKS = ["Erfassen", "Verfolgen", "Melden", "Zuweisen", "Wirkung"] as const;
export const LINK_SHORT = ["Erf.", "Verf.", "Meld.", "Zuw.", "Wirk."] as const;

export interface Evidence {
  stage: number; // 1…5, oder Obergrenze nach einem Eingriff (cap)
  cap?: boolean; // Eingriff des Spielers: Kette höchstens bis hierher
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
}

const NUM = /auf (\d{3})|Peilung (\d{3})/;

function bearingOf(text: string): number | null {
  const m = NUM.exec(text);
  const v = m?.[1] ?? m?.[2];
  return v === undefined ? null : Number(v);
}

/** Hinweise einer einzelnen Meldung auf eine gegnerische Kette. */
export function evidenceOf(m: Message): { side: SideKey; ev: Evidence } | null {
  const t = m.text;
  const b = bearingOf(t);
  if (/TORPEDO!/.test(t)) return { side: "uboot", ev: { stage: 5, bearing: b, text: "Torpedo im Wasser" } };
  if (/ANFLUG!/.test(t)) return { side: "kueste", ev: { stage: 5, bearing: b, text: "Flugkörper im Anflug" } };
  if (/Feuerleitradar/.test(t)) return { side: "kueste", ev: { stage: 4, bearing: b, text: "Feuerleitradar hat dich" } };
  if (/Funkspruch abgefangen/.test(t)) return { side: "kueste", ev: { stage: 3, bearing: null, text: "Meldung an einen Schützen abgefangen" } };
  if (/auf Verfolgung/.test(t)) return { side: "kueste", ev: { stage: 2, bearing: b, text: "Radar verfolgt dich" } };
  if (/Radar auf \d{3} tastet|Flugzeugradar|Navigationsradar eines Schnellboots/.test(t))
    return { side: "kueste", ev: { stage: 1, bearing: b, text: "Sensor tastet in deiner Nähe" } };
  if (/Haken geschlagen/.test(t)) return { side: "kueste", ev: { stage: 2, cap: true, bearing: null, text: "Haken: Meldung ungültig" } };
  if (/Feuerlösung verloren/.test(t)) return { side: "kueste", ev: { stage: 3, cap: true, bearing: null, text: "Feuerlösung gebrochen" } };
  const jam = /Störsender: Radarspur gestört, Kette fällt auf (\d)/.exec(t);
  if (jam) return { side: "kueste", ev: { stage: Number(jam[1]), cap: true, bearing: null, text: "Radarspur gestört" } };
  return null;
}

export function levelOf(stage: number): WarnLevel | null {
  if (stage >= 5) return "anflug";
  if (stage >= 2) return "gefahr";
  if (stage >= 1) return "vorsicht";
  return null;
}

/** Vermuteter Kettenstand je Seite nach Zug `upTo` (Standard: letzter gespielter Zug). */
export function knownChains(s: Pick<GameState, "messages" | "marks" | "turn">, upTo?: number): SideKnowledge[] {
  const last = upTo ?? s.turn - 1;
  const res: Record<SideKey, SideKnowledge> = {
    kueste: { side: "kueste", name: "Küste", stage: 0, sure: false, lastSeen: 0, bearing: null, evidence: [], level: null },
    uboot: { side: "uboot", name: "U-Boot", stage: 0, sure: false, lastSeen: 0, bearing: null, evidence: [], level: null },
  };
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
      k.sure = top > 0 && top >= est;
      k.stage = Math.max(est, top);
      k.evidence = evs;
      if (evs.length) k.lastSeen = t;
      const b = evs.find((e) => e.bearing !== null)?.bearing;
      if (b !== undefined && b !== null) k.bearing = b;
    }
  }
  for (const k of Object.values(res)) k.level = levelOf(k.stage);
  return [res.kueste, res.uboot];
}

/** Soll die Zeile einer Seite angezeigt werden? Küste immer, U-Boot nur bei Verdacht oder Hinweis. */
export function sideRelevant(k: SideKnowledge, s: Pick<GameState, "marks">): boolean {
  if (k.side === "kueste") return true;
  return k.lastSeen > 0 || s.marks.some((m) => m.kind === "uboot");
}
