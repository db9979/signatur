// Lagebrief: vermutete Bedrohungen als Marken (nur ungefähre Orte), Text, Wettervorhersage, dann zur Ausrüstung.
import type { GameState } from "../core.ts";
import { RULES, missionName } from "../core.ts";
import { SatelliteTimeline } from "../components/fahrt/Auftrag.tsx";
import { HexMap } from "../components/HexMap.tsx";
import { MarkLegend, visibleMarks } from "../components/karte/Marken.tsx";
import { useUnitCard } from "../components/Einheitenkarte.tsx";
import { Button, Card } from "../components/ui.tsx";

const RELIABILITY: Record<GameState["difficulty"], string> = {
  leicht: "Auf Leicht stimmen alle Angaben.",
  normal: "Auf Normal ist eine Angabe falsch: eine Bedrohung fehlt oder eine steht zu viel darin.",
  schwer: "Auf Schwer sind zwei Angaben falsch: Bedrohungen fehlen oder stehen zu viel darin.",
};

export function BriefScreen(props: { state: GameState; onGo: () => void; onBack: () => void }) {
  const s = props.state;
  const [unitCard, openUnit] = useUnitCard();
  return (
    <div className="mx-auto grid grid-cols-1 max-w-4xl gap-3 p-3 lg:grid-cols-[minmax(0,480px)_1fr]">
      <div className="grid min-w-0 content-start gap-2">
        <div className="overflow-hidden rounded-xl border border-rule">
          <HexMap state={s} label="Lagekarte mit vermuteten Bedrohungen" />
        </div>
        <MarkLegend marks={visibleMarks(s)} onInfo={openUnit} />
        {unitCard}
      </div>
      <div className="grid min-w-0 content-start gap-3">
        <Card title="Lagebrief">
          <p className="mb-2 font-mono text-xs text-ink2">
            {missionName(s.mission ?? "durchbruch", RULES)} · {RULES.theaters[s.theater ?? "sund"].name} ({s.map.cols}×{s.map.rows}) · {RULES.classes[s.ship.cls].name} · {s.difficulty} · Startwert „{s.seed}“
          </p>
          <ul className="grid list-disc gap-1 pl-5 text-sm" data-testid="lagebrief-text">
            {s.brief.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <p className="mt-2 rounded-lg border-l-4 border-brass bg-inset px-2 py-1 text-sm" data-testid="lagebrief-verlass">
            {RELIABILITY[s.difficulty]}
          </p>
          <p className="mt-2 text-sm text-ink2">
            Marken mit „?“ sind Verdachtsmarken, keine sicheren Orte – antippen in der Legende zeigt, was die Einheit kann. Grün: dein Ziel. {s.cover ? "Auf offener See geben Regenschauer, Frachter und schlecht tragende Schallbereiche Deckung." : "Land zwischen dir und einem Sensor schirmt ab."}
          </p>
        </Card>
        {s.threats.some((t) => t.variant === "satellit") && (
          <Card title="Überflugplan">
            <SatelliteTimeline state={s} />
          </Card>
        )}
        <Card title="Wettervorhersage">
          <ul className="grid list-disc gap-1 pl-5 text-sm" data-testid="vorhersage">
            {s.forecast.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink2">
            Nacht: Sicht −2. Dunst: Sicht −1, IR −1. Seegang hoch: Radar −1, Akustik −1, höchstens Marschfahrt. Überreichweite: Radar
            reicht 2 Hex weiter – auch deins.
          </p>
        </Card>
        <div className="grid grid-cols-2 gap-2">
          <Button kind="ghost" onClick={props.onBack}>
            Zurück
          </Button>
          <Button onClick={props.onGo} testId="zur-ausruestung">
            {s.equipped ? "Auslaufen" : "Zur Ausrüstung"}
          </Button>
        </div>
      </div>
    </div>
  );
}
