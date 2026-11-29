// Lageband (Handy): ein schmales Band direkt über der Karte – Kette und die wichtigste Warnung. Ruhig, solange nichts
// los ist; Gefahr farbig und groß. Antippen klappt die volle Lage mit „Was hilft jetzt?“ als Tafel über der Karte auf
// (ebenso der Auftrag über seine Plakette auf der Karte).
import type { ReactNode } from "react";
import type { GameState } from "../../core.ts";
import type { Warning } from "../../lage/hilfe.ts";
import type { SideKnowledge, WarnLevel } from "../../lage/wissen.ts";
import { sideRelevant } from "../../lage/wissen.ts";
import { ChainDots } from "./Aktionsleiste.tsx";
import { LEVEL_LOOK, LEVEL_NAMES, LEVEL_SIGN } from "./Kette.tsx";
export { LEVEL_SIGN };

export type Pop = "lage" | "auftrag" | null;

const RANK: Record<WarnLevel, number> = { hinweis: 0, vorsicht: 1, gefahr: 2, anflug: 3 };

/** Die wichtigste Warnung (Anflug vor Gefahr vor Vorsicht). */
export function topWarning(list: Warning[]): Warning | null {
  return list.reduce<Warning | null>((w, x) => (!w || RANK[x.level] > RANK[w.level] ? x : w), null);
}

/** Die Seite mit dem weitesten bekannten Kettenstand. */
export function worstSide(state: GameState, known: SideKnowledge[]): SideKnowledge | undefined {
  return known.filter((k) => sideRelevant(k, state)).reduce<SideKnowledge | undefined>((w, k) => (!w || k.stage > w.stage ? k : w), undefined);
}

const BAND: Record<WarnLevel | "ruhig", string> = {
  ruhig: "bg-paper text-ink2",
  hinweis: "bg-paper text-ink",
  vorsicht: "bg-inset text-ink",
  gefahr: "bg-siegel-bg text-siegel",
  anflug: "bg-siegel-bg text-siegel",
};

export function LageBand(p: { state: GameState; known: SideKnowledge[]; warnings: Warning[]; pop: Pop; onPop: (p: Pop) => void; badge?: ReactNode }) {
  const top = topWarning(p.warnings);
  const side = worstSide(p.state, p.known);
  const level = top?.level ?? side?.level ?? null;
  const more = p.warnings.length - 1;
  return (
    <div className={`flex min-h-11 items-center gap-1.5 border-b px-1.5 ${level ? LEVEL_LOOK[level].border : "border-rule"} ${BAND[level ?? "ruhig"]}`} data-testid="lageband" data-level={level ?? "ruhig"}>
      <button
        type="button"
        onClick={() => p.onPop(p.pop === "lage" ? null : "lage")}
        aria-expanded={p.pop === "lage"}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-1.5 text-left"
        title="Lage: Kette und Warnungen"
        data-testid="kette"
        aria-label={`Lage: Kette ${side?.stage ?? 0} von 5${top ? `, ${LEVEL_NAMES[top.level]}: ${top.title}` : ", keine Hinweise"}. Antippen für Einzelheiten`}
      >
        <ChainDots k={side} />
        {top ? (
          <span className="flex min-w-0 items-center gap-1" data-testid="warnung-kurz" data-level={top.level}>
            <span className={`shrink-0 rounded px-1 text-xs font-bold leading-5 ${LEVEL_LOOK[top.level].chip}`}>
              <span aria-hidden="true">{LEVEL_SIGN[top.level]} </span>
              {LEVEL_NAMES[top.level]}
            </span>
            <span className={`truncate text-sm ${top.level === "vorsicht" || top.level === "hinweis" ? "font-semibold" : "font-bold"}`}>{top.title}</span>
            {more > 0 && <span className="shrink-0 text-xs font-semibold">+{more}</span>}
          </span>
        ) : (
          <span className="truncate text-xs">{side && side.stage > 0 ? `Kette ${side.stage}/5 · ${side.sure ? "gemeldet" : "vermutet"}` : "keine Hinweise – heißt nicht sicher"}</span>
        )}
      </button>
      {p.badge && <span className="min-w-0 max-w-[46%] shrink">{p.badge}</span>}
    </div>
  );
}

/** Tafel über der Karte (volle Lage oder Auftrag): oben angeheftet, scrollt in sich, „Schließen ✕“. */
export function Tafel(p: { title: string; onClose: () => void; children: ReactNode; testId: string }) {
  return (
    <div className="absolute inset-x-1 top-1 z-40 flex max-h-[calc(100%-0.5rem)] flex-col rounded-xl border border-rule2 bg-paper shadow-xl" role="dialog" aria-label={p.title} data-testid={p.testId}>
      <div className="flex min-h-11 items-center justify-between border-b border-rule px-3">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-ink2">{p.title}</h2>
        <button type="button" onClick={p.onClose} className="min-h-11 px-1 text-sm font-semibold text-see" data-testid="tafel-schliessen">
          Schließen ✕
        </button>
      </div>
      <div className="grid min-h-0 gap-3 overflow-y-auto overscroll-contain p-2">{p.children}</div>
    </div>
  );
}
