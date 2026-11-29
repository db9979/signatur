// Laufbahn auf der Startseite: Dienstgrad, Erfahrungsbalken bis zum nächsten Dienstgrad, Abzeichen beim
// Flottillenadmiral und der Vorschlag „Nächste Fahrt“ mit Begründung.
import { useMemo } from "react";
import type { FahrtErgebnis, RideSuggestion } from "../../core.ts";
import { RULES, nextRideSuggestion } from "../../core.ts";
import { loadResults } from "../../ablage.ts";
import { careerNow, fmtXp } from "../../laufbahn.ts";
import { Button, Card } from "../ui.tsx";
import { rideLabel } from "./texte.ts";
import { Abzeichen, Erfahrungsbalken } from "./Teile.tsx";

export function LaufbahnKarte(props: {
  onStart: (s: RideSuggestion) => void;
  onOpen: () => void;
  allesFreischalten?: boolean;
  results?: FahrtErgebnis[]; // sonst aus dem Speicher
  resultsVer?: number; // neu lesen, wenn sich die Ergebnisse geändert haben
}) {
  const { results: given, resultsVer, allesFreischalten } = props;
  const { career, next } = useMemo(() => {
    const results = given ?? loadResults();
    const career = careerNow(results);
    return { career, next: nextRideSuggestion(career, results, RULES, { allesFreischalten: !!allesFreischalten }) };
  }, [given, resultsVer, allesFreischalten]); // eslint-disable-line react-hooks/exhaustive-deps
  const top = !career.rank.next;
  return (
    <Card testId="laufbahn">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wide text-ink2">Laufbahn</div>
          <div className="flex items-center gap-2">
            {top && <Abzeichen className="h-8 w-8 shrink-0" />}
            <h2 className="font-serif text-xl font-semibold" data-testid="dienstgrad">
              {career.rank.name}
            </h2>
          </div>
        </div>
        <button type="button" onClick={props.onOpen} className="-mr-1 min-h-11 shrink-0 rounded-lg px-2 text-sm font-semibold text-see" data-testid="laufbahn-ansehen">
          Laufbahn ansehen ▸
        </button>
      </div>
      <Erfahrungsbalken career={career} />
      <div className="mt-3 border-t border-rule pt-2" data-testid="naechste-fahrt">
        <div className="text-xs font-semibold uppercase tracking-wide text-ink2">Nächste Fahrt</div>
        <p className="font-semibold">{rideLabel(next)}</p>
        <p className="text-sm text-ink2">{next.grund}</p>
        <Button onClick={() => props.onStart(next)} className="mt-2 w-full" testId="naechste-fahrt-start">
          Diese Fahrt starten
        </Button>
      </div>
      {career.rides === 0 && <p className="mt-2 text-xs text-ink2">Erfahrung gibt es für jede Fahrt: Punkte der Fahrt, dazu {fmtXp(RULES.laufbahn.firstBonus)} je erstmals bestandener Mission, Schauplatz und Schiff.</p>}
    </Card>
  );
}
