// Testhilfen: Server mit eigenem Datenordner auf einem freien Port, kleiner Client mit Cookie-Ablage, Fahrten spielen.
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { loadConfig, type Config } from "../src/config.ts";
import { createApp } from "../src/app.ts";
import type { Ctx } from "../src/ctx.ts";
import type { PushSender } from "../src/push.ts";
import { setScryptCost } from "../src/security.ts";

setScryptCost(16384); // Tests: geringere Hash-Kosten (der Server nutzt 2^17)
import type { EquipKey, GameState, Orders } from "../src/core.ts";
import { RULES, applyEquipment, berlinDate, dailyConfig, defaultOrders, newGame, planPath, reachable, resolveTurn, validateOrders } from "../src/core.ts";

export const ADMIN = "kapitaen@example.org";
export const PW = "Seewasser-2026!";

export interface TestServer {
  base: string;
  ctx: Ctx;
  dir: string;
  close: () => void;
  client: () => Client;
}

export async function start(over: Partial<Config> = {}, opts: { pushSender?: PushSender; now?: () => number } = {}): Promise<TestServer> {
  const dir = mkdtempSync(join(tmpdir(), "signatur-test-"));
  const stat = join(dir, "dist");
  mkdirSync(join(stat, "assets"), { recursive: true });
  writeFileSync(join(stat, "index.html"), "<!doctype html><title>Signatur</title>" + "x".repeat(600));
  writeFileSync(join(stat, "assets", "app-abc.js"), "console.log(1);");
  writeFileSync(join(stat, "sw.js"), "self;");
  writeFileSync(join(stat, "version"), "9.9.9\n");
  const cfg = loadConfig({}, { dataDir: join(dir, "data"), staticDir: stat, publicUrl: "http://signatur.test", appSecret: "test-geheimnis-123", adminEmail: ADMIN, mailMode: "datei", jobs: false, cookieSecure: false, ...over });
  const app = createApp(cfg, { log: () => undefined, ...opts });
  await new Promise<void>((r) => app.server.listen(0, "127.0.0.1", r));
  const port = (app.server.address() as AddressInfo).port;
  const base = `http://127.0.0.1:${port}`;
  return {
    base,
    ctx: app.ctx,
    dir,
    close: () => {
      app.close();
      rmSync(dir, { recursive: true, force: true });
    },
    client: () => new Client(base),
  };
}

export class Client {
  cookies = new Map<string, string>();
  base: string;
  constructor(base: string) {
    this.base = base;
  }

  async req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<{ status: number; data: any; headers: Headers }> {
    const h: Record<string, string> = { "X-Signatur": "1", ...headers };
    if (body !== undefined) h["Content-Type"] = "application/json";
    if (this.cookies.size) h.Cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    const res = await fetch(this.base + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(";");
      const [k, v] = (kv as string).split("=") as [string, string];
      if (!v || /Max-Age=0/.test(c)) this.cookies.delete(k);
      else this.cookies.set(k, v);
    }
    const text = await res.text();
    let data: any = text;
    try {
      data = JSON.parse(text);
    } catch {
      /* Text */
    }
    return { status: res.status, data, headers: res.headers };
  }
  get(p: string) {
    return this.req("GET", p);
  }
  post(p: string, b: unknown = {}) {
    return this.req("POST", p, b);
  }
}

/** Token aus dem letzten Link einer Mail an `to` (Testbetrieb „datei“). */
export function lastLink(ctx: Ctx, to: string, path: string): string {
  const m = [...ctx.mailer.sent].reverse().find((x) => x.to === to && x.mail.text.includes(path));
  if (!m) throw new Error(`keine Mail mit ${path} an ${to}`);
  const hit = new RegExp(`${path}\\?t=([A-Za-z0-9_-]+)`).exec(m.mail.text);
  return (hit as RegExpExecArray)[1] as string;
}

/** Registrieren, bestätigen, anmelden. */
export async function account(s: TestServer, email: string, name: string, code?: string): Promise<Client> {
  const c = s.client();
  const r = await c.post("/api/konto/registrieren", { email, name, password: PW, code });
  if (r.status !== 200) throw new Error(`Registrierung: ${r.status} ${JSON.stringify(r.data)}`);
  await s.ctx.mailer.idle();
  const t = lastLink(s.ctx, email, "/bestaetigen");
  await c.post("/api/konto/bestaetigen", { token: t });
  const l = await c.post("/api/konto/anmelden", { email, password: PW });
  if (l.status !== 200) throw new Error(`Anmelden: ${l.status} ${JSON.stringify(l.data)}`);
  return c;
}

export async function invite(admin: Client, anzahl = 5): Promise<string> {
  const r = await admin.post("/api/admin/einladungen", { anzahl, tage: 7 });
  return r.data.code as string;
}

/** Spielt eine Fahrt zu Ende: Richtung Norden, wenn möglich, sonst liegen bleiben. `variant` ändert den Weg. */
export function play(opts: { seed: string; shipClass: GameState["ship"]["cls"]; difficulty: GameState["difficulty"]; mission: NonNullable<GameState["mission"]>; theater: NonNullable<GameState["theater"]>; daily?: string }, variant = 0): { game: GameState; orders: Orders[]; equipment: EquipKey[] } {
  let g = applyEquipment(newGame(opts, RULES), [], RULES);
  const orders: Orders[] = [];
  while (g.status === "laufend" && orders.length < 40) {
    let o: Orders = { ...defaultOrders(), emission: "still" };
    for (const speed of variant < 0 ? [] : (["marsch", "schleich"] as const)) {
      const targets = reachable(g, speed, RULES).sort((a, b) => a.r - b.r || ((a.c + variant) % 3) - ((b.c + variant) % 3));
      const t = targets[0];
      if (!t) continue;
      const cand = { ...o, speed, path: planPath(g, t, speed, RULES) ?? [] };
      if (!validateOrders(g, cand, RULES)) {
        o = cand;
        break;
      }
    }
    if (validateOrders(g, o, RULES)) o = { ...defaultOrders(), speed: "schleich", emission: "still" };
    orders.push(o);
    g = resolveTurn(g, o, RULES);
  }
  return { game: g, orders, equipment: [] as EquipKey[] };
}

export function dailyRun(date = berlinDate(), variant = 0) {
  const c = dailyConfig(date, RULES);
  const p = play({ seed: c.seed, shipClass: c.shipClass, difficulty: c.difficulty, mission: c.mission, theater: c.theater, daily: c.date }, variant);
  return { submission: { seed: c.seed, shipClass: c.shipClass, difficulty: c.difficulty, mission: c.mission, theater: c.theater, daily: c.date, equipment: p.equipment, orders: p.orders, rulesVersion: RULES.version, appVersion: "test" }, game: p.game };
}

/** Start-Token der heutigen Tagesfahrt für ein Konto holen (zählt nur das erste je Tag). */
export async function dailyToken(c: Client): Promise<string> {
  const r = await c.post("/api/fahrten/start", { art: "tages" });
  if (r.status !== 200) throw new Error(`Start-Token: ${r.status} ${JSON.stringify(r.data)}`);
  return r.data.token as string;
}

export function freeRun(seed: string, variant = 0) {
  const o = { seed, shipClass: "korvette" as const, difficulty: "leicht" as const, mission: "durchbruch" as const, theater: "sund" as const };
  const p = play(o, variant);
  return { submission: { ...o, daily: null, equipment: p.equipment, orders: p.orders, rulesVersion: RULES.version, appVersion: "test" }, game: p.game };
}
