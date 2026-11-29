// Bestenliste: Tagesfahrt heute (nur erster Versuch), Woche (Summe der Tagesfahrten), ewige Liste je Mission/Schiff/
// Stufe/Schauplatz; alle oder nur Freunde. Jede Fahrt lässt sich als Wiederholung ansehen. Am PC Filter links, die
// Liste rechts (scrollt in sich); am Handy Filter oben, Liste darunter. Liste, Kreis und Filter bleiben für die
// Sitzung gemerkt (auch nach „Fahrt ansehen“ und zurück); der eigene Eintrag trägt die Plakette „Du“, eine gerade
// eingereichte Fahrt ist zusätzlich hervorgehoben. Rückweg „◀ Start“ oben links.
import { useEffect, useRef, useState } from "react";
import type { MissionKey, ShipClass } from "../core.ts";
import { RULES, berlinDate, dailyConfig, missionName } from "../core.ts";
import { get, type Entry } from "../konto/api.ts";
import { Note } from "../components/konto/Feld.tsx";
import { Button, Card, Segmented } from "../components/ui.tsx";
import { RESTHOEHE, useGroesse, useKopfHoehe } from "../components/layout/Geruest.tsx";
import { SeitenKopf } from "../components/seiten/Kopf.tsx";
import type { BestenlisteArt as Art, BestenlisteKreis as Kreis, BestenlisteStart } from "../components/seiten/bestenlisteAnsicht.ts";
import { KEIN_FILTER, ansichtAus, getBestenlisteMarke, setBestenlisteAnsicht } from "../components/seiten/bestenlisteAnsicht.ts";

export { ansichtFuerFahrt, getBestenlisteAnsicht, setBestenlisteAnsicht, zeigeInBestenliste } from "../components/seiten/bestenlisteAnsicht.ts";
export type { BestenlisteAnsicht, BestenlisteStart } from "../components/seiten/bestenlisteAnsicht.ts";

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

/** Erklärung, wenn die Liste leer ist – je nach Auswahl mit Hinweis, was sich ändern lässt. */
function Leer(props: { art: Art; kreis: Kreis; filtered: boolean; onReset: () => void; onAll: () => void }) {
  const was = props.art === "heute" ? "die heutige Tagesfahrt" : props.art === "woche" ? "diese Woche" : "diese Auswahl";
  return (
    <div className="grid gap-2 rounded-xl border border-dashed border-rule2 px-3 py-3 text-sm" data-testid="bestenliste-leer">
      <p>
        Noch keine Einträge für {was}
        {props.kreis === "freunde" ? " in deinem Freundeskreis" : ""}.
      </p>
      <p className="text-xs text-ink2">
        {props.art === "ewig"
          ? "Es zählen nur Fahrten mit der aktuellen Regelversion, je Kapitän die beste. "
          : "Es zählt der erste eingereichte Versuch jeder Tagesfahrt. "}
        Eine Fahrt erscheint, sobald sie nach der Nachbesprechung eingereicht und vom Server nachgespielt ist.
        {props.kreis === "freunde" ? " Freunde fügst du im Konto hinzu." : ""}
      </p>
      {(props.filtered || props.kreis === "freunde") && (
        <div className="flex flex-wrap gap-2">
          {props.filtered && (
            <Button kind="ghost" onClick={props.onReset} testId="filter-zuruecksetzen">
              Filter zurücksetzen
            </Button>
          )}
          {props.kreis === "freunde" && (
            <Button kind="ghost" onClick={props.onAll}>
              Alle Kapitäne zeigen
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export function BestenlisteScreen(props: {
  loggedIn: boolean;
  offline: boolean;
  onView: (runId: number) => void;
  onLogin: () => void;
  onBack: () => void;
  /** Startliste und Filter (sonst die zuletzt gezeigte Ansicht dieser Sitzung). */
  initial?: BestenlisteStart;
  /** Diese Fahrt hervorheben (sonst die zuletzt eingereichte, siehe zeigeInBestenliste). */
  highlightRunId?: number | null;
}) {
  const [start] = useState(() => ansichtAus(props.initial));
  const [art, setArt] = useState<Art>(start.tab);
  const [kreis, setKreis] = useState<Kreis>(start.kreis);
  const [f, setF] = useState(start.filter);
  const mark = props.highlightRunId ?? getBestenlisteMarke();
  const markRef = useRef<HTMLLIElement | null>(null);
  useEffect(() => setBestenlisteAnsicht({ tab: art, kreis, filter: f }), [art, kreis, f]);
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
  useEffect(() => {
    markRef.current?.scrollIntoView({ block: "nearest" });
  }, [entries]);
  const filtered = art === "ewig" && Object.values(f).some(Boolean);

  if (!props.loggedIn)
    return (
      <div className="mx-auto grid max-w-lg gap-3 p-3" data-testid="bestenliste">
        <SeitenKopf back={{ label: "Start", onClick: props.onBack }} title="Bestenliste" />
        <Card>
          <p className="text-sm">{props.offline ? "Der Server ist gerade nicht erreichbar." : "Die Bestenliste gibt es mit Konto. Eingereicht werden Startwert und Befehle; der Server spielt jede Fahrt nach und wertet selbst."}</p>
          {!props.offline && (
            <Button className="mt-2 w-full" onClick={props.onLogin} testId="bestenliste-anmelden">
              Anmelden oder registrieren
            </Button>
          )}
        </Card>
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
          <Select label="Stufe" value={f.stufe} options={[["", "alle"], ["leicht", "leicht"], ["normal", "normal"], ["schwer", "schwer"]]} onChange={(stufe) => setF({ ...f, stufe })} testId="filter-stufe" />
          <Select label="Schauplatz" value={f.schauplatz} options={OPT(RULES.theaters)} onChange={(schauplatz) => setF({ ...f, schauplatz })} testId="filter-schauplatz" />
          <Select label="Spielart" value={f.spielart ?? ""} options={[["", "alle"], ["normal", "normale Fahrt"], ["schnell", "Schnell"]]} onChange={(spielart) => setF({ ...f, spielart })} testId="filter-spielart" />
        </div>
      )}
    </Card>
  );
  const list = (
    <>
      {err && <Note kind="fehler">{err}</Note>}
      {!entries && !err && <p className="px-1 text-sm text-ink2">Lade …</p>}
      {entries && entries.length === 0 && <Leer art={art} kreis={kreis} filtered={filtered} onReset={() => setF(KEIN_FILTER)} onAll={() => setKreis("alle")} />}
      {entries && entries.length > 0 && (
        <ol className="grid gap-1.5" data-testid="bestenliste-eintraege">
          {entries.map((e) => {
            const neu = mark !== null && e.runId === mark;
            return (
              <li
                key={`${e.place}-${e.name}`}
                ref={neu ? markRef : undefined}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${neu ? "border-accent bg-inset ring-2 ring-accent" : e.me ? "border-accent bg-inset" : "border-rule bg-card"}`}
                data-testid="eintrag"
                data-eigen={e.me ? "1" : undefined}
                data-neu={neu ? "1" : undefined}
                aria-current={neu ? "true" : undefined}
              >
                <span className={`w-8 shrink-0 text-center font-serif text-xl font-bold ${e.place === 1 ? "text-brass" : ""}`}>{e.place}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 flex-wrap items-center gap-x-1.5">
                    <span className="min-w-0 break-words font-semibold">{e.name}</span>
                    {e.me && (
                      <span className="shrink-0 rounded border border-accent px-1.5 text-xs font-semibold text-accent" data-testid="eintrag-du">
                        Du
                      </span>
                    )}
                    {neu && <span className="shrink-0 text-xs font-semibold text-moos">eben eingereicht</span>}
                  </span>
                  <span className="block text-xs text-ink2">
                    {e.days !== undefined
                      ? `${e.days} Tagesfahrt${e.days === 1 ? "" : "en"}, ${e.wins} erfüllt`
                      : `${e.success ? "erfüllt" : "gescheitert"} · ${e.turns} Züge · Kette max. ${e.maxChain}${art === "ewig" && e.mission ? ` · ${missionName(e.mission as MissionKey, RULES)} · ${RULES.classes[e.ship as ShipClass]?.name ?? e.ship}` : ""}`}
                    {art === "ewig" && e.seedFrei && (
                      <span className="text-ink2" data-testid="startwert-frei" title="Freie Fahrt: Startwert vom Spieler gewählt, nicht vom Spiel vorgegeben (anders als bei der Tagesfahrt).">
                        {" "}
                        · Startwert frei gewählt
                      </span>
                    )}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-mono font-semibold">{e.score}</span>
                  {e.rank && <span className="block text-xs text-ink2">{e.rank}</span>}
                </span>
                {e.runId !== undefined && (
                  <button type="button" className="min-h-11 shrink-0 rounded-lg border border-rule2 px-2 text-sm" onClick={() => props.onView(e.runId as number)} data-testid="ansehen">
                    Ansehen
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
  if (pc)
    return (
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(300px,360px)_minmax(0,1fr)] gap-4 p-3" style={{ height: RESTHOEHE }} data-testid="bestenliste">
        <aside className="flex min-h-0 flex-col gap-3">
          <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto overscroll-contain pr-1">
            <SeitenKopf back={{ label: "Start", onClick: props.onBack }} title="Bestenliste" />
            {filters}
          </div>
        </aside>
        <section className="grid min-h-0 content-start gap-1.5 overflow-y-auto overscroll-contain pr-1" aria-label="Einträge">
          {list}
        </section>
      </div>
    );
  return (
    <div className="mx-auto grid max-w-3xl gap-3 p-3" data-testid="bestenliste">
      <SeitenKopf back={{ label: "Start", onClick: props.onBack }} title="Bestenliste" />
      {filters}
      {list}
    </div>
  );
}
