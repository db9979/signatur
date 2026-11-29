// Spielstand und Einstellungen im Browser (localStorage). Kein Server.
import type { GameState } from "./core.ts";
import { RULES } from "./core.ts";

export type Theme = "system" | "light" | "dark";

export interface Settings {
  teaching: boolean; // Lehrmodus, standardmäßig aus
  theme: Theme;
  sound: boolean; // Töne (WebAudio); klingen erst nach der ersten Berührung
  vibration: boolean; // Vibration, wo das Gerät sie kann
  introSeen: boolean; // Einführung gesehen oder übersprungen
}

const SETTINGS_KEY = "signatur.einstellungen.v1";
const GAME_KEY = "signatur.stand.v1";

export const DEFAULT_SETTINGS: Settings = { teaching: false, theme: "system", sound: true, vibration: true, introSeen: false };

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") as Partial<Settings>;
    return {
      teaching: raw.teaching === true,
      theme: raw.theme === "light" || raw.theme === "dark" ? raw.theme : "system",
      sound: raw.sound !== false,
      vibration: raw.vibration !== false,
      introSeen: raw.introSeen === true,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* Speicher voll oder gesperrt: Einstellungen gelten nur für diese Sitzung */
  }
}

export function applyTheme(theme: Theme): void {
  const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
}

/** Hinweis, wenn ein alter Spielstand verworfen wurde (Regelversion älter als die laufende). */
let discarded: string | null = null;

export function discardNotice(): string | null {
  return discarded;
}

export function noteDiscarded(what: string, version: unknown): void {
  const v = typeof version === "number" ? ` (Regelversion ${version})` : "";
  discarded = `${what}${v} passte nicht mehr zu den Regeln (Version ${RULES.version}) und wurde verworfen.`;
}

/** Gespeicherte Fahrt laden; alte oder beschädigte Stände werden verworfen (mit Hinweis). */
export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(GAME_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    if (s.version !== RULES.version || !s.map || !Array.isArray(s.log)) {
      noteDiscarded("Die gespeicherte Fahrt", s?.version);
      localStorage.removeItem(GAME_KEY);
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

export function saveGame(s: GameState | null): void {
  try {
    if (s) localStorage.setItem(GAME_KEY, JSON.stringify(s));
    else localStorage.removeItem(GAME_KEY);
  } catch {
    /* ohne Speicher läuft die Fahrt trotzdem weiter */
  }
}

const WORDS = ["Nebel", "Brandung", "Kimm", "Lotung", "Möwe", "Tide", "Riff", "Bake", "Dünung", "Leuchtfeuer", "Sog", "Fahrwasser"];

export function randomSeed(): string {
  const w = WORDS[Math.floor(Math.random() * WORDS.length)] as string;
  return `${w}-${Math.floor(100 + Math.random() * 900)}`;
}
