// Lebendige Vignetten um eine Spielmarke (Radius R): Radar tastet (Ring), Aktivsonar (Ringe), Feuer (Mündungsblitz und
// Rauch), Fahrt (Bugwelle, Kielwasser), Flug (Kreisbahn), Überflug (Streifen, Glitzern), Zielen (pulsierender Ring).
// Dünung und Schaukeln wirken auf die Silhouette selbst (siehe Spielmarke). Bei reduzierter Bewegung: ruhige Andeutung.
import type { Activity } from "../../lage/aktivitaet.ts";
import type { SilKey } from "./Silhouetten.tsx";

export const R = 7;

const FIRE_AT: Partial<Record<SilKey, [number, number]>> = {
  batterie: [-2.4, 3.9],
  uboot: [0, -5],
  schnellboot: [0, 3.4],
  zerstoerer: [0, -3.6],
};

function Ring({ from, to, dur, begin = "0s", color, w = 0.6, still }: { from: number; to: number; dur: string; begin?: string; color: string; w?: number; still: boolean }) {
  if (still) return <circle r={(from + to) / 2} fill="none" stroke={color} strokeWidth={w} opacity={0.5} />;
  return (
    <circle r={from} fill="none" stroke={color} strokeWidth={w} opacity={0}>
      <animate attributeName="r" values={`${from};${to}`} dur={dur} begin={begin} repeatCount="indefinite" />
      <animate attributeName="opacity" values="0.75;0" dur={dur} begin={begin} repeatCount="indefinite" />
    </circle>
  );
}

/** Unter der Marke (hinter der Papierscheibe): Ringe, Kielwasser, Kreisbahn, Überflugstreifen. */
export function VignetteUnder({ a, still }: { a: Activity; still: boolean }) {
  switch (a) {
    case "tastet":
      return (
        <g data-vignette="tastet" pointerEvents="none">
          <Ring from={R} to={R * 2} dur="2.6s" color="var(--sg-siegel)" still={still} />
        </g>
      );
    case "sonar":
      return (
        <g data-vignette="sonar" pointerEvents="none">
          <Ring from={R} to={R * 2.3} dur="1.9s" color="var(--sg-siegel)" w={0.7} still={still} />
          {!still && <Ring from={R} to={R * 2.3} dur="1.9s" begin="0.95s" color="var(--sg-siegel)" w={0.7} still={false} />}
        </g>
      );
    case "zielt":
      return (
        <g data-vignette="zielt" pointerEvents="none">
          <circle r={R + 1.4} fill="none" stroke="var(--sg-siegel)" strokeWidth={0.8} strokeDasharray="2.2 1.2">
            {!still && <animate attributeName="opacity" values="0.95;0.25;0.95" dur="0.9s" repeatCount="indefinite" />}
          </circle>
        </g>
      );
    case "fahrt":
      return (
        <g data-vignette="fahrt" pointerEvents="none">
          <path d={`M-1.3,${R - 0.4} L-3.6,${R + 4.4} M1.3,${R - 0.4} L3.6,${R + 4.4}`} stroke="var(--sg-foam)" strokeWidth={0.7} fill="none" strokeLinecap="round" opacity={0.85} />
          <path d={`M0,${R} L0,${R + 5.2}`} stroke="var(--sg-foam)" strokeWidth={1.1} strokeDasharray="1.3 1.1" fill="none" className={still ? undefined : "sg-wake"} />
          <path d={`M-2.8,${-R + 0.3} Q0,${-R - 2.6} 2.8,${-R + 0.3}`} stroke="var(--sg-foam)" strokeWidth={0.8} fill="none" strokeLinecap="round">
            {!still && <animate attributeName="opacity" values="0.95;0.4;0.95" dur="1.4s" repeatCount="indefinite" />}
          </path>
        </g>
      );
    case "fliegt":
      return (
        <g data-vignette="fliegt" pointerEvents="none">
          <circle r={R + 2.2} fill="none" stroke="var(--sg-see)" strokeWidth={0.45} strokeDasharray="1 1.4" opacity={0.8} />
          <g>
            {!still && <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="7s" repeatCount="indefinite" />}
            <path d={`M1.6,${-R - 2.2} L-1,${-R - 3.3} L-0.4,${-R - 2.2} L-1,${-R - 1.1} Z`} fill="var(--sg-see)" />
          </g>
        </g>
      );
    case "ueberflug":
      return (
        <g data-vignette="ueberflug" pointerEvents="none">
          <rect x={-2.4} y={-R - 3} width={4.8} height={2 * R + 6} fill="var(--sg-siegel)" opacity={0.16}>
            {!still && <animateTransform attributeName="transform" type="translate" values={`${-R - 2} 0;${R + 2} 0`} dur="3.2s" repeatCount="indefinite" />}
          </rect>
        </g>
      );
    case "duenung":
      return (
        <g data-vignette="duenung" pointerEvents="none">
          <path d={`M-4.8,${R + 1.6} q1.2,-1 2.4,0 t2.4,0 t2.4,0 t2.4,0`} stroke="var(--sg-foam)" strokeWidth={0.6} fill="none" opacity={0.85}>
            {!still && <animateTransform attributeName="transform" type="translate" values="-0.8 0;0.8 0;-0.8 0" dur="3.4s" repeatCount="indefinite" />}
          </path>
        </g>
      );
    default:
      return null;
  }
}

/** Über der Silhouette: Mündungsblitz und Rauch, Glitzern der Solarflügel. */
export function VignetteOver({ a, k, still }: { a: Activity; k: SilKey; still: boolean }) {
  if (a === "feuert") {
    const [x, y] = FIRE_AT[k] ?? [0, -4];
    return (
      <g data-vignette="feuert" pointerEvents="none" transform={`translate(${x} ${y})`}>
        {[0, 0.7, 1.4].map((d, i) => (
          <circle key={i} cx={0} cy={0} r={0.9} fill="var(--sg-ink2)" opacity={still ? 0.35 - i * 0.1 : 0} transform={still ? `translate(${-i * 1.2} ${-i * 1.6})` : undefined}>
            {!still && (
              <>
                <animate attributeName="cy" values="0;-6" dur="2.1s" begin={`${d}s`} repeatCount="indefinite" />
                <animate attributeName="cx" values="0;-2.4" dur="2.1s" begin={`${d}s`} repeatCount="indefinite" />
                <animate attributeName="r" values="0.8;2.6" dur="2.1s" begin={`${d}s`} repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.6;0" dur="2.1s" begin={`${d}s`} repeatCount="indefinite" />
              </>
            )}
          </circle>
        ))}
        <path d="M0,-2.4 L0.6,-0.6 L2.4,0 L0.6,0.6 L0,2.4 L-0.6,0.6 L-2.4,0 L-0.6,-0.6 Z" fill="#f0662a" opacity={still ? 0.85 : 0}>
          {!still && <animate attributeName="opacity" values="0;1;0.2;0.9;0;0" dur="1.1s" repeatCount="indefinite" />}
        </path>
        <circle r={0.8} fill="#ffd36a" opacity={still ? 0.9 : 0}>
          {!still && <animate attributeName="opacity" values="0;1;0.3;1;0;0" dur="1.1s" repeatCount="indefinite" />}
        </circle>
      </g>
    );
  }
  if (a === "ueberflug") {
    return (
      <g data-vignette="glanz" pointerEvents="none" transform="translate(3 -2.2)">
        <path d="M0,-1.8 L0.35,-0.35 L1.8,0 L0.35,0.35 L0,1.8 L-0.35,0.35 L-1.8,0 L-0.35,-0.35 Z" fill="#fff6c8" stroke="var(--sg-brass)" strokeWidth={0.2} opacity={still ? 0.9 : 0}>
          {!still && <animate attributeName="opacity" values="0;0;1;0;0" dur="2.4s" repeatCount="indefinite" />}
        </path>
      </g>
    );
  }
  return null;
}
