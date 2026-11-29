// Web-Push: VAPID-Schlüssel werden beim ersten Start erzeugt und im Volume abgelegt. Abos je Gerät; Versandbaustein
// für 0.6.0 („Du bist dran“, Erinnerung). In 0.5.0 nur der Testpush aus den Einstellungen.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isIP } from "node:net";
import webpush from "web-push";
import type { Config } from "./config.ts";
import type { DB } from "./db.ts";

export interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

export type PushSender = (sub: { endpoint: string; keys: { p256dh: string; auth: string } }, payload: string) => Promise<{ statusCode: number }>;

/** Bekannte Push-Dienste der Browser (Chrome/Edge über FCM, Firefox, Safari, Windows). Nur dorthin wird verschickt. */
const DIENSTE = [/^fcm\.googleapis\.com$/, /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /^([a-z0-9-]+\.)*notify\.windows\.com$/];
export const PUSH_TIMEOUT_MS = 10000;

/** Push-Endpunkt prüfen: https, Standardport, Hostname eines bekannten Dienstes (keine IP-Adressen, keine eigenen
 *  Server, keine Zugangsdaten in der Adresse). */
export function endpointErlaubt(endpoint: string): boolean {
  if (endpoint.length > 1000) return false;
  let u: URL;
  try {
    u = new URL(endpoint);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.port || u.username || u.password) return false;
  const host = u.hostname.toLowerCase();
  if (isIP(host.replace(/^\[|\]$/g, ""))) return false;
  return DIENSTE.some((re) => re.test(host));
}

export function loadVapid(dataDir: string): VapidKeys {
  const file = join(dataDir, "vapid.json");
  if (existsSync(file)) {
    const k = JSON.parse(readFileSync(file, "utf8")) as VapidKeys;
    if (k.publicKey && k.privateKey) return k;
  }
  const k = webpush.generateVAPIDKeys();
  writeFileSync(file, JSON.stringify(k, null, 2), { mode: 0o600 });
  return k;
}

export class Push {
  private sender: PushSender;
  private db: DB;
  readonly keys: VapidKeys;
  constructor(db: DB, cfg: Config, keys: VapidKeys, sender?: PushSender) {
    this.db = db;
    this.keys = keys;
    const subject = cfg.adminEmail ? `mailto:${cfg.adminEmail}` : cfg.publicUrl.startsWith("https://") ? cfg.publicUrl : "mailto:admin@localhost";
    this.sender =
      sender ??
      ((sub, payload) => webpush.sendNotification(sub, payload, { vapidDetails: { subject, publicKey: keys.publicKey, privateKey: keys.privateKey }, TTL: 3600 * 12, timeout: PUSH_TIMEOUT_MS }) as Promise<{ statusCode: number }>);
  }

  subscribe(userId: number, endpoint: string, p256dh: string, auth: string): void {
    this.db
      .prepare(
        `INSERT INTO push_subs(user_id, endpoint, p256dh, auth, created_at) VALUES(?,?,?,?,?)
         ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, failures = 0`,
      )
      .run(userId, endpoint, p256dh, auth, Date.now());
  }

  unsubscribe(userId: number, endpoint: string): void {
    this.db.prepare("DELETE FROM push_subs WHERE user_id = ? AND endpoint = ?").run(userId, endpoint);
  }

  count(userId: number): number {
    return Number((this.db.prepare("SELECT COUNT(*) n FROM push_subs WHERE user_id = ?").get(userId) as { n: number }).n);
  }

  /** An alle Geräte eines Spielers; abgelaufene Abos (404/410) werden gelöscht. Liefert die Zahl der Zustellungen. */
  async sendTo(userId: number, p: PushPayload): Promise<number> {
    const subs = this.db.prepare("SELECT id, endpoint, p256dh, auth FROM push_subs WHERE user_id = ?").all(userId) as { id: number; endpoint: string; p256dh: string; auth: string }[];
    let ok = 0;
    for (const s of subs) {
      if (!endpointErlaubt(s.endpoint)) {
        // Alt-Abo an einen unbekannten Dienst (vor 0.8.1 angenommen): nicht beliefern, entfernen
        this.db.prepare("DELETE FROM push_subs WHERE id = ?").run(s.id);
        continue;
      }
      try {
        await mitFrist(this.sender({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(p)), PUSH_TIMEOUT_MS + 2000);
        this.db.prepare("UPDATE push_subs SET last_ok = ?, failures = 0 WHERE id = ?").run(Date.now(), s.id);
        ok++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) this.db.prepare("DELETE FROM push_subs WHERE id = ?").run(s.id);
        else this.db.prepare("UPDATE push_subs SET failures = failures + 1 WHERE id = ?").run(s.id);
      }
    }
    this.db.prepare("DELETE FROM push_subs WHERE failures >= 10").run();
    return ok;
  }
}

/** Zusätzliche Frist um jeden Versand (falls der Versender selbst keine kennt). */
export function mitFrist<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([p, new Promise<T>((_, rej) => (t = setTimeout(() => rej(Object.assign(new Error("Zeitüberschreitung"), { statusCode: 0 })), ms)))]).finally(() => clearTimeout(t));
}
