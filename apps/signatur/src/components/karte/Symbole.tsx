// Kartensymbole der Bedrohungen (eigenes Zeichen je Art und je neuer Variante, Feld −5…5). Neue Gegner tragen einen
// alten Typ und eine Variante (U-Jagd-Hubschrauber, U-Jagd-Fregatte, Horchkette, Satellit, Zerstörer, Funkpeilung,
// Handelsschiff, Geleitzug); unbekannte Arten bekommen ein Ersatzzeichen.
import type { ReactNode } from "react";
import type { ThreatType, ThreatVariant } from "../../core.ts";
import { THREAT_NAMES, VARIANT_NAMES } from "../../core.ts";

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

const VARIANT_GLYPHS: Record<ThreatVariant, ReactNode> = {
  ujagdheli: (
    <g>
      <path d="M-2.4,0.2 Q-2.4,-1.8 0,-1.8 L1.6,-1.8 Q3,-1.8 3,0 Q3,1.6 1.4,1.6 L-1.2,1.6 Z" fill="currentColor" />
      <path d="M-2.4,0.4 L-4.6,0 M-4.6,-1 L-4.6,1" {...sw} strokeWidth={0.7} />
      <path d="M-4.4,-3 L4.4,-3 M0.4,-3 L0.4,-1.8" {...sw} strokeWidth={0.7} />
      <path d="M-1.6,3.4 Q0,4.6 1.6,3.4" {...sw} strokeWidth={0.5} />
    </g>
  ),
  ujagdfregatte: (
    <g>
      <path d="M-4.4,0.8 L3.6,0.8 L4.6,-0.6 L-3.8,-0.6 Z M-1.8,-0.6 L-1.4,-2.6 L1.4,-2.6 L1.8,-0.6 Z" fill="currentColor" />
      <path d="M0,-2.6 L0,-4" {...sw} strokeWidth={0.6} />
      <path d="M-2.6,2.4 Q0,3.6 2.6,2.4 M-3.6,3.8 Q0,5.2 3.6,3.8" {...sw} strokeWidth={0.55} />
    </g>
  ),
  horchkette: (
    <g>
      <path d="M-4.4,3 L4.4,3" {...sw} strokeWidth={0.6} strokeDasharray="0.8 0.8" />
      {[-3, 0, 3].map((x) => (
        <g key={x}>
          <circle cx={x} cy={1.4} r={1.1} fill="currentColor" />
          <path d={`M${x - 1.6},-0.8 Q${x},-2.2 ${x + 1.6},-0.8`} {...sw} strokeWidth={0.5} />
        </g>
      ))}
    </g>
  ),
  satellit: (
    <g>
      <rect x={-1.2} y={-1.2} width={2.4} height={2.4} fill="currentColor" transform="rotate(45)" />
      <path d="M-4.6,-2 L-1.8,0.8 M-3.6,-3 L-0.8,-0.2 M-4.6,-2 L-3.6,-3 M1.8,-0.8 L4.6,2 M0.8,0.2 L3.6,3 M4.6,2 L3.6,3" {...sw} strokeWidth={0.7} />
      <path d="M-1.4,2.8 Q0,4.4 1.4,2.8" {...sw} strokeWidth={0.5} />
    </g>
  ),
  zerstoerer: (
    <g>
      <path d="M-4.8,1 L4,1 L5,-0.4 L-4.2,-0.4 Z M-2.6,-0.4 L-2.2,-2.4 L1,-2.4 L1.4,-0.4 Z M-0.8,-2.4 L-0.6,-3.8 L0.2,-3.8 L0.4,-2.4 Z" fill="currentColor" />
      <path d="M2.2,-0.4 L4.2,-1.6" {...sw} strokeWidth={0.6} />
      <path d="M-4.6,2.8 L4.6,2.8" {...sw} strokeWidth={0.5} />
    </g>
  ),
  funkpeil: (
    <g>
      <path d="M0,4 L0,-1.2 M-1.6,4 L1.6,4" {...sw} />
      <circle cy={-1.6} r={0.9} fill="currentColor" />
      <path d="M-2.2,-3.4 A2.6,2.6 0 0 0 -2.2,0.2 M2.2,-3.4 A2.6,2.6 0 0 1 2.2,0.2 M-3.8,-4.6 A4.4,4.4 0 0 0 -3.8,1.4 M3.8,-4.6 A4.4,4.4 0 0 1 3.8,1.4" {...sw} strokeWidth={0.6} />
    </g>
  ),
  handel: (
    <g>
      <path d="M-4.6,0.6 L4,0.6 L3,2.8 L-3.8,2.8 Z" fill="currentColor" />
      <rect x={-3.4} y={-1.6} width={1.8} height={2.2} fill="currentColor" />
      <rect x={-1.2} y={-1.6} width={1.8} height={2.2} fill="currentColor" />
      <rect x={1} y={-1.6} width={1.8} height={2.2} fill="currentColor" />
      <path d="M3.4,0.6 L3.4,-3" {...sw} strokeWidth={0.6} />
    </g>
  ),
  geleitzug: (
    <g>
      {[-2.8, 0.2, 3.2].map((y, i) => (
        <path key={i} d={`M${-3.6 + i},${y + 0.6} L${2.6 + i},${y + 0.6} L${3.4 + i},${y - 0.5} L${-3 + i},${y - 0.5} Z`} fill="currentColor" />
      ))}
    </g>
  ),
};

/** Zeichen einer Bedrohungsart (oder Variante), zentriert auf (0,0), Größe etwa 9 Einheiten. */
export function Glyph({ kind, variant }: { kind: ThreatType; variant?: ThreatVariant }) {
  if (variant && VARIANT_GLYPHS[variant]) return <>{VARIANT_GLYPHS[variant]}</>;
  return GLYPHS[kind] ?? <text y={1.8} textAnchor="middle" fontSize={5.5} fontWeight={700} fill="currentColor">{String(kind).slice(0, 1).toUpperCase()}</text>;
}

/** Name einer Art (oder Variante) für Legende und Ansage. */
export function glyphName(kind: ThreatType, variant?: ThreatVariant): string {
  if (variant) return VARIANT_NAMES[variant] ?? String(variant);
  return (THREAT_NAMES as Partial<Record<ThreatType, string>>)[kind] ?? String(kind);
}

/** Kleines Zeichen für Legenden und Listen (HTML). */
export function GlyphIcon({ kind, variant, className }: { kind: ThreatType; variant?: ThreatVariant; className?: string }) {
  return (
    <svg viewBox="-5.5 -5.5 11 11" className={className ?? "inline-block h-4 w-4"} aria-hidden="true">
      <Glyph kind={kind} variant={variant} />
    </svg>
  );
}
