// Start: gespeicherte Fahrt fortsetzen, Tagesfahrt, Feldzug, freie Fahrt (Schiff, Schauplatz, Mission), Einführung,
// Auszeichnungen & Statistik. Handy zuerst: alles untereinander, am Desktop zwei Spalten, ab 1280 px drei (die freie
// Fahrt in zwei Spalten).
import type { CampaignState, DailyConfig, GameState } from "../core.ts";
import type { DailyRecord } from "../ablage.ts";
import { CampaignCard, DailyCard } from "../components/start/Bereiche.tsx";
import { FreeVoyage, type StartChoice } from "../components/start/FreieFahrt.tsx";
import { Button, Card } from "../components/ui.tsx";

export function StartScreen(props: {
  saved: GameState | null;
  notice: string | null;
  introSeen: boolean;
  daily: DailyConfig;
  dailyRecord: DailyRecord | null;
  campaign: CampaignState | null;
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
      {saved && (
        <Button onClick={props.onResume} testId="fortsetzen" className="lg:col-span-2">
          {saved.status === "laufend" ? "Fahrt fortsetzen" : "Letzte Nachbesprechung"}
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
        <DailyCard config={props.daily} record={props.dailyRecord} running={dailyRunning} onStart={props.onDaily} onResume={props.onResume} />
        <CampaignCard campaign={props.campaign} onNew={props.onCampaignNew} onResume={props.onCampaignResume} onDrop={props.onCampaignDrop} />
        <div className={`grid gap-2 ${props.introSeen ? "grid-cols-2" : ""}`}>
          {props.introSeen && (
            <Button kind="ghost" onClick={props.onIntro} testId="start-einfuehrung">
              Einführung
            </Button>
          )}
          <Button kind="ghost" onClick={props.onAwards} testId="auszeichnungen-oeffnen">
            Auszeichnungen & Statistik
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button kind="ghost" onClick={props.onBoard} testId="bestenliste-oeffnen">
            Bestenliste
          </Button>
          <Button kind="ghost" onClick={props.onKonto} testId="konto-oeffnen">
            {props.account ? `Kapitän ${props.account}` : "Anmelden"}
          </Button>
        </div>
        <a href="/anleitung/signatur-anleitung.pdf" target="_blank" rel="noopener" className="px-1 text-center text-sm font-semibold text-accent underline-offset-2 hover:underline" data-testid="anleitung-link">
          Anleitung (PDF) – alles zum Nachlesen
        </a>
      </div>
      <div className="grid min-w-0 content-start gap-3 xl:grid-cols-2 xl:items-start">
        <h2 className="px-1 font-serif text-xl font-semibold xl:col-span-2">Freie Fahrt</h2>
        <FreeVoyage onStart={props.onStart} />
      </div>
    </div>
  );
}
