// Auszeichnungen & Statistik: alle Auszeichnungen (errungen oder offen, wie oft), Bestwerte je Schiff, Schwierigkeit
// und Mission, Statistik je Schiff und Mission – aus den gespeicherten Fahrtergebnissen.
import { useMemo } from "react";
import type { Difficulty, MissionKey, ShipClass } from "../core.ts";
import { AWARDS, RULES, bestValues, missionName, statistics } from "../core.ts";
import type { StoredResult } from "../ablage.ts";
import { Card } from "../components/ui.tsx";
import { SeitenKopf } from "../components/seiten/Kopf.tsx";

const pctOf = (w: number, n: number) => (n ? `${Math.round((w / n) * 100)} %` : "–");

export function AwardsScreen(props: { results: StoredResult[]; onBack: () => void }) {
  const st = useMemo(() => statistics(props.results), [props.results]);
  const best = useMemo(() => bestValues(props.results), [props.results]);
  const rows = Object.entries(best)
    .map(([k, v]) => {
      const [cls, diff, mission] = k.split("|") as [ShipClass, Difficulty, MissionKey];
      return { k, cls, diff, mission, v };
    })
    .sort((a, b) => a.cls.localeCompare(b.cls) || a.mission.localeCompare(b.mission) || a.diff.localeCompare(b.diff));
  return (
    <div className="mx-auto grid max-w-5xl gap-3 p-3 lg:grid-cols-2 lg:items-start xl:max-w-7xl xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" data-testid="auszeichnungen">
      <SeitenKopf back={{ label: "Start", onClick: props.onBack }} title="Auszeichnungen & Statistik" className="lg:col-span-2" />
      <div className="grid min-w-0 content-start gap-3">
        <Card title="Auszeichnungen">
          <ul className="grid gap-1.5 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {AWARDS.map((a) => {
              const n = st.awards[a.key] ?? 0;
              return (
                <li key={a.key} className={`flex items-start gap-2 rounded-lg border px-2 py-1.5 ${n ? "border-moos bg-moos-bg" : "border-rule"}`} data-testid={`auszeichnung-${a.key}`} data-errungen={n ? "1" : "0"}>
                  <span aria-hidden="true" className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm ${n ? "bg-moos text-paper" : "bg-track text-ink2"}`}>
                    {n ? "★" : "☆"}
                  </span>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block font-semibold">{a.name}</span>
                    <span className="block text-xs text-ink2">{a.text}</span>
                  </span>
                  <span className="shrink-0 font-mono text-xs">{n ? `${n}×` : "offen"}</span>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
      <div className="grid min-w-0 content-start gap-3">
        <Card title="Statistik">
          {st.runs === 0 ? (
            <p className="text-sm text-ink2">Noch keine Fahrt beendet.</p>
          ) : (
            <div className="grid gap-2 text-sm" data-testid="statistik">
              <p>
                {st.runs} Fahrten · {st.wins} erfüllt ({pctOf(st.wins, st.runs)}) · {st.sunk} versenkt
              </p>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5">
                {Object.entries(st.byShip).map(([k, v]) => (
                  <span key={k} className="contents">
                    <span>{RULES.classes[k as ShipClass].name}</span>
                    <span className="text-right font-mono">
                      {v.wins}/{v.runs}
                    </span>
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 border-t border-rule pt-1">
                {Object.entries(st.byMission).map(([k, v]) => (
                  <span key={k} className="contents">
                    <span>{missionName(k as MissionKey, RULES)}</span>
                    <span className="text-right font-mono">
                      {v.wins}/{v.runs}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </Card>
        <Card title="Bestwerte">
          {rows.length === 0 ? (
            <p className="text-sm text-ink2">Bestwerte erscheinen nach der ersten Fahrt.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="bestwerte">
                <thead>
                  <tr className="text-left text-xs text-ink2">
                    <th className="py-1 font-semibold">Fahrt</th>
                    <th className="py-1 text-right font-semibold">Punkte</th>
                    <th className="py-1 text-right font-semibold">Züge</th>
                    <th className="py-1 text-right font-semibold">Kette</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.k} className="border-t border-rule align-top">
                      <td className="py-1">
                        <span className="block font-semibold leading-tight">{missionName(r.mission, RULES)}</span>
                        <span className="block text-xs text-ink2">
                          {RULES.classes[r.cls].name} · {r.diff} · {r.v.wins}/{r.v.runs} erfüllt
                        </span>
                      </td>
                      <td className="py-1 text-right font-mono">{r.v.bestScore ?? "–"}</td>
                      <td className="py-1 text-right font-mono">{r.v.fewestTurns ?? "–"}</td>
                      <td className="py-1 text-right font-mono">{r.v.lowestMaxChain ?? "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-1 text-xs text-ink2">Züge und Kette: beste erfüllte Fahrt (weniger ist besser).</p>
        </Card>
      </div>
    </div>
  );
}
