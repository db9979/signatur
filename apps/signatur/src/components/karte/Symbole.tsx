// Kartenzeichen der Bedrohungen: Draufsicht-Silhouetten (Silhouetten.tsx) auf runden Spielmarken (Spielmarke.tsx).
// Neue Gegner tragen einen alten Typ und eine Variante; die Variante bestimmt das Zeichen. Unbekannte Arten bekommen
// den Anfangsbuchstaben.
import type { ThreatType, ThreatVariant } from "../../core.ts";
import { THREAT_NAMES, VARIANT_NAMES } from "../../core.ts";
import { MarkIcon, type MarkLook } from "./Spielmarke.tsx";
import { Silhouette, silKey } from "./Silhouetten.tsx";

/** Silhouette einer Bedrohungsart (oder Variante), zentriert auf (0,0), Größe etwa 10 Einheiten. */
export function Glyph({ kind, variant }: { kind: ThreatType; variant?: ThreatVariant }) {
  return (
    <g fill="currentColor">
      <Silhouette k={silKey(kind, variant)} />
    </g>
  );
}

/** Name einer Art (oder Variante) für Legende und Ansage. */
export function glyphName(kind: ThreatType, variant?: ThreatVariant): string {
  if (variant) return VARIANT_NAMES[variant] ?? String(variant);
  return (THREAT_NAMES as Partial<Record<ThreatType, string>>)[kind] ?? String(kind);
}

/** Kleine Spielmarke für Legenden und Listen (HTML). */
export function GlyphIcon({ kind, variant, className, look }: { kind: ThreatType; variant?: ThreatVariant; className?: string; look?: MarkLook }) {
  return <MarkIcon k={silKey(kind, variant)} look={look} className={className ?? "inline-block h-6 w-6"} />;
}
