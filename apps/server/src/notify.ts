// Benachrichtigen nach den Einstellungen des Spielers (E-Mail und Push getrennt). Baustein für 0.6.0 („Du bist dran“,
// Erinnerung, Partie beendet, Einladung); in 0.5.0 nutzt ihn der Wochenrückblick. Dazu die Push-Routen.
import type { Ctx } from "./ctx.ts";
import { limit, requireUser } from "./auth.ts";
import { HttpError, obj, type Router } from "./http.ts";
import type { Links } from "./mail/vorlagen.ts";
import type { RenderedMail } from "./mail/layout.ts";
import { links } from "./konto.ts";
import { parsePrefs, type NotifyKind } from "./prefs.ts";
import { endpointErlaubt, type PushPayload } from "./push.ts";

export interface Notice {
  mail?: (name: string, l: Links) => RenderedMail;
  push?: PushPayload;
}

export async function notify(ctx: Ctx, userId: number, kind: NotifyKind, n: Notice): Promise<{ mail: boolean; push: number }> {
  const u = ctx.db.prepare("SELECT id, email, name, prefs, status FROM users WHERE id = ?").get(userId) as { id: number; email: string; name: string; prefs: string; status: string } | undefined;
  if (!u || u.status !== "aktiv") return { mail: false, push: 0 };
  const p = parsePrefs(u.prefs);
  let mail = false;
  if (n.mail && p.mail[kind]) {
    const r = await ctx.mailer.send({ to: u.email, userId: u.id, kind, mail: n.mail(u.name, links(ctx, u.id, kind)), unsubscribeUrl: ctx.mailer.unsubscribeUrl(u.id, kind) });
    mail = r.ok;
  }
  const push = n.push && p.push[kind] ? await ctx.push.sendTo(u.id, n.push) : 0;
  return { mail, push };
}

function b64(v: unknown, max: number): string {
  if (typeof v !== "string" || !/^[A-Za-z0-9_\-=+/]+$/.test(v) || v.length > max) throw new HttpError(400, "Ungültiges Push-Abo.");
  return v;
}

export function pushRoutes(r: Router, ctx: Ctx): void {
  r.get("/api/push/schluessel", () => ({ publicKey: ctx.push.keys.publicKey }));

  r.post("/api/push/abo", (req) => {
    const u = requireUser(ctx, req);
    const b = obj(req.body);
    const endpoint = typeof b.endpoint === "string" ? b.endpoint : "";
    if (!endpointErlaubt(endpoint)) throw new HttpError(400, "Ungültiges Push-Abo (unbekannter Push-Dienst).");
    const keys = obj(b.keys);
    if (Number((ctx.db.prepare("SELECT COUNT(*) n FROM push_subs WHERE user_id = ?").get(u.id) as { n: number }).n) >= 10) throw new HttpError(409, "Höchstens 10 Geräte mit Push.");
    ctx.push.subscribe(u.id, endpoint, b64(keys.p256dh, 200), b64(keys.auth, 100));
    return { ok: true, devices: ctx.push.count(u.id) };
  });

  r.post("/api/push/abo-loeschen", (req) => {
    const u = requireUser(ctx, req);
    const endpoint = obj(req.body).endpoint;
    if (typeof endpoint === "string") ctx.push.unsubscribe(u.id, endpoint);
    return { ok: true, devices: ctx.push.count(u.id) };
  });

  r.post("/api/push/test", async (req) => {
    const u = requireUser(ctx, req);
    limit(ctx, `pushtest:${u.id}`, 5, 3600000);
    const n = await ctx.push.sendTo(u.id, { title: "Funkprobe", body: "Push-Benachrichtigungen kommen an. So meldet sich später „Du bist dran“.", url: "/", tag: "test" });
    if (!n) throw new HttpError(409, "Kein Gerät hat den Testpush angenommen. Push auf diesem Gerät erst einschalten.");
    return { ok: true, delivered: n };
  });
}
