// Fahrt am PC und Tablet: Seite genau so hoch wie das Fenster, nie Seiten-Scrollen – Spalten scrollen in sich.
// PC (3 Spalten): links die Lage (Warnungen, Kette, Auftrag, Rückmeldung, Legende, Logbuch), Mitte die Karte, rechts
// nur die Befehle in Ausführungsreihenfolge – Fahrt → Abstrahlung/Tiefe → Maßnahmen → Bezugspeilung –, darunter
// aufklappbar „Signatur & Risiko“, das Risiko als Kurzzeile direkt über dem Ausführen-Knopf. Tablet (2 Spalten): Karte
// links, rechts Befehle, Lage darunter; hochkant Karte oben, Befehle und Lage darunter nebeneinander. Tab-Reihenfolge:
// Karte, Befehle, dann Lage und Legende.
import { useState, type ReactNode } from "react";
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
  portrait?: boolean;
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
  measures: ReactNode; // Maßnahmen
  bearing: ReactNode; // Bezugspeilung
  sigRisk: ReactNode; // Signaturleiste und Risiko (aufklappbar)
  riskLine: ReactNode; // Risiko als Kurzzeile
  onGo: () => void;
  goLabel: string;
  moving: boolean;
  blocked: string | null;
  error: string | null;
  overlay: ReactNode;
  srLage: string;
  zusatzLage?: ReactNode; // 0.8.0 Gemeinsam: Partner und Nachrichten oben in der Lage-Spalte
  zusatzBefehle?: ReactNode; // 0.8.0 Gemeinsam: Datenlink und Fla-Schirm oben bei den Befehlen
}) {
  const [sigOpen, setSigOpen] = useState(() => typeof window !== "undefined" && window.innerHeight >= 900); // große Fenster: gleich offen
  const lage = (
    <>
      {p.zusatzLage}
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
      {p.zusatzBefehle}
      <div className="grid gap-3">{p.controls}</div>
      {p.measures}
      {p.bearing}
      <section className="rounded-lg border border-rule" data-testid="signatur-risiko">
        <button type="button" onClick={() => setSigOpen(!sigOpen)} aria-expanded={sigOpen} className="flex min-h-11 w-full items-center justify-between px-2 text-left text-xs font-semibold uppercase tracking-wide text-ink2" data-testid="signatur-aufklappen">
          Signatur & Risiko im nächsten Zug
          <span aria-hidden="true">{sigOpen ? "▴" : "▾"}</span>
        </button>
        {sigOpen && <div className="grid gap-3 border-t border-rule p-2">{p.sigRisk}</div>}
      </section>
    </>
  );
  const foot = (
    <div className="grid gap-1.5 border-t border-rule pt-2">
      {p.riskLine}
      {(p.error || p.blocked) && (
        <p role="alert" className="rounded-lg border border-siegel bg-siegel-bg px-3 py-2 text-sm" data-testid="zug-gesperrt">
          {p.error ?? p.blocked}
        </p>
      )}
      <button
        type="button"
        onClick={p.onGo}
        disabled={!!p.blocked}
        className={`min-h-12 w-full rounded-lg border px-3 py-1.5 text-base font-semibold leading-tight disabled:opacity-50 ${p.moving ? "border-accent bg-accent text-on-accent" : "border-accent bg-card text-accent"}`}
        data-testid="zug-ausfuehren"
        data-ziel={p.moving ? "1" : "0"}
      >
        {p.goLabel}
        <kbd className="ml-2 rounded border border-current/40 pointer-coarse:hidden px-1 align-middle font-mono text-xs font-normal opacity-80">Enter</kbd>
      </button>
    </div>
  );
  const map = (
    <div className="flex min-h-0 min-w-0 flex-col gap-1" style={p.cols === 3 ? { gridColumn: 2, gridRow: 1 } : undefined}>
      <div className="min-h-0 flex-1">
        <HoverInfo sub={p.state.ship.cls === "uboot"}>{p.map}</HoverInfo>
      </div>
      {p.hint && <p className="px-1 text-xs text-ink2">{p.hint}</p>}
    </div>
  );
  const sr = (
    <p className="sr-only" aria-live="polite" data-testid="lage-ansage">
      {p.srLage}
    </p>
  );
  const befehlsSpalte = (cls: string, style?: React.CSSProperties) => (
    <aside id="befehle" tabIndex={-1} className={`flex min-h-0 flex-col gap-2 outline-none ${cls}`} style={style} aria-label="Befehle" data-testid="befehle">
      <div className={`${COL} grid flex-1 content-start gap-4 pr-1`}>{befehle}</div>
      {foot}
    </aside>
  );
  if (p.cols === 2 && p.portrait)
    return (
      <div className="flex flex-col gap-2 p-2" style={{ height: RESTHOEHE }} data-testid="fahrt-pc">
        {sr}
        <div className="flex min-h-0 flex-[1.25] flex-col">{map}</div>
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-3">
          {befehlsSpalte("", { gridColumn: 2, gridRow: 1 })}
          <aside className={`${COL} grid content-start gap-3 pr-1`} style={{ gridColumn: 1, gridRow: 1 }} aria-label="Lage">
            {lage}
            <Rule />
            {p.legend}
            {p.log}
          </aside>
        </div>
        {p.overlay}
      </div>
    );
  if (p.cols === 2)
    return (
      <div className="grid gap-3 p-3" style={{ height: RESTHOEHE, gridTemplateColumns: "minmax(0,1fr) minmax(320px,360px)", gridTemplateRows: "minmax(0,1fr) minmax(0,auto)" }} data-testid="fahrt-pc">
        {sr}
        <div className="row-span-2 flex min-h-0 min-w-0 flex-col">{map}</div>
        {befehlsSpalte("")}
        <aside className={`${COL} grid max-h-[35vh] content-start gap-3 border-t border-rule pr-1 pt-2`} aria-label="Lage">
          {lage}
          <Rule />
          {p.legend}
          {p.log}
        </aside>
        {p.overlay}
      </div>
    );
  return (
    <div
      className="mx-auto grid max-w-[1920px] gap-4 p-3"
      style={{ height: RESTHOEHE, gridTemplateColumns: "clamp(250px, 21vw, 380px) minmax(0,1fr) clamp(320px, 25vw, 430px)", gridTemplateRows: "minmax(0,1fr)" }}
      data-testid="fahrt-pc"
    >
      {sr}
      {map}
      {befehlsSpalte("", { gridColumn: 3, gridRow: 1 })}
      <aside className={`${COL} grid content-start gap-3 pr-1`} style={{ gridColumn: 1, gridRow: 1 }} aria-label="Lage">
        {lage}
        <Rule />
        {p.legend}
        <Rule />
        {p.log}
      </aside>
      {p.overlay}
    </div>
  );
}
