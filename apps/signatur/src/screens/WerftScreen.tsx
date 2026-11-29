// Feldzug zwischen zwei Fahrten: Fortschritt, Werft (Reparatur, Nachladen, Ausrüstung über yardCost, validateYard,
// applyYard) und nächste Fahrt; nach der letzten Fahrt oder dem Untergang die Endwertung.
import { useState } from "react";
import type { CampaignState, EquipKey, YardOrder } from "../core.ts";
import { RULES, applyYard, campaignScore, equipKeysFor, missionName, validateYard, yardCost } from "../core.ts";
import { ShipSide } from "../components/schiffe/Seitenansicht.tsx";
import { Button, Card } from "../components/ui.tsx";

function Legs({ c }: { c: CampaignState }) {
  return (
    <ol className="grid gap-1 text-sm" data-testid="feldzug-fahrten">
      {c.legs.map((l, i) => {
        const r = c.results[i];
        const now = i === c.index && c.status === "werft";
        return (
          <li key={l.seed} className={`flex flex-wrap items-baseline gap-x-2 rounded-lg border px-2 py-1 ${now ? "border-accent bg-inset" : "border-rule"}`}>
            <span className="font-mono text-xs text-ink2">{i + 1}.</span>
            <span className="font-semibold">{missionName(l.mission, RULES)}</span>
            <span className="text-ink2">
              {RULES.theaters[l.theater].name} · {l.difficulty}
            </span>
            <span className="ml-auto font-mono text-xs">
              {r ? (r.success ? `erfüllt · ${r.score} P` : r.status === "versenkt" ? "versenkt" : `gescheitert · ${r.score} P`) : now ? "als Nächstes" : "–"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Stepper(p: { label: string; hint: string; value: number; max: number; onChange: (v: number) => void; testId: string }) {
  return (
    <div className="flex items-center gap-2" data-testid={p.testId}>
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-semibold leading-tight">{p.label}</div>
        <div className="text-xs text-ink2">{p.hint}</div>
      </div>
      <button type="button" aria-label={`${p.label} weniger`} disabled={p.value <= 0} onClick={() => p.onChange(p.value - 1)} className="min-h-11 min-w-11 rounded-lg border border-rule bg-card text-lg disabled:opacity-40">
        −
      </button>
      <span className="w-6 text-center font-mono font-semibold">{p.value}</span>
      <button type="button" aria-label={`${p.label} mehr`} disabled={p.value >= p.max} onClick={() => p.onChange(p.value + 1)} className="min-h-11 min-w-11 rounded-lg border border-rule bg-card text-lg disabled:opacity-40" data-testid={`${p.testId}-plus`}>
        +
      </button>
    </div>
  );
}

function Yard({ c, onChange, onNext }: { c: CampaignState; onChange: (c: CampaignState) => void; onNext: (c: CampaignState) => void }) {
  const [o, setO] = useState<YardOrder>({});
  const sub = c.shipClass === "uboot";
  const C = RULES.campaign.costs;
  const cost = yardCost(o, RULES);
  const err = cost > 0 || o.remove?.length ? validateYard(c, o, RULES) : null;
  const sh = c.ship;
  const set = (patch: Partial<YardOrder>) => setO({ ...o, ...patch });
  const free = c.yardPoints - cost;
  const toggle = (k: EquipKey) => {
    const onBoard = sh.equipment.includes(k);
    if (onBoard) set({ remove: o.remove?.includes(k) ? o.remove.filter((x) => x !== k) : [...(o.remove ?? []), k] });
    else set({ add: o.add?.includes(k) ? o.add.filter((x) => x !== k) : [...(o.add ?? []), k] });
  };
  const leg = c.legs[c.index];
  const go = () => {
    if (err) return;
    onNext(cost > 0 || o.remove?.length ? applyYard(c, o, RULES) : c);
  };
  return (
    <>
      <Card title="Werft">
        <div className="flex items-center gap-3">
          <ShipSide cls={c.shipClass} damage={1 - sh.hull / sh.hullMax} className="h-auto w-36 shrink-0" />
          <div className="text-sm">
            <div className="font-serif text-lg font-semibold">{RULES.classes[c.shipClass].name}</div>
            <div>
              Rumpf {sh.hull}/{sh.hullMax}
            </div>
            <div className="text-ink2">{sub ? `Torpedos ${sh.torpedoes} · Geräuschtäuschkörper ${sh.noiseDecoys}` : `Fla-FK ${sh.flaFk} · Täuschkörper ${sh.decoys}`}</div>
          </div>
        </div>
        <p className="mt-2 rounded-lg bg-inset px-2 py-1 font-mono text-sm" data-testid="werftpunkte">
          Werftpunkte: {c.yardPoints} · Auftrag {cost} · danach {free}
        </p>
        <div className="mt-2 grid gap-2">
          <Stepper label="Rumpf reparieren" hint={`${C.hull} Punkt je Rumpfpunkt`} value={o.repair ?? 0} max={sh.hullMax - sh.hull} onChange={(v) => set({ repair: v })} testId="werft-rumpf" />
          {sub ? (
            <>
              <Stepper label="Torpedos" hint={`1 Punkt = ${C.torpedo} Torpedos`} value={o.torpedoes ?? 0} max={20} onChange={(v) => set({ torpedoes: v })} testId="werft-torpedos" />
              <Stepper label="Geräuschtäuschkörper" hint={`${C.gtk} Punkt je Stück`} value={o.gtk ?? 0} max={20} onChange={(v) => set({ gtk: v })} testId="werft-gtk" />
            </>
          ) : (
            <>
              <Stepper label="Fla-FK" hint={`1 Punkt = ${C.fla} Flugkörper`} value={o.fla ?? 0} max={20} onChange={(v) => set({ fla: v })} testId="werft-fla" />
              <Stepper label="Täuschkörper" hint={`${C.decoy} Punkt je Salve`} value={o.decoys ?? 0} max={20} onChange={(v) => set({ decoys: v })} testId="werft-tk" />
            </>
          )}
        </div>
        <div className="mt-3 text-xs font-semibold uppercase tracking-wide text-ink2">Ausrüstung (an Bord höchstens {RULES.equipment.points} Punkte, Ausbau ohne Erstattung)</div>
        <div className="mt-1 grid gap-1 sm:grid-cols-2">
          {equipKeysFor(c.shipClass).map((k) => {
            const it = RULES.equipment.items[k];
            const onBoard = sh.equipment.includes(k);
            const on = onBoard ? !o.remove?.includes(k) : !!o.add?.includes(k);
            return (
              <button
                key={k}
                type="button"
                role="switch"
                aria-checked={on}
                onClick={() => toggle(k)}
                data-testid={`werft-${k}`}
                className={`flex min-h-11 items-start gap-2 rounded-lg border px-2 py-1 text-left text-sm ${on ? "border-moos bg-moos-bg" : "border-rule bg-card"}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-tight">
                    {on ? "● " : "○ "}
                    {it.name}
                  </span>
                  <span className="block text-xs text-ink2">{onBoard ? (on ? "an Bord" : "wird ausgebaut") : it.text}</span>
                </span>
                <span className="shrink-0 rounded border border-rule2 px-1.5 font-mono text-xs">{onBoard ? "✓" : `${it.cost} P`}</span>
              </button>
            );
          })}
        </div>
        {err && (
          <p role="alert" className="mt-2 rounded-lg border border-siegel bg-siegel-bg px-2 py-1 text-sm">
            {err}
          </p>
        )}
      </Card>
      {leg && (
        <Card title={`Nächste Fahrt (${c.index + 1} von ${c.legs.length})`}>
          <p className="text-sm">
            {missionName(leg.mission, RULES)} · {RULES.theaters[leg.theater].name} · {leg.difficulty}
          </p>
          <p className="text-xs text-ink2">Feuer wird gelöscht, die Batterie geladen. Übrige Werftpunkte bleiben.</p>
          <Button onClick={go} disabled={!!err} className="mt-2 w-full" testId="feldzug-weiter">
            {cost > 0 ? `${cost} Werftpunkte ausgeben und auslaufen` : "Auslaufen"}
          </Button>
          <Button kind="ghost" onClick={() => (err ? undefined : (onChange(cost > 0 || o.remove?.length ? applyYard(c, o, RULES) : c), setO({})))} disabled={!!err || (cost === 0 && !o.remove?.length)} className="mt-2 w-full" testId="werft-ausfuehren">
            Nur Werftauftrag ausführen
          </Button>
        </Card>
      )}
    </>
  );
}

export function WerftScreen(props: { campaign: CampaignState; onChange: (c: CampaignState) => void; onNext: (c: CampaignState) => void; onNew: () => void; onHome: () => void }) {
  const c = props.campaign;
  const done = c.status !== "werft";
  const sc = campaignScore(c, RULES);
  return (
    <div className="mx-auto grid max-w-5xl gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start" data-testid="werft">
      <div className="grid min-w-0 content-start gap-3">
        <Card title={`Feldzug: ${RULES.classes[c.shipClass].name}`}>
          <Legs c={c} />
        </Card>
        {done && (
          <Card title="Endwertung">
            <div className={`font-serif text-2xl font-bold ${sc.survived ? "text-moos" : "text-siegel"}`} data-testid="endwertung">
              {sc.total} Punkte
            </div>
            <table className="mt-2 w-full text-sm">
              <tbody>
                <tr className="border-t border-rule">
                  <td>Fahrtwertungen</td>
                  <td className="text-right font-mono">{sc.legScore}</td>
                </tr>
                <tr className="border-t border-rule">
                  <td>
                    {sc.successes} erfüllte Missionen × {RULES.campaign.bonus.perSuccess}
                  </td>
                  <td className="text-right font-mono">+{sc.successes * RULES.campaign.bonus.perSuccess}</td>
                </tr>
                <tr className="border-t border-rule">
                  <td>{sc.survived ? "Schiff übersteht den Feldzug" : "Schiff verloren"}</td>
                  <td className="text-right font-mono">+{sc.survived ? RULES.campaign.bonus.survived : 0}</td>
                </tr>
              </tbody>
            </table>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button kind="ghost" onClick={props.onHome}>
                Zum Start
              </Button>
              <Button onClick={props.onNew} testId="feldzug-neu-ende">
                Neuer Feldzug
              </Button>
            </div>
          </Card>
        )}
      </div>
      {!done && (
        <div className="grid min-w-0 content-start gap-3">
          <Yard c={c} onChange={props.onChange} onNext={props.onNext} />
        </div>
      )}
    </div>
  );
}
