// Nachbesprechung: Wertung, Gegnersicht Zug für Zug, Kettenverlauf, verräterische Signatur, wahre Lage aller
// Bedrohungen samt Lagebrief-Fehlern und Wetter, Kontakte je Zug mit Wahrscheinlichkeit. Am PC: Wertung links,
// Gegnersicht groß daneben (Karte, rechts Regler und Würfe), Kettenverlauf und der Rest darunter in Spalten. Die
// Handlungen (Neue Fahrt, Nochmal, Teilen, Einreichen) stehen am PC fest unten in der Wertungsspalte.
import { useMemo, useState, type ReactNode } from "react";
import type { CampaignState, GameState } from "../core.ts";
import { AWARDS, RULES, SIG_NAMES, WEATHER_NAMES, buildDebrief, dailyShareText, envLabel, missionName, shareText, threatName } from "../core.ts";
import { findResult } from "../ablage.ts";
import { shareOrCopy } from "../components/start/Bereiche.tsx";
import { GlyphIcon } from "../components/karte/Symbole.tsx";
import { ChainChart } from "../components/ChainChart.tsx";
import { EnemyReplay } from "../components/EnemyReplay.tsx";
import { Button, Card, pct } from "../components/ui.tsx";
import { ShipSide } from "../components/schiffe/Seitenansicht.tsx";
import { useUnitCard } from "../components/Einheitenkarte.tsx";
import { RESTHOEHE, useGroesse, useKopfHoehe } from "../components/layout/Geruest.tsx";

export function DebriefScreen(props: {
  state: GameState;
  campaign: CampaignState | null;
  resultsVer: number;
  onNew: () => void;
  onReplay: () => void;
  onYard: () => void;
  onHome: () => void;
  extra?: (bar: boolean) => ReactNode; // z. B. „Ergebnis einreichen“ (Bestenliste); bar: knapp für die Aktionsleiste
}) {
  const s = props.state;
  const d = buildDebrief(s, RULES);
  const [copied, setCopied] = useState<string | null>(null);
  const good = s.status === "durchbruch";
  const stored = useMemo(() => findResult(s), [s, props.resultsVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = s.daily ? dailyShareText(s, d, RULES) : shareText(s, d, RULES);
  const copy = async () => setCopied(await shareOrCopy(text));
  const awards = stored ? AWARDS.filter((a) => a.check(stored)) : [];
  const [unitCard, openUnit] = useUnitCard();
  const pc = useGroesse() === "pc";
  useKopfHoehe();
  const top = `calc(${RESTHOEHE} - 1.5rem)`; // erste Reihe am PC: genau ein Fenster hoch
  const actions = (
    <>
      {props.campaign ? (
        <Button onClick={props.onYard} testId="zur-werft">
          {props.campaign.status === "werft" ? "Weiter zur Werft" : "Zur Endwertung des Feldzugs"}
        </Button>
      ) : s.daily ? (
        <Button onClick={props.onHome} testId="zum-start">
          Zum Start
        </Button>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button kind="ghost" onClick={props.onReplay} testId="nochmal">
            Gleiche Fahrt nochmal
          </Button>
          <Button onClick={props.onNew} testId="neue-fahrt">
            Neue Fahrt
          </Button>
        </div>
      )}
      <Button kind="ghost" onClick={copy} testId="teilen">
        {copied === "kopiert" ? "Kopiert" : copied === "geteilt" ? "Geteilt" : s.daily ? "Tagesergebnis teilen" : "Ergebnis als Text kopieren"}
      </Button>
      {props.extra?.(pc)}
    </>
  );
  return (
    <div className={`mx-auto grid grid-cols-1 gap-3 p-3 ${pc ? "max-w-[1800px] grid-cols-[minmax(260px,300px)_minmax(0,1fr)] xl:grid-cols-[minmax(280px,340px)_minmax(0,1fr)]" : "max-w-xl md:max-w-3xl"}`} data-testid="nachbesprechung">
      <div className={`min-w-0 ${pc ? "flex flex-col gap-2" : "grid content-start gap-3"}`} style={pc ? { height: top } : undefined}>
        <div className={`grid min-w-0 content-start gap-3 ${pc ? "min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1" : ""}`}>
          <Card>
            <ShipSide cls={s.ship.cls} damage={1 - s.ship.hull / s.ship.hullMax} fire={s.ship.fire} depth={s.ship.depth} className="mb-1 h-auto w-48" />
            <p className="font-mono text-xs text-ink2" data-testid="fahrt-art">
              {s.daily ? `Tagesfahrt ${s.daily} · ` : props.campaign ? "Feldzug · " : ""}
              {missionName(s.mission ?? "durchbruch", RULES)} · {RULES.theaters[s.theater ?? "sund"].name} · {RULES.classes[s.ship.cls].name} · {s.difficulty}
            </p>
            <div className={`font-serif text-3xl font-bold ${good ? "text-moos" : "text-siegel"}`} data-testid="ergebnis" data-status={s.status}>
              {d.title}
            </div>
            {s.status === "verloren" && <p className="text-sm">Der Versorger ist gesunken – der Auftrag ist gescheitert, auch wenn dein Schiff noch schwimmt.</p>}
            {s.escort && (
              <p className="text-sm text-ink2" data-testid="versorger-ende">
                Versorger: Rumpf {Math.max(0, s.escort.hull)}/{s.escort.hullMax}, {s.escort.hits} Treffer
              </p>
            )}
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
          {awards.length > 0 && (
            <Card title="Auszeichnungen dieser Fahrt">
              <ul className="grid gap-1" data-testid="neue-auszeichnungen">
                {awards.map((a) => {
                  const first = stored?.firstAwards.includes(a.key);
                  return (
                    <li key={a.key} className="flex items-start gap-2 text-sm">
                      <span aria-hidden="true" className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-moos text-paper">
                        ★
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="font-semibold">{a.name}</span>
                        {first && <span className="ml-1 rounded bg-brass px-1 text-xs font-semibold text-paper">neu</span>}
                        <span className="block text-xs text-ink2">{a.text}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </div>
        {pc && (
          <div className="grid gap-2 border-t border-rule pt-2" data-testid="nachbesprechung-handlungen">
            {actions}
          </div>
        )}
      </div>
      <EnemyReplay state={s} debrief={d} height={pc ? top : undefined} />
      <div className={`grid min-w-0 content-start gap-3 ${pc ? "col-span-2 grid-cols-2 items-start xl:grid-cols-3" : ""}`}>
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
                  {x.threat.type === "minenfeld" ? `${x.threat.hexes?.length ?? 1} Felder` : `bei ${x.threat.pos.c},${x.threat.pos.r}`}
                  {x.threat.alive ? "" : " · ausgeschaltet"} · {x.contacts} Kontakte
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
                        <span className="font-semibold">{threatName(c)}</span>
                        {c.target === "versorger" ? " (Versorger)" : c.target === "frachter" ? " (Frachter)" : ""}: {c.causes.join(", ")} → {pct(c.prob)}, Wurf {c.roll}/{c.need}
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
        {!pc && actions}
      </div>
    </div>
  );
}
