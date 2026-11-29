// Fahrt ansehen: eine eingereichte Fahrt wird aus Startwert und Befehlen lokal nachgespielt und als Wiederholung
// gezeigt – aus eigener Sicht (Lage, wie der Kapitän sie hatte, Zug für Zug) und aus Gegnersicht (wie in der
// Nachbesprechung). Am PC wie der Lagebrief: Karte groß links über die volle Höhe, rechts Wertung und Kettenverlauf,
// der Zurück-Knopf fest unten.
import { useEffect, useMemo, useState } from "react";
import type { GameState } from "../core.ts";
import { DEPTH_NAMES, RULES, SPEED_NAMES, buildDebrief, missionName, resolveTurn } from "../core.ts";
import { get } from "../konto/api.ts";
import { replayRun, type Submission } from "../konto/einreichen.ts";
import { ChainChart } from "../components/ChainChart.tsx";
import { EnemyReplay } from "../components/EnemyReplay.tsx";
import { HexMap } from "../components/HexMap.tsx";
import { Note } from "../components/konto/Feld.tsx";
import { Button, Card, Segmented } from "../components/ui.tsx";
import { Fuss, RESTHOEHE, useGroesse, useKopfHoehe } from "../components/layout/Geruest.tsx";

interface RunData extends Omit<Submission, "rulesVersion" | "appVersion"> {
  name: string;
  me: boolean;
  score: number;
  rank: string;
  status: string;
  currentRules: boolean;
  at: number;
}

interface RunApi {
  name: string;
  me: boolean;
  score: number;
  rank: string;
  status: string;
  currentRules: boolean;
  at: number;
  seed: string;
  ship: Submission["shipClass"];
  difficulty: Submission["difficulty"];
  mission: Submission["mission"];
  theater: Submission["theater"];
  daily: string | null;
  equipment: Submission["equipment"];
  orders: Submission["orders"];
}

/** Zustände nach jedem Zug (0 = vor dem Auslaufen). */
function statesOf(r: RunData): GameState[] {
  const out: GameState[] = [replayRun({ ...r, orders: [] })];
  for (const o of r.orders) {
    const g = out[out.length - 1] as GameState;
    if (g.status !== "laufend") break;
    out.push(resolveTurn(g, o, RULES));
  }
  return out;
}

function OwnReplay({ states, wide }: { states: GameState[]; wide: boolean }) {
  const n = states.length - 1;
  const [step, setStep] = useState(0);
  const s = states[step] as GameState;
  const rec = step > 0 ? s.log[step - 1] : undefined;
  const msgs = s.messages.filter((m) => m.turn === step);
  return (
    <div className={wide ? "flex h-full min-h-0 flex-col gap-2" : "grid gap-2"} data-testid="eigene-sicht">
      <div className={wide ? "min-h-0 flex-1" : "overflow-hidden rounded-xl border border-rule"}>
        <HexMap
          state={s}
          fill={wide}
          zoom={wide ? { enabled: true, focus: null, focusKey: "", tapZoom: false } : undefined}
          label={step ? `Eigene Sicht nach Zug ${step}` : "Eigene Sicht vor dem Auslaufen"}
        />
      </div>
      <Card className={wide ? "max-h-[40%] shrink-0 overflow-y-auto overscroll-contain" : ""}>
        <div className="flex items-center gap-2">
          <Button kind="ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0} className="px-3" testId="eigen-zurueck">
            ◀
          </Button>
          <input type="range" min={0} max={n} value={step} onChange={(e) => setStep(Number(e.target.value))} className="min-w-0 flex-1" aria-label="Zug" />
          <Button kind="ghost" onClick={() => setStep(Math.min(n, step + 1))} disabled={step === n} className="px-3" testId="eigen-vor">
            ▶
          </Button>
        </div>
        <p className="mt-1 font-mono text-xs text-ink2">{step ? `Zug ${step} von ${n}` : "Vor dem Auslaufen"}</p>
        {rec ? (
          <p className="text-sm" data-testid="eigen-befehl">
            {SPEED_NAMES[rec.orders.speed]}, Abstrahlung {rec.orders.emission}, {rec.orders.path.length} Felder
            {rec.depth ? `, ${DEPTH_NAMES[rec.depth]}` : ""}
            {rec.orders.darken ? ", abgedunkelt" : ""}
            {rec.orders.irSuppression ? ", IR-Unterdrückung" : ""}
            {rec.orders.jam ? ", Störsender" : ""}
            {rec.orders.heli ? ", Hubschrauber" : ""}
            {rec.orders.gunTarget ? ", Geschütz" : ""}
            {rec.orders.torpedoTarget ? ", Torpedo" : ""}
          </p>
        ) : (
          <p className="text-sm text-ink2">Ausrüstung: {s.ship.equipment.length ? s.ship.equipment.map((k) => RULES.equipment.items[k].name).join(", ") : "keine"}</p>
        )}
        <ul className="mt-1 grid gap-0.5 text-sm">
          {msgs.map((m, i) => (
            <li key={i} className={m.level === "gefahr" ? "text-siegel" : m.level === "vorsicht" ? "text-warn" : ""}>
              {m.text}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

export function FahrtAnsicht(props: { runId: number; onBack: () => void; backLabel: string }) {
  const [run, setRun] = useState<RunData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [view, setView] = useState<"eigen" | "gegner">("eigen");
  useEffect(() => {
    get<RunApi>(`/api/fahrten/${props.runId}`)
      .then((r) => setRun({ ...r, shipClass: r.ship }))
      .catch((e: Error) => setErr(e.message));
  }, [props.runId]);
  const states = useMemo(() => {
    if (!run || !run.currentRules) return null;
    try {
      return statesOf(run);
    } catch {
      return null;
    }
  }, [run]);
  const last = states?.[states.length - 1] ?? null;
  const d = useMemo(() => (last ? buildDebrief(last, RULES) : null), [last]);
  const pc = useGroesse() === "pc";
  useKopfHoehe();
  const back = (
    <Button kind="ghost" onClick={props.onBack} testId="ansicht-zurueck" className={pc ? "w-full" : ""}>
      ◀ {props.backLabel}
    </Button>
  );
  const head = run && (
    <Card>
      <div className="font-mono text-xs uppercase tracking-widest text-siegel">Fahrt von {run.name}</div>
      <p className="font-mono text-xs text-ink2">
        {run.daily ? `Tagesfahrt ${run.daily} · ` : `Startwert ${run.seed} · `}
        {missionName(run.mission, RULES)} · {RULES.theaters[run.theater].name} · {RULES.classes[run.shipClass].name} · {run.difficulty}
      </p>
      <p className="mt-1 font-serif text-2xl font-semibold" data-testid="ansicht-punkte">
        {run.score} Punkte · {run.rank}
      </p>
    </Card>
  );
  const sicht = (
    <Segmented<"eigen" | "gegner">
      label="Sicht"
      value={view}
      onChange={setView}
      testId="sicht-wahl"
      options={[
        { value: "eigen", label: "Eigene Sicht" },
        { value: "gegner", label: "Gegnersicht" },
      ]}
    />
  );
  const side = d && (
    <>
      <Card title={d.title}>
        <table className="w-full text-sm">
          <tbody>
            {d.score.map((r) => (
              <tr key={r.label} className="border-t border-rule">
                <td className="py-0.5">{r.label}</td>
                <td className="py-0.5 text-right font-mono">{r.points > 0 ? `+${r.points}` : r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card title="Kettenverlauf">
        <ChainChart series={d.chains} />
      </Card>
    </>
  );
  const notes = (
    <>
      {err && <Note kind="fehler">{err}</Note>}
      {run && !run.currentRules && <Note kind="fehler">Diese Fahrt wurde mit einer älteren Regelversion gespielt und lässt sich nicht mehr abspielen.</Note>}
    </>
  );
  if (pc)
    return (
      <div className="mx-auto grid max-w-[1800px] grid-cols-[minmax(0,1fr)_minmax(320px,400px)] gap-4 p-3" style={{ height: RESTHOEHE }} data-testid="fahrt-ansicht">
        <div className="flex min-h-0 min-w-0 flex-col gap-2">
          {states && d && last ? (
            <>
              {sicht}
              <div className="min-h-0 flex-1">{view === "eigen" ? <OwnReplay states={states} wide /> : <EnemyReplay state={last} debrief={d} height="100%" />}</div>
            </>
          ) : (
            <div className="grid content-start gap-3">{notes}</div>
          )}
        </div>
        <div className="flex min-h-0 min-w-0 flex-col">
          <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto overscroll-contain pr-1">
            {head}
            {states && side}
          </div>
          <Fuss column>{back}</Fuss>
        </div>
      </div>
    );
  return (
    <div className="mx-auto grid max-w-xl gap-3 p-3 md:max-w-3xl" data-testid="fahrt-ansicht">
      <div className="flex items-center gap-2">{back}</div>
      {head}
      {notes}
      {states && d && last && (
        <>
          <div className="grid min-w-0 content-start gap-2">
            {sicht}
            {view === "eigen" ? <OwnReplay states={states} wide={false} /> : <EnemyReplay state={last} debrief={d} />}
          </div>
          {side}
        </>
      )}
    </div>
  );
}
