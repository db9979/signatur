// Freie Fahrt: Schiff (Korvette, Fregatte, U-Boot), Schauplatz und Mission – nur erlaubte Kombinationen, je mit
// Kartengröße und Zugzahl (aus einer Probe-Erzeugung mit dem Startwert), dazu Schwierigkeit und Startwert.
import { useMemo, useState, type ReactNode } from "react";
import type { Career, Difficulty, MissionKey, ShipClass, TheaterKey } from "../../core.ts";
import { MISSION_KEYS, RULES, THEATER_KEYS, mapSize, missionAllowed, missionName, newGame, quickSize, turnsOf } from "../../core.ts";
import { lockHint, type LockWhat } from "../laufbahn/sperre.ts";
import { randomSeed } from "../../store.ts";
import { useReducedMotion } from "../../util/bewegung.ts";
import { ShipSide } from "../schiffe/Seitenansicht.tsx";
import { Button, Dot, Segmented, choiceLook } from "../ui.tsx";
import { MISSION_TEXT, SHIP_TEXT, THEATER_TEXT } from "./texte.ts";

export interface StartChoice {
  seed: string;
  difficulty: Difficulty;
  shipClass: ShipClass;
  theater: TheaterKey;
  mission: MissionKey;
  mode?: "schnell";
}

export interface FreeChoice {
  shipClass: ShipClass;
  theater: TheaterKey;
  mission: MissionKey;
  difficulty: Difficulty;
  seed: string;
  quick: boolean;
}

const OPEN_KEY = "signatur.start.v1";

/** Auswahl der freien Fahrt (auf dem Start gehalten, damit Zusammenfassung und Formular sie teilen). */
export function useFreeChoice(): [FreeChoice, (p: Partial<FreeChoice>) => void] {
  const [c, setC] = useState<FreeChoice>(() => ({ shipClass: "korvette", theater: "sund", mission: "durchbruch", difficulty: "normal", seed: randomSeed(), quick: false }));
  return [c, (p) => setC((x) => ({ ...x, ...p }))];
}

/** Formular offen? (gemerkt im Browser) */
export function useFreeOpen(): [boolean, (b: boolean) => void] {
  const [o, setO] = useState(() => {
    try {
      return (JSON.parse(localStorage.getItem(OPEN_KEY) ?? "{}") as { offen?: boolean }).offen === true;
    } catch {
      return false;
    }
  });
  return [
    o,
    (b) => {
      setO(b);
      try {
        localStorage.setItem(OPEN_KEY, JSON.stringify({ offen: b }));
      } catch {
        /* nur für diese Sitzung */
      }
    },
  ];
}

/** Gesperrt-Hinweis als kleine Zeile. */
function Lock({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <span className="mt-0.5 block text-xs font-semibold text-messing" data-testid="gesperrt">
      🔒 {text}
    </span>
  );
}

const DIFF_LABEL: Record<Difficulty, string> = { leicht: "Leicht", normal: "Normal", schwer: "Schwer" };

/** Wählbare Mission zur Auswahl (erste erlaubte, wenn die gewählte hier nicht geht). */
export function fitChoice(c: FreeChoice): MissionKey {
  const allowed = MISSION_KEYS.filter((m) => missionAllowed(c.shipClass, c.theater, m, RULES, c.quick ? "schnell" : undefined));
  return allowed.includes(c.mission) ? c.mission : ((allowed[0] ?? "durchbruch") as MissionKey);
}

/** Startauswahl aus der Wahl der freien Fahrt. */
export function choiceToStart(c: FreeChoice): StartChoice {
  return { seed: c.seed.trim() || randomSeed(), difficulty: c.difficulty, shipClass: c.shipClass, theater: c.theater, mission: fitChoice(c), mode: c.quick ? "schnell" : undefined };
}

function Group(p: { n: number; title: string; children: ReactNode; testId?: string }) {
  return (
    <section className="rounded-xl border border-rule bg-card p-3" data-testid={p.testId}>
      <h3 className="mb-2 flex items-baseline gap-2 font-serif text-lg font-semibold">
        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-accent font-sans text-sm font-bold text-accent" aria-hidden="true">
          {p.n}
        </span>
        {p.title}
      </h3>
      {p.children}
    </section>
  );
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

export function FreeVoyage(props: { choice: FreeChoice; set: (p: Partial<FreeChoice>) => void; career: Pick<Career, "rank">; alles: boolean }) {
  const { choice: c, set } = props;
  const still = useReducedMotion();
  const lock = (w: LockWhat) => lockHint(props.career, w, { allesFreischalten: props.alles });
  const mode = c.quick ? ("schnell" as const) : undefined;
  const allowed = MISSION_KEYS.filter((m) => missionAllowed(c.shipClass, c.theater, m, RULES, mode));
  const current = fitChoice(c);
  const cleanSeed = c.seed.trim() || "Probe";
  // Zugzahl je Mission aus einer Probe-Erzeugung (schnell, deterministisch)
  const turns = useMemo(() => {
    const out: Partial<Record<MissionKey, number>> = {};
    for (const m of allowed) {
      try {
        out[m] = turnsOf(newGame({ seed: cleanSeed, difficulty: c.difficulty, shipClass: c.shipClass, theater: c.theater, mission: m, mode }, RULES), RULES);
      } catch {
        /* Kombination nicht erzeugbar */
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.shipClass, c.theater, c.difficulty, cleanSeed, c.quick]);
  const theaterOk = (t: TheaterKey) => MISSION_KEYS.some((m) => missionAllowed(c.shipClass, t, m, RULES, mode));
  const shipLock = lock({ ship: c.shipClass });
  const theaterLock = lock({ theater: c.theater, ship: c.shipClass });
  const missionLock = lock({ mission: current });
  const diffLock = lock({ difficulty: c.difficulty });
  const quickLock = c.quick ? lock({ mode: "schnell" }) : null;
  const blocked = shipLock ?? theaterLock ?? missionLock ?? diffLock ?? quickLock;
  const size = (t: TheaterKey, m: MissionKey) => (c.quick ? quickSize(RULES) : mapSize(t, m, c.shipClass, RULES));
  return (
    <>
      <Group n={1} title="Schiff">
        <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Schiff">
          {SHIPS.map((k) => {
            const on = c.shipClass === k;
            const l = lock({ ship: k });
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set({ shipClass: k })}
                data-testid={`schiff-${k}`}
                data-gesperrt={l ? "1" : undefined}
                className={`min-w-0 rounded-lg border p-1.5 text-left ${choiceLook(on)} ${l ? "opacity-60" : ""}`}
              >
                <ShipSide cls={k} still={still} className="h-auto w-full" />
                <div className="flex items-center gap-1 font-serif text-base font-semibold leading-tight">
                  <Dot on={on} />
                  {RULES.classes[k].name}
                </div>
                <div className="mt-0.5 text-xs leading-snug text-ink2">{SHIP_TEXT[k]}</div>
                <Lock text={l} />
              </button>
            );
          })}
        </div>
        <div className="mt-2">
          <Stats cls={c.shipClass} />
        </div>
        <p className="mt-2 text-xs text-ink2">Signaturen: kürzer ist besser (schwerer zu finden). Rumpf und Abwehr: länger ist besser.</p>
      </Group>
      <Group n={2} title="Schauplatz">
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2" role="radiogroup" aria-label="Schauplatz">
          {THEATER_KEYS.map((t) => {
            const th = RULES.theaters[t];
            const on = c.theater === t;
            const sz = size(t, current);
            const l = lock({ theater: t, ship: c.shipClass });
            return (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={!theaterOk(t)}
                onClick={() => set({ theater: t })}
                data-testid={`schauplatz-${t}`}
                data-gesperrt={l ? "1" : undefined}
                className={`min-h-12 rounded-lg border px-2.5 py-1.5 text-left disabled:opacity-40 ${choiceLook(on)} ${l ? "opacity-60" : ""}`}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Dot on={on} />
                    <span>
                      {th.name} <span className="font-normal text-ink2">· {th.place}</span>
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-xs text-ink2">{on || c.quick ? `${sz.cols}×${sz.rows}` : `${th.cols}×${th.rows}`}</span>
                </span>
                <span className="block text-xs text-ink2">{THEATER_TEXT[t]}</span>
                <Lock text={l} />
              </button>
            );
          })}
        </div>
      </Group>
      <Group n={3} title="Mission">
        <div className="grid gap-1.5" role="radiogroup" aria-label="Mission">
          {allowed.map((m) => {
            const on = current === m;
            const sz = size(c.theater, m);
            const l = lock({ mission: m });
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set({ mission: m })}
                data-testid={`mission-${m}`}
                data-gesperrt={l ? "1" : undefined}
                className={`min-h-12 rounded-lg border px-2.5 py-1.5 text-left ${choiceLook(on)} ${l ? "opacity-60" : ""}`}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Dot on={on} />
                    {missionName(m, RULES)}
                  </span>
                  <span className="shrink-0 font-mono text-xs text-ink2" data-testid={`mission-${m}-info`}>
                    {sz.cols}×{sz.rows} · {turns[m] ?? "?"} Züge
                  </span>
                </span>
                <span className="block text-xs text-ink2">{MISSION_TEXT[m]}</span>
                <Lock text={l} />
              </button>
            );
          })}
        </div>
        {c.shipClass === "uboot" && <p className="mt-2 text-xs text-ink2">Geleit gibt es nur für Überwasserschiffe; „Geleitzug abfangen“ nur für das U-Boot.</p>}
        {c.quick && <p className="mt-2 text-xs text-ink2">Schnellfahrt: kleine Karte, 8–10 Züge, 3–4 Bedrohungen; die Sperrlinie gibt es hier nicht.</p>}
      </Group>
      <Group n={4} title="Stufe und Startwert">
        <Segmented<Difficulty>
          label="Schwierigkeit"
          value={c.difficulty}
          onChange={(difficulty) => set({ difficulty })}
          testId="schwierigkeit"
          options={(["leicht", "normal", "schwer"] as Difficulty[]).map((d) => ({
            value: d,
            label: DIFF_LABEL[d],
            hint: lock({ difficulty: d }) ?? (d === "leicht" ? "Lagebrief stimmt" : d === "normal" ? "1 Angabe falsch" : "2 Angaben falsch"),
          }))}
        />
        <label className="mt-3 block text-xs font-semibold uppercase tracking-wide text-ink2" htmlFor="seed">
          Startwert (gleicher Wert = gleiche Fahrt)
        </label>
        <div className="mt-1 flex gap-2">
          <input
            id="seed"
            value={c.seed}
            maxLength={40}
            onChange={(e) => set({ seed: e.target.value.replace(/[^\p{L}\p{N} _.-]/gu, "") })}
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-rule2 bg-card px-3 font-mono"
          />
          <Button kind="ghost" onClick={() => set({ seed: randomSeed() })}>
            Neu
          </Button>
        </div>
      </Group>
      {blocked && (
        <p className="rounded-lg border-l-4 border-messing bg-inset px-3 py-2 text-sm xl:col-span-2" data-testid="auswahl-gesperrt">
          Diese Auswahl ist noch gesperrt ({blocked}). Mit mehr Erfahrung schaltest du sie frei – oder „Alles freischalten“ in den Einstellungen.
        </p>
      )}
    </>
  );
}

/** Kurze Zusammenfassung der Auswahl („Korvette · Sund · Durchbruch · Normal“). */
export function choiceSummary(c: FreeChoice): string {
  return `${RULES.classes[c.shipClass].name} · ${RULES.theaters[c.theater].name} · ${missionName(fitChoice(c), RULES)} · ${DIFF_LABEL[c.difficulty]}${c.quick ? " · Schnellfahrt" : ""}`;
}

/** Ist die Auswahl für diese Laufbahn spielbar? */
export function choiceLocked(c: FreeChoice, career: Pick<Career, "rank">, alles: boolean): boolean {
  const o = { allesFreischalten: alles };
  const ws: LockWhat[] = [{ ship: c.shipClass }, { theater: c.theater, ship: c.shipClass }, { mission: fitChoice(c) }, { difficulty: c.difficulty }];
  if (c.quick) ws.push({ mode: "schnell" });
  return ws.some((w) => lockHint(career, w, o) !== null);
}
