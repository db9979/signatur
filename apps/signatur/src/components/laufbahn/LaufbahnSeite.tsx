// Eigener Bildschirm „Laufbahn“: Dienstgrad-Leiter mit Schwellen und Freischaltungen (erreichte markiert),
// Erfahrungs-Log der letzten Fahrten und der Schalter „Alles freischalten“.
import { useMemo } from "react";
import type { FahrtErgebnis } from "../../core.ts";
import { RULES, missionName, resultMode } from "../../core.ts";
import { loadResults } from "../../ablage.ts";
import { careerNow, fmtXp } from "../../laufbahn.ts";
import { Card, Chip } from "../ui.tsx";
import { SeitenKopf } from "../seiten/Kopf.tsx";
import { newAt } from "./texte.ts";
import { Abzeichen, Erfahrungsbalken } from "./Teile.tsx";

const MODE_LABEL = { normal: "", schnell: "Schnellfahrt · ", feldzug: "Feldzug · ", tagesfahrt: "Tagesfahrt · " } as const;

function rideName(r: FahrtErgebnis | undefined): string {
  if (!r) return "Fahrt";
  if (r.intro) return "Einführung";
  return `${MODE_LABEL[resultMode(r)]}${missionName(r.mission, RULES)} · ${RULES.theaters[r.theater].name} · ${RULES.classes[r.shipClass].name}`;
}

export function LaufbahnSeite(props: {
  onBack: () => void;
  allesFreischalten: boolean;
  onAllesFreischalten: (b: boolean) => void;
  results?: FahrtErgebnis[];
  resultsVer?: number;
}) {
  const { results: given, resultsVer } = props;
  const { career, results } = useMemo(() => {
    const results = given ?? loadResults();
    return { career: careerNow(results), results };
  }, [given, resultsVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const ranks = RULES.laufbahn.ranks;
  const log = career.log.slice(-10).reverse();
  return (
    <div className="mx-auto grid max-w-xl gap-3 p-3 md:max-w-3xl" data-testid="laufbahn-seite">
      <SeitenKopf title="Laufbahn" back={{ label: "Start", onClick: props.onBack }} />
      <Card>
        <div className="flex items-center gap-2">
          {!career.rank.next && <Abzeichen className="h-10 w-10 shrink-0" />}
          <div className="min-w-0">
            <div className="font-serif text-2xl font-semibold" data-testid="dienstgrad">
              {career.rank.name}
            </div>
            <div className="text-sm text-ink2">
              {career.rides} {career.rides === 1 ? "Fahrt" : "Fahrten"} · {fmtXp(career.xp)} Erfahrung
            </div>
          </div>
        </div>
        <Erfahrungsbalken career={career} />
        <p className="mt-2 text-xs text-ink2">
          Erfahrung = Punkte der Fahrt, +{fmtXp(RULES.laufbahn.firstBonus)} je erstmals bestandener Mission, Schauplatz und Schiff, +{fmtXp(RULES.laufbahn.dailyBonus)} je Tagesfahrt. Schnellfahrt: halbe Punkte, keine Erstbestanden-Zuschläge.
        </p>
      </Card>
      <div className="grid gap-3 md:grid-cols-2 md:items-start">
        <Card title="Dienstgrade">
          <ol className="grid gap-1.5" data-testid="dienstgrad-leiter">
            {ranks.map((r, i) => {
              const reached = i <= career.rank.index;
              const now = i === career.rank.index;
              const items = newAt(i, RULES);
              return (
                <li
                  key={r.key}
                  className={`rounded-lg border px-2 py-1.5 ${now ? "border-2 border-moos bg-moos-bg" : reached ? "border-moos" : "border-rule text-ink2"}`}
                  data-testid="dienstgrad-stufe"
                  data-erreicht={reached ? "1" : undefined}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold">
                      {reached && (
                        <span aria-hidden="true" className="text-moos">
                          ✓{" "}
                        </span>
                      )}
                      {r.name}
                      {now ? <span className="ml-1 text-xs font-normal text-ink2">(jetzt)</span> : !reached && <span className="sr-only"> (noch nicht erreicht)</span>}
                    </span>
                    <span className="shrink-0 font-mono text-xs text-ink2">{fmtXp(r.xp)}</span>
                  </div>
                  {items.length > 0 && <p className="text-xs text-ink2">{items.join(", ")}</p>}
                </li>
              );
            })}
          </ol>
        </Card>
        <div className="grid gap-3">
          <Card title="Erfahrung je Fahrt">
            {log.length === 0 ? (
              <p className="text-sm text-ink2">Noch keine Fahrt. Die Einführung zählt als erste Fahrt.</p>
            ) : (
              <ul className="grid gap-1" data-testid="erfahrung-log">
                {log.map((e) => (
                  <li key={e.index} className="border-t border-rule pt-1 text-sm first:border-t-0 first:pt-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0">{rideName(results[e.index])}</span>
                      <span className={`shrink-0 font-mono ${e.locked ? "text-ink2" : "font-semibold"}`}>{e.locked ? "gesperrt" : `+${fmtXp(e.xp)}`}</span>
                    </div>
                    {e.locked ? (
                      <p className="text-xs text-ink2">Mit „Alles freischalten“ gespielt – keine Erfahrung.</p>
                    ) : (
                      e.parts.length > 1 && <p className="text-xs text-ink2">{e.parts.map((p) => `${p.label} +${fmtXp(p.xp)}`).join(" · ")}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Freischaltungen">
            <Chip
              on={props.allesFreischalten}
              label="Alles freischalten"
              hint="Für Erfahrene: alle Schiffe, Schauplätze, Missionen und Stufen sofort. Gesperrte Inhalte bringen dann keine Erfahrung."
              onClick={() => props.onAllesFreischalten(!props.allesFreischalten)}
              testId="alles-freischalten"
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
