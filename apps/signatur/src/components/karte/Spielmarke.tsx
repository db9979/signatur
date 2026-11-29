// Spielmarke: runde Papierscheibe mit Messingrand, darauf die Draufsicht-Silhouette in Marinetinte. Gegner tragen
// einen siegelroten Innenring (Kennung), Neutrale einen grauen, Eigene einen moosgrünen. Gewissheit bleibt sichtbar:
// sicher = klare Silhouette; vermutet = gestrichelter Rand, durchscheinende gestrichelte Silhouette und „?“.
// Lebendig, wenn eine Tätigkeit bekannt ist (Vignetten); bei reduzierter Bewegung steht alles still.
import type { Activity } from "../../lage/aktivitaet.ts";
import { Silhouette, type SilKey } from "./Silhouetten.tsx";
import { R, VignetteOver, VignetteUnder } from "./Vignetten.tsx";

export type MarkLook = "sicher" | "vermutet" | "wahr" | "tot";
export type MarkSide = "feind" | "neutral" | "eigen";

const SIDE_RING: Record<MarkSide, string> = { feind: "var(--sg-siegel)", neutral: "var(--sg-ink2)", eigen: "var(--sg-moos)" };

export function Spielmarke(p: {
  k: SilKey;
  look?: MarkLook;
  side?: MarkSide;
  activity?: Activity | null;
  still?: boolean;
  badge?: "?" | "!" | null;
  selected?: boolean;
}) {
  const look = p.look ?? "sicher";
  const side = p.side ?? "feind";
  const still = !!p.still;
  const a = look === "tot" ? null : (p.activity ?? null);
  const unsure = look === "vermutet";
  const ring = SIDE_RING[side];
  const truth = look === "wahr" || look === "tot";
  // Fischer und Frachter schaukeln in der Dünung, Flugzeuge legen sich in die Kurve
  const sway = !still && (a === "duenung" || (a === "fliegt" && p.k !== "ujagdheli"));
  return (
    <g data-look={look} data-aktiv={a ?? undefined}>
      {a && <VignetteUnder a={a} still={still} />}
      {p.selected && <circle r={R + 2.9} fill="none" stroke="var(--sg-accent)" strokeWidth={1.1} />}
      <circle r={R} fill="var(--sg-card)" fillOpacity={unsure ? 0.72 : 0.94} stroke="var(--sg-brass)" strokeWidth={truth ? 0.6 : 0.75} strokeDasharray={unsure ? "1.5 0.9" : undefined} />
      <circle r={R - 0.75} fill="none" stroke={ring} strokeWidth={truth ? 1.1 : 0.5} strokeDasharray={unsure ? "1 1" : undefined} opacity={unsure ? 0.75 : 1} />
      <g
        style={{ color: "var(--sg-ink)" }}
        fill="currentColor"
        stroke={unsure ? "currentColor" : "none"}
        strokeWidth={unsure ? 0.32 : undefined}
        strokeDasharray={unsure ? "0.7 0.55" : undefined}
        fillOpacity={unsure ? 0.4 : 1}
        opacity={unsure ? 0.8 : 1}
      >
        {sway && a === "duenung" && (
          <>
            <animateTransform attributeName="transform" type="translate" values="0 -0.3;0 0.3;0 -0.3" dur="3.2s" repeatCount="indefinite" />
            <animateTransform attributeName="transform" type="rotate" values="-3;3;-3" dur="4.1s" repeatCount="indefinite" additive="sum" />
          </>
        )}
        {sway && a === "fliegt" && <animateTransform attributeName="transform" type="rotate" values="-7;7;-7" dur="3.6s" repeatCount="indefinite" />}
        <g transform="scale(1.1)">
          <Silhouette k={p.k} spin={!still && (a === "tastet" || a === "fliegt")} />
        </g>
      </g>
      {a && <VignetteOver a={a} k={p.k} still={still} />}
      {look === "tot" && <path d={`M${-R},${-R} L${R},${R}`} stroke="var(--sg-ink)" strokeWidth={0.9} />}
      {p.badge && (
        <g transform={`translate(${R * 0.78} ${-R * 0.78})`}>
          <circle r={2.3} fill="var(--sg-siegel)" stroke="var(--sg-card)" strokeWidth={0.45} />
          <text y={1.3} textAnchor="middle" fontSize={3.6} fontWeight={700} fill="var(--sg-card)">
            {p.badge}
          </text>
        </g>
      )}
    </g>
  );
}

/** Kleine Spielmarke als HTML-Zeichen (Legende, Listen). */
export function MarkIcon({ k, look, side, className, activity, still = true }: { k: SilKey; look?: MarkLook; side?: MarkSide; className?: string; activity?: Activity | null; still?: boolean }) {
  const pad = activity ? 13 : 7.4;
  return (
    <svg viewBox={`${-pad} ${-pad} ${2 * pad} ${2 * pad}`} className={className ?? "inline-block h-6 w-6"} aria-hidden="true" overflow="visible">
      <Spielmarke k={k} look={look} side={side} activity={activity} still={still} badge={look === "vermutet" ? "?" : null} />
    </svg>
  );
}
