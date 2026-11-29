// Kette dauerhaft sichtbar: je Gegnerseite die fünf Glieder nach dem Wissen des Spielers, mit Warnstufe.
import type { GameState } from "../../core.ts";
import { fmtBearing } from "../../core.ts";
import type { SideKnowledge, WarnLevel } from "../../lage/wissen.ts";
import { LINKS, sideRelevant } from "../../lage/wissen.ts";

/** Zeichen je Warnstufe (Gefahr nie nur über Farbe). */
export const LEVEL_SIGN: Record<WarnLevel, string> = { hinweis: "·", vorsicht: "!", gefahr: "▲", anflug: "✸" };

export const LEVEL_NAMES: Record<WarnLevel, string> = { hinweis: "Hinweis", vorsicht: "Vorsicht", gefahr: "Gefahr", anflug: "Anflug" };

export const LEVEL_LOOK: Record<WarnLevel, { chip: string; fill: string; border: string }> = {
  hinweis: { chip: "border border-rule2 bg-track text-ink", fill: "bg-ink2", border: "border-rule2" },
  vorsicht: { chip: "bg-messing text-paper", fill: "bg-brass", border: "border-brass" },
  gefahr: { chip: "bg-siegel text-paper", fill: "bg-siegel", border: "border-siegel" },
  anflug: { chip: "bg-[var(--sg-anflug-chip)] text-white sg-puls", fill: "bg-[var(--sg-anflug)]", border: "border-[var(--sg-anflug)]" },
};

function Row({ k }: { k: SideKnowledge }) {
  const look = k.level ? LEVEL_LOOK[k.level] : null;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 @[22rem]:grid-cols-[3.6rem_minmax(0,1fr)_auto]" data-testid={`kette-${k.side}`} data-stand={k.stage} data-sicher={k.sure ? "1" : "0"}>
      <div className="text-sm font-semibold leading-tight">{k.name}</div>
      <ol className="order-3 col-span-2 grid grid-cols-5 gap-0.5 @[22rem]:order-2 @[22rem]:col-span-1" aria-label={`Kette ${k.name}: ${k.stage ? LINKS[k.stage - 1] : "nichts bekannt"}${k.sure ? "" : k.stage ? ", vermutet" : ""}`}>
        {LINKS.map((name, i) => {
          const on = i < k.stage;
          const cur = i === k.stage - 1;
          return (
            <li key={name} className="min-w-0" aria-hidden="true">
              <div
                className={`h-2 rounded-sm ${on ? (look?.fill ?? "bg-see") : "bg-track"} ${on && !k.sure ? "opacity-60" : ""} ${cur ? "ring-1 ring-ink/40" : ""}`}
                style={on && !k.sure ? { backgroundImage: "repeating-linear-gradient(45deg, transparent 0 3px, rgba(255,255,255,.45) 3px 5px)" } : undefined}
              />
              <div className={`mt-0.5 hidden truncate text-center text-xs leading-none @[26rem]:block ${cur ? "font-semibold text-ink" : "text-ink2"}`}>{name}</div>
            </li>
          );
        })}
      </ol>
      <div className="order-4 col-span-2 text-xs leading-tight @[26rem]:hidden @[22rem]:col-span-3" data-testid="kette-stufe">
        Stufe: <span className="font-semibold">{k.stage ? LINKS[k.stage - 1] : "nichts bekannt"}</span>
        {k.stage > 0 && !k.sure ? " (vermutet)" : ""}
        {k.soft ? " – nur getastet" : ""}
      </div>
      <div className="order-2 flex min-w-[4.5rem] flex-col items-end @[22rem]:order-3">
        {k.level ? (
          <span className={`rounded px-1.5 text-xs font-semibold leading-5 ${look?.chip ?? ""}`} data-testid="warnstufe" data-level={k.level}>
            <span aria-hidden="true">{LEVEL_SIGN[k.level]} </span>
            {LEVEL_NAMES[k.level]}
          </span>
        ) : (
          <span className="text-xs text-ink2" aria-hidden="true">
            –
          </span>
        )}
        <span className="text-xs leading-tight text-ink2">
          {k.stage > 0 ? (k.sure ? (k.bearing !== null ? `Peilung ${fmtBearing(k.bearing)}` : "gemeldet") : "vermutet") : "keine Hinweise"}
        </span>
      </div>
    </div>
  );
}

export function ChainPanel({ state, known, testId = "kette" }: { state: GameState; known: SideKnowledge[]; testId?: string }) {
  const rows = known.filter((k) => sideRelevant(k, state));
  return (
    <section className="@container grid gap-1.5" data-testid={testId} aria-label="Kette des Gegners">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-ink2">Kette des Gegners – was du weißt</h2>
      </div>
      {rows.map((k) => (
        <Row key={k.side} k={k} />
      ))}
    </section>
  );
}
