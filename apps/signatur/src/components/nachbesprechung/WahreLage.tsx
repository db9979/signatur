// Wahre Lage (nur Nachbesprechung) ohne Feldkoordinaten: Peilung und Entfernung vom Start, Kontakte, Lagebrief-
// Fehler, Wetterverlauf. Dazu „Welche Signatur hat dich verraten?“ mit Texten nach Ausgang.
import type { Debrief, GameState } from "../../core.ts";
import { SIG_NAMES, bearing, dist, envLabel, fmtBearing, threatName } from "../../core.ts";
import { GlyphIcon } from "../karte/Symbole.tsx";
import { Card, pct } from "../ui.tsx";
import { useUnitCard } from "../Einheitenkarte.tsx";
import { plural } from "./Ausgang.tsx";

export function WahreLage({ s, d }: { s: GameState; d: Debrief }) {
  const [unitCard, openUnit] = useUnitCard();
  const where = (t: (typeof d.truth)[number]["threat"]) => {
    if (t.type === "minenfeld") return plural(t.hexes?.length ?? 1, "Feld", "Felder");
    const n = dist(s.map.start, t.pos);
    return n === 0 ? "am Start" : `${fmtBearing(bearing(s.map.start, t.pos))}°, ${n} Hex vom Start`;
  };
  return (
    <Card title="Wahre Lage">
      <ul className="grid gap-1 text-sm" data-testid="wahre-lage">
        {d.truth.map((x) => (
          <li key={x.threat.id} className="flex flex-wrap items-baseline gap-x-2">
            <button
              type="button"
              onClick={() => openUnit(x.threat.variant ?? x.threat.type)}
              className="-my-1 inline-flex h-9 w-9 shrink-0 items-center justify-center self-center rounded-lg hover:bg-inset"
              aria-label={`${threatName(x.threat)}: Bildkarte öffnen`}
              data-testid="einheit-info"
            >
              <GlyphIcon kind={x.threat.type} variant={x.threat.variant} look="wahr" className="h-8 w-8" />
            </button>
            <span className="font-semibold">{threatName(x.threat)}</span>
            <span className="text-ink2">
              {where(x.threat)}
              {x.threat.alive ? "" : " · ausgeschaltet"} · {plural(x.contacts, "Kontakt", "Kontakte")}
            </span>
            {!x.inBrief && <span className="rounded border border-warn px-1 text-xs text-warn">fehlte im Lagebrief</span>}
          </li>
        ))}
        {d.phantoms.map((p, i) => (
          <li key={`p${i}`} className="flex flex-wrap items-baseline gap-x-2 text-ink2">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center self-center">
              <GlyphIcon kind={p.type} look="vermutet" className="h-8 w-8" />
            </span>
            <span className="line-through">{threatName(p)}</span>
            <span className="rounded border border-warn px-1 text-xs text-warn">stand im Lagebrief, gab es nicht</span>
          </li>
        ))}
      </ul>
      {unitCard}
      {s.briefErrors.length === 0 && <p className="mt-1 text-xs text-ink2">Der Lagebrief war vollständig richtig.</p>}
      <div className="mt-2 text-xs font-semibold uppercase tracking-wide text-ink2">Wetter</div>
      <ul className="text-sm" data-testid="wetter-verlauf">
        {d.envPlan.map((p) => (
          <li key={p.from}>
            ab Zug {p.from}: {envLabel(p)}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-ink2">Vorhersage war: {s.forecast.slice(1).join(" ") || "–"}</p>
    </Card>
  );
}

/** Text, wenn keine Signatur verraten hat – passend zum Ausgang (nie „Schatten“ bei Untergang oder Scheitern). */
function noContactText(s: GameState, d: Debrief): string {
  if (s.status === "durchbruch") return "Kein einziger Kontakt – du warst ein Schatten.";
  if (s.status === "versenkt") return `Keine Sensor-Kontakte – der Untergang kam durch ${d.versenktDurch?.quelle ?? "einen Treffer"}.`;
  if (s.status === "zeit") return "Keine Sensor-Kontakte – gescheitert ist die Fahrt an der Zeit.";
  if (s.status === "verloren") return "Keine Sensor-Kontakte bei dir – der Versorger ging trotzdem verloren.";
  return "Keine Sensor-Kontakte.";
}

export function Verraeter({ s, d }: { s: GameState; d: Debrief }) {
  const total = d.sigShares.reduce((a, x) => a + x.count, 0);
  const mines = d.mines.filter((m) => m.hit).length;
  return (
    <Card title="Welche Signatur hat dich verraten?">
      {d.sigShares.length === 0 ? (
        <p className="text-sm" data-testid="kein-kontakt">
          {noContactText(s, d)}
        </p>
      ) : (
        <>
          <p className="mb-1 text-sm text-ink2" data-testid="kontakte-gesamt">
            {plural(total, "Kontakt", "Kontakte")}
            {mines > 0 ? `, davon ${plural(mines, "Minentreffer", "Minentreffer")}` : ""}
          </p>
          <div className="grid gap-1" data-testid="verraeter">
            {d.sigShares.map((x) => (
              <div key={x.sig} className="grid grid-cols-[6rem_1fr_3rem] items-center gap-2 text-sm" title={plural(x.count, "Kontakt", "Kontakte")}>
                <span className="font-semibold">{SIG_NAMES[x.sig]}</span>
                <div className="h-3 rounded-sm bg-track">
                  <div className="h-3 rounded-sm bg-siegel" style={{ width: `${Math.round(x.share * 100)}%` }} />
                </div>
                <span className="text-right font-mono">{pct(x.share)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}
