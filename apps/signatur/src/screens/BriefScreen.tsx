// Lagebrief: vermutete Bedrohungen als Marken (nur ungefähre Orte), Text, dann auslaufen.
import type { GameState } from "../core.ts";
import { RULES } from "../core.ts";
import { HexMap } from "../components/HexMap.tsx";
import { Button, Card } from "../components/ui.tsx";

export function BriefScreen(props: { state: GameState; onGo: () => void; onBack: () => void }) {
  const s = props.state;
  return (
    <div className="mx-auto grid grid-cols-1 max-w-4xl gap-3 p-3 lg:grid-cols-[minmax(0,480px)_1fr]">
      <div className="overflow-hidden rounded-xl border border-rule">
        <HexMap state={s} label="Lagekarte mit vermuteten Bedrohungen" />
      </div>
      <div className="grid min-w-0 content-start gap-3">
        <Card title="Lagebrief">
          <p className="mb-2 font-mono text-xs text-ink2">
            {RULES.classes[s.ship.cls].name} · {s.difficulty} · Startwert „{s.seed}“
          </p>
          <ul className="grid list-disc gap-1 pl-5 text-sm" data-testid="lagebrief-text">
            {s.brief.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-ink2">
            Rote Kreise sind Verdachtsmarken, keine sicheren Orte. Land zwischen dir und einem Sensor schirmt ab.
          </p>
        </Card>
        <div className="grid grid-cols-2 gap-2">
          <Button kind="ghost" onClick={props.onBack}>
            Zurück
          </Button>
          <Button onClick={props.onGo} testId="auslaufen">
            Auslaufen
          </Button>
        </div>
      </div>
    </div>
  );
}
