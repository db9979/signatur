// Start: Schiff, Schwierigkeit und Startwert wählen; gespeicherte Fahrt fortsetzen.
import { useState } from "react";
import type { Difficulty, ShipClass } from "../core.ts";
import { RULES } from "../core.ts";
import { Button, Card, Segmented } from "../components/ui.tsx";
import { ShipSide } from "../components/schiffe/Seitenansicht.tsx";
import { randomSeed } from "../store.ts";
import { useReducedMotion } from "../util/bewegung.ts";

const STATS: { key: "hull" | "radar" | "ir" | "akustik" | "sicht" | "flaFk" | "decoys"; label: string; max: number; good: "hoch" | "niedrig" }[] = [
  { key: "hull", label: "Rumpf", max: 8, good: "hoch" },
  { key: "radar", label: "Radar", max: 6, good: "niedrig" },
  { key: "ir", label: "Infrarot", max: 6, good: "niedrig" },
  { key: "akustik", label: "Akustik", max: 6, good: "niedrig" },
  { key: "sicht", label: "Sicht", max: 6, good: "niedrig" },
  { key: "flaFk", label: "Fla-FK", max: 8, good: "hoch" },
  { key: "decoys", label: "Täuschk.", max: 6, good: "hoch" },
];

export function StartScreen(props: {
  hasSaved: boolean;
  introSeen: boolean;
  onIntro: () => void;
  onSkipIntro: () => void;
  onResume: () => void;
  onStart: (o: { seed: string; difficulty: Difficulty; shipClass: ShipClass }) => void;
}) {
  const [shipClass, setShip] = useState<ShipClass>("korvette");
  const [difficulty, setDiff] = useState<Difficulty>("normal");
  const [seed, setSeed] = useState(randomSeed);
  const still = useReducedMotion();
  return (
    <div className="mx-auto grid max-w-xl gap-3 p-3">
      <header className="pt-4 text-center">
        <h1 className="font-serif text-4xl font-bold tracking-tight">Signatur</h1>
        <p className="mt-1 text-ink2">Ein Schiff, ein Sund, zwölf Züge. Gewonnen wird, wer nicht gefunden wird.</p>
      </header>
      {!props.introSeen && (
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
      )}
      {props.hasSaved && (
        <Button onClick={props.onResume} testId="fortsetzen">
          Fahrt fortsetzen
        </Button>
      )}
      <Card title="Schiff">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Schiff">
          {(["korvette", "fregatte"] as const).map((k) => {
            const c = RULES.classes[k];
            const on = shipClass === k;
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setShip(k)}
                className={`rounded-lg border p-2 text-left ${on ? "border-accent bg-inset" : "border-rule bg-card"}`}
              >
                <ShipSide cls={k} still={still} className="h-auto w-full" />
                <div className="font-serif text-lg font-semibold">{c.name}</div>
                <div className="mt-1 grid gap-0.5" data-testid={`werte-${k}`}>
                  {STATS.map((st) => {
                    const v = c[st.key];
                    return (
                      <div key={st.key} className="grid grid-cols-[3.9rem_minmax(0,1fr)_1.1rem] items-center gap-1 text-xs">
                        <span className="text-ink2">{st.label}</span>
                        <span className="flex gap-px" aria-hidden="true">
                          {Array.from({ length: st.max }, (_, i) => (
                            <span key={i} className={`h-1.5 flex-1 rounded-sm ${i < v ? (st.good === "hoch" ? "bg-moos" : "bg-see") : "bg-track"}`} />
                          ))}
                        </span>
                        <span className="text-right font-mono">{v}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-1 text-xs leading-snug">{k === "korvette" ? "klein und leise, wenig Abwehr" : "zäh und gut bewaffnet, aber größer"}</div>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-ink2">Signaturen: kürzer ist besser (schwerer zu finden). Rumpf und Abwehr: länger ist besser.</p>
      </Card>
      <Card>
        <Segmented<Difficulty>
          label="Schwierigkeit"
          value={difficulty}
          onChange={setDiff}
          options={[
            { value: "leicht", label: "Leicht", hint: "keine Batterie" },
            { value: "normal", label: "Normal", hint: "5–6 Bedrohungen" },
            { value: "schwer", label: "Schwer", hint: "7–8 Bedrohungen" },
          ]}
        />
        <label className="mt-3 block text-xs font-semibold uppercase tracking-wide text-ink2" htmlFor="seed">
          Startwert (gleicher Wert = gleiche Fahrt)
        </label>
        <div className="mt-1 flex gap-2">
          <input
            id="seed"
            value={seed}
            maxLength={40}
            onChange={(e) => setSeed(e.target.value.replace(/[^\p{L}\p{N} _.-]/gu, ""))}
            className="min-h-11 flex-1 rounded-lg border border-rule bg-card px-3 font-mono"
          />
          <Button kind="ghost" onClick={() => setSeed(randomSeed())}>
            Neu
          </Button>
        </div>
      </Card>
      <Button onClick={() => props.onStart({ seed: seed.trim() || randomSeed(), difficulty, shipClass })} testId="lagebrief">
        Zum Lagebrief
      </Button>
      <p className="text-center text-xs text-ink2">Auftrag: Durchbruch durch den Kalvarsund nach Norden.</p>
    </div>
  );
}
