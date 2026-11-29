// Fahrt am PC und Tablet: Seite genau so hoch wie das Fenster, nie Seiten-Scrollen – Spalten scrollen in sich.
// PC (3 Spalten): links die Lage (Kette, Warnungen, Auftrag, Rückmeldung, Legende, Logbuch), Mitte die Karte über die
// volle Höhe, rechts die Befehle mit dem Ausführen-Knopf immer sichtbar unten. Tablet (2 Spalten): Karte links,
// rechts Lage und Befehle untereinander; hochkant Karte oben, Lage und Befehle darunter nebeneinander.
import type { ReactNode } from "react";
import type { GameState } from "../../core.ts";
import type { Help, Warning } from "../../lage/hilfe.ts";
import type { Feedback } from "../../lage/rueckmeldung.ts";
import type { SideKnowledge } from "../../lage/wissen.ts";
import { RESTHOEHE } from "../layout/Geruest.tsx";
import { MissionPanel } from "./Auftrag.tsx";
import { ChainPanel } from "./Kette.tsx";
import { HoverInfo } from "./Kurzinfo.tsx";
import { TurnFeedback } from "./Rueckmeldung.tsx";
import { WarningList } from "./Warnungen.tsx";

const COL = "min-h-0 overflow-y-auto overscroll-contain";
const Rule = () => <hr className="border-rule" />;

export function FahrtPC(p: {
  cols: 2 | 3;
  portrait?: boolean; // Tablet hochkant: Karte oben, Lage und Befehle darunter nebeneinander
  state: GameState;
  known: SideKnowledge[];
  warnings: Warning[];
  onHelp: (w: Warning, h: Help) => void;
  highlight: string | null;
  fb: Feedback | null;
  map: ReactNode;
  legend: ReactNode;
  log: ReactNode;
  hint: ReactNode;
  controls: ReactNode; // Fahrt und Abstrahlung bzw. Tiefe
  details: ReactNode; // Risiko, Signaturleiste, Bezugspeilung, Maßnahmen
  onGo: () => void;
  goLabel: string;
  error: string | null;
  onKeys: () => void;
  overlay: ReactNode;
}) {
  const lage = (
    <>
      <WarningList warnings={p.warnings} onHelp={p.onHelp} activeHighlight={p.highlight} />
      <ChainPanel state={p.state} known={p.known} />
      <Rule />
      <MissionPanel state={p.state} known={p.known} />
      {p.fb && (
        <>
          <Rule />
          <TurnFeedback fb={p.fb} />
        </>
      )}
    </>
  );
  const befehle = (
    <>
      <div className="grid gap-3">{p.controls}</div>
      {p.details}
    </>
  );
  const foot = (
    <div className="grid gap-1.5 border-t border-rule pt-2">
      {p.error && (
        <p role="alert" className="rounded-lg border border-siegel bg-siegel-bg px-3 py-2 text-sm">
          {p.error}
        </p>
      )}
      <button type="button" onClick={p.onGo} className="min-h-12 w-full rounded-lg border border-accent bg-accent px-3 py-1.5 text-base font-semibold leading-tight text-on-accent" data-testid="zug-ausfuehren">
        {p.goLabel}
        <kbd className="ml-2 rounded border border-on-accent/40 px-1 align-middle font-mono text-[11px] font-normal">Enter</kbd>
      </button>
      <button type="button" onClick={p.onKeys} className="text-xs text-ink2 underline" data-testid="kuerzel-knopf">
        Tastenkürzel (?)
      </button>
    </div>
  );
  const map = (
    <div className="flex min-h-0 min-w-0 flex-col gap-1">
      <div className="min-h-0 flex-1">
        <HoverInfo sub={p.state.ship.cls === "uboot"}>{p.map}</HoverInfo>
      </div>
      {p.hint && <p className="px-1 text-xs text-ink2">{p.hint}</p>}
    </div>
  );
  if (p.cols === 2 && p.portrait)
    return (
      <div className="flex flex-col gap-2 p-2" style={{ height: RESTHOEHE }} data-testid="fahrt-pc">
        <div className="flex min-h-0 flex-[1.25] flex-col">{map}</div>
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-3">
          <aside className={`${COL} grid content-start gap-3 pr-1`} aria-label="Lage">
            {lage}
            <Rule />
            {p.legend}
            {p.log}
          </aside>
          <aside className="flex min-h-0 flex-col gap-2" aria-label="Befehle">
            <div className={`${COL} grid flex-1 content-start gap-3 pr-1`}>{befehle}</div>
            {foot}
          </aside>
        </div>
        {p.overlay}
      </div>
    );
  if (p.cols === 2)
    return (
      <div className="grid gap-3 p-3" style={{ height: RESTHOEHE, gridTemplateColumns: "minmax(0,1fr) minmax(320px,360px)" }} data-testid="fahrt-pc">
        {map}
        <aside className="flex min-h-0 flex-col gap-2" aria-label="Lage und Befehle">
          <div className={`${COL} grid flex-1 content-start gap-3 pr-1`}>
            {lage}
            <Rule />
            {befehle}
            <Rule />
            {p.legend}
            {p.log}
          </div>
          {foot}
        </aside>
        {p.overlay}
      </div>
    );
  return (
    <div
      className="mx-auto grid max-w-[1920px] gap-4 p-3"
      style={{ height: RESTHOEHE, gridTemplateColumns: "clamp(250px, 21vw, 380px) minmax(0,1fr) clamp(320px, 25vw, 430px)" }}
      data-testid="fahrt-pc"
    >
      <aside className={`${COL} grid content-start gap-3 pr-1`} aria-label="Lage">
        {lage}
        <Rule />
        {p.legend}
        <Rule />
        {p.log}
      </aside>
      {map}
      <aside className="flex min-h-0 flex-col gap-2" aria-label="Befehle">
        <div className={`${COL} grid flex-1 content-start gap-4 pr-1`}>{befehle}</div>
        {foot}
      </aside>
      {p.overlay}
    </div>
  );
}
