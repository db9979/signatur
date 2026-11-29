// Rückmeldung nach dem Zug: kompakt, was sich geändert hat und warum. Als Feld (PC-Spalte, Details-Blatt; Antippen
// klappt zu) oder am Handy als kurz einblendender Hinweis über der Karte – wegtippbar, alles bleibt im Blatt und im
// Logbuch nachlesbar.
import { useEffect, useState } from "react";
import type { Feedback, Tone } from "../../lage/rueckmeldung.ts";

const MARK: Record<Tone, { sign: string; cls: string; label: string }> = {
  gut: { sign: "▼", cls: "text-moos", label: "besser" },
  schlecht: { sign: "▲", cls: "text-siegel", label: "schlechter" },
  info: { sign: "•", cls: "text-ink2", label: "Hinweis" },
};

function Lines({ fb, max }: { fb: Feedback; max?: number }) {
  const lines = max ? fb.lines.slice(0, max) : fb.lines;
  return (
    <ul className="grid gap-1">
      {lines.map((l, i) => (
        <li key={i} className="flex gap-1.5 text-sm leading-snug" data-tone={l.tone}>
          <span className={`w-3 shrink-0 text-center ${MARK[l.tone].cls}`} aria-label={MARK[l.tone].label}>
            {MARK[l.tone].sign}
          </span>
          <span>{l.text}</span>
        </li>
      ))}
    </ul>
  );
}

export function TurnFeedback({ fb, testId = "rueckmeldung" }: { fb: Feedback | null; testId?: string }) {
  const [closed, setClosed] = useState<number | null>(null);
  if (!fb) return null;
  const open = closed !== fb.turn;
  return (
    <section className="grid gap-1" data-testid={testId} aria-live={testId === "rueckmeldung" ? "polite" : undefined}>
      <button type="button" onClick={() => setClosed(open ? fb.turn : null)} className="flex min-h-8 w-full items-center justify-between text-left" aria-expanded={open}>
        <h2 className="text-xs font-semibold uppercase tracking-wide text-ink2">Nach Zug {fb.turn}: was sich geändert hat</h2>
        <span className="text-ink2" aria-hidden="true">
          {open ? "–" : "+"}
        </span>
      </button>
      {open && <Lines fb={fb} />}
    </section>
  );
}

/** Hinweis über der Karte nach jedem Zug: blendet nach einigen Sekunden aus, Antippen schließt sofort. */
export function FeedbackToast({ fb, hold }: { fb: Feedback | null; hold?: boolean }) {
  const [gone, setGone] = useState<number | null>(null);
  const turn = fb?.turn ?? null;
  useEffect(() => {
    if (turn === null || hold) return;
    const id = window.setTimeout(() => setGone(turn), 12000);
    return () => window.clearTimeout(id);
  }, [turn, hold]);
  if (!fb || gone === fb.turn) return null;
  const rest = fb.lines.length - 3;
  return (
    <div
      role="status"
      onClick={() => setGone(fb.turn)}
      className="absolute inset-x-2 top-14 z-20 cursor-pointer rounded-xl border border-rule2 bg-card/95 px-3 py-2 shadow-lg backdrop-blur"
      data-testid="rueckmeldung"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink2">Nach Zug {fb.turn}</span>
        <button type="button" aria-label="Hinweis ausblenden" className="-my-2 -mr-2 min-h-11 min-w-11 text-sm text-ink2" data-testid="rueckmeldung-zu">
          ✕
        </button>
      </div>
      <Lines fb={fb} max={3} />
      {rest > 0 && <p className="mt-0.5 text-xs text-ink2">+{rest} weitere unter „Details“</p>}
    </div>
  );
}
