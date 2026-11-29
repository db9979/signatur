// Karte als SVG. Während der Fahrt nur eigenes Schiff, Weg, Verdachtsmarken und Peilungen; die wahre Lage
// (Bedrohungen, Kontakte) erst in der Nachbesprechung (truth = true).
import { useId } from "react";
import type { GameState, Hex, TurnView } from "../core.ts";
import { bearing, exitDistances, key, terrain } from "../core.ts";
import { PAD, S, SQ3, TOP, center, hexPoints } from "./mapGeom.ts";
import { ReplayLayer, TruthLayer } from "./TruthLayer.tsx";

const FILL = { tief: "var(--sg-deep)", flach: "var(--sg-shallow)", land: "var(--sg-land)" } as const;

export interface HexMapProps {
  state: GameState;
  reachable?: Hex[];
  path?: Hex[];
  refBearing?: number | null;
  truth?: boolean;
  replay?: TurnView; // Nachbesprechung: Lage in diesem Zug aus Gegnersicht
  onHex?: (h: Hex) => void;
  label?: string;
}

export function HexMap(p: HexMapProps) {
  const s = p.state;
  const uid = useId().replace(/:/g, "");
  const w = S * SQ3 * (s.map.cols + 0.5) + 2 * PAD;
  const h = S * (1.5 * (s.map.rows - 1) + 2) + 2 * PAD + TOP;
  const reach = new Set((p.reachable ?? []).map(key));
  const exitD = p.reachable ? exitDistances(s.map) : null;
  const shipPos = p.replay ? p.replay.to : s.ship.pos;
  const ship = center(shipPos);
  const hexes: Hex[] = [];
  for (let r = 0; r < s.map.rows; r++) for (let c = 0; c < s.map.cols; c++) hexes.push({ c, r });
  // Weg bis zum gezeigten Zug (Nachbesprechung) oder ganz
  const track = (p.replay ? [s.map.start, ...s.log.slice(0, p.replay.turn).flatMap((t) => t.orders.path)] : s.ship.track).map(center);
  const heading = p.replay ? replayHeading(s, p.replay.turn) : s.ship.heading;
  const pathPts = [s.ship.pos, ...(p.path ?? [])].map(center);
  const ray = (from: { x: number; y: number }, deg: number, len = 260) => ({
    x2: from.x + Math.sin((deg * Math.PI) / 180) * len,
    y2: from.y - Math.cos((deg * Math.PI) / 180) * len,
  });
  const marks = s.marks.filter((m) => m.source === "lagebrief" || m.source === "mine" || m.source === "heli" || m.turn >= s.turn - 1);

  return (
    <svg
      viewBox={`0 0 ${w.toFixed(1)} ${h.toFixed(1)}`}
      className="block h-auto w-full select-none"
      role="img"
      aria-label={p.label ?? "Seekarte des Kalvarsunds"}
      data-testid="karte"
    >
      <defs>
        <pattern id={`eng-${uid}`} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="3" height="3" fill="var(--sg-narrow)" />
          <line x1="0" y1="0" x2="0" y2="3" stroke="var(--sg-grid)" strokeWidth="1.2" />
        </pattern>
        <clipPath id={`clip-${uid}`}>
          <rect x="0" y="0" width={w} height={h} />
        </clipPath>
      </defs>
      <rect x="0" y="0" width={w} height={h} fill="var(--sg-land)" />
      <text x={w / 2} y={TOP - 1.5} textAnchor="middle" fontSize="5.5" fontWeight="600" fill="var(--sg-ink)">
        ▲ Ausgang Nord
      </text>
      {hexes.map((hx) => {
        const t = terrain(s.map, hx);
        const fill = t === "eng" ? `url(#eng-${uid})` : FILL[t];
        const canGo = reach.has(key(hx));
        return (
          <polygon
            key={key(hx)}
            className="sg-hex"
            points={hexPoints(hx)}
            fill={fill}
            stroke={t === "land" ? "var(--sg-land-edge)" : "var(--sg-grid)"}
            strokeWidth={t === "land" ? 0.35 : 0.3}
            data-hex={key(hx)}
            data-reach={canGo ? "1" : undefined}
            data-exit={canGo && exitD ? exitD.get(key(hx)) : undefined}
            onClick={p.onHex && t !== "land" ? () => p.onHex?.(hx) : undefined}
            style={{ cursor: canGo ? "pointer" : undefined }}
          />
        );
      })}
      {(p.reachable ?? []).map((hx) => (
        <polygon key={`r${key(hx)}`} points={hexPoints(hx, S * 0.82)} fill="var(--sg-reach)" pointerEvents="none" />
      ))}
      <g clipPath={`url(#clip-${uid})`} pointerEvents="none">
        {!p.replay && s.bearings.map((b, i) => {
          const from = center(b.from);
          const age = s.turn - 1 - b.turn;
          return (
            <line
              key={`b${i}`}
              x1={from.x}
              y1={from.y}
              {...ray(from, b.bearing)}
              stroke={b.label === "Feuerleitung" ? "var(--sg-siegel)" : "var(--sg-messing)"}
              strokeWidth={0.7}
              strokeDasharray="2 1.4"
              opacity={age <= 0 ? 0.95 : age === 1 ? 0.55 : 0.3}
            />
          );
        })}
        {p.refBearing !== undefined && p.refBearing !== null && (
          <line x1={ship.x} y1={ship.y} {...ray(ship, p.refBearing, 40)} stroke="var(--sg-see)" strokeWidth={0.6} strokeDasharray="0.8 1.2" />
        )}
      </g>
      {track.length > 1 && (
        <polyline
          points={track.map((t) => `${t.x},${t.y}`).join(" ")}
          fill="none"
          stroke="var(--sg-ink)"
          strokeWidth={0.7}
          strokeDasharray="1.5 1"
          opacity={0.6}
          pointerEvents="none"
        />
      )}
      {pathPts.length > 1 && (
        <polyline
          points={pathPts.map((t) => `${t.x},${t.y}`).join(" ")}
          fill="none"
          stroke="var(--sg-accent)"
          strokeWidth={1.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
          data-testid="geplanter-weg"
        />
      )}
      {!p.truth &&
        !p.replay &&
        marks.map((m) => {
          const c = center(m.pos);
          return (
            <g key={m.id} pointerEvents="none" data-testid="marke">
              <circle cx={c.x} cy={c.y} r={S * 0.72} fill="var(--sg-card)" fillOpacity={0.55} stroke="var(--sg-siegel)" strokeWidth={0.6} strokeDasharray="1.6 1" />
              <text x={c.x} y={c.y + 1.6} textAnchor="middle" fontSize="4.6" fontWeight="700" fill="var(--sg-siegel)">
                {m.label}
              </text>
            </g>
          );
        })}
      {p.truth && !p.replay && <TruthLayer state={s} />}
      {p.replay && <ReplayLayer state={s} view={p.replay} />}
      <g transform={`translate(${ship.x} ${ship.y}) rotate(${heading})`} pointerEvents="none" data-testid="schiff">
        <path d="M0,-6.2 L2.3,-1.5 L2.3,4.6 L0,5.8 L-2.3,4.6 L-2.3,-1.5 Z" fill="var(--sg-ship)" stroke="var(--sg-paper)" strokeWidth={0.7} />
        {s.ship.fire && !p.replay && <circle cx="0" cy="0.5" r="1.3" fill="#e07a4a" />}
      </g>
    </svg>
  );
}

/** Fahrtrichtung nach Zug `turn`: Richtung des letzten Zugs, in dem das Schiff gefahren ist. */
function replayHeading(s: GameState, turn: number): number {
  for (let i = turn - 1; i >= 0; i--) {
    const t = s.log[i];
    if (t && (t.from.c !== t.to.c || t.from.r !== t.to.r)) return bearing(t.from, t.to);
  }
  return 0;
}
