// Bestenliste: Tagesfahrt heute (nur erster Versuch), Woche (Summe der Tagesfahrten), ewige Liste je Mission/Schiff/
// Stufe/Schauplatz; alle oder nur Freunde. Jede Fahrt lässt sich als Wiederholung ansehen. Am PC Filter links, die
// Liste rechts (scrollt in sich); am Handy Filter oben, Liste darunter.
import { useEffect, useState } from "react";
import type { MissionKey, ShipClass } from "../core.ts";
import { RULES, berlinDate, dailyConfig, missionName } from "../core.ts";
import { get, type Entry } from "../konto/api.ts";
import { Note } from "../components/konto/Feld.tsx";
import { Button, Card, Segmented } from "../components/ui.tsx";
import { Fuss, RESTHOEHE, useGroesse, useKopfHoehe } from "../components/layout/Geruest.tsx";

type Art = "heute" | "woche" | "ewig";
type Kreis = "alle" | "freunde";

const OPT = (rec: Record<string, { name: string }>) => [["", "alle"], ...Object.entries(rec).map(([k, v]) => [k, v.name])] as [string, string][];

function Select(props: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void; testId?: string }) {
  return (
    <label className="grid min-w-0 gap-1 text-xs">
      <span className="font-semibold uppercase tracking-wide text-ink2">{props.label}</span>
      <select value={props.value} onChange={(e) => props.onChange(e.target.value)} data-testid={props.testId} className="min-h-11 min-w-0 rounded-lg border border-rule bg-card px-2 text-sm">
        {props.options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

export function BestenlisteScreen(props: { loggedIn: boolean; offline: boolean; onView: (runId: number) => void; onLogin: () => void; onBack: () => void }) {
  const [art, setArt] = useState<Art>("heute");
  const [kreis, setKreis] = useState<Kreis>("alle");
  const [f, setF] = useState({ mission: "", schiff: "", stufe: "", schauplatz: "" });
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const today = dailyConfig(berlinDate(), RULES);
  const pc = useGroesse() === "pc";
  useKopfHoehe();
  useEffect(() => {
    if (!props.loggedIn) return;
    const q = new URLSearchParams({ art });
    if (kreis === "freunde") q.set("kreis", "freunde");
    if (art === "ewig") for (const [k, v] of Object.entries(f)) if (v) q.set(k, v);
    setEntries(null);
    setErr(null);
    get<{ entries: Entry[] }>(`/api/bestenliste?${q}`)
      .then((r) => setEntries(r.entries))
      .catch((e: Error) => setErr(e.message));
  }, [art, kreis, f, props.loggedIn]);

  if (!props.loggedIn)
    return (
      <div className="mx-auto grid max-w-lg gap-3 p-3" data-testid="bestenliste">
        <h1 className="px-1 pt-2 font-serif text-2xl font-semibold">Bestenliste</h1>
        <Card>
          <p className="text-sm">{props.offline ? "Der Server ist gerade nicht erreichbar." : "Die Bestenliste gibt es mit Konto. Eingereicht werden Startwert und Befehle; der Server spielt jede Fahrt nach und wertet selbst."}</p>
          {!props.offline && (
            <Button className="mt-2 w-full" onClick={props.onLogin} testId="bestenliste-anmelden">
              Anmelden oder registrieren
            </Button>
          )}
        </Card>
        <Button kind="ghost" onClick={props.onBack}>
          Zurück
        </Button>
      </div>
    );

  const filters = (
    <Card>
      <div className={`grid gap-3 ${pc ? "" : "sm:grid-cols-[2fr_1fr] sm:gap-2"}`}>
        <Segmented<Art>
          label="Liste"
          value={art}
          onChange={setArt}
          testId="liste-wahl"
          options={[
            { value: "heute", label: "Heute", hint: "Tagesfahrt" },
            { value: "woche", label: "Woche", hint: "Tagesfahrten" },
            { value: "ewig", label: "Ewig", hint: "Bestwerte" },
          ]}
        />
        <Segmented<Kreis>
          label="Kreis"
          value={kreis}
          onChange={setKreis}
          testId="kreis-wahl"
          options={[
            { value: "alle", label: "Alle" },
            { value: "freunde", label: "Freunde" },
          ]}
        />
      </div>
      {art === "heute" && (
        <p className="mt-2 text-xs text-ink2">
          {RULES.classes[today.shipClass].name} · {RULES.theaters[today.theater].name} · {missionName(today.mission, RULES)} · {today.difficulty}. Es zählt nur der erste eingereichte Versuch.
        </p>
      )}
      {art === "woche" && <p className="mt-2 text-xs text-ink2">Summe der ersten Versuche aller Tagesfahrten dieser Woche (Montag bis Sonntag).</p>}
      {art === "ewig" && (
        <div className={`mt-3 grid gap-2 ${pc ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-4"}`}>
          <Select label="Mission" value={f.mission} options={OPT(RULES.missions)} onChange={(mission) => setF({ ...f, mission })} testId="filter-mission" />
          <Select label="Schiff" value={f.schiff} options={OPT(RULES.classes)} onChange={(schiff) => setF({ ...f, schiff })} testId="filter-schiff" />
          <Select label="Stufe" value={f.stufe} options={[["", "alle"], ["leicht", "leicht"], ["normal", "normal"], ["schwer", "schwer"]]} onChange={(stufe) => setF({ ...f, stufe })} />
          <Select label="Schauplatz" value={f.schauplatz} options={OPT(RULES.theaters)} onChange={(schauplatz) => setF({ ...f, schauplatz })} />
        </div>
      )}
    </Card>
  );
  const list = (
    <>
      {err && <Note kind="fehler">{err}</Note>}
      {!entries && !err && <p className="px-1 text-sm text-ink2">Lade …</p>}
      {entries && entries.length === 0 && <p className="px-1 text-sm text-ink2">Noch keine Einträge.</p>}
      {entries && entries.length > 0 && (
        <ol className="grid gap-1.5" data-testid="bestenliste-eintraege">
          {entries.map((e) => (
            <li key={`${e.place}-${e.name}`} className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${e.me ? "border-accent bg-inset" : "border-rule bg-card"}`} data-testid="eintrag">
              <span className={`w-8 shrink-0 text-center font-serif text-xl font-bold ${e.place === 1 ? "text-brass" : ""}`}>{e.place}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{e.name}</span>
                <span className="block text-xs text-ink2">
                  {e.days !== undefined
                    ? `${e.days} Tagesfahrt${e.days === 1 ? "" : "en"}, ${e.wins} erfüllt`
                    : `${e.success ? "erfüllt" : "gescheitert"} · ${e.turns} Züge · Kette max. ${e.maxChain}${art === "ewig" && e.mission ? ` · ${missionName(e.mission as MissionKey, RULES)} · ${RULES.classes[e.ship as ShipClass]?.name ?? e.ship}` : ""}`}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-mono font-semibold">{e.score}</span>
                {e.rank && <span className="block text-[11px] text-ink2">{e.rank}</span>}
              </span>
              {e.runId !== undefined && (
                <button type="button" className="min-h-11 shrink-0 rounded-lg border border-rule2 px-2 text-sm" onClick={() => props.onView(e.runId as number)} data-testid="ansehen">
                  Ansehen
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </>
  );
  if (pc)
    return (
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(300px,360px)_minmax(0,1fr)] gap-4 p-3" style={{ height: RESTHOEHE }} data-testid="bestenliste">
        <aside className="flex min-h-0 flex-col gap-3">
          <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto overscroll-contain pr-1">
            <h1 className="px-1 pt-1 font-serif text-2xl font-semibold">Bestenliste</h1>
            {filters}
          </div>
          <Fuss column>
            <Button kind="ghost" className="w-full" onClick={props.onBack}>
              Zurück
            </Button>
          </Fuss>
        </aside>
        <section className="grid min-h-0 content-start gap-1.5 overflow-y-auto overscroll-contain pr-1" aria-label="Einträge">
          {list}
        </section>
      </div>
    );
  return (
    <div className="mx-auto grid max-w-3xl gap-3 p-3" data-testid="bestenliste">
      <h1 className="px-1 pt-1 font-serif text-2xl font-semibold">Bestenliste</h1>
      {filters}
      {list}
      <Button kind="ghost" onClick={props.onBack}>
        Zurück
      </Button>
    </div>
  );
}
