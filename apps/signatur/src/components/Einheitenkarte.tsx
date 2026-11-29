// Bildkarte einer Einheit: große Spielmarke (lebendig, wenn Bewegung erlaubt), so sieht sie sicher, vermutet und aktiv
// aus, was sie erkennt, Reichweite, Waffe und „Was hilft?“. Nur allgemeines Regelwissen (lage/einheiten.ts) – dieselbe
// Karte in Fahrt, Legende und Nachbesprechung.
import { useCallback, useState, type ReactNode } from "react";
import type { UnitKey } from "../core.ts";
import { defaultActivity } from "../lage/aktivitaet.ts";
import { type SensorLine, unitInfo } from "../lage/einheiten.ts";
import { splitUnit } from "../core.ts";
import { useReducedMotion } from "../util/bewegung.ts";
import { MarkIcon, Spielmarke } from "./karte/Spielmarke.tsx";
import { Sheet } from "./ui.tsx";

function Sensors({ title, list }: { title: string; list: SensorLine[] }) {
  if (!list.length) return null;
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wide text-ink2">{title}</div>
      <ul className="grid gap-0.5 text-sm">
        {list.map((l, i) => (
          <li key={i} className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-semibold">{l.label === l.sig ? l.sig : `${l.label} (${l.sig})`}</span>
            <span className="text-ink2">
              {l.range} Hex{l.los ? ", braucht freie Sicht" : ", auch über Land"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function UnitCard({ unit, onClose }: { unit: UnitKey | null; onClose: () => void }) {
  const still = useReducedMotion();
  if (!unit) return null;
  const info = unitInfo(unit);
  const { type, variant } = splitUnit(unit);
  const act = defaultActivity(type, variant);
  const sig = (l: SensorLine[]) => JSON.stringify(l.map((x) => [x.sig, x.range, x.los]));
  const same = sig(info.ship) === sig(info.sub);
  return (
    <Sheet open title={info.name} onClose={onClose}>
      <div className="grid gap-3" data-testid="bildkarte" data-unit={unit}>
        <div className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3">
          <svg viewBox="-15 -15 30 30" className="aspect-square w-full rounded-xl border border-rule" style={{ background: "var(--sg-deep)" }} role="img" aria-label={`${info.name}, Draufsicht`}>
            <path d="M-15,8 q3.75,-2 7.5,0 t7.5,0 t7.5,0 t7.5,0 M-15,-9 q3.75,-2 7.5,0 t7.5,0 t7.5,0 t7.5,0" stroke="var(--sg-wave)" strokeWidth={0.5} fill="none" />
            <g transform="scale(1.3)">
              <Spielmarke k={unit} activity={act} still={still} />
            </g>
          </svg>
          <div className="grid gap-1 text-sm">
            <p className="text-ink2">{info.art}</p>
            <div className="flex items-end gap-2 text-xs text-ink2" aria-hidden="true">
              <Look label="sicher">
                <MarkIcon k={unit} className="h-9 w-9" />
              </Look>
              <Look label="vermutet">
                <MarkIcon k={unit} look="vermutet" className="h-9 w-9" />
              </Look>
              {act && (
                <Look label="aktiv">
                  <MarkIcon k={unit} activity={act} still={still} className="h-9 w-9" />
                </Look>
              )}
            </div>
          </div>
        </div>
        {same ? (
          <Sensors title="Erkennt" list={info.ship} />
        ) : (
          <>
            <Sensors title="Erkennt (gegen Schiffe)" list={info.ship} />
            <Sensors title="Erkennt (gegen U-Boot)" list={info.sub} />
          </>
        )}
        {!info.ship.length && !info.sub.length && <p className="text-sm text-ink2">Kein Sensor – wirkt nur, wo du hinfährst.</p>}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-ink2">Waffe</div>
          <p className="text-sm">{info.weapon}</p>
        </div>
        <div className="rounded-lg border border-moos bg-moos-bg p-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-moos">Was hilft?</div>
          <ul className="grid list-disc gap-0.5 pl-5 text-sm">
            {info.help.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-ink2">Allgemeines Regelwissen – wo sie steht und was sie gerade weiß, verrät die Karte nicht.</p>
      </div>
    </Sheet>
  );
}

function Look({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="inline-flex flex-col items-center gap-0.5">
      {children}
      {label}
    </span>
  );
}

/** Zustand für eine Bildkarte: [Karte, öffnen]. */
export function useUnitCard(): [ReactNode, (k: UnitKey) => void] {
  const [unit, setUnit] = useState<UnitKey | null>(null);
  const close = useCallback(() => setUnit(null), []);
  return [<UnitCard key="bildkarte" unit={unit} onClose={close} />, setUnit];
}
