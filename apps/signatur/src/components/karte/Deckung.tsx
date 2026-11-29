// Offene See (Spielerwissen, Wetterkarte): ziehende Regenschauer, Schifffahrtsweg mit Frachtern, Schallbereiche und
// der bekannte Satellitenstreifen im Zug des Überflugs. Dazu Versorger (Geleit) und gehörte Aktivsonar-Pings.
import type { Cover, GameState, Hex } from "../../core.ts";
import { RULES, allHexes, dist } from "../../core.ts";
import { HEX_W, S, center, hexPoints } from "../mapGeom.ts";
import { Versorger } from "./EigeneSchiffe.tsx";
import { Silhouette } from "./Silhouetten.tsx";
import { keepInside, labelHalo, useLabelSize } from "./massstab.ts";

/** Satellitenüberflüge (stehen im Lagebrief): Zug und mittlere Spalte. */
export function satellitePasses(s: GameState): { turn: number; col: number }[] {
  return s.threats
    .filter((t) => t.variant === "satellit")
    .flatMap((t) => t.passes ?? [])
    .sort((a, b) => a.turn - b.turn);
}

function hexesWithin(s: GameState, c: Hex, r: number): Hex[] {
  return allHexes(s.map).filter((h) => dist(h, c) <= r);
}

export function CoverLayer({ state: s, cover, uid, w, h, still }: { state: GameState; cover: Cover; uid: string; w: number; h: number; still: boolean }) {
  const laneTop = center({ c: 0, r: Math.min(...cover.lane) }).y - S;
  const laneBottom = center({ c: 0, r: Math.max(...cover.lane) }).y + S;
  const sat = satellitePasses(s).filter((p) => p.turn === s.turn && s.status === "laufend");
  const half = RULES.open.satellite.halfWidth;
  return (
    <g pointerEvents="none" data-layer="deckung">
      <defs>
        <pattern id={`regen-${uid}`} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
          <line x1="0" y1="0" x2="0" y2="3" stroke="var(--sg-see)" strokeWidth="0.55" opacity={0.75} />
        </pattern>
      </defs>
      <g data-testid="schifffahrtsweg">
        <rect x={0} y={laneTop} width={w} height={laneBottom - laneTop} fill="var(--sg-brass)" opacity={0.1} />
        <line x1={0} y1={laneTop} x2={w} y2={laneTop} stroke="var(--sg-brass)" strokeWidth={0.4} strokeDasharray="3 2" opacity={0.7} />
        <line x1={0} y1={laneBottom} x2={w} y2={laneBottom} stroke="var(--sg-brass)" strokeWidth={0.4} strokeDasharray="3 2" opacity={0.7} />
      </g>
      {cover.sound.map((z, i) => {
        const c = center(z.center);
        return (
          <g key={`s${i}`} data-testid="schallbereich" data-mod={z.mod}>
            <circle cx={c.x} cy={c.y} r={(z.radius + 0.5) * HEX_W} fill={z.mod > 0 ? "var(--sg-siegel)" : "var(--sg-moos)"} opacity={0.06} stroke={z.mod > 0 ? "var(--sg-siegel)" : "var(--sg-moos)"} strokeWidth={0.5} strokeDasharray="1 1.6" />
            <text x={c.x} y={c.y + 1.8} textAnchor="middle" fontSize="5" fontWeight="700" fill={z.mod > 0 ? "var(--sg-siegel)" : "var(--sg-moos)"} opacity={0.75}>
              {z.mod > 0 ? "♪+" : "♪−"}
            </text>
          </g>
        );
      })}
      {cover.fronts.map((f, i) => {
        const c = center(f.center);
        const tip = { x: c.x + f.dc * HEX_W * 0.9, y: c.y + f.dr * HEX_W * 0.8 };
        return (
          <g key={`f${i}`} data-testid="regenschauer">
            {hexesWithin(s, f.center, f.radius).map((h) => (
              <polygon key={`${h.c},${h.r}`} points={hexPoints(h, S * 1.01)} fill={`url(#regen-${uid})`} opacity={0.9} />
            ))}
            <circle cx={c.x} cy={c.y} r={(f.radius + 0.55) * HEX_W} fill="var(--sg-haze)" opacity={0.22} className={still ? undefined : "sg-drift"} />
            <path d={`M${c.x},${c.y} L${tip.x},${tip.y}`} stroke="var(--sg-see)" strokeWidth={0.8} markerEnd={`url(#pfeil-${uid})`} opacity={0.8} />
          </g>
        );
      })}
      <defs>
        <marker id={`pfeil-${uid}`} viewBox="0 0 6 6" refX="5" refY="3" markerWidth="4" markerHeight="4" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="var(--sg-see)" />
        </marker>
      </defs>
      {cover.freighters.map((f) => {
        const c = center(f.pos);
        return (
          <g key={f.id} transform={`translate(${c.x} ${c.y})`} data-testid="frachter">
            <g transform={f.dc < 0 ? "scale(-1 1)" : undefined}>
              <path d="M-5.6,-0.9 L-8.4,-1.6 M-5.6,0.9 L-8.4,1.6" stroke="var(--sg-foam)" strokeWidth={0.55} strokeLinecap="round" opacity={0.85} />
              <g transform="rotate(90) scale(0.95 1.05)" fill="var(--sg-ink2)" stroke="var(--sg-paper)" strokeWidth={0.4} style={{ color: "var(--sg-ink2)" }}>
                <Silhouette k="frachter" />
              </g>
              <path d="M5.8,0 L7.8,0" stroke="var(--sg-ink2)" strokeWidth={0.6} markerEnd={`url(#pfeil-${uid})`} />
            </g>
          </g>
        );
      })}
      {sat.map((p) => {
        const x1 = center({ c: Math.max(0, p.col - half), r: 0 }).x - HEX_W * 0.75;
        const x2 = center({ c: Math.min(s.map.cols - 1, p.col + half), r: 0 }).x + HEX_W * 0.75;
        return (
          <g key={`sat${p.turn}`} data-testid="satellitenstreifen">
            <rect x={x1} y={0} width={x2 - x1} height={h} fill="var(--sg-siegel)" opacity={0.12} />
            <line x1={x1} y1={0} x2={x1} y2={h} stroke="var(--sg-siegel)" strokeWidth={0.5} strokeDasharray="2 1.5" />
            <line x1={x2} y1={0} x2={x2} y2={h} stroke="var(--sg-siegel)" strokeWidth={0.5} strokeDasharray="2 1.5" />
          </g>
        );
      })}
    </g>
  );
}

/** Beschriftungen der offenen See (Schifffahrtsweg, Satellitenstreifen) – über Nacht und Dunst gezeichnet, damit sie
 *  lesbar bleiben: mindestens 12 px, mit Kontrastrand. */
export function CoverLabels({ state: s, cover, w }: { state: GameState; cover: Cover; w: number }) {
  const fsLane = useLabelSize(3.2);
  const fsSat = useLabelSize(3.6);
  const laneTop = center({ c: 0, r: Math.min(...cover.lane) }).y - S;
  const sat = satellitePasses(s).filter((p) => p.turn === s.turn && s.status === "laufend");
  const half = RULES.open.satellite.halfWidth;
  return (
    <g pointerEvents="none" data-layer="deckung-text">
      <text x={2.5} y={laneTop - fsLane * 0.3} fontSize={fsLane} fill="var(--sg-messing)" fontWeight="600" {...labelHalo(fsLane)} data-testid="schifffahrtsweg-text">
        Schifffahrtsweg
      </text>
      {sat.map((p) => {
        const x1 = center({ c: Math.max(0, p.col - half), r: 0 }).x - HEX_W * 0.75;
        const x2 = center({ c: Math.min(s.map.cols - 1, p.col + half), r: 0 }).x + HEX_W * 0.75;
        return (
          <text key={`sat${p.turn}`} x={keepInside((x1 + x2) / 2, `Satellit Zug ${p.turn}`, fsSat, w)} y={Math.max(14, fsSat * 1.2)} textAnchor="middle" fontSize={fsSat} fontWeight="700" fill="var(--sg-siegel)" {...labelHalo(fsSat)}>
            Satellit Zug {p.turn}
          </text>
        );
      })}
    </g>
  );
}

/** Eigener Versorger (Geleit): dem Spieler bekannt; moosgrüne Draufsicht mit Rumpfbalken. */
export function EscortMarker({ state: s }: { state: GameState }) {
  const e = s.escort;
  if (!e) return null;
  const c = center(e.pos);
  const share = Math.max(0, e.hull) / e.hullMax;
  return (
    <g transform={`translate(${c.x.toFixed(2)} ${c.y.toFixed(2)})`} pointerEvents="none" data-testid="versorger" opacity={e.hull > 0 ? 1 : 0.4}>
      <g transform={`rotate(${e.heading.toFixed(1)}) scale(0.92)`} fill="var(--sg-moos)" stroke="var(--sg-paper)" strokeWidth={0.6}>
        <Versorger />
      </g>
      <rect x={-4} y={6.4} width={8} height={1.3} fill="var(--sg-track)" />
      <rect x={-4} y={6.4} width={8 * share} height={1.3} fill={share > 0.5 ? "var(--sg-moos)" : "var(--sg-siegel)"} />
    </g>
  );
}

/** Gehörte Aktivsonar-Pings des letzten Zugs: Ringe, die sich vom Sender ausbreiten. */
export function SonarPings({ hexes, runKey, still }: { hexes: Hex[]; runKey: string; still: boolean }) {
  if (!hexes.length) return null;
  return (
    <g pointerEvents="none" data-testid="aktivsonar" key={runKey}>
      {hexes.map((h, i) => {
        const c = center(h);
        return (
          <g key={i}>
            <circle cx={c.x} cy={c.y} r={HEX_W * 0.6} fill="none" stroke="var(--sg-siegel)" strokeWidth={0.8} opacity={0.8} />
            {!still &&
              [0, 0.6, 1.2].map((d) => (
                <circle key={d} cx={c.x} cy={c.y} r={1} fill="none" stroke="var(--sg-siegel)" strokeWidth={0.7}>
                  <animate attributeName="r" values={`1;${HEX_W * 4}`} dur="1.8s" begin={`${d}s`} repeatCount="3" />
                  <animate attributeName="opacity" values="0.9;0" dur="1.8s" begin={`${d}s`} repeatCount="3" />
                </circle>
              ))}
          </g>
        );
      })}
    </g>
  );
}
