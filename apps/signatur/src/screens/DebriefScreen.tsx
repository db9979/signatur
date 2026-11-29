// Nachbesprechung: wahre Lage, Kontakte je Zug mit Ursache und Wahrscheinlichkeit, Kettenverlauf, verräterische
// Signatur, Wertung.
import { useState } from "react";
import type { GameState } from "../core.ts";
import { RULES, SIG_NAMES, THREAT_NAMES, buildDebrief, shareText } from "../core.ts";
import { ChainChart } from "../components/ChainChart.tsx";
import { HexMap, MAP_SYMBOLS } from "../components/HexMap.tsx";
import { Button, Card, pct } from "../components/ui.tsx";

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
        </Card>
        <div className="overflow-hidden rounded-xl border border-rule">
          <HexMap state={s} truth label="Karte aus Gegnersicht: wahre Orte der Bedrohungen, dein Weg und alle Kontakte" />
        </div>
        <p className="px-1 text-xs text-ink2">
          Kästchen: wahre Orte ({Object.entries(MAP_SYMBOLS).map(([t, sym]) => `${sym} ${THREAT_NAMES[t as keyof typeof THREAT_NAMES]}`).join(", ")}).
          Zahlen: dein Standort je Zug, rot = in diesem Zug gefunden. Rote Linien: erfolgreiche Kontakte.
        </p>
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
        <Card title="Kontakte je Zug">
          <ol className="grid gap-2 text-sm" data-testid="kontakte">
            {d.contactsByTurn.map((t) => (
              <li key={t.turn}>
                <div className="font-semibold">Zug {t.turn}</div>
                {t.contacts.length === 0 ? (
                  <div className="text-ink2">Kein Sensor hatte dich in Reichweite.</div>
                ) : (
                  <ul className="grid gap-0.5">
                    {t.contacts.map((c, i) => (
                      <li key={i} className={c.hit ? "text-siegel" : "text-ink2"}>
                        <span className="font-semibold">{THREAT_NAMES[c.type]}</span>: {c.causes.join(", ")} → {pct(c.prob)}, Wurf {c.roll}/{c.need}
                        {c.hit ? " – Kontakt" : " – nichts"}
                      </li>
                    ))}
                  </ul>
                )}
                {s.log[t.turn - 1]?.attacks.map((a, i) => (
                  <div key={i} className="mt-0.5 rounded border-l-4 border-siegel bg-siegel-bg px-2 py-0.5 text-xs">
                    {a.lines.join(" ")}
                  </div>
                ))}
              </li>
            ))}
          </ol>
        </Card>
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
