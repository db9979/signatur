// Partien „Jäger gegen Gejagten“ über den Server (Briefwechsel). Der Server rechnet; jede Antwort enthält nur die
// eigene Sicht. Ohne Konto und Netz gibt es keine Partien – Solo bleibt davon unberührt.
import type { Aufstellung, Difficulty, Env, EquipKey, GameMap, GameState, Hex, JaegerBefehle, JaegerSicht, Orders, PartieWertung, Rolle, ShipClass, TheaterKey } from "../core.ts";
import { get, post } from "./api.ts";

export type PartieStatus = "offen" | "laufend" | "beendet" | "abgelehnt" | "abgelaufen" | "zurueckgezogen";

export interface PartieEintrag {
  id: number;
  status: PartieStatus;
  phase: string;
  rolle: Rolle;
  gegner: string | null;
  stufe: Difficulty;
  schauplatz: TheaterKey;
  frist: number;
  fristEnde: number | null;
  zug: number;
  amZug: boolean;
  ergebnis: "sieg" | "niederlage" | "ohne" | null;
  punkte: number | null;
  code: string | null;
  eingeladen: boolean;
  revancheVon: number | null;
  aktualisiert: number;
}

export interface Nachbesprechung {
  sieger: Rolle | null;
  grund: "ziel" | "versenkt" | "zeit" | "aufgabe" | "abbruch" | "regeln" | null;
  aufgegeben: Rolle | null;
  wertung: PartieWertung;
  spiel: GameState;
  jaeger: JaegerSicht;
  aufstellung: Aufstellung | null;
  schiff: { cls: ShipClass; ausruestung: EquipKey[] } | null;
  schein: { zug: number; text: string }[];
  zuege: { zug: number; jaeger: string[]; autoGejagt: boolean; autoJaeger: boolean }[];
  beendet: number | null;
}

export interface PartieAnsicht {
  id: number;
  status: PartieStatus;
  phase: "einladung" | "aufstellung" | "ausruestung" | "laufend" | "beendet";
  rolle: Rolle;
  gegner: string | null;
  stufe: Difficulty;
  schauplatz: TheaterKey;
  frist: number;
  fristEnde: number | null;
  verpasst: number;
  zug: number;
  amZug: boolean;
  abgegeben: boolean;
  eigeneBefehle: Orders | JaegerBefehle | null;
  schiff?: ShipClass | null;
  revancheVon: number | null;
  revanche: { id: number; status: string; code: string | null; vonMir: boolean } | null;
  einladung: { code: string; ablauf: number; link: string } | null;
  regel: { punkte: number; bp: number; kosten: Record<string, number>; feuerAbKette: number };
  aufstellung?: { map: GameMap; start: Hex; zuege: number; env: Env };
  jaeger?: JaegerSicht;
  lage?: GameState;
  ende?: Nachbesprechung;
}

export interface EinladungInfo {
  id: number;
  von: string | null;
  eigene: boolean;
  fuerMich: boolean;
  offen: boolean;
  rolle: Rolle;
  stufe: Difficulty;
  schauplatz: TheaterKey;
  frist: number;
  ablauf: number;
  revanche: boolean;
}

export interface NeuePartie {
  gegner?: string;
  stufe: Difficulty;
  frist: 1 | 12 | 24 | 72;
  rolle: Rolle | "zufall";
  schauplatz: TheaterKey | "zufall";
}

export interface BestenEintrag {
  name: string;
  partien: number;
  siege: number;
  punkte: number;
  bester: number;
}

export const partien = {
  liste: () => get<{ partien: PartieEintrag[]; laufend: number }>("/api/partien"),
  neu: (p: NeuePartie) => post<{ id: number; code: string; link: string }>("/api/partien", p),
  ansicht: (id: number) => get<PartieAnsicht>(`/api/partien/${id}`),
  aufstellung: (id: number, a: Aufstellung) => post(`/api/partien/${id}/aufstellung`, { aufstellung: a }),
  schiff: (id: number, cls: ShipClass, ausruestung: EquipKey[]) => post(`/api/partien/${id}/schiff`, { cls, ausruestung }),
  befehle: (id: number, zug: number, befehle: Orders | JaegerBefehle) => post<{ ausgewertet: boolean }>(`/api/partien/${id}/befehle`, { zug, befehle }),
  aufgeben: (id: number) => post(`/api/partien/${id}/aufgeben`),
  zurueckziehen: (id: number) => post(`/api/partien/${id}/zurueckziehen`),
  revanche: (id: number) => post<{ id: number; code: string | null }>(`/api/partien/${id}/revanche`),
  einladung: (code: string) => get<EinladungInfo>(`/api/einladung/${encodeURIComponent(code)}`),
  annehmen: (code: string) => post<{ id: number }>(`/api/einladung/${encodeURIComponent(code)}/annehmen`),
  ablehnen: (code: string) => post(`/api/einladung/${encodeURIComponent(code)}/ablehnen`),
  bestenliste: (rolle: Rolle) => get<{ rolle: Rolle; eintraege: BestenEintrag[] }>(`/api/partien/bestenliste?rolle=${rolle}`),
};

export const ROLLEN_NAME: Record<Rolle, string> = { jaeger: "Jäger", gejagter: "Gejagter" };
export const STUFEN_NAME: Record<Difficulty, string> = { leicht: "Leicht", normal: "Normal", schwer: "Schwer" };

/** Frist lesbar: „noch 5 h“, „noch 40 min“, „abgelaufen“. */
export function fristRest(ende: number | null, now = Date.now()): string {
  if (!ende) return "";
  const ms = ende - now;
  if (ms <= 0) return "Frist abgelaufen";
  const h = Math.floor(ms / 3600000);
  if (h >= 48) return `noch ${Math.round(h / 24)} Tage`;
  if (h >= 1) return `noch ${h} h`;
  return `noch ${Math.max(1, Math.round(ms / 60000))} min`;
}
