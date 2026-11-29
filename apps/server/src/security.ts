// Kryptografie und Schutz: Passwort-Hash (scrypt), Zufallsschlüssel, Signaturen (HMAC), Verschlüsselung des
// SMTP-Passworts (AES-256-GCM mit einem aus APP_SECRET abgeleiteten Schlüssel), Ratenbegrenzung im Speicher.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

function scryptAsync(pw: string, salt: Buffer, N: number, r: number, p: number, keylen: number): Promise<Buffer> {
  return new Promise((res, rej) => scrypt(pw.normalize("NFKC"), salt, keylen, { N, r, p, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? rej(e) : res(k))));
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

/** Vergleichs-Hash für unbekannte Konten, damit Anmeldeversuche gleich lange dauern. */
export const DUMMY_HASH = "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$" + Buffer.alloc(64).toString("base64url");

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

/** Einladungscode: 6 Zeichen ohne verwechselbare Zeichen (0/O, 1/I/L). */
export function inviteCode(): string {
  const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const b = randomBytes(6);
  return [...b].map((x) => A[x % A.length]).join("");
}

function keyFrom(secret: string): Buffer {
  return createHash("sha256").update(`signatur/smtp/${secret}`).digest();
}

export function encryptSecret(secret: string, plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", keyFrom(secret), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1.${iv.toString("base64url")}.${c.getAuthTag().toString("base64url")}.${enc.toString("base64url")}`;
}

export function decryptSecret(secret: string, box: string): string | null {
  try {
    const [v, iv, tag, enc] = box.split(".");
    if (v !== "v1" || !iv || !tag || enc === undefined) return null;
    const d = createDecipheriv("aes-256-gcm", keyFrom(secret), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(enc, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Feste Fenster je Schlüssel (z. B. „anmelden:1.2.3.4“). Liefert die Wartezeit in Sekunden oder 0. */
export class RateLimiter {
  private hits = new Map<string, { n: number; until: number }>();
  private now: () => number;
  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  take(key: string, max: number, windowMs: number): number {
    const t = this.now();
    const h = this.hits.get(key);
    if (!h || h.until <= t) {
      this.hits.set(key, { n: 1, until: t + windowMs });
      if (this.hits.size > 50000) this.sweep(t);
      return 0;
    }
    if (h.n >= max) return Math.ceil((h.until - t) / 1000);
    h.n++;
    return 0;
  }

  reset(): void {
    this.hits.clear();
  }

  private sweep(t: number): void {
    for (const [k, v] of this.hits) if (v.until <= t) this.hits.delete(k);
  }
}
