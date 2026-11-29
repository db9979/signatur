// Gelände der Seekarte: Feldarten mit Tiefenschattierung, Küstenlinie mit Brandung, dezente Wellen. Alles aus den
// Kartendaten abgeleitet (beliebige Größe). Neue Feldarten des Kerns: Farbe in FILL ergänzen, sonst gilt Tiefwasser.
import { memo, useMemo } from "react";
import type { GameMap, Hex, Terrain } from "../../core.ts";
import { allHexes, inBounds, key, neighbors, terrain } from "../../core.ts";
import { S, edgeToward, hexPoints, mapSize } from "../mapGeom.ts";
import { labelHalo, useLabelSize } from "./massstab.ts";

const FILL: Partial<Record<Terrain, string>> = { tief: "var(--sg-deep)", flach: "var(--sg-shallow)", land: "var(--sg-land)" };

function isLand(t: Terrain): boolean {
  return t === "land";
}

/** Abstand jedes Wasserfelds zum nächsten Land (Mehrquellen-Breitensuche). */
function depthMap(m: GameMap): Map<string, number> {
  const d = new Map<string, number>();
  let frontier: Hex[] = allHexes(m).filter((h) => isLand(terrain(m, h)));
  for (const h of frontier) d.set(key(h), 0);
  let step = 0;
  while (frontier.length) {
    step++;
    const next: Hex[] = [];
    for (const h of frontier)
      for (const n of neighbors(h)) {
        if (!inBounds(m, n) || d.has(key(n))) continue;
        d.set(key(n), step);
        next.push(n);
      }
    frontier = next;
  }
  return d;
}

export interface TerrainProps {
  map: GameMap;
  uid: string;
  sea: "ruhig" | "seegang";
  exitLabel?: string;
}

function TerrainImpl({ map, uid, sea, exitLabel }: TerrainProps) {
  const { w, h } = mapSize(map);
  const fsExit = useLabelSize(5.5);
  const geo = useMemo(() => {
    const hexes = allHexes(map);
    const depth = depthMap(map);
    const coast: string[] = [];
    for (const hx of hexes) {
      if (!isLand(terrain(map, hx))) continue;
      for (const n of neighbors(hx)) {
        if (!inBounds(map, n) || isLand(terrain(map, n))) continue;
        const [a, b] = edgeToward(hx, n);
        coast.push(`M${a.x.toFixed(2)},${a.y.toFixed(2)}L${b.x.toFixed(2)},${b.y.toFixed(2)}`);
      }
    }
    return { hexes, depth, coast: coast.join("") };
  }, [map]);
  const water = geo.hexes.filter((hx) => !isLand(terrain(map, hx)));
  return (
    <g data-layer="gelaende">
      <defs>
        <pattern id={`eng-${uid}`} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="3" height="3" fill="var(--sg-narrow)" />
          <line x1="0" y1="0" x2="0" y2="3" stroke="var(--sg-grid)" strokeWidth="1.2" />
        </pattern>
        <pattern id={`well-${uid}`} width="24" height="14" patternUnits="userSpaceOnUse">
          <path d="M2,4 q2,-1.4 4,0 t4,0 M14,11 q2,-1.4 4,0 t4,0" fill="none" stroke="var(--sg-wave)" strokeWidth="0.45" strokeLinecap="round" />
        </pattern>
        <pattern id={`see-${uid}`} width="16" height="9" patternUnits="userSpaceOnUse">
          <path d="M1,3 q2,-2.4 4,0 t4,0 M9,7.5 q2,-2.4 4,0 t4,0" fill="none" stroke="var(--sg-wave)" strokeWidth="0.7" strokeLinecap="round" />
        </pattern>
        <clipPath id={`wasser-${uid}`}>
          {water.map((hx) => (
            <polygon key={key(hx)} points={hexPoints(hx, S * 1.01)} />
          ))}
        </clipPath>
        <radialGradient id={`land-${uid}`} cx="50%" cy="40%" r="75%">
          <stop offset="0" stopColor="var(--sg-land)" />
          <stop offset="1" stopColor="var(--sg-land-edge)" stopOpacity="0.55" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width={w} height={h} fill="var(--sg-land)" />
      <rect x="0" y="0" width={w} height={h} fill={`url(#land-${uid})`} opacity={0.5} />
      {exitLabel && (
        <text x={w / 2} y={Math.max(7.5, fsExit)} textAnchor="middle" fontSize={fsExit} fontWeight="600" fill="var(--sg-ink)" {...labelHalo(fsExit)}>
          {exitLabel}
        </text>
      )}
      {geo.hexes.map((hx) => {
        const t = terrain(map, hx);
        if (isLand(t)) return null;
        const d = geo.depth.get(key(hx)) ?? 1;
        const fill = t === "eng" ? `url(#eng-${uid})` : (FILL[t] ?? "var(--sg-deep)");
        return (
          <g key={key(hx)}>
            <polygon points={hexPoints(hx, S * 1.01)} fill={fill} />
            {t === "tief" && d > 1 && <polygon points={hexPoints(hx, S * 1.01)} fill="var(--sg-abyss)" opacity={Math.min(0.75, (d - 1) * 0.28)} />}
          </g>
        );
      })}
      <g clipPath={`url(#wasser-${uid})`} pointerEvents="none">
        <rect className={sea === "seegang" ? "sg-waves sg-waves-hoch" : "sg-waves"} x={-30} y={-20} width={w + 60} height={h + 40} fill={`url(#${sea === "seegang" ? "see" : "well"}-${uid})`} />
        {sea === "seegang" && <rect className="sg-waves sg-waves-gegen" x={-30} y={-20} width={w + 60} height={h + 40} fill={`url(#well-${uid})`} />}
      </g>
      {water.map((hx) => (
        <polygon key={`g${key(hx)}`} points={hexPoints(hx)} fill="none" stroke="var(--sg-grid)" strokeWidth={0.3} pointerEvents="none" />
      ))}
      <path d={geo.coast} fill="none" stroke="var(--sg-surf)" strokeWidth={2.2} strokeLinecap="round" opacity={0.55} className="sg-surf" pointerEvents="none" />
      <path d={geo.coast} fill="none" stroke="var(--sg-coast)" strokeWidth={0.9} strokeLinecap="round" pointerEvents="none" />
      <rect x="0" y="0" width={w} height={h} fill="none" stroke="var(--sg-land-edge)" strokeWidth={0.6} />
      {/* Lesbare Felder (Treffer beim Antippen, Testhaken): unsichtbar über dem Gelände */}
      <g data-layer="felder">
        {geo.hexes.map((hx) => (
          <polygon key={`f${key(hx)}`} points={hexPoints(hx)} fill="transparent" data-feld={key(hx)} data-terrain={terrain(map, hx)} />
        ))}
      </g>
    </g>
  );
}

export const TerrainLayer = memo(TerrainImpl);


