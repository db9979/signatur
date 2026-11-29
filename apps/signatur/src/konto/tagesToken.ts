// Start-Token der Tagesfahrt (0.8.1): Beim Auslaufen einer Tagesfahrt holt das Spiel – angemeldet und online – ein
// signiertes Token vom Server. Nur eine Fahrt mit dem ersten Token des Tages zählt für die Tagesliste. Ohne Konto oder
// offline bleibt die Tagesfahrt spielbar; eingereicht zählt sie dann nur für die Bestwerte.
import { useEffect } from "react";
import type { GameState } from "../core.ts";
import { post } from "./api.ts";

const KEY = "signatur.starttoken.v1";

type Ablage = Record<string, string>; // Datum der Tagesfahrt → Token

function lesen(): Ablage {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Ablage) : {};
  } catch {
    return {};
  }
}

function schreiben(a: Ablage): void {
  try {
    // nur die letzten Tage behalten
    const keep = Object.keys(a).sort().slice(-3);
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(keep.map((k) => [k, a[k] as string]))));
  } catch {
    /* Speicher voll oder gesperrt: ohne Token weiter */
  }
}

export function tagesToken(day: string): string | null {
  return lesen()[day] ?? null;
}

/** Neue Tagesfahrt begonnen: altes Token dieses Tages verwerfen (der neue Versuch holt beim Auslaufen ein eigenes). */
export function tagesTokenVergessen(day: string): void {
  const a = lesen();
  if (!(day in a)) return;
  delete a[day];
  schreiben(a);
}

const laufend = new Set<string>();

/** Token holen, falls für diesen Tag noch keins vorliegt (ohne Anmeldung oder offline: still ohne). */
export async function tagesTokenHolen(day: string): Promise<void> {
  if (tagesToken(day) || laufend.has(day)) return;
  laufend.add(day);
  try {
    const r = await post<{ token: string; day: string }>("/api/fahrten/start", { art: "tages" });
    if (r.day === day && typeof r.token === "string") schreiben({ ...lesen(), [day]: r.token });
  } catch {
    /* nicht angemeldet oder offline */
  } finally {
    laufend.delete(day);
  }
}

/** In der App: sobald eine Tagesfahrt ausläuft (Ausrüstung gewählt), das Token holen. */
export function useTagesToken(game: GameState | null, angemeldet: boolean): void {
  const day = game?.daily ?? null;
  const ready = !!game && game.equipped && game.status === "laufend";
  useEffect(() => {
    if (day && ready && angemeldet) void tagesTokenHolen(day);
  }, [day, ready, angemeldet]);
}

/** Warum eine Tagesfahrt nicht für die Tagesliste zählt (Antwort des Servers). */
export function tageslisteGrund(g: string | undefined): string {
  if (g === "ohne") return "Diese Tagesfahrt wurde ohne Anmeldung oder offline begonnen und zählt deshalb nicht für die Tagesliste, aber für die Bestwerte.";
  if (g === "wiederholt") return "Für die Tagesliste zählt nur dein erster Versuch des Tages; diese Fahrt zählt für die Bestwerte.";
  if (g === "benutzt") return "Für diesen Versuch wurde schon eine Fahrt gewertet; diese zählt für die Bestwerte.";
  return "Diese Fahrt zählt nicht für die Tagesliste, aber für die Bestwerte.";
}
