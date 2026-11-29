// Draufsicht-Silhouetten der Einheiten (eigene Zeichnungen, Bug nach oben), zentriert auf (0,0), innerhalb eines
// Kreises mit Radius 5. Flächen erben die Füllung (currentColor = Marinetinte), Linien setzen fill="none" und erben
// Strich und Strichmuster – so kann die Spielmarke dieselbe Zeichnung klar (sicher) oder gestrichelt (vermutet) zeigen.
// Aussparungen (Aufbauten, Decks) in Papierfarbe. Antenne und Rotor drehen sich, wenn die Einheit aktiv ist (spin).
import type { ReactNode } from "react";
import type { ThreatType, ThreatVariant, UnitKey } from "../../core.ts";

export type SilKey = UnitKey | "versorger" | "frachter";

const K = "var(--sg-card)"; // Aussparung
const ln = (w = 0.5) => ({ fill: "none", stroke: "currentColor", strokeWidth: w, strokeLinecap: "round", strokeLinejoin: "round" }) as const;
const cut = (w = 0.45) => ({ fill: "none", stroke: K, strokeWidth: w, strokeLinecap: "round", strokeLinejoin: "round", strokeDasharray: "none" }) as const;

/** Schlanker Kriegsschiffsrumpf: Bug oben bei y = top, Heckspiegel bei y = bottom, halbe Breite b. */
function hull(top: number, bottom: number, b: number): string {
  const mid = top + (bottom - top) * 0.42;
  return `M0,${top} C${b * 0.75},${top + 1.3} ${b},${mid - 1.6} ${b},${mid} L${b},${bottom} L${-b},${bottom} L${-b},${mid} C${-b},${mid - 1.6} ${-b * 0.75},${top + 1.3} 0,${top} Z`;
}

/** Völliger Handelsschiffsrumpf: runder Bug, gerades Heck. */
function merchant(top: number, bottom: number, b: number): string {
  return `M0,${top} C${b * 0.85},${top + 0.4} ${b},${top + 1.6} ${b},${top + 3} L${b},${bottom} L${-b},${bottom} L${-b},${top + 3} C${-b},${top + 1.6} ${-b * 0.85},${top + 0.4} 0,${top} Z`;
}

function Mine({ x, y, r = 1.25 }: { x: number; y: number; r?: number }) {
  const horns = [0, 60, 120, 180, 240, 300].map((a) => {
    const t = (a * Math.PI) / 180;
    return { x1: x + Math.cos(t) * r, y1: y + Math.sin(t) * r, x2: x + Math.cos(t) * (r + 0.8), y2: y + Math.sin(t) * (r + 0.8) };
  });
  return (
    <g>
      {horns.map((h, i) => (
        <g key={i}>
          <line x1={h.x1} y1={h.y1} x2={h.x2} y2={h.y2} {...ln(0.45)} />
          <circle cx={h.x2} cy={h.y2} r={0.32} />
        </g>
      ))}
      <circle cx={x} cy={y} r={r} />
      <circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.28} fill={K} opacity={0.7} />
    </g>
  );
}

function Freighter({ dx = 0, dy = 0, s = 1 }: { dx?: number; dy?: number; s?: number }) {
  return (
    <g transform={`translate(${dx} ${dy}) scale(${s})`}>
      <path d={merchant(-4.8, 4.4, 1.9)} />
      <path d="M-1.2,-2.4 L1.2,-2.4 M-1.2,-0.9 L1.2,-0.9 M-1.2,0.6 L1.2,0.6 M0,-3 L0,1.6" {...cut(0.4)} />
      <rect x={-1.5} y={2.5} width={3} height={1.1} fill={K} />
    </g>
  );
}

/** Drehbare Radarantenne um den Mast (0,0). */
function Antenna({ spin }: { spin: boolean }) {
  return (
    <g data-teil="antenne">
      {spin && <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="2.6s" repeatCount="indefinite" />}
      <path d="M-4.7,-2.2 Q0,-4.4 4.7,-2.2 L4.7,-1.2 Q0,-3.2 -4.7,-1.2 Z" />
      <path d="M0,-2.6 L0,0" {...ln(0.7)} />
    </g>
  );
}

/** Hauptrotor des Hubschraubers (Nabe bei 0,−0.4). */
function Rotor({ spin }: { spin: boolean }) {
  return (
    <g transform="translate(0 -0.4)">
      <g data-teil="rotor">
        {spin && <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="0.5s" repeatCount="indefinite" />}
        <path d="M-3.4,-3.4 L3.4,3.4 M3.4,-3.4 L-3.4,3.4" {...ln(0.55)} />
        {spin && <circle r={4.6} fill="currentColor" opacity={0.12} stroke="none" />}
      </g>
      <circle r={0.55} />
    </g>
  );
}

const HELI_BODY = (
  <>
    <path d="M0,-2.8 C1.3,-2.8 1.5,-1 1.4,0.6 C1.3,1.8 0.6,2.2 0,2.2 C-0.6,2.2 -1.3,1.8 -1.4,0.6 C-1.5,-1 -1.3,-2.8 0,-2.8 Z" />
    <rect x={-0.35} y={1.8} width={0.7} height={3} rx={0.3} />
    <path d="M-1.1,4.6 L1.1,4.6" {...ln(0.55)} />
    <path d="M-0.6,-1.9 Q0,-2.3 0.6,-1.9" {...cut(0.4)} />
  </>
);

const SIL: Record<SilKey, ReactNode> = {
  // Küstenradar: Betriebsgebäude, Mast, darüber die drehbare Parabolantenne
  kuestenradar: (
    <g>
      <rect x={-2.6} y={0.8} width={5.2} height={3.6} rx={0.5} />
      <path d="M-1.8,2.6 L1.8,2.6" {...cut(0.4)} />
      <circle r={1.25} />
      <Antenna spin={false} />
    </g>
  ),
  // Peilstation: Ring aus Antennenmasten um die Empfangshütte
  peilstation: (
    <g>
      <circle r={3.9} {...ln(0.35)} />
      {Array.from({ length: 10 }, (_, i) => {
        const t = (i * 36 * Math.PI) / 180;
        return <circle key={i} cx={Math.cos(t) * 3.9} cy={Math.sin(t) * 3.9} r={0.62} />;
      })}
      <rect x={-1.4} y={-1.4} width={2.8} height={2.8} rx={0.3} />
      <path d="M-0.6,-0.6 L0.6,0.6 M0.6,-0.6 L-0.6,0.6" {...cut(0.35)} />
    </g>
  ),
  // Seefernaufklärer: viermotoriges Flugzeug von oben
  aufklaerer: (
    <g>
      <path d="M0,-4.9 C0.75,-4.9 0.85,-3.9 0.85,-3 L0.85,3.4 L0.35,4.7 L-0.35,4.7 L-0.85,3.4 L-0.85,-3 C-0.85,-3.9 -0.75,-4.9 0,-4.9 Z" />
      <path d="M-4.9,-0.9 L4.9,-0.9 L4.9,0 L0.8,1.1 L-0.8,1.1 L-4.9,0 Z" />
      <path d="M-2.1,3.5 L2.1,3.5 L2.1,4.2 L-2.1,4.2 Z" />
      {[-3.4, -1.9, 1.9, 3.4].map((x) => (
        <rect key={x} x={x - 0.35} y={-2} width={0.7} height={1.4} rx={0.3} />
      ))}
      <path d="M0,-3.9 L0,-3.1" {...cut(0.5)} />
    </g>
  ),
  // Flugkörperbatterie: Werferfahrzeug mit Fahrerhaus, Rädern und zwei Startrohren (schräg geparkt)
  batterie: (
    <g transform="rotate(32)">
      {[-3.2, -1.2, 1, 3].map((y) => (
        <g key={y}>
          <rect x={-2.35} y={y - 0.5} width={0.6} height={1} rx={0.2} />
          <rect x={1.75} y={y - 0.5} width={0.6} height={1} rx={0.2} />
        </g>
      ))}
      <rect x={-1.8} y={-4.8} width={3.6} height={2} rx={0.6} />
      <rect x={-1.25} y={-4.3} width={2.5} height={0.7} fill={K} />
      <rect x={-1.8} y={-2.4} width={3.6} height={6.9} rx={0.3} />
      <rect x={-1.45} y={-1.9} width={1.25} height={6} rx={0.6} fill={K} />
      <rect x={0.2} y={-1.9} width={1.25} height={6} rx={0.6} fill={K} />
      <circle cx={-0.82} cy={3.5} r={0.42} />
      <circle cx={0.82} cy={3.5} r={0.42} />
    </g>
  ),
  // U-Boot: Zigarrenrumpf, Turm mit Tiefenrudern, Kreuzruder am Heck
  uboot: (
    <g>
      <path d="M0,-5 C1.3,-5 1.5,-3 1.5,-1 L1.5,2.4 C1.5,3.9 0.8,4.6 0,4.8 C-0.8,4.6 -1.5,3.9 -1.5,2.4 L-1.5,-1 C-1.5,-3 -1.3,-5 0,-5 Z" />
      <path d="M-2.7,3.9 L2.7,3.9" {...ln(0.75)} />
      <path d="M-2.3,-1.6 L2.3,-1.6" {...ln(0.55)} />
      <rect x={-0.55} y={-2.7} width={1.1} height={2.6} rx={0.55} {...cut(0.4)} />
    </g>
  ),
  // Schnellboot: schlanker Rumpf, Geschütz vorn, Brücke, zwei Flugkörperbehälter achtern
  schnellboot: (
    <g>
      <path d={hull(-5, 4.6, 1.55)} />
      <circle cy={-2.6} r={0.5} fill={K} />
      <rect x={-0.85} y={-1.4} width={1.7} height={2} rx={0.3} fill={K} />
      <path d="M-1,1.9 L-0.35,4 M1,1.9 L0.35,4" {...cut(0.5)} />
    </g>
  ),
  // Küstenfischer: kurzer Rumpf, Ruderhaus achtern, Ausleger, Netz hinterher
  fischer: (
    <g>
      <path d={merchant(-4.4, 3.6, 2.1)} />
      <rect x={-1.15} y={0.9} width={2.3} height={1.9} rx={0.3} fill={K} />
      <path d="M-1.7,-0.8 L-4.8,-2.8 M1.7,-0.8 L4.8,-2.8" {...ln(0.5)} />
      <path d="M-3.2,4.9 Q0,3.3 3.2,4.9" {...ln(0.45)} strokeDasharray="0.6 0.6" />
      <path d="M0,-3.2 L0,-0.6" {...cut(0.4)} />
    </g>
  ),
  // Minenfeld: drei Ankertauminen mit Hörnern
  minenfeld: (
    <g>
      <Mine x={0} y={-2.3} />
      <Mine x={-2.5} y={2} />
      <Mine x={2.5} y={2} />
    </g>
  ),
  // U-Jagd-Hubschrauber: Rumpf, Heckausleger, Heckrotor, drehbarer Hauptrotor
  ujagdheli: (
    <g>
      {HELI_BODY}
      <Rotor spin={false} />
    </g>
  ),
  // U-Jagd-Fregatte: Rumpf, Brücke mit Mast, Landedeck achtern, Schleppsonar dahinter
  ujagdfregatte: (
    <g>
      <path d={hull(-5, 3.6, 1.7)} />
      <circle cy={-3} r={0.45} fill={K} />
      <rect x={-1} y={-1.8} width={2} height={2.4} rx={0.3} fill={K} />
      <circle cy={-0.6} r={0.45} />
      <rect x={-1.1} y={1.2} width={2.2} height={2} rx={0.2} {...cut(0.35)} />
      <path d="M0,3.8 L0,5" {...ln(0.4)} strokeDasharray="0.5 0.4" />
    </g>
  ),
  // Horchkette: Kabel mit Horchbojen schräg über die Marke
  horchkette: (
    <g>
      <path d="M-4.8,3.2 Q-2.4,0.6 0,0 T4.8,-3.2" {...ln(0.5)} />
      {[
        [-3.3, 2],
        [0, 0],
        [3.3, -2],
      ].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r={1.2} />
          <circle cx={x} cy={y} r={0.4} fill={K} />
          <path d={`M${(x as number) - 0.9},${(y as number) + 1.9} L${(x as number) + 0.9},${(y as number) + 1.9}`} {...ln(0.4)} />
        </g>
      ))}
    </g>
  ),
  // Aufklärungssatellit: Körper, zwei Solarflügel mit Zellen, Antennenschüssel
  satellit: (
    <g transform="rotate(-28)">
      <rect x={-4.9} y={-1.1} width={3.2} height={2.2} rx={0.15} />
      <rect x={1.7} y={-1.1} width={3.2} height={2.2} rx={0.15} />
      <path d="M-3.85,-1.1 L-3.85,1.1 M-2.75,-1.1 L-2.75,1.1 M2.75,-1.1 L2.75,1.1 M3.85,-1.1 L3.85,1.1 M-4.9,0 L-1.7,0 M1.7,0 L4.9,0" {...cut(0.25)} />
      <path d="M-1.7,0 L1.7,0" {...ln(0.5)} />
      <rect x={-1.1} y={-1.6} width={2.2} height={3.2} rx={0.3} />
      <circle cy={-2.4} r={0.8} {...ln(0.45)} />
    </g>
  ),
  // Zerstörer: langer Rumpf, zwei Geschütztürme, zwei Aufbauten, Schornstein
  zerstoerer: (
    <g>
      <path d={hull(-5.1, 4.7, 1.85)} />
      <circle cy={-3} r={0.6} fill={K} />
      <path d="M0,-3 L0,-4.1" {...cut(0.35)} />
      <rect x={-1.1} y={-1.8} width={2.2} height={1.8} rx={0.3} fill={K} />
      <rect x={-0.6} y={0.4} width={1.2} height={1.2} rx={0.5} fill={K} />
      <rect x={-1} y={2} width={2} height={0.9} rx={0.2} fill={K} />
      <circle cy={3.8} r={0.55} fill={K} />
    </g>
  ),
  // Funkpeilstelle: gekreuzte Rahmenantennen über der Hütte, Abspannseile
  funkpeil: (
    <g>
      <ellipse rx={4.4} ry={1.3} {...ln(0.55)} />
      <ellipse rx={1.3} ry={4.4} {...ln(0.55)} />
      <path d="M-3.4,-3.4 L-1.2,-1.2 M3.4,-3.4 L1.2,-1.2 M-3.4,3.4 L-1.2,1.2 M3.4,3.4 L1.2,1.2" {...ln(0.3)} strokeDasharray="0.5 0.5" />
      <rect x={-1.2} y={-1.2} width={2.4} height={2.4} rx={0.3} />
      <circle r={0.45} fill={K} />
    </g>
  ),
  // Handelsschiff: völliger Rumpf, Ladeluken, Brücke achtern
  handel: <Freighter />,
  // Geleitzug: drei Frachter in Formation
  geleitzug: (
    <g>
      <Freighter dx={-2.2} dy={-1.2} s={0.52} />
      <Freighter dx={2.2} dy={-1.2} s={0.52} />
      <Freighter dx={0} dy={2.4} s={0.52} />
    </g>
  ),
  // Eigener Versorger: Frachtrumpf mit Ladebäumen
  versorger: (
    <g>
      <path d={merchant(-4.8, 4.4, 2)} />
      <path d="M-1.5,-2.6 L1.5,-2.6 M-1.5,0 L1.5,0 M0,-3.4 L0,0.8" {...cut(0.45)} />
      <circle cy={-1.3} r={0.5} fill={K} />
      <rect x={-1.5} y={2.3} width={3} height={1.3} fill={K} />
    </g>
  ),
  frachter: <Freighter />,
};

/** Silhouette einer Einheit (Variante vor Typ); unbekannte Arten bekommen den Anfangsbuchstaben. */
export function Silhouette({ k, spin = false }: { k: SilKey | string; spin?: boolean }) {
  if (spin && k === "kuestenradar")
    return (
      <g>
        <rect x={-2.6} y={0.8} width={5.2} height={3.6} rx={0.5} />
        <path d="M-1.8,2.6 L1.8,2.6" {...cut(0.4)} />
        <circle r={1.25} />
        <Antenna spin />
      </g>
    );
  if (spin && k === "ujagdheli")
    return (
      <g>
        {HELI_BODY}
        <Rotor spin />
      </g>
    );
  const node = (SIL as Record<string, ReactNode>)[k];
  if (node) return <>{node}</>;
  return (
    <text y={1.9} textAnchor="middle" fontSize={5.5} fontWeight={700} fill="currentColor" stroke="none">
      {String(k).slice(0, 1).toUpperCase()}
    </text>
  );
}

export function silKey(kind: ThreatType, variant?: ThreatVariant): SilKey {
  return variant ?? kind;
}
