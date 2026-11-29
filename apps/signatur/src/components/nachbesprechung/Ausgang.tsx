// Bausteine der Wertung in der Nachbesprechung: Rang (nur bei Erfolg) bzw. Ausgang, „Versenkt durch …“,
// Erfahrung der Laufbahn mit Beförderung, Nebenziele und Ereignisse der Fahrt.
import type { Debrief, Ereignis, SideGoalResult, SunkBy } from "../../core.ts";
import { CHAIN_NAMES } from "../../core.ts";
import { fmtXp, type Gewinn } from "../../laufbahn.ts";

/** Einzahl/Mehrzahl: „1 Kontakt“, „2 Kontakte“. */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

const OUTCOME: Record<string, string> = { versenkt: "Versenkt", zeit: "Zu spät", verloren: "Versorger verloren" };

/** Rang-Plakette bei Erfolg, sonst nur der Ausgang (ohne Plakette). testid bleibt „rang“. */
export function RangOderAusgang({ d, good }: { d: Debrief; good: boolean }) {
  if (good)
    return (
      <span className="rounded-lg border border-rule2 px-2 py-0.5 font-semibold" data-testid="rang" data-rang={d.rank}>
        Rang: {d.rank}
      </span>
    );
  return (
    <span className="font-semibold text-siegel" data-testid="rang" data-rang={d.rank}>
      Ausgang: {OUTCOME[d.status] ?? d.rank}
    </span>
  );
}

export function sunkText(v: SunkBy): string {
  const chain = v.kette > 0 ? ` (Kette ${v.kette} – ${CHAIN_NAMES[v.kette] ?? ""})` : v.art === "mine" ? " (Mine, ohne Kette)" : "";
  return `Versenkt durch: ${v.quelle}, Zug ${v.zug}${chain}`;
}

export function VersenktDurch({ v, onShow }: { v: SunkBy; onShow: () => void }) {
  return (
    <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 rounded-lg border-l-4 border-siegel bg-siegel-bg px-2 py-1 text-sm" data-testid="versenkt-durch">
      <span className="min-w-0 font-semibold">{sunkText(v)}</span>
      <button type="button" onClick={onShow} className="-my-1 min-h-11 shrink-0 rounded-lg px-1.5 text-xs font-semibold text-see" data-testid="versenkt-ansehen">
        Treffer ansehen ▸
      </button>
    </div>
  );
}

/** „+1 240 Erfahrung“ und ggf. „Beförderung: Leutnant zur See!“. */
export function ErfahrungZeile({ g }: { g: Gewinn }) {
  return (
    <div className="mt-2 rounded-lg border border-brass bg-inset px-2 py-1 text-sm" data-testid="erfahrung">
      {g.locked ? (
        <span className="text-ink2">Keine Erfahrung: mit „Alles freischalten“ gespielt, für deinen Dienstgrad noch gesperrt.</span>
      ) : (
        <span className="font-semibold">+{fmtXp(g.xp)} Erfahrung</span>
      )}
      {g.promoted && (
        <span className="block font-serif text-base font-semibold text-moos" data-testid="befoerderung">
          Beförderung: {g.promoted.name}!
        </span>
      )}
    </div>
  );
}

/** Nebenziele und Notrufe mit ✓/✗ und Bonus, dazu die übrigen Ereignisse der Fahrt (auch nicht angekündigte). */
export function Nebenziele({ goals, events, sunk }: { goals: SideGoalResult[]; events: Ereignis[]; sunk: boolean }) {
  const other = events.filter((e) => e.art !== "nebenziel" && e.art !== "notruf");
  if (!goals.length && !other.length) return null;
  return (
    <div className="mt-2" data-testid="nebenziele">
      <div className="text-xs font-semibold uppercase tracking-wide text-ink2">Nebenziele und Ereignisse</div>
      <ul className="grid gap-0.5 text-sm">
        {goals.map((g) => (
          <li key={g.id} className="flex items-baseline justify-between gap-2" data-testid="nebenziel" data-ok={g.ok ? "1" : "0"}>
            <span className="min-w-0">
              <span aria-hidden="true" className={g.ok ? "text-moos" : "text-siegel"}>
                {g.ok ? "✓ " : "✗ "}
              </span>
              <span className="sr-only">{g.ok ? "erfüllt: " : "nicht erfüllt: "}</span>
              {g.art === "notruf" ? "Notruf: " : ""}
              {g.titel}
            </span>
            <span className="shrink-0 font-mono text-xs">{g.ok ? (sunk ? "gesunken – kein Bonus" : `+${g.bonus}`) : `(+${g.bonus})`}</span>
          </li>
        ))}
        {other.map((e) => (
          <li key={e.id} className="text-ink2">
            Zug {e.wirksam}: {e.titel}
            {!e.bekannt && " – nicht mehr angekündigt"}
          </li>
        ))}
      </ul>
    </div>
  );
}
