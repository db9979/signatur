// „Lehren aus der Fahrt“ (REGELN 19): bis zu drei Lehren nach Wirkung und ein Lob. Jede Lehre springt mit
// „Zug ansehen“ in die Gegnersicht (wahre Lage ist in der Nachbesprechung erlaubt).
import type { Lehre, Lessons } from "../../core.ts";

function zugText(z: number): string {
  return z > 0 ? `Zug ${z}` : "ganze Fahrt";
}

export function LehrenKarte(props: { lessons: Lessons; onJump: (l: Lehre) => void; compact?: boolean }) {
  const { lehren, lob } = props.lessons;
  return (
    <section className="rounded-xl border border-rule bg-card p-3" data-testid="lehren" aria-labelledby="lehren-titel">
      <h2 id="lehren-titel" className={`font-serif font-semibold ${props.compact ? "mb-1 text-base" : "mb-2 text-lg"}`}>
        Lehren aus der Fahrt
      </h2>
      {lehren.length === 0 && <p className="text-sm text-ink2">Nichts, was dich verraten hätte – weiter so.</p>}
      <ol className="grid gap-2">
        {lehren.map((l, i) => (
          <li key={`${l.art}-${i}`} className="rounded-lg border-l-4 border-siegel bg-inset px-2 py-1.5 text-sm" data-testid="lehre" data-art={l.art} data-zug={l.zug}>
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0">
                {!l.text.includes(`Zug ${l.zug}`) && <span className="font-mono text-xs text-ink2">{zugText(l.zug)} · </span>}
                {l.text}
              </p>
              <button
                type="button"
                onClick={() => props.onJump(l)}
                className="-my-1 min-h-11 shrink-0 rounded-lg px-1.5 text-xs font-semibold text-see"
                data-testid="lehre-zug"
                aria-label={`${zugText(l.zug)} in der Gegnersicht ansehen`}
              >
                {l.zug > 0 ? "Zug ansehen ▸" : "Gesamtbild ▸"}
              </button>
            </div>
            <p className="text-xs text-ink2">
              <span className="font-semibold">Besser: </span>
              {l.hilfe}
            </p>
          </li>
        ))}
      </ol>
      <div className="mt-2 flex items-start gap-2 rounded-lg border-l-4 border-moos bg-moos-bg px-2 py-1.5 text-sm" data-testid="lob" data-art={lob.art}>
        <span aria-hidden="true" className="text-moos">
          ★
        </span>
        <p className="min-w-0">
          {lob.text}
          <span className="block text-xs text-ink2">{lob.hilfe}</span>
        </p>
      </div>
    </section>
  );
}
