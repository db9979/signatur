// Start: Schiff, Schwierigkeit und Startwert wählen; gespeicherte Fahrt fortsetzen.
import { useState } from "react";
import type { Difficulty, ShipClass } from "../core.ts";
import { RULES } from "../core.ts";
import { Button, Card, Segmented } from "../components/ui.tsx";
import { randomSeed } from "../store.ts";

export function StartScreen(props: {
  hasSaved: boolean;
  onResume: () => void;
  onStart: (o: { seed: string; difficulty: Difficulty; shipClass: ShipClass }) => void;
}) {
  const [shipClass, setShip] = useState<ShipClass>("korvette");
  const [difficulty, setDiff] = useState<Difficulty>("normal");
  const [seed, setSeed] = useState(randomSeed);
  return (
    <div className="mx-auto grid max-w-xl gap-3 p-3">
      <header className="pt-4 text-center">
        <h1 className="font-serif text-4xl font-bold tracking-tight">Signatur</h1>
        <p className="mt-1 text-ink2">Ein Schiff, ein Sund, zwölf Züge. Gewonnen wird, wer nicht gefunden wird.</p>
      </header>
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
                <div className="font-serif text-lg font-semibold">{c.name}</div>
                <div className="font-mono text-xs leading-snug text-ink2">
                  Rumpf {c.hull} · Radar {c.radar} · IR {c.ir}
                  <br />
                  Akustik {c.akustik} · Sicht {c.sicht}
                  <br />
                  Fla-FK {c.flaFk} · Täusch. {c.decoys}
                </div>
                <div className="mt-1 text-xs">{k === "korvette" ? "klein und leise, wenig Abwehr" : "zäh und gut bewaffnet, aber größer"}</div>
              </button>
            );
          })}
        </div>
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
