// Start: laufende Fahrt fortsetzen, Laufbahn mit „Nächste Fahrt“, Tagesfahrt, Feldzug und die freie Fahrt (normal oder
// Schnellfahrt; zugeklappt mit Zusammenfassung, aufgeklappt in nummerierten Gruppen Schiff, Schauplatz, Mission,
// Stufe). Gesperrte Inhalte (Laufbahn) zeigen, ab welchem Dienstgrad sie offen sind. Handy zuerst: alles untereinander,
// am PC links die Fahrten, rechts die freie Fahrt.
import { useMemo } from "react";
import type { CampaignState, DailyConfig, GameState, RideSuggestion } from "../core.ts";
import type { DailyRecord } from "../ablage.ts";
import { CampaignCard, DailyCard } from "../components/start/Bereiche.tsx";
import { FreeVoyage, choiceLocked, choiceSummary, choiceToStart, useFreeChoice, useFreeOpen, type StartChoice } from "../components/start/FreieFahrt.tsx";
import { LaufbahnKarte } from "../components/laufbahn/LaufbahnKarte.tsx";
import { lockHint } from "../components/laufbahn/sperre.ts";
import { careerNow } from "../laufbahn.ts";
import { Button, Card, Dot, choiceLook } from "../components/ui.tsx";

export function StartScreen(props: {
  saved: GameState | null;
  notice: string | null;
  introSeen: boolean;
  daily: DailyConfig;
  dailyRecord: DailyRecord | null;
  campaign: CampaignState | null;
  laufbahn: { alles: boolean; resultsVer: number; onStart: (s: RideSuggestion) => void; onOpen: () => void };
  onIntro: () => void;
  onSkipIntro: () => void;
  onResume: () => void;
  onStart: (c: StartChoice) => void;
  onDaily: () => void;
  onCampaignNew: (cls: "korvette" | "fregatte" | "uboot") => void;
  onCampaignResume: () => void;
  onCampaignDrop: () => void;
  onAwards: () => void;
  account: string | null; // Kapitänsname, wenn angemeldet
  onKonto: () => void;
  onBoard: () => void;
}) {
  const saved = props.saved;
  const dailyRunning = saved && saved.daily === props.daily.date && saved.status === "laufend" ? saved : null;
  const lb = props.laufbahn;
  const career = useMemo(() => careerNow(), [lb.resultsVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const [choice, setChoice] = useFreeChoice();
  const [open, setOpen] = useFreeOpen();
  const locked = choiceLocked(choice, career, lb.alles);
  const quickLock = lockHint(career, { mode: "schnell" }, { allesFreischalten: lb.alles });
  const campaignLock = lockHint(career, { mode: "feldzug" }, { allesFreischalten: lb.alles });
  const go = () => props.onStart(choiceToStart(choice));
  return (
    <div className="mx-auto grid max-w-5xl gap-3 p-3 lg:grid-cols-2 lg:items-start xl:max-w-7xl xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <header className="pt-4 text-center lg:col-span-2 xl:pt-1">
        <h1 className="font-serif text-4xl font-bold tracking-tight">Signatur</h1>
        <p className="mt-1 text-ink2">Ein Schiff, ein Auftrag. Gewonnen wird, wer nicht gefunden wird.</p>
      </header>
      {props.notice && (
        <p role="status" className="rounded-lg border-l-4 border-brass bg-inset px-3 py-2 text-sm lg:col-span-2" data-testid="hinweis-verworfen">
          {props.notice}
        </p>
      )}
      {saved && saved.status === "laufend" && (
        <Button onClick={props.onResume} testId="fortsetzen" className="lg:col-span-2">
          Fahrt fortsetzen
        </Button>
      )}
      <div className="grid min-w-0 content-start gap-3">
        {!props.introSeen ? (
          <Card>
            <h2 className="font-serif text-lg font-semibold">Neu an Bord?</h2>
            <p className="text-sm text-ink2">Die geführte erste Fahrt erklärt in sieben Schritten Signatur, Haltung, Kette, Warnungen und Nachbesprechung.</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button kind="ghost" onClick={props.onSkipIntro} testId="einfuehrung-nein">
                Nein danke
              </Button>
              <Button onClick={props.onIntro} testId="einfuehrung-start">
                Einführung
              </Button>
            </div>
          </Card>
        ) : null}
        <LaufbahnKarte onStart={lb.onStart} onOpen={lb.onOpen} allesFreischalten={lb.alles} resultsVer={lb.resultsVer} />
        <DailyCard config={props.daily} record={props.dailyRecord} running={dailyRunning} onStart={props.onDaily} onResume={props.onResume} />
        {campaignLock && !props.campaign ? (
          <Card title="Feldzug" testId="feldzug-gesperrt">
            <p className="text-sm text-ink2">Mehrere Fahrten hintereinander, mit der Werft dazwischen.</p>
            <p className="mt-1 text-sm font-semibold text-messing">🔒 Feldzug {campaignLock}</p>
          </Card>
        ) : (
          <CampaignCard campaign={props.campaign} onNew={props.onCampaignNew} onResume={props.onCampaignResume} onDrop={props.onCampaignDrop} />
        )}
        {saved && saved.status !== "laufend" && (
          <Button kind="ghost" onClick={props.onResume} testId="fortsetzen">
            Letzte Nachbesprechung ansehen
          </Button>
        )}
        <nav aria-label="Weitere Seiten" className="grid grid-cols-2 gap-2">
          <Button kind="ghost" onClick={props.onBoard} testId="bestenliste-oeffnen">
            Bestenliste
          </Button>
          <Button kind="ghost" onClick={props.onKonto} testId="konto-oeffnen">
            {props.account ? `Kapitän ${props.account}` : "Anmelden"}
          </Button>
          <Button kind="ghost" onClick={props.onAwards} testId="auszeichnungen-oeffnen" className="col-span-2">
            Auszeichnungen & Statistik
          </Button>
        </nav>
        <a href="/anleitung/signatur-anleitung.pdf" target="_blank" rel="noopener" className="flex min-h-11 items-center justify-center px-1 text-center text-sm font-semibold text-accent underline-offset-2 hover:underline" data-testid="anleitung-link">
          Anleitung (PDF) – alles zum Nachlesen
        </a>
      </div>
      <div className="grid min-w-0 content-start gap-3 xl:grid-cols-2 xl:items-start">
        <Card className="xl:col-span-2" testId="freie-fahrt">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif text-xl font-semibold">Freie Fahrt</h2>
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="min-h-11 rounded-lg px-2 text-sm font-semibold text-see" data-testid="freie-fahrt-anpassen">
              {open ? "Zuklappen ▴" : "Anpassen ▾"}
            </button>
          </div>
          <p className="text-sm" data-testid="freie-fahrt-auswahl">
            {choiceSummary(choice)}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-1" role="radiogroup" aria-label="Art der Fahrt">
            {[
              { v: false, label: "Normale Fahrt", hint: "volle Karte" },
              { v: true, label: "Schnellfahrt", hint: quickLock ?? "8–10 Züge, kleine Karte" },
            ].map((o) => (
              <button
                key={String(o.v)}
                type="button"
                role="radio"
                aria-checked={choice.quick === o.v}
                onClick={() => setChoice({ quick: o.v })}
                className={`min-h-11 rounded-lg border px-2 py-1 text-left text-sm leading-tight ${choiceLook(choice.quick === o.v)}`}
                data-testid={o.v ? "art-schnell" : "art-normal"}
              >
                <span className="flex items-center gap-1.5 font-semibold">
                  <Dot on={choice.quick === o.v} />
                  {o.label}
                </span>
                <span className="block text-xs text-ink2">{o.hint}</span>
              </button>
            ))}
          </div>
          {!open && (
            <Button onClick={go} disabled={locked} testId="lagebrief" className="mt-2 w-full">
              Zum Lagebrief
            </Button>
          )}
        </Card>
        {open && (
          <>
            <FreeVoyage choice={choice} set={setChoice} career={career} alles={lb.alles} />
            <Button onClick={go} disabled={locked} testId="lagebrief" className="xl:sticky xl:bottom-3 xl:z-10 xl:col-start-2 xl:shadow-lg">
              Zum Lagebrief
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
