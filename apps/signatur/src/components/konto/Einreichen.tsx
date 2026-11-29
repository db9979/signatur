// Nachbesprechung: Ergebnis für die Bestenliste einreichen (nur mit Konto). Der Server spielt die Fahrt nach.
import { useState } from "react";
import type { GameState } from "../../core.ts";
import { AWARDS } from "../../core.ts";
import { post } from "../../konto/api.ts";
import { submissionOf } from "../../konto/einreichen.ts";
import { Button, Card } from "../ui.tsx";

interface Result {
  runId: number;
  counts: boolean;
  duplicate?: boolean;
  place?: number | null;
  result?: { score: number; rank: string };
  newAwards?: string[];
}

export function SubmitCard(props: { game: GameState; loggedIn: boolean; onLogin: () => void; onBoard: () => void }) {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const daily = !!props.game.daily;
  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      setRes(await post<Result>("/api/fahrten", submissionOf(props.game)));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="Bestenliste">
      {!props.loggedIn ? (
        <div className="grid gap-2" data-testid="einreichen-anmelden">
          <p className="text-sm text-ink2">Mit Konto kannst du diese Fahrt einreichen. Der Server spielt sie aus Startwert und Befehlen nach und wertet selbst.</p>
          <Button kind="ghost" onClick={props.onLogin} testId="einreichen-zum-konto">
            Anmelden
          </Button>
        </div>
      ) : res ? (
        <div className="grid gap-2" data-testid="eingereicht">
          <p className="font-semibold text-moos">
            {res.duplicate ? "Schon eingereicht." : "Eingereicht und vom Server bestätigt"}
            {res.result ? ` – ${res.result.score} Punkte (${res.result.rank})` : ""}
          </p>
          {daily && <p className="text-sm">{res.counts ? (res.place ? `Tagesliste: Platz ${res.place}.` : "Zählt für die Tagesliste.") : "Für die Tagesliste zählt nur dein erster Versuch; diese Fahrt zählt für die Bestwerte."}</p>}
          {!!res.newAwards?.length && <p className="text-sm">Neu im Konto: {res.newAwards.map((k) => AWARDS.find((a) => a.key === k)?.name ?? k).join(", ")}</p>}
          <Button kind="ghost" onClick={props.onBoard} testId="zur-bestenliste">
            Zur Bestenliste
          </Button>
        </div>
      ) : (
        <div className="grid gap-2">
          <p className="text-sm text-ink2">{daily ? "Für die Tagesliste zählt nur der erste eingereichte Versuch des Tages." : "Gleicher Startwert = gleiche Fahrt: andere können sie vergleichen und ansehen."}</p>
          <Button onClick={send} disabled={busy} testId="einreichen">
            {busy ? "Server spielt nach …" : "Ergebnis einreichen"}
          </Button>
          {err && (
            <p role="alert" className="text-sm text-siegel" data-testid="einreichen-fehler">
              {err}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
