// Untere Leiste am Handy (im Daumenbereich, unter der Karte): Fahrt und Abstrahlung bzw. Tiefe, dann ein kleiner Griff
// „Details“ mit Risiko-Farbpunkt, „Maßnahmen“ und der große Ausführen-Knopf – immer nach den Einstellungen (Lese- und
// Tab-Reihenfolge). Das Details-Blatt klappt über der Karte auf; zu mit „Ausblenden ✕“, Wischen nach unten oder
// Antippen der Karte.
import { useEffect, useRef, type ReactNode } from "react";
import type { GameState, Orders } from "../../core.ts";
import { RULES, kpCost } from "../../core.ts";
import type { RiskLevel } from "../../lage/risiko.ts";
import { RISK_NAMES } from "../../lage/risiko.ts";
import type { SideKnowledge } from "../../lage/wissen.ts";
import { SpeedEmission } from "../PostureControls.tsx";
import { LEVEL_LOOK } from "./Kette.tsx";

export function ChainDots({ k }: { k: SideKnowledge | undefined }) {
  const stage = k?.stage ?? 0;
  const fill = k?.level ? LEVEL_LOOK[k.level].fill : "bg-see";
  return (
    <span className="flex shrink-0 items-center gap-0.5" aria-label={`Kette ${stage} von 5`} data-testid="kette-kurz">
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={`h-2.5 w-2.5 rounded-full ${i <= stage ? fill : "bg-track ring-1 ring-rule2/60"} ${i <= stage && !k?.sure ? "opacity-60" : ""}`} />
      ))}
    </span>
  );
}

export const RISK_DOT: Record<RiskLevel, string> = { keins: "bg-track ring-1 ring-rule2", gering: "bg-moos", mittel: "bg-brass", hoch: "bg-siegel" };

/** Details-Blatt über der Leiste. */
function Blatt(p: { onClose: () => void; children: ReactNode }) {
  const start = useRef<{ y: number; top: number } | null>(null);
  const body = useRef<HTMLDivElement | null>(null);
  return (
    <div
      className="absolute inset-x-0 bottom-full z-40 flex max-h-[62svh] flex-col rounded-t-xl border-t border-rule2 bg-paper shadow-[0_-8px_24px_rgba(0,0,0,0.18)]"
      onTouchStart={(e) => (start.current = { y: e.touches[0]?.clientY ?? 0, top: body.current?.scrollTop ?? 0 })}
      onTouchEnd={(e) => {
        const s = start.current;
        start.current = null;
        const y = e.changedTouches[0]?.clientY ?? 0;
        if (s && s.top <= 0 && y - s.y > 60) p.onClose(); // nach unten gewischt
      }}
      role="dialog"
      aria-label="Details"
    >
      <div className="relative flex min-h-11 items-center px-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink2">Details</span>
        <span className="absolute left-1/2 top-1.5 h-1.5 w-10 -translate-x-1/2 rounded-full bg-rule2" aria-hidden="true" />
        <button type="button" onClick={p.onClose} className="ml-auto min-h-11 px-1 text-sm font-semibold text-see" data-testid="blatt-schliessen">
          Ausblenden ✕
        </button>
      </div>
      <div ref={body} className="min-h-0 overflow-y-auto overscroll-contain px-3 pb-4" data-testid="blatt">
        {p.children}
      </div>
    </div>
  );
}

export function ActionBar(p: {
  state: GameState;
  orders: Orders;
  planned: Orders; // mit Weg (Batterievorschau)
  set: (o: Partial<Orders>) => void;
  worst: RiskLevel;
  open: boolean;
  onToggle: (open: boolean, toMeasures?: boolean) => void;
  onGo: () => void;
  goLabel: string;
  error: string | null;
  sheet: ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const kpMax = RULES.classes[p.state.ship.cls].kp;
  const left = kpMax - kpCost(p.orders, RULES);
  // Höhe der Leiste für die Einführung bereitstellen
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty("--sg-bar-h", `${Math.ceil(el.getBoundingClientRect().height)}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.documentElement.style.removeProperty("--sg-bar-h");
    };
  }, []);
  return (
    <div ref={ref} className="relative z-40 border-t border-rule bg-paper" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }} data-testid="aktionsleiste">
      {p.open && <Blatt onClose={() => p.onToggle(false)}>{p.sheet}</Blatt>}
      <div className="grid grid-cols-2 gap-2 px-2 pt-1.5">
        <SpeedEmission state={p.state} orders={p.orders} planned={p.planned} set={p.set} compact />
      </div>
      {p.error && (
        <p role="alert" className="mx-2 mt-1 rounded-lg border border-siegel bg-siegel-bg px-2 py-1 text-sm">
          {p.error}
        </p>
      )}
      <div className="grid grid-cols-[auto_auto_minmax(0,1fr)] gap-1.5 p-2">
        <button
          type="button"
          onClick={() => p.onToggle(!p.open)}
          aria-expanded={p.open}
          aria-label={`Details ${p.open ? "ausblenden" : "zeigen"} (Risiko ${RISK_NAMES[p.worst]})`}
          className="flex min-h-12 flex-col items-center justify-center rounded-lg px-1.5 text-xs font-semibold text-see"
          data-testid="blatt-griff"
          data-risiko={p.worst}
        >
          <span className="flex items-center gap-1">
            <span className={`h-2.5 w-2.5 rounded-full ${RISK_DOT[p.worst]}`} aria-hidden="true" />
            {p.open ? "▾" : "▴"}
          </span>
          Details
        </button>
        <button
          type="button"
          onClick={() => p.onToggle(true, true)}
          className="min-h-12 rounded-lg border border-rule2 bg-card px-2 text-sm font-semibold leading-tight"
          data-testid="massnahmen"
        >
          Maßnahmen
          <span className="block text-[11px] font-normal text-ink2">
            {left}/{kpMax} KP
          </span>
        </button>
        <button type="button" onClick={p.onGo} className="min-h-12 rounded-lg border border-accent bg-accent px-2 text-base font-semibold leading-tight text-on-accent" data-testid="zug-ausfuehren">
          {p.goLabel}
        </button>
      </div>
    </div>
  );
}
