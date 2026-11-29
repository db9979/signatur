// 0.8.0 Gemeinsam: das Schiff des Partners auf der eigenen Karte (heller, mit Namensschild), sein Versorger (Geleit)
// und der Fla-Schirm des Geleitschutzes als gestrichelter Kreis (Reichweite in Hex). Nur eigenes Wissen: den Ort des
// Partners kennt man immer, sein Lagebild nur mit Datenlink (das steckt dann in den Marken).
import type { Depth, Hex, ShipClass } from "../../core.ts";
import { HEX_W, center } from "../mapGeom.ts";
import { ShipMarker } from "./Schiff.tsx";
import { Versorger } from "./EigeneSchiffe.tsx";

export interface PartnerKarte {
  pos: Hex;
  heading: number;
  cls: ShipClass;
  depth?: Depth;
  label: string;
  versorger?: Hex | null;
  schirm?: { um: Hex; weite: number; aktiv: boolean } | null; // Mittelpunkt: der Geleitschutz
}

export function PartnerLayer({ p, still }: { p: PartnerKarte; still: boolean }) {
  const c = center(p.pos);
  const sc = p.schirm ? center(p.schirm.um) : null;
  return (
    <g data-testid="partner-schiff" pointerEvents="none">
      {p.schirm && sc && (
        <circle cx={sc.x} cy={sc.y} r={(p.schirm.weite + 0.5) * HEX_W} fill={p.schirm.aktiv ? "var(--sg-moos)" : "none"} fillOpacity={0.07} stroke="var(--sg-moos)" strokeWidth={0.7} strokeDasharray="2.4 1.6" opacity={p.schirm.aktiv ? 0.95 : 0.5} data-testid="fla-schirm" data-aktiv={p.schirm.aktiv ? "1" : "0"} />
      )}
      {p.versorger && (
        <g transform={`translate(${center(p.versorger).x.toFixed(2)} ${center(p.versorger).y.toFixed(2)})`} opacity={0.75} fill="var(--sg-moos)" stroke="var(--sg-paper)" strokeWidth={0.5}>
          <Versorger />
        </g>
      )}
      <g opacity={0.8}>
        <ShipMarker pos={c} heading={p.heading} speed={null} fire={false} still={still} cls={p.cls} depth={p.depth} />
      </g>
      <g transform={`translate(${c.x.toFixed(2)} ${(c.y - 8.5).toFixed(2)})`}>
        <rect x={-p.label.length * 1.35 - 1.5} y={-3.2} width={p.label.length * 2.7 + 3} height={4.6} rx={1} fill="var(--sg-card)" stroke="var(--sg-moos)" strokeWidth={0.4} opacity={0.92} />
        <text textAnchor="middle" y={0.4} fontSize={3.4} fontWeight={600} fill="var(--sg-ink)">
          {p.label}
        </text>
      </g>
    </g>
  );
}
