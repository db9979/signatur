// Lagebrief: Einsatzbefehl im Funkspruch-Stil, vermutete Bedrohungen als Marken (nur ungefähre Orte), Text,
// Wettervorhersage, dann zur Ausrüstung. Rückweg „◀ Start“ oben links, unten nur der Schritt nach vorn.
// Ab Tablet: Karte links über die volle Höhe, Text rechts (scrollt in sich), Knöpfe fest unten.
import type { GameState } from "../core.ts";
import { RULES, missionName } from "../core.ts";
import { SatelliteTimeline } from "../components/fahrt/Auftrag.tsx";
import { HexMap } from "../components/HexMap.tsx";
import { MarkLegend, visibleMarks } from "../components/karte/Marken.tsx";
import { useUnitCard } from "../components/Einheitenkarte.tsx";
import { BackLink, Button, Card } from "../components/ui.tsx";
import { OrderCard } from "../components/fahrt/Einsatzbefehl.tsx";
import { Fuss, RESTHOEHE, useGroesse, useKopfHoehe } from "../components/layout/Geruest.tsx";

const RELIABILITY: Record<GameState["difficulty"], string> = {
  leicht: "Auf Leicht stimmen alle Angaben.",
  normal: "Auf Normal ist eine Angabe falsch: eine Bedrohung fehlt oder eine steht zu viel darin.",
  schwer: "Auf Schwer sind zwei Angaben falsch: Bedrohungen fehlen oder stehen zu viel darin.",
};

export function BriefScreen(props: { state: GameState; onGo: () => void; onBack: () => void }) {
  const s = props.state;
  const [unitCard, openUnit] = useUnitCard();
  const wide = useGroesse() !== "handy";
  useKopfHoehe();
  return (
    <div
      className={wide ? "mx-auto grid max-w-[1600px] grid-cols-[minmax(0,1fr)_minmax(360px,520px)] gap-4 p-3" : "mx-auto grid max-w-xl grid-cols-1 gap-3 p-3 pb-0"}
      style={wide ? { height: RESTHOEHE } : undefined}
    >
      <div className={wide ? "flex min-h-0 min-w-0 flex-col gap-2" : "grid min-w-0 content-start gap-2"}>
        <div className={wide ? "min-h-0 flex-1" : "overflow-hidden rounded-xl border border-rule"}>
          <HexMap state={s} label="Lagekarte mit vermuteten Bedrohungen" fill={wide} zoom={wide ? { enabled: true, focus: null, focusKey: "", tapZoom: false } : undefined} />
        </div>
        <MarkLegend marks={visibleMarks(s)} onInfo={openUnit} />
        {unitCard}
      </div>
      <div className={wide ? "flex min-h-0 min-w-0 flex-col" : "grid min-w-0 content-start gap-3"}>
        <div className={wide ? "grid min-h-0 flex-1 content-start gap-3 overflow-y-auto overscroll-contain pr-1" : "contents"}>
          <div className="grid gap-0.5">
            <BackLink label="Start" onClick={props.onBack} />
            <h1 className="font-serif text-2xl font-semibold" tabIndex={-1}>
              Lagebrief
            </h1>
          </div>
          {s.messages.some((m) => m.event?.art === "befehl") || s.ereignisse ? <OrderCard state={s} /> : null}
          <Card title="Vermutete Lage">
            <p className="mb-2 font-mono text-xs text-ink2">
              {missionName(s.mission ?? "durchbruch", RULES)}{s.mode === "schnell" ? " (Schnellfahrt)" : ""} · {RULES.theaters[s.theater ?? "sund"].name} ({s.map.cols}×{s.map.rows}) · {RULES.classes[s.ship.cls].name} · {s.difficulty} · Startwert „{s.seed}“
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
              Marken mit „?“ sind Verdachtsmarken, keine sicheren Orte – antippen in der Legende zeigt, was die Einheit kann. Grün: dein Ziel. {s.cover ? "Auf offener See geben Regenschauer, Handelsschiffe und schlecht tragende Schallbereiche Deckung." : "Land zwischen dir und einem Sensor schirmt ab."}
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
        </div>
        <Fuss column={wide}>
          <div className="grid sm:flex sm:justify-end">
            <Button onClick={props.onGo} testId="zur-ausruestung" className="sm:min-w-56">
              {s.equipped ? "Auslaufen" : "Zur Ausrüstung"}
            </Button>
          </div>
        </Fuss>
      </div>
    </div>
  );
}
