// Gejagter vor dem Auslaufen: Lagebrief (aus der echten Aufstellung, mit Fehlern je Stufe), dann Schiff und Ausrüstung
// wählen – ohne die Aufstellung zu kennen (VORLAGE-MEHRSPIELER 3.1). Lagebrief und Ausrüstung wie im Solo.
import { useState } from "react";
import type { EquipKey, GameState, ShipClass } from "../../core.ts";
import { PARTIE, RULES } from "../../core.ts";
import { BriefScreen } from "../../screens/BriefScreen.tsx";
import { EquipScreen } from "../../screens/EquipScreen.tsx";
import { Button, Card, Dot, choiceLook } from "../ui.tsx";
import { SeitenKopf } from "../seiten/Kopf.tsx";
import { Fuss } from "../layout/Geruest.tsx";
import { ShipSide } from "../schiffe/Seitenansicht.tsx";

export function SchiffWahl(p: { lage: GameState; onBack: () => void; onSend: (cls: ShipClass, eq: EquipKey[]) => Promise<void> }) {
  const [step, setStep] = useState<"brief" | "schiff" | "ausruestung">("brief");
  const [cls, setCls] = useState<ShipClass>("korvette");
  const [err, setErr] = useState<string | null>(null);
  if (step === "brief") return <BriefScreen state={p.lage} onGo={() => setStep("schiff")} onBack={p.onBack} />;
  if (step === "ausruestung")
    return (
      <>
        {err && <p className="mx-auto max-w-5xl px-3 pt-2 text-sm text-siegel">{err}</p>}
        <EquipScreen
          cls={cls}
          initial={[]}
          backLabel="Schiffswahl"
          goLabel="Auslaufen – an den Server"
          note="Die Aufstellung der Küste kennst du nicht; der Lagebrief kann Fehler enthalten."
          onBack={() => setStep("schiff")}
          onGo={(list) => {
            setErr(null);
            p.onSend(cls, list).catch((e: Error) => setErr(e.message));
          }}
        />
      </>
    );
  return (
    <div className="mx-auto grid max-w-3xl gap-3 p-3 pb-0" data-testid="schiffswahl">
      <SeitenKopf back={{ label: "Lagebrief", onClick: () => setStep("brief") }} kicker="Partie · Gejagter" title="Schiff wählen" />
      <div role="radiogroup" aria-label="Schiff" className="grid gap-2 md:grid-cols-2">
        {PARTIE.schiffe.map((k) => {
          const c = RULES.classes[k];
          const on = k === cls;
          return (
            <button key={k} type="button" role="radio" aria-checked={on} onClick={() => setCls(k)} className={`grid gap-2 rounded-xl border p-3 text-left ${choiceLook(on)}`} data-testid={`schiff-${k}`}>
              <span className="flex items-center gap-2 font-serif text-lg font-semibold">
                <Dot on={on} /> {c.name}
              </span>
              <ShipSide cls={k} damage={0} fire={false} still className="h-auto w-40" />
              <span className="text-sm text-ink2">
                Rumpf {c.hull} · Radar {c.radar} · Akustik {c.akustik} · Sicht {c.sicht} · Fla-FK {c.flaFk} · Täuschkörper {c.decoys}
              </span>
              <span className="text-sm">{k === "korvette" ? "Klein und unauffällig – aber verwundbar." : "Kräftige Abwehr und mehr Rumpf – dafür größer auf dem Radar."}</span>
            </button>
          );
        })}
      </div>
      <Card>
        <p className="text-sm text-ink2">Der Jäger kennt nur die Schiffsklasse, nicht deine Ausrüstung. Seine Mittel stehen fest; jeder Zug wird gleichzeitig ausgewertet.</p>
      </Card>
      <Fuss>
        <Button onClick={() => setStep("ausruestung")} testId="weiter-ausruestung" className="w-full">
          Weiter zur Ausrüstung
        </Button>
      </Fuss>
    </div>
  );
}
