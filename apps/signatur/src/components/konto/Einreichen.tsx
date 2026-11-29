// Nachbesprechung: Ergebnis für die Bestenliste einreichen (nur mit Konto). Der Server spielt die Fahrt nach.
// `bar`: knapp ohne Karte für die feste Aktionsleiste der Nachbesprechung am PC. „Zur Bestenliste“ öffnet die passende
// Liste (Tagesfahrt → Heute, sonst Ewig mit Mission/Schiff/Stufe/Schauplatz der Fahrt) und hebt die Fahrt hervor.
import { useState } from "react";
import type { GameState } from "../../core.ts";
import { AWARDS } from "../../core.ts";
import { post } from "../../konto/api.ts";
import { submissionOf } from "../../konto/einreichen.ts";
import { tageslisteGrund } from "../../konto/tagesToken.ts";
import { Button, Card } from "../ui.tsx";
import { ansichtFuerFahrt, zeigeInBestenliste } from "../seiten/bestenlisteAnsicht.ts";

interface Result {
  runId: number;
  counts: boolean;
  duplicate?: boolean;
  place?: number | null;
  result?: { score: number; rank: string };
  newAwards?: string[];
  tagesliste?: string; // warum eine Tagesfahrt nicht für die Tagesliste zählt
}

export function SubmitCard(props: { game: GameState; loggedIn: boolean; onLogin: () => void; onBoard: () => void; bar?: boolean }) {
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
  const bar = props.bar;
  const body = !props.loggedIn ? (
    <div className="grid gap-2" data-testid="einreichen-anmelden">
      <p className="text-sm text-ink2">
        {bar ? "Mit Konto kannst du diese Fahrt für die Bestenliste einreichen." : "Mit Konto kannst du diese Fahrt einreichen. Der Server spielt sie aus Startwert und Befehlen nach und wertet selbst."}
      </p>
      <Button kind="ghost" onClick={props.onLogin} testId="einreichen-zum-konto">
        {bar ? "Anmelden und einreichen" : "Anmelden"}
      </Button>
    </div>
  ) : res ? (
    <div className="grid gap-2" data-testid="eingereicht">
      <p className="font-semibold text-moos">
        {res.duplicate ? "Schon eingereicht." : "Eingereicht und vom Server bestätigt"}
        {res.result ? ` – ${res.result.score} Punkte (${res.result.rank})` : ""}
      </p>
      {daily && <p className="text-sm">{res.counts ? (res.place ? `Tagesliste: Platz ${res.place}.` : "Zählt für die Tagesliste.") : tageslisteGrund(res.tagesliste)}</p>}
      {!!res.newAwards?.length && <p className="text-sm">Neu im Konto: {res.newAwards.map((k) => AWARDS.find((a) => a.key === k)?.name ?? k).join(", ")}</p>}
      <Button
        kind="ghost"
        onClick={() => {
          const g = props.game;
          zeigeInBestenliste(ansichtFuerFahrt({ daily, counts: res.counts, mission: g.mission ?? "durchbruch", schiff: g.ship.cls, stufe: g.difficulty, schauplatz: g.theater ?? "sund", spielart: g.mode === "schnell" ? "schnell" : "normal" }), res.runId);
          props.onBoard();
        }}
        testId="zur-bestenliste"
      >
        Zur Bestenliste
      </Button>
    </div>
  ) : (
    <div className="grid gap-2">
      {!bar && <p className="text-sm text-ink2">{daily ? "Für die Tagesliste zählt nur der erste Versuch des Tages, angemeldet begonnen." : "Gleicher Startwert = gleiche Fahrt: andere können sie vergleichen und ansehen."}</p>}
      <Button onClick={send} disabled={busy} testId="einreichen" kind={bar && !daily ? "ghost" : "primary"}>
        {busy ? "Server spielt nach …" : "Ergebnis einreichen"}
      </Button>
      {err && (
        <p role="alert" className="text-sm text-siegel" data-testid="einreichen-fehler">
          {err}
        </p>
      )}
    </div>
  );
  return bar ? <div data-testid="einreichen-leiste">{body}</div> : <Card title="Bestenliste">{body}</Card>;
}
