// Schlanker HTTP-Rahmen über node:http: Routen mit Parametern, JSON-Körper mit Größengrenze, Cookies,
// Sicherheitskopfzeilen und CSRF-Schutz (Origin-Prüfung plus eigene Kopfzeile, dazu SameSite-Cookie).
import type { IncomingMessage, ServerResponse } from "node:http";

export class HttpError extends Error {
  status: number;
  extra?: Record<string, unknown>;
  constructor(status: number, message: string, extra?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export interface Req {
  raw: IncomingMessage;
  method: string;
  path: string;
  query: URLSearchParams;
  params: Record<string, string>;
  ip: string;
  cookies: Record<string, string>;
  body: unknown;
}

export interface Res {
  raw: ServerResponse;
  status: number;
  headers: Record<string, string | string[]>;
  cookie(name: string, value: string, opts: { maxAge?: number; secure: boolean }): void;
}

export type Handler = (req: Req, res: Res) => Promise<unknown> | unknown;

interface Route {
  method: string;
  parts: string[];
  handler: Handler;
  opts: RouteOpts;
}

export interface RouteOpts {
  limit?: number; // Höchstgröße des Körpers in Byte (Standard 16 KB)
  csrfFree?: boolean; // signierte Links (Abmelden aus der Mail)
}

export class Router {
  private routes: Route[] = [];

  add(method: string, path: string, handler: Handler, opts: RouteOpts = {}): void {
    this.routes.push({ method, parts: path.split("/").filter(Boolean), handler, opts });
  }
  get(p: string, h: Handler, o?: RouteOpts) {
    this.add("GET", p, h, o);
  }
  post(p: string, h: Handler, o?: RouteOpts) {
    this.add("POST", p, h, o);
  }
  put(p: string, h: Handler, o?: RouteOpts) {
    this.add("PUT", p, h, o);
  }
  delete(p: string, h: Handler, o?: RouteOpts) {
    this.add("DELETE", p, h, o);
  }

  match(method: string, path: string): { route: Route; params: Record<string, string> } | "method" | null {
    const segs = path.split("/").filter(Boolean);
    let wrongMethod = false;
    for (const r of this.routes) {
      if (r.parts.length !== segs.length) continue;
      const params: Record<string, string> = {};
      let ok = true;
      for (let i = 0; i < segs.length; i++) {
        const p = r.parts[i] as string;
        const s = segs[i] as string;
        if (p.startsWith(":")) {
          try {
            params[p.slice(1)] = decodeURIComponent(s);
          } catch {
            ok = false;
          }
        } else if (p !== s) ok = false;
        if (!ok) break;
      }
      if (!ok) continue;
      if (r.method !== method && !(method === "HEAD" && r.method === "GET")) {
        wrongMethod = true;
        continue;
      }
      return { route: r, params };
    }
    return wrongMethod ? "method" : null;
  }
}

export function parseCookies(h: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!h) return out;
  for (const part of h.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k && !(k in out)) {
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  }
  return out;
}

/** Verschachtelungstiefe eines JSON-Texts (außerhalb von Zeichenketten), ohne ihn zu parsen. */
export function jsonDepth(text: string, limit = 64): number {
  let d = 0;
  let max = 0;
  let inStr = false;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (inStr) {
      if (c === 92) i++; // Backslash: nächstes Zeichen überspringen
      else if (c === 34) inStr = false;
    } else if (c === 34) inStr = true;
    else if (c === 123 || c === 91) {
      if (++d > max) max = d;
      if (max > limit) return max;
    } else if (c === 125 || c === 93) d--;
  }
  return max;
}

/** JSON-Körper lesen: zu tief verschachtelt oder kaputt → 400 (nie ein Stacktrace). */
export function parseJsonBody(text: string): unknown {
  if (jsonDepth(text) > 32) throw new HttpError(400, "Anfrage zu tief verschachtelt.");
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "Ungültiges JSON.");
  }
}

export function readBody(raw: IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const len = Number(raw.headers["content-length"] ?? 0);
    if (len > limit) {
      reject(new HttpError(413, "Anfrage zu groß."));
      raw.resume();
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    raw.on("data", (c: Buffer) => {
      size += c.length;
      if (size > limit) {
        reject(new HttpError(413, "Anfrage zu groß."));
        raw.destroy();
        return;
      }
      chunks.push(c);
    });
    raw.on("end", () => resolve(Buffer.concat(chunks)));
    raw.on("error", reject);
  });
}

/** CSRF: Änderungen nur mit eigener Kopfzeile (erzwingt bei fremden Seiten einen CORS-Vorabtest, den wir nie erlauben)
 *  und, falls der Browser einen Origin schickt, nur vom eigenen Ursprung. */
export function checkCsrf(raw: IncomingMessage, publicUrl: string): void {
  if (raw.headers["x-signatur"] !== "1") throw new HttpError(403, "Anfrage abgewiesen (Herkunft).");
  const origin = raw.headers.origin;
  if (!origin || origin === "null") return;
  const host = raw.headers.host ?? "";
  let ok = false;
  try {
    ok = origin === new URL(publicUrl).origin || new URL(origin).host === host;
  } catch {
    ok = false;
  }
  if (!ok) throw new HttpError(403, "Anfrage abgewiesen (Herkunft).");
}

/** Inhaltsrichtlinie: Skripte nur von der eigenen Herkunft und eingebettete Skripte nur mit bekanntem Hash
 *  (aus index.html beim Start berechnet), kein 'unsafe-inline' für Skripte. */
export function buildCsp(scriptHashes: string[] = []): string {
  const scripts = ["'self'", ...scriptHashes.map((h) => `'sha256-${h}'`)].join(" ");
  return `default-src 'self'; script-src ${scripts}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`;
}

export const CSP = buildCsp();

export function securityHeaders(res: ServerResponse, https: boolean, csp: string = CSP): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("Content-Security-Policy", csp);
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  if (https) res.setHeader("Strict-Transport-Security", "max-age=15552000");
}

export function sendJson(res: ServerResponse, status: number, data: unknown): void {
  const body = JSON.stringify(data);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Length", Buffer.byteLength(body));
  res.end(body);
}

export function makeRes(raw: ServerResponse): Res {
  const cookies: string[] = [];
  return {
    raw,
    status: 200,
    headers: {},
    cookie(name, value, opts) {
      const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly", "SameSite=Lax"];
      if (opts.secure) parts.push("Secure");
      if (opts.maxAge !== undefined) parts.push(`Max-Age=${opts.maxAge}`);
      cookies.push(parts.join("; "));
      raw.setHeader("Set-Cookie", cookies);
    },
  };
}

// Eingaben prüfen
export function obj(b: unknown): Record<string, unknown> {
  if (!b || typeof b !== "object" || Array.isArray(b)) throw new HttpError(400, "Ungültige Anfrage.");
  return b as Record<string, unknown>;
}

export function str(o: Record<string, unknown>, k: string, max: number, min = 0): string {
  const v = o[k];
  if (typeof v !== "string") throw new HttpError(400, `Feld „${k}“ fehlt.`);
  const s = v.trim();
  if (s.length < min || s.length > max) throw new HttpError(400, `Feld „${k}“ hat eine ungültige Länge.`);
  return s;
}

export function int(v: unknown, min: number, max: number, name: string): number {
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `Ungültiger Wert für „${name}“.`);
  return n;
}
