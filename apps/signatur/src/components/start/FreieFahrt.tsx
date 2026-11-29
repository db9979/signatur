// Freie Fahrt: Schiff (Korvette, Fregatte, U-Boot), Schauplatz und Mission – nur erlaubte Kombinationen, je mit
// Kartengröße und Zugzahl (aus einer Probe-Erzeugung mit dem Startwert), dazu Schwierigkeit und Startwert.
import { useMemo, useState } from "react";
import type { Difficulty, MissionKey, ShipClass, TheaterKey } from "../../core.ts";
import { MISSION_KEYS, RULES, THEATER_KEYS, mapSize, missionAllowed, missionName, newGame, turnsOf } from "../../core.ts";
import { randomSeed } from "../../store.ts";
import { useReducedMotion } from "../../util/bewegung.ts";
import { ShipSide } from "../schiffe/Seitenansicht.tsx";
import { Button, Card, Segmented } from "../ui.tsx";
import { MISSION_TEXT, SHIP_TEXT, THEATER_TEXT } from "./texte.ts";

export interface StartChoice {
  seed: string;
  difficulty: Difficulty;
  shipClass: ShipClass;
  theater: TheaterKey;
  mission: MissionKey;
}

const STATS: { key: "hull" | "radar" | "ir" | "akustik" | "sicht" | "flaFk" | "decoys"; label: string; max: number; good: "hoch" | "niedrig" }[] = [
  { key: "hull", label: "Rumpf", max: 8, good: "hoch" },
  { key: "radar", label: "Radar", max: 6, good: "niedrig" },
  { key: "ir", label: "Infrarot", max: 6, good: "niedrig" },
  { key: "akustik", label: "Akustik", max: 6, good: "niedrig" },
  { key: "sicht", label: "Sicht", max: 6, good: "niedrig" },
  { key: "flaFk", label: "Fla-FK", max: 8, good: "hoch" },
  { key: "decoys", label: "Täuschk.", max: 6, good: "hoch" },
];

const SHIPS: ShipClass[] = ["korvette", "fregatte", "uboot"];

function Stats({ cls }: { cls: ShipClass }) {
  const c = RULES.classes[cls];
  return (
    <div className="grid gap-0.5" data-testid={`werte-${cls}`}>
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
      {cls === "uboot" && <p className="text-xs text-ink2">Werte aufgetaucht. Auf Sehrohrtiefe Radar/Sicht/IR 1, tief nicht erfassbar – nur Akustik und Magnetik bleiben.</p>}
    </div>
  );
}

export function FreeVoyage(props: { onStart: (c: StartChoice) => void }) {
  const [shipClass, setShip] = useState<ShipClass>("korvette");
  const [theater, setTheater] = useState<TheaterKey>("sund");
  const [mission, setMission] = useState<MissionKey>("durchbruch");
  const [difficulty, setDiff] = useState<Difficulty>("normal");
  const [seed, setSeed] = useState(randomSeed);
  const still = useReducedMotion();
  const allowed = MISSION_KEYS.filter((m) => missionAllowed(shipClass, theater, m, RULES));
  const current = allowed.includes(mission) ? mission : (allowed[0] as MissionKey);
  const cleanSeed = seed.trim() || "Probe";
  // Zugzahl je Mission aus einer Probe-Erzeugung (schnell, deterministisch)
  const turns = useMemo(() => {
    const out: Partial<Record<MissionKey, number>> = {};
    for (const m of allowed) {
      try {
        out[m] = turnsOf(newGame({ seed: cleanSeed, difficulty, shipClass, theater, mission: m }, RULES), RULES);
      } catch {
        /* Kombination nicht erzeugbar */
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shipClass, theater, difficulty, cleanSeed]);
  const theaterOk = (t: TheaterKey) => MISSION_KEYS.some((m) => missionAllowed(shipClass, t, m, RULES));
  return (
    <>
      <Card title="Schiff">
        <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Schiff">
          {SHIPS.map((k) => {
            const on = shipClass === k;
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setShip(k)}
                data-testid={`schiff-${k}`}
                className={`min-w-0 rounded-lg border p-1.5 text-left ${on ? "border-accent bg-inset" : "border-rule bg-card"}`}
              >
                <ShipSide cls={k} still={still} className="h-auto w-full" />
                <div className="font-serif text-base font-semibold leading-tight">{RULES.classes[k].name}</div>
                <div className="mt-0.5 text-[11px] leading-snug text-ink2">{SHIP_TEXT[k]}</div>
              </button>
            );
          })}
        </div>
        <div className="mt-2">
          <Stats cls={shipClass} />
        </div>
        <p className="mt-2 text-xs text-ink2">Signaturen: kürzer ist besser (schwerer zu finden). Rumpf und Abwehr: länger ist besser.</p>
      </Card>
      <Card title="Schauplatz">
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2" role="radiogroup" aria-label="Schauplatz">
          {THEATER_KEYS.map((t) => {
            const th = RULES.theaters[t];
            const on = theater === t;
            const size = mapSize(t, current, shipClass, RULES);
            return (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={!theaterOk(t)}
                onClick={() => setTheater(t)}
                data-testid={`schauplatz-${t}`}
                className={`min-h-12 rounded-lg border px-2.5 py-1.5 text-left disabled:opacity-40 ${on ? "border-accent bg-inset" : "border-rule bg-card"}`}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">
                    {th.name} <span className="font-normal text-ink2">· {th.place}</span>
                  </span>
                  <span className="shrink-0 font-mono text-xs text-ink2">{on ? `${size.cols}×${size.rows}` : `${th.cols}×${th.rows}`}</span>
                </span>
                <span className="block text-xs text-ink2">{THEATER_TEXT[t]}</span>
              </button>
            );
          })}
        </div>
      </Card>
      <Card title="Mission">
        <div className="grid gap-1.5" role="radiogroup" aria-label="Mission">
          {allowed.map((m) => {
            const on = current === m;
            const size = mapSize(theater, m, shipClass, RULES);
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setMission(m)}
                data-testid={`mission-${m}`}
                className={`min-h-12 rounded-lg border px-2.5 py-1.5 text-left ${on ? "border-accent bg-inset" : "border-rule bg-card"}`}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{missionName(m, RULES)}</span>
                  <span className="shrink-0 font-mono text-xs text-ink2" data-testid={`mission-${m}-info`}>
                    {size.cols}×{size.rows} · {turns[m] ?? "?"} Züge
                  </span>
                </span>
                <span className="block text-xs text-ink2">{MISSION_TEXT[m]}</span>
              </button>
            );
          })}
        </div>
        {shipClass === "uboot" && <p className="mt-2 text-xs text-ink2">Geleit gibt es nur für Überwasserschiffe; „Geleitzug abfangen“ nur für das U-Boot.</p>}
      </Card>
      <Card>
        <Segmented<Difficulty>
          label="Schwierigkeit"
          value={difficulty}
          onChange={setDiff}
          testId="schwierigkeit"
          options={[
            { value: "leicht", label: "Leicht", hint: "Lagebrief stimmt" },
            { value: "normal", label: "Normal", hint: "1 Angabe falsch" },
            { value: "schwer", label: "Schwer", hint: "2 Angaben falsch" },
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
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-rule bg-card px-3 font-mono"
          />
          <Button kind="ghost" onClick={() => setSeed(randomSeed())}>
            Neu
          </Button>
        </div>
      </Card>
      <Button onClick={() => props.onStart({ seed: seed.trim() || randomSeed(), difficulty, shipClass, theater, mission: current })} testId="lagebrief" className="xl:sticky xl:bottom-3 xl:z-10 xl:col-start-2 xl:shadow-lg">
        Zum Lagebrief
      </Button>
    </>
  );
}
