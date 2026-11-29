// Feldzug zwischen zwei Fahrten: Vorschau auf die nächste Fahrt (Auftrag, was zu erwarten ist, was sich empfiehlt),
// Werft (Reparatur, Nachladen, Ausrüstung über yardCost, validateYard, applyYard) und ein fester Fuß mit „Bestellung
// buchen“ und „Auslaufen · Fahrt n/m“. Nach der letzten Fahrt oder dem Untergang die Endwertung, mittig.
import { useState } from "react";
import type { CampaignState, EquipKey, YardOrder, YardWaffe } from "../core.ts";
import { RULES, YARD_WAFFEN, YARD_WAFFEN_NAMEN, applyYard, campaignScore, equipCost, equipKeysFor, missionName, validateYard, yardCost, yardStock, yardStockAfter } from "../core.ts";
import { ShipSide } from "../components/schiffe/Seitenansicht.tsx";
import { Button, Card, Riegel } from "../components/ui.tsx";
import { Fuss } from "../components/layout/Geruest.tsx";
import { SeitenKopf } from "../components/seiten/Kopf.tsx";
import { empfehlung, waffenEmpfehlung } from "../components/seiten/empfehlung.ts";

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
      <button
        type="button"
        aria-label={`${p.label} weniger`}
        disabled={p.value <= 0}
        onClick={() => p.onChange(p.value - 1)}
        className="min-h-11 min-w-11 rounded-lg border border-rule2 bg-card text-lg disabled:opacity-40"
      >
        −
      </button>
      <span className="w-6 text-center font-mono font-semibold" aria-live="polite">
        {p.value}
      </span>
      <button
        type="button"
        aria-label={`${p.label} mehr`}
        disabled={p.value >= p.max}
        onClick={() => p.onChange(p.value + 1)}
        className="min-h-11 min-w-11 rounded-lg border border-rule2 bg-card text-lg disabled:opacity-40"
        data-testid={`${p.testId}-plus`}
      >
        +
      </button>
    </div>
  );
}

/** Vorschau „Nächste Fahrt“: Auftrag, was zu erwarten ist, was sich empfiehlt (nur Wissen aus dem Auftrag). */
function Vorschau({ c, o, aboard }: { c: CampaignState; o: YardOrder; aboard: EquipKey[] }) {
  const leg = c.legs[c.index];
  if (!leg) return null;
  const e = empfehlung(leg.mission, c.shipClass);
  const st = yardStockAfter(c, o, RULES);
  const waffen = waffenEmpfehlung(leg.mission, c.shipClass).filter((art) => st[art].voll > 0);
  return (
    <Card title={`Nächste Fahrt · ${c.index + 1}/${c.legs.length}`} testId="werft-vorschau">
      <p className="font-semibold">
        {missionName(leg.mission, RULES)} · {RULES.theaters[leg.theater].name} · {leg.difficulty}
      </p>
      <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 text-sm">
        <dt className="font-semibold text-ink2">Erwartet</dt>
        <dd>{e.erwartet}</dd>
        <dt className="font-semibold text-ink2">Empfohlen</dt>
        <dd>
          {e.items.map((it, i) => (
            <span key={it.label}>
              {i > 0 && ", "}
              {it.label}
              {it.equip && aboard.includes(it.equip) && <span className="text-moos"> (an Bord ✓)</span>}
            </span>
          ))}
          {waffen.map((art) => {
            const n = st[art].jetzt + (o[art] ?? 0);
            const voll = n >= st[art].voll;
            return (
              <span key={art} data-testid={`werft-empfehlung-${art}`}>
                {", "}
                {YARD_WAFFEN_NAMEN[art]}
                {voll ? <span className="text-moos"> (voll ✓)</span> : <span className="text-siegel"> (nachladen: {n}/{st[art].voll})</span>}
              </span>
            );
          })}
        </dd>
      </dl>
      <p className="mt-1 text-xs text-ink2">Feuer wird gelöscht, die Batterie geladen. Übrige Werftpunkte bleiben.</p>
    </Card>
  );
}

function Yard({ c, o, setO }: { c: CampaignState; o: YardOrder; setO: (o: YardOrder) => void }) {
  const sub = c.shipClass === "uboot";
  const C = RULES.campaign.costs;
  const cost = yardCost(o, RULES);
  const err = cost > 0 || o.remove?.length ? validateYard(c, o, RULES) : null;
  const sh = c.ship;
  const set = (patch: Partial<YardOrder>) => setO({ ...o, ...patch });
  const free = c.yardPoints - cost;
  const toggle = (k: EquipKey) => {
    const onBoard = sh.equipment.includes(k);
    if (onBoard)
      set({
        remove: o.remove?.includes(k) ? o.remove.filter((x) => x !== k) : [...(o.remove ?? []), k],
      });
    else
      set({
        add: o.add?.includes(k) ? o.add.filter((x) => x !== k) : [...(o.add ?? []), k],
      });
  };
  const max = RULES.equipment.points;
  const aboard = [...sh.equipment.filter((k) => !o.remove?.includes(k)), ...(o.add ?? [])];
  const left = max - equipCost(aboard, RULES);
  const jetzt = yardStock(c, RULES);
  const st = yardStockAfter(c, o, RULES);
  const waffen = YARD_WAFFEN.filter((art) => st[art].voll > 0 || jetzt[art].voll > 0);
  const R = RULES.campaign.reload;
  const preis = (art: YardWaffe) => (R[art].stueck === 1 ? `${R[art].punkte} Punkt je Stück` : `${R[art].punkte} Punkt je ${R[art].stueck} Stück`);
  return (
    <Card title="Werftauftrag">
      <div className="flex items-center gap-3">
        <ShipSide cls={c.shipClass} damage={1 - sh.hull / sh.hullMax} className="h-auto w-36 shrink-0" />
        <div className="text-sm">
          <div className="font-serif text-lg font-semibold">{RULES.classes[c.shipClass].name}</div>
          <div>
            Rumpf {sh.hull}/{sh.hullMax}
          </div>
          <div className="text-ink2">{sub ? `Torpedos ${sh.torpedoes} · Geräuschtäuschkörper ${sh.noiseDecoys}` : `Fla-FK ${sh.flaFk} · Täuschkörper ${sh.decoys}`}</div>
          {waffen.some((art) => jetzt[art].voll > 0) && (
            <div className="text-ink2" data-testid="werft-waffenvorrat">
              {waffen
                .filter((art) => jetzt[art].voll > 0)
                .map((art) => `${YARD_WAFFEN_NAMEN[art]} ${jetzt[art].jetzt}/${jetzt[art].voll}`)
                .join(" · ")}
            </div>
          )}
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
        {waffen.map((art) => (
          <Stepper
            key={art}
            label={`${YARD_WAFFEN_NAMEN[art]} nachladen`}
            hint={st[art].voll ? `Vorrat ${st[art].jetzt + (o[art] ?? 0)}/${st[art].voll} · ${preis(art)}` : "wird ausgebaut"}
            value={o[art] ?? 0}
            max={Math.max(0, st[art].voll - st[art].jetzt)}
            onChange={(v) => set({ [art]: v })}
            testId={`werft-${art}-laden`}
          />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-2 text-xs font-semibold uppercase tracking-wide text-ink2">
        <span>Ausrüstung (Ausbau ohne Erstattung)</span>
        <span className={`font-mono normal-case tracking-normal ${left < 0 ? "text-siegel" : "text-ink"}`} data-testid="werft-frei">
          Frei an Bord {left}/{max}
        </span>
      </div>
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
              className={`flex min-h-11 items-start gap-2 rounded-lg border px-2 py-1.5 text-left text-sm ${on ? "border-moos bg-moos-bg" : "border-rule2 bg-card"}`}
            >
              <Riegel on={on} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold leading-tight">{it.name}</span>
                <span className="block text-xs text-ink2">{onBoard && !on ? "wird ausgebaut" : it.text}</span>
              </span>
              <span className="shrink-0 rounded border border-rule2 px-1.5 font-mono text-xs">{onBoard ? "an Bord" : `${it.cost} P`}</span>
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
  );
}

function Endwertung({ c, onNew, onHome }: { c: CampaignState; onNew: () => void; onHome: () => void }) {
  const sc = campaignScore(c, RULES);
  return (
    <div className="mx-auto grid w-full max-w-xl gap-3 p-3" data-testid="werft">
      <SeitenKopf back={{ label: "Start", onClick: onHome }} title={`Feldzug: ${RULES.classes[c.shipClass].name}`} />
      <Card className="text-center">
        <h2 className="font-serif text-lg font-semibold">Endwertung</h2>
        <div className={`mt-1 font-serif text-4xl font-bold ${sc.survived ? "text-moos" : "text-siegel"}`} data-testid="endwertung">
          {sc.total} Punkte
        </div>
        <p className="text-sm text-ink2">{sc.survived ? "Das Schiff hat den Feldzug überstanden." : "Das Schiff ist verloren."}</p>
        <table className="mx-auto mt-3 w-full max-w-sm text-left text-sm">
          <tbody>
            <tr className="border-t border-rule">
              <td className="py-1">Fahrtwertungen</td>
              <td className="py-1 text-right font-mono">{sc.legScore}</td>
            </tr>
            <tr className="border-t border-rule">
              <td className="py-1">
                {sc.successes} {sc.successes === 1 ? "erfüllte Mission" : "erfüllte Missionen"} × {RULES.campaign.bonus.perSuccess}
              </td>
              <td className="py-1 text-right font-mono">+{sc.successes * RULES.campaign.bonus.perSuccess}</td>
            </tr>
            <tr className="border-t border-rule">
              <td className="py-1">{sc.survived ? "Schiff übersteht den Feldzug" : "Schiff verloren"}</td>
              <td className="py-1 text-right font-mono">+{sc.survived ? RULES.campaign.bonus.survived : 0}</td>
            </tr>
          </tbody>
        </table>
        <div className="mx-auto mt-3 grid max-w-sm grid-cols-2 gap-2">
          <Button kind="ghost" onClick={onHome}>
            Zum Start
          </Button>
          <Button onClick={onNew} testId="feldzug-neu-ende">
            Neuer Feldzug
          </Button>
        </div>
      </Card>
      <Card title="Fahrten">
        <Legs c={c} />
      </Card>
    </div>
  );
}

export function WerftScreen(props: { campaign: CampaignState; onChange: (c: CampaignState) => void; onNext: (c: CampaignState) => void; onNew: () => void; onHome: () => void }) {
  const c = props.campaign;
  const [o, setO] = useState<YardOrder>({});
  if (c.status !== "werft") return <Endwertung c={c} onNew={props.onNew} onHome={props.onHome} />;
  const cost = yardCost(o, RULES);
  const ordered = cost > 0 || !!o.remove?.length;
  const err = ordered ? validateYard(c, o, RULES) : null;
  const aboard = [...c.ship.equipment.filter((k) => !o.remove?.includes(k)), ...(o.add ?? [])];
  const book = () => {
    if (err || !ordered) return;
    props.onChange(applyYard(c, o, RULES));
    setO({});
  };
  const go = () => {
    if (err) return;
    props.onNext(ordered ? applyYard(c, o, RULES) : c);
  };
  return (
    <div className="mx-auto max-w-5xl p-3 pb-0" data-testid="werft">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
        <SeitenKopf back={{ label: "Start", onClick: props.onHome }} kicker={`Feldzug: ${RULES.classes[c.shipClass].name}`} title="Werft" className="lg:col-span-2" />
        <div className="grid min-w-0 content-start gap-3">
          <Vorschau c={c} o={o} aboard={aboard} />
          <Card title="Feldzug">
            <Legs c={c} />
          </Card>
        </div>
        <div className="grid min-w-0 content-start gap-3">
          <Yard c={c} o={o} setO={setO} />
        </div>
      </div>
      <div className="h-3" />
      <Fuss>
        <div className="mx-auto grid max-w-5xl gap-1">
          {ordered && !err && <p className="text-xs text-ink2">Auftrag über {cost} Werftpunkte – wird beim Auslaufen gebucht, wenn du ihn nicht vorher buchst.</p>}
          <div className="grid grid-cols-2 gap-2 md:flex md:justify-end">
            <Button kind="ghost" onClick={book} disabled={!!err || !ordered} className="md:min-w-48" testId="werft-ausfuehren">
              Bestellung buchen
            </Button>
            <Button onClick={go} disabled={!!err} className="md:min-w-56" testId="feldzug-weiter">
              Auslaufen · Fahrt {c.index + 1}/{c.legs.length}
            </Button>
          </div>
        </div>
      </Fuss>
    </div>
  );
}
