// Verdachtsmarken und Sichtungen als Symbole (Namen stehen in der Legende). Antippen wählt die Marke als
// Bezugspeilung. An vermuteten Radarorten tastet ein Radarstrahl.
import type { ReactNode } from "react";
import type { GameState, Mark } from "../../core.ts";
import { S, center } from "../mapGeom.ts";
import { Glyph, GlyphIcon, glyphName } from "./Symbole.tsx";

/** Marken, die während der Fahrt gelten (Lagebrief, Minen, Hubschrauber, Sichtungen des letzten Zugs; Missionsziele
 *  zeichnet die Zielebene). */
export function visibleMarks(s: GameState): Mark[] {
  return s.marks.filter((m) => m.source !== "ziel" && (m.source === "lagebrief" || m.source === "mine" || m.source === "heli" || m.turn >= s.turn - 1));
}

function suspected(m: Mark): boolean {
  return m.source === "lagebrief";
}

export function MarksLayer(p: { marks: Mark[]; selected: string | null; tracking: boolean; tappable: boolean; still?: boolean }) {
  return (
    <g data-layer="marken">
      {p.marks
        .filter((m) => m.kind === "kuestenradar" && !m.variant)
        .map((m) => {
          const c = center(m.pos);
          return (
            <g key={`sweep-${m.id}`} transform={`translate(${c.x} ${c.y})`} pointerEvents="none">
              <g data-sweep="1">
                {!p.still && <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur={p.tracking ? "1.6s" : "4.5s"} repeatCount="indefinite" />}
                <path d={`M0,0 L0,${-S * 3.2} A${S * 3.2},${S * 3.2} 0 0 1 ${S * 1.6},${-S * 2.77} Z`} fill="var(--sg-siegel)" opacity={p.tracking ? 0.22 : 0.12} />
              </g>
            </g>
          );
        })}
      {p.marks.map((m) => {
        const c = center(m.pos);
        const sus = suspected(m);
        const on = p.selected === m.id;
        return (
          <g
            key={m.id}
            transform={`translate(${c.x} ${c.y})`}
            data-testid="marke"
            data-mark={p.tappable && m.kind !== "minenfeld" ? m.id : undefined}
            data-kind={m.kind}
            data-variant={m.variant}
            style={{ cursor: p.tappable ? "pointer" : undefined, color: "var(--sg-siegel)" }}
            role={p.tappable ? "button" : undefined}
            aria-label={`${glyphName(m.kind, m.variant)}${sus ? " (vermutet)" : ""}`}
          >
            {on && <circle r={S * 0.92} fill="none" stroke="var(--sg-accent)" strokeWidth={1.1} />}
            <circle r={S * 0.62} fill="var(--sg-card)" fillOpacity={0.88} stroke="var(--sg-siegel)" strokeWidth={0.6} strokeDasharray={sus ? "1.6 1" : undefined} />
            <g transform="scale(0.72)">
              <Glyph kind={m.kind} variant={m.variant} />
            </g>
            {(sus || m.source === "mine") && (
              <g transform={`translate(${S * 0.5} ${-S * 0.48})`}>
                <circle r={2.1} fill="var(--sg-siegel)" />
                <text y={1.25} textAnchor="middle" fontSize={3.4} fontWeight={700} fill="var(--sg-card)">
                  {m.source === "mine" ? "!" : "?"}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

/** Legende: welche Zeichen gerade auf der Karte stehen (Art und Variante). */
export function MarkLegend({ marks, tappable, extra }: { marks: Mark[]; tappable?: boolean; extra?: { key: string; icon: ReactNode; label: string }[] }) {
  const seen = new Map<string, Mark>();
  for (const m of marks) seen.set(`${m.kind}|${m.variant ?? ""}`, m);
  const kinds = [...seen.entries()];
  if (!kinds.length && !extra?.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-ink2" data-testid="legende">
      {kinds.map(([k, m]) => (
        <span key={k} className="inline-flex items-center gap-1 text-siegel" data-legende={m.variant ?? m.kind}>
          <GlyphIcon kind={m.kind} variant={m.variant} className="inline-block h-4 w-4" />
          <span className="text-ink">{glyphName(m.kind, m.variant)}</span>
        </span>
      ))}
      {extra?.map((x) => (
        <span key={x.key} className="inline-flex items-center gap-1" data-legende={x.key}>
          {x.icon}
          <span className="text-ink">{x.label}</span>
        </span>
      ))}
      {kinds.length > 0 && <span>? = vermutet{tappable ? " · Marke antippen = Bezugspeilung" : ""}</span>}
    </div>
  );
}
