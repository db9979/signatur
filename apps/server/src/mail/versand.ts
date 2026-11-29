// Mailversand: SMTP über nodemailer (Einstellungen im Admin-Bereich, Passwort verschlüsselt mit APP_SECRET) oder im
// Testbetrieb als Datei im Volume. Ohne APP_SECRET wird nichts verschickt. Jeder Versuch landet im Protokoll.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import nodemailer from "nodemailer";
import type { Config } from "../config.ts";
import { kvGet, kvSet, type DB } from "../db.ts";
import { decryptSecret, encryptSecret, hmac, safeEqual } from "../security.ts";
import type { RenderedMail } from "./layout.ts";
import type { NotifyKind } from "../prefs.ts";

export type Security = "tls" | "starttls" | "keine";

export interface SmtpSettings {
  host: string;
  port: number;
  security: Security;
  user: string;
  passBox: string | null; // verschlüsselt
  from: string; // z. B. „Signatur <signatur@example.org>“
}

export interface SmtpPublic extends Omit<SmtpSettings, "passBox"> {
  hasPassword: boolean;
}

export interface OutMail {
  to: string;
  userId: number | null;
  kind: string;
  mail: RenderedMail;
  unsubscribeUrl: string;
}

const EMPTY: SmtpSettings = { host: "", port: 587, security: "starttls", user: "", passBox: null, from: "" };

export type UnsubKind = NotifyKind | "alle";

export class Mailer {
  private pending = new Set<Promise<unknown>>();
  sent: OutMail[] = []; // nur im Testbetrieb (datei) gefüllt, die letzten 50

  private db: DB;
  private cfg: Config;
  private signKey: string;
  constructor(db: DB, cfg: Config, signKey: string) {
    this.db = db;
    this.cfg = cfg;
    this.signKey = signKey;
  }

  settings(): SmtpSettings {
    try {
      const raw = kvGet(this.db, "smtp");
      return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<SmtpSettings>) } : EMPTY;
    } catch {
      return EMPTY;
    }
  }

  publicSettings(): SmtpPublic {
    const { passBox, ...rest } = this.settings();
    return { ...rest, hasPassword: !!passBox };
  }

  /** Passwort: undefined = unverändert, "" = löschen, sonst neu verschlüsseln. */
  saveSettings(s: Omit<SmtpSettings, "passBox">, password: string | undefined): void {
    const cur = this.settings();
    let passBox = cur.passBox;
    if (password === "") passBox = null;
    else if (password !== undefined) {
      if (!this.cfg.appSecret) throw new Error("Ohne APP_SECRET kann kein Passwort gespeichert werden.");
      passBox = encryptSecret(this.cfg.appSecret, password);
    }
    kvSet(this.db, "smtp", JSON.stringify({ ...s, passBox }));
  }

  /** Grund, warum gerade nicht verschickt werden kann, oder null. */
  blocked(): string | null {
    if (this.cfg.mailMode === "aus") return "Mailversand ist abgeschaltet (MAIL_MODE=aus).";
    if (!this.cfg.appSecret) return "APP_SECRET fehlt oder ist zu schwach (mindestens 32 Zeichen) – ohne ihn wird keine Mail verschickt.";
    if (this.cfg.mailMode === "smtp") {
      const s = this.settings();
      if (!s.host || !s.from) return "SMTP ist noch nicht eingerichtet (Admin-Bereich → E-Mail).";
    }
    return null;
  }

  unsubscribeUrl(userId: number, kind: UnsubKind): string {
    return `${this.cfg.publicUrl}/api/abmelden?u=${userId}&a=${kind}&s=${this.unsubSig(userId, kind)}`;
  }

  unsubSig(userId: number, kind: string): string {
    return hmac(this.signKey, `abmelden|${userId}|${kind}`).slice(0, 32);
  }

  checkUnsub(userId: number, kind: string, sig: string): boolean {
    return safeEqual(this.unsubSig(userId, kind), sig);
  }

  /** Im Hintergrund verschicken; Fehler landen im Protokoll. */
  queue(m: OutMail): void {
    const p = this.send(m).finally(() => this.pending.delete(p));
    this.pending.add(p);
  }

  async idle(): Promise<void> {
    while (this.pending.size) await Promise.allSettled([...this.pending]);
  }

  async send(m: OutMail): Promise<{ ok: boolean; error?: string }> {
    const block = this.blocked();
    if (block) {
      this.log(m, false, block);
      return { ok: false, error: block };
    }
    try {
      if (this.cfg.mailMode === "datei") this.toFile(m);
      else await this.smtp(m);
      this.log(m, true, null);
      return { ok: true };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      this.log(m, false, msg.slice(0, 500));
      return { ok: false, error: msg };
    }
  }

  private headers(m: OutMail): Record<string, string> {
    if (m.kind === "betrieb") return { "Auto-Submitted": "auto-generated" }; // Meldungen an den Betreiber: nichts abzubestellen
    return { "List-Unsubscribe": `<${m.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click", "Auto-Submitted": "auto-generated" };
  }

  private async smtp(m: OutMail): Promise<void> {
    const s = this.settings();
    const pass = s.passBox && this.cfg.appSecret ? decryptSecret(this.cfg.appSecret, s.passBox) : null;
    if (s.passBox && pass === null) throw new Error("SMTP-Passwort lässt sich nicht entschlüsseln (APP_SECRET geändert?).");
    const t = nodemailer.createTransport({
      host: s.host,
      port: s.port,
      secure: s.security === "tls",
      requireTLS: s.security === "starttls",
      ignoreTLS: s.security === "keine",
      auth: s.user ? { user: s.user, pass: pass ?? "" } : undefined,
      connectionTimeout: 15000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
    });
    try {
      await t.sendMail({ from: s.from, to: m.to, subject: m.mail.subject, text: m.mail.text, html: m.mail.html, headers: this.headers(m) });
    } finally {
      t.close();
    }
  }

  private toFile(m: OutMail): void {
    const dir = join(this.cfg.dataDir, "mails");
    mkdirSync(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const name = `${stamp}-${m.kind}-${m.to.replace(/[^a-z0-9@._-]/gi, "_")}`;
    writeFileSync(join(dir, `${name}.html`), m.mail.html);
    writeFileSync(join(dir, `${name}.txt`), `An: ${m.to}\nBetreff: ${m.mail.subject}\n${Object.entries(this.headers(m)).map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${m.mail.text}`);
    this.sent.push(m);
    if (this.sent.length > 50) this.sent.shift();
  }

  private log(m: OutMail, ok: boolean, error: string | null): void {
    this.db.prepare("INSERT INTO mail_log(at, user_id, to_addr, kind, subject, ok, error) VALUES(?,?,?,?,?,?,?)").run(Date.now(), m.userId, m.to, m.kind, m.mail.subject, ok ? 1 : 0, error);
    this.db.prepare("DELETE FROM mail_log WHERE id <= (SELECT id FROM mail_log ORDER BY id DESC LIMIT 1 OFFSET 1000)").run();
  }
}
