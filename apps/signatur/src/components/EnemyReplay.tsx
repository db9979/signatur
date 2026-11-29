// Nachbesprechung aus Gegnersicht: Karte Zug für Zug (Schieberegler und Schritte), dazu was der Gegner in diesem Zug
// wusste – Würfe mit Wahrscheinlichkeit, Meldungen samt Fehlmeldungen, Kettenstand und vermuteter Ort je Seite.
// Von außen steuerbar (Lehre „Zug ansehen“, „Versenkt durch“): jump springt auf einen Zug, markiert einen Ort und
// spielt die Angriffe dieses Zugs ab; start legt den ersten Zug fest (z. B. den tödlichen Treffer).
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Debrief, GameState, Hex, TurnView } from "../core.ts";
import { CHAIN_NAMES, SIG_NAMES, WEATHER_NAMES, dist, fmtBearing, bearing, threatName } from "../core.ts";
import { HexMap } from "./HexMap.tsx";
import type { ReplayView } from "./TruthLayer.tsx";
import { Button, Card, pct } from "./ui.tsx";
import { useUnitCard } from "./Einheitenkarte.tsx";

function TurnDetail({ s, v }: { s: GameState; v: TurnView }) {
  const name = (id: string) => {
    const t = s.threats.find((x) => x.id === id);
    return t ? threatName(t) : id;
  };
  return (
    <div className="grid gap-2 text-sm" data-testid="zug-detail">
      <p className="text-ink2">
        {v.env.night ? "Nacht" : "Tag"}, {WEATHER_NAMES[v.env.weather]} · Schiff{" "}
        {dist(v.from, v.to) > 0 ? `${dist(v.from, v.to)} Hex nach ${fmtBearing(bearing(v.from, v.to))}°` : "auf der Stelle"} ·{" "}
        {s.log[v.turn - 1]?.orders.speed === "aeusserste" ? "Äußerste" : s.log[v.turn - 1]?.orders.speed === "marsch" ? "Marsch" : "Schleich"},
        Abstrahlung {s.log[v.turn - 1]?.orders.emission}
      </p>
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-ink2">Würfe der Sensoren</div>
        {v.contacts.length === 0 && v.mines.length === 0 ? (
          <p className="text-ink2">Kein Sensor hatte dich in Reichweite.</p>
        ) : (
          <ul className="grid gap-0.5" data-testid="zug-wuerfe">
            {v.contacts.map((c, i) => (
              <li key={i} className={c.hit ? "text-siegel" : "text-ink2"}>
                <span className="font-semibold">{threatName(c)}</span>
                {c.channel ? ` ${c.channel}` : ""}
                {c.target === "versorger" ? " → Versorger" : c.target === "frachter" ? " → Handelsschiff" : ""} ({SIG_NAMES[c.sig]} {c.value}, {c.dist} Hex): {pct(c.prob)} · Wurf {c.roll}/{c.need}
                {c.hit ? " – Kontakt" : " – nichts"}
                <span className="block text-xs text-ink2">{c.causes.join(", ")}</span>
              </li>
            ))}
            {v.mines.map((m, i) => (
              <li key={`m${i}`} className={m.hit ? "text-siegel" : "text-ink2"}>
                <span className="font-semibold">Minenfeld</span> ({m.sig === "magnetik" ? "Magnetik" : "Akustik"} {m.value}): {pct(m.prob)} · Wurf {m.roll}/{m.need}
                {m.hit ? " – Treffer" : " – blieb ruhig"}
              </li>
            ))}
          </ul>
        )}
      </div>
      {v.reports.length > 0 && (
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-ink2">Meldungen</div>
          <ul className="grid gap-0.5">
            {v.reports.map((r, i) => (
              <li key={i} className={r.falseReport ? "text-warn" : ""}>
                {name(r.threatId)} meldet ein Schiff
                {r.falseReport ? ` – Fehlmeldung, ${dist(r.pos, v.to)} Hex daneben` : " – richtig"}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-ink2">Kette nach dem Zug</div>
        <ul className="grid gap-0.5" data-testid="zug-kette">
          {v.sides.map((x) => {
            const where = x.view?.report?.pos ?? x.view?.track;
            return (
              <li key={x.sideId}>
                <span className="font-semibold">{x.label}</span>: {x.chain} {CHAIN_NAMES[x.chain]}
                {where && x.chain > 0 ? ` · vermutet dich ${dist(where, v.to) > 0 ? `${dist(where, v.to)} Hex daneben` : "genau"}` : ""}
              </li>
            );
          })}
        </ul>
      </div>
      <p>
        <span className="text-xs font-semibold uppercase tracking-wide text-ink2">Verraten hat dich: </span>
        {v.betrayed.length ? v.betrayed.map((k) => SIG_NAMES[k]).join(", ") : "nichts"}
      </p>
      {v.attacks.map((a, i) => (
        <div
          key={i}
          className={`rounded border-l-4 border-siegel bg-siegel-bg px-2 py-0.5 text-xs ${a.by !== "spieler" && a.hits > 0 && (a.target ?? "schiff") === "schiff" ? "font-semibold" : ""}`}
          data-testid={a.by !== "spieler" && a.hits > 0 && (a.target ?? "schiff") === "schiff" ? "replay-treffer" : undefined}
        >
          {a.lines.join(" ")}
          {a.kind === "flugkoerper" || a.kind === "torpedo"
            ? ` (aus ${fmtBearing(bearing(v.to, v.threatPos[a.by] ?? v.to))})`
            : ""}
        </div>
      ))}
    </div>
  );
}

/** Sprung von außen: neues n = neuer Sprung (auch auf denselben Zug). turn 0 = Gesamtbild. */
export interface ReplayJump {
  turn: number;
  n: number;
  hex?: Hex; // Ort zum Markieren (wahre Lage, nur Nachbesprechung)
}

export function EnemyReplay({
  state: s,
  debrief: d,
  height,
  jump,
  start,
  lead,
}: {
  state: GameState;
  debrief: Debrief;
  height?: string;
  jump?: ReplayJump;
  start?: number; // erster angezeigter Zug (Standard: Gesamtbild)
  lead?: ReactNode; // oben in der Spalte der Regler (am PC z. B. die Lehren)
}) {
  const n = d.timeline.length;
  const [step, setStep] = useState(() => Math.max(0, Math.min(n, start ?? 0))); // 0 = Gesamtbild, 1…n = Zug
  const [mark, setMark] = useState<{ step: number; hex: Hex } | null>(null);
  const [play, setPlay] = useState(0);
  const box = useRef<HTMLDivElement | null>(null);
  const title = useRef<HTMLParagraphElement | null>(null);
  const jumpN = jump?.n;
  useEffect(() => {
    if (!jump || jumpN === undefined) return;
    const t = Math.max(0, Math.min(n, jump.turn));
    setStep(t);
    setMark(jump.hex ? { step: t, hex: jump.hex } : null);
    setPlay((p) => p + 1);
    const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior: ScrollBehavior = still ? "auto" : "smooth";
    // PC: Regler in der rechten Spalte ins Bild (Karte steht daneben); Handy: Karte oben ins Bild
    if (height) title.current?.scrollIntoView({ behavior, block: "nearest" });
    else box.current?.scrollIntoView({ behavior, block: "start" });
  }, [jumpN]); // eslint-disable-line react-hooks/exhaustive-deps
  const base = step > 0 ? d.timeline[step - 1] : undefined;
  const v: ReplayView | undefined = base ? { ...base, mark: mark?.step === step ? mark.hex : undefined, play: `${step}-${play}` } : undefined;
  const go = (t: number) => setStep(t);
  const [unitCard, openUnit] = useUnitCard();
  const wide = !!height; // PC: Karte links über die volle Höhe, Regler und Würfe rechts daneben
  const map = (
    <HexMap
      state={s}
      truth
      replay={v}
      onUnit={openUnit}
      fill={wide}
      zoom={wide ? { enabled: true, focus: null, focusKey: "", tapZoom: false } : undefined}
      label={v ? `Gegnersicht nach Zug ${v.turn}` : "Gesamtbild: wahre Orte der Bedrohungen, dein Weg und alle Kontakte"}
    />
  );
  const controls = (
    <>
      {lead}
      <Card>
        <div className="flex items-center gap-2">
          <Button kind="ghost" onClick={() => go(Math.max(0, step - 1))} disabled={step === 0} testId="zug-zurueck" className="px-3" ariaLabel="Zug zurück">
            ◀
          </Button>
          <input
            type="range"
            min={0}
            max={n}
            value={step}
            onChange={(e) => go(Number(e.target.value))}
            aria-label="Zug wählen"
            className="min-w-0 flex-1 accent-[var(--sg-accent)]"
            data-testid="zug-regler"
          />
          <Button
            kind="ghost"
            onClick={() => go(step >= n ? 0 : step + 1)}
            disabled={n === 0}
            testId="zug-vor"
            className="px-3"
            ariaLabel={step >= n ? "Zurück zum Gesamtbild" : "Zug vor"}
          >
            {step >= n ? "↺" : "▶"}
          </Button>
        </div>
        <p ref={title} className="mt-1 text-center font-serif text-lg font-semibold" data-testid="zug-titel">
          {v ? `Zug ${v.turn} von ${n} aus Gegnersicht` : "Gesamtbild"}
        </p>
        <p className="text-xs text-ink2">
          Spielmarken mit dickem roten Ring: wahre Orte der Bedrohungen (Zeichen wie in der Legende der Fahrt, antippen öffnet die Bildkarte).
          {v
            ? " Rote Linie: Sensor hatte Kontakt, graue gestrichelte: gewürfelt, nichts gefunden. Rotes Kreuz: wo der Gegner dich vermutet. Oranges „?“: Fehlmeldung. Kräftige rote Linie mit Kreis: Angriff auf dein Schiff und Einschlag."
            : " Zahlen: dein Standort je Zug, rot = gefunden. Gestrichelte Felder: Minen."}
        </p>
      </Card>
      {unitCard}
      {v && (
        <Card title={`Was der Gegner in Zug ${v.turn} wusste`}>
          <TurnDetail s={s} v={v} />
        </Card>
      )}
    </>
  );
  if (wide)
    return (
      <div ref={box} className="grid min-w-0 scroll-mt-16 grid-cols-[minmax(0,1fr)_minmax(260px,320px)] gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(300px,400px)]" style={{ height }} data-testid="gegnersicht">
        <div className="min-h-0">{map}</div>
        <div className="grid min-h-0 content-start gap-2 overflow-y-auto overscroll-contain pr-1">{controls}</div>
      </div>
    );
  return (
    <div ref={box} className="grid scroll-mt-16 gap-2" data-testid="gegnersicht">
      <div className="overflow-hidden rounded-xl border border-rule">{map}</div>
      {controls}
    </div>
  );
}
