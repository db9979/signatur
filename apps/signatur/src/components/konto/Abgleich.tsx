// Spielstand-Abgleich in der App: läuft unsichtbar, solange man angemeldet ist, und zeigt nur die Rückfrage
// „Stand von Gerät X übernehmen?“, wenn eine laufende Fahrt oder ein Feldzug auf zwei Geräten verschieden weiterging.
// Dazu die kleine Karte „Spielstand“ für den Konto-Bildschirm.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Question, SyncReport } from "../../konto/abgleich.ts";
import { ANSTOSS, FERTIG, device, lastSync, noteLocal, requestSync, runSync } from "../../konto/abgleichDienst.ts";
import { fmtDateTime } from "../../konto/api.ts";
import { Button, Card, Sheet } from "../ui.tsx";
import { Datenschutz } from "../Spieldaten.tsx";

const PERIOD = 120000;

export function Abgleich(props: { user: number | null; onApplied: (keys: string[]) => void }) {
  const { user } = props;
  const [q, setQ] = useState<{ q: Question; done: (v: boolean) => void } | null>(null);
  const applied = useRef(props.onApplied);
  applied.current = props.onApplied;

  const ask = useCallback((question: Question) => new Promise<boolean>((done) => setQ({ q: question, done })), []);

  useEffect(() => {
    if (user === null) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const run = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      void runSync(user, ask).then((r: SyncReport | null) => {
        if (r?.applied.length) applied.current(r.applied);
        window.dispatchEvent(new CustomEvent(FERTIG, { detail: r }));
      });
    };
    const soon = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(run, 1200);
    };
    const visible = () => run(); // sichtbar: Neues holen; verborgen: eigenen Stand noch schnell schicken
    run();
    const note = setInterval(() => noteLocal(user), 5000);
    const period = setInterval(() => document.visibilityState === "visible" && run(), PERIOD);
    window.addEventListener("online", run);
    window.addEventListener(ANSTOSS, soon);
    document.addEventListener("visibilitychange", visible);
    return () => {
      if (timer) clearTimeout(timer);
      clearInterval(note);
      clearInterval(period);
      window.removeEventListener("online", run);
      window.removeEventListener(ANSTOSS, soon);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [user, ask]);

  const answer = (v: boolean) => {
    q?.done(v);
    setQ(null);
  };
  if (!q) return null;
  const { q: x } = q;
  return (
    <Sheet open title="Spielstand abgleichen" onClose={() => answer(x.remoteNewer)}>
      <div className="grid gap-3" data-testid="abgleich-frage">
        <p className="text-sm">
          {x.remoteEmpty ? (
            <>
              Auf <b>{x.deviceName}</b> wurde {x.label === "Feldzug" ? "der Feldzug" : "die Fahrt"} inzwischen beendet oder verworfen ({fmtDateTime(x.remoteAt)}). Hier ging es weiter ({fmtDateTime(x.localAt)}).
            </>
          ) : (
            <>
              {x.label === "Feldzug" ? "Der Feldzug" : "Die laufende Fahrt"} ging auf <b>{x.deviceName}</b> ({fmtDateTime(x.remoteAt)}) und hier ({fmtDateTime(x.localAt)}) verschieden weiter.
            </>
          )}
        </p>
        <p className="font-serif text-lg font-semibold">Stand von {x.deviceName} übernehmen?</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button kind={x.remoteNewer ? "primary" : "ghost"} onClick={() => answer(true)} testId="abgleich-uebernehmen">
            Übernehmen{x.remoteNewer ? " (neuer)" : ""}
          </Button>
          <Button kind={x.remoteNewer ? "ghost" : "primary"} onClick={() => answer(false)} testId="abgleich-behalten">
            Diesen Stand behalten{x.remoteNewer ? "" : " (neuer)"}
          </Button>
        </div>
        <p className="text-xs text-ink2">Der nicht gewählte Stand wird auf allen Geräten ersetzt.</p>
      </div>
    </Sheet>
  );
}

/** Karte „Spielstand“ im Konto: letzter Abgleich, jetzt abgleichen, kurzer Datenschutzhinweis. */
export function AbgleichKarte(props: { user: number }) {
  const [last, setLast] = useState<number | null>(() => lastSync(props.user));
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const on = (e: Event) => {
      const r = (e as CustomEvent<SyncReport | null>).detail;
      setBusy(false);
      setLast(lastSync(props.user));
      setErr(r === null ? "Gerade keine Verbindung – es wird später abgeglichen." : r.errors.length ? r.errors.join(" · ") : null);
    };
    window.addEventListener(FERTIG, on);
    return () => window.removeEventListener(FERTIG, on);
  }, [props.user]);
  return (
    <Card title="Spielstand">
      <p className="text-sm">
        Laufende Fahrt, Feldzug, Ergebnisse, Auszeichnungen und Einstellungen werden mit dem Konto abgeglichen – so geht es auf jedem Gerät weiter. Offline wird lokal gespeichert und später abgeglichen.
      </p>
      <p className="mt-1 text-xs text-ink2" data-testid="abgleich-stand">
        Dieses Gerät: {device().name} · zuletzt abgeglichen: {fmtDateTime(last)}
      </p>
      {err && <p className="mt-1 text-xs text-siegel">{err}</p>}
      <Button
        kind="ghost"
        className="mt-2 w-full"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          requestSync();
        }}
        testId="abgleich-jetzt"
      >
        {busy ? "Gleiche ab …" : "Jetzt abgleichen"}
      </Button>
      <details className="mt-2 rounded-lg border border-rule p-2">
        <summary className="cursor-pointer text-sm font-semibold">Datenschutz</summary>
        <div className="mt-1">
          <Datenschutz />
        </div>
      </details>
    </Card>
  );
}
