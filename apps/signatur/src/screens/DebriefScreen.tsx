// Nachbesprechung: Wertung, Gegnersicht Zug für Zug, Kettenverlauf, verräterische Signatur, wahre Lage aller
// Bedrohungen samt Lagebrief-Fehlern und Wetter, Kontakte je Zug mit Wahrscheinlichkeit.
import { useState } from "react";
import type { GameState } from "../core.ts";
import { RULES, SIG_NAMES, THREAT_NAMES, WEATHER_NAMES, buildDebrief, envLabel, shareText } from "../core.ts";
import { ChainChart } from "../components/ChainChart.tsx";
import { EnemyReplay } from "../components/EnemyReplay.tsx";
import { MAP_SYMBOLS } from "../components/mapGeom.ts";
import { Button, Card, pct } from "../components/ui.tsx";
import { ShipSide } from "../components/schiffe/Seitenansicht.tsx";

export function DebriefScreen(props: { state: GameState; onNew: () => void; onReplay: () => void }) {
  const s = props.state;
  const d = buildDebrief(s, RULES);
  const [copied, setCopied] = useState(false);
  const good = s.status === "durchbruch";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareText(s, d));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="mx-auto grid grid-cols-1 max-w-6xl gap-3 p-3 lg:grid-cols-[minmax(0,480px)_1fr]" data-testid="nachbesprechung">
      <div className="grid min-w-0 content-start gap-3">
        <Card>
          <ShipSide cls={s.ship.cls} damage={1 - s.ship.hull / s.ship.hullMax} fire={s.ship.fire} className="mb-1 h-auto w-48" />
          <div className={`font-serif text-3xl font-bold ${good ? "text-moos" : "text-siegel"}`}>{d.title}</div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="rounded-lg border border-rule2 px-2 py-0.5 font-semibold" data-testid="rang">
              Rang: {d.rank}
            </span>
            <span className="font-mono text-2xl font-semibold" data-testid="punkte">
              {d.total} Punkte
            </span>
          </div>
          <table className="mt-2 w-full text-sm">
            <tbody>
              {d.score.map((r) => (
                <tr key={r.label} className="border-t border-rule">
                  <td className="py-0.5">{r.label}</td>
                  <td className="py-0.5 text-right font-mono">{r.points > 0 ? `+${r.points}` : r.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-ink2">
            Ausrüstung: {s.ship.equipment.length ? s.ship.equipment.map((k) => RULES.equipment.items[k].name).join(", ") : "keine"}
          </p>
        </Card>
        <EnemyReplay state={s} debrief={d} />
      </div>
      <div className="grid min-w-0 content-start gap-3">
        <Card title="Kettenverlauf">
          <ChainChart series={d.chains} />
        </Card>
        <Card title="Welche Signatur hat dich verraten?">
          {d.sigShares.length === 0 ? (
            <p className="text-sm">Kein einziger Kontakt – du warst ein Schatten.</p>
          ) : (
            <div className="grid gap-1" data-testid="verraeter">
              {d.sigShares.map((x) => (
                <div key={x.sig} className="grid grid-cols-[6rem_1fr_3rem] items-center gap-2 text-sm">
                  <span className="font-semibold">{SIG_NAMES[x.sig]}</span>
                  <div className="h-3 rounded-sm bg-track">
                    <div className="h-3 rounded-sm bg-siegel" style={{ width: `${Math.round(x.share * 100)}%` }} />
                  </div>
                  <span className="text-right font-mono">{pct(x.share)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card title="Wahre Lage">
          <ul className="grid gap-1 text-sm" data-testid="wahre-lage">
            {d.truth.map((x) => (
              <li key={x.threat.id} className="flex flex-wrap items-baseline gap-x-2">
                <span className="inline-block w-5 rounded bg-siegel text-center font-mono text-xs font-bold text-white">{MAP_SYMBOLS[x.threat.type]}</span>
                <span className="font-semibold">{THREAT_NAMES[x.threat.type]}</span>
                <span className="text-ink2">
                  {x.threat.type === "minenfeld" ? `${x.threat.hexes?.length ?? 1} Felder` : `bei ${x.threat.pos.c},${x.threat.pos.r}`}
                  {x.threat.alive ? "" : " · ausgeschaltet"} · {x.contacts} Kontakte
                </span>
                {!x.inBrief && <span className="rounded border border-warn px-1 text-xs text-warn">fehlte im Lagebrief</span>}
              </li>
            ))}
            {d.phantoms.map((p, i) => (
              <li key={`p${i}`} className="flex flex-wrap items-baseline gap-x-2 text-ink2">
                <span className="inline-block w-5 rounded border border-rule2 text-center font-mono text-xs">{MAP_SYMBOLS[p.type]}</span>
                <span className="line-through">{THREAT_NAMES[p.type]}</span>
                <span className="rounded border border-warn px-1 text-xs text-warn">stand im Lagebrief, gab es nicht</span>
              </li>
            ))}
          </ul>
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
        <details className="rounded-xl border border-rule bg-card p-3">
          <summary className="cursor-pointer font-serif text-lg font-semibold">Alle Kontakte je Zug</summary>
          <ol className="mt-2 grid gap-2 text-sm" data-testid="kontakte">
            {d.contactsByTurn.map((t) => (
              <li key={t.turn}>
                <div className="font-semibold">
                  Zug {t.turn} <span className="font-normal text-ink2">({WEATHER_NAMES[s.log[t.turn - 1]?.env.weather ?? "klar"]})</span>
                </div>
                {t.contacts.length === 0 ? (
                  <div className="text-ink2">Kein Sensor hatte dich in Reichweite.</div>
                ) : (
                  <ul className="grid gap-0.5">
                    {t.contacts.map((c, i) => (
                      <li key={i} className={c.hit ? "text-siegel" : "text-ink2"}>
                        <span className="font-semibold">{THREAT_NAMES[c.type]}</span>: {c.causes.join(", ")} → {pct(c.prob)}, Wurf {c.roll}/{c.need}
                        {c.hit ? " – Kontakt" : " – nichts"}
                        {c.falseReport ? " (Fehlmeldung)" : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </details>
        <div className="grid grid-cols-2 gap-2">
          <Button kind="ghost" onClick={props.onReplay} testId="nochmal">
            Gleiche Fahrt nochmal
          </Button>
          <Button onClick={props.onNew} testId="neue-fahrt">
            Neue Fahrt
          </Button>
        </div>
        <Button kind="ghost" onClick={copy}>
          {copied ? "Kopiert" : "Ergebnis als Text kopieren"}
        </Button>
      </div>
    </div>
  );
}
