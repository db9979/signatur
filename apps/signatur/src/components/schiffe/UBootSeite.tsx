// Seitenansicht des eigenen U-Boots (eigene Zeichnung): aufgetaucht, auf Sehrohrtiefe (nur Turm und Sehrohr über
// Wasser) oder tief (ganz unter Wasser, Sprungschicht als Linie), mit Schadensbild (Beulen, Lecks, Luftblasen) und
// Feuer nur aufgetaucht.
import type { Depth } from "../../core.ts";

const steel = "var(--sg-ship)";
const DIVE: Record<Depth, number> = { aufgetaucht: 0, sehrohr: 13, tief: 27 };

export function SubSide(p: { depth?: Depth; damage?: number; fire?: boolean; layer?: boolean; className?: string; still?: boolean; title?: string }) {
  const depth = p.depth ?? "aufgetaucht";
  const dy = DIVE[depth];
  const dmg = Math.max(0, Math.min(1, p.damage ?? 0));
  const dents = Math.round(dmg * 5);
  const tilt = dmg > 0.6 ? (dmg - 0.6) * 5 : 0;
  const label = p.title ?? `U-Boot ${depth === "aufgetaucht" ? "aufgetaucht" : depth === "sehrohr" ? "auf Sehrohrtiefe" : "tief getaucht"}${dmg > 0 ? ", beschädigt" : ""}${p.fire ? ", Feuer an Bord" : ""}`;
  return (
    <svg viewBox="0 0 200 72" className={p.className ?? "h-auto w-full"} role="img" aria-label={label} data-schiff="uboot" data-tiefe={depth}>
      <rect x="0" y="30" width="200" height="42" fill="var(--sg-deep)" />
      {depth === "tief" && p.layer && <path d="M0,50 L200,50" stroke="var(--sg-see)" strokeWidth="0.7" strokeDasharray="3 2" opacity={0.8} />}
      <g transform={`translate(0 ${dy}) rotate(${tilt.toFixed(2)} 100 38)`}>
        {/* Rumpf */}
        <path d="M14,38 Q14,30 32,30 L160,30 Q182,30 190,37 Q182,45 160,45 L32,45 Q14,45 14,38 Z" fill={steel} />
        {/* Turm, Sehrohr, Mast */}
        <path d="M82,30 L86,17 L112,17 L116,30 Z" fill={steel} />
        <path d="M88,21 L104,21" stroke="var(--sg-paper)" strokeWidth="0.6" opacity={0.4} />
        <rect x="98" y={depth === "aufgetaucht" ? 9 : 3} width="2" height={depth === "aufgetaucht" ? 8 : 14} fill={steel} />
        <rect x="96" y={depth === "aufgetaucht" ? 8 : 2} width="5" height="2" rx="0.6" fill={steel} />
        <rect x="106" y="11" width="1.6" height="6" fill={steel} />
        {/* Tiefenruder, Heck, Schraube */}
        <path d="M100,24 L92,24 M100,24 L120,24" stroke={steel} strokeWidth="1.6" />
        <path d="M16,38 L6,30 L8,38 L6,46 Z" fill={steel} />
        <ellipse cx="9" cy="38" rx="1.6" ry="4" fill={steel} opacity={0.75} />
        <path d="M150,30 L156,26 L166,26 L164,30 Z" fill={steel} opacity={0.6} />
        {/* Schaden: Beulen und Lecks */}
        {Array.from({ length: dents }, (_, i) => {
          const x = 36 + ((i * 41) % 120);
          return (
            <g key={i}>
              <ellipse cx={x} cy={38 + ((i * 3) % 5) - 2} rx={5} ry={2.2} fill="#1b1410" opacity={0.75} />
              {depth !== "aufgetaucht" && !p.still && (
                <circle cx={x} cy={30} r={1.1} fill="var(--sg-foam)" opacity={0.7}>
                  <animate attributeName="cy" values={`30;${-dy + 31}`} dur={`${1.6 + i * 0.3}s`} repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.8;0" dur={`${1.6 + i * 0.3}s`} repeatCount="indefinite" />
                </circle>
              )}
            </g>
          );
        })}
        {p.fire && depth === "aufgetaucht" && (
          <g data-feuer="1">
            <circle cx="102" cy="8" r="6" fill="#4a4a4a" opacity={0.35}>
              {!p.still && <animate attributeName="cy" values="12;-4" dur="2.4s" repeatCount="indefinite" />}
            </circle>
            <path d="M96,19 Q97,11 100,8 Q103,12 104,19 Z" fill="#f0662a">
              {!p.still && <animate attributeName="opacity" values="1;0.6;0.95;0.7;1" dur="0.6s" repeatCount="indefinite" />}
            </path>
          </g>
        )}
      </g>
      {/* Wasser vor dem Boot: getaucht scheint es nur durch */}
      <rect x="0" y="30" width="200" height="42" fill="var(--sg-deep)" opacity={depth === "aufgetaucht" ? 0.25 : 0.55} />
      <path d="M0,30 Q12,28 25,30 T50,30 T75,30 T100,30 T125,30 T150,30 T175,30 T200,30" fill="none" stroke="var(--sg-foam)" strokeWidth="0.8" opacity={0.8} />
      {depth === "sehrohr" && <path d="M92,30 Q99,27 106,30" fill="none" stroke="var(--sg-foam)" strokeWidth="1.1" />}
    </svg>
  );
}
