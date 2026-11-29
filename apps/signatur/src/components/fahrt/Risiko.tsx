// Risiko-Vorschau der geplanten Haltung: je vermuteter Bedrohungsart gering/mittel/hoch, mit Lehrmodus in Prozent.
import type { Risk, RiskLevel } from "../../lage/risiko.ts";
import { RISK_NAMES } from "../../lage/risiko.ts";
import { pct } from "../ui.tsx";
import { GlyphIcon } from "../karte/Symbole.tsx";

export const RISK_LOOK: Record<RiskLevel, string> = {
  keins: "bg-track text-ink2",
  gering: "bg-moos-bg text-moos border border-moos",
  mittel: "bg-card text-messing border border-brass",
  hoch: "bg-siegel-bg text-siegel border border-siegel",
};

export function RiskPill({ level, label }: { level: RiskLevel; label?: string }) {
  return (
    <span className={`inline-flex items-center rounded px-1.5 text-xs font-semibold leading-5 ${RISK_LOOK[level]}`} data-risiko={level}>
      {label ?? RISK_NAMES[level]}
    </span>
  );
}

export function RiskPreview({ risks, teaching, threshold }: { risks: Risk[]; teaching: boolean; threshold: number }) {
  return (
    <div data-testid="risiko">
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink2">Risiko am Zielfeld (gegen vermutete Orte)</div>
      {risks.length === 0 ? (
        <p className="text-sm text-ink2">Keine vermutete Bedrohung in Reichweite.</p>
      ) : (
        <ul className="grid gap-1" data-testid={teaching ? "lehrmodus" : undefined}>
          {risks.map((r) => (
            <li key={r.kind} className="flex items-center justify-between gap-2 text-sm">
              <span className="flex min-w-0 items-center gap-1.5">
                <GlyphIcon kind={r.kind} className="inline-block h-4 w-4 shrink-0 text-siegel" />
                <span>
                  {r.name}
                  {r.count > 1 ? ` (${r.count})` : ""}
                </span>
              </span>
              <span className="flex items-center gap-1.5">
                {r.shadowed && r.prob === 0 ? <span className="text-xs text-ink2">abgeschattet</span> : <RiskPill level={r.level} />}
                {teaching && <span className="w-11 text-right font-mono text-xs">{pct(r.prob)}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {teaching && <p className="mt-1 text-xs text-ink2">Lehrmodus: Entdeckungsschwelle {threshold}, Würfe 2W6 + Signatur − Entfernung.</p>}
    </div>
  );
}
