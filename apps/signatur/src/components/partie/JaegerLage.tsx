// Lage der Küste aus Sicht des Jägers: Kette je Seite (mit vermutetem Ort und letzter Meldung), Kontakte der letzten
// Züge mit Unsicherheit und das Meldungsbuch. Nur eigenes Wissen – der wahre Ort des Schiffs kommt hier nie vor.
import type { JaegerSicht } from "../../core.ts";
import { CHAIN_NAMES, PARTIE } from "../../core.ts";

export function JaegerLage({ sicht: js }: { sicht: JaegerSicht }) {
  const recent = js.kontakte.filter((k) => js.zug - 1 - k.zug <= 2).slice().reverse();
  return (
    <section className="grid gap-2" aria-label="Kette und Kontakte" data-testid="jaeger-lage">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-ink2">Kette je Seite</h2>
      {js.seiten.length === 0 && <p className="text-sm text-ink2">Keine Seite mit Sensoren aufgestellt.</p>}
      {js.seiten.map((s) => (
        <div key={s.id} className="rounded-lg border border-rule bg-card px-2.5 py-1.5" data-testid={`kette-${s.id}`}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-semibold">{s.name}</span>
            <span className={`font-mono text-sm ${s.kette >= 4 ? "font-bold text-siegel" : ""}`}>
              {s.kette} · {s.ketteName}
            </span>
          </div>
          <div className="mt-1 flex gap-0.5" aria-hidden="true">
            {CHAIN_NAMES.slice(1).map((n, i) => (
              <span key={n} className={`h-1.5 flex-1 rounded-full ${i < s.kette ? (s.kette >= 4 ? "bg-siegel" : "bg-messing") : "bg-track"}`} />
            ))}
          </div>
          <p className="mt-1 text-xs text-ink2">
            {s.vermutet ? `Vermuteter Ort ${s.vermutet.pos.c},${s.vermutet.pos.r}${s.vermutet.alter > 0 ? ` (Spur ${s.vermutet.alter} ${s.vermutet.alter === 1 ? "Zug" : "Züge"} alt)` : ""}.` : "Kein vermuteter Ort."}
            {s.meldung ? ` Meldung aus Zug ${s.meldung.zug}.` : ""}
            {s.feuerErlaubt ? " Feuerlösung steht." : ""}
          </p>
        </div>
      ))}
      <h2 className="mt-1 text-xs font-semibold uppercase tracking-wide text-ink2">Kontakte (letzte 3 Züge)</h2>
      {recent.length === 0 ? (
        <p className="text-sm text-ink2">Keine Kontakte.</p>
      ) : (
        <ul className="grid gap-1 text-sm" data-testid="kontakte">
          {recent.map((k, i) => (
            <li key={i} className="flex items-baseline justify-between gap-2 border-b border-rule pb-0.5">
              <span>
                <span className="font-mono text-xs text-ink2">Z{k.zug}</span> {k.name}
              </span>
              <span className={k.unsicher ? "text-ink2" : "font-semibold"}>
                {k.art === "peilung" ? `Peilung ${String(k.peilung).padStart(3, "0")}° (±${PARTIE.fehlerPeilung}°)` : k.art === "meldung" ? `Meldung ${k.pos?.c},${k.pos?.r} – unsicher` : `Ortung ${k.pos?.c},${k.pos?.r}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function JaegerMeldungen({ sicht: js }: { sicht: JaegerSicht }) {
  const list = js.meldungen.slice().reverse().slice(0, 30);
  return (
    <section className="grid gap-1" aria-label="Meldungen" data-testid="jaeger-meldungen">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-ink2">Meldungen</h2>
      {list.length === 0 ? (
        <p className="text-sm text-ink2">Noch keine Meldungen. Die Küste wartet.</p>
      ) : (
        <ol className="grid gap-0.5 text-sm">
          {list.map((m, i) => (
            <li key={i} className={m.stufe === "gefahr" ? "text-siegel" : m.stufe === "vorsicht" ? "font-semibold" : ""}>
              <span className="font-mono text-xs text-ink2">Z{m.zug}</span> {m.text}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
