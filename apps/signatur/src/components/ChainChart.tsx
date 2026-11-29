// Kettenverlauf als Linie über die Züge (0–5), höchster Stand markiert.
import type { ChainSeries } from "../core.ts";
import { CHAIN_NAMES, RULES } from "../core.ts";

const COLORS = ["var(--sg-siegel)", "var(--sg-see)", "var(--sg-brass)", "var(--sg-moos)"];

export function ChainChart({ series, turns: given }: { series: ChainSeries[]; turns?: number }) {
  const W = 320;
  const H = 150;
  const L = 62;
  const B = 18;
  // Zuganzahl der Fahrt (Missionen und Schnellfahrt weichen von RULES.turns ab), nie weniger als gefahren
  const turns = Math.max(2, given ?? RULES.turns, ...series.map((x) => x.values.length));
  const x = (t: number) => L + ((t - 1) / (turns - 1)) * (W - L - 8);
  const y = (v: number) => 8 + (1 - v / 5) * (H - B - 8);
  return (
    <figure data-testid="kettenverlauf">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Kettenverlauf je Zug">
        {CHAIN_NAMES.map((n, v) => (
          <g key={n}>
            <line x1={L} x2={W - 8} y1={y(v)} y2={y(v)} stroke="var(--sg-rule)" strokeWidth={0.6} />
            <text x={L - 4} y={y(v) + 3} textAnchor="end" fontSize="8.5" fill="var(--sg-ink2)">
              {v} {n}
            </text>
          </g>
        ))}
        {Array.from({ length: turns }, (_, i) => (
          <text key={i} x={x(i + 1)} y={H - 4} textAnchor="middle" fontSize="8" fill="var(--sg-ink2)">
            {i + 1}
          </text>
        ))}
        {series.map((s, i) => {
          const c = COLORS[i % COLORS.length];
          if (!s.values.length) return null;
          return (
            <g key={s.sideId}>
              <polyline
                points={s.values.map((v, t) => `${x(t + 1)},${y(v)}`).join(" ")}
                fill="none"
                stroke={c}
                strokeWidth={2}
                strokeLinejoin="round"
              />
              {s.max > 0 && <circle cx={x(s.maxTurn)} cy={y(s.max)} r={3.5} fill={c} />}
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-3 text-xs text-ink2">
        {series.map((s, i) => (
          <span key={s.sideId}>
            <span style={{ color: COLORS[i % COLORS.length] }}>━</span> {s.label}: höchster Stand {s.max}
            {s.max > 0 ? ` (${CHAIN_NAMES[s.max]}, Zug ${s.maxTurn})` : ""}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
