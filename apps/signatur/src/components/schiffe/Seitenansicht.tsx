// Seitenansichten der Schiffe (eigene Zeichnungen) mit Schadensbild und Feuer. Neue Klassen: einen Eintrag in
// PROFILE ergänzen (Rumpf, Aufbauten, Brandstellen); unbekannte Klassen zeigen den Platzhalter.
import type { ReactNode } from "react";
import type { Depth } from "../../core.ts";
import { SubSide } from "./UBootSeite.tsx";

export interface Profile {
  name: string;
  hull: string; // Rumpf über der Wasserlinie (y = 44)
  parts: ReactNode; // Aufbauten, Masten, Waffen
  burn: [number, number][]; // Stellen für Brand und Rauch
  placeholder?: boolean;
}

const steel = "var(--sg-ship)";
const deck = "var(--sg-ink2)";

export const PROFILE: Record<string, Profile> = {
  korvette: {
    name: "Korvette",
    hull: "M8,36 L150,36 L176,33 L190,30 L184,44 L18,44 Q10,42 8,36 Z",
    parts: (
      <g fill={steel}>
        <rect x="74" y="24" width="44" height="12" rx="1" />
        <path d="M84,24 L92,14 L108,14 L112,24 Z" />
        <rect x="98" y="5" width="2" height="10" />
        <path d="M92,8 L106,8 M95,5 L103,5" stroke={steel} strokeWidth="1.4" />
        <path d="M60,28 L74,28 L74,36 L58,36 Z" />
        <rect x="140" y="31" width="10" height="5" rx="1" />
        <path d="M150,32.5 L162,30.5" stroke={steel} strokeWidth="1.6" />
        <rect x="20" y="33" width="34" height="3" fill={deck} />
      </g>
    ),
    burn: [
      [96, 22],
      [66, 30],
      [140, 31],
    ],
  },
  fregatte: {
    name: "Fregatte",
    hull: "M6,35 L160,35 L184,32 L196,28 L190,44 L16,44 Q8,42 6,35 Z",
    parts: (
      <g fill={steel}>
        <rect x="62" y="21" width="62" height="14" rx="1" />
        <path d="M100,21 L106,10 L122,10 L124,21 Z" />
        <path d="M70,21 L74,13 L86,13 L88,21 Z" />
        <rect x="112" y="1" width="2" height="10" />
        <path d="M106,4 L120,4 M108,1 L118,1" stroke={steel} strokeWidth="1.4" />
        <rect x="79" y="5" width="2" height="8" />
        <path d="M44,26 L62,26 L62,35 L40,35 Z" />
        <rect x="134" y="29" width="14" height="6" rx="1" />
        <path d="M148,31 L164,28.5" stroke={steel} strokeWidth="1.8" />
        <rect x="150" y="33" width="10" height="2" fill={deck} />
        <rect x="14" y="32" width="26" height="3" fill={deck} />
      </g>
    ),
    burn: [
      [110, 18],
      [52, 29],
      [140, 29],
      [78, 18],
    ],
  },
  // Platzhalter für spätere Klassen: Zeichnung ergänzen, Struktur steht.
  zerstoerer: {
    name: "Zerstörer",
    hull: "M4,35 L164,35 L190,31 L198,27 L192,44 L14,44 Q6,42 4,35 Z",
    parts: <rect x="60" y="20" width="70" height="15" rx="2" fill={steel} opacity={0.5} />,
    burn: [[95, 18]],
    placeholder: true,
  },
};

/** Seitenansicht mit Schaden (das U-Boot hat eine eigene Zeichnung mit Tiefe): `damage` 0 (heil) … 1 (gesunken), Feuer an Bord flackert und raucht. */
export function ShipSide(p: { cls: string; damage?: number; fire?: boolean; className?: string; still?: boolean; title?: string; depth?: Depth; layer?: boolean }) {
  if (p.cls === "uboot") return <SubSide depth={p.depth} damage={p.damage} fire={p.fire} layer={p.layer} className={p.className} still={p.still} title={p.title} />;
  const prof = PROFILE[p.cls] ?? PROFILE.zerstoerer!;
  const dmg = Math.max(0, Math.min(1, p.damage ?? 0));
  const scorch = Math.round(dmg * 6);
  const tilt = dmg > 0.6 ? (dmg - 0.6) * 6 : 0;
  return (
    <svg viewBox="0 0 200 54" className={p.className ?? "h-auto w-full"} role="img" aria-label={p.title ?? `${prof.name}${dmg > 0 ? ", beschädigt" : ""}${p.fire ? ", Feuer an Bord" : ""}`} data-schiff={p.cls}>
      <g transform={`rotate(${tilt.toFixed(2)} 100 44)`}>
        {prof.parts}
        <path d={prof.hull} fill={steel} />
        <path d="M14,40 L186,40" stroke="var(--sg-paper)" strokeWidth="0.6" opacity={0.35} />
        {Array.from({ length: scorch }, (_, i) => {
          const x = 30 + ((i * 53) % 140);
          const y = 34 + ((i * 7) % 8);
          return <ellipse key={i} cx={x} cy={y} rx={5 + (i % 3)} ry={2.4} fill="#1b1410" opacity={0.75} />;
        })}
        {p.fire &&
          prof.burn.slice(0, Math.max(1, Math.ceil(dmg * prof.burn.length))).map(([x, y], i) => (
            <g key={i} data-feuer="1">
              <circle cx={x + 4} cy={y - 10} r={6} fill="#4a4a4a" opacity={0.35}>
                {!p.still && <animate attributeName="cy" values={`${y - 6};${y - 22}`} dur="2.4s" repeatCount="indefinite" />}
                {!p.still && <animate attributeName="opacity" values="0.45;0" dur="2.4s" repeatCount="indefinite" />}
              </circle>
              <path d={`M${x - 4},${y + 2} Q${x - 3},${y - 6} ${x},${y - 9} Q${x + 3},${y - 5} ${x + 4},${y + 2} Z`} fill="#f0662a">
                {!p.still && <animate attributeName="opacity" values="1;0.6;0.95;0.7;1" dur="0.6s" repeatCount="indefinite" />}
              </path>
              <path d={`M${x - 2},${y + 2} Q${x - 1},${y - 3} ${x},${y - 5} Q${x + 1},${y - 2} ${x + 2},${y + 2} Z`} fill="#ffd36a" />
            </g>
          ))}
      </g>
      <path d="M0,44 Q12,42 25,44 T50,44 T75,44 T100,44 T125,44 T150,44 T175,44 T200,44 L200,54 L0,54 Z" fill="var(--sg-deep)" />
      {prof.placeholder && (
        <text x="100" y="52" textAnchor="middle" fontSize="6" fill="var(--sg-ink2)">
          Zeichnung folgt
        </text>
      )}
    </svg>
  );
}
