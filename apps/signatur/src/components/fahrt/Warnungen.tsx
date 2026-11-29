// Warnungen mit „Was hilft jetzt?“: ein Knopf wählt das Gegenmittel vor (Haltung, Maßnahme oder Felder auf der Karte).
import type { Help, Warning } from "../../lage/hilfe.ts";
import { LEVEL_LOOK, LEVEL_NAMES, LEVEL_SIGN } from "./Kette.tsx";

export function WarningList(props: { warnings: Warning[]; onHelp: (w: Warning, h: Help) => void; activeHighlight: string | null }) {
  if (!props.warnings.length) return null;
  return (
    <section className="grid gap-2" data-testid="warnungen" aria-label="Warnungen">
      {props.warnings.map((w) => {
        const look = LEVEL_LOOK[w.level];
        return (
          <article key={w.id} className={`rounded-xl border-l-4 border bg-card p-2.5 ${look.border}`} data-testid="warnung" data-level={w.level}>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className={`rounded px-1.5 text-xs font-semibold leading-5 ${look.chip}`}>
                <span aria-hidden="true">{LEVEL_SIGN[w.level]} </span>
                {LEVEL_NAMES[w.level]}
              </span>
              <h3 className="font-semibold">{w.title}</h3>
            </div>
            <p className="mt-0.5 text-sm text-ink2">{w.text}</p>
            {w.helps.length > 0 && (
              <div className="mt-1.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-ink2">Was hilft jetzt?</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {w.helps.map((h) => {
                    const on = !!h.active; // erst abgehakt, wenn alles erfüllt ist
                    const shown = !!h.highlight && props.activeHighlight === h.highlight; // Felder auf der Karte gezeigt
                    return (
                      <button
                        key={h.id}
                        type="button"
                        disabled={!!h.disabled}
                        aria-pressed={on || shown}
                        title={h.disabled ?? h.why}
                        onClick={() => props.onHelp(w, h)}
                        className={`min-h-11 rounded-lg border px-2.5 py-1 text-left text-sm leading-tight disabled:opacity-40 ${on ? "border-moos bg-moos-bg" : shown ? "border-accent bg-inset" : "border-rule2 bg-paper"}`}
                        data-testid="hilfe"
                        data-hilfe={h.id}
                      >
                        <span className="block font-semibold">
                          {on ? "✓ " : ""}
                          {h.label}
                        </span>
                        <span className="block text-xs text-ink2">{h.disabled ?? (shown && !on ? "Felder auf der Karte umrandet – jetzt ein Ziel wählen" : h.why)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
