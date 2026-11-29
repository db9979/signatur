// Meldungen an den Betreiber (ADMIN_EMAIL): gedrosselt je Anlass, gestaltet wie die übrigen Mails (Lagemeldung).
import type { Ctx } from "../ctx.ts";
import { kvGet, kvSet } from "../db.ts";
import { render, zeitgruppe, type RenderedMail } from "../mail/layout.ts";

export function mailBetrieb(betreff: string, absaetze: string[], publicUrl: string, now = new Date()): RenderedMail {
  return render(
    {
      kind: "LAGEMELDUNG",
      preheader: absaetze[0] ?? betreff,
      headline: betreff,
      meta: [
        ["ZEITGRUPPE", zeitgruppe(now)],
        ["VON", "WACHE"],
        ["AN", "BETREIBER"],
      ],
      paragraphs: absaetze,
      button: { label: "Admin-Bereich öffnen", url: `${publicUrl}/konto` },
      after: ["Diese Meldung geht nur an ADMIN_EMAIL. Gleiche Anlässe werden höchstens in festen Abständen gemeldet."],
      unsubscribeUrl: `${publicUrl}/konto`,
      unsubscribeLabel: "Meldungen kommen, solange ADMIN_EMAIL gesetzt ist",
      publicUrl,
    },
    `LAGEMELDUNG · ${betreff}`,
  );
}

/** Mail an den Betreiber, höchstens einmal je `abstandMs` und Anlass. true, wenn verschickt (oder versucht). */
export async function adminMelden(ctx: Ctx, anlass: string, betreff: string, absaetze: string[], abstandMs: number): Promise<boolean> {
  const to = ctx.cfg.adminEmail;
  if (!to) return false;
  const key = `meldung:${anlass}`;
  const last = Number(kvGet(ctx.db, key) ?? 0);
  if (ctx.now() - last < abstandMs) return false;
  kvSet(ctx.db, key, String(ctx.now()));
  const r = await ctx.mailer.send({ to, userId: null, kind: "betrieb", mail: mailBetrieb(betreff, absaetze, ctx.cfg.publicUrl, new Date(ctx.now())), unsubscribeUrl: `${ctx.cfg.publicUrl}/konto` });
  if (!r.ok) ctx.log(`Meldung an den Betreiber nicht verschickt (${anlass}): ${r.error ?? "unbekannt"}`);
  return true;
}
