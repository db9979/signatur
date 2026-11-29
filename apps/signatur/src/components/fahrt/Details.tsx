// Details der Haltung (ausklappbares Blatt am Handy, Seitenleiste am Desktop): Schiff, Risiko, Signaturleiste,
// Bezugspeilung, Maßnahmen, Logbuch.
import { forwardRef, type ReactNode } from "react";
import type { Aspect, GameState, Orders } from "../../core.ts";
import { DEPTH_NAMES, RULES } from "../../core.ts";
import type { Risk } from "../../lage/risiko.ts";
import { useReducedMotion } from "../../util/bewegung.ts";
import { MessageLog } from "../MessageLog.tsx";
import { Measures, RefBearing } from "../PostureControls.tsx";
import { ShipSide } from "../schiffe/Seitenansicht.tsx";
import { SignatureBar } from "../SignatureBar.tsx";
import { RiskPreview } from "./Risiko.tsx";

export interface DetailsProps {
  state: GameState;
  orders: Orders;
  aspect: Aspect | null;
  risks: Risk[];
  teaching: boolean;
  threshold: number;
  set: (p: Partial<Orders>) => void;
  showLog?: boolean;
  ship?: boolean; // Schiffsbild mit Rumpf (am PC steht der Rumpf schon in der Kopfzeile)
  extra?: ReactNode; // weitere Abschnitte vor dem Logbuch (Handy: Rückmeldung, Legende)
}

export const Details = forwardRef<HTMLDivElement, DetailsProps>(function Details(p, measuresRef) {
  const s = p.state;
  const still = useReducedMotion();
  return (
    <div className="grid gap-4" data-testid="details">
      {p.ship !== false && (
        <div className="flex items-center gap-3">
          <ShipSide cls={s.ship.cls} damage={1 - s.ship.hull / s.ship.hullMax} fire={s.ship.fire} still={still} depth={p.orders.depth ?? s.ship.depth} layer={!!s.layer} className="h-auto w-36 shrink-0" />
          <div className="text-sm">
            <div className="font-serif text-lg font-semibold">{RULES.classes[s.ship.cls].name}</div>
            <div className="text-ink2">
              Rumpf {s.ship.hull}/{s.ship.hullMax}
              {s.ship.fire ? " · Feuer an Bord" : ""}
              {s.ship.cls === "uboot" ? ` · ${DEPTH_NAMES[p.orders.depth ?? s.ship.depth ?? "sehrohr"]}` : ""}
            </div>
          </div>
        </div>
      )}
      <RiskPreview risks={p.risks} teaching={p.teaching} threshold={p.threshold} />
      <div>
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink2">Signatur im nächsten Zug</div>
        <SignatureBar state={s} orders={p.orders} aspect={p.aspect} />
      </div>
      {(s.ship.cls !== "uboot" || (p.orders.depth ?? s.ship.depth) === "aufgetaucht") && <RefBearing orders={p.orders} aspect={p.aspect} set={p.set} />}
      <div ref={measuresRef}>
        <Measures state={s} orders={p.orders} set={p.set} />
      </div>
      {p.extra}
      {p.showLog !== false && <MessageLog messages={s.messages} turn={s.turn} />}
    </div>
  );
});
