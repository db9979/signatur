// Fehlerberichte (0.8.1): unbehandelte Fehler (window.onerror, unhandledrejection, React-Fehlergrenze) gehen an
// /api/fehler – ohne Personenbezug: Version, Bildschirm, gekürzter Fehlertext, Stack ohne Adressen, Abfragen und
// Seeds, Gerätetyp grob. Auch ohne Konto. Gleiche Fehler nur einmal je Sitzung, höchstens 5 Berichte je Sitzung.
declare const __APP_VERSION__: string;

export type Quelle = "fehler" | "versprechen" | "react";

export interface FehlerBericht {
  quelle: Quelle;
  message: string;
  stack: string;
  version: string;
  screen: string;
  geraet: "handy" | "tablet" | "pc";
}

const MAX_JE_SITZUNG = 5;
const gesehen = new Set<string>();
let gesendet = 0;
let letzter = 0;

/** Text ohne Adressen (nur Pfad), Abfragen, Mailadressen und lange Kennungen (Seeds, Tokens). */
export function bereinigen(s: string, max: number): string {
  return s
    .replace(/\b(?:https?|blob|chrome-extension|moz-extension|safari-web-extension):\/\/[^/\s)]*/gi, "")
    .replace(/[?#][^\s):]*/g, "")
    .replace(/[^\s@()<>]+@[^\s@()<>]+\.[a-z]{2,}/gi, "[Anschrift]")
    .replace(/\b(?=[A-Za-z0-9_-]{16,}\b)(?=[A-Za-z_-]*\d)[A-Za-z0-9_-]+\b/g, "[Kennung]")
    .slice(0, max);
}

export function geraet(breite: number, fingerbedienung: boolean): FehlerBericht["geraet"] {
  if (breite < 640) return "handy";
  if (fingerbedienung && breite < 1100) return "tablet";
  return "pc";
}

function bildschirm(): string {
  try {
    const sg = (history.state as { sg?: unknown } | null)?.sg;
    return typeof sg === "string" && /^[a-z-]{1,30}$/.test(sg) ? sg : "";
  } catch {
    return "";
  }
}

export function berichtAus(quelle: Quelle, e: unknown, umgebung: { breite: number; finger: boolean; screen: string }): FehlerBericht | null {
  const err = e instanceof Error ? e : null;
  const text = err ? `${err.name}: ${err.message}` : typeof e === "string" ? e : (() => { try { return JSON.stringify(e) ?? String(e); } catch { return String(e); } })();
  if (!text || /ResizeObserver loop/.test(text)) return null; // harmlose Browsermeldung
  return {
    quelle,
    message: bereinigen(text, 300),
    stack: bereinigen(err?.stack ?? "", 4000).split("\n").slice(0, 15).join("\n"),
    version: typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "?",
    screen: umgebung.screen,
    geraet: geraet(umgebung.breite, umgebung.finger),
  };
}

/** Bericht schicken (dedupliziert und gedrosselt); Fehler beim Senden selbst werden still verworfen. */
export function melden(quelle: Quelle, e: unknown, jetzt = Date.now()): boolean {
  if (typeof window === "undefined") return false;
  const b = berichtAus(quelle, e, { breite: window.innerWidth, finger: window.matchMedia?.("(pointer: coarse)").matches ?? false, screen: bildschirm() });
  if (!b) return false;
  const sig = `${b.quelle}|${b.message}|${b.stack.split("\n")[1] ?? ""}`;
  if (gesehen.has(sig) || gesendet >= MAX_JE_SITZUNG || jetzt - letzter < 2000) return false;
  gesehen.add(sig);
  gesendet++;
  letzter = jetzt;
  void fetch("/api/fehler", { method: "POST", credentials: "omit", keepalive: true, headers: { "X-Signatur": "1", "Content-Type": "application/json" }, body: JSON.stringify(b) }).catch(() => undefined);
  return true;
}

/** Einmal beim Start: globale Fehler und abgelehnte Versprechen melden. */
export function fehlerberichteEinrichten(): void {
  if (typeof window === "undefined") return;
  window.addEventListener("error", (ev) => {
    if (ev.error || ev.message) melden("fehler", ev.error ?? ev.message);
  });
  window.addEventListener("unhandledrejection", (ev) => melden("versprechen", ev.reason));
}

/** Nur für Tests: Zähler zurücksetzen. */
export function fehlerberichteZuruecksetzen(): void {
  gesehen.clear();
  gesendet = 0;
  letzter = 0;
}
