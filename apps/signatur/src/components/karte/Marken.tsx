// Verdachtsmarken und Sichtungen als Spielmarken (Namen stehen in der Legende). Antippen wählt die Marke als
// Bezugspeilung; der Info-Knopf über der Karte öffnet die Bildkarte. Lebendig nur, wenn der Spieler die Tätigkeit
// kennt (lage/aktivitaet.ts): ein tastendes Küstenradar zeigt zusätzlich seinen Radarstrahl.
import type { ReactNode } from "react";
import type { GameState, Mark, UnitKey } from "../../core.ts";
import type { Activity } from "../../lage/aktivitaet.ts";
import { S, center } from "../mapGeom.ts";
import { GlyphIcon, glyphName } from "./Symbole.tsx";
import { Spielmarke } from "./Spielmarke.tsx";
import { silKey } from "./Silhouetten.tsx";

/** Marken, die während der Fahrt gelten (Lagebrief, Minen, Hubschrauber, Sichtungen des letzten Zugs; Missionsziele
 *  zeichnet die Zielebene). */
export function visibleMarks(s: GameState): Mark[] {
  return s.marks.filter((m) => m.source !== "ziel" && (m.source === "lagebrief" || m.source === "mine" || m.source === "heli" || m.turn >= s.turn - 1));
}

export function suspected(m: Mark): boolean {
  return m.source === "lagebrief";
}

export function MarksLayer(p: { marks: Mark[]; selected: string | null; tracking: boolean; tappable: boolean; still?: boolean; activity?: Map<string, Activity> }) {
  const still = !!p.still;
  return (
    <g data-layer="marken">
      {p.marks
        .filter((m) => m.kind === "kuestenradar" && !m.variant && p.activity?.get(m.id) === "tastet")
        .map((m) => {
          const c = center(m.pos);
          return (
            <g key={`sweep-${m.id}`} transform={`translate(${c.x} ${c.y})`} pointerEvents="none">
              <g data-sweep="1">
                {!still && <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur={p.tracking ? "1.6s" : "4.5s"} repeatCount="indefinite" />}
                <path d={`M0,0 L0,${-S * 3.2} A${S * 3.2},${S * 3.2} 0 0 1 ${S * 1.6},${-S * 2.77} Z`} fill="var(--sg-siegel)" opacity={p.tracking ? 0.22 : 0.12} />
              </g>
            </g>
          );
        })}
      {p.marks.map((m) => {
        const c = center(m.pos);
        const sus = suspected(m) || !!m.verdacht;
        const act = p.activity?.get(m.id) ?? null;
        return (
          <g
            key={m.id}
            transform={`translate(${c.x} ${c.y})`}
            data-testid="marke"
            data-mark={p.tappable && m.kind !== "minenfeld" ? m.id : undefined}
            data-kind={m.kind}
            data-variant={m.variant}
            style={{ cursor: p.tappable ? "pointer" : undefined }}
            role={p.tappable ? "button" : undefined}
            aria-label={`${m.verdacht ? "Minen? – vermutet nach einem Treffer" : glyphName(m.kind, m.variant)}${sus && !m.verdacht ? " (vermutet)" : ""}${act ? " – aktiv" : ""}`}
          >
            <Spielmarke
              k={silKey(m.kind, m.variant)}
              look={sus ? "vermutet" : "sicher"}
              activity={act}
              still={still}
              selected={p.selected === m.id}
              badge={m.source === "mine" && !m.verdacht ? "!" : sus ? "?" : null}
            />
          </g>
        );
      })}
    </g>
  );
}

/** Legende: welche Zeichen gerade auf der Karte stehen (Art und Variante); Antippen öffnet die Bildkarte. */
export function MarkLegend({ marks, tappable, extra, onInfo }: { marks: Mark[]; tappable?: boolean; extra?: { key: string; icon: ReactNode; label: string }[]; onInfo?: (k: UnitKey) => void }) {
  const seen = new Map<string, Mark>();
  for (const m of marks) {
    const k = `${m.kind}|${m.variant ?? ""}|${m.verdacht ? "v" : ""}`;
    const prev = seen.get(k);
    if (!prev || (suspected(prev) && !suspected(m))) seen.set(k, m);
  }
  const kinds = [...seen.entries()];
  if (!kinds.length && !extra?.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-xs text-ink2" data-testid="legende">
      {kinds.map(([k, m]) => {
        const body = (
          <>
            <GlyphIcon kind={m.kind} variant={m.variant} className="inline-block h-6 w-6 shrink-0" />
            <span className="text-ink">{m.verdacht ? "Minen? (vermutet)" : glyphName(m.kind, m.variant)}</span>
            {onInfo && (
              <span aria-hidden="true" className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full border border-rule2 text-xs font-bold text-ink2">
                i
              </span>
            )}
          </>
        );
        return onInfo ? (
          <button
            key={k}
            type="button"
            onClick={() => onInfo(m.variant ?? m.kind)}
            className="inline-flex min-h-11 items-center gap-1 rounded-lg px-1 hover:bg-inset"
            data-legende={m.variant ?? m.kind}
            aria-label={`${glyphName(m.kind, m.variant)}: Bildkarte öffnen`}
          >
            {body}
          </button>
        ) : (
          <span key={k} className="inline-flex items-center gap-1" data-legende={m.variant ?? m.kind}>
            {body}
          </span>
        );
      })}
      {extra?.map((x) => (
        <span key={x.key} className="inline-flex items-center gap-1" data-legende={x.key}>
          {x.icon}
          <span className="text-ink">{x.label}</span>
        </span>
      ))}
      {kinds.length > 0 && <span>? = vermutet, klar = gesichtet, ! = geortet{tappable ? " · Marke antippen = Bezugspeilung" : ""}</span>}
    </div>
  );
}
