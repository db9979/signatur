// Feste Aktionsleiste im Daumenbereich (Handy): Kurzlage (Signatur, Kette, Risiko) als Griff des Blatts, darüber das
// ausklappbare Blatt mit den Details, darunter Fahrt und Abstrahlung, Maßnahmen und der große Ausführen-Knopf –
// immer nach den Einstellungen (Lese- und Tab-Reihenfolge).
import { useEffect, useRef, type ReactNode } from "react";
import type { GameState, Orders, SigKey } from "../../core.ts";
import { RULES, kpCost } from "../../core.ts";
import type { RiskLevel } from "../../lage/risiko.ts";
import type { SideKnowledge } from "../../lage/wissen.ts";
import { SpeedEmission } from "../PostureControls.tsx";
import { MiniSignature } from "../SignatureBar.tsx";
import { LEVEL_LOOK } from "./Kette.tsx";
import { RiskPill } from "./Risiko.tsx";

export function ChainDots({ k }: { k: SideKnowledge | undefined }) {
  const stage = k?.stage ?? 0;
  const fill = k?.level ? LEVEL_LOOK[k.level].fill : "bg-see";
  return (
    <span className="flex items-center gap-0.5" aria-label={`Kette ${stage} von 5`} data-testid="kette-kurz">
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={`h-2.5 w-2.5 rounded-full ${i <= stage ? fill : "bg-track"} ${i <= stage && !k?.sure ? "opacity-60" : ""}`} />
      ))}
    </span>
  );
}

export function ActionBar(p: {
  state: GameState;
  orders: Orders;
  planned: Orders; // mit Weg (Batterievorschau)
  set: (o: Partial<Orders>) => void;
  sig: Record<SigKey, number>;
  worst: RiskLevel;
  chain: SideKnowledge | undefined;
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
  // Höhe der Leiste für Seitenabstand und Einführung bereitstellen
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
    <div ref={ref} className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-paper/97 shadow-[0_-6px_18px_rgba(0,0,0,0.12)] backdrop-blur" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }} data-testid="aktionsleiste">
      {p.open && (
        <div className="border-b border-rule">
          <button
            type="button"
            onClick={() => p.onToggle(false)}
            className="relative flex min-h-11 w-full items-center justify-between px-3 text-sm font-semibold text-see"
            data-testid="blatt-schliessen"
          >
            <span className="mx-auto h-1.5 w-10 rounded-full bg-rule2" aria-hidden="true" />
            <span className="absolute right-3">Ausblenden ✕</span>
          </button>
          <div className="max-h-[48svh] overflow-y-auto overscroll-contain px-3 pb-4" data-testid="blatt">
            {p.sheet}
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={() => p.onToggle(!p.open)}
        aria-expanded={p.open}
        className="flex min-h-11 w-full items-center gap-3 px-3 py-1 text-left"
        data-testid="blatt-griff"
      >
        <MiniSignature values={p.sig} />
        <span className="flex items-center gap-1 text-[11px] text-ink2">
          Kette <ChainDots k={p.chain} />
        </span>
        <span className="flex items-center gap-1 text-[11px] text-ink2">
          Risiko <RiskPill level={p.worst} />
        </span>
        <span className="ml-auto text-sm font-semibold text-see">{p.open ? "Ausblenden ▾" : "Details ▴"}</span>
      </button>
      <div className="grid grid-cols-2 gap-2 px-2">
        <SpeedEmission state={p.state} orders={p.orders} planned={p.planned} set={p.set} compact />
      </div>
      {p.error && (
        <p role="alert" className="mx-2 mt-1 rounded-lg border border-siegel bg-siegel-bg px-2 py-1 text-sm">
          {p.error}
        </p>
      )}
      <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)] gap-2 p-2">
        <button
          type="button"
          onClick={() => p.onToggle(true, true)}
          className="min-h-12 rounded-lg border border-rule2 bg-card px-2 text-sm font-semibold leading-tight"
          data-testid="massnahmen"
        >
          Maßnahmen
          <span className="block text-[11px] font-normal text-ink2">
            {left}/{kpMax} Kommandopunkte
          </span>
        </button>
        <button type="button" onClick={p.onGo} className="min-h-12 rounded-lg border border-accent bg-accent px-2 text-base font-semibold leading-tight text-on-accent" data-testid="zug-ausfuehren">
          {p.goLabel}
        </button>
      </div>
    </div>
  );
}
