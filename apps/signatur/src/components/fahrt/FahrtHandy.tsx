// Fahrt am Handy: Seite genau so hoch wie der Bildschirm (kein Seiten-Scrollen). Oben das schmale Lageband (Kette,
// wichtigste Warnung), darunter die Karte mit der Auftragsplakette mit dem Rest der Höhe, unten die schlanke Leiste. Lage, Auftrag und
// Details klappen als Tafeln über der Karte auf; Antippen der Karte schließt sie.
import { useState, type ReactNode } from "react";
import type { GameState, Orders } from "../../core.ts";
import type { Help, Warning } from "../../lage/hilfe.ts";
import type { Feedback } from "../../lage/rueckmeldung.ts";
import type { RiskLevel } from "../../lage/risiko.ts";
import type { SideKnowledge } from "../../lage/wissen.ts";
import { RESTHOEHE } from "../layout/Geruest.tsx";
import { ActionBar } from "./Aktionsleiste.tsx";
import { MissionPanel } from "./Auftrag.tsx";
import { ChainPanel } from "./Kette.tsx";
import { LageBand, Tafel, type Pop } from "./Lageband.tsx";
import { MissionBadge } from "./Plakette.tsx";
import { FeedbackToast } from "./Rueckmeldung.tsx";
import { WarningList } from "./Warnungen.tsx";

export function FahrtHandy(p: {
  state: GameState;
  known: SideKnowledge[];
  warnings: Warning[];
  onHelp: (w: Warning, h: Help) => void;
  highlight: string | null;
  fb: Feedback | null;
  map: ReactNode;
  hint: ReactNode; // Bedienhinweis (erste Fahrten oder „?“), sonst null
  onHintToggle: () => void;
  hintOn: boolean;
  orders: Orders;
  planned: Orders;
  set: (o: Partial<Orders>) => void;
  worst: RiskLevel;
  sheet: ReactNode;
  sheetOpen: boolean;
  onSheet: (open: boolean, toMeasures?: boolean) => void;
  onGo: () => void;
  goLabel: string;
  error: string | null;
  overlay: ReactNode; // Bildkarte
}) {
  const [pop, setPop] = useState<Pop>(null);
  const covered = pop !== null || p.sheetOpen;
  const closeAll = () => {
    setPop(null);
    if (p.sheetOpen) p.onSheet(false);
  };
  const openPop = (x: Pop) => {
    if (p.sheetOpen) p.onSheet(false);
    setPop(x);
  };
  return (
    <div className="mx-auto flex max-w-xl flex-col" style={{ height: RESTHOEHE }} data-testid="fahrt-handy">
      <LageBand state={p.state} known={p.known} warnings={p.warnings} pop={pop} onPop={openPop} />
      <div className="relative min-h-0 flex-1">
        {p.map}
        <FeedbackToast fb={p.fb} hold={covered} />
        <div className="pointer-events-none absolute bottom-1.5 left-1.5 right-1.5 z-10 flex items-end gap-1.5">
          <button
            type="button"
            onClick={p.onHintToggle}
            aria-pressed={p.hintOn}
            aria-label="Bedienhinweise"
            className={`pointer-events-auto min-h-11 min-w-11 shrink-0 rounded-full border font-serif text-lg font-semibold shadow-sm ${p.hintOn ? "border-accent bg-accent text-on-accent" : "border-rule2 bg-card/90 text-ink2"}`}
            data-testid="hinweise-knopf"
          >
            ?
          </button>
          <span className="pointer-events-auto min-w-0">
            <MissionBadge state={p.state} known={p.known} open={pop === "auftrag"} onClick={() => openPop(pop === "auftrag" ? null : "auftrag")} />
          </span>
        </div>
        {covered && <button type="button" aria-label="Tafel schließen" className="absolute inset-0 z-30 bg-black/25" onClick={closeAll} data-testid="karte-abdecken" />}
        {pop === "lage" && (
          <Tafel title="Lage" onClose={() => setPop(null)} testId="lage-tafel">
            <WarningList
              warnings={p.warnings}
              activeHighlight={p.highlight}
              onHelp={(w, h) => {
                p.onHelp(w, h);
                if (h.highlight) setPop(null); // Felder auf der Karte zeigen
              }}
            />
            <ChainPanel state={p.state} known={p.known} testId="kette-voll" />
          </Tafel>
        )}
        {pop === "auftrag" && (
          <Tafel title="Auftrag" onClose={() => setPop(null)} testId="auftrag-tafel">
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
        onToggle={(o, m) => {
          setPop(null);
          p.onSheet(o, m);
        }}
        onGo={p.onGo}
        goLabel={p.goLabel}
        error={p.error}
        sheet={p.sheet}
      />
      {p.overlay}
    </div>
  );
}
