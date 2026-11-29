// Eigenes Schiff auf der Karte (Draufsicht je Klasse): gleitet nach dem Zug den Weg entlang, Kielwasser je Fahrstufe,
// Sehrohrfahne auf Sehrohrtiefe, Feuer an Bord.
import { useEffect, useRef, useState } from "react";
import type { Depth, ShipClass, Speed } from "../../core.ts";
import { OwnShip } from "./EigeneSchiffe.tsx";

export interface Pt {
  x: number;
  y: number;
}

const WAKE: Record<Speed, number> = { schleich: 5, marsch: 11, aeusserste: 19 };

function headingOf(a: Pt, b: Pt): number {
  return ((Math.atan2(b.x - a.x, -(b.y - a.y)) * 180) / Math.PI + 360) % 360;
}

function lerpAngle(a: number, b: number, t: number): number {
  const d = ((b - a + 540) % 360) - 180;
  return a + d * t;
}

/** Position und Kurs während des Gleitens; ohne Weg (oder bei reduzierter Bewegung) sofort am Ziel. */
export function useGlide(pts: Pt[], key: string, finalHeading: number, still: boolean): { pos: Pt; heading: number; moving: boolean } {
  const last = pts[pts.length - 1] ?? { x: 0, y: 0 };
  const [st, setSt] = useState({ pos: last, heading: finalHeading, moving: false });
  const raf = useRef<number | null>(null);
  useEffect(() => {
    if (raf.current) cancelAnimationFrame(raf.current);
    const end = pts[pts.length - 1] ?? { x: 0, y: 0 };
    if (still || pts.length < 2) {
      setSt({ pos: end, heading: finalHeading, moving: false });
      return;
    }
    const segs = pts.length - 1;
    const total = 300 * segs;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / total);
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      const f = e * segs;
      const i = Math.min(segs - 1, Math.floor(f));
      const a = pts[i] as Pt;
      const b = pts[i + 1] as Pt;
      const u = f - i;
      const h = headingOf(a, b);
      const prevH = i > 0 ? headingOf(pts[i - 1] as Pt, a) : h;
      setSt({ pos: { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }, heading: lerpAngle(prevH, h, Math.min(1, u * 3)), moving: t < 1 });
      raf.current = t < 1 ? requestAnimationFrame(step) : null;
    };
    raf.current = requestAnimationFrame(step);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
    // Nur bei neuem Zug starten (key), nicht bei jedem neuen Array
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, still]);
  return st;
}

export function ShipMarker(p: { pos: Pt; heading: number; speed: Speed | null; fire: boolean; still: boolean; ghost?: boolean; cls?: ShipClass; depth?: Depth }) {
  const deep = p.depth === "tief";
  const len = p.speed ? WAKE[p.speed] * (deep ? 0.5 : 1) : 0;
  return (
    <g transform={`translate(${p.pos.x.toFixed(2)} ${p.pos.y.toFixed(2)}) rotate(${p.heading.toFixed(1)})`} pointerEvents="none" data-testid="schiff">
      {len > 0 && (
        <g data-wake={p.speed ?? undefined} opacity={deep ? 0.35 : 0.85}>
          <path d={`M-1.6,4.6 L${(-len * 0.34).toFixed(2)},${(4.6 + len).toFixed(2)} M1.6,4.6 L${(len * 0.34).toFixed(2)},${(4.6 + len).toFixed(2)}`} stroke="var(--sg-foam)" strokeWidth={p.speed === "aeusserste" ? 0.9 : 0.6} fill="none" strokeLinecap="round" opacity={0.75} />
          <path d={`M0,5.4 L0,${(5.4 + len * 0.9).toFixed(2)}`} stroke="var(--sg-foam)" strokeWidth={p.speed === "aeusserste" ? 1.6 : 1} strokeDasharray="1.4 1.2" fill="none" className={p.still ? undefined : "sg-wake"} />
        </g>
      )}
      <OwnShip cls={p.cls ?? "korvette"} depth={p.depth} />
      {p.depth === "sehrohr" && (
        <path d="M0,-2.6 L-0.9,0.6 M0,-2.6 L0.9,0.6" stroke="var(--sg-foam)" strokeWidth={0.5} fill="none" strokeLinecap="round" data-sehrohr="1">
          {!p.still && <animate attributeName="opacity" values="1;0.35;1" dur="1.6s" repeatCount="indefinite" />}
        </path>
      )}
      {p.fire && (
        <g data-feuer="1">
          <circle cx="0" cy="0.6" r="1.6" fill="#f0662a" opacity={0.9}>
            {!p.still && <animate attributeName="r" values="1.2;2.1;1.4;1.9;1.2" dur="0.7s" repeatCount="indefinite" />}
          </circle>
          <circle cx="0.3" cy="0.2" r="0.8" fill="#ffd36a">
            {!p.still && <animate attributeName="opacity" values="1;0.4;0.9;0.5;1" dur="0.5s" repeatCount="indefinite" />}
          </circle>
        </g>
      )}
    </g>
  );
}
