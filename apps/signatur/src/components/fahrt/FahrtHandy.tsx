// Fahrt am Handy: Seite genau so hoch wie der Bildschirm (kein Seiten-Scrollen). Oben das schmale Lageband (Kette,
// wichtigste Warnung, rechts die Auftragsplakette), darunter einzeilig die Rückmeldung des letzten Zugs (erst nach der
// Animation), dann die Karte frei über die Resthöhe (unten links nur der Knopf „Legende“), unten die schlanke Leiste.
// Lage und Auftrag klappen als Tafeln über der Karte auf; Antippen der Karte schließt sie.
import { useState, type ReactNode } from "react";
import type { GameState, Orders } from "../../core.ts";
import type { Help, Warning } from "../../lage/hilfe.ts";
import type { Feedback } from "../../lage/rueckmeldung.ts";
import type { RiskLevel } from "../../lage/risiko.ts";
import type { SideKnowledge } from "../../lage/wissen.ts";
import { useBackClose } from "../../navigation.ts";
import { RESTHOEHE } from "../layout/Geruest.tsx";
import { ActionBar, type SheetTab } from "./Aktionsleiste.tsx";
import { MissionPanel } from "./Auftrag.tsx";
import { ChainPanel } from "./Kette.tsx";
import { LageBand, Tafel, type Pop } from "./Lageband.tsx";
import { MissionBadge } from "./Plakette.tsx";
import { FeedbackStrip } from "./Rueckmeldung.tsx";
import { WarningList } from "./Warnungen.tsx";

export function FahrtHandy(p: {
  state: GameState;
  known: SideKnowledge[];
  warnings: Warning[];
  onHelp: (w: Warning, h: Help) => void;
  highlight: string | null;
  fb: Feedback | null;
  fbReady: boolean; // Animation des Zugs vorbei
  map: ReactNode;
  hint: ReactNode; // Bedienhinweis (erste Fahrten oder Menü), sonst null
  orders: Orders;
  planned: Orders;
  set: (o: Partial<Orders>) => void;
  worst: RiskLevel;
  sheet: ReactNode;
  sheetOpen: boolean;
  sheetTab: SheetTab;
  onSheet: (open: boolean, tab?: SheetTab) => void;
  pop: Pop;
  onPop: (p: Pop) => void;
  onGo: () => void;
  goLabel: string;
  moving: boolean;
  blocked: string | null;
  error: string | null;
  eventBadge: string | null; // laufendes Ereignis (Plakette)
  overlay: ReactNode; // Bildkarte
  srLage: string; // Lage für Bildschirmleser
  zusatzKarte?: ReactNode; // 0.8.0 Gemeinsam: ausklappbare Partner-/Nachrichtenleiste über der Karte (unten rechts)
}) {
  const [fbOpen, setFbOpen] = useState(false);
  const pop = p.pop;
  const covered = pop !== null || p.sheetOpen;
  const closeAll = () => {
    p.onPop(null);
    setFbOpen(false);
    if (p.sheetOpen) p.onSheet(false);
  };
  const openPop = (x: Pop) => {
    if (p.sheetOpen) p.onSheet(false);
    setFbOpen(false);
    p.onPop(x);
  };
  useBackClose(pop !== null, () => p.onPop(null));
  useBackClose(fbOpen, () => setFbOpen(false));
  return (
    <div className="mx-auto flex max-w-xl flex-col" style={{ height: RESTHOEHE }} data-testid="fahrt-handy">
      <LageBand
        state={p.state}
        known={p.known}
        warnings={p.warnings}
        pop={pop}
        onPop={openPop}
        badge={<MissionBadge state={p.state} known={p.known} open={pop === "auftrag"} onClick={() => openPop(pop === "auftrag" ? null : "auftrag")} extra={p.eventBadge} />}
      />
      <p className="sr-only" aria-live="polite" data-testid="lage-ansage">
        {p.srLage}
      </p>
      <FeedbackStrip
        fb={p.fb}
        ready={p.fbReady}
        open={fbOpen}
        onOpen={(o) => {
          if (o) {
            p.onPop(null);
            if (p.sheetOpen) p.onSheet(false);
          }
          setFbOpen(o);
        }}
      />
      <div className="relative min-h-0 flex-1">
        {p.map}
        <div className="pointer-events-none absolute bottom-1.5 left-1.5 z-10">
          <button
            type="button"
            onClick={() => p.onSheet(!(p.sheetOpen && p.sheetTab === "legende"), "legende")}
            className="pointer-events-auto min-h-11 rounded-full border border-rule2 bg-card/95 px-3 text-sm font-semibold shadow-sm"
            data-testid="legende-knopf"
          >
            Legende
          </button>
        </div>
        {p.zusatzKarte}
        {(covered || fbOpen) && <button type="button" aria-label="Tafel schließen" className="absolute inset-0 z-30 bg-black/25" onClick={closeAll} data-testid="karte-abdecken" />}
        {pop === "lage" && (
          <Tafel title="Lage" onClose={() => p.onPop(null)} testId="lage-tafel">
            <WarningList
              warnings={p.warnings}
              activeHighlight={p.highlight}
              onHelp={(w, h) => {
                p.onHelp(w, h);
                if (h.highlight) p.onPop(null); // Felder auf der Karte zeigen
              }}
            />
            <ChainPanel state={p.state} known={p.known} testId="kette-voll" />
          </Tafel>
        )}
        {pop === "auftrag" && (
          <Tafel title="Auftrag" onClose={() => p.onPop(null)} testId="auftrag-tafel">
            <MissionPanel state={p.state} known={p.known} />
          </Tafel>
        )}
      </div>
      {p.hint && <p className="border-t border-rule bg-inset px-2 py-1 text-xs leading-snug text-ink2">{p.hint}</p>}
      <ActionBar
        state={p.state}
        orders={p.orders}
        planned={p.planned}
        set={p.set}
        worst={p.worst}
        open={p.sheetOpen}
        tab={p.sheetTab}
        onToggle={(o, t) => {
          p.onPop(null);
          setFbOpen(false);
          p.onSheet(o, t);
        }}
        onGo={p.onGo}
        goLabel={p.goLabel}
        moving={p.moving}
        blocked={p.blocked}
        error={p.error}
        sheet={p.sheet}
      />
      {p.overlay}
    </div>
  );
}
