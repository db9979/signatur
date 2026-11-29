// Gemeinsamer Zustand aller Routen.
import type { Config } from "./config.ts";
import type { DB } from "./db.ts";
import type { Mailer } from "./mail/versand.ts";
import type { Push } from "./push.ts";
import type { RateLimiter } from "./security.ts";

export interface Ctx {
  cfg: Config;
  db: DB;
  limiter: RateLimiter;
  mailer: Mailer;
  push: Push;
  now: () => number;
  log: (msg: string) => void;
  testUhr?: { vor: (ms: number) => void }; // nur mit TEST_HILFEN: Uhr vorstellen
}
