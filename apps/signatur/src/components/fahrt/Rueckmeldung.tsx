// Rückmeldung nach dem Zug: kompakt, was sich geändert hat und warum. Antippen klappt zu.
import { useState } from "react";
import type { Feedback, Tone } from "../../lage/rueckmeldung.ts";

const MARK: Record<Tone, { sign: string; cls: string; label: string }> = {
  gut: { sign: "▼", cls: "text-moos", label: "besser" },
  schlecht: { sign: "▲", cls: "text-siegel", label: "schlechter" },
  info: { sign: "•", cls: "text-ink2", label: "Hinweis" },
};

export function TurnFeedback({ fb }: { fb: Feedback | null }) {
  const [closed, setClosed] = useState<number | null>(null);
  if (!fb) return null;
  const open = closed !== fb.turn;
  return (
    <section className="rounded-xl border border-rule bg-card px-2.5 py-2" data-testid="rueckmeldung" aria-live="polite">
      <button type="button" onClick={() => setClosed(open ? fb.turn : null)} className="flex min-h-8 w-full items-center justify-between text-left" aria-expanded={open}>
        <h2 className="text-xs font-semibold uppercase tracking-wide text-ink2">Nach Zug {fb.turn}: was sich geändert hat</h2>
        <span className="text-ink2" aria-hidden="true">
          {open ? "–" : "+"}
        </span>
      </button>
      {open && (
        <ul className="mt-1 grid gap-1">
          {fb.lines.map((l, i) => (
            <li key={i} className="flex gap-1.5 text-sm leading-snug" data-tone={l.tone}>
              <span className={`w-3 shrink-0 text-center ${MARK[l.tone].cls}`} aria-label={MARK[l.tone].label}>
                {MARK[l.tone].sign}
              </span>
              <span>{l.text}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
