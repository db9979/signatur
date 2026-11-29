// Kurzinfo zur Marke unter dem Mauszeiger (PC): Name, vermutet oder gesichtet, Einordnung und Reichweite der Sensoren –
// dasselbe allgemeine Regelwissen wie die Bildkarte, nichts über Ort oder Wissen des Gegners.
import { useState, type PointerEvent, type ReactNode } from "react";
import type { UnitKey } from "../../core.ts";
import { unitInfo } from "../../lage/einheiten.ts";

interface Tip {
  x: number;
  y: number;
  unit: UnitKey;
  label: string;
  flip: boolean; // nahe am rechten Rand: links vom Zeiger zeigen
}

/** Umhüllt die Karte; zeigt beim Überfahren einer Marke mit der Maus eine kleine Karte neben dem Zeiger. */
export function HoverInfo({ children, sub }: { children: ReactNode; sub: boolean }) {
  const [tip, setTip] = useState<Tip | null>(null);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const g = (e.target as Element).closest?.('[data-testid="marke"]');
    if (!g) return setTip(null);
    const unit = (g.getAttribute("data-variant") ?? g.getAttribute("data-kind")) as UnitKey | null;
    if (!unit) return setTip(null);
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ x: e.clientX - r.left, y: e.clientY - r.top, unit, label: g.getAttribute("aria-label") ?? "", flip: e.clientX - r.left > r.width - 270 });
  };
  let card: ReactNode = null;
  if (tip) {
    const info = unitInfo(tip.unit);
    const lines = (sub ? info.sub : info.ship).slice(0, 3);
    card = (
      <div
        className="pointer-events-none absolute z-30 w-60 rounded-lg border border-rule2 bg-card/95 px-2.5 py-1.5 text-xs shadow-lg"
        style={{ left: tip.x + 14, top: tip.y + 14, transform: tip.flip ? "translateX(calc(-100% - 28px))" : undefined }}
        data-testid="kurzinfo"
      >
        <div className="text-sm font-semibold">{tip.label}</div>
        <div className="text-ink2">{info.art}</div>
        {lines.length > 0 && (
          <ul className="mt-0.5">
            {lines.map((l, i) => (
              <li key={i}>
                {l.label === l.sig ? l.sig : `${l.label} (${l.sig})`}: {l.range} Hex{l.los ? "" : ", auch über Land"}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-0.5 text-ink2">Klick: Bezugspeilung · „i“: Bildkarte</div>
      </div>
    );
  }
  return (
    <div className="relative h-full min-h-0" onPointerMove={move} onPointerLeave={() => setTip(null)}>
      {children}
      {card}
    </div>
  );
}
