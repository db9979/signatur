// Nachbesprechung: Lehren aus der Fahrt, Wertung (Rang nur bei Erfolg, sonst Ausgang; „Versenkt durch …“), Erfahrung
// der Laufbahn, Nebenziele, Gegnersicht Zug für Zug, Kettenverlauf, verräterische Signatur, wahre Lage aller
// Bedrohungen samt Lagebrief-Fehlern und Wetter, Kontakte je Zug mit Wahrscheinlichkeit. Am PC: Wertung links,
// Gegnersicht groß daneben (Karte, rechts Lehren, Regler und Würfe), der Rest darunter in Spalten. Die Handlungen
// stehen am PC fest unten in der Wertungsspalte (Primäraktion rechts). Versenkt: die Gegnersicht beginnt beim
// tödlichen Treffer und spielt ihn ab.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { CampaignState, GameState, Lehre } from "../core.ts";
import { AWARDS, RULES, WEATHER_NAMES, buildDebrief, dailyShareText, lessonsFor, missionName, shareText, sideGoalResults, sunkBy, threatName, turnsOf } from "../core.ts";
import { findResult, loadResults } from "../ablage.ts";
import { careerGain, loadLaufbahn, saveLaufbahn } from "../laufbahn.ts";
import { shareOrCopy } from "../components/start/Bereiche.tsx";
import { ChainChart } from "../components/ChainChart.tsx";
import { EnemyReplay, type ReplayJump } from "../components/EnemyReplay.tsx";
import { Button, Card, pct } from "../components/ui.tsx";
import { ShipSide } from "../components/schiffe/Seitenansicht.tsx";
import { RESTHOEHE, useGroesse, useKopfHoehe } from "../components/layout/Geruest.tsx";
import { LehrenKarte } from "../components/nachbesprechung/Lehren.tsx";
import { ErfahrungZeile, Nebenziele, RangOderAusgang, VersenktDurch } from "../components/nachbesprechung/Ausgang.tsx";
import { Verraeter, WahreLage } from "../components/nachbesprechung/WahreLage.tsx";
import { Waffeneinsatz } from "../components/nachbesprechung/Waffeneinsatz.tsx";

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
  const d = useMemo(() => buildDebrief(s, RULES), [s]);
  const lessons = useMemo(() => lessonsFor(s, RULES), [s]);
  const sunk = d.versenktDurch ?? sunkBy(s);
  const goals = d.sideGoals ?? sideGoalResults(s, RULES);
  const [copied, setCopied] = useState<string | null>(null);
  const [jump, setJump] = useState<ReplayJump | undefined>(undefined);
  const good = s.status === "durchbruch";
  const stored = useMemo(() => findResult(s), [s, props.resultsVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const gain = useMemo(() => {
    if (!stored) return null;
    const all = loadResults();
    return careerGain(all, all.findIndex((r) => r.id === stored.id));
  }, [stored]);
  useEffect(() => {
    // Beförderung gesehen (für Hinweise auf der Startseite)
    if (!gain?.promoted) return;
    const l = loadLaufbahn();
    if ((l.gesehenRang ?? -1) < gain.promoted.index) saveLaufbahn({ ...l, gesehenRang: gain.promoted.index });
  }, [gain]);
  const text = s.daily ? dailyShareText(s, d, RULES) : shareText(s, d, RULES);
  const copy = async () => setCopied(await shareOrCopy(text));
  const awards = stored ? AWARDS.filter((a) => a.check(stored)) : [];
  const pc = useGroesse() === "pc";
  useKopfHoehe();
  const top = `calc(${RESTHOEHE} - 1.5rem)`; // erste Reihe am PC: genau ein Fenster hoch
  const show = (turn: number, hex?: Lehre["hex"]) => setJump((j) => ({ turn, hex, n: (j?.n ?? 0) + 1 }));
  const lehren = <LehrenKarte lessons={lessons} onJump={(l) => show(l.zug, l.hex)} compact={pc} />;
  const shareLabel = copied === "kopiert" ? "Kopiert" : copied === "geteilt" ? "Geteilt" : s.daily ? "Tagesergebnis teilen" : "Ergebnis als Text kopieren";
  const share = (
    <Button kind="ghost" onClick={copy} testId="teilen">
      {shareLabel}
    </Button>
  );
  const home = (primary: boolean) => (
    <Button kind={primary ? "primary" : "ghost"} onClick={props.onHome} testId="zum-start">
      Zum Start
    </Button>
  );
  const actions = (
    <>
      {props.campaign ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            {home(false)}
            <Button onClick={props.onYard} testId="zur-werft">
              {props.campaign.status === "werft" ? "Weiter zur Werft" : "Zur Endwertung"}
            </Button>
          </div>
          {share}
        </>
      ) : s.daily ? (
        <div className="grid grid-cols-2 gap-2">
          {share}
          {home(true)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Button kind="ghost" onClick={props.onReplay} testId="nochmal">
              Gleiche Fahrt nochmal
            </Button>
            <Button onClick={props.onNew} testId="neue-fahrt">
              Neue Fahrt
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {home(false)}
            {share}
          </div>
        </>
      )}
      {props.extra?.(pc)}
    </>
  );
  return (
    <div className={`mx-auto grid grid-cols-1 gap-3 p-3 ${pc ? "max-w-[1800px] grid-cols-[minmax(260px,300px)_minmax(0,1fr)] xl:grid-cols-[minmax(280px,340px)_minmax(0,1fr)]" : "max-w-xl md:max-w-3xl"}`} data-testid="nachbesprechung">
      <div className={`min-w-0 ${pc ? "flex flex-col gap-2" : "grid content-start gap-3"}`} style={pc ? { height: top } : undefined}>
        <div className={`grid min-w-0 content-start gap-3 ${pc ? "min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1" : ""}`}>
          {!pc && lehren}
          <Card>
            <ShipSide cls={s.ship.cls} damage={1 - s.ship.hull / s.ship.hullMax} fire={s.ship.fire} depth={s.ship.depth} className="mb-1 h-auto w-48" />
            <p className="font-mono text-xs text-ink2" data-testid="fahrt-art">
              {s.daily ? `Tagesfahrt ${s.daily} · ` : props.campaign ? "Feldzug · " : ""}
              {missionName(s.mission ?? "durchbruch", RULES)} · {RULES.theaters[s.theater ?? "sund"].name} · {RULES.classes[s.ship.cls].name} · {s.difficulty}
            </p>
            <div className={`font-serif text-3xl font-bold ${good ? "text-moos" : "text-siegel"}`} data-testid="ergebnis" data-status={s.status}>
              {d.title}
            </div>
            {sunk && <VersenktDurch v={sunk} onShow={() => show(sunk.zug)} />}
            {s.status === "verloren" && <p className="text-sm">Der Versorger ist gesunken – der Auftrag ist gescheitert, auch wenn dein Schiff noch schwimmt.</p>}
            {s.escort && (
              <p className="text-sm text-ink2" data-testid="versorger-ende">
                Versorger: Rumpf {Math.max(0, s.escort.hull)}/{s.escort.hullMax}, {s.escort.hits} Treffer
              </p>
            )}
            <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <RangOderAusgang d={d} good={good} />
              <span className="font-mono text-2xl font-semibold" data-testid="punkte">
                {d.total} {Math.abs(d.total) === 1 ? "Punkt" : "Punkte"}
              </span>
            </div>
            {gain && (gain.xp > 0 || gain.locked || gain.promoted) && <ErfahrungZeile g={gain} />}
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
            <Nebenziele goals={goals} events={d.events ?? []} sunk={s.status === "versenkt"} />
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
      <EnemyReplay state={s} debrief={d} height={pc ? top : undefined} jump={jump} start={sunk?.zug} lead={pc ? lehren : undefined} />
      <div className={`grid min-w-0 content-start gap-3 ${pc ? "col-span-2 grid-cols-2 items-start xl:grid-cols-3" : ""}`}>
        <Card title="Kettenverlauf">
          <ChainChart series={d.chains} turns={turnsOf(s, RULES)} />
        </Card>
        <Verraeter s={s} d={d} />
        <Waffeneinsatz d={d} onJump={show} />
        <WahreLage s={s} d={d} />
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
                        {c.target === "versorger" ? " (Versorger)" : c.target === "frachter" ? " (Handelsschiff)" : ""}: {c.causes.join(", ")} → {pct(c.prob)}, Wurf {c.roll}/{c.need}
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
        {!pc && <div className="grid gap-2">{actions}</div>}
      </div>
    </div>
  );
}
