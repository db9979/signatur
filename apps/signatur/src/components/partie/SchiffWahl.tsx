// Vor dem Auslaufen: Lagebrief (Gejagter: aus der echten Aufstellung, mit Fehlern je Stufe), dann Schiff und
// Ausrüstung wählen – ohne die Aufstellung zu kennen (VORLAGE-MEHRSPIELER 3.1). Die angebotenen Schiffe kommen vom Server
// (U-Jagd: nur das U-Boot; Gemeinsam: je Rolle). Lagebrief und Ausrüstung wie im Solo.
import { useState } from "react";
import type { EquipKey, GameState, ShipClass } from "../../core.ts";
import { PARTIE, RULES } from "../../core.ts";

const SCHIFF_TEXT: Record<ShipClass, string> = {
  korvette: "Klein und unauffällig – aber verwundbar.",
  fregatte: "Kräftige Abwehr und mehr Rumpf – dafür größer auf dem Radar.",
  uboot: "Getaucht kaum zu finden – aber langsam, die Batterie hält nicht ewig.",
};
import { BriefScreen } from "../../screens/BriefScreen.tsx";
import { EquipScreen } from "../../screens/EquipScreen.tsx";
import { Button, Card, Dot, choiceLook } from "../ui.tsx";
import { SeitenKopf } from "../seiten/Kopf.tsx";
import { Fuss } from "../layout/Geruest.tsx";
import { ShipSide } from "../schiffe/Seitenansicht.tsx";

export function SchiffWahl(p: { lage: GameState; schiffe?: ShipClass[]; kicker?: string; hinweis?: string; onBack: () => void; onSend: (cls: ShipClass, eq: EquipKey[]) => Promise<void> }) {
  const schiffe = p.schiffe?.length ? p.schiffe : PARTIE.schiffe;
  const [step, setStep] = useState<"brief" | "schiff" | "ausruestung">("brief");
  const [cls, setCls] = useState<ShipClass>(schiffe[0] as ShipClass);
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
          note={p.hinweis ?? "Die Aufstellung der Küste kennst du nicht; der Lagebrief kann Fehler enthalten."}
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
      <SeitenKopf back={{ label: "Lagebrief", onClick: () => setStep("brief") }} kicker={p.kicker ?? "Partie · Gejagter"} title="Schiff wählen" />
      <div role="radiogroup" aria-label="Schiff" className="grid gap-2 md:grid-cols-2">
        {schiffe.map((k) => {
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
              <span className="text-sm">{SCHIFF_TEXT[k]}</span>
            </button>
          );
        })}
      </div>
      <Card>
        <p className="text-sm text-ink2">{p.hinweis ? "Dein Partner sieht deine Schiffsklasse und deinen Ort, aber nur mit Datenlink dein Lagebild." : "Der Jäger kennt nur die Schiffsklasse, nicht deine Ausrüstung. Seine Mittel stehen fest; jeder Zug wird gleichzeitig ausgewertet."}</p>
      </Card>
      <Fuss>
        <Button onClick={() => setStep("ausruestung")} testId="weiter-ausruestung" className="w-full">
          Weiter zur Ausrüstung
        </Button>
      </Fuss>
    </div>
  );
}
