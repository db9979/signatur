// Zusammenbau: Datenbank, Mailversand, Push, Routen, Spieldateien. `createApp` liefert den HTTP-Server (für main.ts
// und die Tests) samt Kontext.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "./config.ts";
import type { Ctx } from "./ctx.ts";
import { openDb } from "./db.ts";
import { buildCsp, checkCsrf, HttpError, makeRes, parseCookies, parseJsonBody, readBody, Router, securityHeaders, sendJson, type Req } from "./http.ts";
import { clientIp, isTrusted, plainIp, rateKey } from "./netz.ts";
import { COOKIE, LEGACY_COOKIE, SESSION_DAYS } from "./auth.ts";
import { Mailer } from "./mail/versand.ts";
import { loadVapid, Push, type PushSender } from "./push.ts";
import { FailCounter, RateLimiter, randomToken } from "./security.ts";
import { StaticFiles } from "./static.ts";
import { kontoRoutes } from "./konto.ts";
import { fahrtenRoutes } from "./fahrten.ts";
import { freundeRoutes } from "./freunde.ts";
import { adminRoutes } from "./admin.ts";
import { pushRoutes } from "./notify.ts";
import { abgleichRoutes } from "./abgleich.ts";
import { spieldatenRoutes } from "./spieldaten.ts";
import { partienRoutes } from "./partien/routen.ts";
import { fehlerRoutes } from "./betrieb/fehler.ts";
import { checkRules } from "./partien/ablauf.ts";

export interface AppOptions {
  dbFile?: string; // Standard: <dataDir>/signatur.db
  now?: () => number;
  pushSender?: PushSender;
  log?: (msg: string) => void;
}

/** Signier-Schlüssel (Abmelde-Links): aus APP_SECRET abgeleitet, sonst einmal zufällig im Volume. */
function signingKey(cfg: Config): string {
  if (cfg.appSecret) return `signatur/sign/${cfg.appSecret}`;
  const f = join(cfg.dataDir, "sign.key");
  if (existsSync(f)) return readFileSync(f, "utf8").trim();
  const k = randomToken(32);
  writeFileSync(f, k, { mode: 0o600 });
  return k;
}

export function createApp(cfg: Config, opts: AppOptions = {}): { server: Server; ctx: Ctx; close: () => void } {
  mkdirSync(cfg.dataDir, { recursive: true });
  const db = openDb(opts.dbFile ?? join(cfg.dataDir, "signatur.db"));
  let offset = 0; // Test-Hilfe: vorgestellte Uhr (nur mit TEST_HILFEN=1)
  const clock = opts.now ?? Date.now;
  const log = opts.log ?? ((m: string) => console.log(`[signatur] ${new Date().toISOString()} ${m}`));
  const signKey = signingKey(cfg);
  const ctx: Ctx = {
    cfg,
    db,
    signKey,
    limiter: new RateLimiter(opts.now),
    fails: new FailCounter(opts.now),
    lauf: { fristenOk: null, fristenFehler: null, fristenStart: null },
    startedAt: Date.now(), // echte Uhr (Überwachung der Hintergrundläufe)
    mailer: new Mailer(db, cfg, signKey),
    push: new Push(db, cfg, loadVapid(cfg.dataDir), opts.pushSender),
    now: () => clock() + offset,
    log,
    ...(cfg.testHilfen ? { testUhr: { vor: (ms: number) => void (offset += ms) } } : {}),
  };
  const router = new Router();
  kontoRoutes(router, ctx);
  fahrtenRoutes(router, ctx);
  freundeRoutes(router, ctx);
  pushRoutes(router, ctx);
  adminRoutes(router, ctx);
  abgleichRoutes(router, ctx);
  spieldatenRoutes(router, ctx);
  partienRoutes(router, ctx);
  fehlerRoutes(router, ctx);
  checkRules(ctx);
  const files = new StaticFiles(cfg.staticDir);
  const https = cfg.publicUrl.startsWith("https://");
  const csp = buildCsp(files.inlineScriptHashes());
  // Hinweis, wenn eine nicht eingetragene Gegenstelle X-Forwarded-For schickt (je Adresse einmal, höchstens 5)
  const hinted = new Set<string>();
  const proxyHint = (remote: string) => {
    ctx.proxySeen = { remote, at: ctx.now(), trusted: false };
    if (hinted.has(remote) || hinted.size >= 5 || cfg.trustProxy.mode === "aus") return;
    hinted.add(remote);
    log(`Hinweis: X-Forwarded-For von ${remote} ignoriert (nicht in TRUST_PROXY). Ist das der Reverse-Proxy (oder die Docker-Brücke davor), bitte in TRUST_PROXY eintragen.`);
  };
  /** Sitzungs-Cookie auf den Namen mit „__Host-“ umstellen (nur bei HTTPS): alte Sitzungen bleiben gültig. */
  const migrateCookie = (req: Req, res: ReturnType<typeof makeRes>) => {
    if (!cfg.cookieSecure || req.cookies[COOKIE] || !req.cookies[LEGACY_COOKIE]) return;
    req.cookies[COOKIE] = req.cookies[LEGACY_COOKIE] as string;
    res.cookie(COOKIE, req.cookies[LEGACY_COOKIE] as string, { maxAge: SESSION_DAYS * 86400, secure: true });
    res.cookie(LEGACY_COOKIE, "", { maxAge: 0, secure: true });
  };

  async function api(raw: IncomingMessage, out: ServerResponse, path: string, url: URL): Promise<void> {
    const method = raw.method ?? "GET";
    const m = router.match(method, path);
    if (m === null) throw new HttpError(404, "Unbekannte Schnittstelle.");
    if (m === "method") throw new HttpError(405, "Methode nicht erlaubt.");
    const write = method !== "GET" && method !== "HEAD";
    if (write && !m.route.opts.csrfFree) checkCsrf(raw, cfg.publicUrl);
    let body: unknown = undefined;
    if (write && m.route.opts.csrfFree) {
      await readBody(raw, 4096); // Inhalt (z. B. „List-Unsubscribe=One-Click“) wird nicht gebraucht
      body = {};
    } else if (write) {
      const buf = await readBody(raw, m.route.opts.limit ?? 16 * 1024);
      if (buf.length) {
        if (!String(raw.headers["content-type"] ?? "").startsWith("application/json")) throw new HttpError(415, "Bitte JSON schicken.");
        body = parseJsonBody(buf.toString("utf8"));
      } else body = {};
    }
    const req: Req = { raw, method, path, query: url.searchParams, params: m.params, ip: rateKey(clientIp(raw, cfg.trustProxy, proxyHint)), cookies: parseCookies(raw.headers.cookie), body };
    const res = makeRes(out);
    migrateCookie(req, res);
    if (raw.headers["x-forwarded-for"] && isTrusted(cfg.trustProxy, plainIp(raw.socket.remoteAddress ?? ""))) ctx.proxySeen = { remote: plainIp(raw.socket.remoteAddress ?? ""), at: ctx.now(), trusted: true };
    const result = await m.route.handler(req, res);
    if (typeof result === "string") {
      out.statusCode = res.status;
      for (const [k, v] of Object.entries(res.headers)) out.setHeader(k, v);
      out.setHeader("Cache-Control", "no-store");
      out.end(result);
    } else sendJson(out, res.status, result ?? { ok: true });
  }

  const server = createServer(async (raw, out) => {
    securityHeaders(out, https, csp);
    let url: URL;
    try {
      url = new URL(raw.url ?? "/", "http://x");
    } catch {
      out.statusCode = 400;
      out.end();
      return;
    }
    const path = url.pathname;
    try {
      if (path === "/healthz") {
        let ok = true;
        try {
          db.prepare("SELECT 1").get();
        } catch {
          ok = false;
        }
        out.statusCode = ok ? 200 : 503;
        out.setHeader("Content-Type", "text/plain");
        out.setHeader("Cache-Control", "no-cache");
        out.end(ok ? "ok\n" : "datenbank\n");
        return;
      }
      if (path === "/version") {
        out.setHeader("Content-Type", "text/plain; charset=utf-8");
        out.setHeader("Cache-Control", "no-cache");
        out.end(`${files.version() ?? cfg.version}\n`);
        return;
      }
      if (path === "/api" || path.startsWith("/api/")) {
        await api(raw, out, path, url);
        return;
      }
      if (raw.method !== "GET" && raw.method !== "HEAD") throw new HttpError(405, "Methode nicht erlaubt.");
      if (!files.serve(raw, out, path)) {
        out.statusCode = 404;
        out.setHeader("Content-Type", "text/plain; charset=utf-8");
        out.end("Nicht gefunden\n");
      }
    } catch (e) {
      if (out.headersSent) {
        out.end();
        return;
      }
      if (e instanceof HttpError) {
        if (e.extra?.retryAfter) out.setHeader("Retry-After", String(e.extra.retryAfter));
        sendJson(out, e.status, { error: e.message, ...(e.extra ?? {}) });
      } else {
        // Gekürzt: ein Fehler soll das Protokoll nicht fluten
        log(`Fehler bei ${raw.method} ${path}: ${String((e as Error).stack ?? e).split("\n").slice(0, 8).join("\n").slice(0, 2000)}`);
        sendJson(out, 500, { error: "Interner Fehler." });
      }
    }
  });
  server.requestTimeout = 30000;
  server.headersTimeout = 15000;
  return {
    server,
    ctx,
    close: () => {
      server.close();
      db.close();
    },
  };
}
