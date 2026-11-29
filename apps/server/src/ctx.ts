// Gemeinsamer Zustand aller Routen.
import type { Config } from "./config.ts";
import type { DB } from "./db.ts";
import type { Mailer } from "./mail/versand.ts";
import type { Push } from "./push.ts";
import type { FailCounter, RateLimiter } from "./security.ts";

/** Zustand der Hintergrundläufe für die Überwachung (nur im Speicher). */
export interface Laufzustand {
  fristenOk: number | null; // letzter fehlerfreier Lauf der Partie-Fristen
  fristenFehler: { at: number; text: string } | null;
  fristenStart: number | null; // läuft gerade seit …
}

export interface Ctx {
  cfg: Config;
  db: DB;
  limiter: RateLimiter;
  fails: FailCounter; // Fehlversuche beim Anmelden (steigende Verzögerung)
  mailer: Mailer;
  signKey: string; // signiert Abmelde-Links und Start-Token (aus APP_SECRET abgeleitet oder zufällig im Volume)
  push: Push;
  now: () => number;
  log: (msg: string) => void;
  lauf: Laufzustand;
  startedAt: number;
  proxySeen?: { remote: string; at: number; trusted: boolean }; // letzte Anfrage mit X-Forwarded-For (Admin „Betrieb“)
  testUhr?: { vor: (ms: number) => void }; // nur mit TEST_HILFEN: Uhr vorstellen
}
