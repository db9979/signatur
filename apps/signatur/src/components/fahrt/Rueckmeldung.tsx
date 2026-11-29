// Rückmeldung nach dem Zug: kompakt, was sich geändert hat und warum. Als Feld (PC-Spalte, Details-Blatt; Antippen
// klappt zu) oder am Handy als kurz einblendender Hinweis über der Karte – wegtippbar, alles bleibt im Blatt und im
// Logbuch nachlesbar.
import { useState } from "react";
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

/** Rückmeldung am Handy: eine Zeile direkt unter dem Lageband, erst nach der Animation (Schiff angekommen, Angriff
 *  abgespielt). Wichtigste Zeile zuerst; Antippen zeigt den Volltext darunter, nochmal Antippen klappt ein. */
export function FeedbackStrip({ fb, ready, open, onOpen }: { fb: Feedback | null; ready: boolean; open: boolean; onOpen: (o: boolean) => void }) {
  if (!fb || !ready) return null;
  const first = fb.lines[0];
  if (!first) return null;
  const more = fb.lines.length - 1;
  return (
    <div className="relative z-30 border-b border-rule bg-card" data-testid="rueckmeldung">
      <button
        type="button"
        onClick={() => onOpen(!open)}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center gap-1.5 px-2 text-left text-sm"
        data-testid="rueckmeldung-zeile"
      >
        <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-ink2">Zug {fb.turn}</span>
        <span className={`w-3 shrink-0 text-center ${MARK[first.tone].cls}`} aria-label={MARK[first.tone].label}>
          {MARK[first.tone].sign}
        </span>
        <span className="min-w-0 flex-1 truncate">{first.text}</span>
        {more > 0 && <span className="shrink-0 text-xs font-semibold text-ink2">+{more}</span>}
        <span aria-hidden="true" className="shrink-0 text-ink2">
          {open ? "▴" : "▾"}
        </span>
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full max-h-[45svh] overflow-y-auto overscroll-contain border-b border-rule2 bg-card px-3 py-2 shadow-lg" data-testid="rueckmeldung-voll" onClick={() => onOpen(false)}>
          <Lines fb={fb} />
        </div>
      )}
    </div>
  );
}
