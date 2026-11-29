// Nachbesprechung (REGELN 21): eigene Waffeneinsätze und ihre Folgen – Treffer, gebrochenes Glied, wie weit die Küste
// danach kam und ob Angriffe folgten. „Zug ansehen“ springt in die Gegnersicht.
import type { Debrief, Hex } from "../../core.ts";
import { CHAIN_NAMES, WAFFEN_NAMEN } from "../../core.ts";
import { Card } from "../ui.tsx";

export function Waffeneinsatz(p: { d: Debrief; onJump: (turn: number, hex?: Hex) => void }) {
  const list = p.d.waffen ?? [];
  if (!list.length) return null;
  return (
    <Card title="Eigene Waffen und ihre Folgen">
      <ul className="grid gap-1.5 text-sm" data-testid="waffen-folgen">
        {list.map((w, i) => {
          const teuer = w.einschlaege > 0 || (w.maxKette >= 3 && w.maxKette > w.kette.vorher);
          return (
            <li key={i} className={`rounded border-l-4 px-2 py-1 ${teuer ? "border-siegel bg-siegel-bg" : "border-moos bg-moos-bg"}`} data-testid="waffe-folge">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="font-semibold">
                  Zug {w.zug}: {w.detonation ? "Eigene Mine zündete" : w.art === "mine" ? "Mine gelegt" : WAFFEN_NAMEN[w.art]}
                  {w.zielName && !w.detonation && w.art !== "mine" ? ` auf ${w.zielName}` : ""}
                </span>
                <button type="button" onClick={() => p.onJump(w.zug, w.at)} className="min-h-9 text-xs text-ink2 underline">
                  Zug ansehen
                </button>
              </div>
              <p className="text-xs">{w.folge}</p>
              {w.sig.length > 0 && <p className="text-xs text-ink2">Verriet dich: {w.sig.map((x) => `${x.sig === "ir" ? "IR" : x.sig[0]?.toUpperCase() + x.sig.slice(1)} +${x.delta}`).join(", ")} · Küste danach höchstens {CHAIN_NAMES[w.maxKette]}.</p>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
