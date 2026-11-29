// Einstellungen aus der Umgebung. Geheimnisse kommen nur aus der Umgebung (.env neben dem Repo), nie aus dem Repo.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseTrustProxy, type TrustProxy } from "./netz.ts";

export type MailMode = "smtp" | "datei" | "aus";

export interface Config {
  port: number;
  host: string;
  dataDir: string;
  staticDir: string;
  publicUrl: string; // ohne Schrägstrich am Ende
  appSecret: string | null; // verschlüsselt das SMTP-Passwort; ohne: kein Mailversand
  adminEmail: string | null;
  mailMode: MailMode; // smtp: echter Versand; datei: Mails als Datei im Volume (Testbetrieb); aus: nie
  trustProxy: TrustProxy; // X-Forwarded-For nur von diesen Adressen auswerten (Reverse-Proxy)
  warnings: string[]; // Hinweise für das Startprotokoll (schwacher APP_SECRET, Altwert TRUST_PROXY=1 …)
  spieldatenBudget: number; // anonyme Spieldaten: höchstens so viele Datensätze je Tag insgesamt
  dbWarnMb: number; // Überwachung: Warnung ab dieser Datenbankgröße
  cookieSecure: boolean;
  version: string;
  jobs: boolean; // Sicherung und Wochenrückblick im Hintergrund
  testHilfen: boolean; // nur Testbetrieb: Uhr vorstellen (Fristen der Partien prüfen)
}

function rootVersion(): string {
  try {
    const p = JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8")) as { version?: string };
    return p.version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

function posInt(v: string | undefined, dflt: number): number {
  const n = Number(v);
  return v && Number.isInteger(n) && n > 0 ? n : dflt;
}

/** Platzhalter aus .env.example und offensichtliche Beispielwerte werden nie als Geheimnis angenommen. */
const PLATZHALTER = /bitte|ersetzen|change.?me|example|beispiel|geheim|secret|passwor[dt]|^x+$|^(.)\1+$/i;

/** APP_SECRET: mindestens 32 Zeichen und kein Platzhalter, sonst kein Mailversand (mit Hinweis im Protokoll). */
export function checkSecret(v: string | undefined, warnings: string[]): string | null {
  const s = (v ?? "").trim();
  if (!s) return null;
  if (s.length < 32) {
    warnings.push(`APP_SECRET ist zu kurz (${s.length} Zeichen, nötig sind mindestens 32) – es werden keine Mails verschickt. Neu erzeugen: openssl rand -base64 32`);
    return null;
  }
  if (PLATZHALTER.test(s)) {
    warnings.push("APP_SECRET ist noch der Platzhalter oder ein Beispielwert – es werden keine Mails verschickt. Neu erzeugen: openssl rand -base64 32");
    return null;
  }
  return s;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env, over: Partial<Config> = {}): Config {
  const publicUrl = (env.PUBLIC_URL ?? "http://localhost:8081").replace(/\/+$/, "");
  const mode = env.MAIL_MODE === "datei" || env.MAIL_MODE === "aus" ? env.MAIL_MODE : "smtp";
  const warnings: string[] = [];
  const secret = checkSecret(env.APP_SECRET, warnings);
  const trustProxy = parseTrustProxy(env.TRUST_PROXY);
  if (trustProxy.mode === "alle") warnings.push("TRUST_PROXY=1 vertraut X-Forwarded-For von jeder Gegenstelle – bitte die Adresse des Reverse-Proxys eintragen (TRUST_PROXY=192.168.x.y).");
  if (trustProxy.invalid.length) warnings.push(`TRUST_PROXY: ungültige Einträge ignoriert: ${trustProxy.invalid.join(", ")}`);
  const base: Config = {
    port: Number(env.PORT ?? 8081),
    host: env.HOST ?? "0.0.0.0",
    dataDir: resolve(env.DATA_DIR ?? "data"),
    staticDir: resolve(env.STATIC_DIR ?? new URL("../../signatur/dist", import.meta.url).pathname),
    publicUrl,
    appSecret: secret,
    adminEmail: env.ADMIN_EMAIL ? env.ADMIN_EMAIL.trim().toLowerCase() : null,
    mailMode: mode,
    trustProxy,
    warnings,
    spieldatenBudget: posInt(env.SPIELDATEN_TAGESBUDGET, 5000),
    dbWarnMb: posInt(env.DB_WARN_MB, 500),
    cookieSecure: env.COOKIE_SECURE ? env.COOKIE_SECURE !== "0" : publicUrl.startsWith("https://"),
    version: env.APP_VERSION ?? rootVersion(),
    jobs: env.JOBS !== "0",
    testHilfen: env.TEST_HILFEN === "1",
  };
  return { ...base, ...over };
}
