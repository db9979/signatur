// Kryptografie und Schutz: Passwort-Hash (scrypt), Zufallsschlüssel, Signaturen (HMAC), Verschlüsselung des
// SMTP-Passworts (AES-256-GCM mit einem aus APP_SECRET abgeleiteten Schlüssel), Ratenbegrenzung im Speicher.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";

/** Kosten des Passwort-Hashs: N = 2^17 (rund 128 MB je Berechnung). Ältere Hashes werden beim Anmelden erneuert. */
export const SCRYPT_N = 131072;
const SCRYPT = { N: SCRYPT_N, r: 8, p: 1, keylen: 64 };

/** Nur für die Tests: geringere Kosten, damit die vielen Testkonten schnell angelegt sind. */
export function setScryptCost(n: number): void {
  SCRYPT.N = n;
}

function scryptAsync(pw: string, salt: Buffer, N: number, r: number, p: number, keylen: number): Promise<Buffer> {
  if (!Number.isInteger(N) || N < 2 || N > 2 ** 20 || !Number.isInteger(r) || r < 1 || r > 32 || !Number.isInteger(p) || p < 1 || p > 4) return Promise.reject(new Error("Ungültige Hash-Parameter."));
  return new Promise((res, rej) => scrypt(pw.normalize("NFKC"), salt, keylen, { N, r, p, maxmem: 160 * N * r + 32 * 1024 * 1024 }, (e, k) => (e ? rej(e) : res(k))));
}

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const k = await scryptAsync(pw, salt, SCRYPT.N, SCRYPT.r, SCRYPT.p, SCRYPT.keylen);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64url")}$${k.toString("base64url")}`;
}

export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const want = Buffer.from(hash, "base64url");
  const k = await scryptAsync(pw, Buffer.from(salt, "base64url"), Number(n), Number(r), Number(p), want.length);
  return k.length === want.length && timingSafeEqual(k, want);
}

/** Muss der gespeicherte Hash mit den aktuellen Kosten neu berechnet werden? */
export function needsRehash(stored: string): boolean {
  const [alg, n, r] = stored.split("$");
  return alg !== "scrypt" || Number(n) < SCRYPT.N || Number(r) !== SCRYPT.r;
}

/** Vergleichs-Hash für unbekannte Konten, damit Anmeldeversuche gleich lange dauern (gleiche Kosten wie echte). */
export function dummyHash(): string {
  return `scrypt$${SCRYPT.N}$8$1$AAAAAAAAAAAAAAAAAAAAAA$` + Buffer.alloc(64).toString("base64url");
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

export function hmac(key: string, msg: string): string {
  return createHmac("sha256", key).update(msg).digest("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Einladungscode: 6 Zeichen ohne verwechselbare Zeichen (0/O, 1/I/L), gleichverteilt (ohne Modulo-Verzerrung). */
export function inviteCode(): string {
  const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => A[randomInt(A.length)]).join("");
}

function keyFrom(secret: string): Buffer {
  return createHash("sha256").update(`signatur/smtp/${secret}`).digest();
}

export function encryptSecret(secret: string, plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", keyFrom(secret), iv, { authTagLength: 16 });
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1.${iv.toString("base64url")}.${c.getAuthTag().toString("base64url")}.${enc.toString("base64url")}`;
}

export function decryptSecret(secret: string, box: string): string | null {
  try {
    const [v, iv, tag, enc] = box.split(".");
    if (v !== "v1" || !iv || !tag || enc === undefined) return null;
    const t = Buffer.from(tag, "base64url");
    if (t.length !== 16) return null; // nur volle Prüfsummen annehmen
    const d = createDecipheriv("aes-256-gcm", keyFrom(secret), Buffer.from(iv, "base64url"), { authTagLength: 16 });
    d.setAuthTag(t);
    return Buffer.concat([d.update(Buffer.from(enc, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Feste Fenster je Schlüssel (z. B. „anmelden:1.2.3.4“). Liefert die Wartezeit in Sekunden oder 0. Der Speicher hat
 *  eine Obergrenze: zuerst fallen abgelaufene Einträge weg, reicht das nicht, die ältesten. */
export class RateLimiter {
  private hits = new Map<string, { n: number; until: number }>();
  private now: () => number;
  readonly maxEntries: number;
  constructor(now: () => number = Date.now, maxEntries = 20000) {
    this.now = now;
    this.maxEntries = maxEntries;
  }

  take(key: string, max: number, windowMs: number): number {
    const t = this.now();
    const h = this.hits.get(key);
    if (!h || h.until <= t) {
      this.hits.delete(key); // neu einreihen: die Reihenfolge der Map entspricht dem Alter
      this.hits.set(key, { n: 1, until: t + windowMs });
      if (this.hits.size > this.maxEntries) this.sweep(t);
      return 0;
    }
    if (h.n >= max) return Math.ceil((h.until - t) / 1000);
    h.n++;
    return 0;
  }

  get size(): number {
    return this.hits.size;
  }

  reset(): void {
    this.hits.clear();
  }

  private sweep(t: number): void {
    for (const [k, v] of this.hits) if (v.until <= t) this.hits.delete(k);
    let over = this.hits.size - Math.floor(this.maxEntries * 0.9);
    for (const k of this.hits.keys()) {
      if (over-- <= 0) break;
      this.hits.delete(k);
    }
  }
}

/** Fehlversuche je Schlüssel mit steigender Verzögerung (Anmelden). Zählt im Fenster, Speicher mit Obergrenze. */
export class FailCounter {
  private fails = new Map<string, { n: number; until: number }>();
  private now: () => number;
  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  count(key: string): number {
    const f = this.fails.get(key);
    return f && f.until > this.now() ? f.n : 0;
  }

  /** Verzögerung in ms vor der Antwort: ab dem 3. Fehlversuch 0,5 s, dann jeweils doppelt, höchstens 8 s. */
  delay(key: string): number {
    const n = this.count(key);
    return n < 3 ? 0 : Math.min(8000, 500 * 2 ** (n - 3));
  }

  fail(key: string, windowMs: number): void {
    const t = this.now();
    const n = this.count(key) + 1;
    this.fails.delete(key);
    this.fails.set(key, { n, until: t + windowMs });
    if (this.fails.size > 20000) {
      let over = 2000;
      for (const k of this.fails.keys()) {
        if (over-- <= 0) break;
        this.fails.delete(k);
      }
    }
  }

  clear(key: string): void {
    this.fails.delete(key);
  }
}
