// Kartensymbole der Bedrohungen (eigenes Zeichen je Art, Feld −5…5). Neue Arten des Kerns bekommen ein Ersatzzeichen,
// bis hier ein eigenes ergänzt wird.
import type { ReactNode } from "react";
import type { ThreatType } from "../../core.ts";
import { THREAT_NAMES } from "../../core.ts";

const sw = { fill: "none", stroke: "currentColor", strokeWidth: 0.9, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const GLYPHS: Partial<Record<ThreatType, ReactNode>> = {
  kuestenradar: (
    <g {...sw}>
      <path d="M-3.6,-0.4 A3.6,3.6 0 0 0 1.2,-3.2" />
      <path d="M-1.8,-1.6 L1.8,1.6" />
      <path d="M0,0 L0,3.6 M-2.2,3.6 L2.2,3.6" />
    </g>
  ),
  peilstation: (
    <g {...sw}>
      <path d="M0,-1 L-2,3.8 M0,-1 L2,3.8 M-1.2,1.8 L1.2,1.8" />
      <path d="M-2.4,-3.4 A3,3 0 0 0 -2.4,0.6 M2.4,-3.4 A3,3 0 0 1 2.4,0.6" />
    </g>
  ),
  aufklaerer: <path d="M0,-4 L0.7,-1 L4,0.6 L4,1.4 L0.7,0.6 L0.5,3 L1.6,3.8 L-1.6,3.8 L-0.5,3 L-0.7,0.6 L-4,1.4 L-4,0.6 L-0.7,-1 Z" fill="currentColor" />,
  batterie: (
    <g>
      <path d="M-3.2,3.2 L2.2,-2.2 L3.6,-3.6 L3.2,-1.6 L2.2,-2.2" {...sw} />
      <path d="M-3.8,1.6 L-1.6,3.8" {...sw} />
      <path d="M-4.2,4.2 L4.2,4.2" {...sw} strokeWidth={0.6} />
    </g>
  ),
  uboot: (
    <g>
      <path d="M-4.4,1 Q-4.4,-0.6 -2.6,-0.6 L3,-0.6 Q4.6,-0.6 4.6,0.4 Q4.6,1.6 3,1.6 L-2.6,1.6 Q-4.4,1.6 -4.4,1 Z" fill="currentColor" />
      <path d="M-0.6,-0.6 L-0.4,-2.4 L1.4,-2.4 L1.6,-0.6 Z M0.6,-2.4 L0.6,-3.6" fill="currentColor" stroke="currentColor" strokeWidth={0.4} />
    </g>
  ),
  schnellboot: (
    <g>
      <path d="M-4.2,0.6 L3.4,0.6 L4.4,-0.6 L-3.6,-0.6 Z M-1.6,-0.6 L-1,-2.2 L1.2,-2.2 L1.8,-0.6 Z" fill="currentColor" />
      <path d="M-4.4,2.4 L-1,2.4 M-3.4,3.6 L0.2,3.6" {...sw} strokeWidth={0.6} />
    </g>
  ),
  fischer: (
    <g>
      <path d="M-3.8,1 L3.8,1 L2.6,3 L-2.8,3 Z" fill="currentColor" />
      <path d="M-0.6,1 L-0.6,-3.8 L3,0" {...sw} strokeWidth={0.7} />
    </g>
  ),
  minenfeld: (
    <g>
      <circle r={2.2} fill="currentColor" />
      <path d="M0,-4 L0,4 M-4,0 L4,0 M-2.8,-2.8 L2.8,2.8 M-2.8,2.8 L2.8,-2.8" {...sw} strokeWidth={0.7} />
    </g>
  ),
};

/** Zeichen einer Bedrohungsart, zentriert auf (0,0), Größe etwa 9 Einheiten. */
export function Glyph({ kind }: { kind: ThreatType }) {
  return GLYPHS[kind] ?? <text y={1.8} textAnchor="middle" fontSize={5.5} fontWeight={700} fill="currentColor">{String(kind).slice(0, 1).toUpperCase()}</text>;
}

export function threatName(kind: ThreatType): string {
  return (THREAT_NAMES as Partial<Record<ThreatType, string>>)[kind] ?? String(kind);
}

/** Kleines Zeichen für Legenden und Listen (HTML). */
export function GlyphIcon({ kind, className }: { kind: ThreatType; className?: string }) {
  return (
    <svg viewBox="-5.5 -5.5 11 11" className={className ?? "inline-block h-4 w-4"} aria-hidden="true">
      <Glyph kind={kind} />
    </svg>
  );
}
