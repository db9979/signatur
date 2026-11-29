// Einstellungen aus der Umgebung. Geheimnisse kommen nur aus der Umgebung (.env neben dem Repo), nie aus dem Repo.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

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
  trustProxy: boolean; // X-Forwarded-For auswerten (hinter dem Reverse-Proxy des Pi)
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

export function loadConfig(env: NodeJS.ProcessEnv = process.env, over: Partial<Config> = {}): Config {
  const publicUrl = (env.PUBLIC_URL ?? "http://localhost:8081").replace(/\/+$/, "");
  const mode = env.MAIL_MODE === "datei" || env.MAIL_MODE === "aus" ? env.MAIL_MODE : "smtp";
  const secret = env.APP_SECRET && env.APP_SECRET.length >= 8 ? env.APP_SECRET : null;
  const base: Config = {
    port: Number(env.PORT ?? 8081),
    host: env.HOST ?? "0.0.0.0",
    dataDir: resolve(env.DATA_DIR ?? "data"),
    staticDir: resolve(env.STATIC_DIR ?? new URL("../../signatur/dist", import.meta.url).pathname),
    publicUrl,
    appSecret: secret,
    adminEmail: env.ADMIN_EMAIL ? env.ADMIN_EMAIL.trim().toLowerCase() : null,
    mailMode: mode,
    trustProxy: env.TRUST_PROXY === "1" || env.TRUST_PROXY === "true",
    cookieSecure: env.COOKIE_SECURE ? env.COOKIE_SECURE !== "0" : publicUrl.startsWith("https://"),
    version: env.APP_VERSION ?? rootVersion(),
    jobs: env.JOBS !== "0",
    testHilfen: env.TEST_HILFEN === "1",
  };
  return { ...base, ...over };
}
