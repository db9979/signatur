// Spieldateien ausliefern (ersetzt nginx): Cache-Kopfzeilen wie bisher – gehashte Teile unter /assets/ ein Jahr,
// Service Worker, Vorabliste, Manifest und Einstieg immer frisch; unbekannte Pfade bekommen index.html (Einzelseite).
// Textdateien werden einmal gzip-komprimiert im Speicher gehalten.
import type { IncomingMessage, ServerResponse } from "node:http";
import { readFileSync, statSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".pdf": "application/pdf",
};
const GZIP = new Set([".html", ".js", ".mjs", ".css", ".json", ".webmanifest", ".svg", ".txt"]);

interface Entry {
  body: Buffer;
  gz: Buffer | null;
  type: string;
  mtime: number;
}

export class StaticFiles {
  private cache = new Map<string, Entry>();
  private root: string;
  constructor(root: string) {
    this.root = root;
  }

  private load(rel: string): Entry | null {
    const file = normalize(join(this.root, rel));
    if (!file.startsWith(normalize(this.root) + sep) && file !== normalize(this.root)) return null;
    let st;
    try {
      st = statSync(file);
    } catch {
      return null;
    }
    if (!st.isFile()) return null;
    const hit = this.cache.get(file);
    if (hit && hit.mtime === st.mtimeMs) return hit;
    const ext = extname(file).toLowerCase();
    const body = readFileSync(file);
    const e: Entry = { body, gz: GZIP.has(ext) && body.length > 512 ? gzipSync(body) : null, type: TYPES[ext] ?? "application/octet-stream", mtime: st.mtimeMs };
    this.cache.set(file, e);
    return e;
  }

  cacheControl(path: string): string {
    if (path.startsWith("/assets/")) return "public, max-age=31536000, immutable";
    return "no-cache";
  }

  /** true, wenn beantwortet. */
  serve(req: IncomingMessage, res: ServerResponse, path: string): boolean {
    let rel = path;
    try {
      rel = decodeURIComponent(path);
    } catch {
      return false;
    }
    if (rel.includes("\0")) return false;
    let e = rel.endsWith("/") ? null : this.load(rel);
    let served = rel;
    if (!e) {
      // Programmteile, die fehlen, nie durch index.html ersetzen (sonst lädt der Browser HTML als Skript)
      if (rel.startsWith("/assets/") || /\.(js|css|png|svg|woff2?|json|webmanifest|pdf)$/.test(rel)) return false;
      e = this.load("/index.html");
      served = "/index.html";
      if (!e) return false;
    }
    res.setHeader("Content-Type", e.type);
    res.setHeader("Cache-Control", this.cacheControl(served === "/index.html" ? "/" : rel));
    res.setHeader("Vary", "Accept-Encoding");
    const gz = e.gz && /\bgzip\b/.test(String(req.headers["accept-encoding"] ?? ""));
    const body = gz ? (e.gz as Buffer) : e.body;
    if (gz) res.setHeader("Content-Encoding", "gzip");
    res.setHeader("Content-Length", body.length);
    res.statusCode = 200;
    res.end(req.method === "HEAD" ? undefined : body);
    return true;
  }

  /** SHA-256 (Base64) aller eingebetteten Skripte in index.html – für die Inhaltsrichtlinie statt 'unsafe-inline'. */
  inlineScriptHashes(): string[] {
    const e = this.load("/index.html");
    if (!e) return [];
    const html = e.body.toString("utf8");
    const out: string[] = [];
    for (const m of html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi)) {
      if (/\ssrc\s*=/i.test(m[1] ?? "")) continue;
      out.push(createHash("sha256").update(m[2] ?? "", "utf8").digest("base64"));
    }
    return out;
  }

  version(): string | null {
    const e = this.load("/version");
    return e ? e.body.toString("utf8").trim() : null;
  }
}
