// Eigene Schiffe von oben (Bug nach oben, Länge etwa 12 Einheiten): Korvette, Fregatte, U-Boot, Versorger. Gleicher
// Zeichenstil wie die Spielmarken (Marinetinte, Aussparungen in Papierfarbe), aber frei drehbar und ohne Scheibe.
import type { Depth, ShipClass } from "../../core.ts";

const P = "var(--sg-paper)";

function warship(top: number, bottom: number, b: number): string {
  const mid = top + (bottom - top) * 0.4;
  return `M0,${top} C${b * 0.7},${top + 1.8} ${b},${mid - 2} ${b},${mid} L${b},${bottom - 0.6} Q${b},${bottom} ${b - 0.6},${bottom} L${-b + 0.6},${bottom} Q${-b},${bottom} ${-b},${bottom - 0.6} L${-b},${mid} C${-b},${mid - 2} ${-b * 0.7},${top + 1.8} 0,${top} Z`;
}

function Korvette() {
  return (
    <g>
      <path d={warship(-6.4, 5.6, 2.2)} />
      <circle cy={-3.6} r={0.75} fill={P} opacity={0.75} />
      <path d="M0,-3.6 L0,-5.1" stroke={P} strokeWidth={0.45} opacity={0.75} />
      <rect x={-1.3} y={-2} width={2.6} height={3.2} rx={0.4} fill={P} opacity={0.6} />
      <circle cy={-0.6} r={0.55} />
      <path d="M-1.4,2.2 L-0.5,4.6 M1.4,2.2 L0.5,4.6" stroke={P} strokeWidth={0.55} opacity={0.65} strokeLinecap="round" />
    </g>
  );
}

function Fregatte() {
  return (
    <g>
      <path d={warship(-6.6, 5.8, 2.5)} />
      <circle cy={-4} r={0.75} fill={P} opacity={0.75} />
      <path d="M0,-4 L0,-5.5" stroke={P} strokeWidth={0.45} opacity={0.75} />
      <rect x={-1.6} y={-2.6} width={3.2} height={1.2} rx={0.2} fill={P} opacity={0.45} />
      <rect x={-1.5} y={-1} width={3} height={2.6} rx={0.4} fill={P} opacity={0.6} />
      <circle cy={0.3} r={0.55} />
      <rect x={-1.7} y={2.2} width={3.4} height={3} rx={0.2} fill="none" stroke={P} strokeWidth={0.4} opacity={0.75} />
      <circle cy={3.7} r={0.8} fill="none" stroke={P} strokeWidth={0.3} opacity={0.75} />
    </g>
  );
}

function UBoot() {
  return (
    <g>
      <path d="M0,-6.2 C1.7,-6.2 1.9,-3.6 1.9,-1.4 L1.9,3 C1.9,4.8 1,5.7 0,5.9 C-1,5.7 -1.9,4.8 -1.9,3 L-1.9,-1.4 C-1.9,-3.6 -1.7,-6.2 0,-6.2 Z" />
      <path d="M-3.2,4.8 L3.2,4.8" stroke="currentColor" strokeWidth={0.8} strokeLinecap="round" />
      <path d="M-2.8,-2.2 L2.8,-2.2" stroke="currentColor" strokeWidth={0.6} strokeLinecap="round" />
      <rect x={-0.7} y={-3.3} width={1.4} height={3.2} rx={0.7} fill="none" stroke={P} strokeWidth={0.45} opacity={0.8} />
    </g>
  );
}

export function Versorger() {
  return (
    <g>
      <path d="M0,-6 C2,-5.6 2.5,-4 2.5,-2.4 L2.5,5.2 L-2.5,5.2 L-2.5,-2.4 C-2.5,-4 -2,-5.6 0,-6 Z" />
      <path d="M-1.8,-3.2 L1.8,-3.2 M-1.8,-0.2 L1.8,-0.2 M0,-4.3 L0,1" stroke={P} strokeWidth={0.5} opacity={0.75} strokeLinecap="round" />
      <circle cy={-1.7} r={0.6} fill={P} opacity={0.75} />
      <rect x={-1.8} y={2.6} width={3.6} height={1.6} fill={P} opacity={0.6} />
    </g>
  );
}

/** Eigenes Schiff von oben; getaucht durchscheinend und gestrichelt (das U-Boot ist dann nur zu ahnen). */
export function OwnShip({ cls, depth }: { cls: ShipClass | string; depth?: Depth }) {
  const under = cls === "uboot" && depth && depth !== "aufgetaucht";
  return (
    <g
      fill="var(--sg-ship)"
      stroke="var(--sg-paper)"
      strokeWidth={0.6}
      strokeDasharray={depth === "tief" ? "1.2 0.8" : undefined}
      fillOpacity={depth === "tief" ? 0.45 : under ? 0.75 : 1}
      style={{ color: "var(--sg-ship)" }}
      data-klasse={cls}
    >
      {cls === "uboot" ? <UBoot /> : cls === "fregatte" ? <Fregatte /> : <Korvette />}
    </g>
  );
}
