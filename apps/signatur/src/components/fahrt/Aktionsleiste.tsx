// Untere Leiste am Handy (im Daumenbereich, unter der Karte): Fahrt und Abstrahlung bzw. Tiefe (U-Boot: Schnorcheln und
// Batterie direkt daneben), dann „Maßnahmen“, „Signatur & Risiko“ mit Risiko-Punkt und der große Ausführen-Knopf –
// immer nach den Einstellungen (Lese- und Tab-Reihenfolge). Ohne Ziel heißt er „Liegen bleiben“ (Nebenfarbe). Das Blatt
// mit Reitern (Maßnahmen | Signatur & Risiko | Legende) klappt über der Karte auf, höchstens halb so hoch wie der
// Bildschirm; zu mit „Schließen ✕“, Wischen nach unten oder Antippen der Karte.
import { useEffect, useRef, type ReactNode } from "react";
import { useBackClose } from "../../navigation.ts";
import type { GameState, Orders } from "../../core.ts";
import { RULES, kpCost, orderDepth } from "../../core.ts";
import type { RiskLevel } from "../../lage/risiko.ts";
import { RISK_NAMES } from "../../lage/risiko.ts";
import type { SideKnowledge } from "../../lage/wissen.ts";
import { SpeedEmission } from "../PostureControls.tsx";
import { Chip } from "../ui.tsx";
import { BatteryGauge } from "./UBoot.tsx";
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

export type SheetTab = "massnahmen" | "signatur" | "legende";
export const SHEET_TABS: { key: SheetTab; label: string }[] = [
  { key: "massnahmen", label: "Maßnahmen" },
  { key: "signatur", label: "Signatur & Risiko" },
  { key: "legende", label: "Legende" },
];

/** Blatt mit Reitern über der Leiste. */
function Blatt(p: { tab: SheetTab; onTab: (t: SheetTab) => void; onClose: () => void; children: ReactNode }) {
  const start = useRef<{ y: number; top: number } | null>(null);
  const body = useRef<HTMLDivElement | null>(null);
  useBackClose(true, p.onClose);
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [p.tab]);
  return (
    <div
      className="absolute inset-x-0 bottom-full z-40 flex max-h-[50svh] flex-col rounded-t-xl border-t border-rule2 bg-paper shadow-[0_-8px_24px_rgba(0,0,0,0.18)]"
      onTouchStart={(e) => (start.current = { y: e.touches[0]?.clientY ?? 0, top: body.current?.scrollTop ?? 0 })}
      onTouchEnd={(e) => {
        const s = start.current;
        start.current = null;
        const y = e.changedTouches[0]?.clientY ?? 0;
        if (s && s.top <= 0 && y - s.y > 60) p.onClose(); // nach unten gewischt
      }}
      role="dialog"
      aria-label="Blatt"
    >
      <div className="relative flex items-end gap-1 border-b border-rule px-1.5 pt-2">
        <span className="absolute left-1/2 top-1 h-1 w-10 -translate-x-1/2 rounded-full bg-rule2" aria-hidden="true" />
        <div role="tablist" aria-label="Blatt" className="flex min-w-0 flex-1 gap-0.5">
          {SHEET_TABS.map((t) => {
            const on = p.tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => p.onTab(t.key)}
                className={`min-h-11 min-w-0 flex-1 rounded-t-lg border border-b-0 px-1 text-[13px] font-semibold leading-tight ${on ? "border-rule2 bg-card text-ink" : "border-transparent text-ink2"}`}
                data-testid={`reiter-${t.key}`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={p.onClose} className="mb-0.5 min-h-11 shrink-0 px-1 text-sm font-semibold text-see" data-testid="blatt-schliessen">
          Schließen ✕
        </button>
      </div>
      <div ref={body} role="tabpanel" className="min-h-0 overflow-y-auto overscroll-contain px-3 pb-4 pt-2" data-testid="blatt" data-reiter={p.tab}>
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
  tab: SheetTab;
  onToggle: (open: boolean, tab?: SheetTab) => void;
  onGo: () => void;
  goLabel: string;
  moving: boolean; // Ziel gewählt (sonst „Liegen bleiben“ in Nebenfarbe)
  blocked: string | null; // Grund, warum der Zug nicht geht (z. B. Batterie leer)
  error: string | null;
  sheet: ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const kpMax = RULES.classes[p.state.ship.cls].kp;
  const left = kpMax - kpCost(p.orders, RULES);
  const sub = p.state.ship.cls === "uboot";
  const depth = orderDepth(p.state.ship, p.orders);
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
  const toggle = (t: SheetTab) => p.onToggle(!(p.open && p.tab === t), t);
  return (
    <div ref={ref} id="befehle" tabIndex={-1} className="relative z-40 border-t border-rule bg-paper outline-none" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }} data-testid="aktionsleiste">
      {p.open && (
        <Blatt tab={p.tab} onTab={(t) => p.onToggle(true, t)} onClose={() => p.onToggle(false)}>
          {p.sheet}
        </Blatt>
      )}
      <div className="grid grid-cols-2 gap-2 px-2 pt-1.5">
        <SpeedEmission state={p.state} orders={p.orders} planned={p.planned} set={p.set} compact />
      </div>
      {sub && (
        <div className="grid grid-cols-2 items-center gap-2 px-2 pt-1.5" data-testid="uboot-leiste">
          <Chip
            on={!!p.orders.snorkel}
            label="Schnorcheln"
            hint={depth !== "sehrohr" ? "nur auf Sehrohrtiefe" : `lädt ${RULES.sub.charge} · laut`}
            disabled={depth !== "sehrohr" || (!p.orders.snorkel && left < RULES.sub.snorkel.kp)}
            onClick={() => p.set({ snorkel: !p.orders.snorkel })}
            testId="schnorcheln-leiste"
          />
          <BatteryGauge state={p.state} orders={p.planned} compact />
        </div>
      )}
      {(p.error || p.blocked) && (
        <p role="alert" className="mx-2 mt-1 rounded-lg border border-siegel bg-siegel-bg px-2 py-1 text-sm" data-testid="zug-gesperrt">
          {p.error ?? p.blocked}
        </p>
      )}
      <div className="grid grid-cols-[auto_auto_minmax(0,1fr)] gap-1.5 p-2">
        <button
          type="button"
          onClick={() => toggle("massnahmen")}
          aria-expanded={p.open && p.tab === "massnahmen"}
          className="min-h-12 rounded-lg border border-rule2 bg-card px-2 text-sm font-semibold leading-tight"
          data-testid="massnahmen"
        >
          Maßnahmen
          <span className="block text-xs font-normal text-ink2">
            {left}/{kpMax} KP
          </span>
        </button>
        <button
          type="button"
          onClick={() => toggle("signatur")}
          aria-expanded={p.open && p.tab === "signatur"}
          aria-label={`Signatur und Risiko (Risiko ${RISK_NAMES[p.worst]})`}
          className="flex min-h-12 flex-col items-center justify-center rounded-lg border border-rule2 bg-card px-2 text-xs font-semibold leading-tight"
          data-testid="blatt-griff"
          data-risiko={p.worst}
        >
          <span className="flex items-center gap-1">
            <span className={`h-2.5 w-2.5 rounded-full ${RISK_DOT[p.worst]}`} aria-hidden="true" />
            Risiko
          </span>
          <span className="font-normal text-ink2">{RISK_NAMES[p.worst]}</span>
        </button>
        <button
          type="button"
          onClick={p.onGo}
          disabled={!!p.blocked}
          className={`min-h-12 rounded-lg border px-2 text-base font-semibold leading-tight disabled:opacity-50 ${p.moving ? "border-accent bg-accent text-on-accent" : "border-accent bg-card text-accent"}`}
          data-testid="zug-ausfuehren"
          data-ziel={p.moving ? "1" : "0"}
        >
          {p.goLabel}
        </button>
      </div>
    </div>
  );
}
